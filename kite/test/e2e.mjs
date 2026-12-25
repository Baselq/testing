// Starts the real server locally and behaves like a family with several devices.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
const PORT = 8799, ORIGIN = `http://localhost:${PORT}`, STATE = '.wrangler/e2e';
rmSync(STATE, { recursive: true, force: true });
const srv = spawn('npx', ['wrangler', 'dev', '--port', PORT, '--persist-to', STATE, '--var', 'SETUP_CODE:local-test-code-1', '--var', 'HOME_SETUP:big=Maya;little=Leo;currency=EUR'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let log = ''; srv.stdout.on('data', (d) => (log += d)); srv.stderr.on('data', (d) => (log += d));
const stop = () => { try { process.kill(-srv.pid); } catch {} };
process.on('exit', stop);
let passed = 0;
const step = async (name, fn) => { await fn(); passed++; console.log('ok  ', name); };
let n = 0; const id = () => `e2e-event-${++n}`;
class Device {
  cookie = '';
  async call(method, path, body, headers = {}) {
    const raw = body instanceof Uint8Array;
    const r = await fetch(ORIGIN + path, { method, headers: { origin: ORIGIN, cookie: this.cookie, ...(raw ? {} : { 'content-type': 'application/json' }), ...headers }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
    const c = r.headers.get('set-cookie'); if (c) this.cookie = c.split(';')[0];
    const type = r.headers.get('content-type') || '';
    return { status: r.status, body: type.includes('json') ? await r.json() : new Uint8Array(await r.arrayBuffer()), cookie: c };
  }
  send = async (type, data, eid = id()) => ({ ...(await this.call('POST', '/api/events', { events: [{ id: eid, type, data, at: Date.now() }] })).body.results[0], id: eid });
  see = async () => (await this.call('GET', '/api/sync?since=0')).body.events;
}
try {
  for (let i = 0; ; i++) { try { await fetch(ORIGIN + '/core.js'); break; } catch { if (i > 120) throw new Error('server did not start\n' + log); await new Promise((r) => setTimeout(r, 500)); } }
  const mum = new Device(), dad = new Device(), big = new Device(), little = new Device(), stranger = new Device();
  await step('a stranger gets nothing', async () => {
    for (const p of ['/api/me', '/api/sync', '/api/export', '/api/photos/x', '/api/devices']) assert.equal((await stranger.call('GET', p)).status, 401, p);
  });
  await step('the first device needs the setup code, and only once', async () => {
    assert.equal((await stranger.call('POST', '/api/claim', { code: 'wrong' })).status, 403);
    const r = await mum.call('POST', '/api/claim', { code: 'local-test-code-1' });
    assert.equal(r.status, 200); assert.match(r.cookie, /HttpOnly/); assert.match(r.cookie, /SameSite=Strict/);
    assert.equal((await stranger.call('POST', '/api/claim', { code: 'local-test-code-1' })).status, 409);
  });
  await step('pairing codes work once, typed any way', async () => {
    for (const [d, m] of [[dad, 'p2'], [big, 'big'], [little, 'little']]) {
      const { code } = (await mum.call('POST', '/api/pair-code', { member: m })).body;
      const typed = code.slice(0, 4).toLowerCase() + ' ' + code.slice(4);
      assert.equal((await d.call('POST', '/api/pair', { code: typed })).body.member, m);
      assert.equal((await stranger.call('POST', '/api/pair', { code })).status, 403);
    }
    assert.equal((await big.call('POST', '/api/pair-code', { member: 'p1' })).status, 404);
  });
  await step('other websites cannot write', async () => {
    assert.equal((await mum.call('POST', '/api/events', { events: [] }, { origin: 'https://evil.example' })).status, 403);
  });
  let ask;
  await step('a private question never leaves the server for the other parent', async () => {
    ask = await big.send('ask.sent', { to: 'p1', text: 'secret-words', reply: 'talk' });
    assert.ok(ask.ok);
    assert.ok(JSON.stringify(await mum.see()).includes('secret-words'));
    for (const d of [dad, little]) assert.ok(!JSON.stringify(await d.see()).includes('secret-words'));
  });
  await step('taking it back erases the words', async () => {
    assert.ok((await big.send('removed', { id: ask.id })).ok);
    assert.ok(!JSON.stringify(await mum.see()).includes('secret-words'));
  });
  await step('nobody can write as someone else', async () => {
    const r = (await big.call('POST', '/api/events', { events: [{ id: id(), by: 'p1', type: 'money.in', data: { amount: 5000 } }] })).body.results[0];
    assert.equal(r.ok, false);
  });
  await step('sending twice counts once', async () => {
    const e = id();
    await mum.send('money.in', { amount: 1000 }, e); assert.ok((await mum.send('money.in', { amount: 1000 }, e)).ok);
    assert.equal((await big.see()).filter((x) => x.type === 'money.in').length, 1);
    assert.equal((await little.see()).filter((x) => x.type.startsWith('money')).length, 0);
  });
  await step('two parents cannot both approve the same money', async () => {
    await big.send('money.split', { spend: 1000, save: 0, give: 0 });
    const a = await big.send('money.asked', { jar: 'spend', amount: 800, what: 'Pens' });
    const rs = await Promise.all([mum, dad].map((d) => d.send('money.decided', { request: a.id, yes: true })));
    assert.equal(rs.filter((r) => r.ok).length, 1);
  });
  await step('what the installer already knew is filled in once, and the app can change it', async () => {
    const names = async () => (await mum.see()).filter((e) => e.type === 'member.named' && e.data.member === 'big').map((e) => e.data.name);
    assert.equal((await names())[0], 'Maya'); assert.equal((await names()).filter((x) => x === 'Maya').length, 1); assert.ok((await mum.see()).some((e) => e.type === 'home.set' && e.data.currency === 'EUR'));
  });
  await step('photos need a paired device', async () => {
    const jpg = new Uint8Array(400); jpg.set([0xff, 0xd8, 0xff, 0xe0]);
    const { body } = await mum.call('POST', '/api/photos', jpg);
    assert.ok(body.id); assert.equal((await big.call('GET', '/api/photos/' + body.id)).body.length, 400);
    assert.equal((await stranger.call('GET', '/api/photos/' + body.id)).status, 401);
    assert.equal((await mum.call('POST', '/api/photos', new Uint8Array(400))).status, 400);
    const bow = await mum.send('bow.added', { text: 'Fort', who: ['p1', 'little'], photo: body.id });
    await mum.send('removed', { id: bow.id });
    assert.equal((await big.call('GET', '/api/photos/' + body.id)).status, 404);
  });
  await step('open screens hear about a change, but only if it is theirs', async () => {
    const listen = (d) => new Promise((res, rej) => { const w = new WebSocket(ORIGIN.replace('http', 'ws') + '/api/live', { headers: { cookie: d.cookie, origin: ORIGIN } }); w.got = 0; w.onmessage = () => w.got++; w.onopen = () => res(w); w.onerror = rej; });
    const [a, b] = await Promise.all([listen(dad), listen(little)]);
    await mum.send('headsup.sent', { text: 'Gently tonight' });
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(a.got, 1); assert.equal(b.got, 0); a.close(); b.close();
  });
  await step('a Siri button starts a moment and can do nothing else', async () => {
    const press = (k, kind = 'pit', method = 'POST') => fetch(`${ORIGIN}/api/press/${kind}/${k}`, { method }); // no cookie, no origin, as Shortcuts sends it
    for (const d of [big, little, stranger]) assert.notEqual((await d.call('POST', '/api/button', {})).status, 200);
    const { key } = (await dad.call('POST', '/api/button', {})).body;
    assert.equal((await press(key)).status, 200); assert.equal((await little.see()).at(-1).data.kind, 'pit'); assert.equal((await little.see()).at(-1).by, 'p2');
    assert.equal((await press(key, 'pit', 'GET')).status, 404); assert.equal((await press('0'.repeat(64))).status, 404); assert.notEqual((await press(key, 'money')).status, 200);
    assert.equal((await fetch(ORIGIN + '/api/sync', { headers: { cookie: '__Host-kite=' + key } })).status, 401);
    await dad.call('POST', '/api/button', {}); assert.equal((await press(key)).status, 404);
  });
  await step('her own clothes are hers, and deleting one deletes the photo', async () => {
    const jpg = new Uint8Array(400); jpg.set([0xff, 0xd8, 0xff, 0xe0]); const { id: photo } = (await big.call('POST', '/api/photos', jpg)).body;
    const p = await big.send('piece.added', { slot: 'top', photo }); assert.ok(p.ok); assert.ok(!(await mum.see()).some((e) => e.type === 'piece.added'));
    assert.ok((await big.send('outfit.set', { date: '2026-12-26', wear: { top: 'mine:' + photo } })).ok); await big.send('removed', { id: p.id }); assert.equal((await big.call('GET', '/api/photos/' + photo)).status, 404);
  });
  await step('an unpaired device is locked out at once', async () => {
    const d = (await mum.call('GET', '/api/devices')).body.devices.find((x) => x.member === 'little');
    await mum.call('POST', '/api/devices/remove', { id: d.id });
    assert.equal((await little.call('GET', '/api/sync')).status, 401);
  });
  await step('guessing codes gets shut down', async () => {
    let last; for (let i = 0; i < 12; i++) last = await stranger.call('POST', '/api/pair', { code: 'AAAAAAA' + i });
    assert.equal(last.status, 429);
  });
  console.log(`\n${passed} passed`);
} catch (e) { console.error('\nFAILED', e, '\n', log.slice(-1500)); process.exitCode = 1; } finally { stop(); }
process.exit();
