// DreamWedds AI Story: one composition that plays any AI-designed scene
// script. The design (palette, fonts, art, layout, motion, copy) comes from the
// script; the facts and the timing come from the couple's data. See story.ts.
import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import type {WeddingProps} from '../../types';
import {KineticText} from '../../motion/kit';
import type {ArtDef, ArtNode} from './art';
import {useStoryFont} from './fonts';
import {
  BRAND_SECONDS, OVERLAP_SECONDS, backgroundTone, normalizeStory, readableColor, resolveColor,
  type ArtPlacement, type Background, type FactEvent, type FactPhoto, type NormalizedScene, type NormalizedStory, type Palette, type StoryFacts, type TextRole,
} from './story';
import {AI_STORY_SAMPLES} from './samples';

export type AiStoryInput = {facts: StoryFacts; script: unknown};
export type AiStoryProps = WeddingProps & {aiStory?: AiStoryInput | null};

const W = 1080;
const H = 1920;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

/** Photo links must be web URLs, or a bundled sample for previews. */
const photoSrc = (url?: string) => {
  if (!url) return undefined;
  if (url.startsWith('static:ai-story-samples/')) return staticFile(url.slice('static:'.length));
  return /^https?:\/\//i.test(url) ? url : undefined;
};

type Fonts = {display: string; script: string; body: string};

// ───────────────────────── background ─────────────────────────

const BackgroundView: React.FC<{bg: Background; palette: Palette; url?: string; seconds: number}> = ({bg, palette, url, seconds}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const c = (ref: string) => resolveColor(ref, palette) ?? palette.background;
  if (bg.type === 'image' && url) {
    const zoom = interpolate(frame, [0, seconds * fps], [1.04, 1.12], clamp);
    return <AbsoluteFill>
      <Img src={url} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})`}} />
      <AbsoluteFill style={{background: c(bg.tint), opacity: bg.tintOpacity}} />
    </AbsoluteFill>;
  }
  const drift = Math.sin(frame / 90) * 6;
  const background = bg.type === 'solid' ? c(bg.color)
    : bg.type === 'linear' ? `linear-gradient(${bg.angle + drift}deg, ${bg.colors.map(c).join(', ')})`
    : bg.type === 'radial' ? `radial-gradient(ellipse at 50% ${bg.at === 'top' ? 20 : bg.at === 'bottom' ? 80 : 45 + drift}%, ${bg.colors.map(c).join(', ')})`
    : palette.background;
  return <AbsoluteFill style={{background}} />;
};

// ───────────────────────── art ─────────────────────────

const SHAPES = new Set(['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon']);

const renderNode = (node: ArtNode, key: string, palette: Palette, draw: number | null): React.ReactNode => {
  const props: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(node.attrs)) {
    props[name] = (name === 'fill' || name === 'stroke') && typeof value === 'string' && value !== 'none'
      ? (resolveColor(value, palette) ?? 'none') : value;
  }
  if (node.tag === 'g') {
    return <g key={key} {...props}>{(node.children ?? []).map((child, i) => renderNode(child, `${key}-${i}`, palette, draw))}</g>;
  }
  if (draw !== null && SHAPES.has(node.tag)) {
    // Stroke draws on first, fill follows.
    props.pathLength = 1;
    props.strokeDasharray = 1;
    props.strokeDashoffset = 1 - Math.min(1, draw * 1.25);
    const fillOpacity = typeof props.fillOpacity === 'number' ? props.fillOpacity : 1;
    props.fillOpacity = fillOpacity * interpolate(draw, [0.55, 1], [0, 1], clamp);
  }
  return React.createElement(node.tag, {key, ...props});
};

const ANCHOR_POS: Record<ArtPlacement['anchor'], (w: number, h: number) => {left: number; top: number}> = {
  'top-left': () => ({left: 0, top: 0}),
  'top-right': (w) => ({left: W - w, top: 0}),
  'bottom-left': (_, h) => ({left: 0, top: H - h}),
  'bottom-right': (w, h) => ({left: W - w, top: H - h}),
  top: (w) => ({left: (W - w) / 2, top: 0}),
  bottom: (w, h) => ({left: (W - w) / 2, top: H - h}),
  left: (_, h) => ({left: 0, top: (H - h) / 2}),
  right: (w, h) => ({left: W - w, top: (H - h) / 2}),
  center: (w, h) => ({left: (W - w) / 2, top: (H - h) / 2}),
  full: () => ({left: 0, top: 0}),
};

const ArtView: React.FC<{placement: ArtPlacement; def: ArtDef; palette: Palette; index: number}> = ({placement, def, palette, index}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const [vx, vy, vw, vh] = def.viewBox;
  const full = placement.anchor === 'full';
  const width = full ? W : placement.size * W;
  const height = full ? H : width * (vh / vw);
  const {left, top} = ANCHOR_POS[placement.anchor](width, height);
  const local = frame - 4 - index * 5;
  const appear = interpolate(local, [0, fps * 0.7], [0, 1], {...clamp, easing: easeOut});
  const t = frame / fps;
  const m = placement.motion;
  const draw = m === 'draw' ? interpolate(local, [0, fps * 1.8], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)}) : null;
  const scale = (m === 'grow' ? 0.7 + 0.3 * spring({frame: local, fps, config: {damping: 16, stiffness: 70}}) : 1)
    * (m === 'pulse' ? 1 + Math.sin(t * 2.4) * 0.025 : 1);
  const rotate = placement.rotate + (m === 'sway' ? Math.sin(t * 1.3 + index) * 3 : 0) + (m === 'spin' ? t * 12 : 0);
  const lift = m === 'float' ? Math.sin(t * 1.5 + index) * 12 : 0;
  const flip = `scale(${placement.flipX ? -1 : 1}, ${placement.flipY ? -1 : 1})`;
  const origin = placement.anchor.includes('left') ? '0%' : placement.anchor.includes('right') ? '100%' : '50%';
  const originY = placement.anchor.startsWith('top') ? '0%' : placement.anchor.startsWith('bottom') ? '100%' : '50%';
  return <div style={{
    position: 'absolute', left, top, width, height,
    opacity: placement.opacity * (draw === null ? appear : Math.min(1, appear * 2)),
    transform: `translateY(${lift}px) rotate(${rotate}deg) scale(${scale})`,
    transformOrigin: `${origin} ${originY}`,
  }}>
    <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} width={width} height={height} preserveAspectRatio={full ? 'xMidYMid slice' : 'xMidYMid meet'} fill="none"
      style={{transform: flip, transformOrigin: '50% 50%'}}>
      {def.nodes.map((node, i) => renderNode(node, `n${i}`, palette, draw))}
    </svg>
  </div>;
};

// ───────────────────────── particles ─────────────────────────

const Particles: React.FC<{kind: NormalizedScene['particles']; palette: Palette; seed: string}> = ({kind, palette, seed}) => {
  const frame = useCurrentFrame();
  if (kind === 'none') return null;
  const count = kind === 'bokeh' ? 12 : kind === 'lanterns' ? 14 : 26;
  return <AbsoluteFill style={{pointerEvents: 'none'}}>
    {Array.from({length: count}, (_, i) => {
      const r = (k: string) => random(`${seed}-${kind}-${i}-${k}`);
      const x = r('x') * W;
      const speed = 0.6 + r('s') * 1.4;
      const size = r('z');
      const sway = Math.sin(frame / (30 + r('w') * 40) + i) * 30;
      if (kind === 'lanterns') {
        const y = H + 120 - ((frame * speed * 0.9 + r('y') * (H + 240)) % (H + 240));
        const w = 26 + size * 26;
        return <div key={i} style={{position: 'absolute', left: x + sway * 0.5, top: y, width: w, height: w * 1.35, borderRadius: '40% 40% 30% 30%',
          background: `radial-gradient(circle at 50% 60%, #FFE3A3, ${palette.accent} 70%)`, opacity: 0.55 + size * 0.35, boxShadow: `0 0 ${24 + size * 30}px ${palette.accent}`}} />;
      }
      if (kind === 'bokeh') {
        const y = (r('y') * H + Math.sin(frame / 80 + i) * 40);
        const d = 80 + size * 160;
        return <div key={i} style={{position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: '50%',
          background: `radial-gradient(circle, ${palette.highlight}55, transparent 70%)`, opacity: 0.6}} />;
      }
      const fall = kind === 'snow' ? 0.8 : kind === 'sparkles' ? 0 : 1.6;
      const y = kind === 'sparkles' ? r('y') * H : ((frame * speed * fall * 2 + r('y') * (H + 200)) % (H + 200)) - 100;
      if (kind === 'sparkles') {
        const twinkle = 0.25 + 0.75 * Math.abs(Math.sin(frame / (12 + r('t') * 20) + i));
        const d = 4 + size * 8;
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: d, height: d, borderRadius: '50%', background: palette.surface,
          opacity: twinkle * 0.85, boxShadow: `0 0 ${10 + size * 12}px ${palette.accent}`}} />;
      }
      if (kind === 'snow') {
        const d = 5 + size * 9;
        return <div key={i} style={{position: 'absolute', left: x + sway, top: y, width: d, height: d, borderRadius: '50%', background: '#FFFFFF', opacity: 0.55 + size * 0.4}} />;
      }
      const spin = frame * (2 + r('r') * 4) * (i % 2 ? 1 : -1);
      if (kind === 'confetti') {
        const colors = [palette.accent, palette.highlight, palette.surface];
        return <div key={i} style={{position: 'absolute', left: x + sway, top: y, width: 12 + size * 10, height: 7 + size * 5, background: colors[i % 3],
          transform: `rotate(${spin}deg)`, opacity: 0.85}} />;
      }
      // petals
      return <div key={i} style={{position: 'absolute', left: x + sway, top: y, width: 22 + size * 18, height: 16 + size * 12, borderRadius: '85% 0 85% 0',
        background: `linear-gradient(135deg, ${palette.highlight}, ${palette.accent})`, transform: `rotate(${spin}deg)`, opacity: 0.55 + size * 0.35}} />;
    })}
  </AbsoluteFill>;
};

// ───────────────────────── photo ─────────────────────────

const PhotoView: React.FC<{scene: NormalizedScene; photo: FactPhoto; palette: Palette; tone: string; compact: boolean}> = ({scene, photo, palette, tone, compact}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const spec = scene.photo!;
  const src = photoSrc(photo.url);
  if (!src) return null;
  const k = compact ? 0.82 : 1;
  const sizes: Record<string, [number, number, string]> = {
    arch: [640, 820, '320px 320px 22px 22px'],
    circle: [640, 640, '50%'],
    oval: [600, 800, '50%'],
    rounded: [700, 860, '44px'],
    polaroid: [620, 700, '4px'],
  };
  const progress = frame / Math.max(1, scene.seconds * fps);
  const motion = spec.motion === 'slow-zoom' ? `scale(${1.04 + progress * 0.1})`
    : spec.motion === 'pan-left' ? `scale(1.14) translateX(${4 - progress * 8}%)`
    : spec.motion === 'pan-right' ? `scale(1.14) translateX(${-4 + progress * 8}%)`
    : spec.motion === 'pan-up' ? `scale(1.14) translateY(${4 - progress * 8}%)` : 'scale(1.02)';
  const position = `${photo.focusX ?? 50}% ${photo.focusY ?? 35}%`;
  const zoom = Math.min(3, Math.max(1, photo.zoom ?? 1));
  const img = <Img src={src} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: position,
    transform: `${motion} scale(${zoom})`, transformOrigin: position}} />;
  if (spec.frame === 'full-bleed') {
    return <AbsoluteFill>
      {img}
      <AbsoluteFill style={{background: `linear-gradient(180deg, transparent 30%, ${tone}EE 78%, ${tone})`}} />
    </AbsoluteFill>;
  }
  const [w, h, radius] = sizes[spec.frame] ?? sizes.arch;
  const enter = spring({frame: frame - 2, fps, config: {damping: 18, stiffness: 80}});
  const border = resolveColor(spec.border ?? 'accent', palette) ?? palette.accent;
  const polaroid = spec.frame === 'polaroid';
  return <div style={{
    width: w * k + (polaroid ? 52 : 0), height: h * k + (polaroid ? 140 : 0), flexShrink: 0,
    padding: polaroid ? '26px 26px 114px' : 0, background: polaroid ? '#FFFDF8' : 'transparent',
    borderRadius: radius, overflow: polaroid ? 'visible' : 'hidden',
    boxShadow: polaroid ? '0 30px 60px rgba(0,0,0,.35)' : `0 0 0 6px ${border}, 0 0 0 18px ${tone}, 0 0 0 20px ${border}88, 0 30px 70px rgba(0,0,0,.35)`,
    transform: `scale(${0.9 + 0.1 * enter}) rotate(${polaroid ? -3 : 0}deg)`, opacity: Math.min(1, enter * 1.4),
  }}>
    <div style={{width: '100%', height: '100%', overflow: 'hidden', borderRadius: polaroid ? 2 : radius}}>{img}</div>
  </div>;
};

// ───────────────────────── text ─────────────────────────

const ROLE: Record<TextRole, {font: keyof Fonts; base: number; min: number; em: number; lines: number; lh: number; weight: number}> = {
  display: {font: 'display', base: 144, min: 64, em: 0.5, lines: 2, lh: 1.05, weight: 500},
  script: {font: 'script', base: 156, min: 64, em: 0.4, lines: 2, lh: 1.15, weight: 400},
  heading: {font: 'display', base: 94, min: 48, em: 0.5, lines: 3, lh: 1.15, weight: 500},
  body: {font: 'body', base: 50, min: 34, em: 0.52, lines: 3, lh: 1.35, weight: 400},
  label: {font: 'body', base: 34, min: 28, em: 0.95, lines: 2, lh: 1.4, weight: 600},
};
const TEXT_WIDTH = 880;

/** Largest size (up to the role's base) at which the text fits its line budget. */
export const fitSize = (text: string, role: TextRole) => {
  const r = ROLE[role];
  const longestWord = Math.max(...text.split(/\s+/).map(word => word.length), 1);
  const byLines = (r.lines * TEXT_WIDTH) / (Math.max(text.length, 1) * r.em);
  const byWord = TEXT_WIDTH / (longestWord * r.em);
  // A single long word (a link, a long name) may go below the role's minimum
  // rather than break mid-word; 24px is the floor.
  return Math.round(Math.max(Math.min(r.min, byWord, r.base), 24, Math.min(r.base, byLines, byWord)));
};

const TextView: React.FC<{text: NormalizedScene['texts'][number]; fonts: Fonts; delay: number; settled?: boolean}> = ({text, fonts, delay, settled}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const r = ROLE[text.role];
  const style: React.CSSProperties = {
    fontFamily: fonts[r.font], fontSize: fitSize(text.text, text.role), lineHeight: r.lh, fontWeight: r.weight, color: text.color,
    textAlign: 'center', maxWidth: TEXT_WIDTH, textWrap: 'balance' as React.CSSProperties['textWrap'],
    ...(text.role === 'label' ? {textTransform: 'uppercase', letterSpacing: '0.3em'} : {}),
  };
  // The first scene is the video's thumbnail: its text is already in place at frame 0.
  if (settled) return <div style={style}>{text.text}</div>;
  if (text.animation === 'fade') {
    const o = interpolate(frame - delay, [0, fps * 0.7], [0, 1], {...clamp, easing: easeOut});
    return <div style={{...style, opacity: o, transform: `translateY(${(1 - o) * 14}px)`}}>{text.text}</div>;
  }
  return <KineticText text={text.text} start={delay} stagger={text.animation === 'letters' ? 2 : 4} motion={text.animation} style={style} />;
};

const ScheduleView: React.FC<{scene: NormalizedScene; fonts: Fonts; palette: Palette; tone: string; delay: number}> = ({scene, fonts, palette, tone, delay}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const events = scene.schedule ?? [];
  const nameColor = readableColor(palette.accent, 'label', tone, palette);
  const lineColor = readableColor(palette.ink, 'body', tone, palette);
  const place = (event: FactEvent) => [event.venue, event.city].filter(Boolean).join(', ');
  // Venues are facts too: each event shows its own when they differ; a shared
  // one is shown once at the end unless the scene's own text already names it.
  const shared = events.every(event => place(event) === place(events[0]));
  const sharedPlace = shared && place(events[0]) && !scene.texts.some(t => events[0].venue && t.text.includes(events[0].venue)) ? place(events[0]) : '';
  const compact = events.length > 6 || (!shared && events.length > 4);
  return <div style={{display: 'flex', flexDirection: 'column', gap: compact ? 20 : 32, marginTop: 30, width: TEXT_WIDTH}}>
    {events.map((event, i) => {
      const o = interpolate(frame - delay - i * 6, [0, fps * 0.6], [0, 1], {...clamp, easing: easeOut});
      return <div key={i} style={{opacity: o, transform: `translateY(${(1 - o) * 16}px)`, textAlign: 'center'}}>
        <div style={{fontFamily: fonts.body, fontWeight: 600, fontSize: compact ? 26 : 30, letterSpacing: '0.24em', textTransform: 'uppercase', color: nameColor}}>{event.name}</div>
        <div style={{fontFamily: fonts.display, fontSize: compact ? 36 : 44, color: lineColor, marginTop: 6}}>
          {[event.date, event.time].filter(Boolean).join(' · ')}
        </div>
        {!shared && place(event) ? <div style={{fontFamily: fonts.body, fontSize: compact ? 26 : 30, color: lineColor, opacity: 0.85, marginTop: 4}}>{place(event)}</div> : null}
      </div>;
    })}
    {sharedPlace ? <div style={{fontFamily: fonts.body, fontSize: 32, color: lineColor, textAlign: 'center', marginTop: 8,
      opacity: interpolate(frame - delay - events.length * 6, [0, fps * 0.6], [0, 1], clamp)}}>{sharedPlace}</div> : null}
  </div>;
};

// ───────────────────────── scene ─────────────────────────

const SceneView: React.FC<{scene: NormalizedScene; story: NormalizedStory; fonts: Fonts; first: boolean}> = ({scene, story, fonts, first}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {palette} = story;
  const tone = backgroundTone(scene.background, palette);
  const p = first ? 1 : interpolate(frame, [0, OVERLAP_SECONDS * fps], [0, 1], {...clamp, easing: easeOut});
  const enter: React.CSSProperties =
    scene.transition === 'slide-up' ? {transform: `translateY(${(1 - p) * 100}%)`}
    : scene.transition === 'zoom' ? {opacity: p, transform: `scale(${1.12 - 0.12 * p})`}
    : scene.transition === 'wipe' ? {clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`}
    : scene.transition === 'iris' ? {clipPath: `circle(${p * 75}% at 50% 50%)`}
    : {opacity: p};
  const fullBleed = scene.photo?.frame === 'full-bleed' && scene.photoUrl;
  const framed = scene.photo && scene.photoUrl && !fullBleed;
  const layout = fullBleed && scene.layout === 'center' ? 'lower' : scene.layout;
  const justify = layout === 'upper' ? 'flex-start' : layout === 'lower' ? 'flex-end' : 'center';
  const start = first ? 8 : Math.round(OVERLAP_SECONDS * fps * 0.6);
  const textStart = start + (framed ? 12 : 0);
  const art = (front: boolean) => scene.art.map((placement, i) => placement.front === front && story.art[placement.art]
    ? <ArtView key={`${front}-${i}`} placement={placement} def={story.art[placement.art]} palette={palette} index={i} /> : null);
  return <AbsoluteFill style={{...enter, overflow: 'hidden'}}>
    <BackgroundView bg={scene.background} palette={palette} url={scene.backgroundUrl} seconds={scene.seconds} />
    {fullBleed ? <PhotoView scene={scene} photo={scene.photoUrl!} palette={palette} tone={tone} compact={false} /> : null}
    {art(false)}
    <Particles kind={scene.particles} palette={palette} seed={`${scene.kind}-${scene.eventIndex ?? 0}`} />
    <AbsoluteFill style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: justify,
      padding: `${layout === 'upper' ? 230 : 160}px 100px ${layout === 'lower' ? 230 : 160}px`, gap: 18}}>
      {framed ? <div style={{marginBottom: 46}}><PhotoView scene={scene} photo={scene.photoUrl!} palette={palette} tone={tone} compact={scene.texts.length > 2} /></div> : null}
      {scene.texts.map((text, i) => <TextView key={i} text={text} fonts={fonts} delay={textStart + i * 7} settled={first} />)}
      {scene.kind === 'schedule' ? <ScheduleView scene={scene} fonts={fonts} palette={palette} tone={tone} delay={textStart + scene.texts.length * 7} /> : null}
    </AbsoluteFill>
    {art(true)}
  </AbsoluteFill>;
};

// ───────────────────────── composition ─────────────────────────

export const resolveAiStory = (props: AiStoryProps) => {
  const input = props.aiStory && typeof props.aiStory === 'object' && props.aiStory.facts ? props.aiStory : AI_STORY_SAMPLES[0].input;
  return normalizeStory(input.script, input.facts);
};

export const AiStory: React.FC<AiStoryProps> = (props) => {
  const {fps, durationInFrames} = useVideoConfig();
  const {story} = useMemo(() => resolveAiStory(props), [props]);
  const fonts: Fonts = {
    display: useStoryFont(story.fonts.display, 'Georgia, serif'),
    script: useStoryFont(story.fonts.script, 'cursive'),
    body: useStoryFont(story.fonts.body, 'Arial, sans-serif'),
  };
  const last = story.scenes.length - 1;
  const fadeOut = durationInFrames - Math.round(fps * (BRAND_SECONDS + 1.5));
  return <AbsoluteFill style={{background: story.palette.background}}>
    {story.scenes.map((scene, i) => {
      const from = Math.round(scene.start * fps);
      const length = i === last ? durationInFrames - from : Math.round((scene.seconds + OVERLAP_SECONDS) * fps);
      return <Sequence key={i} from={from} durationInFrames={length} name={`${scene.kind}${scene.eventIndex !== undefined ? ` ${scene.eventIndex + 1}` : ''}`}>
        <SceneView scene={scene} story={story} fonts={fonts} first={i === 0} />
      </Sequence>;
    })}
    {props.musicUrl ? <Audio src={props.musicUrl} volume={(f) => interpolate(f, [0, fps, fadeOut, durationInFrames - fps * BRAND_SECONDS], [0, 0.9, 0.9, 0], clamp)} /> : null}
  </AbsoluteFill>;
};
