export type EmeraldTimeline = {opening: number; couple: number; event: number; gallery: number; galleryCount: number; closing: number};

// Below this the full five scenes are too short to read, so the closing scene is
// dropped and the date and venue get the longest screen.
const SHORT_SECONDS = 18;
const FULL = {opening: 6, couple: 8, event: 8, gallery: 4, closing: 4};
// Scenes may shrink to this share of their full length to make room for photos.
const MIN_SCALE = 0.75;

/**
 * Scene lengths in frames for the time the template really has. They always add
 * up to durationInFrames: the wrapper's photo screens (and the DreamWedds card)
 * take a few seconds out of the video length the customer picked.
 */
export const emeraldTimeline = (durationInFrames: number, fps: number, middlePhotos: number): EmeraldTimeline => {
  const seconds = durationInFrames / fps;
  if (seconds < SHORT_SECONDS) {
    const opening = Math.round(durationInFrames * 0.24);
    const couple = Math.round(durationInFrames * 0.3);
    return {opening, couple, event: durationInFrames - opening - couple, gallery: 0, galleryCount: 0, closing: 0};
  }
  const core = FULL.opening + FULL.couple + FULL.event + FULL.closing;
  const room = Math.max(0, Math.floor((seconds / MIN_SCALE - core) / FULL.gallery));
  const galleryCount = Math.min(middlePhotos, room);
  const scale = Math.min(1, seconds / (core + galleryCount * FULL.gallery));
  const frames = (value: number) => Math.floor(value * scale * fps);
  const opening = frames(FULL.opening);
  const couple = frames(FULL.couple);
  const event = frames(FULL.event);
  const gallery = frames(FULL.gallery);
  return {opening, couple, event, gallery, galleryCount, closing: durationInFrames - opening - couple - event - gallery * galleryCount};
};
