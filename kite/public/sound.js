// Small sounds made on the spot, so there are no audio files. Silent until the first tap, as browsers require.
let ac;
const tone = (at, from, to, len, type = 'sine', vol = 0.12) => {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.05);
};
const S = {
  tie: () => [523, 659, 784, 1047].forEach((f, i) => tone(i * 0.09, f, f, 0.5)),
  tug: () => { tone(0, 660, 880, 0.18); tone(0.16, 880, 660, 0.3); },
  cars: () => { tone(0, 80, 190, 0.9, 'sawtooth', 0.05); tone(0.1, 392, 392, 0.16, 'square', 0.05); tone(0.32, 392, 392, 0.26, 'square', 0.05); },
  dinos: () => { tone(0, 95, 48, 0.28, 'triangle', 0.3); tone(0.4, 95, 48, 0.28, 'triangle', 0.3); tone(0.8, 190, 85, 0.6, 'sawtooth', 0.06); },
  heroes: () => { tone(0, 220, 990, 0.5, 'triangle'); [523, 659, 784].forEach((f, i) => tone(0.45 + i * 0.08, f, f, 0.35)); },
  bunny: () => [0, 0.2, 0.4].forEach((t) => tone(t, 420, 720, 0.12)),
};
S.ribbon = S.night = S.tie; S.sky = S.tug;
export function play(name) {
  try { ac ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); if (ac.state === 'suspended') { if (!navigator.userActivation?.isActive && navigator.userActivation) return; ac.resume(); } S[name]?.(); } catch { /* the picture is enough */ }
}
