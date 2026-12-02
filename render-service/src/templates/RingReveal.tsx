import React from 'react';
import {AbsoluteFill, Audio, Sequence, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadOutfit} from '@remotion/google-fonts/Outfit';
import {WeddingProps} from './types';
import {useBeat, staggerFor, Beat, Scene as SceneSpan} from './motion/rhythm';
import {KenBurns, KineticText, LightLeak, MotionCaption, Scene, Sparkles, musicVolume, photoSlots} from './motion/kit';

const {fontFamily: serif} = loadCormorant();
const {fontFamily: sans} = loadOutfit();
const C = {black: '#111111', gold: '#D5B36A', blush: '#F7E9DC', white: '#FFFFFF', glow: '#F5DFA6'};

const Background: React.FC<{pulse: number}> = ({pulse}) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 42%, #493B2D 0%, #1B1814 36%, #080808 78%)', overflow: 'hidden'}}>
      {Array.from({length: 14}).map((_, i) => {
        const size = 40 + random(`rr-z-${i}`) * 120;
        return <div key={i} style={{position: 'absolute', left: random(`rr-x-${i}`) * 1080 - size / 2, top: random(`rr-y-${i}`) * 1920 - frame * (0.15 + 0.2 * random(`rr-v-${i}`)), width: size, height: size, borderRadius: '50%', background: `radial-gradient(circle, rgba(213,179,106,${0.22 + 0.18 * pulse}) 0%, transparent 70%)`, opacity: 0.5 + 0.5 * Math.abs(Math.sin(frame * 0.03 + i))}} />;
      })}
      <Sparkles color={C.glow} seed="rr" count={18} pulse={pulse} />
    </AbsoluteFill>
  );
};

/** The two rings slide together and lock, then glow on every beat. */
const Rings: React.FC<{pulse: number; big?: boolean}> = ({pulse, big}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const join = spring({frame, fps, config: {damping: 16, stiffness: 70}});
  const gem = spring({frame: frame - fps * 0.5, fps, config: {damping: 9, stiffness: 140}});
  const scale = big ? 1.5 : 1;
  const glow = `0 0 ${30 + 40 * pulse}px rgba(213,179,106,${0.35 + 0.35 * pulse})`;
  const ring = (side: 'left' | 'right') => (
    <div style={{position: 'absolute', [side]: 38 - (1 - join) * 120, top: 12, width: 190, height: 190, border: `15px solid ${C.gold}`, borderRadius: '50%', boxShadow: glow, opacity: Math.min(1, join * 1.5)}} />
  );
  return (
    <div style={{position: 'relative', width: 330, height: 220, margin: `0 auto ${big ? 160 : 80}px`, transform: `scale(${scale})`}}>
      {ring('left')}
      {ring('right')}
      <div style={{position: 'absolute', left: 146, top: -28, width: 42, height: 42, background: C.white, transform: `rotate(45deg) scale(${gem})`, boxShadow: `0 0 ${25 + 30 * pulse}px white`, clipPath: 'polygon(50% 0, 100% 38%, 78% 100%, 22% 100%, 0 38%)'}} />
    </div>
  );
};

const place = (props: WeddingProps) => [props.venue.name, props.venue.city].filter(Boolean).join(' · ');

const Hero: React.FC<WeddingProps & {caption: string; stagger: number; pulse: number}> = (props) => {
  const {stagger} = props;
  return (
    <AbsoluteFill style={{justifyContent: 'center', textAlign: 'center', padding: 110}}>
      <Rings pulse={props.pulse} />
      <MotionCaption text={props.caption} start={stagger * 2} color={C.gold} fontFamily={sans} size={26} />
      <div style={{fontFamily: serif, color: C.white, fontSize: 116, lineHeight: 1.05, marginTop: 45}}>
        <KineticText text={props.couple.partnerOne} motion="letters" start={stagger * 3} stagger={2} />
        <KineticText text="and" motion="blur" start={stagger * 4} style={{fontSize: 52, color: C.gold, fontStyle: 'italic', margin: 15}} />
        <KineticText text={props.couple.partnerTwo} motion="letters" start={stagger * 5} stagger={2} />
      </div>
      <KineticText text={props.eventDate || 'Save the date'} motion="rise" start={stagger * 6} stagger={Math.ceil(stagger / 2)} style={{fontFamily: sans, color: C.blush, fontSize: 36, marginTop: 55}} />
      {place(props) ? <KineticText text={place(props)} motion="rise" start={stagger * 7} stagger={Math.ceil(stagger / 2)} style={{fontFamily: sans, color: C.gold, fontSize: 36, marginTop: 14}} /> : null}
    </AbsoluteFill>
  );
};

const Card: React.FC<WeddingProps & {stagger: number}> = (props) => (
  <AbsoluteFill style={{justifyContent: 'center', padding: 110}}>
    <div style={{border: '1px solid rgba(213,179,106,.65)', padding: '105px 60px', textAlign: 'center', background: 'rgba(255,255,255,.025)', boxShadow: '0 0 90px rgba(213,179,106,.08)'}}>
      <MotionCaption text="The beginning of forever" color={C.gold} fontFamily={sans} size={24} />
      <KineticText text={props.message || 'Join us as we celebrate a promise, a partnership, and a lifetime of love.'} motion="blur" start={props.stagger} stagger={Math.max(2, Math.round(props.stagger / 2))} style={{fontFamily: serif, fontSize: 68, lineHeight: 1.35, color: C.blush, fontStyle: 'italic', marginTop: 55}} />
    </div>
  </AbsoluteFill>
);

const Portraits: React.FC<WeddingProps & {span: SceneSpan; beat: Beat; stagger: number; pulse: number}> = (props) => {
  const {fps} = useVideoConfig();
  const photos = props.photos ?? [];
  if (!photos.length) {
    return (
      <AbsoluteFill style={{justifyContent: 'center', textAlign: 'center', padding: 120}}>
        <Rings pulse={props.pulse} big />
        <KineticText text="We said yes" motion="blur" start={props.stagger * 2} stagger={props.stagger} style={{fontFamily: serif, color: C.white, fontSize: 100, fontStyle: 'italic'}} />
      </AbsoluteFill>
    );
  }
  const localBeats = props.beat.beats.map((b) => b - props.span.from).filter((b) => b > 0 && b < props.span.duration);
  return (
    <AbsoluteFill>
      {photoSlots(photos, props.span.duration, localBeats, Math.round(fps * 1.4)).map((slot, i) => (
        <Sequence key={i} from={slot.from} durationInFrames={slot.duration}>
          <Scene duration={slot.duration} enter={i === 0 ? 'fade' : 'zoom'}>
            <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
              <div style={{width: 830, height: 1240, overflow: 'hidden', borderRadius: 420, border: `2px solid ${C.gold}`, boxShadow: `0 30px 100px rgba(0,0,0,.6), 0 0 ${40 * props.pulse}px rgba(213,179,106,.35)`}}>
                <KenBurns src={slot.src} duration={slot.duration} seed={`rr-${i}`} />
              </div>
            </AbsoluteFill>
          </Scene>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

const Details: React.FC<WeddingProps & {beat: Beat; stagger: number}> = (props) => {
  const rows = props.schedule?.length ? props.schedule : [{name: 'Engagement party', time: props.eventDate || 'Save the date'}];
  const step = Math.max(props.stagger, Math.round(props.beat.beat));
  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: 120, textAlign: 'center'}}>
      <MotionCaption text="Celebrate with us" color={C.gold} rule={C.gold} fontFamily={sans} size={26} style={{marginBottom: 60}} />
      {rows.slice(0, 3).map((item, i) => (
        <div key={`${item.name}-${i}`} style={{margin: 25}}>
          <KineticText text={item.name} motion="blur" start={props.stagger + i * step} style={{fontFamily: serif, color: C.blush, fontSize: 64}} />
          <KineticText text={item.time} motion="rise" start={props.stagger + i * step + 4} style={{fontFamily: sans, color: C.gold, fontSize: 31, letterSpacing: 3, marginTop: 9}} />
        </div>
      ))}
      {place(props) ? <KineticText text={place(props)} motion="rise" start={props.stagger + rows.length * step} style={{fontFamily: sans, color: C.blush, fontSize: 31, marginTop: 55}} /> : null}
    </AbsoluteFill>
  );
};

export const RingReveal: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const beat = useBeat(props.rhythm, 88);
  const stagger = staggerFor(beat, fps);
  const pulse = beat.pulse(frame, 0.3);
  const hasPhotos = Boolean(props.photos?.length);
  const [hero, card, photos, details, finale] = beat.scenes(hasPhotos ? [0.2, 0.17, 0.3, 0.16, 0.17] : [0.26, 0.22, 0.16, 0.18, 0.18]);
  const cuts = [card.from, photos.from, details.from, finale.from];
  return (
    <AbsoluteFill>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <Background pulse={pulse} />
      <Sequence from={hero.from} durationInFrames={hero.duration}><Scene duration={hero.duration} enter="fade"><Hero {...props} caption="We are engaged" stagger={stagger} pulse={pulse} /></Scene></Sequence>
      <Sequence from={card.from} durationInFrames={card.duration}><Scene duration={card.duration} enter="zoom"><Card {...props} stagger={stagger} /></Scene></Sequence>
      <Sequence from={photos.from} durationInFrames={photos.duration}><Scene duration={photos.duration} enter="wipe"><Portraits {...props} span={photos} beat={beat} stagger={stagger} pulse={pulse} /></Scene></Sequence>
      <Sequence from={details.from} durationInFrames={details.duration}><Scene duration={details.duration} enter="slide"><Details {...props} beat={beat} stagger={stagger} /></Scene></Sequence>
      <Sequence from={finale.from} durationInFrames={finale.duration}><Scene duration={finale.duration} enter="zoom" last><Hero {...props} caption="Save the date" stagger={stagger} pulse={pulse} /></Scene></Sequence>
      {cuts.map((at) => <LightLeak key={at} at={at} color={C.glow} strength={0.22} />)}
    </AbsoluteFill>
  );
};
