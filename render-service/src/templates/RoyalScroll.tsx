// Royal Scroll — a royal proclamation (Shahi Farmaan). A wax seal with the
// couple's initials splits on the first bar, the parchment unrolls from its
// centre, and the invitation is written in: blessing and names, the date with
// vines drawing around it, then the programme one line per beat. The scroll
// rolls shut and a new seal stamps "Save the date".
import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadCinzel} from '@remotion/google-fonts/Cinzel';
import {loadFont as loadAllura} from '@remotion/google-fonts/Allura';
import {WeddingProps} from './types';
import {useBeat, staggerFor, Beat} from './motion/rhythm';
import {KineticText, MotionCaption, Scene, Sparkles, musicVolume} from './motion/kit';
import {Skyline, venueLine} from './royal/art';
import {parseEventDate} from './concepts/shared';

const {fontFamily: serif} = loadCormorant();
const {fontFamily: cinzel} = loadCinzel();
const {fontFamily: script} = loadAllura();
const C = {velvet: '#4A0C1C', ruby: '#A3192F', wax: '#8E1427', ink: '#5A1020', sepia: '#6B4A1E', gold: '#C9A15B', paper: '#F3E2BE', cream: '#F2DDA0'};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const caps = (size: number, color: string): React.CSSProperties => ({fontFamily: cinzel, fontSize: size, letterSpacing: '0.2em', textTransform: 'uppercase', color});

const SCROLL = {left: 90, width: 900, center: 960, full: 1480};
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

const initials = (props: WeddingProps) => `${props.couple.partnerOne.charAt(0)}&${props.couple.partnerTwo.charAt(0)}`.toUpperCase();

const Velvet: React.FC<{pulse: number}> = ({pulse}) => (
  <AbsoluteFill style={{background: `radial-gradient(circle at 50% 42%, #7A1830 0%, ${C.velvet} 55%, #22050D 100%)`}}>
    <AbsoluteFill style={{opacity: 0.08, backgroundImage: 'radial-gradient(circle at 50% 50%, #F2DDA0 0 3px, transparent 4px)', backgroundSize: '90px 90px'}} />
    <Sparkles color="#F3C98B" seed="rs" count={20} pulse={pulse} />
  </AbsoluteFill>
);

const Roller: React.FC<{top: number}> = ({top}) => (
  <div style={{position: 'absolute', left: SCROLL.left - 40, width: SCROLL.width + 80, top: top - 36, height: 72, borderRadius: 36, background: 'linear-gradient(180deg, #8C6A2A 0%, #F4DFA2 35%, #C9A15B 60%, #6E4F1C 100%)', boxShadow: '0 14px 30px rgba(0,0,0,.45)'}}>
    {[-26, SCROLL.width + 80 - 10].map((x) => <div key={x} style={{position: 'absolute', left: x, top: 6, width: 36, height: 60, borderRadius: 18, background: 'radial-gradient(circle at 40% 40%, #F7E4A6, #9C7428)'}} />)}
  </div>
);

/** Wax seal; `split` 0–1 breaks it in two and drops the halves. */
const Seal: React.FC<{text: string; size?: number; split?: number; small?: boolean}> = ({text, size = 250, split = 0, small}) => {
  const half = (side: 'left' | 'right') => {
    const dir = side === 'left' ? -1 : 1;
    return (
      <div style={{position: 'absolute', inset: 0, clipPath: side === 'left' ? 'polygon(0 0, 52% 0, 44% 50%, 56% 100%, 0 100%)' : 'polygon(52% 0, 100% 0, 100% 100%, 56% 100%, 44% 50%)', transform: `translate(${dir * split * 160}px, ${split * split * 700}px) rotate(${dir * split * 35}deg)`, opacity: 1 - split * 0.8}}>
        <div style={{width: size, height: size, borderRadius: '50%', background: `radial-gradient(circle at 40% 35%, #C7303F, ${C.wax} 60%, #5E0B18)`, boxShadow: 'inset 0 -8px 18px rgba(0,0,0,.35), 0 10px 26px rgba(0,0,0,.4)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{width: size * 0.74, height: size * 0.74, borderRadius: '50%', border: '6px solid rgba(60,5,15,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: small ? cinzel : serif, fontSize: small ? size * 0.12 : size * 0.3, letterSpacing: small ? '0.12em' : 0, lineHeight: 1.15, color: '#F4C9A8', fontWeight: 600}}>{text}</div>
        </div>
      </div>
    );
  };
  return <div style={{position: 'relative', width: size, height: size}}>{half('left')}{half('right')}</div>;
};

/** The parchment between the rollers; children are laid out at full height and revealed from the centre. */
const Parchment: React.FC<{open: number; children: React.ReactNode}> = ({open, children}) => {
  const height = 40 + open * (SCROLL.full - 40);
  const top = SCROLL.center - height / 2;
  return (
    <>
      <div style={{position: 'absolute', left: SCROLL.left, width: SCROLL.width, top, height, overflow: 'hidden', background: `linear-gradient(90deg, #E4C995 0%, ${C.paper} 12%, #F8EBCD 50%, ${C.paper} 88%, #E4C995 100%)`, boxShadow: '0 30px 70px rgba(0,0,0,.45)'}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: (height - SCROLL.full) / 2, height: SCROLL.full}}>
          <div style={{position: 'absolute', inset: 34, border: `3px solid ${C.gold}`, borderRadius: 10}} />
          <div style={{position: 'absolute', inset: 48, border: `1px solid ${C.gold}`, borderRadius: 6, opacity: 0.7}} />
          {children}
        </div>
      </div>
      <Roller top={top} />
      <Roller top={top + height} />
    </>
  );
};

const Proclamation: React.FC<WeddingProps & {stagger: number}> = (props) => {
  const {stagger} = props;
  const photo = props.photos?.[0];
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 110px'}}>
      {photo ? (
        <div style={{width: 300, height: 380, borderRadius: '50%', overflow: 'hidden', border: `8px solid ${C.gold}`, boxShadow: '0 10px 30px rgba(90,16,32,.35)', marginBottom: 40}}>
          <Img src={photo} pauseWhenLoading style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 30%'}} />
        </div>
      ) : null}
      <KineticText text="With the blessings of the Almighty and our families" motion="blur" stagger={Math.max(2, Math.round(stagger / 2))} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 48, color: C.sepia, lineHeight: 1.3}} />
      <KineticText text="we request the honour of your presence at the wedding of" motion="rise" start={stagger * 2} stagger={2} style={{...caps(26, '#8C6A2A'), marginTop: 36, lineHeight: 1.6}} />
      <KineticText text={props.couple.partnerOne} motion="letters" start={stagger * 3} stagger={2} style={{fontFamily: script, fontSize: photo ? 170 : 200, color: C.ink, lineHeight: 1, marginTop: 40}} />
      <KineticText text="&" motion="blur" start={stagger * 4} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 60, color: C.gold}} />
      <KineticText text={props.couple.partnerTwo} motion="letters" start={stagger * 4 + 4} stagger={2} style={{fontFamily: script, fontSize: photo ? 170 : 200, color: C.ink, lineHeight: 1}} />
    </AbsoluteFill>
  );
};

/** A vine that draws itself across the scroll, with leaves popping in behind it. */
const Vine: React.FC<{y: number; flip?: boolean}> = ({y, flip}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const draw = interpolate(frame, [0, fps * 1.6], [0, 1], {...clamp, easing: easeInOut});
  const d = 'M120 60 C220 0 300 120 400 60 S580 0 680 60 S760 110 790 60';
  return (
    <svg width={900} height={120} style={{position: 'absolute', left: 0, top: y, transform: flip ? 'scaleY(-1)' : undefined}}>
      <path d={d} fill="none" stroke="#7A5A1E" strokeWidth={4} pathLength={1} strokeDasharray={`${draw} 1`} strokeLinecap="round" />
      {Array.from({length: 10}).map((_, i) => {
        const x = 150 + i * 66;
        const show = interpolate(draw, [i / 11, i / 11 + 0.08], [0, 1], clamp);
        return <ellipse key={i} cx={x} cy={60 + (i % 2 ? 22 : -22)} rx={16 * show} ry={8 * show} fill="#7E8C4A" transform={`rotate(${i % 2 ? 30 : -30} ${x} ${60 + (i % 2 ? 22 : -22)})`} />;
      })}
    </svg>
  );
};

const DatePage: React.FC<WeddingProps & {stagger: number}> = (props) => {
  const date = parseEventDate(props.eventDate);
  const weekday = date ? date.toLocaleDateString('en-US', {weekday: 'long'}) : '';
  const regal = date ? `${date.getDate()} · ${ROMAN[date.getMonth()]} · ${date.getFullYear()}` : props.eventDate || 'Save the date';
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 110px'}}>
      <Vine y={250} />
      <Vine y={1110} flip />
      <MotionCaption text="On the auspicious day of" color="#8C6A2A" fontFamily={cinzel} size={28} />
      {weekday ? <KineticText text={weekday} motion="blur" start={props.stagger} style={{fontFamily: serif, fontWeight: 600, fontSize: 130, color: C.ink, marginTop: 30}} /> : null}
      <KineticText text={regal} motion="rise" start={props.stagger * 2} stagger={3} style={{fontFamily: cinzel, fontSize: 64, letterSpacing: '0.25em', color: C.ink, marginTop: 10}} />
      {venueLine(props.venue) ? <KineticText text={venueLine(props.venue)} motion="blur" start={props.stagger * 3} stagger={Math.max(2, Math.round(props.stagger / 2))} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 54, color: C.sepia, marginTop: 50, lineHeight: 1.3}} /> : null}
    </AbsoluteFill>
  );
};

const Programme: React.FC<WeddingProps & {beat: Beat; stagger: number}> = (props) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const venue = venueLine(props.venue);
  const rows = props.schedule?.length ? props.schedule.slice(0, 5) : [
    {name: 'The Wedding', venue: '', time: props.eventDate || 'Save the date'},
    ...(venue ? [{name: 'The Venue', time: venue, venue: ''}] : []),
  ];
  const compact = rows.length >= 4;
  const step = Math.min(Math.max(props.stagger, Math.round(props.beat.beat)), Math.max(1, Math.floor(durationInFrames * .45 / rows.length)));
  const dome = interpolate(frame, [0, fps * .85], [0, 1], {...clamp, easing: easeInOut});
  return (
    <AbsoluteFill style={{padding: '80px 85px 105px', textAlign: 'center'}}>
      <div style={{height: compact ? 136 : 200, position: 'relative', overflow: 'hidden', flexShrink: 0}}>
        <div style={{position: 'absolute', width: 1080, left: '50%', bottom: 0, height: 610,
          transform: `translate(-50%, ${(1 - dome) * 45}px) scale(${compact ? .22 : .32})`,
          transformOrigin: 'bottom center', opacity: dome}}>
          <Skyline color={C.ink} base={700} />
        </div>
      </div>
      <KineticText text="The royal programme" motion="rise" stagger={2}
        style={{...caps(compact ? 30 : 38, C.ink), fontWeight: 700, marginTop: 26}} />
      <div style={{height: 2, width: 164, background: C.gold, margin: '22px auto 0', flexShrink: 0}} />
      <div style={{display: 'grid', flex: 1, gridTemplateRows: `repeat(${rows.length}, minmax(0, 1fr))`, marginTop: 34}}>
        {rows.map((row, index) => {
          const at = Math.min(props.stagger, step) + index * step;
          const line = interpolate(frame - at, [0, fps * .6], [0, 1], clamp);
          const hasDetails = Boolean(row.time || row.venue);
          return (
            <div key={index} style={{position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'center',
              padding: '12px 8px', overflowWrap: 'anywhere'}}>
              <KineticText text={row.name} motion="blur" start={at} stagger={1} unitStyle={() => ({maxWidth: '100%'})}
                style={{fontFamily: serif, fontWeight: 700, fontSize: row.name.length > 40 ? (compact ? 42 : 61) : (compact ? 58 : 100),
                  color: C.ink, lineHeight: 1.04}} />
              {hasDetails && <KineticText text={[row.time, row.venue].filter(Boolean).join(' · ')} motion="rise"
                start={at + 4} stagger={1} unitStyle={() => ({maxWidth: '100%'})}
                style={{fontFamily: serif, fontWeight: 700, fontSize: compact ? 36 : 59, color: C.sepia, lineHeight: 1.08, marginTop: 12}} />}
              <div style={{position: 'absolute', left: '10%', bottom: 0, height: 2, width: `${line * 80}%`, background: C.gold}} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const RoyalScroll: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const beat = useBeat(props.rhythm, 84);
  const stagger = staggerFor(beat, fps);
  const [first, datePage, programme, finale] = beat.scenes([0.36, 0.2, 0.24, 0.2]);
  const openAt = beat.bars.find((b) => b >= fps * 0.9 && b <= fps * 2.4) ?? Math.round(fps * 1.2);
  const unroll = interpolate(frame, [openAt, openAt + fps * 1.1], [0, 1], {...clamp, easing: easeInOut});
  const reroll = interpolate(frame, [finale.from, finale.from + fps * 0.9], [1, 0], {...clamp, easing: easeInOut});
  const open = frame < finale.from ? unroll : reroll;
  const split = interpolate(frame, [openAt, openAt + fps * 0.9], [0, 1], clamp);
  const stampAt = beat.bars.find((b) => b >= finale.from + fps * 0.9) ?? finale.from + Math.round(fps * 1.1);
  const stamp = spring({frame: frame - stampAt, fps, config: {damping: 11, stiffness: 170}});
  const contentFrom = openAt + Math.round(fps * 0.6);
  return (
    <AbsoluteFill>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <Velvet pulse={beat.pulse(frame)} />
      {frame < openAt + fps ? <div style={{position: 'absolute', left: 0, right: 0, top: 560}}><MotionCaption text="By royal invitation" start={Math.round(fps * 0.2)} color={C.cream} rule={C.gold} fontFamily={cinzel} size={32} /></div> : null}
      <Parchment open={open}>
        <Sequence from={contentFrom} durationInFrames={Math.max(1, datePage.from - contentFrom)}><Scene duration={Math.max(1, datePage.from - contentFrom)} enter="fade"><Proclamation {...props} stagger={stagger} /></Scene></Sequence>
        <Sequence from={datePage.from} durationInFrames={datePage.duration}><Scene duration={datePage.duration} enter="fade"><DatePage {...props} stagger={stagger} /></Scene></Sequence>
        <Sequence from={programme.from} durationInFrames={programme.duration}><Scene duration={programme.duration} enter="fade"><Programme {...props} beat={beat} stagger={stagger} /></Scene></Sequence>
      </Parchment>
      {split < 1 ? <div style={{position: 'absolute', left: 540 - 125, top: SCROLL.center - 125}}><Seal text={initials(props)} split={split} /></div> : null}
      {frame >= stampAt ? (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', textAlign: 'center'}}>
          <div style={{transform: `scale(${3 - 2 * stamp})`, opacity: Math.min(1, stamp * 1.5)}}><Seal text="Save the date" size={300} small /></div>
        </AbsoluteFill>
      ) : null}
      <Sequence from={stampAt + Math.round(fps * 0.3)}>
        <AbsoluteFill style={{alignItems: 'center'}}>
          <KineticText text={`${props.couple.partnerOne} & ${props.couple.partnerTwo}`} motion="letters" stagger={2} style={{position: 'absolute', top: SCROLL.center + 200, fontFamily: script, fontSize: 130, color: C.cream}} />
          <KineticText text={props.eventDate || ''} motion="rise" start={stagger * 2} style={{position: 'absolute', top: SCROLL.center + 380, ...caps(32, C.cream)}} />
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};
