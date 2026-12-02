// Beat analysis for the soundtrack, so templates can cut scenes and reveal text
// on the music instead of at fixed percentages.
//
// Pure functions over mono PCM samples (no I/O), so they can be unit-tested
// with synthetic audio. The pipeline is the classic one:
//   spectral-flux onset envelope → tempo by autocorrelation (with a prior
//   around 110 BPM) → beat positions by dynamic programming (Ellis, 2007)
//   → bar starts by picking the strongest 4-beat phase.

export type TrackAnalysis = {
  bpm: number;
  /** Beat times in seconds from the start of the track. */
  beats: number[];
  /** Bar starts (every 4th beat) in seconds from the start of the track. */
  downbeats: number[];
  /** Smoothed loudness per analysis frame (0–1, relative to the loudest part). */
  loudness: number[];
  /** Analysis frames per second for `loudness`. */
  frameRate: number;
  durationSeconds: number;
};

/** What a template receives: the slice of the track that plays under the video. */
export type Rhythm = {
  bpm: number;
  /** Where in the track the video's music starts. */
  offsetSeconds: number;
  /** Beat times in seconds from the start of the video. */
  beats: number[];
  /** Bar starts in seconds from the start of the video. */
  downbeats: number[];
  analyzed: true;
};

const WINDOW = 1024;
const HOP = 256;

// In-place iterative radix-2 FFT; re/im have length WINDOW.
const fft = (re: Float64Array, im: Float64Array) => {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    const wr = Math.cos(angle);
    const wi = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const ai = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k + len / 2] = re[i + k] - ar;
        im[i + k + len / 2] = im[i + k] - ai;
        re[i + k] += ar;
        im[i + k] += ai;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
};

/** Onset strength (spectral flux) and RMS loudness per hop. */
export const onsetEnvelope = (samples: Float32Array) => {
  const frames = Math.max(0, Math.floor((samples.length - WINDOW) / HOP) + 1);
  const onset = new Float64Array(frames);
  const rms = new Float64Array(frames);
  const hann = new Float64Array(WINDOW).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WINDOW - 1)));
  const bins = WINDOW / 2;
  let prev = new Float64Array(bins);
  const re = new Float64Array(WINDOW);
  const im = new Float64Array(WINDOW);
  for (let f = 0; f < frames; f++) {
    let energy = 0;
    for (let i = 0; i < WINDOW; i++) {
      const s = samples[f * HOP + i];
      energy += s * s;
      re[i] = s * hann[i];
      im[i] = 0;
    }
    rms[f] = Math.sqrt(energy / WINDOW);
    fft(re, im);
    const cur = new Float64Array(bins);
    let flux = 0;
    for (let b = 1; b < bins; b++) {
      cur[b] = Math.log1p(100 * Math.hypot(re[b], im[b]));
      const d = cur[b] - prev[b];
      if (d > 0) flux += d;
    }
    onset[f] = flux;
    prev = cur;
  }
  // Remove the slowly varying part so loud sections don't swamp the peaks.
  const local = movingAverage(onset, 16);
  for (let f = 0; f < frames; f++) onset[f] = Math.max(0, onset[f] - local[f]);
  const peak = Math.max(1e-9, ...percentileSlice(onset, 0.99));
  for (let f = 0; f < frames; f++) onset[f] = Math.min(1, onset[f] / peak);
  return {onset, rms};
};

const percentileSlice = (values: Float64Array, q: number) => {
  if (!values.length) return [0];
  const sorted = Array.from(values).sort((a, b) => a - b);
  return [sorted[Math.min(sorted.length - 1, Math.floor(q * (sorted.length - 1)))]];
};

const movingAverage = (values: Float64Array, radius: number) => {
  const out = new Float64Array(values.length);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < values.length + radius; i++) {
    if (i < values.length) { sum += values[i]; count++; }
    if (i - 2 * radius - 1 >= 0) { sum -= values[i - 2 * radius - 1]; count--; }
    const center = i - radius;
    if (center >= 0 && center < values.length) out[center] = sum / Math.max(1, count);
  }
  return out;
};

/** Tempo in BPM from the onset envelope, preferring tempi near 110 BPM. */
export const estimateTempo = (onset: Float64Array, frameRate: number) => {
  const minLag = Math.floor((60 * frameRate) / 180);
  const maxLag = Math.ceil((60 * frameRate) / 60);
  let bestLag = Math.round((60 * frameRate) / 110);
  let bestScore = -Infinity;
  const scores: number[] = [];
  for (let lag = minLag; lag <= maxLag; lag++) {
    let acf = 0;
    for (let i = lag; i < onset.length; i++) acf += onset[i] * onset[i - lag];
    acf /= Math.max(1, onset.length - lag);
    const bpm = (60 * frameRate) / lag;
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 110) / 0.9) ** 2);
    scores[lag] = acf * prior;
    if (scores[lag] > bestScore) { bestScore = scores[lag]; bestLag = lag; }
  }
  // Parabolic interpolation around the peak for a sub-frame period.
  const a = scores[bestLag - 1];
  const b = scores[bestLag];
  const c = scores[bestLag + 1];
  let lag = bestLag;
  if (a !== undefined && c !== undefined && a - 2 * b + c !== 0) lag += (0.5 * (a - c)) / (a - 2 * b + c);
  return (60 * frameRate) / lag;
};

/** Beat frames by dynamic programming: reward onsets, penalise off-tempo gaps. */
export const trackBeats = (onset: Float64Array, period: number, tightness = 100) => {
  const n = onset.length;
  if (!n) return [];
  const score = new Float64Array(n);
  const back = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    let best = 0;
    let bestJ = -1;
    const from = Math.max(0, Math.floor(i - 2 * period));
    const to = Math.floor(i - period / 2);
    for (let j = from; j <= to; j++) {
      const s = score[j] - tightness * Math.log((i - j) / period) ** 2;
      if (s > best || bestJ === -1) { best = s; bestJ = j; }
    }
    score[i] = onset[i] + (bestJ >= 0 ? Math.max(0, best) : 0);
    back[i] = best > 0 ? bestJ : -1;
  }
  // Start from the best-scoring frame in the final period and walk back.
  let end = n - 1;
  for (let i = Math.max(0, Math.floor(n - period)); i < n; i++) if (score[i] > score[end]) end = i;
  const beats: number[] = [];
  for (let i = end; i >= 0; i = back[i]) {
    beats.push(i);
    if (back[i] < 0) break;
  }
  return beats.reverse();
};

/** The full analysis of one track. */
export const analyzeSamples = (samples: Float32Array, sampleRate: number): TrackAnalysis => {
  const frameRate = sampleRate / HOP;
  const durationSeconds = samples.length / sampleRate;
  const {onset, rms} = onsetEnvelope(samples);
  const bpm = estimateTempo(onset, frameRate);
  const period = (60 * frameRate) / bpm;
  const beatFrames = trackBeats(onset, period);
  // Bar phase: the 4-beat phase whose beats carry the most onset energy.
  let phase = 0;
  let phaseScore = -1;
  for (let p = 0; p < 4; p++) {
    let s = 0;
    for (let k = p; k < beatFrames.length; k += 4) s += onset[beatFrames[k]] + rms[beatFrames[k]];
    if (s > phaseScore) { phaseScore = s; phase = p; }
  }
  const beats = beatFrames.map((f) => (f * HOP + WINDOW / 2) / sampleRate);
  const downbeats = beats.filter((_, i) => i >= phase && (i - phase) % 4 === 0);
  // ~1.5 s loudness envelope, normalised to the loud parts of the song.
  const smooth = movingAverage(rms, Math.round(frameRate * 0.75));
  const loudPeak = Math.max(1e-9, ...percentileSlice(smooth, 0.9));
  const loudness = Array.from(smooth, (v) => Math.min(1, v / loudPeak));
  return {bpm, beats, downbeats, loudness, frameRate, durationSeconds};
};

/**
 * Pick where the music should start for a video of `videoSeconds`, and express
 * beats relative to that start. Prefers the first bar where the song is already
 * at full strength (skipping quiet intros), within the first 40 seconds, and
 * leaving enough track to cover the video.
 */
export const fitToVideo = (track: TrackAnalysis, videoSeconds: number): Rhythm => {
  const latest = Math.max(0, Math.min(40, track.durationSeconds - videoSeconds));
  const loudAt = (t: number) => track.loudness[Math.min(track.loudness.length - 1, Math.max(0, Math.round(t * track.frameRate)))] ?? 0;
  const candidates = track.downbeats.filter((t) => t <= latest);
  const offsetSeconds = candidates.find((t) => loudAt(t) >= 0.6) ?? candidates[0] ?? 0;
  const window = (times: number[]) => times.map((t) => t - offsetSeconds).filter((t) => t >= 0 && t <= videoSeconds + 0.5).map((t) => Math.round(t * 1000) / 1000);
  return {bpm: Math.round(track.bpm * 10) / 10, offsetSeconds: Math.round(offsetSeconds * 1000) / 1000, beats: window(track.beats), downbeats: window(track.downbeats), analyzed: true};
};
