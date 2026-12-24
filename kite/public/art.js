// Every picture in the app, drawn as small SVG functions.
export const TINT = { p1: 'var(--p1)', p2: 'var(--p2)', big: 'var(--big)', little: 'var(--little)' };
const r1 = (n) => Math.round(n * 10) / 10;

/** The sky: one kite, a tail with one bow per remembered moment, and the family holding the string. */
export function sky(bows, { w = 400, h = 330, show = 14, floor = 0.76, label = 'Your kite' } = {}) {
  const k = Math.min(1.25, h / 330), hx = w * 0.72, hy = h * 0.27, list = bows.slice(-show);
  const at = (t) => [hx - 21 * k - t * w * 0.62, hy + 58 * k + Math.sin(t * 8.2) * 17 * k + t * h * 0.13];
  const path = Array.from({ length: 41 }, (_, i) => { const [x, y] = at(i / 40); return `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`; }).join('');
  const ground = h * floor, px = w * 0.34;
  const bow = (b, i) => {
    const t = (i + 1) / (Math.max(list.length, 6) + 0.6), [x, y] = at(t), [x2, y2] = at(t + 0.01), a = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI + 90;
    return `<g class="bow" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)}) scale(${r1(k)})" data-do="bow:${b.id}" role="button" tabindex="0" aria-label="Open this moment"><circle r="16" fill="transparent"/><path d="M0 0C-5-9-14-9-14-2S-5 7 0 0C5-9 14-9 14-2S5 7 0 0Z" fill="${TINT[b.by]}"/><path d="M0 0C-4-4-9-5-14-2" fill="none" stroke="var(--shade)" stroke-width="1.5"/><circle r="3" fill="var(--knot)"/></g>`;
  };
  const cloud = (x, y, s, o) => `<path transform="translate(${r1(x)} ${r1(y)}) scale(${s})" opacity="${o}" fill="var(--cloud)" d="M0 24c-12 0-16-16-4-19C-2-8 18-12 24-1c8-7 22-1 20 9 11 1 11 16 0 16Z"/>`;
  const who = (x, s, c, skin, hair) => `<g transform="translate(${r1(x)} ${r1(ground + 8)}) scale(${r1(s * k * 10) / 10})"><path d="M-9 0c0-24 3-31 9-31s9 7 9 31Z" fill="${c}"/><path d="M2-31c5 1 7 9 7 31H4Z" fill="var(--shade)"/><circle cy="-39" r="8.5" fill="${skin}"/><path d="M-9-38c-1-13 19-14 18 0-3-5-6-7-9-7s-6 2-9 7Z" fill="${hair}"/></g>`;
  return `<svg class="sky" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice" role="group" aria-label="${label}">
  <defs><linearGradient id="air" x2="0" y2="1"><stop stop-color="var(--sky1)"/><stop offset="1" stop-color="var(--sky2)"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#air)"/><circle cx="${w * 0.13}" cy="${h * 0.2}" r="${24 * k}" fill="var(--sun)"/>
  ${cloud(w * 0.3, h * 0.14, 1.1 * k, 0.9)}${cloud(w * 0.86, h * 0.52, 0.8 * k, 0.75)}${cloud(w * 0.04, h * 0.6, 0.6 * k, 0.6)}
  <path d="M0 ${ground}Q${w * 0.25} ${ground - h * 0.13} ${w * 0.55} ${ground}T${w} ${ground - h * 0.06}V${h}H0Z" fill="var(--hill2)"/>
  <path d="M0 ${ground + h * 0.07}Q${w * 0.34} ${ground - h * 0.06} ${w * 0.7} ${ground + h * 0.06}T${w} ${ground + h * 0.05}V${h}H0Z" fill="var(--hill1)"/>
  <path d="M${r1(hx)} ${r1(hy + 8)}Q${r1(w * 0.66)} ${r1(h * 0.68)} ${r1(px + 26 * k)} ${r1(ground - 20 * k)}" fill="none" stroke="var(--line)" stroke-width="1.4"/>
  ${who(px - 34 * k, 1.05, 'var(--p2)', '#d9a47c', '#2c2320')}${who(px + 34 * k, 0.98, 'var(--p1)', '#e0b08a', '#3b2a22')}${who(px + 11 * k, 0.76, 'var(--big)', '#dda983', '#33251f')}${who(px - 9 * k, 0.52, 'var(--little)', '#e3b48f', '#2f2420')}
  <path d="${path}" fill="none" stroke="var(--line)" stroke-width="2" stroke-linecap="round"/>${list.map(bow).join('')}
  <g class="kite" transform="translate(${r1(hx)} ${r1(hy)}) rotate(20) scale(${r1(k)})"><path d="M0-58 42-8 0 62-42-8Z" fill="var(--kite)"/><path d="M0-58 42-8H0Z" fill="var(--kite2)"/><path d="M0 62-42-8H0Z" fill="var(--kite3)"/><path d="M0-58V62M-42-8H42" stroke="var(--line)" stroke-width="1.6"/></g></svg>`;
}

const scene = (bg, inner) => `<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="150" fill="${bg}"/>${inner}</svg>`;
export const PIC = {
  fort: scene('#ffd36b', '<path d="M0 118h200v32H0Z" fill="#d98a3d"/><path d="M100 28 176 122H24Z" fill="#e8432a"/><path d="M100 28 176 122H138Z" fill="#b92f1b"/><path d="M100 62 126 122H74Z" fill="#3a1f2b"/><path d="M100 62 82 122H66Z" fill="#ff8b6e"/><circle cx="100" cy="108" r="9" fill="#ffd9a8"/><path d="M100 28V12l20 7-20 7" fill="#0f8f86"/>'),
  dance: scene('#ff9fb2', '<path d="M0 124h200v26H0Z" fill="#d6496c"/><circle cx="72" cy="42" r="15" fill="#ffd9a8"/><path d="M72 58c-14 6-16 30-12 42l-16 26m22-26 20 24M62 70 34 52m48 16 30-20" stroke="#17324d" stroke-width="11" stroke-linecap="round" fill="none"/><circle cx="138" cy="66" r="11" fill="#e8b48c"/><path d="M138 78c-9 5-10 20-8 28l-12 20m14-20 16 18m-18-38-18 8m22-10 20-16" stroke="#0f8f86" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M164 34V12l16-4v22" stroke="#17324d" stroke-width="4" fill="none"/><circle cx="159" cy="35" r="6" fill="#17324d"/><circle cx="175" cy="31" r="6" fill="#17324d"/>'),
  paint: scene('#fff1cf', '<rect x="34" y="16" width="104" height="112" rx="4" fill="#fff"/><path d="M34 128h104v8H34Z" fill="#d9c49a"/><path d="M50 98c8-46 36-58 48-36s22 6 26 26" stroke="#2f8fd8" stroke-width="13" stroke-linecap="round" fill="none"/><circle cx="66" cy="42" r="10" fill="#ffc52e"/><path d="m178 28-46 60" stroke="#a5642c" stroke-width="8" stroke-linecap="round"/><path d="m136 78 9 8-16 16c-5 1-9-2-8-7Z" fill="#e8432a"/><path d="M150 108h34l-4 32h-26Z" fill="#0f8f86"/>'),
  ball: scene('#a9e0c0', '<path d="M0 112h200v38H0Z" fill="#4fa564"/><ellipse cx="104" cy="126" rx="44" ry="7" fill="#35804a"/><circle cx="102" cy="78" r="46" fill="#fff"/><path d="M102 32c-24 20-24 72 0 92 24-20 24-72 0-92Z" fill="#e8432a"/><path d="M102 32a46 46 0 0 1 46 46H122c0-20-8-36-20-46Z" fill="#ffc52e"/><path d="M102 124a46 46 0 0 1-46-46h26c0 20 8 36 20 46Z" fill="#2f8fd8"/>'),
  book: scene('#bfe3f7', '<path d="M100 44C78 28 44 28 22 38v78c22-10 56-10 78 6 22-16 56-16 78-6V38c-22-10-56-10-78 6Z" fill="#17324d"/><path d="M100 48C80 34 50 33 30 41v66c22-7 50-6 70 7Z" fill="#fff"/><path d="M100 48c20-14 50-15 70-7v66c-22-7-50-6-70 7Z" fill="#f1ead8"/><path d="M44 88c4-26 34-28 40 2Z" fill="#0f8f86"/><circle cx="58" cy="60" r="8" fill="#ffc52e"/><path d="m134 60 8 14 16 2-12 11 3 16-15-8-14 8 3-16-12-11 16-2Z" fill="#e8432a"/>'),
  boats: scene('#c8eefb', '<path d="M0 92q25-12 50 0t50 0 50 0 50 0v58H0Z" fill="#2f8fd8"/><path d="M58 78h84l-16 28H74Z" fill="#e8432a"/><path d="M98 18v56" stroke="#7a4a22" stroke-width="5"/><path d="M102 20c26 14 32 34 30 48h-30Z" fill="#fff"/><path d="M94 30c-18 10-24 26-24 38h24Z" fill="#ffc52e"/><path d="M0 112q25-12 50 0t50 0 50 0 50 0v38H0Z" fill="#1f73b7"/>'),
};
const mouth = { happy: 'M32 60q18 20 36 0', calm: 'M36 64h28', sad: 'M33 72q17-18 34 0', cross: 'M34 70q16-10 32 0', scared: 'M42 68a8 8 0 1 0 16 0 8 8 0 1 0-16 0' };
const brow = { cross: '<path d="m26 32 18 8M74 32 56 40" stroke="#17324d" stroke-width="5" stroke-linecap="round"/>', sad: '<path d="m28 38 14-6M72 38 58 32" stroke="#17324d" stroke-width="4" stroke-linecap="round"/>' };
const hue = { happy: '#ffc52e', calm: '#9fdcb4', sad: '#8cc4f0', cross: '#ff7a5c', scared: '#cdb4ea' };
export const face = (f) => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="${hue[f]}"/><circle cx="35" cy="46" r="5.5" fill="#17324d"/><circle cx="65" cy="46" r="5.5" fill="#17324d"/>${brow[f] || ''}<path d="${mouth[f]}" fill="${f === 'scared' ? '#17324d' : 'none'}" stroke="#17324d" stroke-width="5" stroke-linecap="round"/></svg>`;

const I = {
  sky: 'M12 3l6 7-6 11-6-11ZM12 3v18M6 10h12', us: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM17 12a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8ZM2.5 20c0-4 2-6 5.500-6s5.500 2 5.500 6M15 15c3.500-.6 6 1 6 5',
  jar: 'M7 4h10M8 4v3c-2 1-3 2.500-3 5v5c0 2 1 3 3 3h8c2 0 3-1 3-3v-5c0-2.500-1-4-3-5V4M5 13h14', sun: 'M4 6h16v14H4ZM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  ask: 'M4 5h16v11H11l-5 4v-4H4Z', book: 'M6 3h12v18H6ZM6 3v18M10 8h5M10 12h5', gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18', camera: 'M3 8h4l2-3h6l2 3h4v11H3ZM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6', lock: 'M6 11h12v9H6ZM8 11V8a4 4 0 0 1 8 0v3',
};
export const icon = (n) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[n]}"/></svg>`;
