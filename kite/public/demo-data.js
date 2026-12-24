import { DAY } from './core.js';
/** An invented fortnight, so the demo opens in the middle of a life and not on an empty screen. */
export function seed(now) {
  let n = 0; const out = [];
  const add = (daysAgo, by, type, data) => { const e = { id: `sample-${String(++n).padStart(4, '0')}`, at: Math.round(now - daysAgo * DAY), by, type, data }; out.push(e); return e.id; };
  add(20, 'p1', 'member.named', { member: 'big', name: 'Maya' }); add(20, 'p1', 'member.named', { member: 'little', name: 'Leo' });
  add(19, 'p1', 'fund.goal', { name: 'A night in a tent', amount: 60000 }); add(19, 'p2', 'fund.added', { amount: 25000 });
  add(18, 'big', 'goal.set', { name: 'Drawing tablet', amount: 30000 }); add(18, 'p1', 'money.in', { amount: 20000, note: 'What you had saved' }); add(18, 'big', 'money.split', { spend: 4500, save: 13500, give: 2000 });
  add(13, 'p1', 'bow.added', { text: 'Leo hid under the table for the whole of dinner and we all pretended not to know.', who: ['p1', 'p2', 'big', 'little'] });
  add(12, 'big', 'bow.added', { text: 'I taught Dad my game. He lost nine times.', who: ['big', 'p2'], spark: 'teachme' });
  add(11, 'p2', 'bow.added', { text: 'Bear walk to bed. Leo wanted to be a snake, so the stairs took a while.', who: ['p2', 'little'], spark: 'animalwalk' });
  add(10, 'p1', 'bow.added', { text: 'Mint, thyme and a very serious discussion about which one is grumpy.', who: ['p1', 'little'], spark: 'plant' });
  add(9, 'big', 'bow.added', { text: 'Read to Leo with all the voices. He asked for the dragon again.', who: ['big', 'little'], spark: 'readtobro' });
  add(8, 'p1', 'bow.added', { text: 'Errand for two. She told me about the trip on the way home, not on the way there.', who: ['p1', 'big'], spark: 'drive' });
  add(6, 'p2', 'bow.added', { text: 'Spoon floats if you believe in it, according to Leo. It does not.', who: ['p2', 'little'], spark: 'boats' });
  add(5, 'big', 'bow.added', { text: 'Dinner on the floor. We should never use the table again.', who: ['p1', 'p2', 'big', 'little'], spark: 'picnic' });
  add(3, 'p1', 'bow.added', { text: 'Shadow zoo. The rabbit was a hit, the giraffe needs work.', who: ['p1', 'little'], spark: 'shadow' });
  const kept = add(9, 'p2', 'promise.made', { to: 'little', text: 'Pancakes shaped like an L' }); add(7, 'p1', 'promise.kept', { promise: kept });
  add(4, 'p2', 'promise.made', { to: 'big', text: 'Bike ride, just us, this weekend' }); add(2, 'p1', 'promise.made', { to: 'big', text: 'Finish chapter six together' });
  const q = add(6, 'big', 'ask.sent', { to: 'p2', text: 'Did you ever fail a test?', reply: 'write' }); add(5.8, 'p2', 'ask.answered', { ask: q, text: 'Yes. Maths, badly, and I hid the paper for a week. Hiding it was the worst part. Ask me about the drawer.' });
  add(1.6, 'big', 'invite.sent', { to: 'p1', text: 'Night walk, just you and me' });
  add(2, 'p1', 'money.in', { amount: 2500, note: 'This week' });
  add(1, 'big', 'money.asked', { jar: 'spend', amount: 1800, what: 'Fine-line pens' });
  add(0.4, 'p2', 'headsup.sent', { text: 'Hard day with a friend for Maya. She may not bring it up. Go gently.' });
  add(0.3, 'little', 'feeling.shared', { face: 'happy' }); add(0.25, 'big', 'feeling.shared', { face: 'calm' });
  add(0.2, 'big', 'ask.sent', { to: 'p1', text: 'Can I tell you something without you getting worried?', reply: 'talk' });
  add(0.1, 'little', 'pick.made', { spark: 'fort' });
  return out.sort((a, b) => a.at - b.at);
}
