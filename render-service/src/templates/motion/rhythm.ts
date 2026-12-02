// Beat-aware timing for templates. Wraps the render service's beat map (or a
// steady fallback grid) in frame units, and lays out scenes on bar lines.
import {useMemo} from 'react';
import {useVideoConfig} from 'remotion';
import type {Rhythm} from '../types';

export type Scene = {from: number; duration: number};

export type Beat = {
  /** Beat positions in frames from the start of the video. */
  beats: number[];
  /** Bar starts in frames. */
  bars: number[];
  /** Frames per beat. */
  beat: number;
  /** Where the soundtrack should start, in frames of the track. */
  musicStartFrame: number;
  /** 1 on a beat, decaying to 0 before the next one. */
  pulse: (frame: number, decaySeconds?: number) => number;
  /** Lay out scenes with the given relative weights, cutting on bar lines. */
  scenes: (weights: number[]) => Scene[];
};

const lastAtOrBefore = (sorted: number[], value: number) => {
  let lo = 0;
  let hi = sorted.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] <= value) { found = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return found;
};

export const useBeat = (rhythm: Rhythm | undefined, fallbackBpm: number): Beat => {
  const {fps, durationInFrames} = useVideoConfig();
  return useMemo(() => {
    const useAnalysis = Boolean(rhythm?.analyzed && rhythm.beats.length >= 4);
    const bpm = useAnalysis ? rhythm!.bpm : fallbackBpm;
    const beat = (60 / bpm) * fps;
    const grid = (every: number) => Array.from({length: Math.ceil(durationInFrames / (beat * every)) + 1}, (_, i) => Math.round(i * beat * every));
    const beats = useAnalysis ? rhythm!.beats.map((t) => Math.round(t * fps)) : grid(1);
    const bars = useAnalysis && rhythm!.downbeats.length >= 2 ? rhythm!.downbeats.map((t) => Math.round(t * fps)) : grid(4);
    const musicStartFrame = useAnalysis ? Math.round(rhythm!.offsetSeconds * fps) : 0;

    const pulse = (frame: number, decaySeconds = 0.22) => {
      const i = lastAtOrBefore(beats, frame);
      if (i < 0) return 0;
      return Math.exp(-(frame - beats[i]) / (decaySeconds * fps));
    };

    const scenes = (weights: number[]) => {
      const total = weights.reduce((a, b) => a + b, 0);
      const minLen = Math.round(fps * 1.1);
      const cuts: number[] = [0];
      let acc = 0;
      for (let i = 0; i < weights.length - 1; i++) {
        acc += weights[i];
        const target = (acc / total) * durationInFrames;
        const tolerance = Math.max(beat, (weights[i] / total) * durationInFrames * 0.35);
        const snapTo = (points: number[]) => points.filter((p) => Math.abs(p - target) <= tolerance && p - cuts[cuts.length - 1] >= minLen && durationInFrames - p >= minLen).sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0];
        cuts.push(snapTo(bars) ?? snapTo(beats) ?? Math.round(target));
      }
      cuts.push(durationInFrames);
      return weights.map((_, i) => ({from: cuts[i], duration: Math.max(1, cuts[i + 1] - cuts[i])}));
    };

    return {beats, bars, beat, musicStartFrame, pulse, scenes};
  }, [rhythm, fallbackBpm, fps, durationInFrames]);
};

/** Stagger between words/lines: half a beat, kept within a readable range. */
export const staggerFor = (beat: Beat, fps: number) => Math.round(Math.min(fps * 0.32, Math.max(fps * 0.12, beat.beat / 2)));
