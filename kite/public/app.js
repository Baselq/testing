import { MEMBERS, PARENTS, KIDS, JARS, FACES, DAY, lastAlone, freshHeadsups, pickSpark } from './core.js';
import { SPARKS } from './sparks.js';
import { sky, PIC, face, icon, TINT } from './art.js';
import { api } from './store.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cash = (n) => (n / 100).toLocaleString(undefined, { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 });
const cents = (v) => Math.round(Number(String(v ?? '').trim().replace(',', '.')) * 100);
const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
const daysAgo = (t) => Math.round((midnight(Date.now()) - midnight(t)) / DAY);
const ago = (t) => { const d = daysAgo(t); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : `${Math.round(d / 7)} weeks ago`; };
const spark = (id) => SPARKS.find((s) => s.id === id);
const btn = (act, label, cls = '') => `<button type="button" class="${cls}" data-do="${act}">${label}</button>`;
const chips = (name, options, now, label) => `<div class="chips" role="group" aria-label="${label}">${options.map(([v, t]) => `<button type="button" aria-pressed="${String(v) === String(now)}" data-do="set:${name}=${v}">${esc(t)}</button>`).join('')}</div>`;

const arrow = (d, label) => `<svg viewBox="0 0 24 24" aria-label="${label}"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const BACK = btn('l:home', arrow('M15 5l-7 7 7 7', 'Back'), 'lback');

const TABS = {
  parent: [['today', 'Today', 'sky'], ['us', 'Us', 'us'], ['money', 'Money', 'jar'], ['sunday', 'Sunday', 'sun']],
  big: [['today', 'My sky', 'sky'], ['ask', 'Ask', 'ask'], ['jars', 'My jars', 'jar'], ['notes', 'Notebook', 'book']],
};

/** One person's app, drawn into one element. The demo mounts two of these side by side. */
export class Door {
  constructor(root, store, me) {
    this.root = root; this.store = store;
    this.f = {}; // everything typed or chosen, kept here so a redraw never loses it
    root.addEventListener('click', (e) => { const t = e.target.closest('[data-do]'); if (t && root.contains(t)) this.run(t.dataset.do, t); });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.sheet) return this.close();
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-do]')) { e.preventDefault(); this.run(e.target.dataset.do, e.target); }
    });
    root.addEventListener('input', (e) => { const t = e.target; if (!t.name) return; if (t.name === 'notebook') store.setNotes(t.value); else if (t.type !== 'file') this.f[t.name] = t.value; if (t.name.startsWith('j-')) this.leftover(); });
    root.addEventListener('change', (e) => { if (e.target.type === 'file') this.photo(e.target); });
    root.addEventListener('submit', (e) => { e.preventDefault(); this.run(e.target.dataset.do, e.target); });
    root.addEventListener('focusout', () => setTimeout(() => this.stale && !this.typing() && this.draw(), 80));
    this.off = store.subscribe(() => (this.typing() ? (this.stale = true) : this.draw()));
    this.become(me);
  }
  become(me) { this.me = me; this.role = MEMBERS[me].role; this.tab = 'today'; this.sheet = null; this.little = 'home'; this.f = { child: 'both', mins: 15, energy: 1, turn: 0, reply: 'talk', to: 'p1', jar: 'spend' }; this.draw(); }
  typing() { const a = document.activeElement; return a && this.root.contains(a) && a.matches('input,textarea') && a.type !== 'file'; }
  name(m) { return m === this.me ? 'you' : m === 'parents' ? 'both of you' : this.s.names[m]; }
  Name(m) { return m === this.me ? 'You' : this.s.names[m]; }
  say(msg) { const t = this.root.querySelector('.toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('on'), 3600); }
  open(name, arg) { this.sheet = [name, arg]; this.last = document.activeElement?.dataset?.do; this.draw(); this.root.querySelector('.sheet h2')?.focus(); }
  close() { this.sheet = null; this.draw(); if (this.last) this.root.querySelector(`[data-do="${CSS.escape(this.last)}"]`)?.focus(); }
  send(type, data, done) { const no = this.store.send(this.me, type, data); if (no) { this.say(no); return false; } if (done) this.say(done); return true; }

  draw() {
    this.stale = false; this.s = this.store.state(this.me);
    const scroller = this.root.querySelector('main'), top = scroller?.dataset.tab === this.tab ? scroller.scrollTop : 0;
    const page = this.role === 'little' ? this.littlePage() : `<main data-tab="${this.tab}">${this[this.role + '_' + this.tab]()}</main><nav aria-label="Main">${TABS[this.role].map(([id, t, i]) => `<button type="button" data-do="tab:${id}" ${id === this.tab ? 'aria-current="page"' : ''}>${icon(i)}<span>${t}</span></button>`).join('')}</nav>`;
    this.root.className = `door for-${this.role} on-${this.role === 'little' ? this.little : this.tab}`;
    this.root.innerHTML = page + (this.sheet ? `<div class="veil" data-do="close"></div><section class="sheet" role="dialog" aria-modal="true"><button type="button" class="x" data-do="close" aria-label="Close">${icon('close')}</button>${this['sheet_' + this.sheet[0]](this.sheet[1])}</section>` : '') + '<p class="toast" role="status"></p>';
    const m = this.root.querySelector('main'); if (m) m.scrollTop = top;
    this.wireHold();
    if (this.store.trouble) { const t = this.store.trouble; this.store.trouble = null; this.say(t); }
  }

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
    return `<header class="hero">${sky(s.bows)}<h1>${s.bows.length ? `${s.bows.length} ${s.bows.length === 1 ? 'moment' : 'moments'} on the tail` : 'Your first bow is waiting'}</h1>${btn('settings', icon('gear'), 'gear')}</header>
    ${this.store.waiting ? '<p class="quiet pad">Saved on this phone. It will send when you are back online.</p>' : ''}
    ${h.map((x) => `<p class="heads"><b>${esc(this.Name(x.by))}:</b> ${esc(x.text)} <small>Gone tomorrow</small></p>`).join('')}
    <section class="idea"><h2>${idea ? esc(idea.title) : 'Nothing fits that'}</h2><p>${idea ? esc(idea.how) : 'Give it a little more time or energy.'}</p>
      ${pick && daysAgo(pick.at) === 0 && spark(pick.spark) ? `<p class="picked">${esc(this.Name('little'))} picked “${esc(spark(pick.spark).title)}” today. ${btn('use:' + pick.spark, 'Do that one', 'link')}</p>` : ''}
      ${chips('child', [['big', s.names.big], ['little', s.names.little], ['both', 'Both']], this.f.child, 'Who with')}
      ${chips('mins', [[5, '5 min'], [15, '15 min'], [40, 'An hour or so']], this.f.mins, 'How long')}
      ${chips('energy', [[1, 'I’m tired'], [2, 'I’m fine'], [3, 'Let’s go']], this.f.energy, 'Your energy')}
      <div class="row">${btn('did', 'We did it', 'main')}${btn('another', 'Another idea')}</div></section>
    ${need.length ? `<section><h2>Waiting for you</h2><ul class="list">${need.map(([a, who, what, t]) => `<li><button type="button" data-do="${a}"><span><b>${esc(who)}</b> ${esc(what)}</span><q>${esc(t)}</q></button></li>`).join('')}</ul></section>` : ''}
    <div class="row pad">${btn('sheet:bow', icon('plus') + 'Tie a bow')}${btn('sheet:headsup', `Heads-up to ${esc(this.s.names[this.other()])}`)}</div>`;
  }
  other() { return PARENTS.find((p) => p !== this.me); }
  waiting() { return this.s.asks.filter((a) => !a.answers.length && a.by !== this.me); }
  idea() { if (this.f.fixed) return spark(this.f.fixed); return pickSpark(SPARKS, { child: this.f.child, mins: +this.f.mins, energy: +this.f.energy }, this.s.bows, this.f.turn); }

  parent_us() {
    const s = this.s, rows = KIDS.flatMap((k) => PARENTS.map((p) => [k, p, lastAlone(s, p, k)]));
    const longest = [...rows].sort((a, b) => (a[2] ?? 0) - (b[2] ?? 0))[0];
    const feel = (k) => s.feelings.filter((f) => f.by === k).slice(-5);
    return `<header class="top"><h1>Just the two of you</h1><p>${longest[2] === null ? `${esc(this.Name(longest[1]))} and ${esc(s.names[longest[0]])} have no time alone on the tail yet.` : `${esc(this.Name(longest[1]))} and ${esc(s.names[longest[0]])} are next.`}</p></header>
    <section>${KIDS.map((k) => `<div class="pairs"><h3>${esc(s.names[k])}</h3>${PARENTS.map((p) => { const at = lastAlone(s, p, k), d = at === null ? 14 : Math.min(14, daysAgo(at)); return `<div class="pair" style="--c:${TINT[p]}"><span>with ${esc(this.name(p))}</span><i style="width:${Math.max(6, 100 - d * 6.5)}%"></i><b>${at === null ? 'not yet' : ago(at)}</b></div>`; }).join('')}</div>`).join('')}
    <p class="quiet">The bar shortens as the days pass. Only the two of you see this.</p></section>
    <section><h2>What we promised</h2>${this.promises(s.promises, true)}${btn('sheet:promise', icon('plus') + 'Make a promise')}</section>
    <section><h2>How they said they felt</h2>${KIDS.map((k) => `<div class="feel"><b>${esc(s.names[k])}</b>${feel(k).map((f) => `<span title="${f.face}, ${ago(f.at)}">${face(f.face)}<small>${ago(f.at)}</small></span>`).join('') || '<span class="quiet">Nothing shared yet</span>'}</div>`).join('')}</section>`;
  }
  promises(list, parent) {
    const open = list.filter((p) => !p.kept), kept = list.filter((p) => p.kept).length;
    return (open.length ? `<ul class="list plain">${open.map((p) => `<li><div><span><b>${esc(this.Name(p.by))}</b> to ${esc(this.name(p.to))}, ${ago(p.at)}</span><p>${esc(p.text)}</p></div>${p.to === this.me || (parent && p.to === 'little') ? btn('kept:' + p.id, 'Kept') : `<small>${esc(this.s.names[p.to])} marks it</small>`}</li>`).join('')}</ul>` : '<p class="quiet">No open promises.</p>') + (kept ? `<p class="quiet">${kept} kept so far.</p>` : '');
  }
  parent_money() {
    const m = this.s.money, f = this.s.fund, req = m.requests.filter((r) => !r.decided);
    return `<header class="top"><h1>${esc(this.s.names.big)}’s jars</h1><p>You hold the money. The app keeps count.</p></header>
    <section>${this.jars()}${m.goal ? this.goal() : ''}${req.map((r) => `<div class="req"><p><b>${esc(r.what)}</b><br>${cash(r.amount)} from ${r.jar}</p>${btn('decide:' + r.id, 'Answer', 'main')}</div>`).join('')}
    <form class="inline" data-do="money-in"><label>Add pocket money<input id="${this.me}-money" name="amount" inputmode="decimal" autocomplete="off" placeholder="25" value="${esc(this.f.amount)}"></label><button class="main">Add</button></form>
    <p class="quiet">Pocket money arrives because it is Friday, not for good behaviour or chores.</p></section>
    <section class="fund"><h2>${esc(f.name || 'A family adventure')}</h2><p class="big">${cash(f.saved)} <small>of ${cash(f.amount)}</small></p><div class="bar"><i style="width:${f.amount ? Math.min(100, (f.saved / f.amount) * 100) : 0}%"></i></div>
    <p>Everyone sees this one, so a skipped takeaway can turn into a tent.</p>
    <div class="row">${btn('sheet:fund', 'Add to it')}${btn('sheet:fundgoal', 'Change the adventure')}</div></section>`;
  }
  jars() { const m = this.s.money; const most = Math.max(...JARS.map((j) => m[j]), 1); return `<div class="jars">${JARS.map((j) => `<div class="jar ${j}"><svg viewBox="0 0 80 100" aria-hidden="true"><path d="M20 6h40v10H20Z" fill="var(--lid)"/><path d="M16 20h48c6 6 10 12 10 22v38c0 9-5 14-14 14H20C11 94 6 89 6 80V42c0-10 4-16 10-22Z" fill="var(--glass)"/><clipPath id="${this.me}-${j}"><path d="M16 20h48c6 6 10 12 10 22v38c0 9-5 14-14 14H20C11 94 6 89 6 80V42c0-10 4-16 10-22Z"/></clipPath><rect clip-path="url(#${this.me}-${j})" x="0" width="80" height="80" y="${94 - (m[j] / most) * 62}" fill="var(--in)"/><path d="M16 44v30" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/></svg><b>${cash(m[j])}</b><span>${{ spend: 'Spend', save: 'Save', give: 'Give' }[j]}</span></div>`).join('')}</div>`; }
  goal() { const m = this.s.money, p = Math.min(100, (m.save / m.goal.amount) * 100); return `<div class="goal"><p><b>${esc(m.goal.name)}</b> ${cash(m.save)} of ${cash(m.goal.amount)}</p><div class="bar"><i style="width:${p}%"></i></div></div>`; }
  parent_sunday() {
    const s = this.s, week = s.bows.filter((b) => daysAgo(b.at) < 7), open = s.promises.filter((p) => !p.kept);
    const kept = s.promises.filter((p) => p.kept && daysAgo(p.kept) < 7);
    const next = pickSpark(SPARKS, { child: 'both', mins: 40, energy: 3 }, s.bows, this.f.next || 0);
    const steps = [
      ['Look at the week', week.length ? `${week.length} ${week.length === 1 ? 'bow' : 'bows'} this week. Let ${esc(s.names.little)} tap them, and each of you choose a favourite.` : 'A quiet week. Tell one story from an older bow.', btn('tail', 'Open the tail')],
      ['One thank you each', 'Go round the table. Say it to a person, about something they did.', ''],
      ['Our promises', open.length ? `${open.length} still open${kept.length ? `, ${kept.length} kept` : ''}. If one slipped, say so first and give it a new day.` : 'Nothing open. Make one small one.', btn('tab:us', 'See them')],
      ['Money, two minutes', s.money.unsorted ? `${esc(s.names.big)} has ${cash(s.money.unsorted)} to share between the jars.` : `The fund for ${esc((s.fund.name || 'our adventure').toLowerCase())} is at ${cash(s.fund.saved)}.`, ''],
      ['Choose next week’s adventure', `<b>${esc(next.title)}.</b> ${esc(next.how)}`, btn('next', 'A different one')],
    ];
    return `<header class="top"><h1>Fifteen minutes on Sunday</h1><p>One phone in the middle of the table. A child holds it.</p></header><section><ol class="steps">${steps.map(([t, p, b]) => `<li><h3>${t}</h3><p>${p}</p>${b}</li>`).join('')}</ol></section>`;
  }

  // ---------- the older child ----------
  big_today() {
    const s = this.s, inv = s.invites.filter((i) => i.to === this.me && !i.accepted), mine = s.invites.filter((i) => i.by === this.me && i.accepted).at(-1);
    return `<header class="hero">${sky(s.bows, { w: 640, h: 380, show: 18 })}<h1>${esc(s.names.big)}’s sky</h1></header>
    <div class="cols"><section><h2>It’s your turn to choose</h2><p>Invite someone. They see it straight away.</p>
      ${chips('to2', [...PARENTS, 'little'].map((p) => [p, s.names[p]]), this.f.to2 || 'p1', 'Who to invite')}
      <form data-do="invite"><label class="hide" for="big-inv">What do you want to do?</label><input id="big-inv" name="invite" maxlength="200" placeholder="What do you want to do together?" value="${esc(this.f.invite)}"><div class="row"><button class="main">Invite</button>${btn('idea-big', 'Give me an idea')}</div></form>
      ${mine ? `<p class="quiet">${esc(s.names[mine.to])} said yes to “${esc(mine.text)}”.</p>` : ''}
      ${inv.map((i) => `<div class="req"><p><b>${esc(s.names[i.by])}</b> invited you: ${esc(i.text)}</p>${btn('yes-invite:' + i.id, 'Yes', 'main')}</div>`).join('')}</section>
    <section><h2>Promises to me</h2>${this.promises(s.promises)}<h2>How’s today?</h2><div class="faces">${FACES.map((f) => `<button type="button" data-do="feel:${f}" aria-label="${f}">${face(f)}</button>`).join('')}</div><p class="quiet">Only ${esc(s.names.p1)} and ${esc(s.names.p2)} see this. Skipping is fine.</p></section></div>
    <div class="row pad">${btn('sheet:bow', icon('plus') + 'Tie a bow')}${btn('sheet:sees', 'What can my parents see?')}</div>`;
  }
  big_ask() {
    const s = this.s, list = [...s.asks].reverse(), to = this.f.to;
    const how = { talk: 'Let’s talk', write: 'Write back', read: 'Just read it' };
    return `<header class="top"><h1>Ask anything</h1><p>You choose who, and what happens next.</p></header>
    <div class="cols"><section><form data-do="ask"><label class="hide" for="big-ask">Your question</label><textarea id="big-ask" name="ask" rows="4" maxlength="1000" placeholder="Something I’ve been wondering…">${esc(this.f.ask)}</textarea>
      ${chips('to', [['p1', s.names.p1], ['p2', s.names.p2], ['parents', 'Both']], to, 'Who is it for')}${chips('reply', Object.entries(how), this.f.reply, 'How you want your answer')}
      <p class="quiet">${to === 'parents' ? 'They will both see it.' : `Only ${esc(s.names[to])} can open it. ${esc(s.names[PARENTS.find((p) => p !== to)])} is not told.`} If someone could get hurt, a grown-up may need to bring in help. They will tell you first.</p><button class="main">Send</button></form></section>
    <section><h2>Your questions</h2>${list.length ? `<ul class="list plain talk">${list.map((a) => `<li><div><span>To ${esc(a.to === 'parents' ? 'both' : s.names[a.to])}, ${ago(a.at)}. ${how[a.reply]}</span><p>${esc(a.text)}</p>${a.answers.map((r) => `<blockquote style="--c:${TINT[r.by]}"><b>${esc(s.names[r.by])}</b> ${r.text ? esc(r.text) : a.reply === 'talk' ? 'Yes. Come and find me, or I’ll find you.' : 'I read it. Thank you for telling me.'}</blockquote>`).join('')}</div>${a.answers.length ? '' : btn('take:' + a.id, 'Take back')}</li>`).join('')}</ul>` : '<p class="quiet">Nothing here yet.</p>'}</section></div>`;
  }
  big_jars() {
    const m = this.s.money, f = this.s.fund, last = [...m.requests].reverse().slice(0, 3);
    return `<header class="top"><h1>My jars</h1><p>${m.unsorted ? `${cash(m.unsorted)} just came in. You decide where it goes.` : 'All shared out.'}</p></header>
    <div class="cols"><section>${this.jars()}${m.unsorted ? `<form class="split" data-do="split">${JARS.map((j) => `<label>${{ spend: 'Spend', save: 'Save', give: 'Give' }[j]}<input id="big-j-${j}" name="j-${j}" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(this.f['j-' + j])}"></label>`).join('')}<p class="left">${this.left()}</p><button class="main">Put it in</button></form>` : ''}
      ${m.goal ? this.goal() : ''}${btn('sheet:goal', m.goal ? 'Change my goal' : 'Choose a goal')}</section>
    <section><h2>I’d like to buy</h2><form data-do="buy"><label>What<input id="big-what" name="what" maxlength="120" value="${esc(this.f.what)}"></label><label>How much<input id="big-cost" name="cost" inputmode="decimal" autocomplete="off" value="${esc(this.f.cost)}"></label>${chips('jar', [['spend', 'Spend'], ['save', 'Save'], ['give', 'Give']], this.f.jar, 'Which jar')}<button class="main">Ask</button></form>
      ${last.length ? `<ul class="list plain">${last.map((r) => `<li><div><span>${esc(r.what)}, ${cash(r.amount)}</span><p>${r.decided ? (r.decided.yes ? 'Yes' : 'Not yet') + (r.decided.note ? ': ' + esc(r.decided.note) : '') : 'Waiting for an answer'}</p></div></li>`).join('')}</ul>` : ''}
      <h2>${esc(f.name || 'Family adventure')}</h2><div class="bar"><i style="width:${f.amount ? Math.min(100, (f.saved / f.amount) * 100) : 0}%"></i></div><p class="quiet">${cash(f.saved)} of ${cash(f.amount)}, all of us together</p></section></div>`;
  }
  left() { const n = this.s.money.unsorted - JARS.reduce((t, j) => t + (cents(this.f['j-' + j]) || 0), 0); return n < 0 ? `${cash(-n)} too much` : `${cash(n)} left to place`; }
  leftover() { const el = this.root.querySelector('.left'); if (el) el.textContent = this.left(); }
  big_notes() { return `<header class="top"><h1>${icon('lock')} Notebook</h1><p>This stays on this device. It is never sent, so nobody can read it from their phone. Someone holding your unlocked iPad could.</p></header><section class="paper"><label class="hide" for="big-note">Notebook</label><textarea id="big-note" name="notebook" placeholder="Dear nobody…">${esc(this.store.getNotes())}</textarea></section>`; }

  // ---------- the little one: pictures only, one thing at a time, and it ends ----------
  littlePage() {
    const s = this.s;
    if (this.little === 'home') return `<div class="lsky">${this.root.clientWidth < this.root.clientHeight * 0.8 ? sky(s.bows, { w: 420, h: 720, show: 10, floor: 0.68 }) : sky(s.bows, { w: 800, h: 620, show: 12, floor: 0.62 })}</div><div class="ldoor">${btn('l:play', `${PIC.ball}<span>Play</span>`)}${btn('l:feel', `${face('happy')}<span>Feel</span>`)}${btn('l:tail', `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 88 42 50 96 12 42Z" fill="var(--kite)"/><path d="M50 4 88 42H50Z" fill="var(--kite2)"/><path d="M50 96 12 42h38Z" fill="var(--kite3)"/></svg><span>Remember</span>`)}</div>`;
    if (this.little === 'play') { const all = Object.keys(PIC), i = Math.floor(Date.now() / DAY) * 2; return `<div class="ltwo">${[all[i % 6], all[(i + 1) % 6]].map((id) => btn('pick:' + id, `${PIC[id]}<span>${esc(spark(id).title)}</span>`)).join('')}</div>${BACK}`; }
    if (this.little === 'feel') return `<div class="lfaces">${FACES.map((f) => btn('lfeel:' + f, `${face(f)}<span>${f}</span>`)).join('')}</div>${BACK}`;
    if (this.little === 'tail') { const mine = s.bows.filter((b) => b.who.includes('little')), b = mine.at(-1 - ((this.f.mem || 0) % Math.max(1, mine.length))); return `<div class="lmem">${b ? `${b.photo && this.store.photoUrl(b.photo) ? `<img alt="" src="${esc(this.store.photoUrl(b.photo))}">` : PIC[b.spark] || sky([b], { w: 500, h: 380 })}<p>${esc(b.text)}</p>` : ''}</div>${BACK}${mine.length > 1 ? btn('mem', arrow('M9 5l7 7-7 7', 'Another one'), 'lnext') : ''}`; }
    return `<div class="lsleep"><svg viewBox="0 0 300 220" role="img" aria-label="The kite is asleep"><path d="M20 190q130-30 260 0v30H20Z" fill="var(--hill1)"/><g transform="translate(150 120) rotate(74)"><path d="M0-78 56-10 0 82-56-10Z" fill="var(--kite)"/><path d="M0-78 56-10H0Z" fill="var(--kite2)"/><path d="M0 82-56-10H0Z" fill="var(--kite3)"/></g><path d="M118 116q9 9 18 0M160 122q9 9 18 0" stroke="#17324d" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M214 66h18l-18 20h18M242 34h12l-12 14h12" stroke="var(--ink)" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg><p>${this.f.picked ? esc(spark(this.f.picked).title) + '!' : 'Hug time!'}</p><h1>Go and find ${esc(s.names.p1)} or ${esc(s.names.p2)}</h1><button type="button" class="hold" aria-label="Grown-ups: hold to wake the kite"><i></i><span>Grown-ups: hold to wake the kite</span></button></div>`;
  }
  wireHold() {
    const b = this.root.querySelector('.hold'); if (!b) return; let t;
    const down = () => { b.classList.add('on'); t = setTimeout(() => { this.little = 'home'; this.f.picked = null; this.draw(); }, 1800); }, up = () => { b.classList.remove('on'); clearTimeout(t); };
    b.addEventListener('pointerdown', down); for (const x of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(x, up);
    b.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && !e.repeat && down()); b.addEventListener('keyup', up); b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  speak(t) { try { speechSynthesis.cancel(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(t), { rate: 0.9 })); } catch { /* the pictures are enough */ } }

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
  sheet_decide(id) { const r = this.s.money.requests.find((x) => x.id === id); return !r || r.decided ? '<h2 tabindex="-1">Already answered</h2>' : `<h2 tabindex="-1">${esc(r.what)}, ${cash(r.amount)}</h2><p>From the ${r.jar} jar, which holds ${cash(this.s.money[r.jar])}.</p><label for="${this.me}-dn">A line for ${esc(this.s.names.big)}</label><textarea id="${this.me}-dn" name="dnote" rows="2" maxlength="200" placeholder="Needed if it is a not yet">${esc(this.f.dnote)}</textarea><div class="row">${btn('settle:' + id + '=yes', 'Yes', 'main')}${btn('settle:' + id + '=no', 'Not yet')}</div>`; }
  sheet_goal() { return this.form('goal', 'What are you saving for?', 'My goal', 'What it costs'); }
  sheet_fundgoal() { return this.form('fundgoal', 'What is the adventure?', 'The adventure', 'What it costs'); }
  form(act, title, a, b) { return `<h2 tabindex="-1">${title}</h2><form data-do="${act}"><label>${a}<input id="${this.me}-ga" name="gname" maxlength="60" value="${esc(this.f.gname)}"></label><label>${b}<input id="${this.me}-gb" name="gcost" inputmode="decimal" autocomplete="off" value="${esc(this.f.gcost)}"></label><button class="main">Save</button></form>`; }
  sheet_fund() { return `<h2 tabindex="-1">Add to the adventure</h2><form data-do="fund"><label>Amount<input id="${this.me}-fa" name="famount" inputmode="decimal" autocomplete="off" value="${esc(this.f.famount)}"></label><button class="main">Add</button></form>`; }
  sheet_sees() { const a = this.s.names; return `<h2 tabindex="-1">What your parents can see</h2><ul class="sees"><li><b>They see</b> bows, your jars, faces you tap, and questions you send to them.</li><li><b>Only one sees</b> a question you send to just ${esc(a.p1)} or just ${esc(a.p2)}.</li><li><b>Nobody sees</b> your notebook. It never leaves this device.</li><li><b>You don’t see</b> short notes they send each other, such as “she had a hard day, go gently”. Those are deleted after a day.</li><li><b>Kite does not know</b> where you are, what you watch, or who you message.</li></ul>`; }
  sheet_settings() {
    const s = this.s;
    return `<h2 tabindex="-1">Our family</h2><form data-do="names">${Object.keys(MEMBERS).map((m) => `<label>${{ p1: 'First parent', p2: 'Second parent', big: 'Older child', little: 'Younger child' }[m]}<input id="${this.me}-n-${m}" name="n-${m}" maxlength="30" value="${esc(this.f['n-' + m] ?? s.names[m])}"></label>`).join('')}<button class="main">Save names</button></form>
    ${this.store.live ? `<h3>Add a device</h3><p>Open Kite on it and type this code within ten minutes.</p><div class="chips">${Object.keys(MEMBERS).map((m) => btn('code:' + m, esc(s.names[m]))).join('')}</div>${this.f.code ? `<p class="code">${esc(this.f.code)}</p>` : ''}<h3>Devices</h3><ul class="list plain">${(this.f.devices || []).map((d) => `<li><div><span>${esc(d.name)}</span><p>${esc(s.names[d.member])}</p></div>${btn('unpair:' + d.id, 'Remove')}</li>`).join('')}</ul><p><a href="/api/export">Download everything you can see</a></p>` : ''}`;
  }

  // ---------- what the buttons do ----------
  async photo(input) { const f = input.files[0]; if (!f) return; try { this.f.photo = await this.store.addPhoto(f); } catch { this.say('That photo could not be added. Try another one.'); } this.draw(); }
  run(what, el) {
    const cut = what.indexOf(':'), act = cut < 0 ? what : what.slice(0, cut), arg = cut < 0 ? '' : what.slice(cut + 1), f = this.f, clear = (...k) => k.forEach((x) => delete f[x]);
    const amount = (k) => cents(f[k]);
    const go = {
      tab: () => { this.tab = arg; this.draw(); }, close: () => this.close(), nothing: () => {},
      sheet: () => this.open(arg), bow: () => this.open('view', arg),
      set: () => { const [k, v] = arg.split('='); f[k] = v; if (['child', 'mins', 'energy'].includes(k)) { f.turn = 0; f.fixed = null; f.who = null; } this.draw(); this.root.querySelector(`[data-do="${CSS.escape(what)}"]`)?.focus(); },
      another: () => { f.fixed = null; f.turn++; this.draw(); }, use: () => { f.fixed = arg; f.child = spark(arg).for; this.draw(); }, next: () => { f.next = (f.next || 0) + 1; this.draw(); },
      did: () => { f.doing = this.idea()?.id; f.who = null; this.open('bow'); },
      tail: () => { const b = this.s.bows.at(-1); if (b) this.open('view', b.id); },
      who: () => { f.who = f.who.includes(arg) ? f.who.filter((m) => m !== arg) : [...f.who, arg]; this.draw(); },
      'bow-save': () => { if (this.send('bow.added', { text: f.bow || '', who: f.who, ...(f.doing ? { spark: f.doing } : {}), ...(f.photo ? { photo: f.photo } : {}) })) { clear('bow', 'photo', 'doing', 'who', 'fixed'); f.turn = 0; this.tab = 'today'; this.close(); this.root.querySelector('main').scrollTop = 0; this.root.querySelector('.bow:last-of-type')?.classList.add('new'); this.say('Tied on.'); } },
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
      'idea-big': () => { const to = f.to2 || 'p1'; f.ib = (f.ib ?? -1) + 1; f.invite = pickSpark(SPARKS, { child: to === 'little' ? 'both' : 'big', mins: 40, energy: 3 }, this.s.bows, f.ib).title; this.draw(); },
      feel: () => this.send('feeling.shared', { face: arg }, 'Shared.'),
      ask: () => { if (this.send('ask.sent', { to: f.to, text: f.ask || '', reply: f.reply })) { clear('ask'); el.querySelector('textarea').blur(); this.draw(); this.say('Sent.'); } },
      split: () => { const d = Object.fromEntries(JARS.map((j) => [j, f['j-' + j] ? cents(f['j-' + j]) : 0])); if (this.send('money.split', d)) { clear('j-spend', 'j-save', 'j-give'); document.activeElement?.blur(); this.draw(); this.say('In the jars.'); } },
      buy: () => { if (this.send('money.asked', { jar: f.jar, amount: amount('cost'), what: f.what || '' })) { clear('what', 'cost'); document.activeElement?.blur(); this.draw(); this.say('Asked.'); } },
      names: () => { for (const m of Object.keys(MEMBERS)) { const v = (f['n-' + m] ?? this.s.names[m]).trim(); if (v !== this.s.names[m] && !this.send('member.named', { member: m, name: v })) return; clear('n-' + m); } this.close(); },
      settings: () => { clear('code'); this.open('settings'); if (this.store.live) this.devices(); },
      code: async () => { try { const { code } = await api('POST', '/api/pair-code', { member: arg }); f.code = code.slice(0, 4) + ' ' + code.slice(4); this.draw(); } catch (e) { this.say(e.message); } },
      unpair: async () => { try { await api('POST', '/api/devices/remove', { id: arg }); this.devices(); } catch (e) { this.say(e.message); } },
      l: () => { this.little = arg; f.mem = 0; this.draw(); if (arg === 'tail') this.readMem(); },
      mem: () => { f.mem++; this.draw(); this.readMem(); },
      pick: () => { f.picked = arg; this.little = 'sleep'; this.send('pick.made', { spark: arg }); this.draw(); this.speak(`${spark(arg).title}! Go and find ${this.s.names.p1} or ${this.s.names.p2}.`); },
      lfeel: () => { f.picked = null; this.little = 'sleep'; this.send('feeling.shared', { face: arg }); this.draw(); this.speak(`You feel ${arg}. Go and find ${this.s.names.p1} or ${this.s.names.p2} for a hug.`); },
    }[act];
    go?.();
  }
  readMem() { const p = this.root.querySelector('.lmem p'); if (p) this.speak(p.textContent); }
  async devices() { try { this.f.devices = (await api('GET', '/api/devices')).devices; this.draw(); } catch (e) { this.say(e.message); } }
}
