// The family rules. Pure functions, no I/O: the same file runs in the browser and on the server.
// Everything that happens is an event. State is what you get by replaying the events in order.

export const MEMBERS = {
  p1: { role: 'parent', name: 'Mum' },
  p2: { role: 'parent', name: 'Dad' },
  big: { role: 'big', name: 'Big one' },
  little: { role: 'little', name: 'Little one' },
};
export const PARENTS = ['p1', 'p2'];
export const KIDS = ['big', 'little'];
export const JARS = ['spend', 'save', 'give'];
export const FACES = ['happy', 'calm', 'sad', 'cross', 'scared'];
export const DAY = 864e5;
/** Heads-ups between parents are advice for tonight, not a file on a child. They are deleted after a day. */
export const HEADSUP_LIFE = DAY;

const isParent = (m) => MEMBERS[m]?.role === 'parent';
const isMember = (m) => Object.hasOwn(MEMBERS, m);
const text = (v, max = 500) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const optText = (v, max = 500) => v === undefined || v === '' || text(v, max);
const money = (v) => Number.isSafeInteger(v) && v > 0 && v <= 100_000_00;
const zeroOrMoney = (v) => v === 0 || money(v);
const to = (d, by) => (d.to === 'parents' ? PARENTS : [d.to]).includes(by);

/**
 * One entry per event type.
 *  by    which roles may write it
 *  ok    is the data well formed and allowed, given the state so far? Returns a message, or nothing if fine
 *  sees  who may read it. The server never sends an event to anyone else
 */
export const RULES = {
  'member.named': {
    by: ['parent'],
    ok: (d) => (!isMember(d.member) || !text(d.name, 30)) && 'Pick a person and a name up to 30 letters.',
    sees: () => true,
  },
  'bow.added': {
    by: ['parent', 'big'],
    ok: (d) =>
      (!text(d.text, 280) && 'Write a few words about it.') ||
      ((!Array.isArray(d.who) || !d.who.length || !d.who.every(isMember) || new Set(d.who).size !== d.who.length) && 'Choose who was there.') ||
      (!optText(d.spark, 40) && 'Unknown idea.') ||
      (!(d.photo === undefined || /^[a-z0-9-]{8,64}$/i.test(d.photo)) && 'That photo did not upload.'),
    sees: () => true,
  },
  'ask.sent': {
    by: ['big'],
    ok: (d) =>
      (!text(d.text, 1000) && 'Write your question first.') ||
      (!(d.to === 'parents' || isParent(d.to)) && 'Choose who it is for.') ||
      (!['talk', 'write', 'read'].includes(d.reply) && 'Choose how you want your answer.'),
    sees: (e, s, m) => m === e.by || to(e.data, m),
  },
  'ask.answered': {
    by: ['parent'],
    ok: (d, s, by) => {
      const a = s.asks.find((x) => x.id === d.ask);
      if (!a || !to(a, by)) return 'That question is not here.';
      return !optText(d.text, 2000) && 'That answer is too long.';
    },
    sees: (e, s, m) => { const a = s.asks.find((x) => x.id === e.data.ask); return !!a && (m === a.by || to(a, m)); },
  },
  'invite.sent': {
    by: ['big', 'parent'],
    ok: (d, s, by) =>
      (!isMember(d.to) || d.to === by) ? 'Choose who to invite.' : !text(d.text, 200) && 'Say what you want to do together.',
    sees: (e, s, m) => m === e.by || m === e.data.to || (isParent(m) && e.data.to === 'little'),
  },
  'invite.accepted': {
    by: ['big', 'parent'],
    ok: (d, s, by) => { const i = s.invites.find((x) => x.id === d.invite); return (!i || i.to !== by) && 'That invitation is not yours.'; },
    sees: (e, s, m) => { const i = s.invites.find((x) => x.id === e.data.invite); return !!i && (m === i.by || m === i.to); },
  },
  // Only grown-ups make promises here, and the child it was made to is the one who says it was kept.
  'promise.made': {
    by: ['parent'],
    ok: (d) => (!KIDS.includes(d.to) && 'Choose which child.') || (!text(d.text, 200) && 'Write the promise.'),
    sees: (e, s, m) => isParent(m) || m === e.data.to,
  },
  'promise.kept': {
    by: ['big', 'parent'],
    ok: (d, s, by) => {
      const p = s.promises.find((x) => x.id === d.promise);
      if (!p) return 'That promise is not here.';
      if (p.kept) return 'Already kept.';
      return !(p.to === by || (p.to === 'little' && isParent(by))) && 'The child it was made to decides when it is kept.';
    },
    sees: (e, s, m) => { const p = s.promises.find((x) => x.id === e.data.promise); return !!p && (isParent(m) || m === p.to); },
  },
  'headsup.sent': {
    by: ['parent'],
    ok: (d) => !text(d.text, 280) && 'Write the heads-up.',
    sees: (e, s, m) => isParent(m),
  },
  'feeling.shared': {
    by: ['big', 'little'],
    ok: (d) => !FACES.includes(d.face) && 'Pick a face.',
    sees: (e, s, m) => isParent(m) || m === e.by,
  },
  'pick.made': {
    by: ['little'],
    ok: (d) => !text(d.spark, 40) && 'Pick a picture.',
    sees: (e, s, m) => isParent(m) || m === e.by,
  },
  // Money is whole hundredths, never fractions. The app counts it; the grown-ups hold it.
  'money.in': {
    by: ['parent'],
    ok: (d) => (!money(d.amount) && 'Enter an amount.') || (!optText(d.note, 80) && 'That note is too long.'),
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  'money.split': {
    by: ['big'],
    ok: (d, s) => {
      if (!JARS.every((j) => zeroOrMoney(d[j]))) return 'Enter amounts for the jars.';
      const sum = JARS.reduce((n, j) => n + d[j], 0);
      return (sum === 0 || sum > s.money.unsorted) && 'That is more than you have to share out.';
    },
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  'money.asked': {
    by: ['big'],
    ok: (d, s) =>
      (!JARS.includes(d.jar) && 'Choose a jar.') || (!money(d.amount) && 'Enter an amount.') ||
      (!text(d.what, 120) && 'Say what it is for.') ||
      (d.amount > s.money[d.jar] && 'There is not enough in that jar yet.'),
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  'money.decided': {
    by: ['parent'],
    ok: (d, s) => {
      const r = s.money.requests.find((x) => x.id === d.request);
      if (!r || r.decided) return 'That request is already settled.';
      if (typeof d.yes !== 'boolean') return 'Choose yes or not yet.';
      if (!d.yes && !text(d.note, 200)) return 'Say why, so it is a conversation and not a wall.';
      return (d.yes && r.amount > s.money[r.jar] && 'There is not enough in that jar any more.') || (!optText(d.note, 200) && 'That note is too long.');
    },
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  'goal.set': {
    by: ['big'],
    ok: (d) => (!text(d.name, 60) && 'Name your goal.') || (!money(d.amount) && 'Enter what it costs.'),
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  'fund.goal': {
    by: ['parent'],
    ok: (d) => (!text(d.name, 60) && 'Name the adventure.') || (!money(d.amount) && 'Enter what it costs.'),
    sees: () => true,
  },
  'fund.added': { by: ['parent'], ok: (d) => !money(d.amount) && 'Enter an amount.', sees: () => true },
  removed: {
    by: ['parent', 'big'],
    ok: (d, s, by) => {
      const t = s.index[d.id];
      if (!t || t.by !== by) return 'You can only take back your own.';
      return !REMOVABLE.includes(t.type) && 'That one cannot be taken back.';
    },
    sees: (e, s, m) => { const t = s.index[e.data.id]; return !!t && canSee(t, s, m); },
  },
};
const REMOVABLE = ['bow.added', 'ask.sent', 'invite.sent', 'promise.made', 'headsup.sent'];

export function emptyState() {
  return {
    names: Object.fromEntries(Object.entries(MEMBERS).map(([k, v]) => [k, v.name])),
    bows: [], asks: [], invites: [], promises: [], headsups: [], feelings: [], picks: [],
    money: { unsorted: 0, spend: 0, save: 0, give: 0, requests: [], goal: null, log: [] },
    fund: { name: '', amount: 0, saved: 0 },
    index: {}, // id -> { id, type, by, data }
  };
}

/** Apply one accepted event. Mutates and returns the state. */
export function apply(s, e) {
  const d = e.data, item = { id: e.id, at: e.at, by: e.by, ...d };
  s.index[e.id] = e;
  switch (e.type) {
    case 'member.named': s.names[d.member] = d.name.trim(); break;
    case 'bow.added': s.bows.push(item); break;
    case 'ask.sent': s.asks.push({ ...item, answers: [] }); break;
    case 'ask.answered': s.asks.find((x) => x.id === d.ask)?.answers.push(item); break;
    case 'invite.sent': s.invites.push(item); break;
    case 'invite.accepted': { const i = s.invites.find((x) => x.id === d.invite); if (i) i.accepted = e.at; break; }
    case 'promise.made': s.promises.push(item); break;
    case 'promise.kept': { const p = s.promises.find((x) => x.id === d.promise); if (p) p.kept = e.at; break; }
    case 'headsup.sent': s.headsups.push(item); break;
    case 'feeling.shared': s.feelings.push(item); break;
    case 'pick.made': s.picks.push(item); break;
    case 'money.in': s.money.unsorted += d.amount; s.money.log.push(item); break;
    case 'money.split': for (const j of JARS) { s.money[j] += d[j]; s.money.unsorted -= d[j]; } break;
    case 'money.asked': s.money.requests.push(item); break;
    case 'money.decided': {
      const r = s.money.requests.find((x) => x.id === d.request);
      if (r) { r.decided = { yes: d.yes, note: d.note || '', by: e.by, at: e.at }; if (d.yes) s.money[r.jar] -= r.amount; }
      break;
    }
    case 'goal.set': s.money.goal = { name: d.name, amount: d.amount }; break;
    case 'fund.goal': s.fund.name = d.name; s.fund.amount = d.amount; break;
    case 'fund.added': s.fund.saved += d.amount; break;
    case 'removed': for (const k of ['bows', 'asks', 'invites', 'promises', 'headsups']) s[k] = s[k].filter((x) => x.id !== d.id); break;
  }
  return s;
}

export const replay = (events) => events.reduce(apply, emptyState());

/** Why this event is not allowed, or null when it is. The server calls this for every write. */
export function refuse(e, state) {
  const rule = Object.hasOwn(RULES, e?.type) ? RULES[e.type] : null;
  if (!rule) return 'Unknown kind of event.';
  if (typeof e.id !== 'string' || !/^[a-z0-9-]{8,64}$/i.test(e.id)) return 'Bad id.';
  if (!isMember(e.by) || !rule.by.includes(MEMBERS[e.by].role)) return 'This is not yours to do.';
  if (!e.data || typeof e.data !== 'object' || Array.isArray(e.data)) return 'Bad data.';
  return rule.ok(e.data, state, e.by) || null;
}

export function canSee(e, state, member) {
  return isMember(member) && Object.hasOwn(RULES, e.type) && !!RULES[e.type].sees(e, state, member);
}

// ---- Questions the screens ask ----

/** Last time one parent had one child to themselves, or null. */
export function lastAlone(state, parent, child) {
  let at = null;
  for (const b of state.bows)
    if (b.who.length === 2 && b.who.includes(parent) && b.who.includes(child) && (at === null || b.at > at)) at = b.at;
  return at;
}

export const freshHeadsups = (state, now) => state.headsups.filter((h) => now - h.at < HEADSUP_LIFE);

/**
 * Choose one idea. Leaves out what was done lately, and leans toward kinds of time that have been missing.
 * `turn` steps through the shortlist, so "another idea" never repeats until the list is used up.
 */
export function pickSpark(sparks, { child, mins, energy }, bows, turn = 0) {
  const recent = bows.slice(-12);
  const done = new Set(recent.map((b) => b.spark).filter(Boolean));
  const kinds = {};
  for (const b of recent) { const s = sparks.find((x) => x.id === b.spark); if (s) kinds[s.kind] = (kinds[s.kind] || 0) + 1; }
  const fits = (s) => (child === 'both' ? s.for === 'both' : s.for === child || s.for === 'both') && s.mins <= mins;
  let list = sparks.filter((s) => fits(s) && s.energy <= energy && !done.has(s.id));
  if (!list.length) list = sparks.filter(fits);
  if (!list.length) return null;
  // Best match first: missing kinds, then made for this child, then uses the time there is.
  const score = (s) => (kinds[s.kind] || 0) * 10 + (s.for === child ? 0 : 3) + Math.abs(mins - s.mins) / 10 + Math.abs(energy - s.energy);
  list = list.map((s, i) => [score(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  return list[turn % list.length];
}
