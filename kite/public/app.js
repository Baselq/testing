import { MEMBERS, PARENTS, KIDS, JARS, FACES, DAY, LOOKS, WISH_REST, lastAlone, freshHeadsups, pickSpark, interests, nextStudy, dayKey, momentNow, nextToday, snugNow, outingNow, LEAVE } from './core.js';
import { SPARKS, threeOutings } from './sparks.js';
import { sky, PIC, WORLD, EVERYONE, toyPic, face, icon, TINT, preview, garment, CLOTHES, COLOURS, PATTERNS, STYLES, cover, bunnyFace } from './art.js';
import { play } from './sound.js';
import { roundsFor } from './games.js';
import { api } from './store.js';

const MORE = { extra: ['extra', 'extrab', 'extrac'], ears: ['ears', 'earsb'], wrist: ['wrist', 'wristb', 'wristc'] }, placesOf = (k) => MORE[k] || [k];

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let unit = ''; // the family's currency, if they set one
const cash = (n) => (n / 100).toLocaleString(undefined, { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 }) + unit;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LOVES = { big: ['fashion', 'skincare', 'makeup', 'coquette', 'bunnies', 'cafés', 'sweets', 'bubble tea', 'mall', 'art', 'music', 'baking', 'books', 'science', 'games', 'videos', 'sport'], little: ['cars', 'heroes', 'dinos', 'animals', 'trains', 'space', 'music', 'water'] };
const HERS = { ribbon: 'Pink satin', bunny: 'Porcelain bunny', night: 'Midnight', sky: 'Cherry gingham' };
const dayName = (k) => { const [y, m, d] = k.split('-'); return new Date(+y, m - 1, +d).toLocaleDateString('en-GB', { weekday: 'long' }); };
const LOOK_NAMES = { ribbon: 'Ribbons', bunny: 'Bunny meadow', night: 'Midnight', sky: 'Open sky', cars: 'Cars', heroes: 'Heroes', dinos: 'Dinosaurs' };
const HELLO = { cars: 'Vroom!', dinos: 'Roar!', heroes: 'Hero time!', bunny: 'Hop!', ribbon: '' };
const niceDate = (key) => new Date(key + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const until = (n) => { const [h, m] = n.time.split(':'), t = new Date(); t.setHours(+h, +m, 0, 0); return Math.round((t - Date.now()) / 6e4); };
const wait = (n) => (n > 90 ? `in about ${Math.round(n / 60)} hours` : n > 1 ? `in ${n} minutes` : n > -15 ? 'now' : 'earlier');
const inDays = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
const cents = (v) => Math.round(Number(String(v ?? '').trim().replace(',', '.')) * 100);
const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
const daysAgo = (t) => Math.round((midnight(Date.now()) - midnight(t)) / DAY);
const ago = (t) => { const d = daysAgo(t); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : `${Math.round(d / 7)} weeks ago`; };
const spark = (id) => SPARKS.find((s) => s.id === id);
const btn = (act, label, cls = '') => `<button type="button" class="${cls}" data-do="${act}">${label}</button>`;
const chips = (name, options, now, label) => `<div class="chips" role="group" aria-label="${label}">${options.map(([v, t]) => `<button type="button" aria-pressed="${String(v) === String(now)}" data-do="set:${name}=${v}">${esc(t)}</button>`).join('')}</div>`;

const arrow = (d, label) => `<svg viewBox="0 0 24 24" aria-label="${label}"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const clock = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const NIGHT = [['pyjamas', 'Pyjamas'], ['teeth', 'Teeth'], ['story', 'One story'], ['hug', 'Big hug']];
const BACK = btn('l:home', arrow('M15 5l-7 7 7 7', 'Back'), 'lback');

const TABS = {
  parent: [['today', 'Today', 'sky'], ['us', 'Us', 'us'], ['money', 'Money', 'jar'], ['sunday', 'Together', 'sun']],
  big: [['today', 'Home', 'bow'], ['day', 'My day', 'day'], ['ask', 'Ask', 'ask'], ['jars', 'Bank', 'card'], ['notes', 'Diary', 'book']],
};

/** One person's app, drawn into one element. The demo mounts two of these side by side. */
export class Door {
  constructor(root, store, me) {
    this.root = root; this.store = store;
    this.f = {}; // everything typed or chosen, kept here so a redraw never loses it
    root.addEventListener('click', (e) => { const t = e.target.closest('[data-do]'); if (t && t.tagName !== 'FORM' && root.contains(t)) this.run(t.dataset.do, t); });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.sheet) return this.close();
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-do]')) { e.preventDefault(); this.run(e.target.dataset.do, e.target); }
    });
    root.addEventListener('input', (e) => { const t = e.target; if (!t.name) return; if (t.name === 'notebook') store.setNotes(t.value); else if (t.type === 'checkbox') this.f[t.name] = t.checked; else if (t.type !== 'file') this.f[t.name] = t.value; if (t.name.startsWith('j-')) this.leftover(); });
    root.addEventListener('change', (e) => { if (e.target.type === 'file') this.photo(e.target); });
    root.addEventListener('submit', (e) => { e.preventDefault(); this.run(e.target.dataset.do, e.target); });
    root.addEventListener('focusout', () => setTimeout(() => this.stale && !this.typing() && this.draw(), 80));
    this.off = store.subscribe(() => (this.typing() ? (this.stale = true) : this.draw()));
    // Bedtime and “leaving at” arrive by the clock, so look at it now and then.
    this.beat = setInterval(() => { if (!this.typing() && !document.hidden) this.draw(); }, 20e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !this.typing()) this.draw(); });
    this.become(me);
  }
  become(me) { this.me = me; this.role = MEMBERS[me].role; this.tab = 'today'; this.sheet = null; this.handed = false; this.little = 'home'; this.html = null; this.seen = null; this.f = { child: 'both', mins: 15, energy: 1, turn: 0, reply: 'talk', to: 'p1', jar: 'spend', occ: 'top', col: 'pink', mins2: 15 }; this.draw(); }
  /** The first time each person opens it. */
  firstRun() { if (this.me === 'p1' && !this.s.home) this.open('welcome'); if (this.me === 'big' && !this.s.looks.big) this.open('mine'); }
  typing() { const a = document.activeElement; return a && this.root.contains(a) && a.matches('input,textarea') && a.type !== 'file'; }
  name(m) { return m === this.me ? 'you' : m === 'parents' ? 'both of you' : this.s.names[m]; }
  Name(m) { return m === this.me ? 'You' : this.s.names[m]; }
  say(msg) { const t = this.root.querySelector('.toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('on'), 3600); }
  open(name, arg) { this.sheet = [name, arg]; this.last = document.activeElement?.dataset?.do; this.draw(); this.root.querySelector('.sheet h2')?.focus(); }
  close() { this.sheet = null; this.draw(); if (this.last) this.root.querySelector(`[data-do="${CSS.escape(this.last)}"]`)?.focus(); }
  send(type, data, done) { const no = this.store.send(this.me, type, data); if (no) { this.say(no); return false; } if (done) this.say(done); return true; }

  draw() {
    this.stale = false; this.s = this.store.state(this.me); unit = this.s.home?.currency ? '\u00a0' + this.s.home.currency : '';
    const news = this.news();
    const scroller = this.root.querySelector('main'), top = scroller?.dataset.tab === this.tab ? scroller.scrollTop : 0;
    if (this.role === 'little') this.follow();
    const page = this.kid ? this.littlePage() + (this.handed ? `<button type="button" class="lout" aria-label="Grown-ups: hold to go back to your side">${icon('close')}<small>Hold</small></button>` : '') : `<main data-tab="${this.tab}">${this[this.role + '_' + this.tab]()}</main><nav aria-label="Main">${TABS[this.role].map(([id, t, i]) => `<button type="button" data-do="tab:${id}" ${id === this.tab ? 'aria-current="page"' : ''}>${icon(i)}<span>${t}</span></button>`).join('')}</nav>`;
    const html = page + (this.sheet ? `<div class="veil" data-do="close"></div><section class="sheet" role="dialog" aria-modal="true"><button type="button" class="x" data-do="close" aria-label="Close">${icon('close')}</button>${this['sheet_' + this.sheet[0]](this.sheet[1])}</section>` : '') + '<p class="toast" role="status"></p>';
    this.root.className = `door for-${this.kid ? 'little' : this.role} on-${this.kid ? this.little : this.tab} look-${this.look()}`;
    // Same picture as before: leave the page alone, so a message or a moving kite is not cut short by a sync.
    if (html === this.html && this.root.firstChild) return this.announce(news);
    // A sheet that was already open stays where it was scrolled, and does not slide in again.
    const was = this.root.querySelector('.sheet'), down = was && this.shown === this.sheet?.[0] ? was.scrollTop : null;
    this.html = html; this.root.innerHTML = html; this.shown = this.sheet?.[0];
    if (down !== null) { const el = this.root.querySelector('.sheet'); if (el) { el.style.animation = 'none'; el.scrollTop = down; } }
    const m = this.root.querySelector('main'); if (m) m.scrollTop = top;
    this.wireHold(); this.announce(news); this.tick();
    if (this.store.trouble) { const t = this.store.trouble; this.store.trouble = null; this.say(t); }
  }

  /** A moment sent by a parent takes over his screen once. */
  follow() {
    const m = momentNow(this.s, Date.now());
    if (m && m.id !== this.followed) { this.followed = m.id; this.begin(m.kind); }
    else if (!m && ['go', 'pit', 'bed'].includes(this.little)) this.little = 'home';
  }
  begin(kind) { this.little = kind; this.f.bed = 0; this.f.picked = null; setTimeout(() => { if (kind === 'go') { play('tug'); this.speak('Five more minutes. Then we go!'); } if (kind === 'pit') { play(this.look()); this.speak('Pit stop! How will you get there?'); } if (kind === 'bed') this.speak('Night time. First, pyjamas.'); }, 50); }
  scene() {
    const s = this.s, m = momentNow(s, Date.now());
    if (this.little === 'go') {
      const gone = m ? Date.now() - m.at : 0, left = LEAVE - gone; clearTimeout(this.gt);
      if (left <= 0) return `<div class="lfind now"><h1>Time to go!</h1><div class="lpic">${PIC.shoes}</div>${btn('scene-pick:shoes', 'Shoes on!', 'lgot')}</div>`;
      this.gt = setTimeout(() => { play(this.look()); this.speak('Time to go! Shoes on!'); this.draw(); }, left);
      const toy = this.look() === 'sky' ? 'cars' : this.look();
      return `<div class="lroad"><h1>Soon we go</h1><div class="lane"><span class="flag" aria-hidden="true"></span><div class="run" style="--d:${LEAVE / 1e3}s;--g:-${Math.round(gone / 1e3)}s">${toyPic(toy)}</div></div></div>`;
    }
    if (this.little === 'pit') return `<div class="lfind"><h1>Pit stop!</h1><div class="lhow">${[['cars', 'Drive'], ['dinos', 'Stomp'], ['heroes', 'Fly']].map(([t, l]) => btn('scene-pick:pit:' + t, `${toyPic(t)}<span>${l}</span>`)).join('')}</div></div>`;
    const n = this.f.bed || 0, step = NIGHT[n];
    return `<div class="lnight" style="--n:${n}">${step ? `<h1>${step[1]}</h1><button type="button" class="lpic" data-do="bed-next" aria-label="${step[1]}, done">${PIC[step[0]]}</button><p class="pips" aria-hidden="true">${NIGHT.map((_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</p>` : `<svg viewBox="0 0 200 130" class="moon" aria-hidden="true"><path d="M112 18a48 48 0 1 0 38 78a42 42 0 0 1-38-78Z" fill="#ffe7a3"/></svg><h1>Goodnight, ${esc(s.names.little)}</h1><button type="button" class="hold" aria-label="Grown-ups: hold to finish"><i></i><span>Grown-ups: hold to finish</span></button>`}</div>`;
  }
  today() { return nextToday(this.s, Date.now()); }
  /** The little one's app, on his own iPad or on a parent's phone that has been handed over. */
  get kid() { return this.role === 'little' || (this.role === 'parent' && !!this.handed); }
  look() { if (this.kid) return this.s.looks.little || 'sky'; return this.role === 'parent' ? 'sky' : this.s.looks[this.me] || 'sky'; }
  toys() { const k = this.s.looks, all = this.kid ? [k.little] : this.role === 'parent' ? [k.big, k.little] : [k[this.me]]; return [...new Set(all.filter((x) => x && x !== 'sky' && x !== 'night'))]; }
  sky(o = {}) { return sky(this.s.bows, { look: this.look(), toys: this.toys(), tug: true, ...o }); }
  /** What other people did since this device last drew: a new bow, or a tug on the string. */
  news() {
    const s = this.s, last = this.seen, out = [];
    if (last) {
      if (this.role === 'parent' && s.ready !== last.ready && s.ready === dayKey(Date.now())) out.push(['ready', 'big']);
      if (this.role === 'big' && s.moment?.kind === 'go' && s.moment.id !== last.moment && momentNow(s, Date.now())) out.push(['go', s.moment.by]);
      const b = s.bows.filter((x) => x.by !== this.me && !last.bows.has(x.id)).at(-1); if (b) out.push(['bow', b.by]);
      for (const m of Object.keys(s.tugs)) if (m !== this.me && s.tugs[m] > (last.tugs[m] || 0)) out.push(['tug', m]);
    }
    this.seen = { bows: new Set(s.bows.map((x) => x.id)), tugs: { ...s.tugs }, ready: s.ready, moment: s.moment?.id };
    return out;
  }
  announce(news) {
    for (const [what, m] of news) {
      const who = this.s.names[m];
      if (what === 'go') { play('tug'); this.wobble(); this.say(`${who}: leaving at ${clock(this.s.moment.at + LEAVE)}`); continue; }
      if (what === 'ready') { play('tie'); this.restart(this.root.querySelector('.kitebox'), 'cheer'); this.say(`${who} is ready!`); continue; }
      if (what === 'bow') { this.flyIn(); const b = this.s.bows.filter((x) => x.by === m).at(-1); this.say(m === 'little' && b ? `${who} did it! ${b.text}` : `${who} tied a bow`); } else { this.wobble(); play('tug'); this.say(`${who} tugged the string. Hello!`); }
      if (this.role === 'little') this.speak(what === 'bow' ? `${who} tied a bow!` : `${who} says hello!`);
    }
  }
  restart(el, cls) { if (!el) return; el.classList.remove(cls); el.getBoundingClientRect(); el.classList.add(cls); }
  flyIn() { play('tie'); this.restart([...this.root.querySelectorAll('.bow')].at(-1), 'new'); this.restart(this.root.querySelector('.kitebox'), 'cheer'); }
  wobble() { this.restart(this.root.querySelector('.kitebox'), 'tugged'); }

  // ---------- parents ----------
  parent_today() {
    const s = this.s, h = freshHeadsups(s, Date.now()).filter((x) => x.text), pick = s.picks.at(-1);
    const idea = this.idea();
    const asks = this.waiting(), inv = s.invites.filter((i) => i.to === this.me && !i.accepted), req = s.money.requests.filter((r) => !r.decided);
    const need = [
      ...asks.map((a) => ['answer:' + a.id, this.Name('big'), a.reply === 'talk' ? 'wants to talk to you' : a.reply === 'write' ? 'asked you something' : 'left you something to read', a.text]),
      ...inv.map((i) => ['yes-invite:' + i.id, this.Name(i.by), 'invited you', i.text]),
      ...req.map((r) => ['decide:' + r.id, this.Name('big'), `asked for ${cash(r.amount)}`, r.what]),
    ];
    const tugs = Object.keys(s.tugs).filter((m) => m !== this.me && daysAgo(s.tugs[m]) === 0).map((m) => esc(s.names[m])), exam = nextStudy(s, Date.now()).soon.find((t) => t.left <= 3);
    return `<header class="hero">${this.sky()}<h1>${s.bows.length ? `${s.bows.length} ${s.bows.length === 1 ? 'moment' : 'moments'} on the tail` : 'Welcome to Kite'}</h1>${btn('settings', icon('gear'), 'gear')}</header>
    ${this.store.waiting ? '<p class="quiet pad">Saved on this phone. It will send when you are back online.</p>' : ''}
    ${this.start()}
    <section class="nowrow"><h2>Right now</h2><div class="now3">${[['go', 'shoes', 'Leaving in 5'], ['pit', 'pit', 'Pit stop'], ['bed', 'story', 'Bedtime']].map(([k, p, l]) => `<button type="button" data-do="moment:${k}" aria-pressed="${momentNow(s, Date.now())?.kind === k}">${PIC[p]}<span>${l}</span></button>`).join('')}</div>${this.moment()}</section>
    ${need.length ? `<section><h2>Waiting for you</h2><ul class="list">${need.map(([a, who, what, t]) => `<li><button type="button" data-do="${a}"><span><b>${esc(who)}</b> ${esc(what)}</span><q>${esc(t)}</q></button></li>`).join('')}</ul></section>` : ''}
    ${this.caught(tugs)}
    ${this.outingLine()}
    ${exam ? `<p class="heads"><b>${esc(s.names.big)}</b> has ${esc(exam.subject)} ${inDays(exam.left)}. Offer company, not questions.</p>` : ''}
    ${h.map((x) => `<p class="heads"><b>${esc(this.Name(x.by))}:</b> ${esc(x.text)} <small>Gone tomorrow</small></p>`).join('')}
    <section class="idea"><h2>${idea ? esc(idea.title) : 'Nothing fits that'}</h2><p>${idea ? esc(this.told(idea.how)) : 'Give it a little more time or energy.'}</p>
      ${pick && daysAgo(pick.at) === 0 && spark(pick.spark) ? `<p class="picked">${esc(this.Name('little'))} picked “${esc(spark(pick.spark).title)}” today. ${btn('use:' + pick.spark, 'Do that one', 'link')}</p>` : ''}
      <details class="tune"${this.f.tune ? ' open' : ''}><summary>For ${esc(this.f.child === 'both' ? 'both' : s.names[this.f.child])}, ${+this.f.mins === 40 ? 'an hour or so' : `${this.f.mins} minutes`}, ${{ 1: 'tired', 2: 'fine', 3: 'full of energy' }[this.f.energy]}. Change</summary>
      ${chips('child', [['big', s.names.big], ['little', s.names.little], ['both', 'Both']], this.f.child, 'Who with')}
      ${chips('mins', [[5, '5 min'], [15, '15 min'], [40, 'An hour or so']], this.f.mins, 'How long')}
      ${chips('energy', [[1, 'I’m tired'], [2, 'I’m fine'], [3, 'Let’s go']], this.f.energy, 'Your energy')}
      </details>
      <div class="row">${btn('did', 'We did it', 'main')}${btn('another', 'Another idea')}</div></section>
    <div class="row pad">${btn('sheet:bow', icon('plus') + 'Tie a bow')}${btn('sheet:next', 'What’s next today')}${btn('sheet:headsup', `Heads-up to ${esc(this.s.names[this.other()])}`)}</div>`;
  }
  /** What happened while this parent was busy. Nothing to fill in, nothing to keep up with. */
  caught(tugs) {
    const s = this.s, since = Date.now() - DAY, recent = (x) => x.at > since, out = [], who = (m) => esc(s.names[m]), n = this.today();
    if (n) out.push(`${esc(n.what)} at ${n.time}. ${s.ready === n.date ? `${who('big')} is ready` : `${who('big')} knows`}`);
    const sn = snugNow(s, Date.now()); if (sn) out.push(`Snuggle with ${who('big')} at ${sn.time}, before the evening runs out`);
    if (tugs.length) out.push(`${tugs.join(' and ')} tugged the string. Tap the kite to say hello back`);
    if (!n && s.ready === dayKey(Date.now())) out.push(`${who('big')} said “I’m ready”`);
    const pr = s.promises.find((p) => p.by === this.me && !p.kept); if (pr) out.push(`You promised ${who(pr.to)}: “${esc(pr.text)}”`);
    const st = s.studied.filter(recent).at(-1); if (st) out.push(`${who('big')} did ${st.mins} minutes of ${esc(st.subject)}`);
    const did = s.bows.filter((b) => b.by === 'little' && recent(b)); if (did.length) out.push(`${who('little')} did ${did.slice(-2).map((b) => `“${esc(b.text)}”`).join(' and ')}`);
    const o = this.other(), t = s.bows.filter((b) => recent(b) && b.who.includes(o) && b.who.some((m) => KIDS.includes(m)) && !b.who.includes(this.me)).at(-1); if (t) out.push(`${who(o)} and ${t.who.filter((m) => KIDS.includes(m)).map(who).join(' and ')}: ${esc(t.text)}`);
    return out.length ? `<section class="caught"><h2>Good to know</h2><ul>${out.map((x) => `<li>${x}</li>`).join('')}</ul></section>` : '';
  }
  sheet_auto() {
    const s = this.s, f = this.f, b = s.auto.bed, n = s.auto.next, school = s.home?.day === 5 ? [0, 1, 2, 3, 4] : [1, 2, 3, 4, 5]; f.adays ??= n?.days ?? school;
    return `<h2 tabindex="-1">Set once</h2><p>Kite does these by itself, so nobody has to remember. Leave a time empty to switch it off.</p><form data-do="auto">
      <h3>Bedtime for ${esc(s.names.little)}</h3><label>Every night at<input id="${this.me}-ab" type="time" name="abed" value="${esc(f.abed ?? b?.time)}"></label><p class="quiet">The lights go down at that time on any screen where Kite is open for ${esc(s.names.little)}. To make it earlier, move it by about 15 minutes every few nights and keep the morning fixed.</p>
      <h3>Snuggle with ${esc(s.names.big)}</h3><label>Every night at<input id="${this.me}-as" type="time" name="asnug" value="${esc(f.asnug ?? s.auto.snug?.time)}"></label><p class="quiet">Ten minutes with its own time, so it does not depend on how late it gets. It is not a prize.</p>
      <h3>After school for ${esc(s.names.big)}</h3><label>What comes next<input id="${this.me}-aw" name="awhat" maxlength="60" placeholder="Lunch together" value="${esc(f.awhat ?? n?.what)}"></label><label>At<input id="${this.me}-an" type="time" name="anext" value="${esc(f.anext ?? n?.time)}"></label>
      <div class="chips" role="group" aria-label="Which days">${DAYS.map((d, i) => `<button type="button" aria-pressed="${f.adays.includes(i)}" data-do="aday:${i}">${d.slice(0, 3)}</button>`).join('')}</div><button class="main">Save</button></form>`;
  }
  /** Ideas are written about “the older one”; on this phone they have names. */
  told(t) { const n = this.s.names; return t.replace(/\bthe (older|big) (one|child)\b/gi, () => n.big).replace(/\bthe younger one\b/gi, () => n.little); }
  moment() {
    const s = this.s, m = momentNow(s, Date.now()), little = esc(s.names.little);
    if (!m) return `<p class="quiet">One tap, and the kite tells them for you. ${btn('sheet:auto', s.auto.bed || s.auto.next ? 'Change the timings' : 'Set once, runs by itself', 'link')} ${btn('hand', `Hand this phone to ${little}`, 'link')}</p>`;
    return `<p class="quiet">${{ go: `Leaving at ${clock(m.at + LEAVE)}. Both children can see it.`, pit: `${little} is being called in.`, bed: `The lights are going down for ${little}.` }[m.kind]} ${btn('hand:' + m.kind, 'Show it on this phone', 'link')} ${btn('moment:none', 'Stop', 'link')}</p>`;
  }
  other() { return PARENTS.find((p) => p !== this.me); }
  waiting() { return this.s.asks.filter((a) => !a.answers.length && a.by !== this.me); }
  idea() { if (this.f.fixed) return spark(this.f.fixed); return pickSpark(SPARKS, { child: this.f.child, mins: +this.f.mins, energy: +this.f.energy, loves: interests(this.s) }, this.s.bows, this.f.turn); }

  parent_us() {
    const s = this.s, rows = KIDS.flatMap((k) => PARENTS.map((p) => [k, p, lastAlone(s, p, k)]));
    const longest = [...rows].sort((a, b) => (a[2] ?? 0) - (b[2] ?? 0))[0];
    const feel = (k) => s.feelings.filter((f) => f.by === k).slice(-5);
    return `<header class="top"><h1>Just the two of you</h1><p>${longest[2] === null ? `${esc(this.Name(longest[1]))} and ${esc(s.names[longest[0]])} have no time alone on the tail yet.` : `${esc(this.Name(longest[1]))} and ${esc(s.names[longest[0]])} are next.`}</p></header>
    <section>${KIDS.map((k) => `<div class="pairs"><h3>${esc(s.names[k])}</h3>${PARENTS.map((p) => { const at = lastAlone(s, p, k), d = at === null ? 14 : Math.min(14, daysAgo(at)); return `<div class="pair" style="--c:${TINT[p]}"><span>with ${esc(this.name(p))}</span><i style="width:${Math.max(6, 100 - d * 6.5)}%"></i><b>${at === null ? 'not yet' : ago(at)}</b></div>`; }).join('')}</div>`).join('')}
    <p class="quiet">The bar shortens as the days pass. Only the two of you see this.</p></section>
    <section><h2>Into right now</h2>${KIDS.map((k) => `<div class="into"><h3>${esc(s.names[k])}</h3><p class="tags">${s.loves[k].map((x) => `<span>${esc(x)}</span>`).join('') || '<em>Nothing written yet</em>'}</p>${k === 'little' ? btn('sheet:loves', 'Change') : ''}</div>`).join('')}<p class="quiet">Ideas follow these. ${esc(s.names.big)} keeps that list alone. Try “show me” before “tell me”.</p></section>
    ${this.school()}
    <section><h2>What we promised</h2>${this.promises(s.promises, true)}${btn('sheet:promise', icon('plus') + 'Make a promise')}</section>
    <section><h2>How they said they felt</h2>${KIDS.map((k) => `<div class="feel"><b>${esc(s.names[k])}</b>${feel(k).map((f) => `<span title="${f.face}, ${ago(f.at)}">${face(f.face)}<small>${ago(f.at)}</small></span>`).join('') || '<span class="quiet">Nothing shared yet</span>'}</div>`).join('')}</section>`;
  }
  school() {
    const s = this.s, soon = nextStudy(s, Date.now()).soon, last = s.studied.slice(-3).reverse();
    if (!soon.length && !last.length) return '';
    return `<section><h2>${esc(s.names.big)} and school</h2>${soon.length ? `<ul class="list plain">${soon.slice(0, 3).map((t) => `<li><div><p><b>${esc(t.subject)}</b> ${inDays(t.left)}</p></div></li>`).join('')}</ul>` : ''}${last.map((x) => `<p>${esc(x.subject)}, ${x.mins} minutes ${ago(x.at)}${x.stuck ? `. What stuck: “${esc(x.stuck)}”` : ''}</p>`).join('')}<p class="quiet">${esc(s.names.big)} adds these. Ask what was interesting, not what mark to expect.</p></section>`;
  }
  promises(list, parent) {
    const open = list.filter((p) => !p.kept), kept = list.filter((p) => p.kept).length;
    return (open.length ? `<ul class="list plain">${open.map((p) => `<li><div><span><b>${esc(this.Name(p.by))}</b> to ${esc(this.name(p.to))}, ${ago(p.at)}</span><p>${esc(p.text)}</p></div>${p.to === this.me || (parent && p.to === 'little') ? btn('kept:' + p.id, 'Kept') : `<small>${esc(this.s.names[p.to])} marks it</small>`}</li>`).join('')}</ul>` : '<p class="quiet">No open promises.</p>') + (kept ? `<p class="quiet">${kept} kept so far.</p>` : '');
  }
  parent_money() {
    const m = this.s.money, f = this.s.fund, req = m.requests.filter((r) => !r.decided);
    return `<header class="top"><h1>${esc(this.s.names.big)}’s jars</h1><p>You hold the money. The app keeps count.</p></header>
    <section>${this.jars()}${m.goal ? this.goal() : ''}${req.map((r) => `<div class="req"><p><b>${esc(r.what)}</b><br>${cash(r.amount)} from ${r.jar}${r.skin ? '. Goes on skin' : ''}</p>${btn('decide:' + r.id, 'Answer', 'main')}</div>`).join('')}
    <form class="inline" data-do="money-in"><label>Add pocket money<input id="${this.me}-money" name="amount" inputmode="decimal" autocomplete="off" placeholder="25" value="${esc(this.f.amount)}"></label><button class="main">Add</button></form>
    <p class="quiet">Pocket money comes because it is the day for it, not for good behaviour or chores.</p></section>
    <section class="fund"><h2>${esc(f.name || 'A family adventure')}</h2><p class="big">${cash(f.saved)} <small>of ${cash(f.amount)}</small></p><div class="bar"><i style="width:${f.amount ? Math.min(100, (f.saved / f.amount) * 100) : 0}%"></i></div>
    <p>Everyone sees this one, so a skipped takeaway can turn into a tent.</p>
    <div class="row">${btn('sheet:fund', 'Add to it')}${btn('sheet:fundgoal', 'Change the adventure')}</div></section>`;
  }
  jars() { const m = this.s.money; const most = Math.max(...JARS.map((j) => m[j]), 1); return `<div class="jars">${JARS.map((j) => `<div class="jar ${j}"><svg viewBox="0 0 80 100" aria-hidden="true"><path d="M20 6h40v10H20Z" fill="var(--lid)"/><path d="M16 20h48c6 6 10 12 10 22v38c0 9-5 14-14 14H20C11 94 6 89 6 80V42c0-10 4-16 10-22Z" fill="var(--glass)"/><clipPath id="${this.me}-${j}"><path d="M16 20h48c6 6 10 12 10 22v38c0 9-5 14-14 14H20C11 94 6 89 6 80V42c0-10 4-16 10-22Z"/></clipPath><rect clip-path="url(#${this.me}-${j})" x="0" width="80" height="80" y="${94 - (m[j] / most) * 62}" fill="var(--in)"/><path d="M16 44v30" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/></svg><b>${cash(m[j])}</b><span>${{ spend: 'Spend', save: 'Save', give: 'Give' }[j]}</span></div>`).join('')}</div>`; }
  goal() { const m = this.s.money, p = Math.min(100, (m.save / m.goal.amount) * 100); return `<div class="goal"><p><b>${esc(m.goal.name)}</b> ${cash(m.save)} of ${cash(m.goal.amount)}</p><div class="bar"><i style="width:${p}%"></i></div></div>`; }
  parent_sunday() {
    const s = this.s, week = s.bows.filter((b) => daysAgo(b.at) < 7), open = s.promises.filter((p) => !p.kept);
    const kept = s.promises.filter((p) => p.kept && daysAgo(p.kept) < 7);
    const next = pickSpark(SPARKS, { child: 'both', mins: 40, energy: 3, loves: interests(s) }, s.bows, this.f.next || 0);
    const steps = [
      ['Look at the week', week.length ? `${week.length} ${week.length === 1 ? 'bow' : 'bows'} this week. Let ${esc(s.names.little)} tap them, and each of you choose a favourite.` : 'A quiet week. Tell one story from an older bow.', btn('tail', 'Open the tail')],
      ['One thank you each', 'Go round the table. Say it to a person, about something they did.', ''],
      ['Our promises', open.length ? `${open.length} still open${kept.length ? `, ${kept.length} kept` : ''}. If one slipped, say so first and give it a new day.` : 'Nothing open. Make one small one.', btn('tab:us', 'See them')],
      ['Money, two minutes', s.money.unsorted ? `${esc(s.names.big)} has ${cash(s.money.unsorted)} to share between the jars.` : `The fund for ${esc((s.fund.name || 'our adventure').toLowerCase())} is at ${cash(s.fund.saved)}.`, ''],
      ['Screens, two minutes', 'Look at it together, theirs and yours.', btn('sheet:screens', 'Show me where')],
      ['Choose next week’s adventure', `<b>${esc(next.title)}.</b> ${esc(next.how)}`, btn('next', 'A different one') + btn('sheet:outing', `One outing with ${esc(s.names.big)}`)],
    ];
    return `<header class="top"><h1>Fifteen minutes on ${DAYS[s.home?.day ?? 0]}</h1><p>One phone in the middle of the table. A child holds it.</p></header><section><ol class="steps">${steps.map(([t, p, b]) => `<li><h3>${t}</h3><p>${p}</p>${b}</li>`).join('')}</ol></section>`;
  }

  // ---------- the older child ----------
  /** What this child last said about today, so the choice stays visible after the tap. */
  felt() { const l = this.s.feelings.filter((x) => x.by === this.me).at(-1); return l && dayKey(l.at) === dayKey(Date.now()) ? l.face : null; }
  big_today() {
    const s = this.s, inv = s.invites.filter((i) => i.to === this.me && !i.accepted), mine = s.invites.filter((i) => i.by === this.me && i.accepted).at(-1), felt = this.felt(),
      sent = s.invites.filter((i) => i.by === this.me && !i.accepted && Date.now() - i.at < 3 * DAY).slice(-3);
    return `<header class="hero front">${cover(this.look())}<p>${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${esc(s.names.big)}</h1>${btn('sheet:mine', icon('gear'), 'gear')}</header>
    ${s.bows.length ? `<nav class="strand" aria-label="Moments">${s.bows.slice(-12).reverse().map((b) => `<button type="button" class="bow" data-do="bow:${b.id}" style="--t:${TINT[b.by]}" aria-label="${esc(b.text)}">${icon('bow')}<span>${esc(b.text)}</span></button>`).join('')}</nav>` : ''}
    ${s.moment?.kind === 'go' && momentNow(s, Date.now()) ? `<p class="nextup"><b>Leaving at ${clock(s.moment.at + LEAVE)}</b><span>${esc(s.names[s.moment.by])} says five minutes. Shoes, bag, whatever you need.</span></p>` : ''}
    ${this.today() && s.ready !== dayKey(Date.now()) ? `<button type="button" class="nextup" data-do="tab:day"><b>${esc(this.today().what)}</b><span>${this.today().time}, ${wait(until(this.today()))}. Get ready</span></button>` : ''}
    ${snugNow(s, Date.now()) ? `<p class="snug"><b>Snuggle at ${snugNow(s, Date.now()).time}</b><span>Ten minutes, big bed, before yours. Pyjamas first and it starts on time.</span></p>` : ''}
    ${this.outing()}
    <div class="cols"><section><h2>Plans</h2><p>Tap one to invite someone, or write your own.</p><div class="cards">${this.cards()}</div>
      ${chips('to2', [...PARENTS, 'little'].map((p) => [p, s.names[p]]), this.f.to2 || 'p1', 'Who to invite')}
      <form data-do="invite"><label class="hide" for="big-inv">What do you want to do?</label><input id="big-inv" name="invite" maxlength="200" placeholder="What do you want to do together?" value="${esc(this.f.invite)}"><div class="row"><button class="main">Invite</button>${btn('idea-big', 'Give me an idea')}</div></form>
      ${sent.map((i) => `<p class="yes">You invited ${esc(s.names[i.to])}: “${esc(i.text)}”. Waiting for a yes.</p>`).join('')}
      ${mine ? `<p class="yes">${esc(s.names[mine.to])} said yes to “${esc(mine.text)}”.</p>` : ''}
      ${inv.map((i) => `<div class="req"><p><b>${esc(s.names[i.by])}</b> invited you: ${esc(i.text)}</p>${btn('yes-invite:' + i.id, 'Yes', 'main')}</div>`).join('')}</section>
    <section><h2>Promises to me</h2>${this.promises(s.promises)}<h2 class="gap">How’s today?</h2><div class="chips mood">${FACES.map((f) => `<button type="button" data-do="feel:${f}" aria-pressed="${f === felt}">${bunnyFace(f)}<span>${f}</span></button>`).join('')}</div><p class="quiet" role="status">${felt ? `<b>Shared.</b> ${esc(s.names.p1)} and ${esc(s.names.p2)} can see it. If it changes, tap another.` : `Only ${esc(s.names.p1)} and ${esc(s.names.p2)} see this. Skipping is fine.`}</p></section></div>
    <div class="row pad">${btn('sheet:bow', icon('plus') + 'Tie a bow')}${btn('sheet:sees', 'What can my parents see?')}</div>`;
  }
  /** One outing: offered by a parent, chosen by her. After that it is in both calendars, so to speak. */
  outing() {
    const s = this.s, o = outingNow(s, Date.now()), who = o && { one: `Just you and ${esc(s.names[o.by])}`, both: `You, ${esc(s.names.p1)} and ${esc(s.names.p2)}`, all: 'All four of you' }[o.with];
    if (!o) return '';
    return o.pick === null ? `<section class="outing"><h2>${dayName(o.date)} is yours to choose</h2><p>${o.time}. ${who}.</p><ul>${o.options.map((x, i) => `<li>${btn(`outing:${o.id}=${i}`, esc(x))}</li>`).join('')}</ul></section>`
      : `<section class="outing on"><h2>${esc(o.options[o.pick])}</h2><p>${dayName(o.date)} at ${o.time}. ${who}.</p>${btn('dress', 'Plan the outfit', 'main')}</section>`;
  }
  /** The parents' line about it. Nothing planned is one tap away from planned. */
  outingLine() {
    const s = this.s, o = outingNow(s, Date.now()), n = esc(s.names.big);
    if (!this.named('big')) return '';
    return `<section class="plan"><h2>This week’s outing</h2>${o ? `<p>${o.pick === null ? `${n} is choosing: ${o.options.map(esc).join('; ')}.` : `<b>${esc(o.options[o.pick])}.</b> ${n} chose it.`} ${dayName(o.date)} at ${o.time}.</p>${btn('sheet:outing', 'Change it')}` : `<p>Offer ${n} three ideas and one time. ${n} picks, and it is planned.</p>${btn('sheet:outing', 'Offer three ideas')}`}</section>`;
  }
  sheet_outing() {
    const f = this.f, n = esc(this.s.names.big), now = Date.now(); f.o ??= threeOutings(interests(this.s).big, f.ot || 0); f.odate ??= dayKey([0, 1, 2, 3, 4, 5, 6].map((i) => now + i * DAY).find((t) => new Date(t).getDay() === 6)); f.otime ??= '17:00';
    return `<h2 tabindex="-1">One outing with ${n}</h2><p>Give it a fixed time that fits around the family day. Change the words to real places you know.</p><form data-do="outing-send">
      ${f.o.map((x, i) => `<label>${['First idea', 'Second idea', 'Third idea'][i]}<input id="${this.me}-o${i}" name="o${i}" maxlength="80" autocomplete="off" value="${esc(f['o' + i] ?? x)}"></label>`).join('')}<div class="row">${btn('three', 'Three others')}</div>
      <b>When</b>${chips('odate', [0, 1, 2, 3, 4, 5, 6].map((i) => { const k = dayKey(now + i * DAY); return [k, i ? dayName(k).slice(0, 3) : 'Today']; }), f.odate, 'Which day')}<label>Time<input id="${this.me}-ot" name="otime" type="time" value="${esc(f.otime)}"></label>
      <b>Who goes</b>${chips('owith', [['one', `${n} and me`], ['both', `${n} and both of us`], ['all', 'All four']], f.owith || 'one', 'Who goes')}<button class="main">Send to ${n}</button></form>`;
  }
  cards() { const mine = interests(this.s).big, own = SPARKS.filter((x) => x.pic && x.for === 'big'); const list = own.filter((x) => x.loves.some((l) => mine.includes(l))); return (list.length ? list : own).slice(0, 4).map((x) => btn('card:' + x.id, `<span>${esc(x.title)}</span><small>${x.mins} min</small>`)).join(''); }

  // ---------- her day: tomorrow's outfit and one short study session. Neither unlocks the other. ----------
  /** What is on right now, and which places a kind of piece can fill: one top, but several accessories. */
  worn() { return { ...(this.f.wear || this.s.outfits[this.target()]?.wear) }; }
  /** The piece a colour applies to: the last one added, else the last one there. */
  piece(w, slot) { const on = placesOf(slot).filter((k) => w[k]); return on.includes(this.f.last) ? this.f.last : on.at(-1); }
  /** Tap once to put it on, again to take it off. */
  put(same, v) {
    const f = this.f, w = this.worn(), all = placesOf(f.occ), on = all.find((k) => w[k] && same(w[k])), free = all.length === 1 ? all[0] : all.find((k) => !w[k]);
    if (on) delete w[on]; else if (free) { w[free] = v; f.last = free; } else return this.say(`${all.length} is the most here. Tap one to take it off.`);
    if (v.startsWith('dress-') && !on) delete w.bottom;
    f.wear = w; this.draw();
  }
  target() { return dayKey(Date.now() + (this.f.when === 'today' ? 0 : DAY)); }
  big_day() {
    const s = this.s, f = this.f, day = this.target(), saved = s.outfits[day], wear = f.wear || saved?.wear || {}, st = nextStudy(s, Date.now()), t = this.timer(), slot = f.occ, on = (k) => placesOf(k).filter((x) => wear[x]).map((x) => wear[x]), has = on(slot), last = wear[this.piece(wear, slot)], look = Object.keys(STYLES).find((x) => STYLES[x].some((o) => o.top === wear.top && o.shoes === wear.shoes)), said = (v) => (v.startsWith('mine:') ? 'my own' : v.replaceAll('-', ', '));
    const done = s.studied.filter((x) => daysAgo(x.at) === 0), subject = f.subject ?? st.today?.subject ?? '';
    const study = t ? `<div class="clock"><p class="big" data-end="${t.end}">${this.clock(t)}</p><p>${esc(t.subject)}. Leave Kite open, it will chime.</p>${btn('study-stop', 'I’m done')}</div>`
      : f.after ? `<form data-do="study-save"><h3>${esc(f.after.subject)}: done</h3><label for="big-stuck">What stuck? Say it without looking.</label><input id="big-stuck" name="stuck" maxlength="200" autocomplete="off" value="${esc(f.stuck)}"><div class="row"><button class="main">Save</button></div></form>`
      : `<p>${st.today ? `<b>${esc(st.today.subject)}</b> is ${inDays(st.today.left)}. A short go now beats a long night later.` : done.length ? 'You did your bit today. The rest of the evening is yours.' : 'One short go, then stop. Even ten minutes counts.'}</p>
        <form data-do="study"><label class="hide" for="big-subj">Subject</label><input id="big-subj" name="subject" maxlength="30" autocomplete="off" placeholder="Which subject?" value="${esc(subject)}">${chips('mins2', [[10, '10 min'], [15, '15 min'], [25, '25 min']], f.mins2, 'How long')}<div class="row"><button class="main">Start</button>${btn('sit:p1', `Ask ${esc(s.names.p1)} to sit with me`)}${btn('sit:p2', `Ask ${esc(s.names.p2)}`)}</div></form>`;
    return `<header class="top"><h1>My day</h1><p>A little ready now, and the rest is easy.</p></header>
    ${this.landing()}
    <div class="cols"><section class="wearing"><h2>What I’m wearing</h2>${chips('when', [['tomorrow', 'Tomorrow'], ['today', 'Today']], f.when || 'tomorrow', 'Which day')}
      <div class="rail" aria-label="Outfit">${Object.keys(CLOTHES).map((k) => !wear[k] && k === 'bottom' && wear.top?.startsWith('dress') ? '' : `<button type="button" class="${k}" data-do="set:occ=${k}" aria-pressed="${slot === k}" aria-label="${k}${on(k).length ? ': ' + on(k).map(said).join(' and ') : ', empty'}">${on(k).length > 1 ? `<div class="many">${on(k).map((v) => this.wearing(v)).join('')}</div>` : on(k).length ? this.wearing(on(k)[0]) : `<span class="hint">${garment({ top: 'collar', bottom: 'skirt', shoes: 'mary', extra: 'bow', ears: 'drops', wrist: 'charms', scent: 'flacon' }[k] + '-white')}<em>${{ top: 'Top', bottom: 'Bottom', shoes: 'Shoes', extra: 'Extras', ears: 'Earrings', wrist: 'Wrist', scent: 'Perfume' }[k]}</em></span>`}</button>`).join('')}</div>
      <div class="closet" role="group" aria-label="Choose"><label class="addpiece">${icon('camera')}<span>Mine</span><input type="file" name="piece" accept="image/*"></label>${s.pieces.filter((p) => p.slot === slot).reverse().map((p) => `<button type="button" data-do="own:${p.photo}" aria-pressed="${has.includes('mine:' + p.photo)}" aria-label="My own">${this.wearing('mine:' + p.photo)}</button>`).join('')}${CLOTHES[slot].map((g) => `<button type="button" data-do="wear:${g}" aria-pressed="${has.some((v) => v.startsWith(g + '-'))}" aria-label="${g}">${garment(g + '-' + f.col + (['top', 'bottom'].includes(slot) && f.pat ? '-' + f.pat : ''))}</button>`).join('')}</div>
      ${placesOf(slot).length > 1 ? `<p class="quiet">Up to ${placesOf(slot).length} together. Tap one again to take it off.</p>` : ''}
      <div class="dyes" role="group" aria-label="Colour">${Object.entries(COLOURS).map(([c, [a]]) => `<button type="button" data-do="dye:${c}" aria-pressed="${f.col === c}" aria-label="${c}" style="--d:${a}"></button>`).join('')}</div>
      ${['top', 'bottom'].includes(slot) ? `<div class="chips" role="group" aria-label="Pattern">${Object.keys(PATTERNS).map((p) => `<button type="button" data-do="pattern:${p}" aria-pressed="${(f.pat || 'plain') === p}">${p}</button>`).join('')}</div>` : ''}
      <div class="row">${btn('outfit', saved && !f.wear ? 'Laid out' : 'Lay it out', saved && !f.wear ? '' : 'main')}${last?.startsWith('mine:') ? btn('unpiece:' + last.slice(5), 'Delete this photo', 'link') : ''}</div><div class="chips moods" role="group" aria-label="Show me a look">${s.pieces.length ? btn('mine', 'From my clothes') : ''}${Object.keys(STYLES).map((x) => `<button type="button" data-do="style:${x}" aria-pressed="${x === look}">${x}</button>`).join('')}</div>${look ? `<p class="quiet">This is a ${look} look. Tap ${look} again for another one.</p>` : ''}${this.week()}
      <p class="quiet">${s.pieces.length < 10 ? 'Make this your real wardrobe: tap Mine and photograph about ten pieces you love, laid flat, nobody in the photo. ' : ''}Only you see your outfits.</p></section>
    <section><h2>One short go at school</h2>${study}
      ${st.soon.length ? `<h3 class="gap">Coming up</h3><ul class="list plain">${st.soon.slice(0, 5).map((x) => `<li><div><p><b>${esc(x.subject)}</b> ${inDays(x.left)}</p></div>${btn('take:' + x.id, 'Remove')}</li>`).join('')}</ul>` : ''}
      <div class="row gap">${btn('sheet:test', icon('plus') + 'Add a test')}</div><p class="quiet">Your parents see tests you add and sessions you finish. Kite never asks for marks.</p></section></div>`;
  }
  /** Home from school. What is next, the outfit already chosen last night, and her own few steps. */
  ticks(v) { const key = dayKey(Date.now()); if (v) { this.tk = { key, v }; try { localStorage.setItem('kite.steps', JSON.stringify(this.tk)); } catch { /* this visit only */ } } let t = this.tk; try { t ||= JSON.parse(localStorage.getItem('kite.steps')); } catch { /* none */ } return t?.key === key ? t.v : []; }
  landing() {
    const s = this.s, key = dayKey(Date.now()), n = this.today(), o = s.outfits[key], done = this.ticks(), all = s.steps.every((x) => done.includes(x));
    if (s.ready === key) return `<section class="land"><h2>You’re ready</h2><p>${n ? `${esc(n.what)} at ${n.time}.` : 'The rest of the afternoon is yours.'}</p></section>`;
    return `<section class="land"><h2>${n ? esc(n.what) : 'Home from school'}</h2><p>${n ? `${n.time}, ${wait(until(n))}. ${esc(s.names[n.by])} is looking forward to it.` : 'Five minutes first, then the sofa.'}</p>
      <div class="landin">${o ? `<div class="mini" aria-label="Today’s outfit">${Object.keys(CLOTHES).flatMap(placesOf).filter((k) => o.wear[k]).map((k) => this.wearing(o.wear[k])).join('')}</div>` : ''}<ul class="steps2">${s.steps.map((x, i) => `<li><button type="button" data-do="step:${i}" aria-pressed="${done.includes(x)}"><i>${done.includes(x) ? '✓' : ''}</i>${esc(x)}</button></li>`).join('')}</ul></div>
      <div class="row">${btn('ready', 'I’m ready', all ? 'main' : '')}${btn('sheet:steps', 'Change my steps', 'link')}</div></section>`;
  }
  sheet_steps() { const v = this.f.steps ?? this.s.steps.join('\n'); return `<h2 tabindex="-1">My steps</h2><p>Your list, your order. One on each line, five at most.</p><form data-do="steps"><textarea id="big-steps" name="steps" rows="5" aria-label="My steps">${esc(v)}</textarea><button class="main">Save</button></form>`; }
  sheet_next() { return `<h2 tabindex="-1">What’s next today?</h2><p>Give ${esc(this.s.names.big)} something to get ready for. Excitement works better than reminders.</p><form data-do="next-save"><div class="chips">${['Lunch out', 'Café', 'Visiting family', 'Mall', 'Lunch at home'].map((x) => btn('next-what:' + x, x)).join('')}</div><label>What<input id="${this.me}-nw" name="nwhat" maxlength="60" autocomplete="off" value="${esc(this.f.nwhat)}"></label><label>When<input id="${this.me}-nt" name="ntime" type="time" value="${esc(this.f.ntime)}"></label><button class="main">Tell ${esc(this.s.names.big)}</button></form>`; }
  /** A drawn piece, or a photo of something she really owns. */
  wearing(v) { if (!v.startsWith('mine:')) return garment(v); const id = v.slice(5), u = this.s.pieces.some((p) => p.photo === id) && this.store.photoUrl(id); return u ? `<img class="piece" alt="" src="${esc(u)}">` : garment('tee-white'); }
  week() { const days = Array.from({ length: 7 }, (_, i) => dayKey(Date.now() + (i - 3) * DAY)); if (!days.some((d) => this.s.outfits[d])) return ''; return `<div class="week" aria-label="This week">${days.map((d) => { const o = this.s.outfits[d]; return `<div class="${d === this.target() ? 'on' : ''}"><small>${new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' })}</small>${o ? Object.keys(CLOTHES).filter((k) => o.wear[k] && ['top', 'bottom', 'shoes'].includes(k)).map((k) => this.wearing(o.wear[k])).join('') : ''}</div>`; }).join('')}</div>`; }
  timer(v) { try { if (v === null) localStorage.removeItem('kite.timer'); else if (v) localStorage.setItem('kite.timer', JSON.stringify(v)); else return JSON.parse(localStorage.getItem('kite.timer')) || this.t0 || null; } catch { /* memory only */ } this.t0 = v || null; return this.t0; }
  clock(t) { const left = Math.max(0, Math.ceil((t.end - Date.now()) / 1000)); return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; }
  tick() {
    clearInterval(this.ti); if (!this.root.querySelector('[data-end]')) return;
    this.ti = setInterval(() => { const el = this.root.querySelector('[data-end]'), t = this.timer(); if (!el || !t) return clearInterval(this.ti); if (Date.now() >= t.end) { clearInterval(this.ti); play('tie'); this.stopStudy(); } else el.textContent = this.clock(t); }, 500);
  }
  stopStudy() { const t = this.timer(); if (!t) return; const mins = Math.min(t.mins, Math.round((Date.now() - (t.end - t.mins * 60e3)) / 60e3)); this.timer(null); this.wake?.release?.().catch(() => {}); if (mins >= 1) this.f.after = { subject: t.subject, mins }; else this.say('Stopped. Start again whenever you like.'); this.draw(); }

  big_ask() {
    const s = this.s, list = [...s.asks].reverse(), to = this.f.to;
    const how = { talk: 'Let’s talk', write: 'Write back', read: 'Just read it' };
    return `<header class="top"><h1>Ask anything</h1><p>You choose who, and what happens next.</p></header>
    <div class="cols"><section><p class="quiet">Not sure how to start?</p><div class="chips">${[['My skin', 'I have a question about my skin: '], ['Growing up', 'Something about growing up: '], ['Friends', 'Something happened with a friend: '], ['Online', 'I saw something online and '], ['I messed up', 'I did something and I need help: ']].map(([l, t]) => btn('start:' + t, l)).join('')}</div><form data-do="ask"><label class="hide" for="big-ask">Your question</label><textarea id="big-ask" name="ask" rows="4" maxlength="1000" placeholder="Something I’ve been wondering…">${esc(this.f.ask)}</textarea>
      ${chips('to', [['p1', s.names.p1], ['p2', s.names.p2], ['parents', 'Both']], to, 'Who is it for')}${chips('reply', Object.entries(how), this.f.reply, 'How you want your answer')}
      <p class="quiet">${to === 'parents' ? 'They will both see it.' : `Only ${esc(s.names[to])} can open it. ${esc(s.names[PARENTS.find((p) => p !== to)])} is not told.`} If someone could get hurt, a grown-up may need to bring in help. They will tell you first.</p><button class="main">Send</button></form></section>
    <section><h2>Your questions</h2>${list.length ? `<ul class="list plain talk">${list.map((a) => `<li><div><span>To ${esc(a.to === 'parents' ? 'both' : s.names[a.to])}, ${ago(a.at)}. ${how[a.reply]}</span><p>${esc(a.text)}</p>${a.answers.map((r) => `<blockquote style="--c:${TINT[r.by]}"><b>${esc(s.names[r.by])}</b> ${r.text ? esc(r.text) : a.reply === 'talk' ? 'Yes. Come and find me, or I’ll find you.' : 'I read it. Thank you for telling me.'}</blockquote>`).join('')}</div>${a.answers.length ? '' : btn('take:' + a.id, 'Take back')}</li>`).join('')}</ul>` : '<p class="quiet">Nothing here yet.</p>'}</section></div>`;
  }
  big_jars() {
    const m = this.s.money, f = this.s.fund, last = [...m.requests].reverse().slice(0, 3);
    return `<header class="top"><h1>My bank</h1><p>${m.unsorted ? `${cash(m.unsorted)} just came in. You decide where it goes.` : 'Everything has a place.'}</p></header>
    <div class="cols"><section>${this.bank()}${m.unsorted ? `<form class="split" data-do="split">${JARS.map((j) => `<label>${{ spend: 'Spend', save: 'Save', give: 'Give' }[j]}<input id="big-j-${j}" name="j-${j}" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(this.f['j-' + j])}"></label>`).join('')}<p class="left">${this.left()}</p><button class="main">Put it in</button></form>` : ''}
      ${m.goal ? this.goal() : ''}${btn('sheet:goal', m.goal ? 'Change my goal' : 'Choose a goal')}</section>
    <section><h2>Wishes</h2><form data-do="buy"><label>What<input id="big-what" name="what" maxlength="120" value="${esc(this.f.what)}"></label><label>How much<input id="big-cost" name="cost" inputmode="decimal" autocomplete="off" value="${esc(this.f.cost)}"></label>${chips('jar', [['spend', 'Spend'], ['save', 'Save'], ['give', 'Give']], this.f.jar, 'Which account')}<label class="tick"><input type="checkbox" name="skin" ${this.f.skin ? 'checked' : ''}> It goes on my skin</label><div class="row">${btn('wish', 'Keep as a wish', 'main')}<button>Ask now</button></div></form><p class="quiet">Only you see wishes. After a week Kite asks if you still want it.</p>
      ${this.wishes()}
      ${last.length ? `<ul class="list plain">${last.map((r) => `<li><div><span>${esc(r.what)}, ${cash(r.amount)}</span><p>${r.decided ? (r.decided.yes ? 'Yes' : 'Not yet') + (r.decided.note ? ': ' + esc(r.decided.note) : '') : 'Waiting for an answer'}</p></div></li>`).join('')}</ul>` : ''}
      <h2>${esc(f.name || 'Family adventure')}</h2><div class="bar"><i style="width:${f.amount ? Math.min(100, (f.saved / f.amount) * 100) : 0}%"></i></div><p class="quiet">${cash(f.saved)} of ${cash(f.amount)}, all of us together</p></section></div>`;
  }
  /** Her money as accounts and a statement. The cash itself stays with her parents. */
  bank() {
    const s = this.s, m = s.money, total = m.unsorted + JARS.reduce((t, j) => t + m[j], 0);
    const lines = [...m.log.map((x) => [x.at, 'Pocket money', x.amount]), ...m.requests.filter((r) => r.decided?.yes).map((r) => [r.decided.at, r.what, -r.amount])].sort((a, b) => b[0] - a[0]).slice(0, 4);
    return `<div class="card"><p>${esc(s.names.big)}</p><p class="big">${cash(total)}</p><p>Looked after by ${esc(s.names.p1)} and ${esc(s.names.p2)}</p></div>
      <dl class="accounts">${[['spend', 'Spend', 'For now'], ['save', 'Save', m.goal ? esc(m.goal.name) : 'For something bigger'], ['give', 'Give', 'For someone else']].map(([j, l, d]) => `<div><dt>${l} <small>${d}</small></dt><dd>${cash(m[j])}</dd></div>`).join('')}</dl>
      ${lines.length ? `<h3>Lately</h3><dl class="accounts slim">${lines.map(([at, l, n]) => `<div><dt>${esc(l)} <small>${ago(at)}</small></dt><dd>${n > 0 ? '+' : '−'}${cash(Math.abs(n))}</dd></div>`).join('')}</dl>` : ''}`;
  }
  wishes() {
    const open = this.s.wishes.filter((w) => !w.done), gone = this.s.wishes.filter((w) => w.done === 'letgo');
    return (open.length ? `<ul class="list wishes">${open.map((w) => { const d = daysAgo(w.at), ripe = Date.now() - w.at >= WISH_REST; return `<li><p><b>${esc(w.what)}</b> ${cash(w.amount)}<br><span>${ripe ? 'It has been a week. Still want it?' : `Day ${d + 1} of 7`}</span></p><div class="row">${w.skin ? btn('sheet:label', 'Check the label') : ''}${btn('wish-ask:' + w.id, 'Ask for it')}${btn('wish-goal:' + w.id, 'Save up')}${btn('wish-letgo:' + w.id, 'Let it go', 'link')}</div></li>`; }).join('')}</ul>` : '') + (gone.length ? `<p class="quiet">You changed your mind about ${gone.length}. That is ${cash(gone.reduce((n, w) => n + w.amount, 0))} still yours.</p>` : '');
  }
  left() { const n = this.s.money.unsorted - JARS.reduce((t, j) => t + (cents(this.f['j-' + j]) || 0), 0); return n < 0 ? `${cash(-n)} too much` : `${cash(n)} left to place`; }
  leftover() { const el = this.root.querySelector('.left'); if (el) el.textContent = this.left(); }
  big_notes() { return `<header class="top"><h1>Diary</h1><p>This stays on this device. It is never sent, so nobody can read it from their phone. Someone holding your unlocked iPad could.</p></header><section class="paper"><label class="hide" for="big-note">Diary</label><textarea id="big-note" name="notebook" placeholder="Dear nobody…">${esc(this.store.getNotes())}</textarea></section>`; }

  // ---------- the little one: pictures only, one thing at a time, and it ends ----------
  littlePage() {
    const s = this.s;
    if (['go', 'pit', 'bed'].includes(this.little)) return this.scene();
    if (!s.looks.little && this.little === 'home') this.little = 'world';
    if (this.little === 'world') return `<div class="lgrid">${LOOKS.little.map((l) => btn('world:' + l, `${preview(l)}<span>${LOOK_NAMES[l]}</span>`)).join('')}</div>${s.looks.little ? BACK : ''}`;
    if (this.little === 'home') return `<div class="lsky">${this.root.clientWidth < this.root.clientHeight * 0.8 ? this.sky({ w: 420, h: 720, show: 10, floor: 0.68 }) : this.sky({ w: 800, h: 620, show: 12, floor: 0.6 })}</div>${btn('l:world', `<span class="hide">Choose a world</span>${this.worldIcon()}`, 'lnext lworld')}<div class="ldoor">${btn('l:play', `${PIC[this.choices()[0]]}<span>Play</span>`)}${btn('l:feel', `${face('happy')}<span>Feel</span>`)}${btn('l:tail', `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 88 42 50 96 12 42Z" fill="var(--kite)"/><path d="M50 4 88 42H50Z" fill="var(--kite2)"/><path d="M50 96 12 42h38Z" fill="var(--kite3)"/></svg><span>Remember</span>`)}</div>`;
    if (this.little === 'play') { return `<div class="ltwo">${this.choices().map((id) => btn('pick:' + id, `${PIC[id]}<span>${esc(spark(id).title)}</span>`)).join('')}${btn('find', `${PIC.find}<span>Find it!</span>`)}</div>${BACK}`; }
    if (this.little === 'find') { const [what, colour, mark] = this.quest(); return `<div class="lfind"><h1>Find ${what}</h1><button type="button" class="blob" style="--c:${colour}" data-do="say-quest" aria-label="Say it again">${mark || ''}</button>${btn('got', 'I found it!', 'lgot')}<p class="pips" aria-hidden="true">${[0, 1, 2].map((i) => `<i${i < this.f.round ? ' class="on"' : ''}></i>`).join('')}</p></div>${BACK}`; }
    if (this.little === 'cheer') return `<div class="ltwo">${['hug', 'dance', 'ramp'].map((id) => btn('pick:' + id, `${PIC[id]}<span>${esc(spark(id).title)}</span>`)).join('')}</div>`;
    if (this.little === 'feel') return `<div class="lfaces">${FACES.map((f) => btn('lfeel:' + f, `${face(f)}<span>${f}</span>`)).join('')}</div>${BACK}`;
    if (this.little === 'tail') { const mine = s.bows.filter((b) => b.who.includes('little')), b = mine.at(-1 - ((this.f.mem || 0) % Math.max(1, mine.length))); return `<div class="lmem">${b ? `${b.photo && this.store.photoUrl(b.photo) ? `<img alt="" src="${esc(this.store.photoUrl(b.photo))}">` : PIC[b.spark] || sky([b], { w: 500, h: 380 })}<p>${esc(b.text)}</p>` : ''}</div>${BACK}${mine.length > 1 ? btn('mem', arrow('M9 5l7 7-7 7', 'Another one'), 'lnext') : ''}`; }
    if (this.little === 'five') return `<button type="button" class="lfive" data-do="five"><svg viewBox="0 0 200 220" aria-hidden="true"><g fill="#ffc52e" stroke="#17324d" stroke-width="5" stroke-linejoin="round"><path d="M62 118V44a13 13 0 0 1 26 0V24a13 13 0 0 1 26 0v18a13 13 0 0 1 26 0v22a12 12 0 0 1 24 0v78c0 42-24 66-60 66-30 0-46-14-60-42L22 124c-8-16 12-28 24-14Z"/><path d="M88 44v56M114 42v56M140 64v38" fill="none" stroke-linecap="round"/></g></svg><span>You did it! High five!</span></button>`;
    if (this.little === 'party') return `<div class="lsky">${this.root.clientWidth < this.root.clientHeight * 0.8 ? this.sky({ w: 420, h: 720, show: 10, floor: 0.68 }) : this.sky({ w: 800, h: 620, show: 12, floor: 0.6 })}</div><div class="rain" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--w:${(i % 9) * 0.13}s;--c:var(--${['p1', 'p2', 'big', 'little'][i % 4]})"></i>`).join('')}</div><p class="lyay">${esc(s.names.little)} did it!</p>`;
    return `<div class="lsleep">${PIC[this.f.picked] ? `<div class="lpic">${PIC[this.f.picked]}</div>` : ''}<svg viewBox="0 0 300 220" role="img" aria-label="The kite is asleep"><path d="M20 190q130-30 260 0v30H20Z" fill="var(--hill1)"/><g transform="translate(150 120) rotate(74)"><path d="M0-78 56-10 0 82-56-10Z" fill="var(--kite)"/><path d="M0-78 56-10H0Z" fill="var(--kite2)"/><path d="M0 82-56-10H0Z" fill="var(--kite3)"/></g><path d="M118 116q9 9 18 0M160 122q9 9 18 0" stroke="#17324d" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M214 66h18l-18 20h18M242 34h12l-12 14h12" stroke="var(--ink)" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg><p>${this.f.picked ? esc(spark(this.f.picked).title) + '!' : 'Hug time!'}</p><h1>Go and find ${esc(s.names.p1)} or ${esc(s.names.p2)}</h1><button type="button" class="hold" aria-label="Grown-ups: hold to wake the kite"><i></i><span>${this.f.picked ? 'Done? Grown-ups: hold for a high five' : 'Grown-ups: hold to wake the kite'}</span></button></div>`;
  }
  today0() { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY); }
  quest() { return roundsFor('find', this.s.grow, this.today0())[this.f.round || 0]; }
  /** One thing from the world he loves, one thing any child can do. They change every day. */
  choices() { const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY), own = WORLD[this.s.looks.little] || [], a = own.length ? own[day % own.length] : EVERYONE[(day + 3) % 6]; return [a, EVERYONE[day % 6]]; }
  worldIcon() { return '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 1 29 15H11Z" fill="#e8432a"/><circle cx="10" cy="28" r="9" fill="#ffc52e"/><rect x="22" y="20" width="16" height="16" rx="3" fill="#0f8f86"/></svg>'; }
  /** Back to the parent's side takes a hold, so a small finger cannot get there. */
  wireOut() {
    const b = this.root.querySelector('.lout'); if (!b) return; let t;
    const out = () => { this.handed = false; this.f.picked = null; this.draw(); }, down = () => { b.classList.add('on'); t = setTimeout(out, 1500); }, up = () => { b.classList.remove('on'); clearTimeout(t); };
    b.addEventListener('pointerdown', down); for (const x of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(x, up); b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && !e.repeat && down()); b.addEventListener('keyup', up);
  }
  wireHold() {
    this.wireOut();
    const b = this.root.querySelector('.hold'); if (!b) return; let t;
    const down = () => { b.classList.add('on'); t = setTimeout(() => { const asleep = this.little === 'bed'; this.little = this.f.picked ? 'five' : 'home'; if (asleep) this.handed = false; this.draw(); if (this.little === 'five') this.speak('You did it! High five!'); }, 1500); }, up = () => { b.classList.remove('on'); clearTimeout(t); };
    b.addEventListener('pointerdown', down); for (const x of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(x, up);
    b.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && !e.repeat && down()); b.addEventListener('keyup', up); b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  speak(t) { try { speechSynthesis.cancel(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(t), { rate: 0.9, lang: 'en-US' })); } catch { /* the pictures are enough */ } }

  // ---------- sheets ----------
  sheet_bow() {
    const s = this.s, who = this.f.who || [this.me, ...(this.role === 'parent' ? (this.f.child === 'both' ? KIDS : [this.f.child]) : [])]; this.f.who = who;
    return `<h2 tabindex="-1">Tie a bow</h2><p>One line, so you can tell it again in ten years.</p><form data-do="bow-save"><label class="hide" for="${this.me}-bow">What happened</label><textarea id="${this.me}-bow" name="bow" rows="3" maxlength="280" placeholder="What made you smile?">${esc(this.f.bow)}</textarea>
    <div class="chips" role="group" aria-label="Who was there">${Object.keys(MEMBERS).map((m) => `<button type="button" aria-pressed="${who.includes(m)}" data-do="who:${m}">${esc(s.names[m])}</button>`).join('')}</div>
    <label class="file">${icon('camera')}${this.f.photo ? 'Photo added' : 'Add a photo'}<input id="${this.me}-photo" type="file" name="photo" accept="image/*"></label><button class="main">Tie it on</button></form>`;
  }
  sheet_view(id) {
    const b = this.s.bows.find((x) => x.id === id); if (!b) return '<h2 tabindex="-1">This bow was untied</h2>';
    const i = this.s.bows.indexOf(b), url = b.photo && this.store.photoUrl(b.photo);
    return `<h2 tabindex="-1">${new Date(b.at).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${url ? `<img class="ph" alt="" src="${esc(url)}">` : PIC[b.spark] ? `<div class="ph">${PIC[b.spark]}</div>` : ''}<p class="story">${esc(b.text)}</p><p class="quiet">${b.who.map((m) => esc(this.Name(m))).join(', ')}. Tied by ${esc(this.name(b.by))}.</p>
    <div class="row">${btn(i > 0 ? 'bow:' + this.s.bows[i - 1].id : 'nothing', 'Earlier', i > 0 ? '' : 'off')}${btn(i < this.s.bows.length - 1 ? 'bow:' + this.s.bows[i + 1].id : 'nothing', 'Later', i < this.s.bows.length - 1 ? '' : 'off')}${b.by === this.me ? btn('take:' + b.id, 'Untie', 'link') : ''}</div>`;
  }
  sheet_headsup() { return `<h2 tabindex="-1">Heads-up to ${esc(this.s.names[this.other()])}</h2><p>For tonight only. It is deleted after a day, so it never becomes a file on a child.</p><form data-do="headsup"><textarea id="${this.me}-hu" name="headsup" rows="3" maxlength="280" aria-label="Heads-up">${esc(this.f.headsup)}</textarea><button class="main">Send</button></form>`; }
  sheet_promise() { const s = this.s; return `<h2 tabindex="-1">Make a promise</h2><p>Small enough to keep. They will see it, and they mark it when it is done.</p><form data-do="promise">${chips('pto', KIDS.map((k) => [k, s.names[k]]), this.f.pto || 'big', 'Who to')}<textarea id="${this.me}-pr" name="promise" rows="2" maxlength="200" aria-label="Promise">${esc(this.f.promise)}</textarea><button class="main">Promise</button></form>`; }
  sheet_answer(id) {
    const a = this.s.asks.find((x) => x.id === id); if (!a) return '<h2 tabindex="-1">This was taken back</h2>';
    const tip = { talk: 'They want to talk, not to read. Pick a quiet moment today, side by side. Start with “thank you for asking me”.', write: 'They asked for a written answer. Short and true is best.', read: 'They only want you to know. No fixing. Tell them you read it.' }[a.reply];
    return `<h2 tabindex="-1">${esc(this.s.names.big)} asked</h2><p class="story">${esc(a.text)}</p><p class="heads">${tip}</p><form data-do="answer-save:${id}"><textarea id="${this.me}-an" name="answer" rows="3" maxlength="2000" aria-label="Answer" placeholder="${a.reply === 'write' ? 'Write back' : 'Add a line, or leave it empty'}">${esc(this.f.answer)}</textarea><button class="main">${{ talk: 'Yes, let’s talk', write: 'Send', read: 'I read it' }[a.reply]}</button></form><p class="quiet">${a.to === 'parents' ? 'You were both asked.' : 'Only you were asked. Keep it that way unless they agree, or someone is not safe.'}</p>`;
  }
  sheet_decide(id) { const r = this.s.money.requests.find((x) => x.id === id); return !r || r.decided ? '<h2 tabindex="-1">Already answered</h2>' : `<h2 tabindex="-1">${esc(r.what)}, ${cash(r.amount)}</h2><p>From the ${r.jar} jar, which holds ${cash(this.s.money[r.jar])}.</p>${r.skin ? `<details><summary>It goes on the skin. What to look for</summary>${this.label()}</details>` : ''}<label for="${this.me}-dn">A line for ${esc(this.s.names.big)}</label><textarea id="${this.me}-dn" name="dnote" rows="2" maxlength="200" placeholder="Needed if it is a not yet">${esc(this.f.dnote)}</textarea><div class="row">${btn('settle:' + id + '=yes', 'Yes', 'main')}${btn('settle:' + id + '=no', 'Not yet')}</div>`; }
  sheet_goal() { return this.form('goal', 'What are you saving for?', 'My goal', 'What it costs'); }
  sheet_fundgoal() { return this.form('fundgoal', 'What is the adventure?', 'The adventure', 'What it costs'); }
  form(act, title, a, b) { return `<h2 tabindex="-1">${title}</h2><form data-do="${act}"><label>${a}<input id="${this.me}-ga" name="gname" maxlength="60" value="${esc(this.f.gname)}"></label><label>${b}<input id="${this.me}-gb" name="gcost" inputmode="decimal" autocomplete="off" value="${esc(this.f.gcost)}"></label><button class="main">Save</button></form>`; }
  sheet_fund() { return `<h2 tabindex="-1">Add to the adventure</h2><form data-do="fund"><label>Amount<input id="${this.me}-fa" name="famount" inputmode="decimal" autocomplete="off" value="${esc(this.f.famount)}"></label><button class="main">Add</button></form>`; }
  sheet_sees() { const a = this.s.names; return `<h2 tabindex="-1">What your parents can see</h2><ul class="sees"><li><b>They see</b> bows, your jars, faces you tap, what you are into, your steps and when you say you’re ready, tests you add, study you finish, and questions you send to them.</li><li><b>Only one sees</b> a question you send to just ${esc(a.p1)} or just ${esc(a.p2)}.</li><li><b>They don’t see</b> your outfits, or a wish until you ask for it.</li><li><b>Nobody sees</b> your notebook. It never leaves this device.</li><li><b>You don’t see</b> short notes they send each other, such as “she had a hard day, go gently”. Those are deleted after a day.</li><li><b>Kite does not know</b> where you are, what you watch, or who you message.</li></ul>`; }
  sheet_welcome() {
    const s = this.s;
    return `<h2 tabindex="-1">Welcome to Kite</h2><p>One kite for the family. When something good happens, one of you ties a bow on its tail. First, who is on the string?</p><form data-do="welcome">${this.nameFields()}${this.homeFields()}<button class="main">Start</button></form>`;
  }
  nameFields() { return Object.keys(MEMBERS).map((m) => `<label>${m === this.me ? 'You, on this phone' : { p1: 'The other parent', p2: 'The other parent', big: 'Older child', little: 'Younger child' }[m]}<input id="${this.me}-n-${m}" name="n-${m}" maxlength="30" autocomplete="off" required placeholder="${m === this.me ? 'What the children call you' : MEMBERS[m].role === 'parent' ? 'What the children call them' : 'First name or nickname'}" value="${esc(this.f['n-' + m] ?? (this.named(m) ? this.s.names[m] : ''))}"></label>`).join(''); }
  named(m) { return this.s.names[m] !== MEMBERS[m].name; }
  /** Until the family is really set up, Today says what to do next, and what a bow is. */
  start() {
    const s = this.s, n = s.names, steps = [
      [Object.keys(MEMBERS).every((m) => this.named(m)), 'Add your names', 'Four names and your currency.', 'settings', 'Add names'],
      [s.looks.big && s.looks.little, 'Connect the children’s iPads', `Open Kite on each one and type a code from here. Then ${esc(n.big)} picks a look and ${esc(n.little)} picks a world.`, 'connect', 'Get a code'],
      [s.bows.length, 'Tie your first bow', 'A bow is one good moment from today, in one line. It goes on the kite’s tail, where all of you can see it.', 'sheet:bow', 'Tie a bow'],
    ], at = steps.findIndex(([done]) => !done);
    return at < 0 || !this.store.live ? '' : `<section class="begin"><h2>Start here</h2><ol>${steps.map(([done, t, d, a, l], i) => `<li class="${done ? 'done' : ''}"><b>${t}${done ? ' <i>Done</i>' : ''}</b>${done ? '' : `<p>${d}</p>${btn(a, l, i === at ? 'main' : '')}`}</li>`).join('')}</ol></section>`;
  }
  homeFields() { const h = this.s.home || { currency: '', day: 0 }; return `<label>Currency, three letters<input id="${this.me}-cur" name="currency" maxlength="3" autocapitalize="characters" autocomplete="off" placeholder="SAR, USD, EUR…" value="${esc(this.f.currency ?? h.currency)}"></label><b>Our fifteen minutes together</b>${chips('day', DAYS.map((d, i) => [i, d.slice(0, 3)]), this.f.day ?? h.day, 'Which day')}`; }
  saveHome() { const h = this.s.home || { currency: '', day: 0 }, d = { currency: (this.f.currency ?? h.currency).trim().toUpperCase(), day: Number(this.f.day ?? h.day) }; if (this.s.home && d.currency === h.currency && d.day === h.day) return true; return this.send('home.set', d); }
  lovesPicker(who) { const now = this.f.loves ?? this.s.loves[who]; this.f.loves = now; const all = [...new Set([...LOVES[who], ...now])]; return `<div class="chips" role="group" aria-label="Interests">${all.map((x) => `<button type="button" aria-pressed="${now.includes(x)}" data-do="love:${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="inline"><label>Something else<input id="${this.me}-own" name="own" maxlength="24" autocomplete="off" value="${esc(this.f.own)}"></label>${btn('love-own', 'Add')}</div>`; }
  sheet_screens() {
    const n = this.s.names, a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
    return `<h2 tabindex="-1">Screens, in two minutes</h2><p>Apple already counts this and does not let other apps see the numbers, so look there and talk here.</p>
      <h3>See it</h3><p>On your iPhone: Settings, Screen Time, then the child’s name under Family. ${a('https://support.apple.com/en-us/108806', 'Apple’s guide')}</p>
      <h3>Set it once</h3><ul><li>Downtime that starts before bed</li><li>One limit on the app that takes the most, not on everything</li><li>Kite on the Always Allowed list, if Apple offers it there</li></ul>
      <h3>Ask one thing each</h3><ul><li>${esc(n.big)}: “What was the best thing you watched this week? Show me.”</li><li>${esc(n.little)}: what was the screen for? Eating, waiting, or being sad?</li><li>You: say your own number first.</li></ul>
      <p class="quiet">What matters most is what they watch and what it pushes out: sleep, play, time together. ${a('https://www.healthychildren.org/English/family-life/Media/Pages/helping-kids-thrive-in-a-digital-world-AAP-Policy-Explained.aspx', 'American Academy of Pediatrics')}</p>`;
  }
  sheet_loves() { return `<h2 tabindex="-1">What is ${esc(this.s.names.little)} into?</h2><p>Up to twelve. When something fades, take it off and its ideas go with it.</p>${this.lovesPicker('little')}<div class="row gap">${btn('loves-save:little', 'Save', 'main')}</div>`; }
  sheet_mine() { const now = this.s.looks.big; return `<h2 tabindex="-1">${now ? 'Make it yours' : `Hi ${esc(this.s.names.big)}. This one is yours.`}</h2><p>Pick a look. Change it whenever you like.</p><div class="looks">${LOOKS.big.map((l) => `<button type="button" data-do="look:${l}" aria-pressed="${now === l}"><span class="cov look-${l}">${cover(l)}</span><span>${HERS[l]}</span></button>`).join('')}</div><h3>What are you into right now?</h3><p class="quiet">Up to twelve. It is fine if it changes next month.</p>${this.lovesPicker('big')}<div class="row gap">${btn('loves-save:big', now ? 'Save' : 'Let’s fly', 'main')}</div>`; }
  sheet_test() { return `<h2 tabindex="-1">Add a test</h2><p>Kite will suggest a few short goes before it, spread out.</p><form data-do="test"><label>Subject<input id="big-tsub" name="tsub" maxlength="30" autocomplete="off" value="${esc(this.f.tsub)}"></label><label>Day<input id="big-tdate" name="tdate" type="date" min="${dayKey(Date.now())}" value="${esc(this.f.tdate)}"></label><button class="main">Add it</button></form>`; }
  label() { return `<h3>Enough for young skin</h3><ul class="fine"><li>A gentle cleanser</li><li>A moisturiser with no fragrance</li><li>Sunscreen, SPF 30 or more, every day</li></ul><h3>Leave for later, unless a doctor says so</h3><ul class="later"><li>Retinol</li><li>Exfoliating acids, such as glycolic or salicylic</li><li>Vitamin C serums</li><li>Scrubs and strong fragrance</li></ul><p class="quiet">From the advice of the <a href="https://www.aad.org/news/age-and-skin-care" target="_blank" rel="noopener">American Academy of Dermatology</a> and the <a href="https://www.healthychildren.org/English/ages-stages/teen/Pages/trendy-skin-care-for-tweens-and-teens-is-it-safe.aspx" target="_blank" rel="noopener">American Academy of Pediatrics</a>. If skin stings, burns or stays red, stop and ask a doctor.</p>`; }
  sheet_label() { return `<h2 tabindex="-1">Check the label</h2><p>Turn it round and read the back before the front.</p>${this.label()}`; }
  sheet_settings() {
    const s = this.s;
    return `<h2 tabindex="-1">Our family</h2><form data-do="names">${this.nameFields()}${this.homeFields()}<button class="main">Save</button></form>
    <h3>Where ${esc(s.names.little)} is now</h3><p class="quiet">You know better than a birthday does. It changes what the games ask.</p><div class="chips">${[[1, 'Colours, one thing at a time'], [2, 'Counting, two things at once'], [3, 'First letters']].map(([n, l]) => `<button type="button" aria-pressed="${s.grow === n}" data-do="grow:${n}">${l}</button>`).join('')}</div>
    ${this.store.live ? `<h3 id="connect">Add a device</h3><p>1. On the other device, open <b>${esc(location.host)}</b> in Safari, then Share, Add to Home Screen, and open it from there.<br>2. Tap whose device it is here, and type the code there within ten minutes.</p><div class="chips">${Object.keys(MEMBERS).map((m) => btn('code:' + m, esc(s.names[m]))).join('')}</div>${this.f.code ? `<p class="code">${esc(this.f.code)}</p>` : ''}<h3>Devices</h3><ul class="list plain">${(this.f.devices || []).map((d) => `<li><div><span>${esc(d.name)}</span><p>${esc(s.names[d.member])}</p></div>${btn('unpair:' + d.id, 'Remove')}</li>`).join('')}</ul><h3>Siri and automations</h3><p>Make a button for the iPhone Shortcuts app, then say “Hey Siri, pit stop” with your hands full, or let it run at a set time.</p>${this.f.key ? `<ol class="plainol"><li>In Shortcuts, tap +, add <b>Get Contents of URL</b>.</li><li>Paste one of these and set Method to <b>POST</b>.</li><li>Name it “Pit stop”, “Leaving in five” or “Bedtime”.</li></ol><div class="row">${[['go', 'Leaving'], ['pit', 'Pit stop'], ['bed', 'Bedtime']].map(([k, l]) => btn('copy:' + k, `Copy ${l}`)).join('')}</div><p class="quiet">Whoever has the address can press the button, and nothing else. A new button switches the old one off.</p>` : btn('button', 'Make my button')}<p><a href="/api/export">Download everything you can see</a></p>` : ''}`;
  }

  // ---------- what the buttons do ----------
  async photo(input) { const f = input.files[0]; if (!f) return;
    if (input.name === 'piece') { const slot = this.f.occ; try { const id = await this.store.addPhoto(f); if (this.send('piece.added', { slot, photo: id })) { const w = this.worn(), all = placesOf(slot), k = all.find((x) => !w[x]) || all.at(-1); w[k] = 'mine:' + id; this.f.last = k; this.f.wear = w; this.draw(); } } catch { this.say('That photo could not be added. Try another one.'); } return; }
    try { this.f.photo = await this.store.addPhoto(f); } catch { this.say('That photo could not be added. Try another one.'); } this.draw(); }
  run(what, el) {
    const cut = what.indexOf(':'), act = cut < 0 ? what : what.slice(0, cut), arg = cut < 0 ? '' : what.slice(cut + 1), f = this.f, clear = (...k) => { k.forEach((x) => delete f[x]); this.html = null; };
    const amount = (k) => cents(f[k]);
    const go = {
      tab: () => { this.tab = arg; this.draw(); }, close: () => this.close(), nothing: () => {},
      sheet: () => { clear('loves'); this.open(arg); }, bow: () => this.open('view', arg),
      set: () => { const [k, v] = arg.split('='); f[k] = v; if (k === 'when') delete f.wear; if (['child', 'mins', 'energy'].includes(k)) { f.tune = true; f.turn = 0; f.fixed = null; f.who = null; } this.draw(); this.root.querySelector(`[data-do="${CSS.escape(what)}"]`)?.focus(); },
      another: () => { f.fixed = null; f.turn++; this.draw(); }, use: () => { f.fixed = arg; f.child = spark(arg).for; this.draw(); }, next: () => { f.next = (f.next || 0) + 1; this.draw(); },
      did: () => { f.doing = this.idea()?.id; f.who = null; this.open('bow'); },
      tail: () => { const b = this.s.bows.at(-1); if (b) this.open('view', b.id); },
      who: () => { f.who = f.who.includes(arg) ? f.who.filter((m) => m !== arg) : [...f.who, arg]; this.draw(); },
      'bow-save': () => { if (this.send('bow.added', { text: f.bow || '', who: f.who, ...(f.doing ? { spark: f.doing } : {}), ...(f.photo ? { photo: f.photo } : {}) })) { clear('bow', 'photo', 'doing', 'who', 'fixed'); f.turn = 0; this.tab = 'today'; this.close(); this.root.querySelector('main').scrollTop = 0; this.flyIn(); this.say('Tied on.'); } },
      three: () => { f.ot = (f.ot || 0) + 1; clear('o', 'o0', 'o1', 'o2'); this.draw(); },
      'outing-send': () => { const options = [0, 1, 2].map((i) => (f['o' + i] ?? f.o[i]).trim()).filter(Boolean); if (this.send('outing.offer', { date: f.odate, time: f.otime, options, with: f.owith || 'one' })) { clear('o', 'o0', 'o1', 'o2', 'odate', 'otime', 'owith'); this.close(); this.say(`${this.s.names.big} can choose now.`); } },
      outing: () => { const [offer, n] = arg.split('='); if (this.send('outing.pick', { offer, n: +n })) { play('tie'); this.say('It’s a plan.'); } },
      dress: () => { this.tab = 'day'; this.draw(); [...this.root.querySelectorAll('h2')].find((h) => h.textContent.startsWith('What I'))?.scrollIntoView(); },
      take: () => { if (this.send('removed', { id: arg }, 'Taken back.') && this.sheet) this.close(); },
      headsup: () => { if (this.send('headsup.sent', { text: f.headsup || '' })) { clear('headsup'); this.close(); this.say('Sent.'); } },
      promise: () => { if (this.send('promise.made', { to: f.pto || 'big', text: f.promise || '' })) { clear('promise'); this.close(); this.say('They can see it now.'); } },
      kept: () => this.send('promise.kept', { promise: arg }, 'Kept. That matters.'),
      answer: () => this.open('answer', arg), decide: () => this.open('decide', arg),
      'answer-save': () => { const a = this.s.asks.find((x) => x.id === arg); if (a?.reply === 'write' && !f.answer?.trim()) return this.say('They asked for a written answer.'); if (this.send('ask.answered', { ask: arg, text: f.answer || '' })) { clear('answer'); this.close(); this.say('Sent.'); } },
      settle: () => { const [id, v] = arg.split('='); if (this.send('money.decided', { request: id, yes: v === 'yes', note: f.dnote || '' })) { clear('dnote'); this.close(); this.say('Answered.'); } },
      'yes-invite': () => this.send('invite.accepted', { invite: arg }, 'They know you said yes.'),
      'money-in': () => { if (this.send('money.in', { amount: amount('amount') })) { clear('amount'); el.querySelector('input').blur(); this.draw(); this.say('Added. The jars are theirs to fill.'); } },
      fund: () => { if (this.send('fund.added', { amount: amount('famount') })) { clear('famount'); this.close(); } },
      fundgoal: () => { if (this.send('fund.goal', { name: f.gname || '', amount: amount('gcost') })) { clear('gname', 'gcost'); this.close(); } },
      goal: () => { if (this.send('goal.set', { name: f.gname || '', amount: amount('gcost') })) { clear('gname', 'gcost'); this.close(); } },
      invite: () => { if (this.send('invite.sent', { to: f.to2 || 'p1', text: f.invite || '' })) { clear('invite'); el.querySelector('input').blur(); this.draw(); this.say('Invited.'); } },
      'idea-big': () => { const to = f.to2 || 'p1'; f.ib = (f.ib ?? -1) + 1; f.invite = pickSpark(SPARKS, { child: to === 'little' ? 'both' : 'big', mins: 40, energy: 3, loves: interests(this.s) }, this.s.bows, f.ib).title; this.draw(); },
      feel: () => arg !== this.felt() && this.send('feeling.shared', { face: arg }, 'Shared.') && play('tie'),
      ask: () => { if (this.send('ask.sent', { to: f.to, text: f.ask || '', reply: f.reply })) { clear('ask'); el.querySelector('textarea').blur(); this.draw(); this.say('Sent.'); } },
      split: () => { const d = Object.fromEntries(JARS.map((j) => [j, f['j-' + j] ? cents(f['j-' + j]) : 0])); if (this.send('money.split', d)) { clear('j-spend', 'j-save', 'j-give'); document.activeElement?.blur(); this.draw(); this.say('In the jars.'); } },
      wish: () => { if (this.send('wish.added', { what: f.what || '', amount: amount('cost'), ...(f.skin ? { skin: true } : {}) })) { clear('what', 'cost', 'skin'); this.draw(); this.say('Kept. Only you can see it.'); } },
      'wish-ask': () => { const w = this.s.wishes.find((x) => x.id === arg); if (w && this.send('money.asked', { jar: f.jar, amount: w.amount, what: w.what, ...(w.skin ? { skin: true } : {}) })) this.send('wish.done', { wish: arg, how: 'asked' }, 'Asked.'); },
      'wish-goal': () => { const w = this.s.wishes.find((x) => x.id === arg); if (w && this.send('goal.set', { name: w.what.slice(0, 60), amount: w.amount })) this.send('wish.done', { wish: arg, how: 'goal' }, 'That is your goal now.'); },
      'wish-letgo': () => this.send('wish.done', { wish: arg, how: 'letgo' }, 'Gone. Minds change.'),
      tug: () => { this.wobble(); play('tug'); if (this.role === 'little') this.speak('Hello!'); const no = this.store.send(this.me, 'tug.sent', {}); if (this.role !== 'little') this.say(no || 'You tugged the string. They will feel it.'); },
      toy: () => { this.restart(el, 'go'); play(arg); if (this.role === 'little' && HELLO[arg]) this.speak(HELLO[arg]); },
      world: () => { this.little = 'home'; this.send('look.set', { member: 'little', look: arg }); this.draw(); play(arg); this.speak(arg === 'sky' ? 'Up in the sky!' : `${LOOK_NAMES[arg]}! ${HELLO[arg]}`); },
      look: () => { this.send('look.set', { member: 'big', look: arg }); play(arg); this.root.querySelector(`[data-do="${what}"]`)?.focus({ preventScroll: true }); },
      love: () => { const now = f.loves; f.loves = now.includes(arg) ? now.filter((x) => x !== arg) : now.length < 12 ? [...now, arg] : now; if (now.length >= 12 && !now.includes(arg)) return this.say('Twelve is the most. Take one off first.'); this.draw(); },
      'love-own': () => { const v = (f.own || '').trim().toLowerCase(); if (v && !f.loves.includes(v) && f.loves.length < 12) f.loves = [...f.loves, v]; clear('own'); this.draw(); },
      'loves-save': () => { if (arg === 'big' && !this.s.looks.big) this.send('look.set', { member: 'big', look: 'ribbon' }); if (this.send('loves.set', { member: arg, loves: f.loves || [] })) { clear('loves', 'own'); this.close(); this.flyIn(); } },
      card: () => { const c = spark(arg); if (this.send('invite.sent', { to: PARENTS.includes(f.to2) ? f.to2 : 'p1', text: c.title })) { play('tie'); this.say(`${this.s.names[PARENTS.includes(f.to2) ? f.to2 : 'p1']} has your invitation.`); } },
      start: () => { f.ask = arg; this.draw(); const a = this.root.querySelector('#big-ask'); a.focus(); a.setSelectionRange(arg.length, arg.length); },
      wear: () => this.put((v) => v.startsWith(arg + '-'), `${arg}-${f.col}${['top', 'bottom'].includes(f.occ) && f.pat && f.pat !== 'plain' ? '-' + f.pat : ''}`),
      dye: () => { f.col = arg; const cur = this.worn(), k = this.piece(cur, f.occ), v = cur[k]; if (v && !v.startsWith('mine:')) { const [g, , p] = v.split('-'); f.wear = { ...cur, [k]: [g, arg, p].filter(Boolean).join('-') }; } this.draw(); },
      style: () => { const all = STYLES[arg]; f.sty = f.sty?.[0] === arg ? [arg, (f.sty[1] + 1) % all.length] : [arg, 0]; f.wear = { ...all[f.sty[1]] }; play('tug'); this.draw(); },
      pattern: () => { f.pat = arg; const cur = f.wear || this.s.outfits[this.target()]?.wear || {}, v = cur[f.occ]; if (v && !v.startsWith('mine:')) f.wear = { ...cur, [f.occ]: v.split('-').slice(0, 2).join('-') + (arg === 'plain' ? '' : '-' + arg) }; this.draw(); },
      // An outfit from what she owns, leaving out what she already wore or planned this week when there is a choice.
      mine: () => { const at = Date.now(), lately = new Set(Object.entries(this.s.outfits).filter(([d]) => Math.abs(Date.parse(d) - at) < 7 * 864e5 && d !== this.target()).flatMap(([, o]) => Object.values(o.wear))), w = {}; for (const k of Object.keys(CLOTHES)) { const all = this.s.pieces.filter((p) => p.slot === k).map((p) => 'mine:' + p.photo), other = all.filter((v) => v !== f.wear?.[k]), fresh = other.filter((v) => !lately.has(v)), from = fresh.length ? fresh : other.length ? other : all; if (from.length) w[k] = from[Math.floor(Math.random() * from.length)]; } f.wear = w; play('tug'); this.draw(); },
      own: () => this.put((v) => v === 'mine:' + arg, 'mine:' + arg),
      unpiece: () => { const p = this.s.pieces.find((x) => x.photo === arg); if (p && this.send('removed', { id: p.id }, 'Deleted.')) { const w = this.worn(), k = Object.keys(w).find((x) => w[x] === 'mine:' + arg); if (k) { delete w[k]; f.wear = w; } this.draw(); } },
      outfit: () => { const w = f.wear || this.s.outfits[this.target()]?.wear; if (!w || !Object.keys(w).length) return this.say('Tap something to wear first.'); if (this.send('outfit.set', { date: this.target(), wear: w })) { clear('wear'); this.draw(); play('tie'); this.say('Laid out. One less thing in the morning.'); } },
      step: () => { const x = this.s.steps[+arg], t = this.ticks(); this.ticks(t.includes(x) ? t.filter((y) => y !== x) : [...t, x]); if (!t.includes(x)) play('tug'); this.draw(); },
      ready: () => { if (this.send('ready.said', { date: dayKey(Date.now()) })) { play('tie'); this.say('They know. Nice one.'); } },
      steps: () => { if (this.send('steps.set', { steps: (f.steps ?? this.s.steps.join('\n')).split('\n').map((x) => x.trim()).filter(Boolean) })) { clear('steps'); this.close(); } },
      'next-what': () => { f.nwhat = arg; this.draw(); },
      'next-save': () => { if (this.send('next.set', { date: dayKey(Date.now()), what: f.nwhat || '', time: f.ntime || '' })) { clear('nwhat', 'ntime'); this.close(); this.say('Something to look forward to.'); } },
      study: () => { const subject = (f.subject ?? nextStudy(this.s, Date.now()).today?.subject ?? '').trim(); if (!subject) return this.say('Which subject?'); this.timer({ subject, mins: +f.mins2, end: Date.now() + f.mins2 * 60e3 }); navigator.wakeLock?.request('screen').then((w) => { this.wake = w; }).catch(() => {}); clear('subject'); document.activeElement?.blur(); play('tug'); this.draw(); },
      'study-stop': () => this.stopStudy(),
      'study-save': () => { if (this.send('study.done', { ...f.after, stuck: f.stuck || '' })) { clear('after', 'stuck'); document.activeElement?.blur(); this.draw(); this.say('Done. That was the hard part.'); } },
      sit: () => { const sub = (f.subject ?? nextStudy(this.s, Date.now()).today?.subject ?? '').trim(); this.send('invite.sent', { to: arg, text: `Sit with me while I do ${sub || 'my homework'}, ${f.mins2} minutes. You do your own thing.` }, `${this.s.names[arg]} has been asked.`); },
      test: () => { if (this.send('test.added', { subject: (f.tsub || '').trim(), date: f.tdate || '' })) { clear('tsub', 'tdate'); this.close(); this.say('Added.'); } },
      welcome: () => { for (const m of Object.keys(MEMBERS)) { const v = (f['n-' + m] ?? this.s.names[m]).trim(); if (v !== this.s.names[m] && !this.send('member.named', { member: m, name: v })) return; } if (this.saveHome()) { clear('n-p1', 'n-p2', 'n-big', 'n-little', 'currency', 'day'); this.close(); this.flyIn(); } },
      buy: () => { if (this.send('money.asked', { jar: f.jar, amount: amount('cost'), what: f.what || '', ...(f.skin ? { skin: true } : {}) })) { clear('what', 'cost', 'skin'); document.activeElement?.blur(); this.draw(); this.say('Asked.'); } },
      names: () => { for (const m of Object.keys(MEMBERS)) { const v = (f['n-' + m] ?? this.s.names[m]).trim(); if (v !== this.s.names[m] && !this.send('member.named', { member: m, name: v })) return; clear('n-' + m); } if (this.saveHome()) { clear('currency', 'day'); this.close(); } },
      connect: () => { this.run('settings'); this.root.querySelector('#connect')?.scrollIntoView({ block: 'start' }); },
      settings: () => { clear('code'); this.open('settings'); if (this.store.live) this.devices(); },
      code: async () => { try { const { code } = await api('POST', '/api/pair-code', { member: arg }); f.code = code.slice(0, 4) + ' ' + code.slice(4); this.draw(); this.root.querySelector('.code')?.scrollIntoView({ block: 'center' }); } catch (e) { this.say(e.message); } },
      button: async () => { try { f.key = (await api('POST', '/api/button', {})).key; this.draw(); } catch (e) { this.say(e.message); } },
      copy: async () => { try { await navigator.clipboard.writeText(`${location.origin}/api/press/${arg}/${f.key}`); this.say('Copied. Paste it in Shortcuts.'); } catch { this.say('Copying did not work here. Try in Safari.'); } },
      unpair: async () => { try { await api('POST', '/api/devices/remove', { id: arg }); this.devices(); } catch (e) { this.say(e.message); } },
      l: () => { this.little = arg; f.mem = 0; this.draw(); if (arg === 'tail') this.readMem(); if (arg === 'play') this.speak(this.choices().map((x) => spark(x).title).join('? Or: ') + '?'); if (arg === 'feel') this.speak('How do you feel?'); if (arg === 'world') this.speak('Pick your world!'); },
      mem: () => { f.mem++; this.draw(); this.readMem(); },
      find: () => { f.round = 0; this.little = 'find'; this.draw(); this.speak(`Can you find ${this.quest()[0]}?`); },
      'say-quest': () => { play('tug'); this.speak(`Find ${this.quest()[0]}!`); },
      got: () => { f.round++; play('tie'); if (f.round < 3) { this.draw(); this.speak(`You found it! Now find ${this.quest()[0]}!`); } else { f.picked = 'find'; this.little = 'sleep'; if (!this.handed) this.send('pick.made', { spark: 'find' }); this.draw(); this.speak(`You found them all! Go and show ${this.s.names.p1} or ${this.s.names.p2}.`); } },
      moment: () => { if (this.send('moment.set', { kind: arg }) && arg !== 'none') { play('tug'); this.say(arg === 'go' ? 'Both children know. Five minutes.' : `On ${this.s.names.little}’s iPad, if Kite is open there.`); } },
      hand: () => { this.handed = true; if (arg) this.begin(arg); else this.little = 'home'; this.draw(); },
      'scene-pick': () => { const [id, how] = arg.split(':'); f.picked = id; this.little = 'sleep'; play(how || 'tie'); if (!this.handed) this.send('pick.made', { spark: id }); this.draw(); this.speak(id === 'pit' ? `Go, go, go! Find ${this.s.names.p1} or ${this.s.names.p2}!` : 'Shoes on!'); },
      'bed-next': () => { f.bed = (f.bed || 0) + 1; this.draw(); this.speak(NIGHT[f.bed] ? `Well done. Now, ${NIGHT[f.bed][1]}.` : `Goodnight, ${this.s.names.little}.`); },
      aday: () => { const i = +arg; f.adays = f.adays.includes(i) ? f.adays.filter((x) => x !== i) : [...f.adays, i].sort(); this.draw(); },
      auto: () => {
        const b = this.s.auto.bed, n = this.s.auto.next, bt = f.abed ?? b?.time ?? '', nt = f.anext ?? n?.time ?? '', w = (f.awhat ?? n?.what ?? '').trim();
        if (bt !== (b?.time ?? '') && !this.send('auto.set', { kind: 'bed', time: bt, days: [0, 1, 2, 3, 4, 5, 6] })) return;
        const sg = f.asnug ?? this.s.auto.snug?.time ?? ''; if (sg !== (this.s.auto.snug?.time ?? '') && !this.send('auto.set', { kind: 'snug', time: sg, days: [0, 1, 2, 3, 4, 5, 6] })) return;
        if ((nt || n) && (nt !== n?.time || w !== n?.what || String(f.adays) !== String(n?.days)) && !this.send('auto.set', { kind: 'next', time: nt, days: f.adays, ...(w ? { what: w } : {}) })) return;
        clear('asnug', 'abed', 'anext', 'awhat', 'adays'); this.close(); this.say('Done. It runs by itself now.');
      },
      grow: () => { if (+arg !== this.s.grow && this.send('grow.set', { step: +arg })) this.say('Changed.'); },
      five: () => {
        const id = f.picked; f.picked = null; if (!id) return;
        this.little = 'party'; play('tie'); this.send('bow.added', { text: spark(id).title, who: this.handed ? [this.me, 'little'] : ['little'], spark: id }); this.draw();
        setTimeout(() => { play(this.s.looks.little || 'sky'); this.restart(this.root.querySelector('.toy'), 'go'); this.restart(this.root.querySelector('.kitebox'), 'cheer'); this.speak(`Hooray ${this.s.names.little}!`); }, 500);
        setTimeout(() => { if (this.little === 'party') { this.little = 'home'; this.draw(); } }, 6000);
      },
      pick: () => { f.picked = arg; this.little = 'sleep'; play('tie'); if (!this.handed) this.send('pick.made', { spark: arg }); this.draw(); this.speak(`${spark(arg).title}! Go and find ${this.s.names.p1} or ${this.s.names.p2}.`); },
      lfeel: () => {
        f.picked = null; if (!this.handed) this.send('feeling.shared', { face: arg });
        // Not a treat and not a talk: something to do with someone.
        const low = !['happy', 'calm', 'silly', 'excited', 'proud'].includes(arg); this.little = low ? 'cheer' : 'sleep'; this.draw();
        this.speak(low ? `You feel ${arg}. What would help?` : `You feel ${arg}! Go and tell ${this.s.names.p1} or ${this.s.names.p2}.`);
      },
    }[act];
    go?.();
  }
  readMem() { const p = this.root.querySelector('.lmem p'); if (p) this.speak(p.textContent); }
  async devices() { try { this.f.devices = (await api('GET', '/api/devices')).devices; this.draw(); } catch (e) { this.say(e.message); } }
}
