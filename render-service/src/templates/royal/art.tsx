// Shared art for the royal templates (Palace Doors, Royal Scroll, Moonlit
// Garden): Mughal arches, palace skyline, gold foil, fireworks, lamps, moon.
// Everything is SVG/CSS and deterministic so parallel render workers agree.
import React from 'react';
import {AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Ogee (pointed, curved) Mughal arch outline in a w×h box. */
export const archPath = (w: number, h: number, x = 0, y = 0) =>
  `M${x} ${y + h} L${x} ${y + h * 0.42} C${x} ${y + h * 0.2} ${x + w * 0.32} ${y + h * 0.12} ${x + w * 0.5} ${y} ` +
  `C${x + w * 0.68} ${y + h * 0.12} ${x + w} ${y + h * 0.2} ${x + w} ${y + h * 0.42} L${x + w} ${y + h} Z`;

/** CSS clip-path for content shaped like an arch. */
export const archClip = (w: number, h: number) => `path('${archPath(w, h)}')`;

/** An arch outline; `draw` 0–1 traces the stroke in. */
export const ArchOutline: React.FC<{w: number; h: number; color: string; width?: number; draw?: number; fill?: string; style?: React.CSSProperties}> = ({w, h, color, width = 4, draw = 1, fill = 'none', style}) => (
  <svg width={w + width * 2} height={h + width * 2} style={{overflow: 'visible', ...style}}>
    <path d={archPath(w, h, width, width)} fill={fill} stroke={color} strokeWidth={width} pathLength={1} strokeDasharray={draw < 1 ? `${draw} 1` : undefined} />
  </svg>
);

/** Palace silhouette (onion dome, side domes, minarets), 1080 wide. */
export const Skyline: React.FC<{color: string; base: number; opacity?: number; style?: React.CSSProperties}> = ({color, base, opacity = 1, style}) => {
  const y = base;
  const dome = (cx: number, w: number, h: number, top: number) =>
    `M${cx - w / 2} ${top} C${cx - w / 2} ${top - h * 0.55} ${cx - w * 0.05} ${top - h * 0.7} ${cx} ${top - h} C${cx + w * 0.05} ${top - h * 0.7} ${cx + w / 2} ${top - h * 0.55} ${cx + w / 2} ${top} Z`;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity, ...style}}>
      <g fill={color}>
        <rect x={150} y={y - 170} width={780} height={1920 - y + 170} />
        <path d={dome(540, 330, 330, y - 170)} />
        <rect x={534} y={y - 540} width={12} height={50} />
        <path d={dome(260, 170, 150, y - 170)} />
        <path d={dome(820, 170, 150, y - 170)} />
        {[70, 1010].map((x) => (
          <g key={x}>
            <rect x={x - 22} y={y - 520} width={44} height={1920 - y + 520} />
            <path d={dome(x, 64, 70, y - 520)} />
            <rect x={x - 32} y={y - 360} width={64} height={12} />
          </g>
        ))}
        {[330, 450, 630, 750].map((x) => <path key={x} d={archPath(70, 120, x - 35, y - 140)} fill="rgba(255,214,140,.55)" />)}
      </g>
    </svg>
  );
};

/** Gold-foil fill for text; `shift` moves the highlight (pass frame-based value for shimmer). */
export const foil = (shift = 0): React.CSSProperties => ({
  backgroundImage: 'linear-gradient(100deg, #9C7428 0%, #F7E4A6 22%, #C9A04B 40%, #FFF3C8 52%, #A57B2E 70%, #F0D58C 88%, #9C7428 100%)',
  backgroundSize: '300% 100%',
  backgroundPosition: `${(shift % 300) - 100}% 50%`,
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
});

/** A slowly turning mandala of petals and rings. */
export const Mandala: React.FC<{size: number; color: string; opacity?: number; petals?: number}> = ({size, color, opacity = 0.35, petals = 20}) => {
  const frame = useCurrentFrame();
  const r = size / 2;
  return (
    <svg width={size} height={size} style={{opacity, transform: `rotate(${frame * 0.12}deg)`}}>
      <g fill="none" stroke={color} strokeWidth={2}>
        {[1, 0.74, 0.5, 0.28].map((k) => <circle key={k} cx={r} cy={r} r={r * k - 2} />)}
        {Array.from({length: petals}).map((_, i) => <ellipse key={i} cx={r} cy={r * 0.26} rx={r * 0.07} ry={r * 0.22} transform={`rotate(${(360 / petals) * i} ${r} ${r})`} />)}
        {Array.from({length: petals / 2}).map((_, i) => <ellipse key={`b${i}`} cx={r} cy={r * 0.56} rx={r * 0.06} ry={r * 0.14} transform={`rotate(${(720 / petals) * i + 9} ${r} ${r})`} />)}
      </g>
    </svg>
  );
};

/** One firework fired at `at`: rays shoot out, then sparks fall and fade. */
export const Firework: React.FC<{at: number; x: number; y: number; r: number; color: string; seed: string}> = ({at, x, y, r, color, seed}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = (frame - at) / fps;
  if (t < 0 || t > 2.2) return null;
  const grow = interpolate(t, [0, 0.45], [0, 1], {...clamp, easing: (v) => 1 - (1 - v) ** 3});
  const fade = interpolate(t, [0.9, 2.2], [1, 0], clamp);
  const rays = 22;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: fade}}>
      {Array.from({length: rays}).map((_, i) => {
        const a = (Math.PI * 2 * i) / rays + random(`${seed}-a${i}`) * 0.2;
        const len = r * (0.75 + random(`${seed}-l${i}`) * 0.35) * grow;
        const drop = 60 * t * t;
        const x2 = x + Math.cos(a) * len;
        const y2 = y + Math.sin(a) * len + drop;
        return (
          <g key={i}>
            <line x1={x + Math.cos(a) * len * 0.45} y1={y + Math.sin(a) * len * 0.45 + drop * 0.5} x2={x2} y2={y2} stroke={color} strokeWidth={4} strokeLinecap="round" opacity={0.85} />
            <circle cx={x2} cy={y2} r={5} fill="#FFF6DA" />
          </g>
        );
      })}
    </svg>
  );
};

/** A small oil lamp with a flickering flame. */
export const Diya: React.FC<{x: number; y: number; scale?: number; seed: string}> = ({x, y, scale = 1, seed}) => {
  const frame = useCurrentFrame();
  const flicker = 0.85 + 0.15 * Math.sin(frame * 0.6 + random(seed) * 10) * Math.sin(frame * 0.23);
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `scale(${scale})`, transformOrigin: 'center bottom'}}>
      <div style={{position: 'absolute', left: 22, top: -46, width: 26, height: 44 * flicker, borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%', background: 'radial-gradient(circle at 50% 70%, #FFF6C8 0%, #FFC860 45%, #FF8A2A 100%)', boxShadow: `0 0 ${50 * flicker}px ${22 * flicker}px rgba(255,180,80,.45)`}} />
      <div style={{width: 70, height: 26, borderRadius: '0 0 40px 40px', background: 'linear-gradient(180deg, #D89A4A, #8A5420)'}} />
    </div>
  );
};

/** A hanging/floating lantern; `lit` 0–1 fades its glow in. */
export const Lantern: React.FC<{lit: number; size?: number; style?: React.CSSProperties}> = ({lit, size = 110, style}) => (
  <div style={{width: size, height: size * 1.35, borderRadius: `${size * 0.25}px ${size * 0.25}px ${size * 0.32}px ${size * 0.32}px`, border: '4px solid #C9A15B', background: `linear-gradient(180deg, rgba(255,214,128,${0.25 + 0.75 * lit}), rgba(255,170,80,${0.2 + 0.8 * lit}))`, boxShadow: lit > 0.05 ? `0 0 ${70 * lit}px ${26 * lit}px rgba(255,190,100,${0.45 * lit})` : 'none', ...style}}>
    <div style={{margin: `${size * 0.2}px auto 0`, width: size * 0.5, height: size * 0.75, borderRadius: size, border: '2px solid rgba(140,90,30,.45)'}} />
  </div>
);

export const Moon: React.FC<{x: number; y: number; r: number}> = ({x, y, r}) => (
  <div style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', background: 'radial-gradient(circle at 40% 38%, #FFFDF0, #F4E2A6 70%, #E8CF88)', boxShadow: `0 0 ${r}px ${r * 0.4}px rgba(255,236,180,.35)`}} />
);

/** Small gold line icons for common wedding events, matched by name. */
export const EventIcon: React.FC<{name: string; color: string; size?: number}> = ({name, color, size = 70}) => {
  const n = name.toLowerCase();
  const common = {fill: 'none', stroke: color, strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  let body: React.ReactNode;
  if (/mehndi|mehendi|henna/.test(n)) body = <path {...common} d="M24 46c0-10 4-16 8-24 4 8 8 14 8 24a8 8 0 0 1-16 0zM32 22v-10M20 30c-6-2-9-7-9-13 6 0 10 4 11 9M44 30c6-2 9-7 9-13-6 0-10 4-11 9" />;
  else if (/sangeet|music|dance|garba/.test(n)) body = <path {...common} d="M24 46a6 6 0 1 1-6-6h6V14l22-4v30a6 6 0 1 1-6-6h6M24 20l22-4" />;
  else if (/haldi/.test(n)) body = <g {...common}><circle cx="32" cy="32" r="8" />{Array.from({length: 8}).map((_, i) => <ellipse key={i} cx="32" cy="16" rx="5" ry="8" transform={`rotate(${i * 45} 32 32)`} />)}</g>;
  else if (/reception|walima|valima|party|dinner/.test(n)) body = <path {...common} d="M20 12h12l-2 16a4 4 0 0 1-8 0zM26 32v18M20 50h12M38 16h12l-2 14a4 4 0 0 1-8 0zM44 34v16M38 50h12" />;
  else if (/baraat/.test(n)) body = <path {...common} d="M12 44l8-14 10-4 8-10 6 2-2 8 10 4-2 6-10-2-6 10H22l-4 8M44 18l4-6" />;
  else if (/wedding|nikah|pheras|ceremony|shaadi|vivah|vows/.test(n)) body = <g {...common}><circle cx="25" cy="36" r="12" /><circle cx="39" cy="36" r="12" /><path d="M28 16l4-5 4 5-4 6z" /></g>;
  else body = <path {...common} d="M32 12l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z" />;
  return <svg width={size} height={size} viewBox="0 0 64 64">{body}</svg>;
};

/** Twinkling star field for night skies. */
export const Stars: React.FC<{count?: number; seed: string; height?: number}> = ({count = 90, seed, height = 1100}) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      {Array.from({length: count}).map((_, i) => {
        const s = 2 + random(`${seed}-s${i}`) * 4;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(frame * (0.03 + random(`${seed}-f${i}`) * 0.06) + i));
        return <div key={i} style={{position: 'absolute', left: random(`${seed}-x${i}`) * 1080, top: random(`${seed}-y${i}`) * height, width: s, height: s, borderRadius: '50%', background: '#FFFFFF', opacity: tw}} />;
      })}
    </AbsoluteFill>
  );
};

const place = (venue: {name: string; city: string}) => [venue.name, venue.city].filter(Boolean).join(', ');
export const venueLine = place;
