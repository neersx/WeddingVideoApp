import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadOutfit} from '@remotion/google-fonts/Outfit';
import {WeddingProps} from './types';
import {useBeat, staggerFor, Beat, Scene as SceneSpan} from './motion/rhythm';
import {ConfettiBurst, KineticText, MotionCaption, Scene, musicVolume, photoSlots} from './motion/kit';

const {fontFamily: font} = loadOutfit();
const colors = ['#FF5A7A', '#FFD447', '#42C6D7', '#7454D8', '#FF8E3C'];

const PartyBackground: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: 'linear-gradient(155deg, #FFF6D8 0%, #FFE0EB 50%, #DDF8FF 100%)'}}>
      {Array.from({length: 40}).map((_, i) => {
        const w = 8 + random(`cp-w-${i}`) * 18;
        const y = (random(`cp-y-${i}`) * 2100 + frame * (2 + random(`cp-s-${i}`) * 5)) % 2100 - 100;
        return <div key={i} style={{position: 'absolute', left: random(`cp-x-${i}`) * 1080, top: y, width: w, height: w * 0.45, borderRadius: i % 3 === 0 ? 50 : 3, background: colors[i % colors.length], transform: `rotate(${frame * (1 + (i % 4)) + i * 19}deg)`, opacity: 0.8}} />;
      })}
    </AbsoluteFill>
  );
};

/** Balloons bob, and bounce a little on each beat. */
const Balloon: React.FC<{left: number; top: number; color: string; delay: number; pulse: number}> = ({left, top, color, delay, pulse}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{position: 'absolute', left, top: top + Math.sin((frame + delay) * 0.05) * 18 - pulse * 14, width: 145, height: 180, borderRadius: '50% 50% 48% 48%', background: color, boxShadow: 'inset -18px -16px 0 rgba(0,0,0,.08), inset 22px 15px 0 rgba(255,255,255,.22)'}}>
      <div style={{position: 'absolute', left: 70, top: 180, height: 260, width: 2, background: 'rgba(50,50,50,.3)'}} />
    </div>
  );
};

/** Big chunky word that pops in with overshoot and thumps on the beat. */
const PopWord: React.FC<{text: string; pulse: number; size?: number; delay?: number}> = ({text, pulse, size = 265, delay = 0}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pop = spring({frame: frame - delay, fps, config: {damping: 8, stiffness: 120}});
  return <div style={{fontSize: size, fontWeight: 900, lineHeight: 0.9, color: '#FF5A7A', transform: `scale(${pop * (1 + 0.035 * pulse)}) rotate(${(1 - pop) * -8}deg)`, textShadow: '9px 10px 0 #FFD447', margin: '50px 0 25px'}}>{text}</div>;
};

const place = (props: WeddingProps) => [props.venue.name, props.venue.city].filter(Boolean).join(' · ');
const fullName = (props: WeddingProps) => [props.couple.partnerOne, props.couple.partnerTwo].filter((part) => part && part.trim()).join(' ');

const Hero: React.FC<WeddingProps & {stagger: number; pulse: number; word: string}> = (props) => {
  const {stagger, pulse} = props;
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: 90, fontFamily: font}}>
      <Balloon left={55} top={210} color={colors[0]} delay={0} pulse={pulse} />
      <Balloon left={865} top={300} color={colors[2]} delay={18} pulse={pulse} />
      <Balloon left={760} top={1300} color={colors[3]} delay={36} pulse={pulse} />
      <MotionCaption text="You're invited to" color="#7454D8" fontFamily={font} size={31} style={{fontWeight: 800}} />
      <PopWord text={props.word} pulse={pulse} delay={stagger} size={props.word.length > 6 ? 190 : 235} />
      <KineticText text={fullName(props)} motion="pop" start={stagger * 2} stagger={stagger} style={{fontSize: 94, fontWeight: 900, color: '#222'}} />
      <KineticText text={props.eventDate || 'Save the date'} motion="rise" start={stagger * 3} stagger={Math.ceil(stagger / 2)} style={{fontSize: 37, fontWeight: 700, color: '#7454D8', marginTop: 45}} />
      {place(props) ? <KineticText text={place(props)} motion="rise" start={stagger * 4} stagger={Math.ceil(stagger / 2)} style={{fontSize: 37, fontWeight: 700, color: '#E34368', marginTop: 12}} /> : null}
    </AbsoluteFill>
  );
};

const Message: React.FC<WeddingProps & {stagger: number}> = (props) => (
  <AbsoluteFill style={{justifyContent: 'center', padding: 100, fontFamily: font, textAlign: 'center'}}>
    <div style={{background: 'rgba(255,255,255,.88)', borderRadius: 70, padding: '100px 70px', boxShadow: '18px 20px 0 rgba(116,84,216,.2)', border: '5px solid #FFD447'}}>
      <MotionCaption text="Cake · music · memories" color="#FF5A7A" fontFamily={font} size={34} style={{fontWeight: 900}} />
      <KineticText text={props.message || 'Come celebrate an amazing year and make the next one unforgettable!'} motion="pop" start={props.stagger} stagger={Math.max(2, Math.round(props.stagger / 2))} style={{fontSize: 64, fontWeight: 800, color: '#24213A', lineHeight: 1.3, marginTop: 55}} />
    </div>
  </AbsoluteFill>
);

const Photos: React.FC<WeddingProps & {span: SceneSpan; beat: Beat; stagger: number; pulse: number}> = (props) => {
  const {fps} = useVideoConfig();
  const photos = props.photos ?? [];
  if (!photos.length) {
    return (
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', fontFamily: font, textAlign: 'center'}}>
        <PopWord text="HAPPY" pulse={props.pulse} />
        <KineticText text="BIRTHDAY!" motion="letters" start={props.stagger} stagger={2} style={{fontSize: 140, fontWeight: 900, color: '#7454D8', textShadow: '7px 8px 0 #42C6D7'}} />
      </AbsoluteFill>
    );
  }
  const localBeats = props.beat.beats.map((b) => b - props.span.from).filter((b) => b > 0 && b < props.span.duration);
  return (
    <AbsoluteFill>
      {photoSlots(photos, props.span.duration, localBeats, Math.round(fps * 1.2)).map((slot, i) => (
        <Sequence key={i} from={slot.from} durationInFrames={slot.duration}>
          <Scene duration={slot.duration} enter="drop">
            <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center'}}>
              <div style={{width: 820, height: 1180, padding: 22, boxSizing: 'border-box', background: '#FFF', boxShadow: '0 25px 70px rgba(70,40,80,.24)', transform: `rotate(${[-4, 3, -2, 2][i % 4]}deg)`}}>
                <Img src={slot.src} pauseWhenLoading style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 32%'}} />
              </div>
            </AbsoluteFill>
          </Scene>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

const Details: React.FC<WeddingProps & {beat: Beat; stagger: number}> = (props) => {
  const rows = props.schedule?.length ? props.schedule : [{name: 'When', time: props.eventDate || 'Save the date'}, ...(place(props) ? [{name: 'Where', time: place(props)}] : [])];
  const step = Math.max(props.stagger, Math.round(props.beat.beat));
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: 105, fontFamily: font}}>
      <KineticText text="Party Plan" motion="pop" stagger={props.stagger} style={{fontSize: 85, fontWeight: 900, color: '#24213A', marginBottom: 55}} />
      {rows.slice(0, 4).map((item, i) => {
        const s = spring({frame: frame - props.stagger - i * step, fps, config: {damping: 12, stiffness: 120}});
        return (
          <div key={`${item.name}-${i}`} style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24, padding: '32px 36px', margin: '16px 0', borderRadius: 28, background: colors[i % colors.length], color: i === 1 ? '#24213A' : '#FFF', fontSize: 37, fontWeight: 900, boxShadow: '8px 9px 0 rgba(40,30,50,.12)', opacity: s, transform: `translateX(${(1 - s) * (i % 2 ? 420 : -420)}px)`}}>
            <span>{item.name}</span><span style={{fontSize: 30, textAlign: 'right'}}>{item.time}</span>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const ConfettiPop: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const beat = useBeat(props.rhythm, 120);
  const stagger = staggerFor(beat, fps);
  const pulse = beat.pulse(frame, 0.18);
  const hasPhotos = Boolean(props.photos?.length);
  const [hero, message, photos, details, finale] = beat.scenes(hasPhotos ? [0.2, 0.17, 0.3, 0.17, 0.16] : [0.24, 0.22, 0.18, 0.18, 0.18]);
  // Confetti fires as the title lands and at each scene change.
  const bursts = [hero.from + stagger, message.from, photos.from, details.from, finale.from + stagger];
  return (
    <AbsoluteFill>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <PartyBackground />
      <Sequence from={hero.from} durationInFrames={hero.duration}><Scene duration={hero.duration} enter="zoom"><Hero {...props} stagger={stagger} pulse={pulse} word="PARTY!" /></Scene></Sequence>
      <Sequence from={message.from} durationInFrames={message.duration}><Scene duration={message.duration} enter="drop"><Message {...props} stagger={stagger} /></Scene></Sequence>
      <Sequence from={photos.from} durationInFrames={photos.duration}><Scene duration={photos.duration} enter="zoom"><Photos {...props} span={photos} beat={beat} stagger={stagger} pulse={pulse} /></Scene></Sequence>
      <Sequence from={details.from} durationInFrames={details.duration}><Scene duration={details.duration} enter="slide"><Details {...props} beat={beat} stagger={stagger} /></Scene></Sequence>
      <Sequence from={finale.from} durationInFrames={finale.duration}><Scene duration={finale.duration} enter="zoom" last><Hero {...props} stagger={stagger} pulse={pulse} word="SEE YOU!" /></Scene></Sequence>
      {bursts.map((at, i) => <ConfettiBurst key={at} at={at} colors={colors} seed={`cp-burst-${i}`} count={i === 0 ? 80 : 50} y={i === 0 ? 700 : 960} />)}
    </AbsoluteFill>
  );
};
