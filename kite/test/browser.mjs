// Drives the real app against a real local server: set up, pair, act, go offline, come back.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 8798, URL_ = `http://localhost:${PORT}/`, STATE = '.wrangler/browser';
rmSync(STATE, { recursive: true, force: true });
const srv = spawn('npx', ['wrangler', 'dev', '--port', PORT, '--persist-to', STATE, '--var', 'SETUP_CODE:local-test-code-1'], { stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-srv.pid); } catch {} }; process.on('exit', stop);
for (let i = 0; i < 120; i++) { try { await fetch(URL_); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }
const b = await chromium.launch(), errors = [];
const device = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h } }); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(e.message)); return p; };
try {
  const mum = await device(390, 844), big = await device(820, 1180), little = await device(1180, 820);
  await mum.goto(URL_ + '#setup'); await mum.fill('#pair-code', 'local-test-code-1'); await mum.click('.pairing .main');
  await mum.waitForSelector('.hero');
  const pair = async (p, member) => {
    await mum.click('[data-do=settings]'); await mum.click(`[data-do="code:${member}"]`);
    const code = await mum.textContent('.code'); await mum.click('.x');
    await p.goto(URL_); await p.fill('#pair-code', code); await p.click('.pairing .main'); await p.waitForSelector(`.for-${member}`);
  };
  await pair(big, 'big'); await pair(little, 'little'); console.log('ok   three devices paired by code');
  await big.click('[data-do="tab:ask"]'); await big.fill('#big-ask', 'Why is the sky <b>blue</b>?'); await big.click('form .main');
  await mum.waitForSelector('text=wants to talk to you'); assert.equal(await mum.locator('q b').count(), 0);
  console.log('ok   a question arrives on the other phone by itself, as plain text');
  await mum.context().setOffline(true);
  await mum.click('[data-do="sheet:bow"]'); await mum.fill('#p1-bow', 'Fort in the living room'); await mum.click('.sheet .main');
  await mum.waitForSelector('text=1 moment on the tail'); await mum.waitForSelector('text=Saved on this phone');
  assert.equal(await big.locator('.bow').count(), 0);
  await mum.reload().catch(() => {}); await mum.waitForSelector('text=1 moment on the tail');
  console.log('ok   offline: a moment is kept, even after closing and reopening');
  await mum.context().setOffline(false);
  await big.click('[data-do="tab:today"]'); await big.waitForSelector('.bow');
  console.log('ok   back online: it reaches the other devices');
  await little.click('[data-do="l:play"]'); await little.click('[data-do^="pick:"]'); await little.waitForSelector('text=Go and find');
  await mum.waitForSelector('text=picked'); console.log('ok   the little one’s choice appears for a parent');
  await mum.click('.picked button');
  await mum.click('[data-do="tab:money"]'); await mum.fill('#p1-money', '25'); await mum.click('.inline .main');
  await big.click('[data-do="tab:jars"]'); await big.fill('#big-j-spend', '10'); await big.fill('#big-j-save', '15'); assert.match(await big.textContent('.left'), /^0 left/); await big.click('.split .main');
  await mum.waitForFunction(() => document.querySelector('.jar.save b').textContent === '15'); console.log('ok   pocket money goes in, and she fills the jars');
  await big.click('[data-do="tab:notes"]'); await big.fill('#big-note', 'private-words'); await big.reload(); await big.waitForSelector('.for-big'); await big.click('[data-do="tab:notes"]');
  assert.equal(await big.inputValue('#big-note'), 'private-words');
  assert.ok(!(await mum.evaluate(() => fetch('/api/export').then((r) => r.text()))).includes('private-words')); console.log('ok   the notebook stays on the device');
  assert.deepEqual(errors, []);
} catch (e) { console.error('FAILED', e.message, errors); process.exitCode = 1; } finally { await b.close(); stop(); }
process.exit();
