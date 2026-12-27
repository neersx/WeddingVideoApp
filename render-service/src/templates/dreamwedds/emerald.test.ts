import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {emeraldTimeline} from './muslim/emeraldTimeline';
import {resolveDreamWeddsDetails} from './types';
import {defaultProps} from '../types';

const FPS = 30;
const total = (t: ReturnType<typeof emeraldTimeline>) => t.opening + t.couple + t.event + t.gallery * t.galleryCount + t.closing;

test('scenes always fill the video exactly and the date stays readable', () => {
  for (const fps of [15, 24, 30]) {
    for (let seconds = 8; seconds <= 60; seconds += 0.5) {
      for (let photos = 0; photos <= 6; photos++) {
        const plan = emeraldTimeline(Math.round(seconds * fps), fps, photos);
        assert.equal(total(plan), Math.round(seconds * fps));
        assert.ok(plan.event >= 3.5 * fps, `${seconds}s ${photos} photos: date scene ${plan.event / fps}s`);
      }
    }
  }
});
test('the 15-second cut keeps the date and the 30-second cut shows every photo', () => {
  // Time left once the shared photo screens are taken out.
  assert.ok(emeraldTimeline(12 * FPS, FPS, 0).event >= 5 * FPS);
  assert.equal(emeraldTimeline(Math.round(26.8 * FPS), FPS, 1).galleryCount, 1);
  assert.equal(emeraldTimeline(Math.round(52.3 * FPS), FPS, 6).galleryCount, 6);
});
test('the main event never borrows another function\'s date and keeps its own', () => {
  const when = (schedule: {name: string; time: string; isMain?: boolean}[]) =>
    resolveDreamWeddsDetails({...defaultProps, eventDate: 'June 12, 2027', schedule}).event.formattedDate;
  assert.equal(when([{name: 'Mehndi', time: 'Jun 10 · 7:00 PM'}]), '12 June 2027');
  assert.equal(when([{name: 'Nikah', time: '4:00 PM', isMain: true}]), '12 June 2027 · 4:00 PM');
  assert.equal(when([{name: 'Nikah', time: '12 June 2027 · 4:00 PM', isMain: true}]), '12 June 2027 · 4:00 PM');
  assert.equal(when([]), '12 June 2027');
});
