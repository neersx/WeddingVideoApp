// Finds when things happen in a New Year AI clip, so sounds can be placed on
// them. Every clip differs a little. Measured on tiny grey frames:
//  - the blast: the sharpest rise in brightness of the sky (top of the frame);
//  - the "7" landing: when the outlines where the last digit stands suddenly
//    start to match how they look over the next second: it has stopped moving.
import {spawn} from 'child_process';

const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const RATE = 12;
const W = 54;
const H = 96;
const TIMEOUT_MS = 20000;
// Where the prompt puts the last digit.
const DIGIT = {x0: Math.floor(W * 0.76), x1: Math.floor(W * 0.99), y0: Math.floor(H * 0.17), y1: Math.floor(H * 0.47)};

export type ClipMoments = {explosionSeconds: number | null; landingSeconds: number | null};

export const blastFrame = (levels: number[]): number | undefined => {
  const span = 3; // a quarter of a second
  let best = 0;
  let at = -1;
  for (let i = 0; i + span < levels.length; i++) {
    const rise = levels[i + span] - levels[i];
    if (rise > best) { best = rise; at = i; }
  }
  // A sparkler or a passing glow lifts the sky a little; a blast lifts it a lot.
  if (at < 0 || best < 12) return undefined;
  // Move from the start of the window to the frame where the light really jumps.
  while (levels[at + 1] - levels[at] < best * 0.2) at++;
  return at + 1;
};

/** `matches`: how much each frame's digit looks like the frames after it, 0 to 1. */
export const landingFrame = (matches: number[], after: number): number | undefined => {
  let best = 0;
  let at = -1;
  // The last frames have too little after them to compare with.
  for (let i = Math.max(1, after); i < matches.length - RATE / 2; i++) {
    const rise = matches[i] - matches[i - 1];
    if (rise > best) { best = rise; at = i; }
  }
  return best >= 0.17 ? at : undefined;
};

const skyLevel = (frame: Buffer) => {
  const end = W * Math.floor(H * 0.4);
  let sum = 0;
  for (let i = 0; i < end; i++) sum += frame[i];
  return sum / end;
};

const digitOutline = (frame: Buffer) => {
  const out: number[] = [];
  for (let y = DIGIT.y0; y < DIGIT.y1; y++) {
    for (let x = DIGIT.x0; x < DIGIT.x1 - 1; x++) {
      const i = y * W + x;
      out.push(frame[i + 1] - frame[i], frame[i + W] - frame[i]);
    }
  }
  return out;
};

const similarity = (a: number[], b: number[]) => {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
};

const greyFrames = (url: string) =>
  new Promise<Buffer[]>((resolve, reject) => {
    const child = spawn(FFMPEG, ['-v', 'error', '-nostdin', '-i', url, '-an', '-vf', `fps=${RATE},scale=${W}:${H},format=gray`, '-f', 'rawvideo', 'pipe:1']);
    const chunks: Buffer[] = [];
    let stderr = '';
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('clip decode timed out')); }, TIMEOUT_MS);
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString().slice(0, 500); });
    child.on('error', (err) => { clearTimeout(timer); reject(err); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`ffmpeg exited ${code}: ${stderr.trim()}`));
      const pixels = Buffer.concat(chunks);
      const size = W * H;
      resolve(Array.from({length: Math.floor(pixels.length / size)}, (_, i) => pixels.subarray(i * size, (i + 1) * size)));
    });
  });

/** Seconds into the clip, or null when not found. Only clips the app stored itself are read. */
export const findClipMoments = async (clipUrl: unknown): Promise<ClipMoments> => {
  const none: ClipMoments = {explosionSeconds: null, landingSeconds: null};
  try {
    if (typeof clipUrl !== 'string' || !new URL(clipUrl).pathname.startsWith('/api/uploads/')) return none;
    const frames = await greyFrames(clipUrl);
    if (!frames.length) return none;
    const blast = blastFrame(frames.map(skyLevel));
    const outlines = frames.map(digitOutline);
    const settled = outlines.map((outline, i) => {
      const later = outlines.slice(i + 4, i + RATE + 1);
      return later.length < 2 ? 0 : later.reduce((sum, next) => sum + similarity(outline, next), 0) / later.length;
    });
    // The 7 never lands within half a second of the blast; the fireball itself can look like a match.
    const landing = landingFrame(settled, blast === undefined ? 0 : blast + RATE / 2);
    return {explosionSeconds: blast === undefined ? null : blast / RATE, landingSeconds: landing === undefined ? null : landing / RATE};
  } catch (err: any) {
    console.warn(`[clip-moments] not found: ${err?.message || err}`);
    return none;
  }
};
