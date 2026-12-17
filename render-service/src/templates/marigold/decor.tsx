// Marigold's look: genda phool garlands, a mango-leaf toran, temple-arch photo
// frames, falling petals and diyas, all drawn in SVG so renders need no image
// downloads. Everything is deterministic (seeded) so parallel workers agree.
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill,
  Img,
  continueRender,
  delayRender,
  interpolate,
  random,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {loadFont as loadDevanagari} from '@remotion/google-fonts/TiroDevanagariHindi';

export const {fontFamily: playfair} = loadPlayfair();
export const {fontFamily: montserrat} = loadMontserrat();
export const {fontFamily: devanagari} = loadDevanagari('normal', {subsets: ['devanagari', 'latin']});

export const PALETTE = {
  rust: '#C4561C',
  /** Rust deep enough for small text on the ivory paper (5.6:1). */
  rustText: '#A8431A',
  orange: '#D9681B',
  gold: '#C9962E',
  yellow: '#F6A91B',
  ink: '#4A2545',
  warm: '#8C4A2A',
  paper: '#FBEFD9',
};

export const IVORY = 'radial-gradient(ellipse at 50% 30%, #FFF9EE 0%, #FBEFD9 60%, #F3DFBE 100%)';
export const W = 1080;
export const H = 1920;

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// ───────────────────────────── shapes ─────────────────────────────

const headSymbol = (id: string, outer: string, mid: string, inner: string, edge: string) => {
  const rings: [number, number, number, number, string][] = [
    [46, 16, 15, 9.5, outer],
    [34, 12, 12, 8.5, mid],
    [22, 9, 9, 7, inner],
  ];
  return (
    <symbol id={id} viewBox="-50 -50 100 100">
      {rings.map(([dist, n, ry, rx, fill], k) =>
        Array.from({length: n}).map((_, i) => (
          <ellipse key={`${k}-${i}`} cx={0} cy={-(dist - ry)} rx={rx} ry={ry} fill={fill} stroke={edge} strokeWidth={1.2}
            transform={`rotate(${(360 / n) * i + k * 9})`} />
        ))
      )}
      <circle r={8} fill={edge} opacity={0.55} />
    </symbol>
  );
};

/** Hidden <defs>: marigold heads, leaf, jasmine, petal, diya, arch clip. Mount once per scene tree. */
export const MarigoldDefs: React.FC = () => (
  <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden>
    <defs>
      {headSymbol('mgO', '#F07A12', '#F59222', '#FFAE3B', '#B9470A')}
      {headSymbol('mgY', '#F6A91B', '#FBC02D', '#FFD65A', '#C67C06')}
      {headSymbol('mgR', '#D8461B', '#E85F1F', '#F57E2A', '#8E2A0B')}
      <linearGradient id="mgLeafG" x1="0" x2="1"><stop offset="0" stopColor="#2F6B26" /><stop offset="1" stopColor="#5E9B3A" /></linearGradient>
      <symbol id="mgLeaf" viewBox="0 0 20 60">
        <path d="M10 0C21 16 18 42 10 60C2 42-1 16 10 0Z" fill="url(#mgLeafG)" />
        <path d="M10 3V57" stroke="#2A5420" strokeWidth={1} />
      </symbol>
      <symbol id="mgJasmine" viewBox="-10 -10 20 20">
        {Array.from({length: 5}).map((_, i) => (
          <ellipse key={i} cy={-5} rx={3} ry={5} fill="#FFFDF4" stroke="#E7DCC0" strokeWidth={0.6} transform={`rotate(${i * 72})`} />
        ))}
        <circle r={2} fill="#F2D27A" />
      </symbol>
      <symbol id="mgPetal" viewBox="0 0 10 16"><path d="M5 0C10 5 9 12 5 16C1 12 0 5 5 0Z" /></symbol>
      <radialGradient id="mgFlame" cx=".5" cy=".7" r=".6"><stop offset="0" stopColor="#FFF8D6" /><stop offset=".45" stopColor="#FFC93C" /><stop offset="1" stopColor="#F06A10" /></radialGradient>
      <radialGradient id="mgGlow"><stop offset="0" stopColor="#FFC24A" stopOpacity=".8" /><stop offset="1" stopColor="#FF8A00" stopOpacity="0" /></radialGradient>
      <linearGradient id="mgClay" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#C8642A" /><stop offset="1" stopColor="#7A3112" /></linearGradient>
      <clipPath id="mgArch" clipPathUnits="objectBoundingBox">
        <path d="M0 1V.3Q0 .13 .2 .09Q.4 .06 .5 0Q.6 .06 .8 .09Q1 .13 1 .3V1Z" />
      </clipPath>
    </defs>
  </svg>
);

const TONES = ['O', 'Y', 'O', 'R'] as const;

export const Head: React.FC<{x: number; y: number; size: number; tone?: 'O' | 'Y' | 'R'; rot?: number}> = ({x, y, size, tone = 'O', rot = 0}) => (
  <use href={`#mg${tone}`} x={x - size / 2} y={y - size / 2} width={size} height={size} transform={`rotate(${rot} ${x} ${y})`} />
);

const Leaf: React.FC<{x: number; y: number; h: number; rot: number}> = ({x, y, h, rot}) => (
  <use href="#mgLeaf" x={x - h / 6} y={y} width={h / 3} height={h} transform={`rotate(${rot} ${x} ${y})`} />
);

// ───────────────────────────── toran + garlands ─────────────────────────────

/** Mango leaves on a cord with marigolds between them, across the top edge. */
export const Toran: React.FC = () => {
  const items: React.ReactNode[] = [<path key="cord" d={`M0 22H${W}`} stroke="#7A4A1E" strokeWidth={6} />];
  for (let i = 0; i * 45 + 18 < W + 20; i++) {
    items.push(<Leaf key={`l${i}`} x={i * 45 + 18} y={14} h={132 + random(`tl${i}`) * 18 - 6} rot={(random(`tr${i}`) - 0.5) * 16} />);
  }
  for (let i = 0; i * 66 < W + 30; i++) {
    items.push(<Head key={`h${i}`} x={i * 66} y={24} size={60} tone={i % 2 ? 'Y' : 'O'} rot={random(`th${i}`) * 90} />);
  }
  return <svg viewBox={`0 0 ${W} 190`} width={W} height={190} style={{position: 'absolute', left: 0, top: 0}}>{items}</svg>;
};

/** A hanging genda lad: marigolds with a jasmine bead every fifth flower. */
const GardenString: React.FC<{x: number; top: number; length: number; size: number; seed: number; tassel?: boolean}> = ({x, top, length, size, seed, tassel = true}) => {
  const out: React.ReactNode[] = [<path key="s" d={`M${x} ${top}V${top + length}`} stroke="#7A4A1E" strokeWidth={3} />];
  let y = top + size / 2;
  let i = 0;
  while (y < top + length) {
    if (i % 5 === 4) {
      out.push(<use key={i} href="#mgJasmine" x={x - 18} y={y - 18} width={36} height={36} />);
      y += size * 0.62;
    } else {
      out.push(<Head key={i} x={x + (random(`${seed}j${i}`) - 0.5) * 3} y={y} size={size * (0.92 + random(`${seed}s${i}`) * 0.14)}
        tone={TONES[i % 4] === 'R' ? 'O' : TONES[i % 4]} rot={random(`${seed}r${i}`) * 90} />);
      y += size * 0.74;
    }
    i++;
  }
  if (tassel) {
    out.push(<path key="t" d={`M${x - 12} ${y}L${x} ${y + 42}L${x + 12} ${y}Z`} fill="#C9962E" />);
    out.push(<circle key="tb" cx={x} cy={y + 48} r={8} fill="#E9C27A" />);
  }
  return <>{out}</>;
};

const STRINGS = [
  {x: 54, length: 990, size: 51, seed: 11, delay: 0},
  {x: 120, length: 570, size: 42, seed: 13, delay: 6},
  {x: 1026, length: 900, size: 51, seed: 12, delay: 3},
  {x: 960, length: 630, size: 42, seed: 14, delay: 9},
];

/** Toran drops in, garland strings unroll down both edges and sway gently. `hide` fades the set out. */
export const Frame: React.FC<{hide?: number; strings?: boolean}> = ({hide = 0, strings = true}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const drop = spring({frame, fps, config: {damping: 16, stiffness: 90}});
  return (
    <AbsoluteFill style={{opacity: 1 - hide, pointerEvents: 'none'}}>
      {strings && (
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{position: 'absolute', inset: 0}}>
          {STRINGS.map(({x, length, size, seed, delay}) => {
            const grow = interpolate(frame, [8 + delay, 34 + delay], [0, 1], {...clamp});
            const swing = Math.sin(frame / 26 + seed) * 0.9;
            const h = (length + 60) * grow;
            return (
              <svg key={x} x={x - 60} y={0} width={120} height={h} viewBox={`${x - 60} 0 120 ${h}`} overflow="hidden">
                <g transform={`rotate(${swing} ${x} 120)`}><GardenString x={x} top={120} length={length} size={size} seed={seed} /></g>
              </svg>
            );
          })}
        </svg>
      )}
      <div style={{position: 'absolute', left: 0, top: 0, transform: `translateY(${-(1 - drop) * 230}px)`}}><Toran /></div>
    </AbsoluteFill>
  );
};

// ───────────────────────────── motion bits ─────────────────────────────

/** Real petals: they fall, drift and flip as they spin, in the side margins so they never cross the text. */
export const Petals: React.FC<{count?: number; seed?: string; fromY?: number}> = ({count = 14, seed = 'pt', fromY = 200}) => {
  const frame = useCurrentFrame();
  const colours = ['#F07A12', '#F6A91B', '#D8461B'];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      {Array.from({length: count}).map((_, i) => {
        const speed = 2.2 + random(`${seed}v${i}`) * 2.2;
        const span = H - fromY + 160;
        const y = fromY - 80 + ((frame * speed + random(`${seed}y${i}`) * span) % span);
        const lane = 50 + random(`${seed}x${i}`) * 110;
        const x = (i % 2 ? W - lane : lane) + Math.sin(frame / 22 + i * 2.1) * 30;
        const size = 22 + random(`${seed}s${i}`) * 20;
        const flip = Math.cos(frame / 9 + i) * 0.8 + 0.2;
        return (
          <use key={i} href="#mgPetal" x={-size * 0.31} y={-size / 2} width={size * 0.62} height={size}
            fill={colours[i % 3]} opacity={0.55 + random(`${seed}o${i}`) * 0.4}
            transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(frame * (1 + random(`${seed}r${i}`) * 2) + i * 57) % 360}) scale(${flip.toFixed(2)} 1)`} />
        );
      })}
    </svg>
  );
};

/** A clay diya whose flame lights at `delay` frames and flickers. */
export const Diya: React.FC<{x: number; y: number; size: number; delay: number}> = ({x, y, size, delay}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const lit = spring({frame: frame - delay, fps, config: {damping: 12, stiffness: 120}});
  const flicker = 1 + Math.sin(frame / 3 + x) * 0.05 + Math.sin(frame / 5.3 + x * 2) * 0.04;
  const s = size / 80;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cy={-26} r={46} fill="url(#mgGlow)" opacity={lit * 0.9} />
      <path d="M-30-6C-22 14 22 14 30-6Z" fill="url(#mgClay)" />
      <path d="M-30-6H30" stroke="#E7B65A" strokeWidth={2.4} />
      <path d="M18-8C26-10 30-14 32-18" stroke="#7A3112" strokeWidth={3} fill="none" />
      <g transform={`translate(0 -8) scale(${lit * flicker} ${lit * flicker * 1.05}) translate(0 8)`} opacity={lit}>
        <path d="M0-44C7-32 8-20 0-12C-8-20-7-32 0-44Z" fill="url(#mgFlame)" />
      </g>
    </g>
  );
};

export const MarigoldDivider: React.FC<{width?: number; style?: React.CSSProperties}> = ({width = 360, style}) => (
  <svg width={width} height={54} viewBox="0 0 360 54" style={style}>
    <path d="M0 27H138M222 27H360" stroke={PALETTE.gold} strokeWidth={3} />
    <Head x={180} y={27} size={48} tone="O" />
  </svg>
);

// ───────────────────────────── photos in a temple arch ─────────────────────────────

/** Natural aspect ratio (w/h) of an image, or null until it has loaded. Holds the render until known. */
export const useAspect = (src: string | undefined): number | null => {
  const [aspect, setAspect] = useState<number | null>(null);
  const [handle] = useState(() => delayRender(`marigold-aspect ${src ?? ''}`, {timeoutInMilliseconds: 30000}));
  useEffect(() => {
    if (!src) { continueRender(handle); return; }
    const img = new window.Image();
    img.onload = () => { setAspect(img.naturalWidth / Math.max(1, img.naturalHeight)); continueRender(handle); };
    img.onerror = () => continueRender(handle);
    img.src = src;
  }, [src, handle]);
  return aspect;
};

export const ARCH = {width: 732, height: 1080, left: 174, top: 240};

/**
 * The photo inside a gold temple arch. Portrait-ish photos fill it (cropped
 * toward the top, where faces are); wide photos stay whole over a blurred copy
 * of themselves, so nothing is cut off and there are no flat bars.
 */
export const ArchPhoto: React.FC<{src?: string; zoom?: number; top?: number; children?: React.ReactNode}> = ({src, zoom = 0, top = ARCH.top, children}) => {
  const aspect = useAspect(src);
  const wide = aspect !== null && aspect > 0.95;
  // A wide photo is letterboxed inside the arch: fade its top and bottom edges into the blur instead of a hard seam.
  const band = wide ? Math.min(1, (ARCH.width / ARCH.height) / aspect) * 100 : 100;
  const edgeTop = (100 - band) / 2;
  const feather = wide ? {
    WebkitMaskImage: `linear-gradient(to bottom, transparent ${edgeTop}%, #000 ${edgeTop + 5}%, #000 ${100 - edgeTop - 5}%, transparent ${100 - edgeTop}%)`,
    maskImage: `linear-gradient(to bottom, transparent ${edgeTop}%, #000 ${edgeTop + 5}%, #000 ${100 - edgeTop - 5}%, transparent ${100 - edgeTop}%)`,
  } : {};
  return (
    <div style={{position: 'absolute', left: ARCH.left - 15, top: top - 15, width: ARCH.width + 30, height: ARCH.height + 30,
      clipPath: 'url(#mgArch)', background: 'linear-gradient(160deg,#E9C27A,#C9962E 45%,#A8741F)'}}>
      <div style={{position: 'absolute', inset: 15, clipPath: 'url(#mgArch)', background: '#F2E2D2', overflow: 'hidden'}}>
        <div style={{position: 'absolute', inset: 0, transform: `scale(${1 + zoom})`, transformOrigin: '50% 35%'}}>
          {src && wide && <Img src={src} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(26px) saturate(1.15)', transform: 'scale(1.15)'}} />}
          {src ? <Img src={src} pauseWhenLoading style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: wide ? 'contain' : 'cover', objectPosition: wide ? '50% 50%' : '50% 30%', ...feather}} /> : children}
        </div>
      </div>
    </div>
  );
};

/** Hanging marigold garland across the top of the arch, with short strings at each end. */
export const ArchGarland: React.FC<{top?: number}> = ({top = ARCH.top}) => {
  const frame = useCurrentFrame();
  const x0 = ARCH.left - 6;
  const x1 = ARCH.left + ARCH.width + 6;
  const baseY = top + 50;
  const n = 30;
  const sway = Math.sin(frame / 30) * 5;
  const heads = Array.from({length: n + 1}).map((_, i) => {
    const t = i / n;
    const px = x0 + (x1 - x0) * t;
    const py = baseY + 138 * 4 * t * (1 - t) + sway * Math.sin(Math.PI * t);
    return <Head key={i} x={px} y={py} size={44 + random(`ag${i}`) * 5} tone={TONES[i % 4]} rot={random(`agr${i}`) * 90} />;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{position: 'absolute', inset: 0}}>
      {heads}
      <GardenString x={x0 - 4} top={baseY + 6} length={170} size={42} seed={22} />
      <GardenString x={x1 + 4} top={baseY + 6} length={170} size={42} seed={23} />
    </svg>
  );
};

/** Whole-screen photo card for the opening and closing couple photos, and the bride/groom portraits. */
export const ArchPhotoScreen: React.FC<{src: string; name: string; role?: string}> = ({src, name, role}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 200}});
  return (
    <AbsoluteFill style={{background: IVORY, fontFamily: montserrat}}>
      <MarigoldDefs />
      <div style={{opacity: enter, transform: `translateY(${(1 - enter) * 40}px)`}}>
        <ArchPhoto src={src} zoom={frame * 0.0006} />
        <ArchGarland />
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 1400, textAlign: 'center', padding: '0 120px', opacity: enter}}>
        <div style={{fontFamily: playfair, fontStyle: 'italic', fontWeight: 600, fontSize: name.length > 28 ? 62 : 82, lineHeight: 1.1, color: PALETTE.ink, overflowWrap: 'anywhere'}}>{name}</div>
        {role && <div style={{fontSize: 30, letterSpacing: 6, fontWeight: 600, color: PALETTE.rustText, marginTop: 22}}>{role}</div>}
      </div>
      <Frame strings={false} />
      <Petals count={8} seed="ap" fromY={900} />
    </AbsoluteFill>
  );
};
