// Royal Palace — "Palace Doors". Carved emerald-and-gold doors swing open on
// the first bar of the music onto a palace courtyard at dusk. Names appear in
// gold foil inside a jharokha arch, photos sit in arched palace windows, each
// event lights up in its own arch, and fireworks burst over the palace at the end.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadCinzel} from '@remotion/google-fonts/Cinzel';
import {loadFont as loadAllura} from '@remotion/google-fonts/Allura';
import {WeddingProps} from './types';
import {useBeat, staggerFor, Beat} from './motion/rhythm';
import {KenBurns, KineticText, LightLeak, MotionCaption, Scene, Sparkles, musicVolume} from './motion/kit';
import {ArchOutline, EventIcon, Firework, Lantern, Mandala, Skyline, Stars, archClip, foil, venueLine} from './royal/art';

const {fontFamily: serif} = loadCormorant();
const {fontFamily: cinzel} = loadCinzel();
const {fontFamily: script} = loadAllura();
const C = {emerald: '#0D3028', deep: '#061813', gold: '#D6B56D', cream: '#FFF4D6', glow: '#FFE2A0'};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const caps = (size: number): React.CSSProperties => ({fontFamily: cinzel, fontSize: size, letterSpacing: '0.22em', textTransform: 'uppercase'});

/** Dusk courtyard behind everything: sky, palace silhouette, warm glow, drifting sparkles. */
const Courtyard: React.FC<{pulse: number}> = ({pulse}) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: 'linear-gradient(180deg, #172446 0%, #4E2F55 34%, #A2596A 58%, #E9A56C 78%, #F6D69A 100%)', overflow: 'hidden', transform: `scale(${1.04 + frame * 0.00004})`}}>
      <Stars seed="rp-dusk" count={40} height={700} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 70% 40% at 50% 64%, rgba(255,226,160,.55), transparent 70%)'}} />
      <Skyline color="#2A1830" base={1480} opacity={0.92} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, transparent 70%, rgba(20,10,20,.55) 100%)'}} />
      <Sparkles color={C.glow} seed="rp-court" count={18} pulse={pulse} />
    </AbsoluteFill>
  );
};

/** One carved door leaf. `side` is the hinge side. */
const DoorLeaf: React.FC<{side: 'left' | 'right'; open: number}> = ({side, open}) => (
  <div style={{position: 'absolute', top: 0, bottom: 0, [side]: 0, width: 540, transformOrigin: `${side} center`, transform: `perspective(1900px) rotateY(${(side === 'left' ? -1 : 1) * open * 105}deg)`, background: 'linear-gradient(180deg, #14402F 0%, #0B2A20 60%, #071C15 100%)', borderLeft: side === 'right' ? '4px solid #8C6A2A' : undefined, borderRight: side === 'left' ? '4px solid #8C6A2A' : undefined, boxShadow: 'inset 0 0 120px rgba(0,0,0,.55)'}}>
    <div style={{position: 'absolute', inset: 40, border: `6px solid ${C.gold}`, borderRadius: '240px 240px 12px 12px'}} />
    <div style={{position: 'absolute', left: 80, right: 80, top: 200, height: 420, border: `3px solid ${C.gold}`, borderRadius: '160px 160px 6px 6px', opacity: 0.85}} />
    <div style={{position: 'absolute', left: 80, right: 80, top: 700, bottom: 110, opacity: 0.45, backgroundImage: `repeating-linear-gradient(45deg, transparent 0 30px, ${C.gold} 31px 33px), repeating-linear-gradient(-45deg, transparent 0 30px, ${C.gold} 31px 33px)`}} />
    <div style={{position: 'absolute', top: 980, [side === 'left' ? 'right' : 'left']: 34, width: 30, height: 110, borderRadius: 15, background: `linear-gradient(180deg, #F7E4A6, ${C.gold}, #8C6A2A)`}} />
  </div>
);

const Doors: React.FC<{openAt: number}> = ({openAt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const open = interpolate(frame, [openAt, openAt + fps * 1.1], [0, 1], {...clamp, easing: (t) => 1 - (1 - t) ** 3});
  const seam = interpolate(frame, [0, openAt], [0.3, 1], clamp);
  if (open >= 1) return null;
  return (
    <AbsoluteFill style={{opacity: interpolate(open, [0.8, 1], [1, 0], clamp)}}>
      <DoorLeaf side="left" open={open} />
      <DoorLeaf side="right" open={open} />
      {open < 0.05 ? (
        <>
          <div style={{position: 'absolute', left: 534, top: 0, bottom: 0, width: 12, background: 'linear-gradient(180deg, transparent, #FFE7A8 30%, #FFF6DA 50%, #FFE7A8 70%, transparent)', opacity: seam, boxShadow: `0 0 ${80 * seam}px ${30 * seam}px rgba(255,220,150,.55)`}} />
          <div style={{position: 'absolute', left: 0, right: 0, top: 120, textAlign: 'center'}}>
            <MotionCaption text="A royal invitation" start={Math.round(fps * 0.2)} color={C.gold} rule={C.gold} fontFamily={cinzel} size={30} />
          </div>
        </>
      ) : null}
    </AbsoluteFill>
  );
};

const Names: React.FC<WeddingProps & {stagger: number; caption: string; delay?: number}> = (props) => {
  const frame = useCurrentFrame();
  const {stagger, delay = 0} = props;
  const shimmer = (i: number) => foil(frame * 1.2 + i * 6);
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center'}}>
      <div style={{position: 'absolute', left: 115, top: 330}}><Mandala size={850} color="#FFF1C4" opacity={0.22} /></div>
      <div style={{position: 'absolute', left: 120, top: 250}}><ArchOutline w={840} h={1280} color={C.gold} width={6} draw={interpolate(frame - delay, [0, 30], [0, 1], clamp)} fill="rgba(20,12,28,.28)" /></div>
      <div style={{position: 'relative', marginTop: 120}}>
        <MotionCaption text={props.caption} start={delay} color="#FFF1C4" fontFamily={cinzel} size={26} />
        <KineticText text={props.couple.partnerOne} motion="letters" start={delay + stagger} stagger={2} style={{fontFamily: script, fontSize: 210, lineHeight: 1, marginTop: 40}} unitStyle={shimmer} />
        <KineticText text="and" motion="blur" start={delay + stagger * 2} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 64, color: C.glow}} />
        <KineticText text={props.couple.partnerTwo} motion="letters" start={delay + stagger * 3} stagger={2} style={{fontFamily: script, fontSize: 210, lineHeight: 1}} unitStyle={shimmer} />
        <KineticText text={props.eventDate || 'Save the date'} motion="rise" start={delay + stagger * 4} style={{...caps(34), color: '#FFFFFF', marginTop: 50}} />
        {venueLine(props.venue) ? <KineticText text={venueLine(props.venue)} motion="rise" start={delay + stagger * 5} style={{fontFamily: serif, fontSize: 44, color: C.glow, marginTop: 14, fontStyle: 'italic'}} /> : null}
      </div>
    </AbsoluteFill>
  );
};

/** Up to three photos in arched palace windows, each rising in on a beat. */
const Windows: React.FC<WeddingProps & {beat: Beat; stagger: number; duration: number}> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const photos = (props.photos ?? []).slice(0, 3);
  const layouts: Record<number, {x: number; y: number; w: number; h: number}[]> = {
    1: [{x: 160, y: 330, w: 760, h: 1200}],
    2: [{x: 70, y: 470, w: 450, h: 860}, {x: 560, y: 470, w: 450, h: 860}],
    3: [{x: 300, y: 210, w: 480, h: 730}, {x: 70, y: 990, w: 450, h: 700}, {x: 560, y: 990, w: 450, h: 700}],
  };
  const step = Math.max(props.stagger, Math.round(props.beat.beat));
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: `linear-gradient(180deg, ${C.emerald}, ${C.deep})`}} />
      <AbsoluteFill style={{opacity: 0.12, backgroundImage: 'repeating-linear-gradient(45deg, transparent 0 34px, #EBCF8B 35px 36px), repeating-linear-gradient(-45deg, transparent 0 34px, #EBCF8B 35px 36px)'}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 120}}><MotionCaption text="Our story" color={C.gold} rule={C.gold} fontFamily={cinzel} size={28} /></div>
      {layouts[photos.length].map((box, i) => {
        const s = spring({frame: frame - props.stagger - i * step, fps, config: {damping: 15, stiffness: 90}});
        return (
          <div key={i} style={{position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, opacity: s, transform: `translateY(${(1 - s) * 90}px)`}}>
            <div style={{position: 'absolute', inset: 0, clipPath: archClip(box.w, box.h), overflow: 'hidden', background: C.deep}}>
              <KenBurns src={photos[i]} duration={props.duration} seed={`rp-w${i}`} />
            </div>
            <div style={{position: 'absolute', left: -6, top: -6}}><ArchOutline w={box.w} h={box.h} color={C.gold} width={6} /></div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** No photos: palace lamps light one by one around a big gold date. */
const Lamps: React.FC<WeddingProps & {beat: Beat; stagger: number}> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const step = Math.max(props.stagger, Math.round(props.beat.beat));
  const lamps = [{x: 120, y: 360}, {x: 850, y: 360}, {x: 200, y: 1320}, {x: 770, y: 1320}];
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center'}}>
      {lamps.map((l, i) => <div key={i} style={{position: 'absolute', left: l.x, top: l.y}}><Lantern lit={interpolate(frame - i * step, [0, fps * 0.5], [0, 1], clamp)} /></div>)}
      <MotionCaption text="Save the date" color="#FFF1C4" rule={C.gold} fontFamily={cinzel} size={30} />
      <KineticText text={props.eventDate || 'Coming soon'} motion="blur" start={props.stagger} stagger={props.stagger} style={{fontFamily: serif, fontSize: 110, fontWeight: 600, marginTop: 40, lineHeight: 1.1, padding: '0 80px'}} unitStyle={(i) => foil(frame + i * 10)} />
    </AbsoluteFill>
  );
};

const Festivities: React.FC<WeddingProps & {beat: Beat; stagger: number}> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const events = props.schedule?.length
    ? props.schedule.slice(0, 4)
    : [{name: 'The Wedding', time: props.eventDate || 'Save the date'}, ...(venueLine(props.venue) ? [{name: 'The Venue', time: venueLine(props.venue)}] : [])];
  const two = events.length <= 2;
  const w = two ? 620 : 430;
  const h = two ? 560 : 600;
  const step = Math.max(props.stagger, Math.round(props.beat.beat));
  const pos = (i: number) => (two ? {x: 230, y: 360 + i * 650} : {x: i % 2 ? 580 : 70, y: 390 + Math.floor(i / 2) * 700});
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: `linear-gradient(180deg, ${C.emerald}, ${C.deep})`}} />
      <AbsoluteFill style={{opacity: 0.12, backgroundImage: 'repeating-linear-gradient(45deg, transparent 0 34px, #EBCF8B 35px 36px), repeating-linear-gradient(-45deg, transparent 0 34px, #EBCF8B 35px 36px)'}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 150}}><MotionCaption text="The festivities" color={C.gold} rule={C.gold} fontFamily={cinzel} size={28} /></div>
      {events.map((item, i) => {
        const at = props.stagger + i * step;
        const draw = interpolate(frame - at, [0, fps * 0.6], [0, 1], clamp);
        const lit = interpolate(frame - at, [fps * 0.3, fps * 0.8], [0, 1], clamp);
        const p = pos(i);
        return (
          <div key={`${item.name}-${i}`} style={{position: 'absolute', left: p.x, top: p.y, width: w, height: h}}>
            <div style={{position: 'absolute', left: -5, top: -5}}><ArchOutline w={w} h={h} color={C.gold} width={5} draw={draw} fill={`rgba(255,214,140,${0.08 * lit})`} /></div>
            <div style={{position: 'absolute', left: 0, right: 0, top: h * 0.3, textAlign: 'center', opacity: lit, transform: `translateY(${(1 - lit) * 20}px)`}}>
              <div style={{display: 'flex', justifyContent: 'center'}}><EventIcon name={item.name} color={C.glow} size={two ? 110 : 90} /></div>
              <div style={{fontFamily: serif, fontSize: two ? 76 : 60, color: C.cream, marginTop: 18, lineHeight: 1.1, padding: '0 30px'}}>{item.name}</div>
              <div style={{...caps(two ? 26 : 22), color: C.gold, marginTop: 16, padding: '0 30px'}}>{item.time}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Finale: React.FC<WeddingProps & {beat: Beat; stagger: number; from: number; duration: number}> = (props) => {
  const colors = ['#FFD98A', '#F4A6C0', '#BDE7FF', '#FFE7A8'];
  // A firework on each beat of the finale (positions vary), never near the very end.
  const bursts = props.beat.beats.map((b) => b - props.from).filter((b) => b > props.stagger && b < props.duration - 30).slice(0, 8);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, #0B1530 0%, #24183F 55%, #45264A 100%)'}} />
      <Stars seed="rp-night" count={70} height={1300} />
      {bursts.map((at, i) => <Firework key={at} at={at} x={180 + ((i * 337) % 720)} y={260 + ((i * 211) % 420)} r={210 + (i % 3) * 50} color={colors[i % colors.length]} seed={`rp-fw-${i}`} />)}
      <Skyline color="#0A0F1F" base={1560} />
      <Names {...props} caption="We can't wait to celebrate with you" />
    </AbsoluteFill>
  );
};

export const RoyalPalace: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const beat = useBeat(props.rhythm, 92);
  const stagger = staggerFor(beat, fps);
  const hasPhotos = Boolean(props.photos?.length);
  const [court, middle, events, finale] = beat.scenes(hasPhotos ? [0.3, 0.27, 0.2, 0.23] : [0.34, 0.18, 0.22, 0.26]);
  // The doors open on the first bar at least ~1 s in, so the closed doors register.
  const openAt = beat.bars.find((b) => b >= fps * 0.9 && b <= fps * 2.2) ?? Math.round(fps * 1.1);
  const namesAt = openAt + Math.round(fps * 0.5);
  return (
    <AbsoluteFill style={{background: C.deep}}>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <Courtyard pulse={beat.pulse(frame)} />
      <Sequence from={court.from} durationInFrames={court.duration}><Scene duration={court.duration} enter="fade"><Names {...props} caption="Together with their families" stagger={stagger} delay={namesAt} /></Scene></Sequence>
      <Sequence from={middle.from} durationInFrames={middle.duration}><Scene duration={middle.duration} enter="zoom">{hasPhotos ? <Windows {...props} beat={beat} stagger={stagger} duration={middle.duration} /> : <Lamps {...props} beat={beat} stagger={stagger} />}</Scene></Sequence>
      <Sequence from={events.from} durationInFrames={events.duration}><Scene duration={events.duration} enter="wipe"><Festivities {...props} beat={beat} stagger={stagger} /></Scene></Sequence>
      <Sequence from={finale.from} durationInFrames={finale.duration}><Scene duration={finale.duration} enter="fade" last><Finale {...props} beat={beat} stagger={stagger} from={finale.from} duration={finale.duration} /></Scene></Sequence>
      <Sequence durationInFrames={Math.min(court.duration, openAt + fps * 2)}><Doors openAt={openAt} /></Sequence>
      {[middle.from, events.from, finale.from].map((at) => <LightLeak key={at} at={at} color={C.glow} strength={0.25} />)}
    </AbsoluteFill>
  );
};
