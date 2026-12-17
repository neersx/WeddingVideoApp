// What the backend's AI director needs from the renderer, so the vocabulary
// it gives Claude and the checks it runs are the renderer's own:
//   - storySpec(): every allowed value, the placeholders and the limits
//   - storyExamples(): the worked sample scripts
//   - checkStory(): planStory + normalizeStory for a facts/script pair
// Pure code (no React), served by index.ts at /ai-story/*.

import {ART_TAGS} from './art';
import {AI_STORY_SAMPLES} from './samples';
import {
  materializeScript,
  ART_ANCHORS, ART_MOTIONS, BODY_FONTS, BRAND_SECONDS, DISPLAY_FONTS, LAYOUTS, MAX_EVENT_SCENES, MAX_SCHEDULE_EVENTS, MAX_SECONDS, MIN_SECONDS,
  PALETTE_KEYS, PARTICLES, PHOTO_FRAMES, PHOTO_MOTIONS, PLACEHOLDERS, SCENE_KINDS, SCRIPT_FONTS, TEXT_ANIMATIONS, TEXT_ROLES, TRANSITIONS,
  normalizeStory, planStory, type StoryFacts,
} from './story';

/** SVG attributes art nodes may carry (camelCase, as in the samples). */
export const ART_ATTRIBUTES = [
  'd', 'points', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2',
  'fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'strokeDasharray',
  'opacity', 'fillOpacity', 'strokeOpacity', 'fillRule', 'transform',
] as const;

export const SPEC_VERSION = 1;

export const storySpec = () => ({
  version: SPEC_VERSION,
  paletteKeys: PALETTE_KEYS,
  sceneKinds: SCENE_KINDS,
  textRoles: TEXT_ROLES,
  textAnimations: TEXT_ANIMATIONS,
  photoFrames: PHOTO_FRAMES,
  photoMotions: PHOTO_MOTIONS,
  artAnchors: ART_ANCHORS,
  artMotions: ART_MOTIONS,
  artTags: ART_TAGS,
  artAttributes: ART_ATTRIBUTES,
  particles: PARTICLES,
  transitions: TRANSITIONS,
  layouts: LAYOUTS,
  backgroundTypes: ['solid', 'linear', 'radial', 'image'],
  radialPositions: ['center', 'top', 'bottom'],
  fonts: {display: DISPLAY_FONTS, script: SCRIPT_FONTS, body: BODY_FONTS},
  placeholders: PLACEHOLDERS,
  limits: {
    minSeconds: MIN_SECONDS, maxSeconds: MAX_SECONDS, brandSeconds: BRAND_SECONDS,
    maxEventScenes: MAX_EVENT_SCENES, maxScheduleEvents: MAX_SCHEDULE_EVENTS,
    maxTextsPerScene: 6, maxArtPlacementsPerScene: 6, maxArtDefinitions: 10, maxLiteralChars: 70,
  },
});

export const storyExamples = () => AI_STORY_SAMPLES.map(sample => ({
  id: sample.id,
  label: sample.label,
  script: sample.input.script,
}));

const isFacts = (value: unknown): value is StoryFacts => {
  if (!value || typeof value !== 'object') return false;
  const facts = value as Record<string, unknown>;
  return typeof facts.bride === 'string' && typeof facts.groom === 'string' && Array.isArray(facts.events);
};

/** The plan and the repaired story for a facts/script pair; null facts are rejected. */
export const checkStory = (facts: unknown, script: unknown) => {
  if (!isFacts(facts)) return null;
  const {story, issues} = normalizeStory(script, facts);
  return {plan: planStory(facts), story, issues};
};

/** The script with one scene per slot of the video (see materializeScript); null facts are rejected. */
export const materializeFor = (facts: unknown, script: unknown) => (isFacts(facts) ? materializeScript(script, facts) : null);

export const planFor = (facts: unknown) => (isFacts(facts) ? planStory(facts) : null);
