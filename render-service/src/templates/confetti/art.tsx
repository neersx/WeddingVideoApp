// Artwork for Confetti Pop: the illustrated backdrops used when there is no
// photo, plus the balloons, cake, disco ball and champagne flutes. Everything
// is drawn on a 360×640 stage (scaled ×3 to the 1080×1920 frame) and animated
// from the current frame, so parallel render workers always agree.
import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';

export const CANDY = ['#FF5A7A', '#FFD447', '#42C6D7', '#7454D8', '#FF8E3C', '#5ED68A'];
export const GOLD = ['#F5DFA8', '#E8C27A', '#C9973F', '#FFF1C1', '#FFFFFF'];
export const BLUSH = ['#D4A445', '#E8C27A', '#E7A9A0', '#FFFFFF'];

export const Stage: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <svg viewBox="0 0 360 640" width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible', ...style}}>{children}</svg>
);

/** Gradients and filters shared by every screen. Render once per video. */
export const ConfettiDefs: React.FC = () => (
  <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden>
    <defs>
      <radialGradient id="cpShade" cx=".35" cy=".3" r=".8">
        <stop offset=".45" stopColor="#000" stopOpacity={0} />
        <stop offset="1" stopColor="#000" stopOpacity={0.28} />
      </radialGradient>
      <linearGradient id="cpGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFF3C9" />
        <stop offset=".42" stopColor="#E2B866" />
        <stop offset=".62" stopColor="#B8862F" />
        <stop offset="1" stopColor="#F8E3A3" />
      </linearGradient>
      <linearGradient id="cpGoldH" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFF3C9" />
        <stop offset=".5" stopColor="#D4A445" />
        <stop offset="1" stopColor="#8E6220" />
      </linearGradient>
      <linearGradient id="cpSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5BB8FF" />
        <stop offset=".6" stopColor="#BFE6FF" />
        <stop offset="1" stopColor="#FFF1D6" />
      </linearGradient>
      <linearGradient id="cpBlush" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FDF0EB" />
        <stop offset="1" stopColor="#F2C9BE" />
      </linearGradient>
      <radialGradient id="cpDisco" cx=".5" cy=".3" r=".9">
        <stop offset="0" stopColor="#3A2A6E" />
        <stop offset=".55" stopColor="#17112E" />
        <stop offset="1" stopColor="#08060F" />
      </radialGradient>
      <linearGradient id="cpNumber" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFE27A" />
        <stop offset="1" stopColor="#FF8E3C" />
      </linearGradient>
      <filter id="cpBlur6"><feGaussianBlur stdDeviation={6} /></filter>
      <filter id="cpBlur3"><feGaussianBlur stdDeviation={3} /></filter>
      <clipPath id="cpBall"><circle cx={0} cy={0} r={54} /></clipPath>
    </defs>
  </svg>
);

// ───────────────────────── small pieces ─────────────────────────

/** A balloon; (x, y) is the centre of its body. */
export const Balloon: React.FC<{x: number; y: number; r: number; color: string; fill?: string; string?: number; sway?: number}> = ({x, y, r, color, fill, string = 70, sway = 8}) => {
  const ry = r * 1.18;
  return (
    <g>
      {string ? <path d={`M${x} ${y + ry + 7}q${sway} ${string / 3} 0 ${string * 2 / 3}t0 ${string / 3}`} stroke="rgba(60,50,80,.45)" strokeWidth={1.3} fill="none" /> : null}
      <ellipse cx={x} cy={y} rx={r} ry={ry} fill={fill ?? color} />
      <ellipse cx={x} cy={y} rx={r} ry={ry} fill="url(#cpShade)" />
      <ellipse cx={x - r * 0.38} cy={y - ry * 0.42} rx={r * 0.16} ry={r * 0.3} fill="#fff" opacity={0.55} transform={`rotate(-28 ${x - r * 0.38} ${y - ry * 0.42})`} />
      <path d={`M${x - 6} ${y + ry + 7}L${x} ${y + ry - 2}L${x + 6} ${y + ry + 7}Z`} fill={color} />
    </g>
  );
};

/** A balloon that bobs gently and lifts a little on each beat. */
export const BobbingBalloon: React.FC<React.ComponentProps<typeof Balloon> & {phase: number; pulse?: number; amp?: number}> = ({phase, pulse = 0, amp = 6, ...balloon}) => {
  const frame = useCurrentFrame();
  const dy = Math.sin(frame * 0.05 + phase) * amp - pulse * 5;
  const tilt = Math.sin(frame * 0.04 + phase * 1.3) * 4;
  return <g transform={`translate(0 ${dy.toFixed(2)}) rotate(${tilt.toFixed(2)} ${balloon.x} ${balloon.y + balloon.r * 1.18})`}><Balloon {...balloon} /></g>;
};

export const Cloud: React.FC<{x: number; y: number; s?: number; opacity?: number}> = ({x, y, s = 1, opacity = 0.95}) => (
  <g opacity={opacity}>
    {[[0, 0, 26], [24, -12, 30], [52, 0, 24], [26, 8, 26], [-20, 8, 18], [72, 8, 16]].map(([dx, dy, r], i) => (
      <circle key={i} cx={x + dx * s} cy={y + dy * s} r={r * s} fill="#fff" />
    ))}
  </g>
);

/** Party bunting strung across the top; it sways slowly. */
export const Bunting: React.FC<{y?: number; sag?: number; size?: number}> = ({y = -4, sag = 34, size = 24}) => {
  const frame = useCurrentFrame();
  const s = sag + Math.sin(frame * 0.045) * 4;
  const x0 = -12;
  const x1 = 372;
  const cx = (x0 + x1) / 2;
  const cy = y + s * 2;
  const at = (t: number) => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y + 2 * (1 - t) * t * cy + t * t * y];
  const n = 11;
  return (
    <g>
      <path d={`M${x0} ${y}Q${cx} ${cy} ${x1} ${y}`} stroke="#6b5a7a" strokeWidth={1.4} fill="none" />
      {Array.from({length: n}).map((_, i) => {
        const [ax, ay] = at((i + 0.1) / n);
        const [bx, by] = at((i + 0.9) / n);
        const flap = Math.sin(frame * 0.09 + i) * 2;
        return <path key={i} d={`M${ax} ${ay}L${bx} ${by}L${(ax + bx) / 2 + flap} ${(ay + by) / 2 + size}Z`} fill={CANDY[i % CANDY.length]} />;
      })}
    </g>
  );
};

export const Sparkle: React.FC<{x: number; y: number; s: number; color: string; opacity?: number}> = ({x, y, s, color, opacity = 1}) => (
  <path d={`M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`} fill={color} opacity={opacity} />
);

/** Confetti that drifts down forever (kid: brisk; grown-up: slow and sparse). */
export const ConfettiRain: React.FC<{seed: string; count: number; colors: string[]; speed?: number; opacity?: number; size?: number}> = ({seed, count, colors, speed = 1, opacity = 0.85, size = 1}) => {
  const frame = useCurrentFrame();
  return (
    <g opacity={opacity}>
      {Array.from({length: count}).map((_, i) => {
        const r = (k: string) => random(`${seed}-${k}-${i}`);
        const v = (0.35 + r('v') * 0.6) * speed;
        const y = ((r('y') * 700 + frame * v) % 700) - 30;
        const x = r('x') * 360 + Math.sin(frame * 0.03 + i) * 6;
        const s = (4 + r('s') * 6) * size;
        const rot = frame * (2 + (i % 4)) + i * 19;
        const c = colors[i % colors.length];
        return i % 3 === 0
          ? <circle key={i} cx={x} cy={y} r={s * 0.3} fill={c} />
          : <rect key={i} x={x} y={y} width={s} height={s * 0.45} rx={1} fill={c} transform={`rotate(${rot % 360} ${x} ${y})`} />;
      })}
    </g>
  );
};

export const Twinkles: React.FC<{seed: string; count: number; color: string; top?: number}> = ({seed, count, color, top = 0}) => {
  const frame = useCurrentFrame();
  return (
    <g>
      {Array.from({length: count}).map((_, i) => {
        const tw = 0.5 + 0.5 * Math.sin(frame * (0.06 + random(`${seed}-f-${i}`) * 0.08) + i * 1.7);
        return <Sparkle key={i} x={10 + random(`${seed}-x-${i}`) * 340} y={top + random(`${seed}-y-${i}`) * (620 - top)} s={(3 + random(`${seed}-s-${i}`) * 4) * (0.6 + 0.5 * tw)} color={color} opacity={0.3 + 0.7 * tw} />;
      })}
    </g>
  );
};

// ───────────────────────── cake ─────────────────────────

const drip = (x: number, y: number, w: number, seed: string) => {
  let d = `M${x} ${y}H${x + w}V${y + 10}`;
  const steps = 7;
  for (let i = steps; i > 0; i--) {
    const xa = x + (w * i) / steps;
    const xb = x + (w * (i - 1)) / steps;
    const dep = [8, 14, 20, 10][Math.floor(random(`${seed}-${i}`) * 4)];
    d += `Q${xa - (w / steps) * 0.25} ${y + 10 + dep} ${(xa + xb) / 2} ${y + 10 + dep * 0.6}Q${xb + (w / steps) * 0.25} ${y + 6} ${xb} ${y + 10}`;
  }
  return `${d}Z`;
};

/** A flame that flickers; `lit` 0–1 grows it in or snuffs it out. */
export const Flame: React.FC<{x: number; y: number; lit: number; s?: number}> = ({x, y, lit, s = 1}) => {
  const frame = useCurrentFrame();
  if (lit <= 0.02) return null;
  const k = s * lit * (1 + Math.sin(frame * 0.5 + x) * 0.07);
  const lean = Math.sin(frame * 0.3 + x * 0.1) * 1.5;
  return (
    <g transform={`translate(${x} ${y}) scale(${k}) skewX(${lean})`}>
      <circle cx={0} cy={-6} r={11} fill="#FFD447" opacity={0.35} filter="url(#cpBlur3)" />
      <path d="M0 -15C6 -7 5 0 0 0C-5 0 -6 -7 0 -15Z" fill="#FF9E2C" />
      <path d="M0 -9C3 -4 2.5 0 0 0C-2.5 0 -3 -4 0 -9Z" fill="#FFF3A0" />
    </g>
  );
};

/**
 * Two-tier birthday cake standing on `base`. `lit(i)` is how lit candle i is
 * (0–1); `smoke` (0–1) is the wisp after the candles are blown out. With a
 * `numeral` the cake carries one number candle instead of a row of candles.
 */
export const Cake: React.FC<{cx: number; base: number; w: number; candles: number; numeral?: string; lit: (i: number) => number; smoke?: number}> = ({cx, base, w, candles, numeral, lit, smoke = 0}) => {
  const w2 = w * 0.68;
  const h1 = 74;
  const h2 = 58;
  const top = base - h1 - h2;
  const xs = numeral ? [cx] : Array.from({length: candles}, (_, i) => cx - w2 / 2 + 16 + (i * (w2 - 32)) / Math.max(1, candles - 1));
  const wick = numeral ? top - 76 : top - 36;
  return (
    <g>
      <ellipse cx={cx} cy={base + 6} rx={w * 0.68} ry={14} fill="#fff" opacity={0.9} />
      <rect x={cx - w / 2} y={base - h1} width={w} height={h1} rx={10} fill="#FF8FB1" />
      <path d={drip(cx - w / 2, base - h1, w, 'cpd1')} fill="#FFF4F7" />
      <rect x={cx - w2 / 2} y={top} width={w2} height={h2} rx={10} fill="#7454D8" />
      <path d={drip(cx - w2 / 2, top, w2, 'cpd2')} fill="#FFF4F7" />
      {Array.from({length: 26}).map((_, i) => {
        const sx = cx - w / 2 + 8 + random(`cps-x-${i}`) * (w - 16);
        const sy = base - h1 + 30 + random(`cps-y-${i}`) * (h1 - 38);
        return <rect key={i} x={sx} y={sy} width={7} height={2.6} rx={1.3} fill={CANDY[i % CANDY.length]} transform={`rotate(${Math.round(random(`cps-r-${i}`) * 180)} ${sx} ${sy})`} />;
      })}
      {numeral ? (
        <text x={cx} y={top - 4} textAnchor="middle" fontWeight={700} fontSize={74} fill="#FFD447" stroke="#fff" strokeWidth={5} paintOrder="stroke" style={{fontFamily: 'inherit'}}>{numeral}</text>
      ) : xs.map((x, i) => (
        <g key={i}>
          <rect x={x - 3.5} y={top - 34} width={7} height={34} rx={2} fill="#fff" />
          <path d={`M${x - 3.5} ${top - 26}l7 -6M${x - 3.5} ${top - 14}l7 -6`} stroke={CANDY[i % CANDY.length]} strokeWidth={3} />
        </g>
      ))}
      {xs.map((x, i) => <Flame key={`f${i}`} x={x} y={wick} lit={lit(i)} s={numeral ? 1.3 : 1} />)}
      {smoke > 0 && smoke < 1 ? xs.map((x, i) => (
        <path key={`s${i}`} d={`M${x} ${wick - 2}q-6 -12 0 -24t0 -24`} stroke="#fff" strokeWidth={2.4} fill="none" strokeLinecap="round"
          opacity={(1 - smoke) * 0.8} transform={`translate(0 ${-smoke * 30})`} />
      )) : null}
    </g>
  );
};

// ───────────────────────── grown-up pieces ─────────────────────────

const TILE_COLORS = ['#E9E6F5', '#B9B3CF', '#8C86A8', '#F7F4FF', '#D9C7F7', '#FFE9B8', '#6E6890'];

/** Mirror ball: its tiles shift sideways over time, so it reads as spinning. */
export const DiscoBall: React.FC<{cx: number; cy: number; r?: number}> = ({cx, cy, r = 54}) => {
  const frame = useCurrentFrame();
  const s = r / 5.2;
  const spin = Math.floor(frame / 3);
  const rows = Math.ceil((2 * r) / s);
  return (
    <g>
      <path d={`M${cx} -10V${cy - r}`} stroke="#bbb" strokeWidth={1.4} />
      <g transform={`translate(${cx} ${cy})`}>
        <g clipPath="url(#cpBall)">
          {Array.from({length: rows}).flatMap((_, row) => {
            const y = -r + row * s;
            const offset = row % 2 ? s / 2 : 0;
            return Array.from({length: rows + 1}).map((__, col) => (
              <rect key={`${row}-${col}`} x={-r - offset + col * s} y={y} width={s - 1.2} height={s - 1.2}
                fill={TILE_COLORS[Math.floor(random(`cpt-${row}-${(col + spin) % (rows + 1)}`) * TILE_COLORS.length)]} />
            ));
          })}
          <circle cx={0} cy={0} r={r} fill="url(#cpShade)" />
        </g>
      </g>
      <Sparkle x={cx - r * 0.45} y={cy - r * 0.4} s={r * 0.32 * (0.8 + 0.3 * Math.sin(frame * 0.2))} color="#fff" />
    </g>
  );
};

/** Champagne flute; (x, y) is the centre of its foot. `fill` 0–1 is how full it is. */
export const Flute: React.FC<{x: number; y: number; rot?: number; s?: number; fill?: number}> = ({x, y, rot = 0, s = 1, fill = 1}) => {
  const frame = useCurrentFrame();
  const top = y - 96 * s - 62 * s * fill;
  return (
    <g transform={`rotate(${rot} ${x} ${y})`}>
      <ellipse cx={x} cy={y} rx={22 * s} ry={5 * s} fill="#F5DFA8" opacity={0.9} />
      <path d={`M${x} ${y}V${y - 70 * s}`} stroke="#F5DFA8" strokeWidth={2.4 * s} />
      {fill > 0.02 ? <path d={`M${x - 16 * s} ${top}L${x + 16 * s} ${top}L${x + 14 * s} ${y - 96 * s}Q${x} ${y - 70 * s} ${x - 14 * s} ${y - 96 * s}Z`} fill="url(#cpGold)" opacity={0.9} /> : null}
      <path d={`M${x - 18 * s} ${y - 190 * s}L${x + 18 * s} ${y - 190 * s}L${x + 14 * s} ${y - 96 * s}Q${x} ${y - 68 * s} ${x - 14 * s} ${y - 96 * s}Z`} fill="rgba(255,255,255,.14)" stroke="#F5DFA8" strokeWidth={1.6 * s} />
      {fill > 0.3 ? [0, 1, 2, 3, 4].map((i) => {
        const rise = ((frame * 0.6 + i * 13) % 60) / 60;
        const by = y - 100 * s - rise * (top - (y - 100 * s)) * -1;
        return <circle key={i} cx={x + (i - 2) * 3.5 * s} cy={by} r={1.8 * s} fill="#fff" opacity={0.8 * (1 - rise)} />;
      }) : null}
    </g>
  );
};

// ───────────────────────── backdrops ─────────────────────────

/** Kid backdrop: blue sky, drifting clouds, rising balloons, bunting and confetti. */
export const BalloonSky: React.FC<{bunting?: boolean; balloons?: boolean}> = ({bunting = true, balloons = true}) => {
  const frame = useCurrentFrame();
  const drift = (speed: number, x: number) => ((x + frame * speed + 120) % 520) - 120;
  return (
    <AbsoluteFill>
      <Stage>
        <rect width={360} height={640} fill="url(#cpSky)" />
        <circle cx={300} cy={90} r={120} fill="#fff" opacity={0.18} />
        <Cloud x={drift(0.12, 30)} y={210} s={0.9} opacity={0.85} />
        <Cloud x={drift(0.08, 250)} y={300} s={1.1} opacity={0.9} />
        {balloons ? CANDY.slice(0, 5).map((c, i) => {
          const y = 700 - ((random(`cpsb-y-${i}`) * 700 + frame * (0.25 + random(`cpsb-v-${i}`) * 0.2)) % 760);
          return <Balloon key={i} x={20 + random(`cpsb-x-${i}`) * 320 + Math.sin(frame * 0.03 + i) * 6} y={y} r={9 + random(`cpsb-r-${i}`) * 5} color={c} string={26} sway={3} />;
        }) : null}
        <Cloud x={-10} y={520} s={1.3} />
        <Cloud x={260} y={590} s={1.2} />
        <Cloud x={120} y={610} s={1.4} opacity={1} />
        {bunting ? <Bunting /> : null}
        <ConfettiRain seed="cpsky" count={30} colors={CANDY} speed={1.6} />
      </Stage>
    </AbsoluteFill>
  );
};

/** Grown-up backdrop: midnight purple, sweeping light beams, a mirror ball and gold drift. */
export const MidnightDisco: React.FC<{ball?: boolean; dim?: number; pulse?: number; ballDrop?: number}> = ({ball = true, dim = 0, pulse = 0, ballDrop = 1}) => {
  const frame = useCurrentFrame();
  const sweep = Math.sin(frame * 0.012) * 10;
  return (
    <AbsoluteFill>
      <Stage>
        <rect width={360} height={640} fill="url(#cpDisco)" />
        <g transform={`rotate(${sweep.toFixed(2)} 180 120)`}>
          {[-38, -18, 4, 22, 40].map((a) => {
            const l = Math.tan(((a - 5) * Math.PI) / 180) * 640;
            const r = Math.tan(((a + 5) * Math.PI) / 180) * 640;
            return <path key={a} d={`M180 120L${180 + l} 760L${180 + r} 760Z`} fill="#fff" opacity={0.045 + pulse * 0.03} />;
          })}
        </g>
        {Array.from({length: 14}).map((_, i) => (
          <circle key={i} cx={random(`cpbk-x-${i}`) * 360} cy={random(`cpbk-y-${i}`) * 640} r={10 + random(`cpbk-r-${i}`) * 18}
            fill={['#E8C27A', '#B48CFF', '#FF8FB1'][i % 3]} opacity={0.16 + 0.1 * Math.sin(frame * 0.04 + i) + pulse * 0.08} filter="url(#cpBlur6)" />
        ))}
        {ball ? <g transform={`translate(0 ${(-(1 - ballDrop) * 200).toFixed(1)})`}><DiscoBall cx={180} cy={110} /></g> : null}
        <ConfettiRain seed="cpdisco" count={48} colors={GOLD} speed={0.6} size={0.8} opacity={0.9} />
        <Twinkles seed="cpdtw" count={10} color="#FFF1C1" top={160} />
        {dim ? <rect width={360} height={640} fill="#000" opacity={dim} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};

/** Grown-up photo backdrop: blush gradient, gold and rose balloons, gold drift. */
export const ChampagneBlush: React.FC<{pulse?: number}> = ({pulse = 0}) => (
  <AbsoluteFill>
    <Stage>
      <rect width={360} height={640} fill="url(#cpBlush)" />
      <BobbingBalloon x={40} y={80} r={34} color="#D4A445" fill="url(#cpGoldH)" string={0} phase={0} pulse={pulse} />
      <BobbingBalloon x={88} y={40} r={28} color="#E7A9A0" string={0} phase={1.2} pulse={pulse} />
      <BobbingBalloon x={14} y={150} r={24} color="#F7E7DF" string={0} phase={2.1} pulse={pulse} />
      <BobbingBalloon x={330} y={560} r={36} color="#D4A445" fill="url(#cpGoldH)" string={0} phase={0.7} pulse={pulse} />
      <BobbingBalloon x={282} y={600} r={28} color="#E7A9A0" string={0} phase={1.9} pulse={pulse} />
      <BobbingBalloon x={344} y={480} r={22} color="#FFFFFF" string={0} phase={2.8} pulse={pulse} />
      <ConfettiRain seed="cpblush" count={36} colors={BLUSH} speed={0.5} size={0.75} opacity={0.9} />
      <Twinkles seed="cpbtw" count={10} color="#C9973F" />
    </Stage>
  </AbsoluteFill>
);
