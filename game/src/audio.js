// audio.js — tiny synthesized cues; created only after a user gesture.

let ctx = null;

export function wakeAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
}

function tone(freq, dur, type = "sine", gain = 0.05, when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

export const cueScan = () => { tone(880, 0.18); tone(1318, 0.24, "sine", 0.05, 0.12); };
export const cueFound = () => { tone(659, 0.2); tone(988, 0.2, "sine", 0.05, 0.14); tone(1318, 0.34, "sine", 0.06, 0.28); };
export const cueAlarm = () => tone(196, 0.3, "triangle", 0.07);
export const cueDock = () => { tone(523, 0.2); tone(784, 0.3, "sine", 0.05, 0.16); };
export const cueWin = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.36, "sine", 0.06, i * 0.16));
