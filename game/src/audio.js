// All sound is synthesised with WebAudio: the hush of a sliding stone, the
// granite clack of a hit, brush swishes while sweeping, and a small chime for
// points. No audio files, so the game stays fully offline.
let ctx = null;
let slideGain = null;
let slideFilter = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  // Looping filtered noise for the stone's run, gain driven by its speed.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.04 * white) / 1.04; data[i] = last * 3.2; }
  const source = ctx.createBufferSource();
  source.buffer = buffer; source.loop = true;
  slideFilter = ctx.createBiquadFilter();
  slideFilter.type = 'bandpass'; slideFilter.frequency.value = 620; slideFilter.Q.value = 0.7;
  slideGain = ctx.createGain(); slideGain.gain.value = 0;
  source.connect(slideFilter).connect(slideGain).connect(ctx.destination);
  source.start();
  return ctx;
}

export function setSlideSound(speed, sweeping) {
  if (!ctx || !slideGain) return;
  const t = ctx.currentTime;
  const level = Math.min(0.16, speed / 2600) * (sweeping ? 1.5 : 1);
  slideGain.gain.setTargetAtTime(level, t, 0.08);
  slideFilter.frequency.setTargetAtTime(420 + speed * 1.1 + (sweeping ? 260 : 0), t, 0.1);
}

function blip(freq, dur, type, gain, slideTo) {
  if (!ensureAudio()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export function playRelease() { blip(190, 0.22, 'sine', 0.10, 96); }
export function playHit(strength) {
  blip(1150 + strength * 700, 0.09, 'triangle', 0.05 + strength * 0.16, 640);
  blip(240, 0.14, 'sine', 0.04 + strength * 0.10, 130);
}
export function playSweepTick() { blip(1500 + Math.random() * 500, 0.05, 'sawtooth', 0.012, 900); }
export function playScore(points) {
  const notes = [523, 659, 784, 1047];
  for (let i = 0; i < Math.min(4, 1 + points); i++) setTimeout(() => blip(notes[i], 0.34, 'sine', 0.09), i * 110);
}
export function playBlank() { blip(330, 0.3, 'sine', 0.06, 262); }
