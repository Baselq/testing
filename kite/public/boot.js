import { Door } from './app.js';
import { LiveStore, api } from './store.js';
const root = document.getElementById('app');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
navigator.storage?.persist?.();
const start = (me) => { document.documentElement.classList.add('ready'); const store = new LiveStore(me), door = new Door(root, store, me.member);
  // Ask for names or a look only once we know the family has not chosen them already.
  const off = store.subscribe(() => { if (store.synced) { off(); setTimeout(() => door.firstRun()); } }); };
// iOS can leave the page pushed up after the keyboard goes, with an empty band under the tabs. Put it back.
const settle = () => setTimeout(() => { if (!document.activeElement?.matches('input,textarea')) scrollTo(0, 0); }, 120);
addEventListener('focusout', settle); window.visualViewport?.addEventListener('resize', settle);
const known = () => { try { return JSON.parse(localStorage.getItem('kite.me')); } catch { return null; } };

function pairing(msg = '') {
  const first = location.hash === '#setup';
  root.innerHTML = `<form class="pairing"><svg viewBox="0 0 100 124" aria-hidden="true"><path d="M50 4 92 48 50 120 8 48Z" fill="var(--kite)"/><path d="M50 4 92 48H50Z" fill="var(--kite2)"/><path d="M50 120 8 48h42Z" fill="var(--kite3)"/></svg><h1>${first ? 'Set up your home' : 'Join your family'}</h1><p>${first ? 'Type the setup code you chose when you installed Kite.' : 'Type the code from a parent’s phone: Today, then the gear.'}</p><input id="pair-code" aria-label="Code" autocomplete="off" autocapitalize="${first ? 'none' : 'characters'}" ${first ? 'style="text-transform:none;font-size:20px"' : 'maxlength="9"'}><p role="alert"></p><button class="main">Continue</button></form>`;
  root.querySelector('[role=alert]').textContent = msg;
  root.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('POST', first ? '/api/claim' : '/api/pair', { code: root.querySelector('input').value, device: /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad|Mac/.test(navigator.userAgent) ? 'iPad or Mac' : 'Device' });
      document.activeElement?.blur(); history.replaceState(null, '', '/'); await enter(); settle();
    } catch (err) { root.querySelector('[role=alert]').textContent = err.message; }
  };
}
async function enter() {
  try { const me = await api('GET', '/api/me'); localStorage.setItem('kite.me', JSON.stringify(me)); start(me); }
  catch (e) { const me = known(); if (e.status === 401) { localStorage.removeItem('kite.me'); pairing(); } else if (me) start(me); else pairing('Could not reach home. Check the connection.'); }
}
enter();
