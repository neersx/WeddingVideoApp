import assert from 'node:assert/strict';
import {test} from 'node:test';
import {blastFrame, findClipMoments, landingFrame} from './clipMoments';

test('blast: the jump in brightness, not the sparkler before it', () => {
  assert.equal(blastFrame([10, 10, 14, 16, 15, 14, 14, 60, 110, 120, 110, 90, 70]), 7);
  assert.equal(blastFrame([10, 11, 12, 13, 14, 15, 16, 17]), undefined);
  assert.equal(blastFrame([]), undefined);
});
test('landing: the sudden match after the blast, not the last frames', () => {
  const rest = [0.3, 0.35, 0.45, 0.5, 0.6, 0.7, 0.8];
  assert.equal(landingFrame([0.1, 0.5, 0.1, 0.05, 0.02, 0.45, ...rest, 1, 1], 3), 5);
  assert.equal(landingFrame([0.1, 0.12, 0.2, 0.25, 0.3, 0.32, 0.4, 0.45, 0.5, 1], 0), undefined);
});
test('reads only clips stored by the app', async () => {
  const none = {explosionSeconds: null, landingSeconds: null};
  assert.deepEqual(await findClipMoments('https://example.com/video.mp4'), none);
  assert.deepEqual(await findClipMoments(undefined), none);
});
