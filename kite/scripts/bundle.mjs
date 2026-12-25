// Packs the files in public/ into the Worker itself. Use this where the separate static-file upload is not available.
// `npm run deploy` (static files served free, outside the Worker) is still the better choice when it works.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', png: 'image/png', webmanifest: 'application/manifest+json' };
const files = {};
for (const f of readdirSync('public').filter((x) => !x.startsWith('demo'))) { const b = readFileSync('public/' + f); files['/' + f] = [TYPES[f.split('.').pop()], createHash('sha256').update(b).digest('hex').slice(0, 16), b.toString('base64')]; }
files['/'] = files['/index.html'];
mkdirSync('.bundle', { recursive: true });
writeFileSync('.bundle/index.js', `import app, { Family } from '../src/index.js';
export { Family };
const FILES = ${JSON.stringify(files)};
const ASSETS = { fetch(req) {
  const f = Object.hasOwn(FILES, new URL(req.url).pathname) && FILES[new URL(req.url).pathname];
  if (!f) return new Response('Not found', { status: 404 });
  const headers = { 'content-type': f[0], etag: '"' + f[1] + '"', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' };
  if ((req.headers.get('if-none-match') || '').includes(f[1])) return new Response(null, { status: 304, headers });
  return new Response(Uint8Array.from(atob(f[2]), (c) => c.charCodeAt(0)), { headers });
} };
export default { fetch: (req, env, ctx) => app.fetch(req, { FAMILY: env.FAMILY, SETUP_CODE: env.SETUP_CODE, ASSETS }, ctx) };
`);
