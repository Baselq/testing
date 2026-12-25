import { DurableObject } from 'cloudflare:workers';
import { MEMBERS, HEADSUP_LIFE, DAY, emptyState, apply, refuse, canSee } from '../public/core.js';

const CODE_LIFE = 10 * 60e3, MAX_TRIES = 10;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0 O 1 I L: these get read aloud across a room
const enc = new TextEncoder();
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const same = async (a, b) => { const [x, y] = [await hash(a), await hash(b)]; let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i); return d === 0; };
const newToken = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
function newCode() {
  let out = '';
  while (out.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && out.length < 8) out += ALPHABET[b % 31];
  return out;
}
const tidy = (code) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** One family, one object, one private SQLite database. */
export class Family extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => {
      this.sql.exec(`
        CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, at INTEGER NOT NULL, by TEXT NOT NULL, type TEXT NOT NULL, data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, member TEXT NOT NULL, name TEXT NOT NULL, added INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS codes (code TEXT PRIMARY KEY, member TEXT NOT NULL, expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS tries (at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS buttons (member TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL);
        CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, by TEXT NOT NULL, at INTEGER NOT NULL, bytes BLOB NOT NULL);
      `);
      await this.prefill();
    });
  }

  // ---- state ----
  rows(since = 0) {
    return this.sql.exec('SELECT seq, id, at, by, type, data FROM events WHERE seq > ? ORDER BY seq', since).toArray().map((r) => ({ ...r, data: JSON.parse(r.data) }));
  }
  get state() { return (this.cached ??= this.rows().reduce(apply, emptyState())); }

  /**
   * What the family already told whoever installed Kite, so nobody types it again. Optional secret HOME_SETUP, such as
   * "big=Maya;little=Leo;currency=EUR". It only fills what is still empty, and a change made in the app always wins.
   */
  async prefill() {
    if (!this.env.HOME_SETUP || !this.sql.exec("SELECT count(*) AS n FROM devices WHERE member = 'p1'").one().n) return;
    const s = this.state, given = Object.fromEntries(this.env.HOME_SETUP.split(';').map((x) => x.split('=').map((y) => y.trim()))), events = [];
    const add = (type, data) => events.push({ id: crypto.randomUUID(), at: Date.now(), type, data });
    for (const m of Object.keys(MEMBERS)) if (given[m] && s.names[m] === MEMBERS[m].name) add('member.named', { member: m, name: given[m] });
    if (given.currency && !s.home?.currency) add('home.set', { currency: given.currency, day: s.home?.day ?? 0 });
    if (events.length) await this.write('p1', events);
  }

  // ---- devices ----
  tooManyTries() {
    this.sql.exec('DELETE FROM tries WHERE at < ?', Date.now() - CODE_LIFE);
    return this.sql.exec('SELECT count(*) AS n FROM tries').one().n >= MAX_TRIES;
  }
  async enrol(member, name) {
    const token = newToken(), hashed = await hash(token);
    this.sql.exec('INSERT INTO devices VALUES (?, ?, ?, ?, ?)', crypto.randomUUID(), hashed, member, name || 'Device', Date.now());
    return { token, member };
  }
  /** The very first device, once. After that, only a parent's device can add others. */
  async claim(code, expected) {
    if (this.tooManyTries()) return { error: 'Too many tries. Wait ten minutes.', status: 429 };
    const ok = await same(code, expected);
    if (this.sql.exec('SELECT count(*) AS n FROM devices').one().n) return { error: 'This home is already set up. Ask for a pairing code.', status: 409 };
    if (!ok) { this.sql.exec('INSERT INTO tries VALUES (?)', Date.now()); return { error: 'That code is not right.', status: 403 }; }
    const first = await this.enrol('p1', 'First device');
    await this.prefill();
    return first;
  }
  async newCode(member) {
    if (!Object.hasOwn(MEMBERS, member)) return { error: 'Choose who the device is for.' };
    const code = newCode(), expires = Date.now() + CODE_LIFE, hashed = await hash(code);
    this.sql.exec('DELETE FROM codes WHERE expires < ? OR member = ?', Date.now(), member);
    this.sql.exec('INSERT INTO codes VALUES (?, ?, ?)', hashed, member, expires);
    return { code, expires };
  }
  async pair(code, device) {
    if (this.tooManyTries()) return { error: 'Too many tries. Wait ten minutes.', status: 429 };
    const row = this.sql.exec('DELETE FROM codes WHERE code = ? RETURNING member, expires', await hash(tidy(code))).toArray()[0]; // single use
    if (!row || row.expires < Date.now()) { this.sql.exec('INSERT INTO tries VALUES (?)', Date.now()); return { error: 'That code is not right, or it is too old. Ask for a new one.', status: 403 }; }
    return this.enrol(row.member, device);
  }
  async whoIs(token) {
    if (!/^[0-9a-f]{64}$/.test(token)) return null;
    return this.sql.exec('SELECT id AS device, member FROM devices WHERE token = ?', await hash(token)).toArray()[0] || null;
  }
  devices() { return this.sql.exec('SELECT id, member, name, added FROM devices ORDER BY added').toArray(); }
  removeDevice(id) {
    const gone = this.sql.exec('DELETE FROM devices WHERE id = ? RETURNING id', id).toArray().length > 0;
    for (const ws of this.ctx.getWebSockets(id)) ws.close(4001, 'unpaired');
    return gone;
  }

  /** One key per parent. Making a new one switches the old one off. */
  async newButton(member) {
    const key = newToken(), hashed = await hash(key);
    this.sql.exec('INSERT OR REPLACE INTO buttons VALUES (?, ?)', member, hashed);
    return key;
  }
  async press(key, kind) {
    const who = this.sql.exec('SELECT member FROM buttons WHERE token = ?', await hash(key)).toArray()[0]?.member;
    if (!who) return null;
    const [r] = await this.write(who, [{ id: crypto.randomUUID(), at: Date.now(), type: 'moment.set', data: { kind } }]);
    return r.ok ? { go: 'Leaving in five. The children can see it.', pit: 'Pit stop is on.', bed: 'Bedtime is on.', none: 'Stopped.' }[kind] : null;
  }

  // ---- events ----
  sync(member, since) {
    const s = this.state, all = this.rows(since);
    return { member, seq: all.at(-1)?.seq ?? since, events: all.filter((e) => canSee(e, s, member)) };
  }

  /** Accepts events one by one. Sending the same event twice is harmless, which is what makes offline safe. */
  async write(member, events) {
    const now = Date.now(), results = [], changed = [];
    for (const raw of events) {
      const id = raw?.id;
      if (typeof id === 'string') {
        const had = this.sql.exec('SELECT by FROM events WHERE id = ?', id).toArray()[0];
        if (had) { results.push(had.by === member ? { id, ok: true } : { id, ok: false, error: 'Bad id.' }); continue; }
      }
      // Who wrote it comes from the paired device, never from the message.
      const at = Number.isSafeInteger(raw?.at) ? Math.min(now, Math.max(raw.at, now - 7 * DAY)) : now;
      const e = { id, at, by: member, type: raw?.type, data: raw?.data };
      const error = refuse(e, this.state) || (e.data.photo && !this.ownPhoto(e.data.photo, member) ? 'That photo did not upload.' : null);
      if (error) { results.push({ id, ok: false, error }); continue; }
      this.ctx.storage.transactionSync(() => {
        this.sql.exec('INSERT INTO events (id, at, by, type, data) VALUES (?, ?, ?, ?, ?)', e.id, e.at, e.by, e.type, JSON.stringify(e.data));
        if (e.type === 'removed') this.scrub(e.data.id);
      });
      if (e.type === 'removed') this.cached = undefined; else apply(this.state, e);
      if (e.type === 'headsup.sent' && (await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(e.at + HEADSUP_LIFE);
      changed.push(e); results.push({ id, ok: true });
    }
    // Only a nudge goes over the socket, and only to people who may see the change. Content comes through sync().
    if (changed.length) for (const ws of this.ctx.getWebSockets()) {
      const m = ws.deserializeAttachment()?.member;
      if (changed.some((e) => canSee(e, this.state, m))) try { ws.send('changed'); } catch { /* closing */ }
    }
    return results;
  }

  /** Removing something removes the words, not just the view of them. Who and to whom stay, so visibility still works. */
  scrub(id) {
    const row = this.sql.exec('SELECT data FROM events WHERE id = ?', id).toArray()[0];
    if (!row) return;
    const d = JSON.parse(row.data);
    if (d.photo) this.sql.exec('DELETE FROM photos WHERE id = ?', d.photo);
    delete d.photo; d.text = '';
    this.sql.exec('UPDATE events SET data = ? WHERE id = ?', JSON.stringify(d), id);
  }
  async alarm() {
    const cut = Date.now() - HEADSUP_LIFE;
    for (const { id } of this.sql.exec("SELECT id FROM events WHERE type = 'headsup.sent' AND at <= ? AND json_extract(data, '$.text') <> ''", cut).toArray()) this.scrub(id);
    this.cached = undefined;
    const next = this.sql.exec("SELECT min(at) AS at FROM events WHERE type = 'headsup.sent' AND at > ?", cut).one().at;
    if (next) await this.ctx.storage.setAlarm(next + HEADSUP_LIFE);
  }

  // ---- photos: small JPEGs, kept in the same database, so there is nothing extra to pay for or back up ----
  ownPhoto(id, member) { return this.sql.exec('SELECT 1 FROM photos WHERE id = ? AND by = ?', id, member).toArray().length > 0; }
  addPhoto(member, buffer) {
    const b = new Uint8Array(buffer);
    if (b.length < 100 || b.length > 1_500_000 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return { error: 'Send a JPEG under 1.5 MB.' };
    const id = crypto.randomUUID();
    this.sql.exec('INSERT INTO photos VALUES (?, ?, ?, ?)', id, member, Date.now(), buffer);
    return { id };
  }
  photo(id) { return this.sql.exec('SELECT bytes FROM photos WHERE id = ?', id).toArray()[0]?.bytes || null; }

  // ---- live ----
  fetch(req) {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [req.headers.get('x-kite-device')]); // hibernates: an open iPad costs nothing while quiet
    server.serializeAttachment({ member: req.headers.get('x-kite-member') });
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage() { /* clients only listen */ }
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* already closed */ } }
}
