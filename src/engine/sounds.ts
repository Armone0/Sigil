// ─────────────────────────────────────────────────────────────
//  Small synthesized sounds (no audio files): wax cracking,
//  quill scratching on paper, the soft thud of a seal pressed.
//  Everything is quiet by design and only plays after a tap.
// ─────────────────────────────────────────────────────────────

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function noiseBuffer(a: AudioContext): AudioBuffer {
  if (noise && noise.sampleRate === a.sampleRate) return noise;
  const len = a.sampleRate * 2;
  noise = a.createBuffer(1, len, a.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}

/** Call from a tap so later sounds are allowed to play. */
export function unlockAudio() {
  audio();
}

function burst(a: AudioContext, at: number, dur: number, freq: number, q: number, gain: number) {
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a);
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(bp).connect(g).connect(a.destination);
  src.start(at, Math.random() * 1.5, dur + 0.05);
}

function thump(a: AudioContext, at: number, gain = 0.35) {
  const o = a.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(150, at);
  o.frequency.exponentialRampToValueAtTime(48, at + 0.18);
  const g = a.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
  o.connect(g).connect(a.destination);
  o.start(at);
  o.stop(at + 0.3);
}

/** Wax giving way: a dull press, then a few dry cracks. */
export function playSealCrack() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.02;
  thump(a, t, 0.25);
  [0.55, 0.62, 0.7, 0.84, 0.9].forEach((dt, i) => burst(a, t + dt, 0.05 + Math.random() * 0.05, 1800 + i * 500, 1.2, 0.28 - i * 0.03));
  burst(a, t + 0.95, 0.35, 900, 0.8, 0.08);
}

/** A seal pressed onto the page. */
export function playStamp(delaySeconds = 0) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delaySeconds;
  thump(a, t, 0.4);
  burst(a, t, 0.08, 600, 0.9, 0.08);
}

/**
 * Nib scratching on paper for `duration` seconds, starting after `delay`:
 * short strokes at about four per second. Returns a stop function.
 */
export function playQuillScratch(delay: number, duration: number): () => void {
  const a = audio();
  if (!a || duration <= 0) return () => undefined;
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a);
  src.loop = true;
  const hp = a.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.value = 3800;
  hp.Q.value = 0.9;
  const g = a.createGain();
  g.gain.value = 0;
  src.connect(hp).connect(g).connect(a.destination);
  const t0 = a.currentTime + delay;
  // Envelope: one short scrape per stroke, with small natural variations.
  for (let t = 0; t < duration; t += 0.25 + (Math.random() - 0.5) * 0.06) {
    const at = t0 + t;
    const peak = 0.035 + Math.random() * 0.03;
    g.gain.setValueAtTime(0.004, at);
    g.gain.linearRampToValueAtTime(peak, at + 0.04);
    g.gain.linearRampToValueAtTime(peak * 0.55, at + 0.14);
    g.gain.linearRampToValueAtTime(0.004, at + 0.22);
  }
  src.start(t0);
  src.stop(t0 + duration + 0.3);
  return () => {
    try {
      g.gain.cancelScheduledValues(a.currentTime);
      g.gain.setTargetAtTime(0, a.currentTime, 0.05);
      src.stop(a.currentTime + 0.2);
    } catch {
      /* already stopped */
    }
  };
}
