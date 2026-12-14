// Recoil Line audio: WebAudio synth only, no files, no network.
let ctx = null;
let muted = false;
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; return muted; }
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const osc = ac.createOscillator(); const g = ac.createGain();
  osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(); osc.stop(ac.currentTime + dur);
}
export const sfx = {
  move: () => tone(320, 0.08, 'triangle', 0.04, 420),
  shot: () => { tone(720, 0.14, 'square', 0.05, 180); tone(140, 0.18, 'sawtooth', 0.06, 70); },
  crash: () => { tone(90, 0.3, 'sawtooth', 0.12, 45); tone(1200, 0.06, 'square', 0.04, 300); },
  heal: () => { tone(523, 0.16, 'sine', 0.07); setTimeout(() => tone(784, 0.2, 'sine', 0.07), 90); },
  ability: () => tone(440, 0.2, 'triangle', 0.08, 880),
  turn: () => tone(587, 0.09, 'sine', 0.05),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.09), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.09), i * 160)),
  draft: () => { tone(659, 0.15, 'sine', 0.08); setTimeout(() => tone(988, 0.22, 'sine', 0.08), 110); },
};
