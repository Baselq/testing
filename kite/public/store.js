// Two stores with the same shape. The screens cannot tell which one they are using.
import { replay, apply, refuse, canSee, DAY } from './core.js';

const newId = () => crypto.randomUUID?.() ?? 'id-' + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Shrinks a photo and redraws it, which also drops its location and camera data. */
export async function shrink(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('photo'))), 'image/jpeg', 0.8));
}

export class DemoStore {
  live = false; subs = new Set(); photos = new Map();
  constructor(seed) { this.seed = seed; this.reset(); }
  reset() { this.events = this.seed(Date.now()); this.full = replay(this.events); this.notes = 'Things I am thinking about:\n\n- who to sit with on the trip\n- a name for the comic'; this.tell(); }
  subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell() { for (const fn of this.subs) fn(); }
  state(m) { return replay(this.events.filter((e) => canSee(e, this.full, m))); }
  send(by, type, data) {
    const e = { id: newId(), at: Date.now(), by, type, data }, no = refuse(e, this.full);
    if (no) return no;
    this.events.push(e); apply(this.full, e); this.tell(); return null;
  }
  async addPhoto(file) { const id = newId(); this.photos.set(id, URL.createObjectURL(await shrink(file))); return id; }
  photoUrl(id) { return this.photos.get(id) || ''; }
  getNotes() { return this.notes; }
  setNotes(v) { this.notes = v; }
}

/** Shows what this device last knew at once, queues what you do offline, and catches up when it can. */
export class LiveStore {
  live = true; subs = new Set(); trouble = null; waiting = false;
  constructor(me) {
    this.me = me;
    const saved = JSON.parse(localStorage.getItem('kite.cache') || 'null');
    const mine = saved?.device === me.device ? saved : { seq: 0, events: [], queue: [] };
    Object.assign(this, { seq: mine.seq, events: mine.events, queue: mine.queue });
    this.build(); this.sync(); this.listen();
    addEventListener('online', () => { this.sync(); this.listen(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.sync(); this.listen(); } });
  }
  save() { try { localStorage.setItem('kite.cache', JSON.stringify({ device: this.me.device, seq: this.seq, events: this.events, queue: this.queue })); } catch { /* full or private: the server still has it */ } }
  build() { this.cur = replay([...this.events, ...this.queue]); }
  subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell() { for (const fn of this.subs) fn(); }
  state() { return this.cur; }
  send(by, type, data) {
    const e = { id: newId(), at: Date.now(), by: this.me.member, type, data }, no = refuse(e, this.cur);
    if (no) return no;
    this.queue.push(e); this.build(); this.save(); this.tell(); this.sync(); return null;
  }
  async sync() {
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    try {
      if (this.queue.length) {
        const batch = this.queue.slice(0, 100);
        const { results } = await api('POST', '/api/events', { events: batch });
        const answered = new Set(results.map((r) => r.id)), bad = results.find((r) => !r.ok);
        this.queue = this.queue.filter((e) => !answered.has(e.id));
        if (bad) this.trouble = bad.error;
        if (this.queue.length) this.again = true;
      }
      const r = await api('GET', '/api/sync?since=' + this.seq);
      // A removal or an expired heads-up changes older rows, so start clean when one arrives.
      const known = new Set(this.events.map((e) => e.id));
      const full = this.seq && r.events.some((e) => e.type === 'removed') ? await api('GET', '/api/sync?since=0') : null;
      this.events = full ? full.events : [...this.events, ...r.events.filter((e) => !known.has(e.id))];
      this.seq = (full || r).seq; this.waiting = false; this.synced = true;
      this.events = this.events.map((e) => (e.type === 'headsup.sent' && Date.now() - e.at > DAY ? { ...e, data: { text: '' } } : e));
    } catch (e) {
      if (e.status === 401) { localStorage.removeItem('kite.cache'); localStorage.removeItem('kite.me'); location.reload(); return; }
      this.waiting = this.queue.length > 0;
    }
    this.busy = false; this.build(); this.save(); this.tell();
    if (this.again) { this.again = false; this.sync(); }
  }
  listen() {
    if (this.ws && this.ws.readyState < 2) return;
    const ws = (this.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/live'));
    ws.onopen = ws.onmessage = () => this.sync(); // on open too, for whatever was missed while away
    ws.onclose = () => { if (!document.hidden) setTimeout(() => this.listen(), 5000 + Math.random() * 5000); };
  }
  async addPhoto(file) { return (await api('POST', '/api/photos', await shrink(file))).id; }
  photoUrl(id) { return '/api/photos/' + encodeURIComponent(id); }
  // The notebook never leaves this device. There is no server call here on purpose.
  getNotes() { return localStorage.getItem('kite.notebook') || ''; }
  setNotes(v) { localStorage.setItem('kite.notebook', v); }
}

export async function api(method, path, body) {
  const blob = body instanceof Blob;
  const r = await fetch(path, { method, headers: body && !blob ? { 'content-type': 'application/json' } : {}, body: blob ? body : body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Could not reach home.'), { status: r.status });
  return data;
}
