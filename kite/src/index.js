import { Family } from './family.js';
export { Family };

const COOKIE = '__Host-kite';
const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
const setCookie = (token) => ({ 'set-cookie': `${COOKIE}=${token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=34560000` });
const readToken = (req) => (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1) || '';
const MAX_BODY = 256 * 1024;

async function body(req) {
  const raw = await req.text();
  if (raw.length > MAX_BODY) throw new RangeError('too big');
  const v = JSON.parse(raw);
  if (!v || typeof v !== 'object') throw new SyntaxError('not an object');
  return v;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), route = `${req.method} ${url.pathname}`;
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    // A button for the Shortcuts app or Siri. The key can start a moment and do nothing else, and only POST works, so a link preview cannot press it.
    const press = url.pathname.match(/^\/api\/press\/(go|pit|bed|none)\/([0-9a-f]{64})$/);
    if (press) {
      const said = req.method === 'POST' && (await env.FAMILY.getByName('home').press(press[2], press[1]));
      return new Response(said || 'That button does not work any more. Make a new one in Kite.', { status: said ? 200 : 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
    }
    // Browsers send Origin on every write and on every socket. Anything from another site stops here.
    if ((req.method !== 'GET' || url.pathname === '/api/live') && req.headers.get('origin') !== url.origin) return json({ error: 'Wrong origin.' }, 403);

    // This deployment serves one family, so there is one object. Hosting more families means one name each.
    const family = env.FAMILY.getByName('home');
    try {
      if (route === 'POST /api/claim') {
        const { code } = await body(req);
        if (!env.SETUP_CODE || env.SETUP_CODE.length < 12) return json({ error: 'Set a SETUP_CODE secret of 12 or more characters first.' }, 503);
        const r = await family.claim(String(code || ''), env.SETUP_CODE);
        return r.token ? json({ member: r.member }, 200, setCookie(r.token)) : json({ error: r.error }, r.status);
      }
      if (route === 'POST /api/pair') {
        const { code, device } = await body(req);
        const r = await family.pair(String(code || ''), String(device || '').slice(0, 60));
        return r.token ? json({ member: r.member }, 200, setCookie(r.token)) : json({ error: r.error }, r.status);
      }

      const me = await family.whoIs(readToken(req));
      if (!me) return json({ error: 'This device is not paired.' }, 401);
      const parent = me.member === 'p1' || me.member === 'p2';

      if (route === 'GET /api/me') return json(me);
      if (route === 'GET /api/sync') return json(await family.sync(me.member, Math.max(0, Number(url.searchParams.get('since')) || 0)));
      if (route === 'POST /api/events') {
        const { events } = await body(req);
        if (!Array.isArray(events) || events.length > 100) return json({ error: 'Send up to 100 events.' }, 400);
        return json({ results: await family.write(me.member, events) });
      }
      if (route === 'GET /api/live') {
        if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'Expected a websocket.' }, 426);
        const headers = new Headers(req.headers);
        headers.set('x-kite-member', me.member); headers.set('x-kite-device', me.device);
        return family.fetch(new Request(req, { headers }));
      }
      if (route === 'POST /api/photos') {
        if (me.member === 'little') return json({ error: 'Not from this device.' }, 403);
        if (Number(req.headers.get('content-length')) > 1_500_000) return json({ error: 'That photo is too large.' }, 413);
        const r = await family.addPhoto(me.member, await req.arrayBuffer());
        return r.id ? json(r) : json(r, 400);
      }
      if (req.method === 'GET' && url.pathname.startsWith('/api/photos/')) {
        const bytes = await family.photo(url.pathname.slice(12));
        return bytes
          ? new Response(bytes, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } })
          : json({ error: 'Not found.' }, 404);
      }

      if (!parent) return json({ error: 'Not found.' }, 404);
      if (route === 'POST /api/pair-code') { const { member } = await body(req); const r = await family.newCode(String(member)); return json(r, r.error ? 400 : 200); }
      if (route === 'POST /api/button') return json({ key: await family.newButton(me.member) });
      if (route === 'GET /api/devices') return json({ devices: await family.devices() });
      if (route === 'POST /api/devices/remove') { const { id } = await body(req); return json({ removed: await family.removeDevice(String(id)) }); }
      if (route === 'GET /api/export') return json(await family.sync(me.member, 0), 200, { 'content-disposition': 'attachment; filename="kite-export.json"' });
      return json({ error: 'Not found.' }, 404);
    } catch (e) {
      if (e instanceof SyntaxError || e instanceof RangeError) return json({ error: 'That request was not understood.' }, 400);
      console.error(e?.name || 'error'); // never the message: it could quote someone's words
      return json({ error: 'Something went wrong. Nothing was lost; try again.' }, 500);
    }
  },
};
