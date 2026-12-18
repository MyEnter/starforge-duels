// Synthesised sound: every effect and the ambient pad are built from
// oscillators and filtered noise, so the game ships no audio files.
let ctx = null;
let muted = false;
let musicTimer = null;
let chordStep = 0;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain || 0.12, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, gain, filterFreq) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = filterFreq || 900;
  const amp = ctx.createGain(); amp.gain.value = gain || 0.1;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  click() { tone(660, 0.07, 'triangle', 0.08); },
  draw() { noise(0.12, 0.05, 2400); },
  play() { noise(0.16, 0.09, 1400); tone(440, 0.12, 'triangle', 0.07, 660); },
  hit() { noise(0.2, 0.16, 500); tone(140, 0.22, 'sawtooth', 0.1, 60); },
  block() { tone(220, 0.16, 'square', 0.05, 180); noise(0.1, 0.06, 800); },
  heal() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.08), i * 90)); },
  poison() { tone(320, 0.3, 'sine', 0.09, 140); },
  resonance() { [880, 1174, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.09), i * 70)); },
  hurt() { tone(200, 0.25, 'sawtooth', 0.1, 90); noise(0.18, 0.1, 400); },
  turn() { tone(392, 0.14, 'triangle', 0.08); setTimeout(() => tone(523, 0.16, 'triangle', 0.08), 110); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.1), i * 130)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.55, 'triangle', 0.1), i * 180)); },
};

// A slow forge-lit pad: two detuned triangles walking a minor progression.
const CHORDS = [[220, 262, 330], [175, 220, 262], [196, 247, 294], [165, 208, 247]];
export function startMusic() {
  if (musicTimer || !ensure()) return;
  const playChord = () => {
    if (muted) return;
    const chord = CHORDS[chordStep++ % CHORDS.length];
    chord.forEach((f) => tone(f, 3.4, 'triangle', 0.022));
    tone(chord[0] / 2, 3.4, 'sine', 0.03);
  };
  playChord();
  musicTimer = setInterval(playChord, 3400);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }
