import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay, apply, refuse, canSee, lastAlone, pickSpark, freshHeadsups, emptyState, MEMBERS, RULES, DAY } from '../public/core.js';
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
  assert.match(refuse(ev('little', 'bow.added', { text: 'x', who: ['little'] }), s), /not yours/);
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
