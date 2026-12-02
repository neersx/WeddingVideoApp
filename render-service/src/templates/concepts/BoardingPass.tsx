// Concept: destination-wedding save-the-date as a boarding pass. A plane draws
// its route, the pass fills itself in field by field on the beat, and a
// "Save the date" stamp lands on a bar line.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadSpaceMono} from '@remotion/google-fonts/SpaceMono';
import {loadFont as loadAllura} from '@remotion/google-fonts/Allura';
import {WeddingProps} from '../types';
import {useBeat, staggerFor} from '../motion/rhythm';
import {KineticText, LightLeak, MotionCaption, Scene, musicVolume} from '../motion/kit';
import {cityName, initials, parseEventDate, ticketDate} from './shared';

const {fontFamily: sans} = loadInter();
const {fontFamily: mono} = loadSpaceMono();
const {fontFamily: script} = loadAllura();
const C = {sky1: '#BFE1F2', sky2: '#F7E6D6', navy: '#1F2A44', coral: '#E4572E', muted: '#7C8597', paper: '#FFFDF8', line: '#E3DED6'};

const Plane: React.FC<{size?: number; color?: string; style?: React.CSSProperties}> = ({size = 70, color = C.navy, style}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={style}><path fill={color} d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" /></svg>
);

const Sky: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${C.sky1} 0%, #E3EEF2 55%, ${C.sky2} 100%)`, overflow: 'hidden'}}>
      {Array.from({length: 7}).map((_, i) => {
        const w = 380 + random(`bp-c-${i}`) * 420;
        const x = ((random(`bp-x-${i}`) * 1500 + frame * (0.6 + random(`bp-v-${i}`))) % 1900) - 500;
        return <div key={i} style={{position: 'absolute', left: x, top: 120 + random(`bp-y-${i}`) * 1650, width: w, height: w * 0.32, borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 60%, rgba(255,255,255,.95) 0%, rgba(255,255,255,.6) 45%, transparent 72%)'}} />;
      })}
    </AbsoluteFill>
  );
};

/** Opening: the plane flies a dotted arc that draws behind it. */
const Departure: React.FC<{stagger: number; duration: number}> = ({stagger, duration}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, duration * 0.8], [0, 1], {extrapolateRight: 'clamp'});
  const path = 'M 80 1180 Q 540 560 1000 900';
  // Point and heading on the quadratic curve at p.
  const q = (t: number) => ({x: (1 - t) ** 2 * 80 + 2 * (1 - t) * t * 540 + t ** 2 * 1000, y: (1 - t) ** 2 * 1180 + 2 * (1 - t) * t * 560 + t ** 2 * 900});
  const a = q(p);
  const b = q(Math.min(1, p + 0.01));
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 90;
  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        {/* Faint dotted route, with the travelled part drawn solid behind the plane. */}
        <path d={path} fill="none" stroke={C.navy} strokeWidth={5} strokeDasharray="6 20" strokeLinecap="round" opacity={0.22} />
        <path d={path} fill="none" stroke={C.navy} strokeWidth={4} strokeLinecap="round" pathLength={1} strokeDasharray={`${p} 1`} opacity={0.55} />
      </svg>
      <Plane size={110} style={{position: 'absolute', left: a.x - 55, top: a.y - 55, transform: `rotate(${angle}deg)`}} />
      <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center', paddingTop: 380, textAlign: 'center'}}>
        <MotionCaption text="Now boarding" color={C.coral} rule={C.coral} fontFamily={sans} size={30} />
        <KineticText text="You’re invited" motion="blur" start={stagger} stagger={stagger} style={{fontFamily: script, fontSize: 170, color: C.navy, marginTop: 40}} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Field: React.FC<{label: string; value: string; at: number; big?: boolean; align?: 'left' | 'right'}> = ({label, value, at, big, align = 'left'}) => {
  const frame = useCurrentFrame();
  // Typed in, one character per frame, like a printer.
  const shown = value.slice(0, Math.max(0, frame - at));
  return (
    <div style={{textAlign: align, opacity: frame >= at ? 1 : 0.0}}>
      <div style={{fontFamily: sans, fontSize: 22, letterSpacing: 4, color: C.muted, textTransform: 'uppercase'}}>{label}</div>
      <div style={{fontFamily: mono, fontSize: big ? 92 : 44, color: C.navy, fontWeight: 700, marginTop: 6, minHeight: big ? 100 : 52}}>{shown}</div>
    </div>
  );
};

const Pass: React.FC<{props: WeddingProps; times: number[]; stampAt: number}> = ({props, times, stampAt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rise = spring({frame, fps, config: {damping: 15, stiffness: 80}});
  const date = parseEventDate(props.eventDate);
  const to = cityName(props) || 'Our wedding';
  const code = to.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'WED';
  const flight = `${initials(props)} ${date ? `${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}` : '0001'}`;
  const stamp = spring({frame: frame - stampAt, fps, config: {damping: 11, stiffness: 180}});
  const bars = interpolate(frame, [times[6] ?? 0, (times[6] ?? 0) + fps * 0.8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
      <div style={{width: 900, background: C.paper, borderRadius: 44, boxShadow: '0 40px 90px rgba(31,42,68,.25)', transform: `translateY(${(1 - rise) * 1300}px) rotate(${(1 - rise) * 6}deg)`, position: 'relative', overflow: 'hidden'}}>
        <div style={{background: C.navy, color: '#fff', padding: '34px 50px', display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
          <div style={{fontFamily: sans, fontSize: 30, letterSpacing: 6, fontWeight: 700}}>BOARDING PASS</div>
          <div style={{display: 'flex', alignItems: 'center', gap: 14, fontFamily: sans, fontSize: 26}}><Plane size={44} color="#fff" style={{transform: 'rotate(90deg)'}} /> Wedding Air</div>
        </div>
        <div style={{padding: '50px 56px 30px'}}>
          <Field label="Passenger" value="You + Guest" at={times[0]} />
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 46}}>
            <Field label="From" value="YOU" at={times[1]} big />
            <Plane size={84} style={{transform: 'rotate(90deg)', marginBottom: 20, opacity: frame >= times[1] ? 1 : 0}} />
            <Field label="To" value={code} at={times[1] + 4} big align="right" />
          </div>
          <div style={{display: 'flex', justifyContent: 'space-between', fontFamily: sans, fontSize: 26, color: C.muted, marginTop: -6}}><span>Wherever you are</span><span>{to}</span></div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40, marginTop: 50}}>
            <Field label="Date" value={ticketDate(date, props.eventDate || 'TBA')} at={times[2]} />
            <Field label="Flight" value={flight} at={times[3]} align="right" />
            <Field label="Gate" value="LOVE" at={times[4]} />
            <Field label="Seat" value="FRONT ROW" at={times[5]} align="right" />
          </div>
        </div>
        <div style={{borderTop: `4px dashed ${C.line}`, margin: '20px 0 0', position: 'relative'}}>
          <div style={{position: 'absolute', left: -30, top: -32, width: 60, height: 60, borderRadius: 99, background: '#DCE9EE'}} />
          <div style={{position: 'absolute', right: -30, top: -32, width: 60, height: 60, borderRadius: 99, background: '#DCE9EE'}} />
        </div>
        <div style={{display: 'flex', gap: 7, padding: '44px 56px 50px', height: 200, alignItems: 'stretch'}}>
          {Array.from({length: 44}).map((_, i) => <div key={i} style={{width: 4 + Math.round(random(`bp-bar-${i}`) * 9), background: C.navy, opacity: i / 44 < bars ? 1 : 0}} />)}
        </div>
        {frame >= stampAt ? (
          <div style={{position: 'absolute', left: 90, bottom: 60, border: `8px solid ${C.coral}`, borderRadius: 20, padding: '18px 34px', color: C.coral, fontFamily: sans, fontWeight: 900, fontSize: 58, letterSpacing: 4, transform: `rotate(-14deg) scale(${3 - 2 * stamp})`, opacity: Math.min(1, stamp * 1.4) * 0.9, textAlign: 'center', lineHeight: 1.05}}>SAVE<br />THE DATE</div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

const Arrival: React.FC<{props: WeddingProps; stagger: number}> = ({props, stagger}) => (
  <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: 90}}>
    <MotionCaption text="Final destination" color={C.coral} rule={C.coral} fontFamily={sans} size={30} />
    <KineticText text={`${props.couple.partnerOne} & ${props.couple.partnerTwo}`} motion="letters" start={stagger} stagger={2} style={{fontFamily: script, fontSize: 150, color: C.navy, marginTop: 50, lineHeight: 1.05}} />
    <KineticText text="are getting married" motion="blur" start={stagger * 2} style={{fontFamily: sans, fontSize: 46, color: C.navy, marginTop: 20, letterSpacing: 2}} />
    <KineticText text={`${ticketDate(parseEventDate(props.eventDate), props.eventDate)}${cityName(props) ? ` · ${cityName(props)}` : ''}`} motion="rise" start={stagger * 3} style={{fontFamily: mono, fontSize: 40, color: C.coral, marginTop: 50}} />
    <KineticText text="Formal invitation to follow" motion="rise" start={stagger * 4} style={{fontFamily: sans, fontSize: 30, color: C.muted, marginTop: 70, fontStyle: 'italic'}} />
  </AbsoluteFill>
);

export const ConceptBoardingPass: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const beat = useBeat(props.rhythm, 104);
  const stagger = staggerFor(beat, fps);
  const [open, pass, arrival] = beat.scenes([0.17, 0.55, 0.28]);
  // Fields land on successive beats once the pass has slid in.
  const local = beat.beats.map((b) => b - pass.from).filter((b) => b >= fps * 0.7);
  const times = Array.from({length: 7}, (_, i) => local[i] ?? Math.round(fps * (0.7 + i * 0.6)));
  const stampAt = beat.bars.map((b) => b - pass.from).find((b) => b > times[6] + fps * 0.4) ?? times[6] + fps;
  return (
    <AbsoluteFill>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <Sky />
      <Sequence from={open.from} durationInFrames={open.duration}><Scene duration={open.duration} enter="fade"><Departure stagger={stagger} duration={open.duration} /></Scene></Sequence>
      <Sequence from={pass.from} durationInFrames={pass.duration}><Scene duration={pass.duration} enter="fade"><Pass props={props} times={times} stampAt={stampAt} /></Scene></Sequence>
      <Sequence from={arrival.from} durationInFrames={arrival.duration}><Scene duration={arrival.duration} enter="wipe" last><Arrival props={props} stagger={stagger} /></Scene></Sequence>
      <LightLeak at={arrival.from} color="#FFE3C2" strength={0.35} />
    </AbsoluteFill>
  );
};
