import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RULES, apply, emptyState, replay, refuse, canSee, lastAlone, freshHeadsups, pickSpark, nextStudy, MEMBERS, DAY } from '../public/core.js';
import { SPARKS } from '../public/sparks.js';

let n = 0;
const ev = (by, type, data, at = 1000 + n) => ({ id: `event-${String(++n).padStart(4, '0')}`, by, type, data, at });
const run = (...events) => { const s = emptyState(); for (const e of events) { assert.equal(refuse(e, s), null, `${e.type} refused`); apply(s, e); } return s; };
const sees = (e, s) => Object.keys(MEMBERS).filter((m) => canSee(e, s, m));

test('a private question reaches only the parent it was sent to', () => {
  const q = ev('big', 'ask.sent', { to: 'p1', text: 'Can I tell you something?', reply: 'talk' });
  const s = run(q);
  assert.deepEqual(sees(q, s), ['p1', 'big']);
  assert.match(refuse(ev('p2', 'ask.answered', { ask: q.id, text: 'hi' }), s), /not here/);
  const a = ev('p1', 'ask.answered', { ask: q.id, text: 'Always.' });
  assert.equal(refuse(a, s), null); apply(s, a);
  assert.deepEqual(sees(a, s), ['p1', 'big']);
});

test('taking back a private question does not reveal it to anyone else', () => {
  const q = ev('big', 'ask.sent', { to: 'p1', text: 'x', reply: 'read' });
  const r = ev('big', 'removed', { id: q.id });
  const s = run(q, r);
  assert.equal(s.asks.length, 0);
  assert.deepEqual(sees(r, s), ['p1', 'big']);
});

test('heads-ups are for parents only and fade after a day', () => {
  const h = ev('p1', 'headsup.sent', { text: 'Go gently tonight' }, 0);
  const s = run(h);
  assert.deepEqual(sees(h, s), ['p1', 'p2']);
  assert.equal(freshHeadsups(s, DAY - 1).length, 1);
  assert.equal(freshHeadsups(s, DAY).length, 0);
});

test('the child decides when a promise was kept', () => {
  const p = ev('p2', 'promise.made', { to: 'big', text: 'Bike ride on Saturday' });
  const s = run(p);
  assert.match(refuse(ev('p2', 'promise.kept', { promise: p.id }), s), /child/);
  assert.equal(refuse(ev('big', 'promise.kept', { promise: p.id }), s), null);
  const l = ev('p2', 'promise.made', { to: 'little', text: 'Pancakes' }); apply(s, l);
  assert.equal(refuse(ev('p1', 'promise.kept', { promise: l.id }), s), null);
  assert.ok(!sees(l, s).includes('big'));
});

test('money never appears, vanishes or goes below zero', () => {
  const s = run(ev('p1', 'money.in', { amount: 2000 }), ev('big', 'money.split', { spend: 1000, save: 800, give: 200 }));
  assert.match(refuse(ev('big', 'money.split', { spend: 1, save: 0, give: 0 }), s), /more than/);
  assert.match(refuse(ev('big', 'money.asked', { jar: 'spend', amount: 1001, what: 'x' }), s), /not enough/);
  const a = ev('big', 'money.asked', { jar: 'spend', amount: 700, what: 'Pens' });
  const b = ev('big', 'money.asked', { jar: 'spend', amount: 700, what: 'Slime' });
  apply(s, a); apply(s, b);
  apply(s, ev('p1', 'money.decided', { request: a.id, yes: true }));
  assert.equal(s.money.spend, 300);
  assert.match(refuse(ev('p2', 'money.decided', { request: a.id, yes: true }), s), /settled/);
  assert.match(refuse(ev('p2', 'money.decided', { request: b.id, yes: true }), s), /not enough/);
  assert.match(refuse(ev('p2', 'money.decided', { request: b.id, yes: false }), s), /why/);
  for (const amount of [0, -5, 1.5, '10', NaN, Infinity]) assert.ok(refuse(ev('p1', 'money.in', { amount }), s), `accepted ${amount}`);
});

test('children cannot act as parents, and nobody can invent event types', () => {
  const s = emptyState();
  assert.match(refuse(ev('big', 'money.in', { amount: 100 }), s), /not yours/);
  assert.match(refuse(ev('little', 'bow.added', { text: 'x', who: ['little'] }), s), /Pick a picture/);
  assert.match(refuse(ev('little', 'bow.added', { text: 'x', spark: 'ramp', who: ['big'] }), s), /Pick a picture/);
  assert.equal(refuse(ev('little', 'bow.added', { text: 'Fast ramp', spark: 'ramp', who: ['little'] }), s), null);
  assert.match(refuse(ev('p1', 'constructor', {}), s), /Unknown/);
  assert.match(refuse(ev('nobody', 'bow.added', { text: 'x', who: ['p1'] }), s), /not yours/);
  assert.ok(refuse(ev('p1', 'bow.added', { text: 'x', who: ['__proto__'] }), s));
  assert.equal(canSee(ev('p1', 'bow.added', {}), s, 'nobody'), false);
});

test('you can take back only your own, and never money', () => {
  const b = ev('p1', 'bow.added', { text: 'Fort', who: ['p1', 'little'] }), m = ev('p1', 'money.in', { amount: 100 });
  const s = run(b, m);
  assert.ok(refuse(ev('p2', 'removed', { id: b.id }), s));
  assert.ok(refuse(ev('p1', 'removed', { id: m.id }), s));
  apply(s, ev('p1', 'removed', { id: b.id }));
  assert.equal(s.bows.length, 0);
});

test('one-on-one time counts only when it was just the two of them', () => {
  const s = run(ev('p1', 'bow.added', { text: 'a', who: ['p1', 'big'] }, 10), ev('p1', 'bow.added', { text: 'b', who: ['p1', 'big', 'little'] }, 20));
  assert.equal(lastAlone(s, 'p1', 'big'), 10);
  assert.equal(lastAlone(s, 'p2', 'big'), null);
});

test('siblings do not see each other’s feelings or money', () => {
  const f = ev('little', 'feeling.shared', { face: 'sad' }), m = ev('p1', 'money.in', { amount: 100 });
  const s = run(f, m);
  assert.deepEqual(sees(f, s), ['p1', 'p2', 'little']);
  assert.deepEqual(sees(m, s), ['p1', 'p2', 'big']);
});

test('the idea picker always answers, fits the time, and does not repeat what was just done', () => {
  for (const child of ['big', 'little', 'both']) for (const mins of [5, 15, 40]) for (const energy of [1, 2, 3]) {
    const s = pickSpark(SPARKS, { child, mins, energy }, []);
    assert.ok(s, `${child} ${mins} ${energy}`); assert.ok(s.mins <= mins);
    const next = pickSpark(SPARKS, { child, mins, energy }, [{ spark: s.id, who: [], at: 1 }]);
    const others = SPARKS.filter((x) => x.id !== s.id && x.mins <= mins && x.energy <= energy && (x.for === 'both' || x.for === child));
    if (others.length && child !== 'both') assert.notEqual(next.id, s.id);
  }
  assert.equal(new Set(SPARKS.map((s) => s.id)).size, SPARKS.length);
});

test('every rule names its writers and readers', () => {
  for (const [k, r] of Object.entries(RULES)) assert.ok(r.by.length && r.ok && r.sees, k);
  assert.deepEqual(replay([]).bows, []);
});

const T0 = Date.parse('2026-03-02T10:00');
let k = 0;
const go = (s, by, type, data, at = T0) => { const e = { id: `extra-${String(++k).padStart(4, '0')}`, at, by, type, data }, no = refuse(e, s); if (!no) apply(s, e); return { no, e }; };

test('children own their looks and interests; a parent only keeps the little one’s', () => {
  const s = emptyState();
  assert.ok(go(s, 'p1', 'look.set', { member: 'big', look: 'ribbon' }).no); assert.ok(go(s, 'p1', 'loves.set', { member: 'big', loves: ['maths'] }).no);
  assert.equal(go(s, 'big', 'look.set', { member: 'big', look: 'ribbon' }).no, null); assert.equal(go(s, 'little', 'look.set', { member: 'little', look: 'cars' }).no, null);
  assert.ok(go(s, 'little', 'look.set', { member: 'big', look: 'sky' }).no); assert.ok(go(s, 'big', 'look.set', { member: 'big', look: 'dinos' }).no);
});

test('ideas follow an interest, and leave with it', () => {
  const all = (loves, child) => { const out = new Set(); for (let t = 0; t < 80; t++) out.add(pickSpark(SPARKS, { child, mins: 40, energy: 3, loves }, [], t).id); return out; };
  assert.ok(!all({ big: [], little: [] }, 'little').has('ramp')); assert.ok(all({ big: [], little: ['cars'] }, 'little').has('ramp'));
  assert.ok(all({ big: ['makeup'], little: [] }, 'both').has('heropaint'));
});

test('outfits and wishes are hers; tests and sessions are shared with parents, never with the sibling', () => {
  const s = emptyState(), see = (e) => ['p1', 'p2', 'big', 'little'].filter((m) => canSee(e, s, m));
  assert.deepEqual(see(go(s, 'big', 'outfit.set', { date: '2026-03-03', wear: { top: 'dress-pink' } }).e), ['big']);
  assert.deepEqual(see(go(s, 'big', 'wish.added', { what: 'Lip balm', amount: 2000, skin: true }).e), ['big']);
  assert.deepEqual(see(go(s, 'big', 'test.added', { subject: 'Maths', date: '2026-03-04' }).e), ['p1', 'p2', 'big']);
  assert.ok(go(s, 'big', 'outfit.set', { date: '2026-03-03', wear: { top: '<img src=x>' } }).no); assert.ok(go(s, 'big', 'outfit.set', { date: 'soon', wear: { top: 'tee-red' } }).no);
  assert.ok(go(s, 'p1', 'study.done', { subject: 'Maths', mins: 15 }).no);
});

test('study is suggested in short, spaced goes and stops once done', () => {
  const s = emptyState(); go(s, 'big', 'test.added', { subject: 'Maths', date: '2026-03-08' });
  const on = (d) => nextStudy(s, Date.parse(`2026-03-0${d}T17:00`)).today?.subject;
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8].map(on), ['Maths', undefined, 'Maths', undefined, 'Maths', 'Maths', undefined]);
  go(s, 'big', 'study.done', { subject: 'maths', mins: 10 }, Date.parse('2026-03-04T16:00')); assert.equal(on(4), undefined);
});

test('a tug rests before the next one', () => {
  const s = emptyState(); assert.equal(go(s, 'little', 'tug.sent', {}).no, null); assert.ok(go(s, 'little', 'tug.sent', {}, T0 + 1000).no); assert.equal(go(s, 'little', 'tug.sent', {}, T0 + 60e3).no, null);
});

test('coming home: a parent sets what is next, only she says she is ready, once a day', () => {
  const s = emptyState();
  assert.ok(go(s, 'big', 'next.set', { date: '2026-03-02', time: '14:15', what: 'Lunch out' }).no); assert.ok(go(s, 'p1', 'next.set', { date: '2026-03-02', time: '25:00', what: 'Lunch out' }).no);
  assert.equal(go(s, 'p1', 'next.set', { date: '2026-03-02', time: '14:15', what: 'Lunch out' }).no, null);
  assert.ok(go(s, 'p1', 'ready.said', { date: '2026-03-02' }).no); assert.equal(go(s, 'big', 'ready.said', { date: '2026-03-02' }).no, null); assert.ok(go(s, 'big', 'ready.said', { date: '2026-03-02' }).no);
});

test('a parent moves the little one along, and the same game grows with him', async () => {
  const { roundsFor, GAMES } = await import('../public/games.js');
  const s = emptyState(); assert.equal(s.grow, 1); assert.ok(go(s, 'little', 'grow.set', { step: 2 }).no); assert.equal(go(s, 'p2', 'grow.set', { step: 3 }).no, null); assert.equal(s.grow, 3);
  for (const step of [1, 2, 3]) for (let d = 0; d < 9; d++) { const r = roundsFor('find', step, d); assert.equal(new Set(r).size, GAMES.find.rounds); assert.ok(r.every((x) => GAMES.find.steps[step - 1].includes(x))); }
});

test('moments: only a parent calls one, leaving reaches both children, the rest only the little one, and they pass', async () => {
  const { momentNow } = await import('../public/core.js'); const s = emptyState(), see = (e) => ['p1', 'p2', 'big', 'little'].filter((m) => canSee(e, s, m));
  assert.ok(go(s, 'big', 'moment.set', { kind: 'go' }).no);
  assert.deepEqual(see(go(s, 'p1', 'moment.set', { kind: 'go' }).e), ['p1', 'p2', 'big', 'little']); assert.ok(momentNow(s, T0 + 60e3)); assert.equal(momentNow(s, T0 + 13 * 60e3), null);
  assert.deepEqual(see(go(s, 'p1', 'moment.set', { kind: 'pit' }).e), ['p1', 'p2', 'little']); go(s, 'p2', 'moment.set', { kind: 'none' }); assert.equal(s.moment, null);
});

test('set once: bedtime comes every night by itself, can be stopped, and a one-off plan beats the usual one', async () => {
  const { momentNow, nextToday } = await import('../public/core.js'); const s = emptyState(), at = (t) => Date.parse('2026-03-02T' + t); // a Monday
  assert.ok(go(s, 'big', 'auto.set', { kind: 'bed', time: '20:00', days: [1] }).no); assert.ok(go(s, 'p1', 'auto.set', { kind: 'next', time: '14:00', days: [1] }).no);
  go(s, 'p1', 'auto.set', { kind: 'bed', time: '20:00', days: [0, 1, 2, 3, 4, 5, 6] }); assert.equal(momentNow(s, at('19:59')), null); assert.equal(momentNow(s, at('20:05')).kind, 'bed'); assert.equal(momentNow(s, at('21:05')), null);
  go(s, 'p2', 'moment.set', { kind: 'none' }, at('20:06')); assert.equal(momentNow(s, at('20:07')), null); assert.equal(momentNow(s, at('20:05') + DAY).kind, 'bed');
  go(s, 'p1', 'auto.set', { kind: 'next', time: '14:00', what: 'Lunch', days: [1] }); assert.equal(nextToday(s, at('12:00')).what, 'Lunch'); assert.equal(nextToday(s, at('12:00') + DAY), null);
  go(s, 'p2', 'next.set', { date: '2026-03-02', time: '15:00', what: 'Mall' }); assert.equal(nextToday(s, at('12:00')).what, 'Mall');
  go(s, 'p1', 'auto.set', { kind: 'bed', time: '', days: [] }); assert.equal(s.auto.bed, undefined);
});

import * as art from '../public/art.js';
test('every garment, colour, pattern and whole look can be drawn and saved', () => {
  const s = emptyState();
  for (const looks of Object.values(art.STYLES)) for (const wear of looks) { assert.equal(go(s, 'big', 'outfit.set', { date: '2026-03-03', wear }).no, null); for (const v of Object.values(wear)) { const [g, c, p = 'plain'] = v.split('-'); assert.ok(art.COLOURS[c] && p in art.PATTERNS && Object.values(art.CLOTHES).flat().includes(g), v); } }
  for (const g of Object.values(art.CLOTHES).flat()) assert.match(art.garment(g + '-pink-gingham'), /<(path|g|circle)/, g);
});
test('snuggle time has its own place in the evening, and the little one is not told', async () => {
  const { snugNow } = await import('../public/core.js'); const s = emptyState(), at = (t) => Date.parse('2026-03-02T' + t);
  const e = go(s, 'p1', 'auto.set', { kind: 'snug', time: '20:30', days: [0, 1, 2, 3, 4, 5, 6] }).e; assert.deepEqual(['p1', 'p2', 'big', 'little'].filter((m) => canSee(e, s, m)), ['p1', 'p2', 'big']);
  assert.equal(snugNow(s, at('16:00')), null); assert.equal(snugNow(s, at('20:00')).time, '20:30'); assert.equal(snugNow(s, at('21:30')), null);
});
