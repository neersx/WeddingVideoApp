// Confetti Pop — "Balloon Pop", a birthday invitation in two moods.
//
// Kid (age 1–12): a blue balloon sky with bunting. The one photo floats up
// inside a giant balloon and wobbles on the beat; on the first bar confetti
// bursts and the name bounces in. With no photo the age inflates as a balloon
// number. The party plan drops in like bouncing balls, and in the finale the
// candles light one per beat before they're blown out with a confetti cannon.
//
// Grown-up (13+, or no age given): the same beats, eased and gold. The photo
// opens behind a gold arch on a blush backdrop; without one, a mirror ball
// drops into a midnight disco and a cork-pop of gold reveals the foil age.
// The finale clinks two champagne flutes on the beat.
//
// Inputs: couple.partnerOne (the birthday person's name), at most one photo,
// and optional fields.age (1–120) / fields.birthdayMode ('kid' | 'adult').
import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadFredoka} from '@remotion/google-fonts/Fredoka';
import {loadFont as loadPinyon} from '@remotion/google-fonts/PinyonScript';
import {loadFont as loadAbril} from '@remotion/google-fonts/AbrilFatface';
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {WeddingProps} from './types';
import {useBeat, staggerFor, Beat, Scene as Span} from './motion/rhythm';
import {ConfettiBurst, KineticText, MotionCaption, Scene, Sparkles, musicVolume} from './motion/kit';
import {BalloonSky, BobbingBalloon, CANDY, Cake, ChampagneBlush, ConfettiDefs, Flute, GOLD, MidnightDisco, Sparkle, Stage} from './confetti/art';

const {fontFamily: fredoka} = loadFredoka();
const {fontFamily: pinyon} = loadPinyon();
const {fontFamily: abril} = loadAbril();
const {fontFamily: playfair} = loadPlayfair();
const {fontFamily: inter} = loadInter();

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
const INK = '#3B2A6B';
const ADULT_MILESTONES = new Set([16, 18, 21, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100]);

// ───────────────────────── inputs ─────────────────────────

export type BirthdayMode = 'kid' | 'adult';

export const birthdayAge = (props: WeddingProps): number | undefined => {
  const raw = props.fields?.age;
  const n = typeof raw === 'number' ? raw : parseInt(String(raw ?? '').trim(), 10);
  return Number.isFinite(n) && n >= 1 && n <= 120 ? Math.floor(n) : undefined;
};

/** Kid for ages 1–12, grown-up otherwise. An explicit fields.birthdayMode wins. */
export const birthdayMode = (props: WeddingProps, age = birthdayAge(props)): BirthdayMode => {
  const chosen = props.fields?.birthdayMode;
  if (chosen === 'kid' || chosen === 'adult') return chosen;
  return age !== undefined && age <= 12 ? 'kid' : 'adult';
};

const place = (props: WeddingProps) => [props.venue.name, props.venue.city].filter((p) => p && p.trim()).join(', ');
const firstName = (props: WeddingProps) => (props.couple.partnerOne || '').trim() || 'You';
const possessive = (name: string) => (/s$/i.test(name) ? `${name}'` : `${name}'s`);
/** A font size that fits `text` across `width` px, for a face whose characters average `em` wide. */
const fit = (text: string, max: number, width: number, em: number) => Math.round(Math.max(max * 0.38, Math.min(max, width / (Math.max(1, text.length) * em))));

/** Frames after `at` as a springy 0→1 (overshoots when damping is low). */
const useSpring = (at: number, damping = 12, stiffness = 120) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return spring({frame: frame - at, fps, config: {damping, stiffness}});
};
/** Frames after `at` as an eased 0→1 over `seconds` — no overshoot. */
const useEase = (at: number, seconds = 0.8) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return interpolate(frame - at, [0, fps * seconds], [0, 1], {...clamp, easing: easeOut});
};

/** Beats inside a scene, in the scene's local frames. */
const localBeats = (beat: Beat, span: Span) => beat.beats.map((b) => b - span.from).filter((b) => b >= 0 && b < span.duration);
/** First beat at or after `min` (local frames), else `min`. */
const beatAfter = (beats: number[], min: number) => beats.find((b) => b >= min) ?? min;

const centred = (top: number, extra?: React.CSSProperties): React.CSSProperties => ({position: 'absolute', left: 0, right: 0, top, textAlign: 'center', ...extra});
const kidType = (size: number, color = '#fff', shadow = '#FF5A7A'): React.CSSProperties => ({fontFamily: fredoka, fontWeight: 700, fontSize: size, lineHeight: 1, color, textShadow: `9px 12px 0 ${shadow}`});
/** Gold foil with a light sweep at `sweep` (0–1 crosses the text). */
const foil = (sweep: number): React.CSSProperties => {
  const at = -20 + sweep * 140;
  return {
    backgroundImage: `linear-gradient(100deg, rgba(255,255,255,0) ${at - 14}%, rgba(255,255,255,.9) ${at}%, rgba(255,255,255,0) ${at + 14}%), linear-gradient(180deg, #FFF3C9 0%, #E8C27A 40%, #B8862F 62%, #F8E3A3 100%)`,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent',
  };
};

type Ctx = {props: WeddingProps; name: string; age?: number; photo?: string; beat: Beat; stagger: number; pulse: number; span: Span; visibleEnd: number};

// ───────────────────────── kid ─────────────────────────

const Pill: React.FC<{at: number; children: React.ReactNode; bg?: string; color?: string; size?: number; rotate?: number}> = ({at, children, bg = '#fff', color = '#7454D8', size = 42, rotate = 0}) => {
  const s = useSpring(at, 8, 140);
  return (
    <span style={{display: 'inline-block', background: bg, color, fontFamily: fredoka, fontWeight: 700, fontSize: size, letterSpacing: '0.1em', padding: '20px 48px', borderRadius: 999,
      boxShadow: '0 12px 0 rgba(0,0,0,.12)', opacity: Math.min(1, s * 2), transform: `translateY(${(1 - s) * -120}px) rotate(${rotate}deg) scale(${0.6 + 0.4 * s})`}}>{children}</span>
  );
};

/** A word that bounces in with squash & stretch. */
const Bounce: React.FC<{at: number; style: React.CSSProperties; children: React.ReactNode}> = ({at, style, children}) => {
  const s = useSpring(at, 7, 140);
  const squash = 1 + (1 - s) * 0.25;
  return <div style={{...style, opacity: Math.min(1, s * 3), transform: `translateY(${(1 - s) * 160}px) scale(${s / squash}, ${s * squash})`}}>{children}</div>;
};

const KidHeroPhoto: React.FC<Ctx & {popAt: number}> = ({name, age, photo, stagger, pulse, popAt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rise = useSpring(0, 13, 55);
  const punch = frame >= popAt ? Math.exp(-(frame - popAt) / (fps * 0.12)) : 0;
  const bob = Math.sin(frame * 0.06) * 18 - pulse * 16;
  const tilt = Math.sin(frame * 0.05) * 2.5 + pulse * 1.2;
  const size = fit(name, 186, 960, 0.6);
  return (
    <AbsoluteFill>
      <Stage style={{transform: `translateY(${(1 - rise) * 900}px)`}}>
        <BobbingBalloon x={52} y={130} r={30} color="#FF5A7A" phase={0} pulse={pulse} />
        <BobbingBalloon x={312} y={150} r={34} color="#FFD447" phase={1.4} pulse={pulse} />
        <BobbingBalloon x={300} y={392} r={24} color="#7454D8" phase={2.3} pulse={pulse} />
        <BobbingBalloon x={52} y={380} r={26} color="#42C6D7" phase={3.1} pulse={pulse} />
      </Stage>
      <AbsoluteFill style={{transform: `translateY(${((1 - rise) * 1500 + bob).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg) scale(${1 + punch * 0.08})`, transformOrigin: '540px 1150px'}}>
        <Stage>
          <path d="M172 391L180 380L188 391Z" fill="#FF5A7A" />
          <path d="M180 391q10 30 0 50t0 40" stroke="rgba(60,50,80,.5)" strokeWidth={1.5} fill="none" />
        </Stage>
        <div style={{position: 'absolute', left: 204, top: 354, width: 672, height: 792, borderRadius: '50%', overflow: 'hidden', border: '27px solid #FF5A7A', boxSizing: 'border-box', background: '#FFD9E4'}}>
          {photo ? <Img src={photo} pauseWhenLoading style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 32%'}} /> : null}
          <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 35% 30%, rgba(0,0,0,0) 55%, rgba(60,10,40,.28) 100%)'}} />
        </div>
        <div style={{position: 'absolute', left: 267, top: 522, width: 42, height: 132, borderRadius: '50%', background: '#fff', opacity: 0.7, transform: 'rotate(-24deg)'}} />
      </AbsoluteFill>
      <div style={centred(138)}><Pill at={stagger}>YOU'RE INVITED!</Pill></div>
      <Bounce at={popAt} style={{...centred(1350), ...kidType(size)}}>{name}</Bounce>
      <div style={centred(1560)}>
        {age !== undefined ? (
          <Bounce at={popAt + stagger} style={{display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 30}}>
            <span style={{fontFamily: fredoka, fontWeight: 700, fontSize: 72, color: INK}}>is turning</span>
            <span style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 234, height: 234, padding: '0 30px', boxSizing: 'border-box', borderRadius: 117,
              background: '#FFD447', color: '#FF5A7A', fontFamily: fredoka, fontWeight: 700, fontSize: age > 99 ? 120 : 174, boxShadow: '0 15px 0 #E3A800', transform: `rotate(${-8 + pulse * 3}deg)`}}>{age}</span>
          </Bounce>
        ) : <Pill at={popAt + stagger} bg="#FF5A7A" color="#fff" size={56} rotate={-3}>BIRTHDAY PARTY!</Pill>}
      </div>
      <ConfettiBurst at={popAt} colors={CANDY} seed="cp-kid-pop" count={110} x={540} y={750} />
    </AbsoluteFill>
  );
};

/** No photo: the age inflates as a glossy balloon number. */
const KidHeroNumber: React.FC<Ctx & {popAt: number}> = ({name, age, stagger, pulse, popAt}) => {
  const frame = useCurrentFrame();
  const inflate = useSpring(stagger * 2, 6, 90);
  const big = age !== undefined ? String(age) : 'PARTY!';
  const bigSize = age !== undefined ? (big.length === 1 ? 360 : big.length === 2 ? 250 : 180) : fit(big, 200, 330, 0.62);
  const sx = inflate * (1 + 0.05 * pulse);
  const sy = inflate * (1 - 0.05 * pulse);
  const sway = Math.sin(frame * 0.04) * 3;
  const top = age !== undefined ? name.toUpperCase() : possessive(name).toUpperCase();
  return (
    <AbsoluteFill>
      <Stage style={{fontFamily: fredoka}}>
        <BobbingBalloon x={48} y={470} r={26} color="#FF5A7A" string={60} phase={0.5} pulse={pulse} />
        <BobbingBalloon x={312} y={500} r={28} color="#42C6D7" string={60} phase={1.7} pulse={pulse} />
        <BobbingBalloon x={320} y={200} r={22} color="#7454D8" string={50} phase={2.6} pulse={pulse} />
        <g transform={`translate(180 330) rotate(${sway.toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-180 -330)`} opacity={Math.min(1, inflate * 2)}>
          <path d="M180 470q12 40 0 70t0 60" stroke="rgba(60,50,80,.5)" strokeWidth={1.6} fill="none" />
          <text x={180} y={455} textAnchor="middle" fontWeight={700} fontSize={bigSize} fill="#E06A1A" opacity={0.35} transform="translate(8 10)">{big}</text>
          <text x={180} y={455} textAnchor="middle" fontWeight={700} fontSize={bigSize} fill="url(#cpNumber)" stroke="#fff" strokeWidth={7} paintOrder="stroke">{big}</text>
          <text x={180} y={455} textAnchor="middle" fontWeight={700} fontSize={bigSize} fill="url(#cpGloss)">{big}</text>
        </g>
        <defs>
          <linearGradient id="cpGloss" x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={0.55} />
            <stop offset=".4" stopColor="#fff" stopOpacity={0} />
          </linearGradient>
        </defs>
      </Stage>
      <div style={centred(170)}>
        <KineticText text={top} motion="pop" start={0} stagger={3} style={{...kidType(fit(top, 150, 940, 0.66), '#fff', '#7454D8')}} />
      </div>
      <Bounce at={stagger} style={{...centred(340), fontFamily: fredoka, fontWeight: 700, fontSize: 66, letterSpacing: '0.2em', color: INK}}>{age !== undefined ? 'TURNS' : 'BIRTHDAY'}</Bounce>
      <div style={centred(1600)}><Pill at={popAt + stagger} bg="#FF5A7A" color="#fff" size={78} rotate={-3}>Let's Party!</Pill></div>
      <ConfettiBurst at={popAt} colors={CANDY} seed="cp-kid-num" count={100} x={540} y={900} />
    </AbsoluteFill>
  );
};

const KidMessage: React.FC<Ctx> = ({props, stagger}) => {
  const text = props.message?.trim() || 'Come for cake, games and giggles — the party just isn\'t the same without you!';
  const size = text.length > 150 ? 54 : text.length > 90 ? 62 : 72;
  const card = useSpring(0, 9, 110);
  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: 90}}>
      <div style={{background: 'rgba(255,255,255,.92)', borderRadius: 80, padding: '100px 70px', border: '10px solid #FFD447', boxShadow: '24px 26px 0 rgba(116,84,216,.25)', textAlign: 'center',
        transform: `translateY(${(1 - card) * -300}px) rotate(${(1 - card) * -6}deg)`}}>
        <MotionCaption text="Cake · games · giggles" color="#FF5A7A" fontFamily={fredoka} size={32} style={{fontWeight: 700}} />
        <KineticText text={text} motion="pop" start={stagger} stagger={Math.max(2, Math.round(stagger / 2))} style={{fontFamily: fredoka, fontWeight: 600, fontSize: size, color: '#24213A', lineHeight: 1.3, marginTop: 50}} />
      </div>
    </AbsoluteFill>
  );
};

const Ticket: React.FC<{label: string; value: string; color: string; at: number; rotate: number}> = ({label, value, color, at, rotate}) => {
  const s = useSpring(at, 8, 130);
  return (
    <div style={{position: 'relative', margin: '0 90px 48px', padding: '48px 60px 48px 210px', borderRadius: 60, background: color, color: '#fff', textAlign: 'left',
      boxShadow: '0 18px 0 rgba(40,20,60,.15)', opacity: Math.min(1, s * 3), transform: `translateY(${(1 - s) * -420}px) rotate(${rotate}deg)`}}>
      <span style={{position: 'absolute', left: 48, top: '50%', marginTop: -60, width: 120, height: 120, borderRadius: 60, background: 'rgba(255,255,255,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: fredoka, fontWeight: 700, fontSize: 30, letterSpacing: '0.05em'}}>{label}</span>
      <span style={{fontFamily: fredoka, fontWeight: 700, fontSize: value.length > 26 ? 50 : 58, lineHeight: 1.2, display: 'block'}}>{value}</span>
    </div>
  );
};

const kidCandles = (age?: number) => (age !== undefined && age <= 8 ? {candles: age, numeral: undefined} : {candles: 1, numeral: age !== undefined ? String(age) : undefined});

const KidDetails: React.FC<Ctx> = ({props, age, beat, stagger}) => {
  const frame = useCurrentFrame();
  const step = Math.max(stagger, Math.round(beat.beat));
  const rows = [
    {label: 'WHEN', value: props.eventDate || 'Save the date'},
    ...(place(props) ? [{label: 'WHERE', value: place(props)}] : []),
    ...(props.schedule ?? []).filter((r) => r.name?.trim()).slice(0, 2).map((r) => ({label: r.name.slice(0, 6).toUpperCase(), value: r.time || ''})),
    {label: 'BRING', value: 'Your biggest smile!'},
  ].slice(0, 4);
  const cakeIn = useSpring(stagger + rows.length * step, 12, 90);
  const {candles, numeral} = kidCandles(age);
  return (
    <AbsoluteFill>
      <Stage style={{fontFamily: fredoka}}>
        <g transform={`translate(286 92) rotate(${16 + Math.sin(frame * 0.25) * 9})`}>
          <path d="M0 -44L28 20H-28Z" fill="#7454D8" />
          <path d="M-14 -12L14 -12M-21 4L21 4" stroke="#FFD447" strokeWidth={5} />
          <circle cx={0} cy={-46} r={8} fill="#FF5A7A" />
        </g>
        <g transform={`translate(0 ${((1 - cakeIn) * 260).toFixed(1)})`}>
          <Cake cx={180} base={612} w={150} candles={candles} numeral={numeral} lit={() => 0} />
        </g>
      </Stage>
      <div style={centred(230)}>
        <KineticText text="Party Plan" motion="pop" stagger={stagger} style={kidType(138, '#fff', '#7454D8')} />
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 500}}>
        {rows.map((row, i) => <Ticket key={i} label={row.label} value={row.value} color={CANDY[[0, 2, 3, 4][i]]} at={stagger + i * step} rotate={[-2, 1.5, -1, 1][i]} />)}
      </div>
    </AbsoluteFill>
  );
};

const KidFinale: React.FC<Ctx> = ({props, age, beat, span, stagger, visibleEnd, pulse}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {candles, numeral} = kidCandles(age);
  const count = numeral ? 1 : candles;
  // Light the candles one per beat — faster when time is short — then blow
  // them out on a beat about a second before the closing card covers the cake.
  const beats = localBeats(beat, span);
  const endLocal = Math.min(span.duration, visibleEnd - span.from);
  const blowTarget = endLocal - Math.round(fps * 1.1);
  const interval = Math.max(fps * 0.12, Math.min(beat.beat, (blowTarget - stagger - fps * 0.35) / count));
  const lightAt = Array.from({length: count}, (_, i) => Math.round(stagger + i * interval));
  const nearBeat = beats.filter((b) => Math.abs(b - blowTarget) <= fps * 0.3).sort((a, b) => Math.abs(a - blowTarget) - Math.abs(b - blowTarget))[0];
  const blowAt = Math.max(lightAt[count - 1] + Math.round(fps * 0.35), nearBeat ?? blowTarget);
  const out = interpolate(frame - blowAt, [0, fps * 0.25], [0, 1], clamp);
  const lit = (i: number) => interpolate(frame - lightAt[i], [0, fps * 0.2], [0, 1], clamp) * (1 - out);
  const smoke = frame >= blowAt ? interpolate(frame - blowAt, [0, fps * 1.4], [0.01, 1], clamp) : 0;
  return (
    <AbsoluteFill>
      <Stage style={{fontFamily: fredoka}}>
        <BobbingBalloon x={50} y={300} r={30} color="#FF5A7A" string={80} phase={0.3} pulse={pulse} />
        <BobbingBalloon x={316} y={270} r={32} color="#FFD447" string={80} phase={1.6} pulse={pulse} />
        <Cake cx={180} base={560} w={190} candles={candles} numeral={numeral} lit={lit} smoke={smoke} />
      </Stage>
      <div style={centred(260)}>
        <KineticText text={frame >= blowAt ? 'Yaaay!' : 'Make a wish!'} motion="pop" stagger={stagger} start={frame >= blowAt ? blowAt : 0} style={kidType(138)} />
      </div>
      <Bounce at={stagger * 2} style={{...centred(450), fontFamily: fredoka, fontWeight: 700, fontSize: 58, color: INK, padding: '0 60px'}}>
        See you at {possessive(firstName(props))} party!
      </Bounce>
      <ConfettiBurst at={blowAt} colors={CANDY} seed="cp-kid-blow" count={120} x={540} y={1050} />
    </AbsoluteFill>
  );
};

// ───────────────────────── grown-up ─────────────────────────

const Reveal: React.FC<{at: number; seconds?: number; style?: React.CSSProperties; children: React.ReactNode}> = ({at, seconds = 0.9, style, children}) => {
  const t = useEase(at, seconds);
  return <div style={{...style, opacity: t, transform: `translateY(${(1 - t) * 40}px)`, filter: t < 0.98 ? `blur(${(1 - t) * 10}px)` : undefined}}>{children}</div>;
};

/** The age (or a word) in gold foil, revealed at `at` with a light sweep. */
const FoilWord: React.FC<{at: number; text: string; size: number; milestone?: boolean; family?: string}> = ({at, text, size, milestone, family = abril}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = useEase(at, 1.1);
  const since = frame - at;
  const cycle = milestone ? fps * 2.4 : 1e9;
  const sweep = since < 0 ? 0 : Math.min(1, (since % cycle) / (fps * 1.1));
  return (
    <div style={{fontFamily: family, fontSize: size, lineHeight: 1, opacity: t, transform: `scale(${1.08 - 0.08 * t})`, display: 'inline-block', paddingBottom: size * 0.08, ...foil(sweep)}}>{text}</div>
  );
};

const AdultHeroPhoto: React.FC<Ctx & {popAt: number}> = ({name, age, photo, span, stagger, pulse, popAt}) => {
  const frame = useCurrentFrame();
  const open = useEase(0, 1.1);
  const draw = useEase(Math.round(stagger / 2), 1.6);
  const push = interpolate(frame, [0, span.duration], [1.0, 1.05], clamp);
  const size = fit(name, 186, 900, 0.42);
  return (
    <AbsoluteFill>
      <ChampagneBlush pulse={pulse * 0.5} />
      <div style={{position: 'absolute', left: 216, top: 366, width: 648, height: 954, borderRadius: '324px 324px 0 0', overflow: 'hidden', background: '#EBCFC5',
        opacity: open, clipPath: `inset(${((1 - open) * 100).toFixed(1)}% 0 0 0)`}}>
        {photo ? <Img src={photo} pauseWhenLoading style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 30%', transform: `scale(${push})`}} /> : null}
      </div>
      <Stage>
        <path d="M72 440V230A108 108 0 0 1 288 230V440Z" fill="none" stroke="url(#cpGoldH)" strokeWidth={5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
        <path d="M60 452V230A120 120 0 0 1 300 230V452" fill="none" stroke="#C9973F" strokeWidth={1} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
        <Sparkle x={300} y={140} s={12 * (0.7 + 0.3 * Math.sin(frame * 0.1))} color="#C9973F" />
        <Sparkle x={62} y={300} s={8 * (0.7 + 0.3 * Math.sin(frame * 0.13 + 1))} color="#C9973F" />
      </Stage>
      <div style={centred(270)}><MotionCaption text="You're invited" color="#9B6B58" fontFamily={inter} size={32} style={{fontWeight: 600}} /></div>
      <Reveal at={stagger * 2} style={{...centred(1360), fontFamily: pinyon, fontSize: size, lineHeight: 1.1, color: '#7A4A3A'}}>{name}</Reveal>
      <div style={{...centred(1580), display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 28}}>
        <Reveal at={popAt} style={{fontFamily: playfair, fontStyle: 'italic', fontSize: 64, color: '#7A4A3A'}}>{age !== undefined ? 'turns' : 'is celebrating'}</Reveal>
        {age !== undefined ? <FoilWord at={popAt + Math.round(stagger / 2)} text={String(age)} size={174} milestone={ADULT_MILESTONES.has(age)} /> : null}
      </div>
    </AbsoluteFill>
  );
};

const AdultHeroNumber: React.FC<Ctx & {popAt: number}> = ({props, name, age, stagger, popAt}) => {
  const word = age !== undefined ? String(age) : 'Party!';
  const size = age !== undefined ? (word.length >= 3 ? 470 : 600) : fit(word, 330, 900, 0.62);
  const caption = age === undefined ? "It's a birthday" : ADULT_MILESTONES.has(age) ? `The big ${age}` : "Let's celebrate";
  return (
    <AbsoluteFill>
      <Reveal at={stagger} seconds={1.1} style={{...centred(age !== undefined ? 590 : 640), fontFamily: pinyon, fontSize: fit(name, 204, 900, 0.42), lineHeight: 1.1, color: '#F5DFA8'}}>{name}</Reveal>
      <div style={centred(age !== undefined ? 800 : 880)}><FoilWord at={popAt} text={word} size={size} milestone={age !== undefined && ADULT_MILESTONES.has(age)} /></div>
      <div style={centred(1440)}><MotionCaption text={caption} start={popAt + stagger} color="#F5DFA8" fontFamily={inter} size={36} rule="#C9973F" style={{fontWeight: 600}} /></div>
      {props.eventDate ? <Reveal at={popAt + stagger * 2} style={{...centred(1590), fontFamily: playfair, fontStyle: 'italic', fontSize: 50, color: '#D8CDE8'}}>{props.eventDate}</Reveal> : null}
      <ConfettiBurst at={popAt} colors={GOLD} seed="cp-adult-cork" count={70} x={540} y={980} />
    </AbsoluteFill>
  );
};

const AdultMessage: React.FC<Ctx> = ({props, stagger}) => {
  const text = props.message?.trim() || 'Join us for an evening of good food, great music and even better company.';
  const size = text.length > 150 ? 62 : text.length > 90 ? 72 : 84;
  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: '0 110px', textAlign: 'center'}}>
      <MotionCaption text="Join the celebration" color="#E8C27A" fontFamily={inter} size={34} rule="#C9973F" style={{fontWeight: 700}} />
      <KineticText text={text} motion="blur" start={stagger} stagger={Math.max(2, Math.round(stagger / 2))} style={{fontFamily: playfair, fontStyle: 'italic', fontSize: size, lineHeight: 1.35, color: '#FBF4E6', marginTop: 70}} />
    </AbsoluteFill>
  );
};

const DetailRow: React.FC<{label: string; value: string; at: number}> = ({label, value, at}) => {
  const t = useEase(at, 0.9);
  return (
    <div style={{marginBottom: 54, opacity: t, transform: `translateY(${(1 - t) * 30}px)`}}>
      <div style={{fontFamily: inter, fontWeight: 700, fontSize: 30, letterSpacing: `${0.6 - 0.3 * t}em`, color: '#E8C27A'}}>{label}</div>
      <div style={{fontFamily: playfair, fontSize: value.length > 28 ? 56 : 66, color: '#fff', marginTop: 12, lineHeight: 1.2}}>{value}</div>
    </div>
  );
};

const AdultDetails: React.FC<Ctx> = ({props, beat, span, stagger}) => {
  const step = Math.max(stagger, Math.round(beat.beat));
  const card = useEase(0, 0.9);
  const rows = [
    {label: 'WHEN', value: props.eventDate || 'Save the date'},
    ...(props.venue.name?.trim() ? [{label: 'WHERE', value: props.venue.name.trim()}] : []),
    ...(props.venue.city?.trim() ? [{label: 'CITY', value: props.venue.city.trim()}] : []),
    ...(props.schedule ?? []).filter((r) => r.name?.trim()).slice(0, 2).map((r) => ({label: r.name.toUpperCase(), value: r.time || ''})),
  ].slice(0, 4);
  const fill = interpolate(useCurrentFrame(), [stagger, span.duration * 0.8], [0, 1], {...clamp, easing: easeOut});
  return (
    <AbsoluteFill>
      <Stage><Flute x={300} y={610} rot={8} s={0.9} fill={fill} /></Stage>
      <div style={{position: 'absolute', left: 102, right: 102, top: 290, padding: '90px 72px 40px', border: '3px solid rgba(232,194,122,.7)', borderRadius: 18, background: 'rgba(10,8,20,.55)', textAlign: 'center',
        opacity: card, transform: `translateY(${(1 - card) * 60}px)`}}>
        <div style={{fontFamily: playfair, fontStyle: 'italic', fontSize: 90, color: '#F5DFA8', marginBottom: 66}}>The Details</div>
        {rows.map((row, i) => <DetailRow key={i} label={row.label} value={row.value} at={stagger + i * step} />)}
      </div>
    </AbsoluteFill>
  );
};

const AdultFinale: React.FC<Ctx> = ({props, name, age, beat, span, stagger}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const clinkAt = beatAfter(localBeats(beat, span), Math.round(fps * 0.9));
  const approach = interpolate(frame, [0, clinkAt], [0, 1], {...clamp, easing: Easing.bezier(0.5, 0, 0.75, 0)});
  const recoil = frame >= clinkAt ? Math.exp(-(frame - clinkAt) / (fps * 0.18)) * Math.sin((frame - clinkAt) * 0.9) : 0;
  const flash = frame >= clinkAt ? Math.exp(-(frame - clinkAt) / (fps * 0.35)) : 0;
  const lx = 60 + 90 * approach - recoil * 6;
  const rx = 302 - 90 * approach + recoil * 6;
  const second = age !== undefined ? `${age}!` : `${name}!`;
  return (
    <AbsoluteFill>
      <Stage>
        <Flute x={lx} y={580} rot={-14} s={1.25} />
        <Flute x={rx} y={580} rot={14} s={1.25} />
        {flash > 0.01 ? <Sparkle x={181} y={338} s={10 + 26 * flash} color="#FFF1C1" opacity={Math.min(1, flash * 1.5)} /> : null}
      </Stage>
      <Reveal at={0} style={{...centred(200), fontFamily: pinyon, fontSize: 174, lineHeight: 1.1, color: '#F5DFA8'}}>Cheers to</Reveal>
      <div style={centred(390)}><FoilWord at={stagger} text={second} size={age !== undefined ? 258 : fit(second, 230, 900, 0.6)} milestone /></div>
      {place(props) ? <Reveal at={clinkAt} style={{...centred(1790), fontFamily: inter, fontWeight: 600, fontSize: 32, letterSpacing: '0.3em', color: '#F5DFA8', textTransform: 'uppercase'}}>{place(props)}</Reveal> : null}
      <ConfettiBurst at={clinkAt} colors={GOLD} seed="cp-adult-clink" count={70} x={543} y={1014} />
    </AbsoluteFill>
  );
};

// ───────────────────────── composition ─────────────────────────

export const ConfettiPop: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const age = birthdayAge(props);
  const mode = birthdayMode(props, age);
  const kid = mode === 'kid';
  const beat = useBeat(props.rhythm, kid ? 120 : 100);
  const stagger = staggerFor(beat, fps);
  const pulse = beat.pulse(frame, kid ? 0.18 : 0.3);
  const photo = props.photos?.find(Boolean);
  const [hero, message, details, finale] = beat.scenes([0.3, 0.18, 0.22, 0.3]);
  // The shared closing card covers the last ~12% (see Watermark.tsx); time the finale's payoff before it.
  const visibleEnd = durationInFrames - Math.min(Math.round(fps * 2.5), Math.round(durationInFrames * 0.12));
  const popAt = beatAfter(localBeats(beat, hero), Math.round(fps * (kid ? 1.2 : 0.9)));
  const name = firstName(props);
  const ctx = (span: Span): Ctx => ({props, name, age, photo, beat, stagger, pulse, span, visibleEnd});

  // Grown-up: the mirror ball drops in for the opening and lifts away after it; the room dims for reading.
  const ballIn = spring({frame, fps, config: {damping: 14, stiffness: 60}});
  const ballOut = spring({frame: frame - (hero.from + hero.duration - Math.round(fps * 0.5)), fps, config: {damping: 16, stiffness: 80}});
  const dim = interpolate(frame, [message.from - fps * 0.3, message.from, finale.from - fps * 0.3, finale.from], [0, 0.3, 0.3, 0], clamp);
  const milestone = age !== undefined && (kid ? age === 1 : ADULT_MILESTONES.has(age));

  return (
    <AbsoluteFill style={{background: kid ? '#BFE6FF' : '#0C0A17'}}>
      <ConfettiDefs />
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      {kid ? <BalloonSky /> : <MidnightDisco pulse={pulse} dim={dim} ballDrop={ballIn * (1 - ballOut)} />}
      {!kid && milestone ? <Sparkles count={18} color="#F5DFA8" seed="cp-milestone" pulse={pulse} /> : null}

      <Sequence from={hero.from} durationInFrames={hero.duration}>
        <Scene duration={hero.duration} enter={kid ? 'drop' : 'fade'}>
          {kid
            ? photo ? <KidHeroPhoto {...ctx(hero)} popAt={popAt} /> : <KidHeroNumber {...ctx(hero)} popAt={popAt} />
            : photo ? <AdultHeroPhoto {...ctx(hero)} popAt={popAt} /> : <AdultHeroNumber {...ctx(hero)} popAt={popAt} />}
        </Scene>
      </Sequence>
      <Sequence from={message.from} durationInFrames={message.duration}>
        <Scene duration={message.duration} enter={kid ? 'drop' : 'fade'}>{kid ? <KidMessage {...ctx(message)} /> : <AdultMessage {...ctx(message)} />}</Scene>
      </Sequence>
      <Sequence from={details.from} durationInFrames={details.duration}>
        <Scene duration={details.duration} enter={kid ? 'zoom' : 'slide'}>{kid ? <KidDetails {...ctx(details)} /> : <AdultDetails {...ctx(details)} />}</Scene>
      </Sequence>
      <Sequence from={finale.from} durationInFrames={finale.duration}>
        <Scene duration={finale.duration} enter={kid ? 'zoom' : 'fade'} last>{kid ? <KidFinale {...ctx(finale)} /> : <AdultFinale {...ctx(finale)} />}</Scene>
      </Sequence>

      {/* Kids get a confetti burst at every scene change. */}
      {kid ? [message.from, details.from, finale.from].map((at, i) => <ConfettiBurst key={at} at={at} colors={CANDY} seed={`cp-cut-${i}`} count={50} y={960} />) : null}
    </AbsoluteFill>
  );
};
