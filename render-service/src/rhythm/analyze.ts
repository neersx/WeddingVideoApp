// Decodes a soundtrack with ffmpeg and returns its beat map for a video.
// Results are cached per track, so each library song is analysed once per
// process. Any failure returns `undefined`: templates then fall back to a
// steady beat grid, so a render never fails because of this step.
import {spawn} from 'child_process';
import {analyzeSamples, fitToVideo, Rhythm, TrackAnalysis} from './core';

const SAMPLE_RATE = 22050;
const MAX_SECONDS = 300; // longer tracks are cut; we only ever use the first minutes
const DECODE_TIMEOUT_MS = 20000;
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';

const cache = new Map<string, Promise<TrackAnalysis | undefined>>();

const decode = (url: string) =>
  new Promise<Float32Array>((resolve, reject) => {
    const child = spawn(FFMPEG, ['-v', 'error', '-nostdin', '-t', String(MAX_SECONDS), '-i', url, '-ac', '1', '-ar', String(SAMPLE_RATE), '-f', 'f32le', 'pipe:1']);
    const chunks: Buffer[] = [];
    let stderr = '';
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('audio decode timed out')); }, DECODE_TIMEOUT_MS);
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString().slice(0, 500); });
    child.on('error', (err) => { clearTimeout(timer); reject(err); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`ffmpeg exited ${code}: ${stderr.trim()}`));
      const buffer = Buffer.concat(chunks);
      // Copy into an aligned buffer: Buffer slices may not be 4-byte aligned.
      const samples = new Float32Array(buffer.length / 4);
      for (let i = 0; i < samples.length; i++) samples[i] = buffer.readFloatLE(i * 4);
      resolve(samples);
    });
  });

const analyzeTrack = (url: string) => {
  let pending = cache.get(url);
  if (!pending) {
    pending = decode(url)
      .then((samples) => (samples.length > SAMPLE_RATE * 2 ? analyzeSamples(samples, SAMPLE_RATE) : undefined))
      .catch((err) => {
        console.warn(`[rhythm] analysis failed for ${url}: ${err?.message || err}`);
        cache.delete(url); // allow a retry on the next render
        return undefined;
      });
    cache.set(url, pending);
    if (cache.size > 100) cache.delete(cache.keys().next().value as string);
  }
  return pending;
};

/**
 * Only the app's own music library is analysed. Arbitrary links (a user's own
 * song URL) get the steady fallback grid instead of being fetched by ffmpeg.
 */
export const isLibraryTrack = (url: string) => {
  try {
    return new URL(url).pathname.startsWith('/api/music/');
  } catch {
    return false;
  }
};

export const rhythmForVideo = async (musicUrl: string | null | undefined, videoSeconds: number): Promise<Rhythm | undefined> => {
  if (!musicUrl || !isLibraryTrack(musicUrl)) return undefined;
  const track = await analyzeTrack(musicUrl);
  return track ? fitToVideo(track, videoSeconds) : undefined;
};
