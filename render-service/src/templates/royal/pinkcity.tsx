// Royal Palace — "Hathi Pol" (Jaipur Pink City). Rajput art for a Hindu
// wedding: cusped (multifoil) arches, chhatris, caparisoned elephants, Hawa
// Mahal jharokhas, sheesh-mahal mirror work, kalash and rangoli. Shapes are
// authored on a 360×640 grid (one third of the 1080×1920 frame) and drawn in
// a <Stage> that scales them up. Deterministic, so parallel workers agree.
import React from 'react';
import {AbsoluteFill, Img, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadCinzel} from '@remotion/google-fonts/Cinzel';
import {loadFont as loadVibes} from '@remotion/google-fonts/GreatVibes';
import {Head, useAspect} from '../marigold/decor';

export const {fontFamily: cinzel} = loadCinzel();
export const {fontFamily: script} = loadVibes();

export const PC = {
  pink: '#E39880',
  rose: '#F4C2AE',
  sand: '#C96A56',
  ivory: '#FFF8EC',
  wall: '#F7E6D2',
  sindoor: '#B3202E',
  maroon: '#5A0F1E',
  gold: '#D9A94E',
  brown: '#8E3B32',
  ink: '#5A2A20',
};
export const PINK_SKY = `linear-gradient(180deg, ${PC.rose} 0%, ${PC.pink} 55%, #D07A66 100%)`;
export const U = 3; // grid units → frame pixels

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Multifoil Rajput arch: straight jambs and a crown of `lobes` scallops. */
export const cuspedArch = (x: number, y: number, w: number, h: number, lobes = 7, springAt = 0.42) => {
  const cx = x + w / 2;
  const sy = y + h * springAt;
  const rx = w / 2;
  const ry = sy - y;
  const pts = Array.from({length: lobes + 1}, (_, i) => [cx - rx * Math.cos((Math.PI * i) / lobes), sy - ry * Math.sin((Math.PI * i) / lobes)]);
  let d = `M${x} ${y + h}L${x} ${sy}`;
  for (let i = 1; i < pts.length; i++) {
    const r = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * 0.56;
    d += `A${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)}`;
  }
  return `${d}L${x + w} ${y + h}Z`;
};

/** Full-frame SVG drawn on the 360×640 grid. */
export const Stage: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <svg viewBox="0 0 360 640" width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible', ...style}}>{children}</svg>
);

/** Patterns shared by every screen. Render once per scene tree. */
export const PinkCityDefs: React.FC = () => (
  <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden>
    <defs>
      <pattern id="pcMirror" width={14} height={14} patternUnits="userSpaceOnUse">
        <path d="M7 0L14 7L7 14L0 7Z" fill="#F4E9D8" stroke="#C9962E" strokeWidth={0.6} />
        <circle cx={7} cy={7} r={2} fill="#BFD6E6" />
      </pattern>
      <pattern id="pcJaali" width={16} height={16} patternUnits="userSpaceOnUse">
        <path d="M8 0A8 8 0 0 0 16 8A8 8 0 0 0 8 16A8 8 0 0 0 0 8A8 8 0 0 0 8 0Z" fill="none" stroke="#E9C27A" strokeWidth={0.8} />
      </pattern>
    </defs>
  </svg>
);

/** Domed pavilion on pillars with a kalash finial; `s` ≈ width in grid units. */
export const Chhatri: React.FC<{cx: number; base: number; s: number; fill?: string}> = ({cx, base, s, fill = PC.sand}) => (
  <g fill={fill}>
    <rect x={cx - s * 0.6} y={base - s * 0.12} width={s * 1.2} height={s * 0.12} />
    {[-0.42, -0.14, 0.14, 0.42].map((k) => <rect key={k} x={cx + s * k - s * 0.045} y={base - s * 0.62} width={s * 0.09} height={s * 0.5} />)}
    <path d={`M${cx - s * 0.66} ${base - s * 0.6}L${cx + s * 0.66} ${base - s * 0.6}L${cx + s * 0.5} ${base - s * 0.7}L${cx - s * 0.5} ${base - s * 0.7}Z`} />
    <path d={`M${cx - s * 0.46} ${base - s * 0.7}A${s * 0.46} ${s * 0.42} 0 0 1 ${cx + s * 0.46} ${base - s * 0.7}Z`} />
    <rect x={cx - s * 0.02} y={base - s * 1.3} width={s * 0.04} height={s * 0.2} />
    <circle cx={cx} cy={base - s * 1.16} r={s * 0.05} />
  </g>
);

/** Chhajja eave and curved bangaldar roof over a window. */
export const JharokhaTop: React.FC<{x: number; w: number; y: number; fill: string}> = ({x, w, y, fill}) => (
  <g fill={fill}>
    <path d={`M${x - 12} ${y}L${x + w + 12} ${y}L${x + w + 2} ${y - 10}L${x - 2} ${y - 10}Z`} />
    <path d={`M${x + 4} ${y - 10}Q${x + w / 2} ${y - 40} ${x + w - 4} ${y - 10}Z`} />
    <circle cx={x + w / 2} cy={y - 30} r={3} />
  </g>
);

/**
 * Caparisoned elephant facing right in a 100×80 box. `trunk` 0 = hanging,
 * 1 = raised in salute; `walk` adds a gentle step while it moves.
 */
export const Elephant: React.FC<{x: number; y: number; s: number; flip?: boolean; trunk?: number; walk?: number}> = ({x, y, s, flip, trunk = 1, walk = 0}) => {
  const frame = useCurrentFrame();
  const step = walk * Math.sin(frame / 3.2);
  const fill = PC.brown;
  const t = `translate(${x + (flip ? s : 0)} ${y - Math.abs(step) * 2}) scale(${((flip ? -1 : 1) * s) / 100} ${s / 100})`;
  return (
    <g transform={t}>
      <g fill={fill}>
        <ellipse cx={42} cy={44} rx={33} ry={22} />
        <rect x={14} y={48} width={12} height={30} rx={4} transform={`rotate(${step * 8} 20 50)`} />
        <rect x={30} y={52} width={11} height={26} rx={4} transform={`rotate(${-step * 8} 35 52)`} />
        <rect x={56} y={50} width={12} height={28} rx={4} transform={`rotate(${-step * 8} 62 50)`} />
        <circle cx={72} cy={32} r={16} />
        {/* Raised trunk, swung down by up to 110° when `trunk` is 0. */}
        <path d="M80 40C94 40 99 26 95 12C93 5 97 0 103 3" stroke={fill} strokeWidth={8} fill="none" strokeLinecap="round" transform={`rotate(${(1 - trunk) * 110} 82 38)`} />
        <path d="M10 40C4 44 4 54 6 58" stroke={fill} strokeWidth={2.5} fill="none" />
      </g>
      <path d="M78 42C86 46 92 44 94 40" stroke="#FFF6E6" strokeWidth={2.6} fill="none" strokeLinecap="round" />
      <ellipse cx={64} cy={34} rx={9} ry={12} fill={PC.sindoor} opacity={0.85} />
      <path d="M22 26H60V52C52 60 30 60 22 52Z" fill={PC.sindoor} stroke={PC.gold} strokeWidth={2.4} />
      {Array.from({length: 8}, (_, i) => <circle key={i} cx={25 + i * 5} cy={56 + (i > 2 && i < 5 ? 2 : 0)} r={1.6} fill={PC.gold} />)}
      <path d="M64 18C68 14 78 14 82 20L76 26Z" fill={PC.gold} />
      <circle cx={74} cy={28} r={1.8} fill="#2B0B10" />
    </g>
  );
};

/** Pot with mango leaves and a coconut, centred on (cx, cy); `s` ≈ height. */
export const Kalash: React.FC<{cx: number; cy: number; s: number; color?: string}> = ({cx, cy, s, color = PC.gold}) => (
  <g transform={`translate(${cx} ${cy}) scale(${s / 60})`}>
    <path d="M-22 10C-30 30-18 48 0 48S30 30 22 10Z" fill={color} />
    <rect x={-16} y={2} width={32} height={9} rx={3} fill={color} />
    <path d="M-18 24H18" stroke={PC.maroon} strokeWidth={2.4} />
    <circle cy={32} r={4} fill={PC.sindoor} />
    {[0, 1, 2, 3].map((k) => <path key={k} d={`M0 2C${-6 + k * 4} -14 ${-18 + k * 12} -20 ${-26 + k * 17} -22C${-18 + k * 11} -10 ${-8 + k * 5} -2 0 2Z`} fill="#3F7A2A" />)}
    <ellipse cy={-14} rx={11} ry={13} fill="#9A5B2B" />
    <path d="M-10-20C-4-28 4-28 10-20" stroke="#C9962E" strokeWidth={2} fill="none" />
  </g>
);

/** Flattened rangoli whose rings bloom outwards as `grow` goes 0 → 1. */
export const Rangoli: React.FC<{cx: number; cy: number; r: number; grow?: number}> = ({cx, cy, r, grow = 1}) => {
  const frame = useCurrentFrame();
  const rings: [number, number, string][] = [[r, 16, '#F6C54A'], [r * 0.74, 12, PC.pink], [r * 0.5, 8, '#F07A12'], [r * 0.26, 6, '#FFF4DA']];
  return (
    <g transform={`translate(0 ${cy}) scale(1 0.32) translate(0 ${-cy})`}>
      {rings.map(([rr, n, col], k) => {
        const g = interpolate(grow, [(3 - k) * 0.2, (3 - k) * 0.2 + 0.4], [0, 1], clamp);
        return (
          <g key={k} opacity={g} transform={`rotate(${(k % 2 ? -1 : 1) * frame * 0.15} ${cx} ${cy})`}>
            {Array.from({length: n}, (_, i) => (
              <ellipse key={i} cx={cx} cy={cy - rr * 0.68 * g} rx={rr * 0.16} ry={rr * 0.34 * g} fill={col} transform={`rotate(${(360 / n) * i + k * 9} ${cx} ${cy})`} />
            ))}
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r={r * 0.12 * grow} fill={PC.sindoor} />
    </g>
  );
};

/** Marigold garland hung between two points; `drop` 0 → 1 lowers it in. */
export const Swag: React.FC<{x0: number; x1: number; y: number; sag: number; size: number; drop?: number; seed: string}> = ({x0, x1, y, sag, size, drop = 1, seed}) => {
  const frame = useCurrentFrame();
  const n = Math.max(2, Math.floor(Math.abs(x1 - x0) / (size * 0.7)));
  const sway = Math.sin(frame / 26) * 2;
  const tones = ['O', 'Y', 'O', 'R'] as const;
  return (
    <g transform={`translate(0 ${(1 - drop) * -80})`} opacity={Math.min(1, drop * 2)}>
      {Array.from({length: n + 1}, (_, i) => {
        const t = i / n;
        const px = x0 + (x1 - x0) * t;
        const py = y + (sag + sway) * 4 * t * (1 - t) * drop;
        return <Head key={i} x={px} y={py} size={size * (0.9 + random(`${seed}s${i}`) * 0.18)} tone={tones[i % 4]} rot={random(`${seed}r${i}`) * 90} />;
      })}
    </g>
  );
};

/** Glints that travel over mirror work. */
export const Glints: React.FC<{cx: number; cy: number; rx: number; ry: number; count?: number}> = ({cx, cy, rx, ry, count = 6}) => {
  const frame = useCurrentFrame();
  return (
    <g>
      {Array.from({length: count}, (_, i) => {
        const a = (i / count) * Math.PI * 2 + frame * 0.012;
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(frame / 9 + i * 1.7));
        const x = cx + rx * Math.cos(a);
        const y = cy + ry * Math.sin(a);
        return <path key={i} d={`M${x} ${y - 5}L${x + 1.2} ${y - 1.2}L${x + 5} ${y}L${x + 1.2} ${y + 1.2}L${x} ${y + 5}L${x - 1.2} ${y + 1.2}L${x - 5} ${y}L${x - 1.2} ${y - 1.2}Z`} fill="#FFFFFF" opacity={tw} />;
      })}
    </g>
  );
};

/** Hawa Mahal honeycomb of small jharokhas; curtains flicker in a few windows. */
export const HawaFacade: React.FC = () => {
  const frame = useCurrentFrame();
  const shades = ['#7A3A3A', '#9B4A40', '#5A2830'];
  const cells: React.ReactNode[] = [];
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 9; col++) {
      const x = 8 + col * 39;
      const y = 40 + row * 50;
      const key = `${row}-${col}`;
      const flicker = random(`hf${key}`) > 0.82 ? 0.35 + 0.35 * Math.abs(Math.sin(frame / 14 + row + col)) : 0.55;
      cells.push(
        <g key={key}>
          <path d={cuspedArch(x, y, 28, 40, 5, 0.45)} fill={PC.wall} stroke="#FFFFFF" strokeWidth={1.4} />
          <path d={cuspedArch(x + 5, y + 8, 18, 30, 3, 0.45)} fill={shades[Math.floor(random(`hs${key}`) * 3)]} opacity={flicker} />
          <JharokhaTop x={x} w={28} y={y} fill="#D9806A" />
        </g>,
      );
    }
  }
  return <>{cells}</>;
};

/**
 * A photo inside a cusped arch, in grid units. Portraits are cover-cropped;
 * landscape photos stay whole over a blurred copy so nothing is cut off.
 */
export const ArchPhoto: React.FC<{src: string; x: number; y: number; w: number; h: number; lobes?: number; frame?: string; stroke?: number; zoom?: number; enter?: number; keepWhole?: boolean}> = ({src, x, y, w, h, lobes = 7, frame = PC.ivory, stroke = 5, zoom = 0, enter = 1, keepWhole = true}) => {
  const aspect = useAspect(src);
  // Mild landscapes crop fine into a tall arch; very wide ones stay whole over a blurred copy.
  const wide = keepWhole && aspect !== null && aspect > 1.35;
  const clip = `path('${cuspedArch(0, 0, w * U, h * U, lobes)}')`;
  return (
    <div style={{position: 'absolute', left: x * U, top: y * U, width: w * U, height: h * U, opacity: enter, transform: `translateY(${(1 - enter) * 70}px) scale(${0.94 + 0.06 * enter})`}}>
      <div style={{position: 'absolute', inset: 0, clipPath: clip, overflow: 'hidden', background: PC.wall}}>
        <div style={{position: 'absolute', inset: 0, transform: `scale(${1 + zoom})`, transformOrigin: '50% 35%'}}>
          {wide ? <Img src={src} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(26px) saturate(1.1)', transform: 'scale(1.15)'}} /> : null}
          <Img src={src} pauseWhenLoading style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: wide ? 'contain' : 'cover', objectPosition: wide ? '50% 50%' : aspect !== null && aspect > 0.95 ? '50% 40%' : '50% 30%'}} />
        </div>
      </div>
      <svg width={w * U} height={h * U} viewBox={`0 0 ${w} ${h}`} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <path d={cuspedArch(0, 0, w, h, lobes)} fill="none" stroke={frame} strokeWidth={stroke} />
        <path d={cuspedArch(-7, -7, w + 14, h + 7, lobes)} fill="none" stroke={frame} strokeWidth={1} opacity={0.7} />
      </svg>
    </div>
  );
};

/** Rose and marigold petals drifting down (in frame pixels). */
export const RosePetals: React.FC<{count?: number; seed: string; fromY?: number; toY?: number}> = ({count = 14, seed, fromY = 0, toY = 1920}) => {
  const frame = useCurrentFrame();
  const colours = ['#F07A12', PC.sindoor, '#F6A91B', PC.pink];
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      {Array.from({length: count}, (_, i) => {
        const span = toY - fromY + 120;
        const speed = 2 + random(`${seed}v${i}`) * 2.4;
        const y = fromY - 60 + ((frame * speed + random(`${seed}y${i}`) * span) % span);
        const x = 60 + random(`${seed}x${i}`) * 960 + Math.sin(frame / 20 + i * 2.3) * 40;
        const size = 20 + random(`${seed}s${i}`) * 18;
        const flip = Math.cos(frame / 8 + i) * 0.8 + 0.2;
        return (
          <use key={i} href="#mgPetal" x={-size * 0.31} y={-size / 2} width={size * 0.62} height={size} fill={colours[i % 4]} opacity={0.6 + random(`${seed}o${i}`) * 0.35}
            transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(frame * 1.4 + i * 61) % 360}) scale(${flip.toFixed(2)} 1)`} />
        );
      })}
    </svg>
  );
};

/** Pop-in helper: spring from `at` frames. */
export const usePop = (at: number, damping = 14) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return spring({frame: frame - at, fps, config: {damping, stiffness: 110}});
};

export const Pink: React.FC<{children?: React.ReactNode; background?: string}> = ({children, background = PINK_SKY}) => (
  <AbsoluteFill style={{background, overflow: 'hidden'}}>{children}</AbsoluteFill>
);
