// node --import tsx --test src/rhythm/core.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeSamples, fitToVideo} from './core';

const SR = 22050;

/** A metronome: short decaying clicks at `bpm`, accented every 4th beat, after `leadIn` seconds of near-silence. */
const metronome = (bpm: number, seconds: number, leadIn = 0) => {
  const out = new Float32Array(Math.round(SR * seconds));
  const period = 60 / bpm;
  for (let k = 0; leadIn + k * period < seconds; k++) {
    const start = Math.round((leadIn + k * period) * SR);
    const amp = k % 4 === 0 ? 1 : 0.55;
    for (let i = 0; i < SR * 0.05 && start + i < out.length; i++) {
      out[start + i] += amp * Math.exp(-i / (SR * 0.01)) * Math.sin((2 * Math.PI * 900 * i) / SR);
    }
  }
  // A soft pad so the "song" has steady loudness after the lead-in.
  for (let i = Math.round(leadIn * SR); i < out.length; i++) out[i] += 0.08 * Math.sin((2 * Math.PI * 220 * i) / SR);
  return out;
};

for (const bpm of [72, 96, 120, 140]) {
  test(`finds ${bpm} BPM and beats that line up with the clicks`, () => {
    const track = analyzeSamples(metronome(bpm, 40), SR);
    assert.ok(Math.abs(track.bpm - bpm) / bpm < 0.03, `tempo ${track.bpm.toFixed(1)} vs ${bpm}`);
    const period = 60 / bpm;
    const inner = track.beats.filter((t) => t > 2 && t < 38);
    assert.ok(inner.length > 10);
    for (const t of inner) {
      const offGrid = Math.abs(t / period - Math.round(t / period)) * period;
      assert.ok(offGrid < 0.05, `beat at ${t.toFixed(3)}s is ${offGrid.toFixed(3)}s off the click grid`);
    }
  });
}

test('bar starts land on the accented clicks', () => {
  const track = analyzeSamples(metronome(100, 40), SR);
  const bar = (60 / 100) * 4;
  const inner = track.downbeats.filter((t) => t > 2 && t < 38);
  for (const t of inner) assert.ok(Math.abs(t / bar - Math.round(t / bar)) * bar < 0.06, `downbeat ${t.toFixed(3)}`);
});

test('skips a quiet intro and starts the music on a bar', () => {
  const track = analyzeSamples(metronome(100, 60, 8), SR);
  const rhythm = fitToVideo(track, 20);
  assert.ok(rhythm.offsetSeconds >= 7.5 && rhythm.offsetSeconds <= 12, `offset ${rhythm.offsetSeconds}`);
  assert.equal(rhythm.downbeats[0], 0);
  assert.ok(rhythm.beats.every((t) => t >= 0 && t <= 20.5));
});

test('a track shorter than the video starts at the beginning', () => {
  const rhythm = fitToVideo(analyzeSamples(metronome(110, 15), SR), 30);
  assert.equal(rhythm.offsetSeconds, 0);
});
