// Shared motion pieces for templates: kinetic text, motion captions, scene
// transitions, light leaks, particles and photo motion. All timing is in
// frames relative to the enclosing <Sequence>, and every effect is
// deterministic (seeded randomness) so parallel render workers agree.
import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
// `blur(0px)` still costs a compositing layer per element, so only emit a
// filter while something is visibly blurred. This roughly halves render time.
const blur = (px: number) => (px > 0.4 ? `blur(${px.toFixed(1)}px)` : 'none');
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

// ───────────────────────── text ─────────────────────────

export type TextMotion = 'rise' | 'blur' | 'pop' | 'letters';

/**
 * Text that animates in word by word (or letter by letter). `start` is the
 * frame the first unit begins; `stagger` the frames between units.
 */
export const KineticText: React.FC<{
  text: string;
  start?: number;
  stagger?: number;
  motion?: TextMotion;
  style?: React.CSSProperties;
  /** Extra style for each word/letter (e.g. a gold-foil gradient per letter). */
  unitStyle?: (index: number) => React.CSSProperties;
}> = ({text, start = 0, stagger = 4, motion = 'rise', style, unitStyle}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const units = motion === 'letters' ? Array.from(text) : text.split(/(\s+)/);
  let index = 0;
  return (
    <div style={style}>
      {units.map((unit, i) => {
        if (/^\s+$/.test(unit)) return <span key={i} style={{whiteSpace: 'pre'}}>{unit}</span>;
        const local = frame - start - index * stagger;
        index++;
        const t = interpolate(local, [0, fps * 0.55], [0, 1], {...clamp, easing: easeOut});
        let transform = '';
        let filter = 'none';
        if (motion === 'rise') transform = `translateY(${(1 - t) * 0.45}em)`;
        if (motion === 'blur') { transform = `translateY(${(1 - t) * 0.18}em) scale(${1.06 - 0.06 * t})`; filter = blur((1 - t) * 14); }
        if (motion === 'letters') { transform = `translateY(${(1 - t) * 0.6}em) rotate(${(1 - t) * 8}deg)`; filter = blur((1 - t) * 6); }
        if (motion === 'pop') {
          const s = spring({frame: local, fps, config: {damping: 10, stiffness: 160}});
          transform = `scale(${0.4 + 0.6 * s}) translateY(${(1 - s) * 0.3}em)`;
        }
        const settledUnit = local >= fps * 0.55 && (motion !== 'pop' || local >= fps * 1.2);
        return (
          <span key={i} style={{...unitStyle?.(index - 1), ...(settledUnit ? {display: 'inline-block'} : local < 0 ? {display: 'inline-block', opacity: 0} : {display: 'inline-block', opacity: motion === 'pop' ? Math.min(1, t * 2) : t, transform, filter})}}>
            {unit}
          </span>
        );
      })}
    </div>
  );
};

/**
 * A motion caption: a small label whose letter-spacing settles in while a rule
 * grows out from the centre. Used for scene labels ("Save the date", …).
 */
export const MotionCaption: React.FC<{
  text: string;
  start?: number;
  color: string;
  rule?: string;
  fontFamily: string;
  size?: number;
  style?: React.CSSProperties;
}> = ({text, start = 0, color, rule, fontFamily, size = 26, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = interpolate(frame - start, [0, fps * 0.7], [0, 1], {...clamp, easing: easeOut});
  const line = interpolate(frame - start, [fps * 0.15, fps * 0.9], [0, 1], {...clamp, easing: easeOut});
  return (
    <div style={{textAlign: 'center', ...style}}>
      <div style={{fontFamily, fontSize: size, color, textTransform: 'uppercase', letterSpacing: `${0.55 - 0.18 * t}em`, opacity: t, filter: t > 0 ? blur((1 - t) * 6) : 'none'}}>{text}</div>
      {rule ? <div style={{height: 2, width: 140 * line, background: rule, margin: '22px auto 0', opacity: 0.85}} /> : null}
    </div>
  );
};

// ───────────────────────── scenes ─────────────────────────

export type Enter = 'fade' | 'zoom' | 'wipe' | 'slide' | 'drop';

/** Scene wrapper: an entrance effect, then a short fade/settle out at the end. */
export const Scene: React.FC<{duration: number; enter?: Enter; children: React.ReactNode; last?: boolean}> = ({duration, enter = 'fade', children, last}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const inLen = Math.min(Math.round(fps * 0.55), Math.floor(duration / 2));
  const outLen = last ? Math.min(Math.round(fps * 0.8), Math.floor(duration / 3)) : Math.min(Math.round(fps * 0.3), Math.floor(duration / 4));
  const t = interpolate(frame, [0, inLen], [0, 1], {...clamp, easing: easeOut});
  const out = interpolate(frame, [duration - outLen, duration], [1, 0], clamp);
  let transform = 'none';
  let filter = 'none';
  let clipPath: string | undefined;
  if (enter === 'zoom') { transform = `scale(${1.1 - 0.1 * t})`; filter = blur((1 - t) * 16); }
  if (enter === 'wipe') clipPath = `circle(${t * 120}% at 50% 50%)`;
  if (enter === 'slide') transform = `translateY(${(1 - t) * 140}px)`;
  if (enter === 'drop') transform = `translateY(${(1 - t) * -160}px) rotate(${(1 - t) * -4}deg)`;
  const exitScale = 1 - (1 - out) * 0.03;
  const settled = t >= 1 && out >= 1;
  return (
    <AbsoluteFill style={settled ? undefined : {opacity: (enter === 'wipe' ? 1 : t) * out, transform: `${transform} scale(${exitScale})`, filter, clipPath: t >= 1 ? undefined : clipPath}}>
      {children}
    </AbsoluteFill>
  );
};

/** A warm flash of light around `at`, for scene changes. Screen-blended. */
export const LightLeak: React.FC<{at: number; color: string; strength?: number}> = ({at, color, strength = 0.28}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const o = interpolate(frame, [at - fps * 0.15, at, at + fps * 0.35], [0, strength, 0], clamp);
  if (o <= 0.001) return null;
  const x = 20 + random(`leak-${at}`) * 60;
  return <AbsoluteFill style={{pointerEvents: 'none', opacity: o, background: `radial-gradient(ellipse 60% 45% at ${x}% 38%, ${color} 0%, transparent 65%), linear-gradient(120deg, transparent 35%, ${color}44 50%, transparent 65%)`}} />;
};

// ───────────────────────── particles ─────────────────────────

/** Twinkling sparkles that brighten on the beat (`pulse` 0–1). */
export const Sparkles: React.FC<{count?: number; color: string; seed: string; pulse?: number}> = ({count = 28, color, seed, pulse = 0}) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {Array.from({length: count}).map((_, i) => {
        const size = 4 + random(`${seed}-s-${i}`) * 10;
        const twinkle = 0.5 + 0.5 * Math.sin(frame * (0.05 + random(`${seed}-f-${i}`) * 0.08) + i * 1.7);
        const o = Math.min(1, (0.15 + 0.6 * twinkle) * (0.75 + 0.5 * pulse));
        const y = (random(`${seed}-y-${i}`) * 1920 - frame * (0.2 + random(`${seed}-v-${i}`) * 0.5) + 1920 * 2) % 1980 - 30;
        const glow = size * (2.4 + 1.2 * pulse);
        return <div key={i} style={{position: 'absolute', left: random(`${seed}-x-${i}`) * 1080 - glow / 2, top: y - glow / 2, width: glow, height: glow, opacity: o, background: `radial-gradient(circle, ${color} 0%, ${color} ${Math.round(100 * size / glow / 2)}%, transparent 70%)`, borderRadius: '50%'}} />;
      })}
    </AbsoluteFill>
  );
};

/** Petals drifting down and swaying. */
export const Petals: React.FC<{count?: number; colors: string[]; seed: string}> = ({count = 16, colors, seed}) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {Array.from({length: count}).map((_, i) => {
        const speed = 1.1 + random(`${seed}-v-${i}`) * 1.6;
        const y = (random(`${seed}-y-${i}`) * 2100 + frame * speed) % 2100 - 90;
        const x = random(`${seed}-x-${i}`) * 1080 + Math.sin(frame * 0.03 + i) * 46;
        const w = 22 + random(`${seed}-w-${i}`) * 22;
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: w, height: w * 0.62, borderRadius: '70% 0 70% 0', background: colors[i % colors.length], opacity: 0.55 + random(`${seed}-o-${i}`) * 0.35, transform: `rotate(${frame * (0.6 + (i % 3) * 0.4) + i * 40}deg)`}} />;
      })}
    </AbsoluteFill>
  );
};

/** A burst of confetti fired at `at`, falling under gravity. */
export const ConfettiBurst: React.FC<{at: number; colors: string[]; seed: string; count?: number; x?: number; y?: number}> = ({at, colors, seed, count = 70, x = 540, y = 760}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = (frame - at) / fps;
  if (t < 0 || t > 3.2) return null;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {Array.from({length: count}).map((_, i) => {
        const angle = random(`${seed}-a-${i}`) * Math.PI * 2;
        const speed = 700 + random(`${seed}-v-${i}`) * 1100;
        const px = x + Math.cos(angle) * speed * t * 0.75;
        const py = y + Math.sin(angle) * speed * t * 0.75 + 0.5 * 1900 * t * t;
        const w = 12 + random(`${seed}-w-${i}`) * 14;
        return <div key={i} style={{position: 'absolute', left: px, top: py, width: w, height: w * 0.45, borderRadius: 3, background: colors[i % colors.length], opacity: interpolate(t, [2.2, 3.2], [1, 0], clamp), transform: `rotate(${t * (300 + 400 * random(`${seed}-r-${i}`))}deg)`}} />;
      })}
    </AbsoluteFill>
  );
};

// ───────────────────────── photos ─────────────────────────

/**
 * A photo with slow zoom-and-pan. Framed toward the upper middle, where faces
 * usually are, so they aren't cropped out on the 9:16 canvas.
 */
export const KenBurns: React.FC<{src: string; duration: number; seed: string; style?: React.CSSProperties}> = ({src, duration, seed, style}) => {
  const frame = useCurrentFrame();
  const zoomIn = random(`${seed}-z`) > 0.5;
  const from = zoomIn ? 1.04 : 1.16;
  const to = zoomIn ? 1.16 : 1.04;
  const drift = (random(`${seed}-d`) - 0.5) * 50;
  const p = interpolate(frame, [0, duration], [0, 1], clamp);
  return <Img src={src} pauseWhenLoading style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 32%', transform: `scale(${from + (to - from) * p}) translateX(${drift * p}px)`, ...style}} />;
};

/** Splits `duration` frames into one slot per photo, each starting on a beat where possible. */
export const photoSlots = (photos: string[], duration: number, beatFrames: number[], minFrames: number) => {
  const count = Math.max(1, Math.min(photos.length, Math.floor(duration / minFrames)));
  const cuts = [0];
  for (let i = 1; i < count; i++) {
    const target = (i * duration) / count;
    const near = beatFrames.filter((b) => Math.abs(b - target) < minFrames * 0.4).sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0];
    cuts.push(Math.max(cuts[i - 1] + 1, Math.round(near ?? target)));
  }
  cuts.push(duration);
  return Array.from({length: count}, (_, i) => ({src: photos[i], from: cuts[i], duration: Math.max(1, cuts[i + 1] - cuts[i])}));
};

/** Music volume: fade in over a second, out over the last 1.2 s. */
export const musicVolume = (frame: number, durationInFrames: number, fps: number) =>
  interpolate(frame, [0, fps, durationInFrames - fps * 1.2, durationInFrames], [0, 1, 1, 0], clamp);
