import React from 'react';
import {AbsoluteFill, Audio, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadOutfit} from '@remotion/google-fonts/Outfit';
import {WeddingProps} from './types';
import {useBeat, staggerFor, Beat, Scene as SceneSpan} from './motion/rhythm';
import {KenBurns, KineticText, LightLeak, MotionCaption, Petals, Scene, Sparkles, musicVolume, photoSlots} from './motion/kit';

const {fontFamily: serif} = loadCormorant();
const {fontFamily: sans} = loadOutfit();
const C = {emerald: '#0D3028', ruby: '#741E35', gold: '#D6B56D', cream: '#FFF4D6', glow: '#F2CF7A'};

const PalaceBackground: React.FC<{pulse: number}> = ({pulse}) => (
  <AbsoluteFill style={{overflow: 'hidden', background: `radial-gradient(circle at 50% 32%, #315E4D 0%, ${C.emerald} 48%, #061813 100%)`}}>
    <AbsoluteFill style={{opacity: 0.16, backgroundImage: 'repeating-linear-gradient(45deg, transparent 0 34px, #EBCF8B 35px 36px), repeating-linear-gradient(-45deg, transparent 0 34px, #EBCF8B 35px 36px)'}} />
    <div style={{position: 'absolute', left: 92, right: 92, top: 120, bottom: 120, border: `3px solid ${C.gold}`, borderRadius: '480px 480px 28px 28px', boxShadow: `inset 0 0 ${80 + 70 * pulse}px rgba(214,181,109,${0.2 + 0.25 * pulse}), 0 0 ${30 * pulse}px rgba(242,207,122,${0.35 * pulse})`}} />
    <div style={{position: 'absolute', left: 122, right: 122, top: 150, bottom: 150, border: '1px solid rgba(255,244,214,.45)', borderRadius: '450px 450px 20px 20px'}} />
    <Sparkles color={C.gold} seed="rp" count={24} pulse={pulse} />
    <Petals colors={['#8C2340', '#B8455F', '#E6B7A3']} seed="rp-petal" count={7} />
  </AbsoluteFill>
);

const Crest: React.FC<WeddingProps & {big?: boolean}> = ({couple, big}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame, fps, config: {damping: 14, stiffness: 90}});
  const size = big ? 300 : 190;
  return (
    <div style={{width: size, height: size, border: `2px solid ${C.gold}`, transform: `rotate(${45 + (1 - s) * 90}deg) scale(${0.3 + 0.7 * s})`, opacity: s, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: `0 auto ${big ? 90 : 70}px`, background: 'rgba(6,24,19,.48)', boxShadow: '0 0 40px rgba(214,181,109,.25)'}}>
      <div style={{transform: 'rotate(-45deg)', color: C.cream, fontFamily: serif, fontSize: big ? 126 : 80}}>{couple.partnerOne.charAt(0)}<span style={{color: C.gold}}>&amp;</span>{couple.partnerTwo.charAt(0)}</div>
    </div>
  );
};

const place = (props: WeddingProps) => [props.venue.name, props.venue.city].filter(Boolean).join(' · ');

const Hero: React.FC<WeddingProps & {caption: string; stagger: number}> = (props) => {
  const {stagger} = props;
  return (
    <AbsoluteFill style={{justifyContent: 'center', textAlign: 'center', padding: 150}}>
      <Crest {...props} />
      <MotionCaption text={props.caption} start={stagger} color={C.gold} fontFamily={sans} size={26} />
      <div style={{fontFamily: serif, color: C.cream, fontSize: 112, lineHeight: 1.04, marginTop: 45}}>
        <KineticText text={props.couple.partnerOne} motion="letters" start={stagger * 2} stagger={2} />
        <KineticText text="and" motion="blur" start={stagger * 3} style={{fontSize: 58, fontStyle: 'italic', color: C.gold, margin: 12}} />
        <KineticText text={props.couple.partnerTwo} motion="letters" start={stagger * 4} stagger={2} />
      </div>
      <KineticText text={props.eventDate || 'Save the date'} motion="rise" start={stagger * 5} stagger={Math.ceil(stagger / 2)} style={{fontFamily: sans, color: C.cream, fontSize: 35, marginTop: 55}} />
      {place(props) ? <KineticText text={place(props)} motion="rise" start={stagger * 6} stagger={Math.ceil(stagger / 2)} style={{fontFamily: sans, color: C.gold, fontSize: 35, marginTop: 14}} /> : null}
    </AbsoluteFill>
  );
};

const Message: React.FC<WeddingProps & {stagger: number}> = (props) => (
  <AbsoluteFill style={{justifyContent: 'center', padding: 145, textAlign: 'center'}}>
    <div style={{borderTop: `2px solid ${C.gold}`, borderBottom: `2px solid ${C.gold}`, padding: '90px 20px'}}>
      <MotionCaption text="A royal celebration" color={C.gold} fontFamily={sans} size={25} />
      <KineticText text={props.message || 'Your presence will make our celebration complete.'} motion="blur" start={props.stagger} stagger={Math.max(2, Math.round(props.stagger / 2))} style={{fontFamily: serif, color: C.cream, fontSize: 65, lineHeight: 1.35, fontStyle: 'italic', marginTop: 48}} />
    </div>
  </AbsoluteFill>
);

const Photos: React.FC<WeddingProps & {span: SceneSpan; beat: Beat; stagger: number}> = (props) => {
  const {fps} = useVideoConfig();
  const photos = props.photos ?? [];
  if (!photos.length) {
    return (
      <AbsoluteFill style={{justifyContent: 'center', textAlign: 'center', padding: 120}}>
        <Crest {...props} big />
        <MotionCaption text="Save the date" start={props.stagger} color={C.gold} fontFamily={sans} size={30} />
        <KineticText text={props.eventDate || 'Coming soon'} motion="blur" start={props.stagger * 2} stagger={props.stagger} style={{fontFamily: serif, color: C.cream, fontSize: 92, marginTop: 40}} />
      </AbsoluteFill>
    );
  }
  const localBeats = props.beat.beats.map((b) => b - props.span.from).filter((b) => b > 0 && b < props.span.duration);
  return (
    <AbsoluteFill>
      {photoSlots(photos, props.span.duration, localBeats, Math.round(fps * 1.4)).map((slot, i) => (
        <Sequence key={i} from={slot.from} durationInFrames={slot.duration}>
          <Scene duration={slot.duration} enter={i === 0 ? 'fade' : 'zoom'}>
            <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: 105}}>
              <div style={{width: 800, height: 1190, padding: 18, border: `3px solid ${C.gold}`, background: C.cream, boxShadow: '0 35px 90px rgba(0,0,0,.45)', overflow: 'hidden'}}>
                <div style={{width: '100%', height: '100%', overflow: 'hidden'}}><KenBurns src={slot.src} duration={slot.duration} seed={`rp-${i}`} /></div>
              </div>
            </AbsoluteFill>
          </Scene>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

const Events: React.FC<WeddingProps & {beat: Beat; stagger: number}> = (props) => {
  const rows = props.schedule?.length
    ? props.schedule
    : [{name: 'The date', time: props.eventDate || 'Save the date'}, ...(place(props) ? [{name: 'The place', time: place(props)}] : [])];
  const step = Math.max(props.stagger, Math.round(props.beat.beat));
  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: 130}}>
      <MotionCaption text="The celebration" color={C.gold} rule={C.gold} fontFamily={sans} size={26} style={{marginBottom: 30}} />
      <KineticText text={props.schedule?.length ? 'Wedding Festivities' : 'Join us'} motion="blur" start={props.stagger} style={{fontFamily: serif, color: C.cream, fontSize: 80, textAlign: 'center', marginBottom: 55}} />
      {rows.slice(0, 4).map((item, i) => (
        <div key={`${item.name}-${i}`} style={{display: 'flex', justifyContent: 'space-between', gap: 30, borderTop: '1px solid rgba(214,181,109,.5)', padding: '35px 8px', color: C.cream, fontFamily: sans, fontSize: 34}}>
          <KineticText text={item.name} motion="rise" start={props.stagger * 2 + i * step} style={{fontFamily: serif, fontSize: 57}} />
          <KineticText text={item.time} motion="rise" start={props.stagger * 2 + i * step + 3} style={{color: C.gold, textAlign: 'right', alignSelf: 'center'}} />
        </div>
      ))}
    </AbsoluteFill>
  );
};

export const RoyalPalace: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const beat = useBeat(props.rhythm, 92);
  const stagger = staggerFor(beat, fps);
  const hasPhotos = Boolean(props.photos?.length);
  // Without photos, give the time to the words instead of a placeholder.
  const [hero, message, photos, events, finale] = beat.scenes(hasPhotos ? [0.18, 0.17, 0.31, 0.17, 0.17] : [0.24, 0.22, 0.16, 0.2, 0.18]);
  const cuts = [message.from, photos.from, events.from, finale.from];
  return (
    <AbsoluteFill style={{background: C.emerald}}>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <PalaceBackground pulse={beat.pulse(frame)} />
      <Sequence from={hero.from} durationInFrames={hero.duration}><Scene duration={hero.duration} enter="zoom"><Hero {...props} caption="Together with their families" stagger={stagger} /></Scene></Sequence>
      <Sequence from={message.from} durationInFrames={message.duration}><Scene duration={message.duration} enter="wipe"><Message {...props} stagger={stagger} /></Scene></Sequence>
      <Sequence from={photos.from} durationInFrames={photos.duration}><Scene duration={photos.duration} enter="zoom"><Photos {...props} span={photos} beat={beat} stagger={stagger} /></Scene></Sequence>
      <Sequence from={events.from} durationInFrames={events.duration}><Scene duration={events.duration} enter="slide"><Events {...props} beat={beat} stagger={stagger} /></Scene></Sequence>
      <Sequence from={finale.from} durationInFrames={finale.duration}><Scene duration={finale.duration} enter="wipe" last><Hero {...props} caption="We can't wait to see you" stagger={stagger} /></Scene></Sequence>
      {cuts.map((at) => <LightLeak key={at} at={at} color={C.glow} />)}
    </AbsoluteFill>
  );
};
