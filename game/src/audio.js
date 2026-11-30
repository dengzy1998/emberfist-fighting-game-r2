// EMBERFIST — audio: synthesized sound, no audio files.
// One job: WebAudio bleeps for hits, blocks and KOs, plus a bass-line
// loop that keeps the fight moving. Everything no-ops until a player
// gesture wakes the context, so headless screenshots stay silent.
let actx = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

// A minor-key bass walk, one note per tick. The melody is an original
// four-bar loop, not a tune borrowed from anywhere.
const BASS_LINE = [55, 55, 65.41, 49, 55, 82.41, 73.42, 65.41];

export function ensureAudio() {
  if (actx) return actx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
  } catch {
    actx = null;
  }
  return actx;
}

export function setMuted(m) { muted = !!m; }
export function isMuted() { return muted; }

function tone(freq, dur, type, vol, slideTo, delay) {
  const ac = actx;
  if (!ac) return;
  const when = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), when + dur);
  gain.gain.setValueAtTime(vol, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

function noiseBurst(dur, vol, cutoff, delay) {
  const ac = actx;
  if (!ac) return;
  const when = ac.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start(when);
}

/** Play one named effect. Unknown names are ignored, never thrown. */
export function sfx(name) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  if (name === 'hit') {
    noiseBurst(0.09, 0.5, 1800, 0);
    tone(180, 0.08, 'square', 0.22, 60, 0);
  } else if (name === 'heavy') {
    noiseBurst(0.14, 0.55, 900, 0);
    tone(120, 0.14, 'sawtooth', 0.28, 45, 0);
  } else if (name === 'block') {
    tone(320, 0.06, 'square', 0.18, 240, 0);
    noiseBurst(0.05, 0.22, 3200, 0);
  } else if (name === 'special') {
    tone(520, 0.16, 'sawtooth', 0.22, 1040, 0);
    noiseBurst(0.18, 0.28, 4200, 0);
  } else if (name === 'ko') {
    tone(90, 0.5, 'sawtooth', 0.38, 30, 0);
    noiseBurst(0.4, 0.5, 600, 0);
    tone(55, 0.5, 'sine', 0.3, 28, 0.05);
  } else if (name === 'jump') {
    tone(300, 0.1, 'sine', 0.14, 520, 0);
  } else if (name === 'select') {
    tone(660, 0.07, 'square', 0.18, 0, 0);
    tone(880, 0.09, 'square', 0.18, 0, 0.07);
  } else if (name === 'coin') {
    tone(988, 0.08, 'sine', 0.22, 0, 0);
    tone(1319, 0.14, 'sine', 0.22, 0, 0.08);
  } else if (name === 'win') {
    tone(523, 0.14, 'square', 0.18, 0, 0);
    tone(659, 0.14, 'square', 0.18, 0, 0.14);
    tone(784, 0.14, 'square', 0.18, 0, 0.28);
    tone(1047, 0.3, 'square', 0.2, 0, 0.42);
  } else if (name === 'phoenix') {
    tone(392, 0.2, 'sine', 0.22, 784, 0);
    noiseBurst(0.3, 0.25, 2400, 0);
  } else if (name === 'fight') {
    tone(440, 0.1, 'square', 0.2, 0, 0);
    tone(440, 0.22, 'square', 0.22, 0, 0.12);
  } else if (name === 'deny') {
    tone(160, 0.12, 'square', 0.2, 110, 0);
  }
}

/** Start the bass loop. Safe to call twice; safe with no audio. */
export function startMusic() {
  const ac = ensureAudio();
  if (!ac || musicTimer) return;
  musicTimer = setInterval(() => {
    if (muted || ac.state !== 'running') return;
    const f = BASS_LINE[musicStep % BASS_LINE.length];
    tone(f, 0.22, 'triangle', 0.15, 0, 0);
    if (musicStep % 2 === 0) tone(f * 4, 0.1, 'square', 0.035, 0, 0);
    if (musicStep % 8 === 6) noiseBurst(0.05, 0.08, 6000, 0);
    musicStep += 1;
  }, 240);
}

export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
