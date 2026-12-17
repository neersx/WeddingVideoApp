// AI Story: the scene script an AI designs, and everything the render service
// does to make it safe and renderable before a frame is drawn.
//
// Two inputs, kept apart on purpose:
//   - facts: names, dates, venues and photo links, from the couple's own data.
//   - script: the design Claude returns (palette, fonts, art, scenes, copy).
// The script never carries a fact. Its text refers to facts through
// placeholders such as {{bride}} or {{event.time}}, filled in here. Literal
// text may not contain digits or links, so the AI can't invent a date, a time
// or an address.
//
// normalizeStory never throws: whatever the script contains, it returns a
// story that renders, plus a list of what it repaired. This is pure code with
// no React, so it can be tested and re-used by the backend's checks.

import {sanitizeArt, type ArtDef} from './art';

// ───────────────────────── facts ─────────────────────────

export type FactPhoto = {
  url: string;
  /** Point of interest as 0–100 percentages, used as the crop's focus. */
  focusX?: number;
  focusY?: number;
  /** Crop zoom, 1–3, around the focus point (e.g. a face in a group photo). */
  zoom?: number;
};

export type FactEvent = {
  name: string;
  /** Display-ready, e.g. "Friday, 12 February 2027". */
  date: string;
  /** Display-ready, e.g. "10:30 AM". */
  time?: string;
  venue?: string;
  city?: string;
  /** The main ceremony. {{date}}, {{venue}} and {{city}} come from it. */
  isMain?: boolean;
};

export type StoryFacts = {
  bride: string;
  groom: string;
  photos?: {couple?: FactPhoto; bride?: FactPhoto; groom?: FactPhoto};
  events: FactEvent[];
  websiteUrl?: string;
  /** Background images prepared by the backend, by id. The script can only
   *  refer to these ids; it can never supply a URL of its own. */
  backgrounds?: Record<string, string>;
};

// ───────────────────────── script ─────────────────────────

export const PALETTE_KEYS = ['background', 'surface', 'ink', 'accent', 'highlight', 'muted'] as const;
export type PaletteKey = typeof PALETTE_KEYS[number];
export type Palette = Record<PaletteKey, string>;

export const SCENE_KINDS = ['opening', 'couple', 'bride', 'groom', 'event', 'schedule', 'closing'] as const;
export type SceneKind = typeof SCENE_KINDS[number];

export const TEXT_ROLES = ['display', 'script', 'heading', 'body', 'label'] as const;
export type TextRole = typeof TEXT_ROLES[number];
export const TEXT_ANIMATIONS = ['rise', 'blur', 'letters', 'pop', 'fade'] as const;
export type TextAnimation = typeof TEXT_ANIMATIONS[number];

export const PHOTO_FRAMES = ['arch', 'circle', 'oval', 'rounded', 'polaroid', 'full-bleed'] as const;
export const PHOTO_MOTIONS = ['slow-zoom', 'pan-left', 'pan-right', 'pan-up', 'none'] as const;
export const ART_ANCHORS = ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'top', 'bottom', 'left', 'right', 'center', 'full'] as const;
export const ART_MOTIONS = ['draw', 'grow', 'sway', 'float', 'pulse', 'spin', 'none'] as const;
export const PARTICLES = ['none', 'petals', 'sparkles', 'snow', 'confetti', 'lanterns', 'bokeh'] as const;
export const TRANSITIONS = ['fade', 'slide-up', 'zoom', 'wipe', 'iris'] as const;
export const LAYOUTS = ['center', 'upper', 'lower'] as const;

/** Fonts the renderer can load. The AI chooses from these names only. */
export const DISPLAY_FONTS = ['Cormorant Garamond', 'Playfair Display', 'Cinzel', 'EB Garamond', 'Lora', 'Italiana', 'Bodoni Moda', 'Marcellus', 'Prata', 'Yeseva One'] as const;
export const SCRIPT_FONTS = ['Great Vibes', 'Allura', 'Parisienne', 'Pinyon Script', 'Tangerine'] as const;
export const BODY_FONTS = ['Montserrat', 'Josefin Sans', 'Lato', 'Outfit', 'Raleway', 'Poppins'] as const;

/** A palette key, or a #rrggbb colour. */
export type ColorRef = string;

export type Background =
  | {type: 'solid'; color: ColorRef}
  | {type: 'linear'; colors: ColorRef[]; angle: number}
  | {type: 'radial'; colors: ColorRef[]; at: 'center' | 'top' | 'bottom'}
  | {type: 'image'; image: string; tint: ColorRef; tintOpacity: number};

export type TextBlock = {text: string; role: TextRole; color?: ColorRef; animation: TextAnimation};

export type PhotoSpec = {
  frame: typeof PHOTO_FRAMES[number];
  motion: typeof PHOTO_MOTIONS[number];
  border?: ColorRef;
};

export type ArtPlacement = {
  art: string;
  anchor: typeof ART_ANCHORS[number];
  /** Width as a fraction of the frame width, 0.1–1. */
  size: number;
  opacity: number;
  flipX: boolean;
  flipY: boolean;
  rotate: number;
  motion: typeof ART_MOTIONS[number];
  /** Drawn behind the photo and text (default) or in front of them. */
  front: boolean;
};

export type Scene = {
  kind: SceneKind;
  /** For event scenes: which event. Omitted means "use for every event". */
  eventIndex?: number;
  background: Background;
  layout: typeof LAYOUTS[number];
  photo?: PhotoSpec;
  texts: TextBlock[];
  art: ArtPlacement[];
  particles: typeof PARTICLES[number];
  transition: typeof TRANSITIONS[number];
};

export type StoryScript = {
  version: 1;
  concept: {title: string; mood: string; rationale: string};
  palette: Palette;
  fonts: {display: string; script: string; body: string};
  art: Record<string, ArtDef>;
  scenes: Scene[];
  music?: {mood: string};
};

// ───────────────────────── plan (length) ─────────────────────────

export const MIN_SECONDS = 20;
export const MAX_SECONDS = 30;
/** The DreamWedds brand card that closes every video (added by the wrapper). */
export const BRAND_SECONDS = 2.5;
/** How long each scene overlaps the one before, for its entrance transition. */
export const OVERLAP_SECONDS = 0.5;
export const MAX_EVENT_SCENES = 4;
export const MAX_SCHEDULE_EVENTS = 8;

const BASE_SECONDS: Record<SceneKind, number> = {
  opening: 3, couple: 4, bride: 2.5, groom: 2.5, event: 3.2, schedule: 4.5, closing: 3.5,
};

export type PlannedScene = {kind: SceneKind; eventIndex?: number; start: number; seconds: number};
export type StoryPlan = {scenes: PlannedScene[]; totalSeconds: number};

const hasPhoto = (photo?: FactPhoto) => Boolean(photo && typeof photo.url === 'string' && photo.url.trim());

/**
 * The scene list and timing, from the facts alone. Bride and groom scenes
 * appear only with their photo; up to four events get a scene each, more are
 * listed together on one schedule scene. The total, including the brand card,
 * is stretched or squeezed into 20–30 seconds.
 */
export const planStory = (facts: StoryFacts): StoryPlan => {
  const slots: {kind: SceneKind; eventIndex?: number}[] = [{kind: 'opening'}, {kind: 'couple'}];
  if (hasPhoto(facts.photos?.bride)) slots.push({kind: 'bride'});
  if (hasPhoto(facts.photos?.groom)) slots.push({kind: 'groom'});
  const events = facts.events ?? [];
  if (events.length > MAX_EVENT_SCENES) slots.push({kind: 'schedule'});
  else events.forEach((_, eventIndex) => slots.push({kind: 'event', eventIndex}));
  slots.push({kind: 'closing'});

  const raw = slots.map(slot => BASE_SECONDS[slot.kind]);
  const rawTotal = raw.reduce((sum, s) => sum + s, 0);
  const total = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, rawTotal + BRAND_SECONDS));
  const factor = (total - BRAND_SECONDS) / rawTotal;
  const content = total - BRAND_SECONDS;
  let start = 0;
  const scenes = slots.map((slot, i) => {
    // The last scene takes whatever is left, so rounding never shifts the total.
    const seconds = i === slots.length - 1 ? Math.round((content - start) * 100) / 100 : Math.round(raw[i] * factor * 100) / 100;
    const scene = {...slot, start: Math.round(start * 100) / 100, seconds};
    start += seconds;
    return scene;
  });
  return {scenes, totalSeconds: total};
};

// ───────────────────────── placeholders ─────────────────────────

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name.trim();

const globalValues = (facts: StoryFacts): Record<string, string> => {
  const main = facts.events?.find(event => event.isMain) ?? facts.events?.[0];
  return {
    bride: facts.bride.trim(),
    groom: facts.groom.trim(),
    brideFirst: firstName(facts.bride),
    groomFirst: firstName(facts.groom),
    couple: `${firstName(facts.bride)} & ${firstName(facts.groom)}`,
    date: main?.date ?? '',
    venue: main?.venue ?? '',
    city: main?.city ?? '',
    website: facts.websiteUrl ?? '',
  };
};

const eventValues = (event?: FactEvent): Record<string, string> => ({
  'event.name': event?.name ?? '',
  'event.date': event?.date ?? '',
  'event.time': event?.time ?? '',
  'event.venue': event?.venue ?? '',
  'event.city': event?.city ?? '',
});

export const PLACEHOLDERS = [...Object.keys(globalValues({bride: '', groom: '', events: []})), ...Object.keys(eventValues())];
const PLACEHOLDER = /\{\{\s*([a-zA-Z.]+)\s*\}\}/g;
const MAX_LITERAL_CHARS = 70;

export type FilledText = {ok: true; text: string} | {ok: false; reason: string};

/**
 * Fills a text block's placeholders. Refuses text whose literal part (what
 * the AI wrote itself) contains digits, a link, an unknown placeholder or is
 * too long, and text that ends up empty because its fact is missing.
 */
export const fillText = (template: string, facts: StoryFacts, event?: FactEvent): FilledText => {
  if (typeof template !== 'string' || !template.trim()) return {ok: false, reason: 'empty text'};
  const values = {...globalValues(facts), ...eventValues(event)};
  let unknown = '';
  const literal = template.replace(PLACEHOLDER, (_, key: string) => {
    if (!(key in values)) unknown = key;
    return '';
  });
  if (unknown) return {ok: false, reason: `unknown placeholder {{${unknown}}}`};
  if (/\d/.test(literal)) return {ok: false, reason: 'digits in AI-written text'};
  if (/(https?:|www\.|\.com\b|@)/i.test(literal)) return {ok: false, reason: 'link in AI-written text'};
  if (/[{}<>]/.test(literal)) return {ok: false, reason: 'markup in AI-written text'};
  if (literal.trim().length > MAX_LITERAL_CHARS) return {ok: false, reason: 'AI-written text too long'};
  const usesEventFact = /\{\{\s*event\./.test(template);
  if (usesEventFact && !event) return {ok: false, reason: 'event placeholder outside an event scene'};
  let missing = false;
  const text = template.replace(PLACEHOLDER, (_, key: string) => {
    const value = values[key];
    if (!value) missing = true;
    return value;
  }).replace(/\s+/g, ' ').trim();
  if (missing) return {ok: false, reason: 'refers to a detail this wedding does not have'};
  return {ok: true, text};
};

// ───────────────────────── colour ─────────────────────────

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export const normalizeHex = (value: unknown): string | null => {
  if (typeof value !== 'string' || !HEX.test(value.trim())) return null;
  const hex = value.trim().slice(1);
  const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
  return `#${full.toUpperCase()}`;
};

export const resolveColor = (ref: unknown, palette: Palette): string | null => {
  if (typeof ref === 'string' && (PALETTE_KEYS as readonly string[]).includes(ref)) return palette[ref as PaletteKey];
  return normalizeHex(ref);
};

const channel = (c: number) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
export const mix = (a: string, b: string, t: number) => {
  const [p, q] = [rgb(a), rgb(b)];
  return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
};

/** The colour text is read against: the average of a background's colours. */
export const backgroundTone = (bg: Background, palette: Palette): string => {
  if (bg.type === 'solid') return resolveColor(bg.color, palette) ?? palette.background;
  if (bg.type === 'image') {
    // Unknown photo underneath: assume mid-grey, pulled towards the tint.
    return mix('#7F7F7F', resolveColor(bg.tint, palette) ?? '#000000', bg.tintOpacity);
  }
  const colors = bg.colors.map(c => resolveColor(c, palette) ?? palette.background);
  return colors.reduce((acc, c, i) => (i === 0 ? c : mix(acc, c, 1 / (i + 1))), colors[0]);
};

/** Large text (display, script, heading) needs 3:1, small text 4.5:1. */
export const minContrast = (role: TextRole) => (role === 'body' || role === 'label' ? 4.5 : 3);

// ───────────────────────── defaults ─────────────────────────

export const DEFAULT_PALETTE: Palette = {
  background: '#F7F1E6', surface: '#FFFCF6', ink: '#1E2B3A', accent: '#B08D57', highlight: '#7A1F2B', muted: '#6B6F7E',
};

const T = (text: string, role: TextRole, animation: TextAnimation = 'rise', color?: ColorRef): TextBlock => ({text, role, animation, ...(color ? {color} : {})});

/** Copy used when the script leaves a scene out or every text in it is rejected. */
export const DEFAULT_TEXTS: Record<SceneKind, TextBlock[]> = {
  opening: [T('You are invited', 'label', 'fade', 'accent'), T('{{couple}}', 'script', 'blur')],
  couple: [T('{{bride}}', 'display', 'blur'), T('&', 'script', 'pop', 'accent'), T('{{groom}}', 'display', 'blur')],
  bride: [T('The bride', 'label', 'fade', 'accent'), T('{{bride}}', 'heading')],
  groom: [T('The groom', 'label', 'fade', 'accent'), T('{{groom}}', 'heading')],
  event: [T('{{event.name}}', 'label', 'fade', 'accent'), T('{{event.date}}', 'heading'), T('{{event.time}}', 'body'), T('{{event.venue}}', 'body')],
  schedule: [T('The celebrations', 'label', 'fade', 'accent')],
  closing: [T('We can\'t wait to celebrate with you', 'heading', 'blur'), T('{{couple}}', 'script', 'fade', 'accent')],
};

const defaultScene = (kind: SceneKind): Scene => ({
  kind,
  background: {type: 'radial', colors: ['surface', 'background'], at: 'center'},
  layout: 'center',
  ...(kind === 'couple' || kind === 'bride' || kind === 'groom' ? {photo: {frame: 'arch', motion: 'slow-zoom'} as PhotoSpec} : {}),
  texts: DEFAULT_TEXTS[kind],
  art: [],
  particles: 'none',
  transition: 'fade',
});

// ───────────────────────── normalize ─────────────────────────

export type NormalizedScene = Omit<Scene, 'texts'> & {
  start: number;
  seconds: number;
  /** Text with placeholders filled, colour resolved and contrast checked. */
  texts: (Omit<TextBlock, 'color' | 'text'> & {text: string; color: string})[];
  /** For the schedule scene: every event, in order. */
  schedule?: FactEvent[];
  event?: FactEvent;
  photoUrl?: FactPhoto;
  backgroundUrl?: string;
};

export type NormalizedStory = {
  concept: StoryScript['concept'];
  palette: Palette;
  fonts: StoryScript['fonts'];
  art: Record<string, ArtDef>;
  scenes: NormalizedScene[];
  totalSeconds: number;
  music?: {mood: string};
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  typeof value === 'string' && (options as readonly string[]).includes(value) ? value as T : fallback;
const num = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const str = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const isColorRef = (value: unknown) =>
  typeof value === 'string' && ((PALETTE_KEYS as readonly string[]).includes(value) || HEX.test(value));

const readBackground = (raw: unknown, facts: StoryFacts, issues: string[], where: string): Background => {
  const fallback: Background = {type: 'radial', colors: ['surface', 'background'], at: 'center'};
  if (!isObject(raw)) return fallback;
  const colors = (Array.isArray(raw.colors) ? raw.colors : []).filter(isColorRef).slice(0, 4) as string[];
  switch (raw.type) {
    case 'solid':
      return isColorRef(raw.color) ? {type: 'solid', color: raw.color as string} : fallback;
    case 'linear':
      return colors.length >= 2 ? {type: 'linear', colors, angle: num(raw.angle, 0, 360, 180)} : fallback;
    case 'radial':
      return colors.length >= 2 ? {type: 'radial', colors, at: oneOf(raw.at, ['center', 'top', 'bottom'] as const, 'center')} : fallback;
    case 'image': {
      const id = str(raw.image, 40);
      if (!id || !facts.backgrounds?.[id]) {
        issues.push(`${where}: background image "${id}" is not one the server prepared; used a gradient`);
        return fallback;
      }
      return {type: 'image', image: id, tint: isColorRef(raw.tint) ? raw.tint as string : 'background', tintOpacity: num(raw.tintOpacity, 0, 0.9, 0.45)};
    }
    default:
      return fallback;
  }
};

const readArtPlacements = (raw: unknown, art: Record<string, ArtDef>, issues: string[], where: string): ArtPlacement[] => {
  if (!Array.isArray(raw)) return [];
  const out: ArtPlacement[] = [];
  for (const item of raw.slice(0, 6)) {
    if (!isObject(item)) continue;
    const ref = str(item.art, 40);
    if (!art[ref]) {
      issues.push(`${where}: art "${ref}" is not defined; skipped`);
      continue;
    }
    out.push({
      art: ref,
      anchor: oneOf(item.anchor, ART_ANCHORS, 'center'),
      size: num(item.size, 0.1, 1, 0.4),
      opacity: num(item.opacity, 0.05, 1, 1),
      flipX: item.flipX === true,
      flipY: item.flipY === true,
      rotate: num(item.rotate, -180, 180, 0),
      motion: oneOf(item.motion, ART_MOTIONS, 'none'),
      front: item.front === true,
    });
  }
  return out;
};

const readTexts = (raw: unknown): TextBlock[] => {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 6).filter(isObject).map(t => ({
    text: typeof t.text === 'string' ? t.text : '',
    role: oneOf(t.role, TEXT_ROLES, 'body'),
    animation: oneOf(t.animation, TEXT_ANIMATIONS, 'rise'),
    ...(isColorRef(t.color) ? {color: t.color as string} : {}),
  }));
};

const readScene = (raw: Record<string, unknown>, facts: StoryFacts, art: Record<string, ArtDef>, issues: string[], where: string): Scene => {
  const kind = oneOf(raw.kind, SCENE_KINDS, 'opening');
  const photoRaw = isObject(raw.photo) ? raw.photo : null;
  return {
    kind,
    ...(typeof raw.eventIndex === 'number' && Number.isInteger(raw.eventIndex) ? {eventIndex: raw.eventIndex} : {}),
    background: readBackground(raw.background, facts, issues, where),
    layout: oneOf(raw.layout, LAYOUTS, 'center'),
    ...(photoRaw ? {photo: {
      frame: oneOf(photoRaw.frame, PHOTO_FRAMES, 'arch'),
      motion: oneOf(photoRaw.motion, PHOTO_MOTIONS, 'slow-zoom'),
      ...(isColorRef(photoRaw.border) ? {border: photoRaw.border as string} : {}),
    }} : {}),
    texts: readTexts(raw.texts),
    art: readArtPlacements(raw.art, art, issues, where),
    particles: oneOf(raw.particles, PARTICLES, 'none'),
    transition: oneOf(raw.transition, TRANSITIONS, 'fade'),
  };
};

/** Facts that must be on screen in an event scene, whatever the AI wrote. */
const REQUIRED_EVENT_FACTS: {key: keyof FactEvent; placeholder: string; role: TextRole}[] = [
  {key: 'name', placeholder: '{{event.name}}', role: 'label'},
  {key: 'date', placeholder: '{{event.date}}', role: 'heading'},
  {key: 'time', placeholder: '{{event.time}}', role: 'body'},
  {key: 'venue', placeholder: '{{event.venue}}', role: 'body'},
];

const ensureFacts = (scene: Scene, event: FactEvent | undefined, issues: string[], where: string): TextBlock[] => {
  const texts = [...scene.texts];
  const mentions = (placeholder: string) => texts.some(t => t.text.replace(/\s+/g, '').includes(placeholder));
  if (scene.kind === 'couple') {
    for (const [key, alt] of [['{{bride}}', '{{brideFirst}}'], ['{{groom}}', '{{groomFirst}}']] as const) {
      if (!mentions(key) && !mentions(alt) && !mentions('{{couple}}')) {
        issues.push(`${where}: added ${key}, which the script left out`);
        texts.push(T(key, 'display', 'blur'));
      }
    }
  }
  if (scene.kind === 'event' && event) {
    for (const fact of REQUIRED_EVENT_FACTS) {
      if (event[fact.key] && !mentions(fact.placeholder)) {
        issues.push(`${where}: added ${fact.placeholder}, which the script left out`);
        texts.push(T(fact.placeholder, fact.role, 'rise'));
      }
    }
  }
  return texts.slice(0, 7);
};

/** Details guests must read at a glance; never set in the calligraphy (script) role. */
const PLAIN_DETAILS = /\{\{\s*(?:event\.)?(?:date|time|venue|city|website)\s*\}\}/;

const plainDetails = (block: TextBlock, issues: string[], where: string): TextBlock => {
  if (block.role !== 'script' || !PLAIN_DETAILS.test(block.text)) return block;
  issues.push(`${where}: "${block.text.slice(0, 40)}" was in the script font; set it in the heading font`);
  return {...block, role: 'heading'};
};

/** The wanted colour if it is readable on `tone`, else the most readable alternative. */
export const readableColor = (color: string, role: TextRole, tone: string, palette: Palette): string => {
  if (contrast(color, tone) >= minContrast(role)) return color;
  const candidates = [palette.ink, palette.surface, palette.highlight, palette.accent, '#FFFFFF', '#141414'];
  return candidates.reduce((best, c) => (contrast(c, tone) > contrast(best, tone) ? c : best), candidates[0]);
};

/**
 * Turns whatever the AI returned into a story that renders: unknown values
 * fall back to safe defaults, missing scenes are filled in, facts the script
 * left out are added, unreadable colours are swapped. `issues` lists every
 * repair, for logging and for the AI's review round.
 */
export const normalizeStory = (raw: unknown, facts: StoryFacts): {story: NormalizedStory; issues: string[]} => {
  const resolved = resolveStory(raw, facts);
  const {palette, fonts, art, concept, plan, issues} = resolved;
  const scenes: NormalizedScene[] = resolved.slots.map(({slot, base, event, blocks}) => {
    const tone = backgroundTone(base.background, palette);
    const filled: NormalizedScene['texts'] = blocks.map(({block, text}) => {
      const wanted = resolveColor(block.color ?? (block.role === 'label' ? 'accent' : 'ink'), palette) ?? palette.ink;
      const color = readableColor(wanted, block.role, tone, palette);
      if (color !== wanted) issues.push(`${slotName(slot)}: "${text.slice(0, 30)}" was hard to read; changed its colour`);
      return {role: block.role, animation: block.animation, text, color};
    });

    const photoUrl = slot.kind === 'couple' ? facts.photos?.couple
      : slot.kind === 'bride' ? facts.photos?.bride
      : slot.kind === 'groom' ? facts.photos?.groom : undefined;
    const photo = hasPhoto(photoUrl) ? (base.photo ?? {frame: 'arch', motion: 'slow-zoom'}) : undefined;

    return {
      ...base,
      kind: slot.kind,
      ...(slot.eventIndex !== undefined ? {eventIndex: slot.eventIndex} : {}),
      start: slot.start,
      seconds: slot.seconds,
      texts: filled,
      photo,
      ...(photo && photoUrl ? {photoUrl} : {}),
      ...(event ? {event} : {}),
      ...(slot.kind === 'schedule' ? {schedule: facts.events.slice(0, MAX_SCHEDULE_EVENTS)} : {}),
      ...(base.background.type === 'image' ? {backgroundUrl: facts.backgrounds?.[base.background.image]} : {}),
    };
  });

  const musicMood = resolved.musicMood;
  return {
    story: {concept, palette, fonts, art, scenes, totalSeconds: plan.totalSeconds, ...(musicMood ? {music: {mood: musicMood}} : {})},
    issues,
  };
};

const slotName = (slot: PlannedScene) => (slot.eventIndex === undefined ? slot.kind : `event ${slot.eventIndex + 1}`);

type ResolvedSlot = {
  slot: PlannedScene;
  base: Scene;
  event?: FactEvent;
  /** The scene's lines that render, each with its filled-in text. */
  blocks: {block: TextBlock; text: string}[];
};

/** The shared first half of normalizeStory: values checked, one scene picked for every slot of the video. */
const resolveStory = (raw: unknown, facts: StoryFacts) => {
  const issues: string[] = [];
  const script = isObject(raw) ? raw : {};
  if (!isObject(raw)) issues.push('script is not an object; used defaults');

  const paletteRaw = isObject(script.palette) ? script.palette : {};
  const palette = {...DEFAULT_PALETTE};
  for (const key of PALETTE_KEYS) {
    const hex = normalizeHex(paletteRaw[key]);
    if (hex) palette[key] = hex;
    else issues.push(`palette.${key} missing or invalid; used default`);
  }

  const fontsRaw = isObject(script.fonts) ? script.fonts : {};
  const fonts = {
    display: oneOf(fontsRaw.display, DISPLAY_FONTS, 'Cormorant Garamond'),
    script: oneOf(fontsRaw.script, SCRIPT_FONTS, 'Great Vibes'),
    body: oneOf(fontsRaw.body, BODY_FONTS, 'Montserrat'),
  };
  for (const key of ['display', 'script', 'body'] as const) {
    if (fontsRaw[key] !== fonts[key]) issues.push(`fonts.${key} "${String(fontsRaw[key] ?? '')}" is not available; used ${fonts[key]}`);
  }

  const art: Record<string, ArtDef> = {};
  if (isObject(script.art)) {
    for (const [id, def] of Object.entries(script.art).slice(0, 10)) {
      if (!/^[a-z0-9-]{1,40}$/.test(id)) {
        issues.push(`art id "${id.slice(0, 40)}" is invalid; skipped`);
        continue;
      }
      const result = sanitizeArt(def);
      issues.push(...result.issues.map(issue => `art "${id}": ${issue}`));
      if (result.art) art[id] = result.art;
    }
  }

  const conceptRaw = isObject(script.concept) ? script.concept : {};
  const concept = {title: str(conceptRaw.title, 80), mood: str(conceptRaw.mood, 120), rationale: str(conceptRaw.rationale, 200)};

  const scripted = (Array.isArray(script.scenes) ? script.scenes : []).slice(0, 16).filter(isObject)
    .map((scene, i) => readScene(scene, facts, art, issues, `scene ${i + 1}`));

  const plan = planStory(facts);
  const slots: ResolvedSlot[] = plan.scenes.map(slot => {
    const where = slotName(slot);
    const match = scripted.find(s => s.kind === slot.kind && s.eventIndex === slot.eventIndex)
      ?? scripted.find(s => s.kind === slot.kind && s.eventIndex === undefined)
      ?? scripted.find(s => s.kind === slot.kind);
    if (!match) issues.push(`${where}: the script has no scene for it; used a default`);
    const base = match ?? {...defaultScene(slot.kind), background: scripted[0]?.background ?? defaultScene(slot.kind).background};
    const event = slot.kind === 'event' ? facts.events[slot.eventIndex ?? 0] : undefined;

    const blocks: ResolvedSlot['blocks'] = [];
    for (const block of ensureFacts(base, event, issues, where).map(b => plainDetails(b, issues, where))) {
      const result = fillText(block.text, facts, event);
      if (!result.ok) {
        issues.push(`${where}: dropped "${block.text.slice(0, 40)}" (${result.reason})`);
        continue;
      }
      blocks.push({block, text: result.text});
    }
    if (!blocks.length) {
      for (const block of DEFAULT_TEXTS[slot.kind]) {
        const result = fillText(block.text, facts, event);
        if (result.ok) blocks.push({block, text: result.text});
      }
    }
    return {slot, base, ...(event ? {event} : {}), blocks};
  });

  const musicMood = isObject(script.music) ? str(script.music.mood, 120) : '';
  return {palette, fonts, art, concept, plan, slots, musicMood, issues};
};

/**
 * The script rewritten with one scene for every slot of the video, in order:
 * a scene the AI meant for every event becomes one scene per event, missing
 * facts are added and lines that can't render are dropped. Placeholders stay,
 * so it still renders from the facts. Each still of the materialized script
 * matches one scene, and each line on a still matches one text of that scene,
 * which is what lets a couple edit a line before the video is rendered.
 * normalizeStory gives the same video for the script and for its materialized form.
 */
export const materializeScript = (raw: unknown, facts: StoryFacts): {script: StoryScript; issues: string[]} => {
  const {palette, fonts, art, concept, slots, musicMood, issues} = resolveStory(raw, facts);
  const scenes: Scene[] = slots.map(({slot, base, blocks}) => {
    const {eventIndex: _ignored, ...rest} = base;
    const photo = base.photo ?? (slot.kind === 'couple' || slot.kind === 'bride' || slot.kind === 'groom' ? {frame: 'arch', motion: 'slow-zoom'} as PhotoSpec : undefined);
    return {
      ...rest,
      kind: slot.kind,
      ...(slot.eventIndex !== undefined ? {eventIndex: slot.eventIndex} : {}),
      ...(photo ? {photo} : {}),
      texts: blocks.map(({block}) => ({...block})),
    };
  });
  return {
    script: {version: 1, concept, palette, fonts, art, scenes, ...(musicMood ? {music: {mood: musicMood}} : {})},
    issues,
  };
};
