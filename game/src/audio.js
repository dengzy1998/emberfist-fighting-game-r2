// EMBERFIST — audio: synthesized sound effects and a stage music loop.
// One job: everything heard. No audio files: every sound is a WebAudio oscillator.
// Silent (and safe) until the first user gesture; shot mode never starts it.
let ctx = null;
let musicTimer = null;
let muted = false;
let currentMood = 0;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  } catch { ctx = null; }
  return ctx;
}

function tone(freq, dur, type, vol, slideTo, when = 0) {
  const c = ensureCtx();
  if (!c || muted) return;
  const t0 = c.currentTime + when;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, lowpass) {
  const c = ensureCtx();
  if (!c || muted) return;
  const t0 = c.currentTime;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  jab() { noise(0.08, 0.25, 3000); tone(180, 0.07, 'square', 0.12, 90); },
  heavy() { noise(0.14, 0.4, 1800); tone(120, 0.14, 'square', 0.2, 50); },
  special() { tone(220, 0.25, 'sawtooth', 0.2, 880); noise(0.2, 0.2, 4000); },
  block() { tone(320, 0.08, 'triangle', 0.18, 240); noise(0.05, 0.12, 5000); },
  jump() { tone(300, 0.12, 'sine', 0.1, 520); },
  ko() {
    tone(90, 0.5, 'sawtooth', 0.3, 40);
    noise(0.4, 0.4, 900);
    tone(440, 0.3, 'square', 0.1, 440, 0.05);
  },
  select() { tone(660, 0.08, 'triangle', 0.16, 660); tone(880, 0.1, 'triangle', 0.16, 880, 0.07); },
  round() { tone(523, 0.12, 'square', 0.14, 523); tone(784, 0.2, 'square', 0.14, 784, 0.1); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, f, i * 0.11));
  },
  coin() { tone(988, 0.09, 'sine', 0.14, 1319); },
};

/** Start the per-stage music loop (bass + hats). `mood` picks the root note. */
export function startMusic(mood) {
  const c = ensureCtx();
  if (!c || muted) return;
  stopMusic();
  currentMood = mood;
  const roots = [55, 49, 41, 58, 46]; // A1 G1 F1 A#1 F#1
  const root = roots[mood % roots.length];
  let step = 0;
  const pattern = [0, 0, 7, 0, 10, 0, 7, 12];
  musicTimer = setInterval(() => {
    if (muted || !ctx) return;
    const beat = step % 8;
    const note = root * Math.pow(2, pattern[beat] / 12);
    tone(note, 0.22, 'triangle', 0.10, note);
    if (beat % 2 === 0) noise(0.03, 0.05, 8000);
    step += 1;
  }, 210);
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}

export function toggleMute() {
  muted = !muted;
  if (muted) stopMusic();
  else startMusic(currentMood);
  return muted;
}

export function isMuted() { return muted; }

/** Unlock audio on the first gesture (browsers require it). */
export function unlockAudio() { ensureCtx(); }
