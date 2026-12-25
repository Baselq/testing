// The family rules. Pure functions, no I/O: the same file runs in the browser and on the server.
// Everything that happens is an event. State is what you get by replaying the events in order.

export const MEMBERS = {
  p1: { role: 'parent', name: 'Parent' },
  p2: { role: 'parent', name: 'Other parent' },
  big: { role: 'big', name: 'Big one' },
  little: { role: 'little', name: 'Little one' },
};
export const PARENTS = ['p1', 'p2'];
export const KIDS = ['big', 'little'];
export const JARS = ['spend', 'save', 'give'];
export const FACES = ['happy', 'calm', 'sad', 'cross', 'scared'];
export const DAY = 864e5;
/** Each child's app can look like something they love. All of them are free from the start: a look is a taste, not a prize. */
export const LOOKS = { big: ['ribbon', 'bunny', 'night', 'sky'], little: ['cars', 'heroes', 'dinos', 'sky'] };
/** A wish rests this long before the app asks "still want it?". It is a nudge, never a lock. */
export const WISH_REST = 7 * DAY;
const TUG_REST = 30e3;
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
  'home.set': {
    by: ['parent'],
    ok: (d) => (!/^([A-Z]{3})?$/.test(d.currency) && 'Use a three-letter currency, such as EUR.') || (!(Number.isInteger(d.day) && d.day >= 0 && d.day <= 6) && 'Pick a day.'),
    sees: () => true,
  },
  // Moving from one thing to the next, told by the kite and not by a tired voice. Leaving is for everyone; the rest is for the little one.
  'moment.set': {
    by: ['parent'],
    ok: (d) => !['go', 'pit', 'bed', 'none'].includes(d.kind) && 'Unknown moment.',
    sees: (e, s, m) => m !== 'big' || e.data.kind === 'go' || e.data.kind === 'none',
  },
  // Set once, then it runs by itself: bedtime every night, or what there is to look forward to after school.
  'auto.set': {
    by: ['parent'],
    ok: (d) => (!['bed', 'next', 'snug'].includes(d.kind) && 'Unknown timing.') || (!/^(([01]\d|2[0-3]):[0-5]\d)?$/.test(d.time) && 'What time?') || ((!Array.isArray(d.days) || new Set(d.days).size !== d.days.length || !d.days.every((x) => Number.isInteger(x) && x >= 0 && x <= 6)) && 'Pick the days.') || (d.kind === 'next' && d.time && !text(d.what, 60) && 'What is there to look forward to?'),
    sees: (e, s, m) => m !== (e.data.kind === 'bed' ? 'big' : 'little'),
  },
  // Interests are data, because they change. The older child owns hers; a parent keeps the little one's.
  'loves.set': {
    by: ['big', 'parent'],
    ok: (d, s, by) => (!ownsTaste(d.member, by) && 'That is theirs to choose.') || ((!Array.isArray(d.loves) || d.loves.length > 12 || new Set(d.loves).size !== d.loves.length || !d.loves.every((x) => text(x, 24))) && 'Up to twelve, in a word or two each.'),
    sees: () => true,
  },
  'look.set': {
    by: ['big', 'little', 'parent'],
    ok: (d, s, by) => (!(ownsTaste(d.member, by) || (by === 'little' && d.member === 'little')) && 'That is theirs to choose.') || (!LOOKS[d.member].includes(d.look) && 'Unknown look.'),
    sees: () => true,
  },
  // How far along the little one is, chosen by a grown-up who knows him, not worked out from a birthday.
  'grow.set': {
    by: ['parent'],
    ok: (d) => ![1, 2, 3].includes(d.step) && 'Pick a step.',
    sees: () => true,
  },
  // A hello with no words and no reply needed. Only the latest one matters.
  'tug.sent': {
    by: ['parent', 'big', 'little'],
    ok: (d, s, by, at) => at - (s.tugs[by] || 0) < TUG_REST && 'The string is still swinging.',
    sees: () => true,
  },
  // Wishes are hers alone until she asks for one.
  'wish.added': {
    by: ['big'],
    ok: (d) => (!text(d.what, 120) && 'What are you wishing for?') || (!money(d.amount) && 'Enter about how much it costs.') || (!(d.skin === undefined || d.skin === true) && 'Bad data.'),
    sees: (e, s, m) => m === e.by,
  },
  'wish.done': {
    by: ['big'],
    ok: (d, s) => (!s.wishes.some((w) => w.id === d.wish && !w.done) && 'That wish is not here.') || (!['asked', 'goal', 'letgo'].includes(d.how) && 'Bad data.'),
    sees: (e, s, m) => m === e.by,
  },
  // Tomorrow's outfit is a drawing of clothes, never a photo of her. It is hers alone.
  'outfit.set': {
    by: ['big'],
    ok: (d) => (!isDate(d.date) && 'Pick a day.') || ((!d.wear || typeof d.wear !== 'object' || Array.isArray(d.wear) || Object.keys(d.wear).length > 12 || !Object.entries(d.wear).every(([k, v]) => /^[a-z]{2,10}$/.test(k) && /^([a-z]{2,12}-[a-z]{2,10}(-[a-z]{2,10})?|mine:[a-z0-9-]{8,64})$/.test(v))) && 'Pick something to wear.') || (!optText(d.note, 80) && 'That note is too long.'),
    sees: (e, s, m) => m === e.by,
  },
  // Her own clothes, photographed flat. Only she sees them.
  'piece.added': {
    by: ['big'],
    ok: (d) => (!['top', 'bottom', 'shoes', 'extra', 'ears', 'wrist', 'scent'].includes(d.slot) && 'Which kind of thing is it?') || (!/^[a-z0-9-]{8,64}$/i.test(d.photo) && 'That photo did not upload.'),
    sees: (e, s, m) => m === e.by,
  },
  // Coming home: a parent says what there is to look forward to, she decides her own steps, and says when she is ready.
  'next.set': {
    by: ['parent'],
    ok: (d) => (!isDate(d.date) && 'Pick a day.') || (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time) && 'What time?') || (!text(d.what, 60) && 'What is there to look forward to?'),
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  // One outing a week with the older child. A parent offers up to three, so nobody starts from "where shall we go?", and the child decides.
  'outing.offer': {
    by: ['parent'],
    ok: (d) => (!isDate(d.date) && 'Pick a day.') || (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time) && 'What time?') || (!(Array.isArray(d.options) && d.options.length >= 1 && d.options.length <= 3 && d.options.every((x) => text(x, 80))) && 'Offer one to three outings, up to 80 letters each.') || (!['one', 'both', 'all'].includes(d.with) && 'Who is going?'),
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  'outing.pick': {
    by: ['big'],
    ok: (d, s) => (s.outing?.id !== d.offer || !s.outing.options[d.n]) && 'That outing has changed. Look again.',
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  'steps.set': {
    by: ['big'],
    ok: (d) => (!Array.isArray(d.steps) || !d.steps.length || d.steps.length > 5 || !d.steps.every((x) => text(x, 40))) && 'One to five short steps.',
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  'ready.said': {
    by: ['big'],
    ok: (d, s) => (!isDate(d.date) && 'Pick a day.') || (s.ready === d.date && 'You already said so today.'),
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  // School: she writes the plan. Parents see tests and finished sessions, so they can offer company. There are no marks here.
  'test.added': {
    by: ['big'],
    ok: (d) => (!text(d.subject, 30) && 'Which subject?') || (!isDate(d.date) && 'When is it?'),
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  'study.done': {
    by: ['big'],
    ok: (d) => (!text(d.subject, 30) && 'Which subject?') || (!(Number.isInteger(d.mins) && d.mins >= 1 && d.mins <= 60) && 'Bad data.') || (!optText(d.stuck, 200) && 'That is too long.'),
    sees: (e, s, m) => isParent(m) || m === 'big',
  },
  'bow.added': {
    by: ['parent', 'big', 'little'],
    // The little one ties a bow by doing the thing he picked. It is about him, and has no photo.
    ok: (d, s, by) =>
      (by === 'little' && !(d.spark && d.photo === undefined && Array.isArray(d.who) && d.who.length === 1 && d.who[0] === 'little') && 'Pick a picture first.') ||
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
      (!text(d.what, 120) && 'Say what it is for.') || (!(d.skin === undefined || d.skin === true) && 'Bad data.') ||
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
const ownsTaste = (member, by) => (member === 'big' && by === 'big') || (member === 'little' && isParent(by));
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
const REMOVABLE = ['piece.added', 'test.added', 'bow.added', 'ask.sent', 'invite.sent', 'promise.made', 'headsup.sent'];

export function emptyState() {
  return {
    names: Object.fromEntries(Object.entries(MEMBERS).map(([k, v]) => [k, v.name])),
    bows: [], asks: [], invites: [], promises: [], headsups: [], feelings: [], picks: [],
    money: { unsorted: 0, spend: 0, save: 0, give: 0, requests: [], goal: null, log: [] },
    fund: { name: '', amount: 0, saved: 0 },
    home: null, moment: null, hushed: 0, auto: {}, grow: 1, looks: {}, loves: { big: [], little: [] }, tugs: {}, wishes: [], outfits: {}, pieces: [], outing: null, next: null, ready: '', steps: ['Bag down', 'Change', 'Wash face and hands', 'Hair'], tests: [], studied: [],
    index: {}, // id -> { id, type, by, data }
  };
}

/** Apply one accepted event. Mutates and returns the state. */
export function apply(s, e) {
  const d = e.data, item = { id: e.id, at: e.at, by: e.by, ...d };
  s.index[e.id] = e;
  switch (e.type) {
    case 'member.named': s.names[d.member] = d.name.trim(); break;
    case 'home.set': s.home = { currency: d.currency, day: d.day }; break;
    case 'loves.set': s.loves[d.member] = d.loves.map((x) => x.trim()); break;
    case 'look.set': s.looks[d.member] = d.look; break;
    case 'auto.set': if (d.time && d.days.length) s.auto[d.kind] = { time: d.time, days: d.days, what: d.what || '', by: e.by }; else delete s.auto[d.kind]; break;
    case 'moment.set': if (d.kind === 'none') s.hushed = e.at; s.moment = d.kind === 'none' ? null : { id: e.id, kind: d.kind, at: e.at, by: e.by }; break;
    case 'grow.set': s.grow = d.step; break;
    case 'tug.sent': s.tugs[e.by] = Math.max(e.at, s.tugs[e.by] || 0); break;
    case 'outfit.set': s.outfits[d.date] = { wear: d.wear, note: d.note || '' }; break;
    case 'piece.added': s.pieces.push(item); break;
    case 'next.set': s.next = { date: d.date, time: d.time, what: d.what, by: e.by }; break;
    case 'outing.offer': s.outing = { id: e.id, by: e.by, date: d.date, time: d.time, options: d.options.map((x) => x.trim()), with: d.with, pick: null }; break;
    case 'outing.pick': if (s.outing?.id === d.offer) s.outing.pick = d.n; break;
    case 'steps.set': s.steps = d.steps.map((x) => x.trim()); break;
    case 'ready.said': s.ready = d.date; break;
    case 'test.added': s.tests.push(item); break;
    case 'study.done': s.studied.push(item); break;
    case 'wish.added': s.wishes.push(item); break;
    case 'wish.done': { const w = s.wishes.find((x) => x.id === d.wish); if (w) w.done = d.how; break; }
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
    case 'removed': for (const k of ['tests', 'pieces', 'bows', 'asks', 'invites', 'promises', 'headsups']) s[k] = s[k].filter((x) => x.id !== d.id); break;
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
  return rule.ok(e.data, state, e.by, e.at) || null;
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

/** A calendar day on this device, as YYYY-MM-DD. */
export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const daysUntil = (date, now) => Math.round((Date.parse(date) - Date.parse(dayKey(now))) / DAY);

/**
 * The next useful small session: short and spread out, because several short goes beat one long night.
 * Suggested on days 6, 4, 2 and 1 before a test, and not on a day when that subject is already done.
 */
/** Five minutes to leave, then a short while to get out of the door. The others stay up as long as they plausibly last. */
export const LEAVE = 5 * 60e3;
const LASTS = { go: 12 * 60e3, pit: 15 * 60e3, bed: 60 * 60e3 };
const atTime = (now, time) => { const t = new Date(now), [h, m] = time.split(':'); t.setHours(+h, +m, 0, 0); return t.getTime(); };
const autoToday = (s, kind, now) => { const a = s.auto[kind]; return a && a.days.includes(new Date(now).getDay()) ? a : null; };
export function momentNow(s, now) {
  if (s.moment && now - s.moment.at < LASTS[s.moment.kind]) return s.moment;
  const a = autoToday(s, 'bed', now), at = a && atTime(now, a.time);
  return a && now >= at && now - at < LASTS.bed && s.hushed < at ? { id: 'auto-bed-' + dayKey(now), kind: 'bed', at, by: a.by } : null;
}
/** A few minutes that belong to one child, kept before the evening runs out. Shown from three hours before until half an hour after. */
export function snugNow(s, now) { const a = autoToday(s, 'snug', now), at = a && atTime(now, a.time); return a && now > at - 3 * 3600e3 && now < at + 30 * 60e3 ? a : null; }
/** The coming outing, or nothing once its day has passed. */
export const outingNow = (s, now) => (s.outing && s.outing.date >= dayKey(now) ? s.outing : null);
/** What a parent said for today, or the usual thing for this day of the week. */
export function nextToday(s, now) {
  const date = dayKey(now), a = autoToday(s, 'next', now);
  return s.next?.date === date ? s.next : a ? { date, time: a.time, what: a.what, by: a.by } : null;
}

export function nextStudy(state, now) {
  const today = dayKey(now), done = (t) => state.studied.some((x) => dayKey(x.at) === today && x.subject.toLowerCase() === t.subject.toLowerCase());
  const soon = state.tests.map((t) => ({ ...t, left: daysUntil(t.date, now) })).filter((t) => t.left >= 0).sort((a, b) => a.left - b.left);
  return { soon, today: soon.find((t) => [6, 4, 2, 1].includes(t.left) && !done(t)) || null };
}

/** What each child is into now: what was written down, plus the world the little one chose. */
export const interests = (state) => Object.fromEntries(KIDS.map((k) => [k, [...new Set([...state.loves[k], state.looks[k]].filter(Boolean).map((x) => x.toLowerCase()))]]));

/**
 * Choose one idea. Ideas made for an interest appear only while a child has it, so they leave when the interest does.
 * Leaves out what was done lately, and leans toward kinds of time that have been missing.
 * `turn` steps through the shortlist, so "another idea" never repeats until the list is used up.
 */
export function pickSpark(sparks, { child, mins, energy, loves = {} }, bows, turn = 0) {
  const hits = (s) => (s.loves || []).filter((x) => (child === 'both' ? KIDS : [child]).some((k) => loves[k]?.includes(x))).length;
  const recent = bows.slice(-12);
  const done = new Set(recent.map((b) => b.spark).filter(Boolean));
  const kinds = {};
  for (const b of recent) { const s = sparks.find((x) => x.id === b.spark); if (s) kinds[s.kind] = (kinds[s.kind] || 0) + 1; }
  const fits = (s) => (child === 'both' ? s.for === 'both' : s.for === child || s.for === 'both') && s.mins <= mins && (!s.loves || hits(s) > 0);
  let list = sparks.filter((s) => fits(s) && s.energy <= energy && !done.has(s.id));
  if (!list.length) list = sparks.filter(fits);
  if (!list.length) return null;
  // Best match first: missing kinds, then made for this child, then uses the time there is.
  const score = (s) => -6 * hits(s) + (kinds[s.kind] || 0) * 10 + (s.for === child ? 0 : 3) + Math.abs(mins - s.mins) / 10 + Math.abs(energy - s.energy);
  list = list.map((s, i) => [score(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  return list[turn % list.length];
}
