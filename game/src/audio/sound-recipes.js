// Every sound in the rink, synthesised from oscillators and noise.
//
// Recipes have the shape recipe(context, destination, time, options) and work
// in both live and offline contexts. One-shots return a Voice; continuous
// sounds return { set, stop }. All of them disconnect themselves once silent.

const SILENCE = 0.0001;
const LOOP_SECONDS = 3;
const STROKES_PER_SECOND = 4.6;
const STROKE_ACCENTS = [1, 0.74, 0.92, 0.8, 0.97, 0.7, 0.88, 0.83];

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const midiToHz = (note) => 440 * 2 ** ((note - 69) / 12);

// ---------------------------------------------------------------- noise

// Private generator, so sound never consumes the game's random numbers.
let noiseState = 0x5eed1ce;
function noiseRandom() {
  noiseState ^= noiseState << 13;
  noiseState ^= noiseState >>> 17;
  noiseState ^= noiseState << 5;
  return (noiseState >>> 0) / 4294967296;
}

function loopingBuffer(context, nextSample) {
  const rate = context.sampleRate;
  const length = Math.floor(rate * LOOP_SECONDS);
  const overlap = Math.floor(rate * 0.08);
  const raw = new Float32Array(length + overlap);
  let peak = 0;
  for (let i = 0; i < raw.length; i++) {
    raw[i] = nextSample(rate);
    peak = Math.max(peak, Math.abs(raw[i]));
  }
  const buffer = context.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    let sample = raw[i];
    if (i < overlap) {
      // Blend the overrun into the start so the loop has no seam.
      const angle = (i / overlap) * Math.PI * 0.5;
      sample = raw[i] * Math.sin(angle) + raw[length + i] * Math.cos(angle);
    }
    data[i] = (sample / peak) * 0.7;
  }
  return buffer;
}

function whiteNoise() {
  return () => noiseRandom() * 2 - 1;
}

// Low rolling noise with small irregular knocks: a running band on pebbled ice.
function pebbleNoise() {
  let low = 0;
  let knock = 0;
  return (rate) => {
    low = low * 0.985 + (noiseRandom() * 2 - 1) * 0.12;
    if (noiseRandom() < 95 / rate) knock += (noiseRandom() - 0.5) * 1.6;
    knock *= 1 - 900 / rate;
    return low + knock;
  };
}

// Gain curve for a run of alternating push and pull strokes.
function strokeEnvelope(context) {
  const rate = context.sampleRate;
  const stroke = Math.round(rate / STROKES_PER_SECOND);
  const buffer = context.createBuffer(1, stroke * STROKE_ACCENTS.length, rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const phase = (i % stroke) / stroke;
    const accent = STROKE_ACCENTS[Math.floor(i / stroke)];
    data[i] = accent * Math.sin(Math.PI * phase ** 0.7) ** 1.7;
  }
  return buffer;
}

const bufferSets = new Map();

/** Shared buffers, generated once per sample rate. */
export function prepareBuffers(context) {
  let set = bufferSets.get(context.sampleRate);
  if (!set) {
    set = {
      white: loopingBuffer(context, whiteNoise()),
      pebble: loopingBuffer(context, pebbleNoise()),
      strokes: strokeEnvelope(context),
    };
    bufferSets.set(context.sampleRate, set);
  }
  return set;
}

// ---------------------------------------------------------------- voice

/** A group of nodes that is torn down when its last source has ended. */
class Voice {
  constructor(context, destination, level = 1) {
    this.context = context;
    this.nodes = [];
    this.sources = [];
    this.running = 0;
    this.end = 0;
    this.out = this.gain(level);
    this.out.connect(destination);
  }

  add(node) {
    this.nodes.push(node);
    return node;
  }

  gain(value) {
    const node = this.add(this.context.createGain());
    node.gain.value = value;
    return node;
  }

  filter(type, frequency, q = 0.7) {
    const node = this.add(this.context.createBiquadFilter());
    node.type = type;
    node.frequency.value = Math.min(frequency, this.context.sampleRate * 0.45);
    node.Q.value = q;
    return node;
  }

  oscillator(type, frequency, start, end) {
    const node = this.add(this.context.createOscillator());
    node.type = type;
    node.frequency.setValueAtTime(frequency, start);
    return this.run(node, start, end);
  }

  noise(buffer, start, end = Infinity) {
    const node = this.add(this.context.createBufferSource());
    node.buffer = buffer;
    node.loop = true;
    return this.run(node, start, end, noiseRandom() * buffer.duration);
  }

  run(source, start, end, offset) {
    this.sources.push(source);
    this.running++;
    source.onended = () => {
      if (--this.running === 0) this.dispose();
    };
    if (offset === undefined) source.start(start);
    else source.start(start, offset);
    if (end !== Infinity) {
      source.stop(end);
      this.end = Math.max(this.end, end);
    }
    return source;
  }

  /** Fade out and stop early. */
  stop(time, fade = 0.12) {
    if (this.running === 0) return;
    this.out.gain.setTargetAtTime(0, time, fade / 5);
    const end = time + fade * 1.6;
    if (this.end && this.end <= end) return;
    this.end = end;
    for (const source of this.sources) source.stop(end);
  }

  dispose() {
    for (const node of this.nodes) node.disconnect();
    this.nodes.length = 0;
    this.sources.length = 0;
  }
}

// Fast rise, exponential fall, then exactly zero.
function pluck(param, time, peak, attack, decay) {
  param.setValueAtTime(0, time);
  param.linearRampToValueAtTime(peak, time + attack);
  param.exponentialRampToValueAtTime(SILENCE, time + attack + decay);
  param.linearRampToValueAtTime(0, time + attack + decay + 0.01);
}

// Smooth rise, level hold, smooth fall.
function swell(param, time, peak, attack, hold, fall) {
  param.setValueAtTime(0, time);
  param.linearRampToValueAtTime(peak, time + attack);
  param.setValueAtTime(peak, time + attack + hold);
  param.linearRampToValueAtTime(0, time + attack + hold + fall);
}

function partial(voice, target, time, { type = 'sine', frequency, peak, attack = 0.002, decay }) {
  const gain = voice.gain(0);
  pluck(gain.gain, time, peak, attack, decay);
  gain.connect(target);
  const source = voice.oscillator(type, frequency, time, time + attack + decay + 0.02);
  source.connect(gain);
  return source;
}

function noiseBurst(voice, target, time, { type = 'bandpass', frequency, q = 1, peak, attack = 0.001, decay }) {
  const filter = voice.filter(type, frequency, q);
  const gain = voice.gain(0);
  pluck(gain.gain, time, peak, attack, decay);
  const { white } = prepareBuffers(voice.context);
  voice.noise(white, time, time + attack + decay + 0.02).connect(filter);
  filter.connect(gain);
  gain.connect(target);
  return filter;
}

// ---------------------------------------------------------------- output

/** Limiter chain: compressor, then a soft clipper that cannot exceed 0.95. */
export function createMaster(context, destination) {
  const input = context.createGain();
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 6;
  limiter.ratio.value = 14;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.14;
  // Offsets the make-up gain that the Web Audio compressor always adds.
  const trim = context.createGain();
  trim.gain.value = 0.5;
  const clipper = context.createWaveShaper();
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    const size = Math.abs(x);
    curve[i] = size < 0.7 ? x : Math.sign(x) * (0.7 + 0.25 * Math.tanh((size - 0.7) / 0.25));
  }
  clipper.curve = curve;
  const volume = context.createGain();
  input.connect(limiter);
  limiter.connect(trim);
  trim.connect(clipper);
  clipper.connect(volume);
  volume.connect(destination);
  return { input, volume: volume.gain };
}

// ---------------------------------------------------------------- continuous

/** Quiet air handling and distance: the empty arena. */
export function roomTone(context, destination, time) {
  const voice = new Voice(context, destination, 0);
  const { pebble, white } = prepareBuffers(context);
  const low = voice.filter('lowpass', 210, 0.4);
  const lowGain = voice.gain(0.05);
  voice.noise(pebble, time).connect(low);
  low.connect(lowGain);
  lowGain.connect(voice.out);
  const air = voice.filter('bandpass', 950, 0.35);
  const airGain = voice.gain(0.01);
  voice.noise(white, time).connect(air);
  air.connect(airGain);
  airGain.connect(voice.out);
  const drift = voice.gain(0.003);
  voice.oscillator('sine', 0.09, time, Infinity).connect(drift);
  drift.connect(airGain.gain);
  voice.out.gain.setTargetAtTime(1, time, 0.7);
  return { stop: (at) => voice.stop(at, 0.5) };
}

/**
 * Stone running on pebble. set(speed, time) moves pitch, tone and level.
 * If set stops being called for holdSeconds, the sound fades by itself, so a
 * paused game or a hidden tab never leaves it droning.
 */
export function stoneRumble(context, destination, time, { holdSeconds = 0.4 } = {}) {
  const voice = new Voice(context, destination, 0);
  const source = voice.noise(prepareBuffers(context).pebble, time);
  const body = voice.filter('lowpass', 200, 0.8);
  const bodyGain = voice.gain(1);
  const grit = voice.filter('bandpass', 500, 0.9);
  const gritGain = voice.gain(0.5);
  source.connect(body);
  body.connect(bodyGain);
  bodyGain.connect(voice.out);
  source.connect(grit);
  grit.connect(gritGain);
  gritGain.connect(voice.out);
  const glide = (param, value, at) => {
    param.cancelScheduledValues(at);
    param.setTargetAtTime(value, at, 0.06);
  };
  return {
    set(speed, at) {
      const s = clamp(speed / 3.5, 0, 1);
      glide(source.playbackRate, 0.55 + 0.75 * s, at);
      glide(body.frequency, 150 + 420 * s, at);
      glide(grit.frequency, 380 + 1100 * s, at);
      glide(voice.out.gain, speed > 0 ? 0.05 + 0.4 * s ** 0.75 : 0, at);
      voice.out.gain.setTargetAtTime(0, at + holdSeconds, 0.08);
    },
    stop: (at) => {
      voice.out.gain.cancelScheduledValues(at);
      voice.stop(at, 0.2);
    },
  };
}

/** Broom fabric on ice, alternating push and pull. set(active, time) gates it. */
export function broomScrub(context, destination, time, { holdSeconds = 0.4 } = {}) {
  const voice = new Voice(context, destination, 0);
  const { white, strokes } = prepareBuffers(context);
  const brush = voice.filter('bandpass', 2100, 0.8);
  const soften = voice.filter('lowpass', 5200, 0.5);
  const stroke = voice.gain(0);
  voice.noise(white, time).connect(brush);
  brush.connect(soften);
  soften.connect(stroke);
  stroke.connect(voice.out);
  // The stroke curve drives level and brightness together.
  const rhythm = voice.add(context.createBufferSource());
  rhythm.buffer = strokes;
  rhythm.loop = true;
  voice.run(rhythm, time, Infinity, 0);
  rhythm.connect(stroke.gain);
  const sweepTone = voice.gain(1300);
  rhythm.connect(sweepTone);
  sweepTone.connect(brush.frequency);
  return {
    set(active, at) {
      voice.out.gain.cancelScheduledValues(at);
      voice.out.gain.setTargetAtTime(active ? 0.42 : 0, at, 0.035);
      voice.out.gain.setTargetAtTime(0, at + holdSeconds, 0.06);
    },
    stop: (at) => {
      voice.out.gain.cancelScheduledValues(at);
      voice.stop(at, 0.15);
    },
  };
}

// ---------------------------------------------------------------- stones and hands

// Inharmonic ratios, relative strength and ring time of a struck granite block.
const GRANITE_MODES = [
  [1, 0.5, 0.15],
  [1.58, 0.42, 0.11],
  [2.37, 0.3, 0.075],
  [3.46, 0.2, 0.05],
  [5.11, 0.12, 0.032],
];

/** Granite on granite. variant shifts pitch and position so clusters separate. */
export function graniteClack(context, destination, time, { force = 1, variant = 0 } = {}) {
  const strength = clamp(force / 3.5, 0.01, 1);
  const voice = new Voice(context, destination, 0.85 * strength ** 0.6);
  const pan = voice.add(context.createStereoPanner());
  pan.pan.value = [0, -0.3, 0.3, -0.16, 0.16][variant % 5];
  pan.connect(voice.out);
  const tone = voice.filter('lowpass', 1500 + 7500 * strength, 0.5);
  tone.connect(pan);
  const base = 640 * [1, 1.09, 0.93, 1.17, 0.87][variant % 5];
  GRANITE_MODES.forEach(([ratio, peak, decay], i) => {
    // Harder contact is shorter, so it excites the upper modes more.
    const excite = i < 2 ? 1 : 0.35 + 0.65 * strength;
    partial(voice, tone, time, {
      frequency: base * ratio,
      peak: peak * excite,
      attack: 0.0012,
      decay: decay * (0.8 + 0.5 * strength),
    });
  });
  const thud = partial(voice, tone, time, { frequency: 210, peak: 0.45, attack: 0.002, decay: 0.07 });
  thud.frequency.exponentialRampToValueAtTime(120, time + 0.07);
  noiseBurst(voice, tone, time, { frequency: 3400, q: 0.7, peak: 0.55, decay: 0.014 });
  return voice;
}

/** Hand leaving the handle: a light swish over a small low push. */
export function stoneRelease(context, destination, time) {
  const voice = new Voice(context, destination, 0.6);
  const air = noiseBurst(voice, voice.out, time, { frequency: 1700, q: 0.9, peak: 0.42, attack: 0.05, decay: 0.24 });
  air.frequency.setValueAtTime(1700, time);
  air.frequency.exponentialRampToValueAtTime(480, time + 0.28);
  const push = partial(voice, voice.out, time, { frequency: 150, peak: 0.45, attack: 0.012, decay: 0.16 });
  push.frequency.exponentialRampToValueAtTime(85, time + 0.16);
  return voice;
}

export function aimTickSound(context, destination, time) {
  const voice = new Voice(context, destination, 0.16);
  partial(voice, voice.out, time, { type: 'triangle', frequency: 1480, peak: 0.6, attack: 0.001, decay: 0.028 });
  noiseBurst(voice, voice.out, time, { frequency: 4200, q: 1.2, peak: 0.4, decay: 0.008 });
  return voice;
}

/** Handle turned to the other side: two small clicks with a pitch step. */
export function turnFlipSound(context, destination, time) {
  const voice = new Voice(context, destination, 0.3);
  [[0, 520], [0.065, 780]].forEach(([delay, frequency]) => {
    partial(voice, voice.out, time + delay, { type: 'triangle', frequency, peak: 0.6, attack: 0.002, decay: 0.07 });
    noiseBurst(voice, voice.out, time + delay, { frequency: 2600, q: 1, peak: 0.35, decay: 0.012 });
  });
  return voice;
}

// ---------------------------------------------------------------- melodic

// Struck glass-and-wood tone shared by the stings.
function chime(voice, time, note, peak, decay) {
  const frequency = midiToHz(note);
  partial(voice, voice.out, time, { frequency, peak, attack: 0.005, decay });
  partial(voice, voice.out, time, { type: 'triangle', frequency: frequency * 2.003, peak: peak * 0.22, attack: 0.003, decay: decay * 0.5 });
  partial(voice, voice.out, time, { frequency: frequency * 3.93, peak: peak * 0.12, attack: 0.002, decay: decay * 0.18 });
}

/** One note per point, then a landing chord. Rising for us, sinking for them. */
export function scoreSting(context, destination, time, { points = 1, mine = true } = {}) {
  const voice = new Voice(context, destination, mine ? 0.5 : 0.38);
  if (points < 1) {
    // Blank end: one open interval, no direction.
    chime(voice, time, 62, 0.4, 0.6);
    chime(voice, time + 0.02, 67, 0.3, 0.6);
    return voice;
  }
  const steps = mine ? [69, 74, 73, 78, 81, 80, 85, 88] : [65, 62, 60, 57, 58, 55, 53, 50];
  const count = Math.min(Math.round(points), steps.length);
  const gap = mine ? 0.115 : 0.15;
  for (let i = 0; i < count; i++) chime(voice, time + i * gap, steps[i], 0.42, 0.34);
  const landing = time + count * gap + 0.04;
  const chord = mine ? [66, 73, 76] : [50, 57, 60];
  chord.forEach((note, i) => chime(voice, landing + i * 0.018, note, 0.3, mine ? 0.95 : 0.8));
  return voice;
}

/** Bell that closes an end. */
export function endBellSound(context, destination, time) {
  const voice = new Voice(context, destination, 0.4);
  const modes = [[0.5, 0.24, 1.5], [1, 0.45, 1.3], [1.19, 0.2, 0.9], [2.02, 0.2, 0.6], [2.74, 0.13, 0.4], [4.07, 0.08, 0.2]];
  for (const [ratio, peak, decay] of modes) {
    partial(voice, voice.out, time, { frequency: 587 * ratio, peak, attack: 0.003, decay });
  }
  noiseBurst(voice, voice.out, time, { frequency: 3000, peak: 0.2, decay: 0.012 });
  return voice;
}

function playPhrase(voice, time, phrase) {
  for (const [beat, note, peak, decay] of phrase) chime(voice, time + beat, note, peak, decay);
}

export function winSting(context, destination, time) {
  const voice = new Voice(context, destination, 0.5);
  playPhrase(voice, time, [
    [0, 62, 0.36, 0.5], [0, 69, 0.3, 0.4], [0.17, 76, 0.36, 0.35], [0.43, 73, 0.36, 0.35],
    [0.6, 67, 0.3, 0.6], [0.6, 78, 0.38, 0.5], [0.94, 76, 0.32, 0.3], [1.11, 83, 0.4, 0.6],
    [1.45, 62, 0.34, 1.5], [1.47, 69, 0.28, 1.4], [1.49, 78, 0.28, 1.3], [1.53, 81, 0.34, 1.4],
  ]);
  return voice;
}

export function loseSting(context, destination, time) {
  const voice = new Voice(context, destination, 0.42);
  playPhrase(voice, time, [
    [0, 69, 0.36, 0.6], [0.02, 57, 0.28, 0.8], [0.36, 65, 0.34, 0.5], [0.6, 67, 0.32, 0.6],
    [1.02, 55, 0.3, 1.2], [1.04, 62, 0.34, 1.2], [1.08, 65, 0.22, 1.1],
  ]);
  return voice;
}

// ---------------------------------------------------------------- skip calls

// Wordless shouts: [delay, length, start Hz, end Hz, from vowel, to vowel].
const VOWELS = {
  open: [760, 1240, 2550],
  round: [430, 860, 2350],
  bright: [420, 1850, 2650],
};
const CALLS = {
  sweep: [[0, 0.17, 205, 245, 'round', 'open'], [0.24, 0.34, 262, 208, 'open', 'round']],
  hurry: [[0, 0.12, 235, 262, 'round', 'open'], [0.16, 0.12, 255, 285, 'round', 'open'], [0.32, 0.3, 300, 238, 'open', 'open']],
  up: [[0, 0.46, 196, 268, 'round', 'bright']],
};

export const CALL_KINDS = Object.keys(CALLS);

export function skipCall(context, destination, time, { kind = 'sweep' } = {}) {
  const voice = new Voice(context, destination, kind === 'up' ? 0.5 : 0.62);
  const { white } = prepareBuffers(context);
  for (const [delay, length, from, to, vowelFrom, vowelTo] of CALLS[kind]) {
    const start = time + delay;
    const end = start + length;
    const throat = voice.gain(0);
    swell(throat.gain, start, 1, 0.025, length * 0.45, length * 0.55 - 0.03);
    const cords = voice.oscillator('sawtooth', from, start, end);
    cords.frequency.exponentialRampToValueAtTime(to, end);
    cords.connect(throat);
    const breath = voice.gain(0.12);
    voice.noise(white, start, end).connect(breath);
    breath.connect(throat);
    [0.95, 0.6, 0.25].forEach((level, i) => {
      const formant = voice.filter('bandpass', VOWELS[vowelFrom][i], 5 + i * 2);
      formant.frequency.setValueAtTime(VOWELS[vowelFrom][i], start);
      formant.frequency.linearRampToValueAtTime(VOWELS[vowelTo][i], start + length * 0.6);
      const gain = voice.gain(level);
      throat.connect(formant);
      formant.connect(gain);
      gain.connect(voice.out);
    });
  }
  return voice;
}
