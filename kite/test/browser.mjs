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
  await mum.waitForSelector('text=Welcome to Kite'); 
  await mum.click('.sheet .main'); assert.equal(await mum.locator('.sheet').count(), 1); // names are asked for, not skipped
  // Tap each box, as a finger does. fill() alone never clicks, and once hid that a tap saved and closed the form.
  for (const [m, n] of [['p1', 'Mum'], ['p2', 'Dad'], ['big', 'Maya'], ['little', 'Leo']]) { await mum.click('#p1-n-' + m); await mum.keyboard.type(n); } await mum.click('#p1-cur'); await mum.keyboard.type('sar'); await mum.click('.sheet [data-do="day:5"], .sheet .chips button:nth-child(6)');
  assert.equal(await mum.inputValue('#p1-n-p1'), 'Mum'); await mum.click('.sheet .main'); await mum.waitForSelector('.hero'); await mum.waitForSelector('.sheet', { state: 'detached' });
  await mum.waitForSelector('.begin >> text=Connect the children');
  await mum.click('[data-do=settings]'); await mum.click('#p1-cur'); await mum.waitForTimeout(300); assert.equal(await mum.inputValue('#p1-cur'), 'SAR'); await mum.click('.x'); console.log('ok   tapping a box to type leaves the form open');
  const pair = async (p, member) => {
    await mum.click('[data-do=settings]'); await mum.click(`[data-do="code:${member}"]`);
    const code = await mum.textContent('.code'); const box = await mum.locator('.code').boundingBox(); assert.ok(box.y > 0 && box.y < 844, 'the code is off the screen'); await mum.click('.x');
    await p.goto(URL_); await p.fill('#pair-code', code); await p.click('.pairing .main'); await p.waitForSelector(`.for-${member}`);
  };
  await pair(big, 'big'); await pair(little, 'little'); console.log('ok   three devices paired by code');
  await big.waitForSelector('text=Hi Maya'); await big.click('[data-do="look:ribbon"]'); await big.click('[data-do="love:fashion"]'); await big.click('[data-do="loves-save:big"]'); await big.waitForSelector('.for-big.look-ribbon');
  await little.click('[data-do="world:cars"]'); await little.waitForSelector('.look-cars .t-cars');
  await mum.waitForSelector('.t-cars'); await mum.waitForSelector('.t-ribbon'); console.log('ok   each child picks a world, and it turns up on the parents’ hill');
  const at = await little.evaluate(() => { const r = document.querySelector('.kite').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await little.mouse.click(...at); await mum.waitForSelector('.toast.on >> text=tugged the string'); console.log('ok   a tug on the string is felt on another device');
  await big.click('[data-do="tab:day"]'); await big.click('[data-do="wear:dress"]'); await big.click('[data-do="pattern:gingham"]'); await big.click('[data-do="style:coquette"]');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'); await big.setInputFiles('input[name=piece]', { name: 'top.png', mimeType: 'image/png', buffer: png }); await big.waitForSelector('.rail img.piece'); await big.waitForFunction(() => document.querySelector('.rail img.piece').naturalWidth > 0); await big.click('[data-do=mine]'); await big.waitForSelector('.rail .top img.piece'); if (await big.locator('.rail .bottom svg:not(.hint svg)').count()) throw new Error('From my clothes used something drawn'); console.log('ok   a photo of her own clothes goes into the outfit');
  await big.click('[data-do="style:coquette"]'); await big.click('[data-do="set:occ=wrist"]'); if (await big.getAttribute('[data-do="wear:charms"]', 'aria-pressed') === 'false') await big.click('[data-do="wear:charms"]');
  await big.click('[data-do="wear:watch"]'); await big.click('[data-do="set:occ=extra"]'); await big.click('[data-do="wear:bag"]'); await big.click('[data-do="wear:bow"]'); assert.equal(await big.locator('.rail .extra .many > *').count(), 3); await big.click('[data-do="wear:clips"]'); await big.waitForSelector('.toast.on >> text=3 is the most'); await big.click('[data-do="wear:bow"]'); assert.equal(await big.locator('.rail .extra .many > *').count(), 2); await big.click('[data-do="dye:red"]'); assert.match(await big.getAttribute('.rail .extra', 'aria-label'), /pearls, pink.*bag, red/); assert.equal(await big.getAttribute('[data-do="style:coquette"]', 'aria-pressed'), 'true'); console.log('ok   several accessories together, on and off with one tap');
  await big.click('[data-do=outfit]'); await big.waitForSelector('.week');
  assert.equal(await big.locator('.toast.on >> text=Laid out').count(), 1);
  await mum.click('[data-do="tab:today"]'); await mum.click('[data-do="sheet:outing"]'); await mum.click('#p1-o0'); await mum.fill('#p1-o0', 'The new bakery'); await mum.click('[data-do=outing-send] .main'); await big.click('[data-do="tab:today"]'); await big.click('.outing >> text=The new bakery'); await mum.waitForSelector('.plan >> text=chose it'); assert.equal(await little.evaluate(() => fetch('/api/sync?since=0').then((r) => r.text()).then((t) => t.includes('bakery'))), false); console.log('ok   an outing is offered, she chooses, and it is planned');
  await big.click('[data-do="feel:happy"]'); await big.waitForSelector('[data-do="feel:happy"][aria-pressed=true]'); await big.click('[data-do="feel:sad"]'); await big.waitForSelector('[data-do="feel:sad"][aria-pressed=true]');
  assert.equal(await big.locator('.mood [aria-pressed=true]').count(), 1); await big.locator('.cards [data-do^="card:"]').first().click(); await big.waitForSelector('text=Waiting for a yes'); console.log('ok   a chosen feeling and a sent invitation stay visible');
  await big.click('[data-do="tab:jars"]'); await big.fill('#big-what', 'glitter-wish'); await big.fill('#big-cost', '20'); await big.click('[data-do=wish]'); await big.waitForSelector('text=Day 1 of 7');
  await big.click('[data-do="tab:day"]'); await big.click('[data-do="step:1"]'); await big.click('[data-do=ready]'); await mum.waitForSelector('.toast.on >> text=is ready!'); console.log('ok   “I’m ready” reaches a parent');
  const seen = await mum.evaluate(() => fetch('/api/sync?since=0').then((r) => r.text())); assert.ok(!seen.includes('dress-') && !seen.includes('glitter-wish')); console.log('ok   outfits and wishes are not sent to a parent');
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
  const hold = await little.locator('.hold').boundingBox(); await little.mouse.move(hold.x + 40, hold.y + 20); await little.mouse.down(); await little.waitForSelector('.lfive'); await little.mouse.up(); await little.click('.lfive'); await little.waitForSelector('.lyay');
  await mum.waitForSelector('.toast.on >> text=did it!'); await little.waitForSelector('.ldoor'); console.log('ok   doing it earns a high five, a party and a bow that lands on the parent’s phone');
  await mum.click('[data-do="tab:today"]'); await mum.click('[data-do="moment:go"]'); await little.waitForSelector('.lroad'); await big.waitForSelector('.nextup >> text=Leaving at', { state: 'attached' }).catch(async () => { await big.click('[data-do="tab:today"]'); await big.waitForSelector('.nextup >> text=Leaving at'); });
  await mum.click('[data-do="moment:pit"]'); await little.waitForSelector('.lhow'); await mum.click('[data-do="moment:bed"]'); await little.waitForSelector('.lnight'); await mum.click('[data-do="moment:none"]'); await little.waitForSelector('.ldoor'); console.log('ok   one tap from a parent starts leaving, a pit stop or bedtime on the children’s devices');
  await mum.click('.picked button');
  await mum.click('[data-do="tab:money"]'); await mum.fill('#p1-money', '25'); await mum.click('.inline .main');
  await big.click('[data-do="tab:jars"]'); await big.fill('#big-j-spend', '10'); await big.fill('#big-j-save', '15'); assert.match(await big.textContent('.left'), /^0\D*left/); await big.click('.split .main');
  await mum.waitForFunction(() => document.querySelector('.jar.save b').textContent.startsWith('15')); console.log('ok   pocket money goes in, and she fills the jars');
  await big.click('[data-do="tab:notes"]'); await big.fill('#big-note', 'private-words'); await big.reload(); await big.waitForSelector('.for-big'); await big.click('[data-do="tab:notes"]');
  assert.equal(await big.inputValue('#big-note'), 'private-words');
  assert.ok(!(await mum.evaluate(() => fetch('/api/export').then((r) => r.text()))).includes('private-words')); console.log('ok   the notebook stays on the device');
  // Every form, on every tab and sheet, survives a tap on each of its boxes.
  const sweep = async (p, sheets) => { let n = 0; const boxes = async () => { for (const id of await p.evaluate(() => [...(document.querySelector('.sheet') || document).querySelectorAll('form input[id], form textarea[id]')].map((y) => y.id))) { const sel = `[id="${id}"]`; await p.click(sel); await p.waitForTimeout(30); assert.ok(await p.evaluate((i) => document.activeElement?.id === i, id), 'lost ' + id); n++; } };
    for (const t of await p.$$eval('nav [data-do]', (x) => x.map((y) => y.dataset.do))) { await p.click(`nav [data-do="${t}"]`); await boxes(); for (const a of sheets) { const o = p.locator(`main [data-do="${a}"]`).first(); if (await o.count() && await o.isVisible()) { await o.click(); await boxes(); await p.click('.x'); } } } return n; };
  const taps = (await sweep(mum, ['settings', 'sheet:bow', 'sheet:next', 'sheet:outing', 'sheet:headsup', 'sheet:promise', 'sheet:auto', 'sheet:fund', 'sheet:fundgoal'])) + (await sweep(big, ['sheet:bow', 'sheet:steps', 'sheet:test', 'sheet:goal'])); assert.ok(taps > 20, 'only ' + taps); console.log(`ok   ${taps} boxes tapped, every form stayed open`);
  assert.deepEqual(errors, []);
} catch (e) { console.error('FAILED', e.message, errors); process.exitCode = 1; } finally { await b.close(); stop(); }
process.exit();
