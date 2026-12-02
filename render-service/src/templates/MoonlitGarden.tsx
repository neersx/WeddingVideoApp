// Moonlit Garden — a night palace in the spirit of the Mughal gardens. The moon
// rises over domes mirrored in a still pool, names glow above the water with
// their reflection, the camera glides through a corridor of arches, portraits
// sit in a moonlit arch, a lantern lights for each event, and sky lanterns
// rise for the finale.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadCinzel} from '@remotion/google-fonts/Cinzel';
import {loadFont as loadAllura} from '@remotion/google-fonts/Allura';
import {WeddingProps} from './types';
import {useBeat, staggerFor, Beat, Scene as SceneSpan} from './motion/rhythm';
import {KenBurns, KineticText, LightLeak, MotionCaption, Scene, musicVolume, photoSlots} from './motion/kit';
import {ArchOutline, Diya, EventIcon, Lantern, Moon, Skyline, Stars, archClip, archPath, venueLine} from './royal/art';

const {fontFamily: serif} = loadCormorant();
const {fontFamily: cinzel} = loadCinzel();
const {fontFamily: script} = loadAllura();
const C = {gold: '#E8D7A8', moon: '#F4E2A6', ink: '#050B18', water: '#0B1E36', text: '#FFF8E6'};
const WATER = 1260;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const caps = (size: number, color = C.gold): React.CSSProperties => ({fontFamily: cinzel, fontSize: size, letterSpacing: '0.22em', textTransform: 'uppercase', color});

/** Mirrors its children below the waterline, faint and slightly rippling. */
const Reflection: React.FC<{children: React.ReactNode; opacity?: number}> = ({children, opacity = 0.28}) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{clipPath: `inset(${WATER}px 0 0 0)`}}>
      <AbsoluteFill style={{transform: `scaleY(-1) skewX(${Math.sin(frame * 0.05) * 0.6}deg)`, transformOrigin: `50% ${WATER}px`, opacity}}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

/** The garden at night: sky, moon (rising until `risenAt`), palace, pool, floating diyas. */
const Garden: React.FC<{risenAt: number; pulse: number}> = ({risenAt, pulse}) => {
  const frame = useCurrentFrame();
  const rise = interpolate(frame, [0, risenAt], [0, 1], {...clamp, easing: (t) => 1 - (1 - t) ** 2});
  const moonY = 1150 - rise * 640;
  return (
    <AbsoluteFill style={{background: 'linear-gradient(180deg, #081428 0%, #102446 46%, #1C3A5E 64%, #0B1B30 100%)', overflow: 'hidden'}}>
      <Stars seed="mg" count={110} height={WATER - 80} />
      <Moon x={540} y={moonY} r={110} />
      <Skyline color={C.ink} base={WATER} />
      <div style={{position: 'absolute', left: 0, right: 0, top: WATER, bottom: 0, background: `linear-gradient(180deg, #12304F 0%, ${C.water} 40%, #050C18 100%)`}} />
      <Reflection>
        <Moon x={540} y={moonY} r={110} />
        <Skyline color="#9FB4D0" base={WATER} opacity={0.55} />
      </Reflection>
      {Array.from({length: 9}).map((_, i) => (
        <div key={i} style={{position: 'absolute', left: ((random(`mg-r${i}`) * 900 + frame * (0.5 + random(`mg-v${i}`))) % 1300) - 150, top: WATER + 50 + i * 65, width: 180 + random(`mg-w${i}`) * 220, height: 3, borderRadius: 2, background: 'rgba(255,255,255,.18)'}} />
      ))}
      {Array.from({length: 5}).map((_, i) => (
        <Diya key={i} seed={`mg-d${i}`} x={((random(`mg-dx${i}`) * 1200 + frame * (0.8 + random(`mg-dv${i}`) * 0.8)) % 1400) - 200} y={WATER + 160 + i * 95} scale={0.8 + (i % 3) * 0.25 + 0.05 * pulse} />
      ))}
    </AbsoluteFill>
  );
};

const NamesOnWater: React.FC<WeddingProps & {stagger: number}> = (props) => {
  const block = (delayed: boolean) => (
    <div style={{position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center'}}>
      <KineticText text={`${props.couple.partnerOne} & ${props.couple.partnerTwo}`} motion={delayed ? 'letters' : 'letters'} stagger={2} style={{fontFamily: script, fontSize: 170, color: C.moon, textShadow: '0 0 40px rgba(255,220,150,.45)', lineHeight: 1.05, padding: '0 40px'}} />
    </div>
  );
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 0, right: 0, top: 160}}><MotionCaption text="Under the moonlight" color={C.gold} rule={C.gold} fontFamily={cinzel} size={28} /></div>
      {block(false)}
      <Reflection opacity={0.22}>{block(true)}</Reflection>
    </AbsoluteFill>
  );
};

/** A slow push through receding arches toward the light. */
const Corridor: React.FC<WeddingProps & {stagger: number; duration: number}> = (props) => {
  const frame = useCurrentFrame();
  const push = interpolate(frame, [0, props.duration], [1, 1.35], clamp);
  const scales = [1, 0.8, 0.64, 0.51, 0.41, 0.33];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 40% 30% at 50% 52%, rgba(255,232,180,.55), rgba(8,20,40,.94) 70%)'}} />
      <AbsoluteFill style={{transform: `scale(${push})`, transformOrigin: '50% 55%'}}>
        <svg width={1080} height={1920} style={{position: 'absolute'}}>
          {scales.map((s, i) => {
            const w = 900 * s;
            const h = 1500 * s;
            return <path key={i} d={archPath(w, h, 540 - w / 2, 280 + (1 - s) * 760)} fill="none" stroke={C.gold} strokeWidth={Math.max(2, 8 * s)} opacity={1 - i * 0.13} />;
          })}
        </svg>
      </AbsoluteFill>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: '0 120px'}}>
        <MotionCaption text="Together with their families" color={C.gold} fontFamily={cinzel} size={28} />
        <KineticText text="invite you to celebrate" motion="blur" start={props.stagger} stagger={props.stagger} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 92, color: C.text, marginTop: 30}} />
        {props.message ? <KineticText text={props.message} motion="blur" start={props.stagger * 3} stagger={Math.max(2, Math.round(props.stagger / 2))} style={{fontFamily: serif, fontSize: 44, color: C.gold, marginTop: 40, lineHeight: 1.35}} /> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Portraits in a moonlit arch, mirrored in the pool; no photos → a lit jharokha with the date. */
const Portraits: React.FC<WeddingProps & {span: SceneSpan; beat: Beat; stagger: number}> = (props) => {
  const {fps} = useVideoConfig();
  const photos = props.photos ?? [];
  const w = 640;
  const h = 940;
  const left = (1080 - w) / 2;
  const top = WATER - h;
  if (!photos.length) {
    return (
      <AbsoluteFill>
        <div style={{position: 'absolute', left, top, width: w, height: h, clipPath: archClip(w, h), background: 'radial-gradient(ellipse at 50% 72%, #FFD68C 0%, #F0A05A 40%, #4A2C3E 78%, #1A1C38 100%)'}} />
        <div style={{position: 'absolute', left: left - 6, top: top - 6}}><ArchOutline w={w} h={h} color={C.gold} width={6} /></div>
        <Diya x={505} y={WATER - 120} scale={1.6} seed="mg-jharokha" />
        <AbsoluteFill style={{alignItems: 'center', paddingTop: top + 260, textAlign: 'center'}}>
          <MotionCaption text="Save the date" color="#5A2A10" fontFamily={cinzel} size={30} />
          <KineticText text={props.eventDate || 'Coming soon'} motion="blur" start={props.stagger} stagger={props.stagger} style={{fontFamily: serif, fontWeight: 600, fontSize: 86, color: '#3A1A08', marginTop: 24, lineHeight: 1.1, padding: '0 40px'}} />
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  const localBeats = props.beat.beats.map((b) => b - props.span.from).filter((b) => b > 0 && b < props.span.duration);
  const framed = (children: React.ReactNode) => (
    <>
      <div style={{position: 'absolute', left, top, width: w, height: h, clipPath: archClip(w, h), overflow: 'hidden', background: '#0B1B30'}}>{children}</div>
      <div style={{position: 'absolute', left: left - 6, top: top - 6}}><ArchOutline w={w} h={h} color={C.gold} width={6} /></div>
    </>
  );
  return (
    <AbsoluteFill>
      {photoSlots(photos, props.span.duration, localBeats, Math.round(fps * 1.6)).map((slot, i) => (
        <Sequence key={i} from={slot.from} durationInFrames={slot.duration}>
          <Scene duration={slot.duration} enter={i === 0 ? 'fade' : 'zoom'}>
            {framed(<KenBurns src={slot.src} duration={slot.duration} seed={`mg-p${i}`} />)}
            <Reflection opacity={0.25}>{framed(<KenBurns src={slot.src} duration={slot.duration} seed={`mg-p${i}`} />)}</Reflection>
          </Scene>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

const Lanterns: React.FC<WeddingProps & {beat: Beat; stagger: number}> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const events = props.schedule?.length ? props.schedule.slice(0, 4) : [{name: 'The Wedding', time: props.eventDate || 'Save the date'}, ...(venueLine(props.venue) ? [{name: 'The Venue', time: venueLine(props.venue)}] : [])];
  const step = Math.max(props.stagger, Math.round(props.beat.beat));
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(8,20,40,.88), rgba(8,20,40,.7) 70%, rgba(8,20,40,.2))'}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 170}}><MotionCaption text="The celebrations" color={C.gold} rule={C.gold} fontFamily={cinzel} size={28} /></div>
      {events.map((item, i) => {
        const at = props.stagger + i * step;
        const lit = interpolate(frame - at, [0, fps * 0.5], [0, 1], clamp);
        return (
          <div key={`${item.name}-${i}`} style={{position: 'absolute', left: 120, top: 330 + i * 230, display: 'flex', alignItems: 'center', gap: 50}}>
            <Lantern lit={lit} size={110} />
            <div style={{opacity: 0.35 + 0.65 * lit}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
                <EventIcon name={item.name} color={C.gold} size={56} />
                <span style={{fontFamily: serif, fontSize: 70, color: C.text}}>{item.name}</span>
              </div>
              <div style={{...caps(24), marginTop: 6}}>{item.time}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** Sky lanterns drifting up and swaying, behind the closing names. */
const SkyLanterns: React.FC<WeddingProps & {stagger: number}> = (props) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      {Array.from({length: 16}).map((_, i) => {
        const speed = 2.2 + random(`mg-sl-v${i}`) * 2.4;
        const y = 1500 + random(`mg-sl-y${i}`) * 500 - frame * speed;
        const x = 60 + random(`mg-sl-x${i}`) * 960 + Math.sin(frame * 0.04 + i) * 26;
        const s = 0.35 + random(`mg-sl-s${i}`) * 0.45;
        return <div key={i} style={{position: 'absolute', left: x, top: y, transform: `scale(${s})`, transformOrigin: 'top left', opacity: interpolate(y, [-200, 300], [0, 1], clamp)}}><Lantern lit={1} size={90} /></div>;
      })}
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', paddingBottom: 380}}>
        <MotionCaption text="We can't wait to see you" color={C.gold} rule={C.gold} fontFamily={cinzel} size={26} />
        <KineticText text={`${props.couple.partnerOne} & ${props.couple.partnerTwo}`} motion="letters" start={props.stagger} stagger={2} style={{fontFamily: script, fontSize: 160, color: C.moon, marginTop: 30, textShadow: '0 0 40px rgba(255,220,150,.45)', lineHeight: 1.05, padding: '0 40px'}} />
        <KineticText text={props.eventDate || ''} motion="rise" start={props.stagger * 3} style={{...caps(34, C.text), marginTop: 30}} />
        {venueLine(props.venue) ? <KineticText text={venueLine(props.venue)} motion="rise" start={props.stagger * 4} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 44, color: C.gold, marginTop: 12}} /> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const MoonlitGarden: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const beat = useBeat(props.rhythm, 76);
  const stagger = staggerFor(beat, fps);
  const hasPhotos = Boolean(props.photos?.length);
  const [names, corridor, portraits, lanterns, finale] = beat.scenes(hasPhotos ? [0.24, 0.16, 0.24, 0.18, 0.18] : [0.26, 0.18, 0.16, 0.2, 0.2]);
  // The moon finishes rising as the names arrive.
  const namesAt = beat.bars.find((b) => b >= fps * 1.6 && b < names.duration - fps) ?? Math.round(fps * 2);
  return (
    <AbsoluteFill style={{background: '#081428'}}>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <Garden risenAt={namesAt} pulse={beat.pulse(frame)} />
      <Sequence from={namesAt} durationInFrames={Math.max(1, names.duration - namesAt)}><Scene duration={Math.max(1, names.duration - namesAt)} enter="fade"><NamesOnWater {...props} stagger={stagger} /></Scene></Sequence>
      <Sequence from={corridor.from} durationInFrames={corridor.duration}><Scene duration={corridor.duration} enter="zoom"><Corridor {...props} stagger={stagger} duration={corridor.duration} /></Scene></Sequence>
      <Sequence from={portraits.from} durationInFrames={portraits.duration}><Scene duration={portraits.duration} enter="fade"><Portraits {...props} span={portraits} beat={beat} stagger={stagger} /></Scene></Sequence>
      <Sequence from={lanterns.from} durationInFrames={lanterns.duration}><Scene duration={lanterns.duration} enter="slide"><Lanterns {...props} beat={beat} stagger={stagger} /></Scene></Sequence>
      <Sequence from={finale.from} durationInFrames={finale.duration}><Scene duration={finale.duration} enter="fade" last><SkyLanterns {...props} stagger={stagger} /></Scene></Sequence>
      {[corridor.from, portraits.from, finale.from].map((at) => <LightLeak key={at} at={at} color="#FFE6B8" strength={0.2} />)}
    </AbsoluteFill>
  );
};
