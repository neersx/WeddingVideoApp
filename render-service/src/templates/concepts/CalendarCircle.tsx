// Concept: "circle the date". The wedding month's calendar builds in, the date
// is circled by hand on a bar line, the camera pushes in, and big editorial
// type takes over: SAVE / THE / DATE, one word per beat.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadAllura} from '@remotion/google-fonts/Allura';
import {loadFont as loadCaveat} from '@remotion/google-fonts/Caveat';
import {WeddingProps} from '../types';
import {useBeat, staggerFor} from '../motion/rhythm';
import {KineticText, LightLeak, MotionCaption, Petals, Scene, musicVolume} from '../motion/kit';
import {cityName, dottedDate, parseEventDate} from './shared';

const {fontFamily: serif} = loadPlayfair();
const {fontFamily: sans} = loadInter();
const {fontFamily: script} = loadAllura();
const {fontFamily: hand} = loadCaveat();
const C = {paper: '#FBF7F0', ink: '#2B2420', muted: '#9A8F86', red: '#C8323C', sage: '#8FA58A', line: '#E7DFD4'};
const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const CELL = 128;

const Calendar: React.FC<{date: Date; circleAt: number; zoomAt: number}> = ({date, circleAt, zoomAt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDow = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const target = date.getDate();
  const col = (firstDow + target - 1) % 7;
  const row = Math.floor((firstDow + target - 1) / 7);
  const monthName = date.toLocaleDateString('en-US', {month: 'long'});
  // Hand-drawn circle: a slightly irregular loop that over-shoots its start.
  const draw = interpolate(frame, [circleAt, circleAt + fps * 0.7], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.45, 0, 0.2, 1)});
  const heart = spring({frame: frame - circleAt - fps * 0.6, fps, config: {damping: 9, stiffness: 160}});
  // Push in on the circled date.
  const zoom = interpolate(frame, [zoomAt, zoomAt + fps * 1.1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.6, 0, 0.3, 1)});
  const gridW = CELL * 7;
  const cx = (col + 0.5) * CELL - gridW / 2;
  // Header (month + year + spacing) and weekday row sit above the day grid.
  const gridTop = 322;
  const rows = Math.ceil((firstDow + days) / 7);
  const cy = gridTop + (row + 0.5) * CELL;
  const height = gridTop + rows * CELL;
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
      <div style={{position: 'relative', width: gridW, transform: `scale(${1 + 2.6 * zoom}) translate(${-cx * zoom}px, ${-(cy - height / 2) * zoom}px)`, opacity: 1 - zoom * 0.9}}>
        <div style={{textAlign: 'center'}}>
          <KineticText text={monthName} motion="letters" stagger={2} style={{fontFamily: serif, fontSize: 120, color: C.ink, fontStyle: 'italic'}} />
          <KineticText text={String(year)} motion="rise" start={8} style={{fontFamily: sans, fontSize: 30, letterSpacing: 14, color: C.muted, marginTop: 6}} />
        </div>
        <div style={{display: 'grid', gridTemplateColumns: `repeat(7, ${CELL}px)`, marginTop: 50, borderTop: `2px solid ${C.ink}`}}>
          {DOW.map((d, i) => <div key={`h${i}`} style={{height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: sans, fontSize: 24, fontWeight: 700, color: C.muted}}>{d}</div>)}
          {Array.from({length: firstDow}).map((_, i) => <div key={`e${i}`} />)}
          {Array.from({length: days}).map((_, i) => {
            const appear = interpolate(frame, [10 + i * 0.8, 18 + i * 0.8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
            return <div key={i} style={{height: CELL, borderTop: `1px solid ${C.line}`, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 26, fontFamily: serif, fontSize: 46, color: i + 1 === target ? C.ink : '#6E645C', fontWeight: i + 1 === target ? 700 : 400, opacity: appear, transform: `translateY(${(1 - appear) * 20}px)`}}>{i + 1}</div>;
          })}
        </div>
        <svg width={gridW} height={900} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}}>
          <path
            d={`M ${(col + 0.5) * CELL - 6} ${cy - 64} C ${(col + 0.5) * CELL + 70} ${cy - 70}, ${(col + 0.5) * CELL + 82} ${cy + 52}, ${(col + 0.5) * CELL + 4} ${cy + 56} C ${(col + 0.5) * CELL - 76} ${cy + 58}, ${(col + 0.5) * CELL - 80} ${cy - 46}, ${(col + 0.5) * CELL + 14} ${cy - 62}`}
            fill="none" stroke={C.red} strokeWidth={9} strokeLinecap="round" pathLength={1} strokeDasharray={`${draw} 1`}
          />
          <text x={(col + 0.5) * CELL + 74} y={cy - 54} fontSize={64} fill={C.red} style={{transformBox: 'fill-box', transformOrigin: 'center', transform: `scale(${heart})`, opacity: heart}}>♥</text>
        </svg>
        <div style={{position: 'absolute', left: (col + 0.5) * CELL + 40, top: cy + 66, fontFamily: hand, fontSize: 54, color: C.red, transform: 'rotate(-6deg)', opacity: heart, whiteSpace: 'nowrap'}}>our big day!</div>
      </div>
    </AbsoluteFill>
  );
};

/** One huge word per beat, slammed in. */
const Slam: React.FC<{text: string; at: number; size: number; color?: string; italic?: boolean}> = ({text, at, size, color = C.ink, italic}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (frame < at) return <div style={{height: size * 0.95}} />;
  const s = spring({frame: frame - at, fps, config: {damping: 12, stiffness: 200}});
  return <div style={{fontFamily: serif, fontSize: size, lineHeight: 0.95, color, fontStyle: italic ? 'italic' : 'normal', fontWeight: 700, letterSpacing: -4, transform: `scale(${1.6 - 0.6 * s})`, opacity: Math.min(1, s * 1.5), filter: s < 0.9 ? `blur(${(1 - s) * 10}px)` : 'none'}}>{text}</div>;
};

const Reveal: React.FC<{props: WeddingProps; at: number[]; stagger: number}> = ({props, at, stagger}) => (
  <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center'}}>
    <Slam text="SAVE" at={at[0]} size={250} />
    <Slam text="the" at={at[1]} size={170} color={C.red} italic />
    <Slam text="DATE" at={at[2]} size={250} />
    <KineticText text={`${props.couple.partnerOne} & ${props.couple.partnerTwo}`} motion="letters" start={at[3]} stagger={2} style={{fontFamily: script, fontSize: 130, color: C.ink, marginTop: 60}} />
    <KineticText text={dottedDate(parseEventDate(props.eventDate), props.eventDate)} motion="blur" start={at[3] + stagger * 2} style={{fontFamily: sans, fontSize: 44, letterSpacing: 12, color: C.ink, marginTop: 30}} />
    {cityName(props) ? <KineticText text={cityName(props).toUpperCase()} motion="rise" start={at[3] + stagger * 3} style={{fontFamily: sans, fontSize: 28, letterSpacing: 10, color: C.muted, marginTop: 16}} /> : null}
  </AbsoluteFill>
);

const Closing: React.FC<{stagger: number}> = ({stagger}) => (
  <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: 100}}>
    <MotionCaption text="Mark your calendars" color={C.red} rule={C.red} fontFamily={sans} size={30} />
    <KineticText text="Formal invitation to follow" motion="blur" start={stagger} stagger={stagger} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 84, color: C.ink, marginTop: 50, lineHeight: 1.2}} />
  </AbsoluteFill>
);

export const ConceptCalendarCircle: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const beat = useBeat(props.rhythm, 90);
  const stagger = staggerFor(beat, fps);
  const date = parseEventDate(props.eventDate) ?? new Date(2027, 5, 12);
  const [cal, reveal, closing] = beat.scenes([0.36, 0.44, 0.2]);
  const barIn = (scene: {from: number}, after: number) => (beat.bars.map((b) => b - scene.from).find((b) => b >= after) ?? after);
  const circleAt = barIn(cal, Math.round(fps * 1.6));
  const zoomAt = Math.min(cal.duration - Math.round(fps * 1.2), circleAt + Math.round(fps * 1.8));
  const words = beat.beats.map((b) => b - reveal.from).filter((b) => b >= Math.round(fps * 0.2));
  const at = [0, 1, 2, 3].map((i) => words[i] ?? Math.round(fps * (0.2 + i * 0.6)));
  return (
    <AbsoluteFill style={{background: C.paper}}>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 40%, transparent 55%, rgba(120,90,60,.10) 100%)'}} />
      <Petals colors={['#E9C3C0', '#F3DCD5', '#C9D6C3']} seed="cc" count={8} />
      <Sequence from={cal.from} durationInFrames={cal.duration}><Scene duration={cal.duration} enter="fade"><Calendar date={date} circleAt={circleAt} zoomAt={zoomAt} /></Scene></Sequence>
      <Sequence from={reveal.from} durationInFrames={reveal.duration}><Scene duration={reveal.duration} enter="zoom"><Reveal props={props} at={at} stagger={stagger} /></Scene></Sequence>
      <Sequence from={closing.from} durationInFrames={closing.duration}><Scene duration={closing.duration} enter="slide" last><Closing stagger={stagger} /></Scene></Sequence>
      <LightLeak at={reveal.from} color="#FFE6CF" strength={0.3} />
    </AbsoluteFill>
  );
};
