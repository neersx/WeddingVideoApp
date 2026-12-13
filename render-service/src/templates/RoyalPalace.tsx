// Royal Palace — "Hathi Pol", a Hindu (Rajput) wedding invitation in Jaipur's
// Pink City. Two caparisoned elephants walk up to a cusped palace gate and
// raise their trunks on the first bar; a marigold garland drops and the names
// appear under ॥ श्री गणेशाय नमः ॥. Photos open in the windows of a Hawa Mahal
// façade (or one sheesh-mahal arch), each event gets a kalash card, and the
// date lands over a blooming rangoli as five diyas light in turn.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {WeddingProps} from './types';
import {useBeat, staggerFor, Beat} from './motion/rhythm';
import {KineticText, LightLeak, Scene, musicVolume} from './motion/kit';
import {Diya, MarigoldDefs, Toran, devanagari, playfair, montserrat} from './marigold/decor';
import {parseDate} from './Marigold';
import {
  ArchPhoto, Chhatri, Elephant, Glints, HawaFacade, JharokhaTop, Kalash, PC, PINK_SKY, Pink, PinkCityDefs, Rangoli, RosePetals,
  Stage, Swag, cinzel, cuspedArch, script, usePop,
} from './royal/pinkcity';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const DEFAULT_BLESSING = '॥ श्री गणेशाय नमः ॥';

const caps = (size: number, color: string, spacing = 0.24): React.CSSProperties => ({fontFamily: cinzel, fontSize: size, letterSpacing: `${spacing}em`, textTransform: 'uppercase', color});
const centred = (top: number, extra?: React.CSSProperties): React.CSSProperties => ({position: 'absolute', left: 0, right: 0, top, textAlign: 'center', ...extra});
const place = (venue: WeddingProps['venue']) => [venue.name, venue.city].filter(Boolean).join(', ');
/** Script names fit inside the gate arch (~520 px wide). */
const nameSize = (name: string, max = 144) => Math.max(78, Math.min(max, Math.floor(520 / (Math.max(4, name.length) * 0.42))));
const Fade: React.FC<{at: number; children: React.ReactNode; style?: React.CSSProperties}> = ({at, children, style}) => {
  const p = usePop(at, 200);
  return <div style={{...style, opacity: p, transform: `translateY(${(1 - p) * 30}px)`}}>{children}</div>;
};

/** Opening: elephants walk to the gate, salute on the bar, garland drops, names appear. */
const Gate: React.FC<{props: WeddingProps; openAt: number; stagger: number; blessing: string}> = ({props, openAt, stagger, blessing}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const walk = interpolate(frame, [0, openAt], [0, 1], {...clamp, easing: (t) => 1 - (1 - t) ** 2});
  const raise = usePop(openAt, 9);
  const drop = usePop(openAt + stagger, 11);
  const namesAt = openAt + stagger * 2;
  const one = props.couple.partnerOne;
  const two = props.couple.partnerTwo;
  const stepping = walk < 1 ? 1 : 0;
  return (
    <Pink>
      <Stage>
        <rect width={360} height={640} fill="url(#pcJaali)" opacity={0.18} />
        <path d="M30 640V200H330V640Z" fill={PC.wall} />
        <path d="M30 640V200H330V640Z" fill="url(#pcMirror)" opacity={0.28} />
        <path d="M30 200H330" stroke={PC.gold} strokeWidth={3} />
        <Chhatri cx={70} base={202} s={52} />
        <Chhatri cx={290} base={202} s={52} />
        <Chhatri cx={180} base={202} s={70} />
        <path d={cuspedArch(74, 214, 212, 330, 9, 0.36)} fill={PC.ivory} stroke={PC.sindoor} strokeWidth={5} />
        <path d={cuspedArch(64, 204, 232, 340, 9, 0.36)} fill="none" stroke={PC.gold} strokeWidth={2} />
        <Swag x0={96} x1={264} y={262} sag={22} size={13} drop={drop} seed="pg" />
        <Elephant x={-8 - (1 - walk) * 150} y={478} s={130} trunk={raise} walk={stepping} />
        <Elephant x={238 + (1 - walk) * 150} y={478} s={130} flip trunk={raise} walk={stepping} />
        <rect x={0} y={606} width={360} height={34} fill="#B5584A" />
      </Stage>
      <Fade at={Math.round(fps * 0.15)} style={centred(84)}>
        {blessing ? <div style={{fontFamily: devanagari, fontSize: 52, color: PC.maroon}}>{blessing}</div> : null}
        <div style={{...caps(25, '#7A2A20'), marginTop: blessing ? 18 : 60}}>A royal invitation</div>
      </Fade>
      <div style={centred(918)}>
        <Fade at={namesAt - stagger}><div style={caps(22, '#8C4A2A', 0.2)}>Together with their families</div></Fade>
        <KineticText text={one} motion="letters" start={namesAt} stagger={2} style={{fontFamily: script, fontSize: nameSize(one), lineHeight: 1.05, color: PC.sindoor, marginTop: 16}} />
        <KineticText text="weds" motion="blur" start={namesAt + stagger} style={{fontFamily: playfair, fontStyle: 'italic', fontSize: 52, color: '#B87A2A'}} />
        <KineticText text={two} motion="letters" start={namesAt + stagger * 2} stagger={2} style={{fontFamily: script, fontSize: nameSize(two), lineHeight: 1.05, color: PC.sindoor}} />
      </div>
      <Fade at={namesAt + stagger * 3} style={centred(1336, {padding: '0 220px'})}>
        <div style={caps(28, PC.ink, 0.18)}>{props.eventDate || 'Save the date'}</div>
      </Fade>
      <RosePetals count={10} seed="gate" toY={1300} />
    </Pink>
  );
};

/** One photo: a sheesh-mahal arch with mirror work and a hung garland. */
const SheeshMahal: React.FC<{props: WeddingProps; src: string; duration: number; stagger: number}> = ({props, src, duration, stagger}) => {
  const frame = useCurrentFrame();
  const enter = usePop(0, 16);
  const names = `${props.couple.partnerOne} & ${props.couple.partnerTwo}`;
  return (
    <AbsoluteFill style={{background: '#F7EDE0'}}>
      <Stage>
        <rect width={360} height={640} fill="url(#pcMirror)" opacity={0.55} />
        <path d={cuspedArch(34, 66, 292, 450, 9, 0.34)} fill={PC.ivory} stroke={PC.gold} strokeWidth={3} />
      </Stage>
      <ArchPhoto src={src} x={52} y={84} w={256} h={420} lobes={9} frame={PC.sindoor} enter={enter} zoom={frame / Math.max(1, duration) * 0.08} />
      <Stage>
        <Swag x0={52} x1={308} y={120} sag={26} size={14} drop={usePop(stagger, 11)} seed="sm" />
        <Glints cx={180} cy={290} rx={160} ry={250} />
      </Stage>
      <Toran />
      <Fade at={stagger * 2} style={centred(1560, {padding: '0 90px'})}>
        <div style={{fontFamily: playfair, fontStyle: 'italic', fontSize: names.length > 26 ? 56 : 72, color: PC.maroon, lineHeight: 1.15}}>{names}</div>
        {props.eventDate ? <div style={{...caps(26, PC.sindoor), marginTop: 22}}>{props.eventDate}</div> : null}
      </Fade>
    </AbsoluteFill>
  );
};

/** Two or three photos opening in the big windows of a Hawa Mahal façade, one per beat. */
const HawaMahal: React.FC<{photos: string[]; beat: Beat; stagger: number; duration: number}> = ({photos, beat, stagger, duration}) => {
  const frame = useCurrentFrame();
  const step = Math.max(stagger, Math.round(beat.beat));
  const layouts: Record<number, [number, number, number, number][]> = {
    2: [[96, 70, 168, 236], [96, 372, 168, 236]],
    3: [[96, 88, 168, 236], [30, 380, 140, 200], [190, 380, 140, 200]],
  };
  const boxes = layouts[photos.length];
  return (
    <AbsoluteFill style={{background: PC.pink}}>
      <Stage>
        <HawaFacade />
        {boxes.map(([x, y, w, h], i) => (
          <g key={i}>
            <path d={cuspedArch(x - 14, y - 14, w + 28, h + 28, 7, 0.42)} fill={PC.pink} />
            <JharokhaTop x={x - 14} w={w + 28} y={y - 14} fill={PC.sand} />
          </g>
        ))}
      </Stage>
      {boxes.map(([x, y, w, h], i) => (
        <ArchPhoto key={i} src={photos[i]} x={x} y={y} w={w} h={h} keepWhole={false} enter={usePopAt(frame, stagger + i * step)} zoom={frame / Math.max(1, duration) * 0.08} />
      ))}
      <div style={centred(30)}>
        <span style={{...caps(28, '#FFFFFF'), background: PC.sindoor, padding: '14px 36px', borderRadius: 999}}>Our story</span>
      </div>
    </AbsoluteFill>
  );
};

// Hooks can't run in a loop with a varying count, so the photo pop is computed directly.
const usePopAt = (frame: number, at: number) => {
  const t = Math.max(0, frame - at);
  return at > frame ? 0 : 1 - Math.exp(-t / 5) * Math.cos(t / 4);
};

/** No photos: a kalash and the couple's initials in a sheesh-mahal arch. */
const Monogram: React.FC<{props: WeddingProps; stagger: number}> = ({props, stagger}) => {
  const initial = (name: string) => Array.from(name.trim())[0]?.toUpperCase() || '';
  return (
    <AbsoluteFill style={{background: '#F7EDE0'}}>
      <Stage>
        <rect width={360} height={640} fill="url(#pcMirror)" opacity={0.55} />
        <path d={cuspedArch(54, 110, 252, 420, 9, 0.34)} fill={PC.ivory} stroke={PC.sindoor} strokeWidth={5} />
        <path d={cuspedArch(44, 100, 272, 430, 9, 0.34)} fill="none" stroke={PC.gold} strokeWidth={2} />
        <g opacity={usePop(0, 200)}><Kalash cx={180} cy={200} s={70} /></g>
        <Glints cx={180} cy={320} rx={150} ry={230} />
      </Stage>
      <Toran />
      <Fade at={stagger} style={centred(800)}>
        <div style={{fontFamily: script, fontSize: 240, lineHeight: 1, color: PC.sindoor}}>{initial(props.couple.partnerOne)}<span style={{fontFamily: playfair, fontSize: 110, color: PC.gold, margin: '0 24px'}}>&amp;</span>{initial(props.couple.partnerTwo)}</div>
      </Fade>
      <Fade at={stagger * 2} style={centred(1140, {padding: '0 200px'})}>
        <div style={caps(30, PC.maroon, 0.2)}>{props.eventDate || 'Save the date'}</div>
        {place(props.venue) ? <div style={{fontFamily: playfair, fontStyle: 'italic', fontSize: 40, color: '#8C4A2A', marginTop: 18}}>{place(props.venue)}</div> : null}
      </Fade>
    </AbsoluteFill>
  );
};

/** Palace-arch cards with a kalash per event, landing one per beat. */
const Celebrations: React.FC<{props: WeddingProps; beat: Beat; stagger: number}> = ({props, beat, stagger}) => {
  const frame = useCurrentFrame();
  const events = props.schedule?.length
    ? props.schedule.slice(0, 5)
    : [{name: 'The Wedding', time: props.eventDate || 'Save the date', venue: place(props.venue)}];
  const step = Math.max(stagger, Math.round(beat.beat * 0.75));
  const big = events.length <= 3;
  return (
    <Pink>
      <Stage>
        <rect width={360} height={640} fill="url(#pcJaali)" opacity={0.25} />
        <Elephant x={10} y={30} s={70} />
        <Elephant x={280} y={30} s={70} flip />
      </Stage>
      <Fade at={0} style={centred(126)}>
        <div style={{fontFamily: devanagari, fontSize: 50, color: PC.maroon}}>मंगल उत्सव</div>
        <div style={{...caps(30, '#FFFFFF'), marginTop: 12}}>The celebrations</div>
      </Fade>
      <div style={{position: 'absolute', left: 72, right: 72, top: big ? 470 : 366}}>
        {events.map((item, i) => {
          const p = usePopAt(frame, stagger + i * step);
          const venue = 'venue' in item ? item.venue : undefined;
          return (
            <div key={`${item.name}-${i}`} style={{display: 'flex', alignItems: 'center', gap: 36, padding: big ? '44px 48px' : '30px 42px', marginBottom: big ? 40 : 27,
              background: PC.ivory, border: `4px solid ${PC.gold}`, borderRadius: '180px 180px 30px 30px', opacity: Math.min(1, p), transform: `translateY(${(1 - Math.min(1, p)) * 60}px) scale(${0.92 + 0.08 * p})`}}>
              <svg width={big ? 110 : 90} height={big ? 110 : 90} viewBox="-15 -15 30 30"><g transform="scale(.42)"><Kalash cx={0} cy={-6} s={60} color={i % 2 ? PC.sindoor : PC.gold} /></g></svg>
              <div style={{flex: 1, minWidth: 0}}>
                <div style={{fontFamily: playfair, fontWeight: 700, fontSize: big ? 68 : 56, color: PC.maroon, lineHeight: 1.1}}>{item.name}</div>
                {venue ? <div style={{fontFamily: montserrat, fontSize: big ? 32 : 28, color: '#8C5A4A', marginTop: 6}}>{venue}</div> : null}
              </div>
              <div style={{...caps(big ? 28 : 24, PC.sindoor, 0.12), textAlign: 'right', maxWidth: 330}}>{item.time}</div>
            </div>
          );
        })}
      </div>
    </Pink>
  );
};

/** Finale: foil date over a blooming rangoli, petals and five diyas lighting on the beat. */
const Finale: React.FC<{props: WeddingProps; beat: Beat; stagger: number; from: number}> = ({props, beat, stagger, from}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const parsed = parseDate(props.eventDate || '');
  const grow = interpolate(frame, [0, fps * 1.4], [0, 1], clamp);
  const lights = beat.beats.map((b) => b - from).filter((b) => b > stagger * 2).slice(0, 5);
  const delays = Array.from({length: 5}, (_, i) => lights[i] ?? stagger * 2 + i * stagger);
  const foil: React.CSSProperties = {backgroundImage: 'linear-gradient(110deg,#9A6136 0%,#E9C27A 40%,#FFF1B5 50%,#D2A15E 62%,#A2683F 100%)', backgroundSize: '220% 100%', backgroundPosition: `${(frame * 1.5) % 220 - 60}% 50%`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'};
  const names = `${props.couple.partnerOne} & ${props.couple.partnerTwo}`;
  const details = place(props.venue);
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 35%,#FFF8EC 0%,#F7E3C8 60%,#EBC9A6 100%)'}}>
      <Stage>
        <rect width={360} height={640} fill="url(#pcMirror)" opacity={0.22} />
        <Rangoli cx={180} cy={520} r={120} grow={grow} />
      </Stage>
      <Toran />
      <RosePetals count={18} seed="fin" fromY={120} toY={1640} />
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {[150, 345, 540, 735, 930].map((x, i) => <Diya key={x} x={x} y={1760} size={130} delay={delays[i]} />)}
      </svg>
      <Fade at={0} style={centred(288)}><div style={caps(27, '#8C4A2A')}>Save the date</div></Fade>
      {parsed ? (
        <>
          <Fade at={stagger} style={centred(330)}><div style={{fontFamily: playfair, fontWeight: 700, fontSize: 360, lineHeight: 1, ...foil}}>{parsed.getUTCDate()}</div></Fade>
          <Fade at={stagger * 2} style={centred(730)}><div style={caps(48, PC.maroon, 0.2)}>{parsed.toLocaleDateString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'})}</div></Fade>
        </>
      ) : (
        <Fade at={stagger} style={centred(420, {padding: '0 90px'})}><div style={{fontFamily: playfair, fontWeight: 700, fontSize: 110, lineHeight: 1.1, ...foil}}>{props.eventDate || 'Coming soon'}</div></Fade>
      )}
      <Fade at={stagger * 3} style={centred(850, {padding: '0 70px'})}>
        <div style={{fontFamily: script, fontSize: names.length > 22 ? 96 : 120, lineHeight: 1.1, color: PC.sindoor}}>{names}</div>
        {details ? <div style={{fontFamily: montserrat, fontWeight: 600, fontSize: 36, color: PC.ink, marginTop: 24}}>{details}</div> : null}
        <div style={{fontFamily: playfair, fontStyle: 'italic', fontSize: 40, color: '#8C4A2A', marginTop: 40}}>We can't wait to celebrate with you</div>
      </Fade>
    </AbsoluteFill>
  );
};

export const RoyalPalace: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const beat = useBeat(props.rhythm, 92);
  const stagger = staggerFor(beat, fps);
  const photos = (props.photos ?? []).slice(0, 3);
  const hasPhotos = photos.length > 0;
  const [gate, middle, events, finale] = beat.scenes(hasPhotos ? [0.3, 0.25, 0.22, 0.23] : [0.32, 0.18, 0.24, 0.26]);
  // The elephants arrive and salute on the first bar at least ~1 s in.
  const openAt = beat.bars.find((b) => b >= fps * 0.9 && b <= fps * 2.2) ?? Math.round(fps * 1.1);
  const blessing = typeof props.fields?.blessing === 'string' ? props.fields.blessing.trim() : DEFAULT_BLESSING;
  return (
    <AbsoluteFill style={{background: PINK_SKY, fontFamily: montserrat}}>
      <MarigoldDefs />
      <PinkCityDefs />
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <Sequence from={gate.from} durationInFrames={gate.duration}><Scene duration={gate.duration} enter="fade"><Gate props={props} openAt={openAt} stagger={stagger} blessing={blessing} /></Scene></Sequence>
      <Sequence from={middle.from} durationInFrames={middle.duration}>
        <Scene duration={middle.duration} enter="zoom">
          {photos.length >= 2 ? <HawaMahal photos={photos} beat={beat} stagger={stagger} duration={middle.duration} />
            : hasPhotos ? <SheeshMahal props={props} src={photos[0]} duration={middle.duration} stagger={stagger} />
              : <Monogram props={props} stagger={stagger} />}
        </Scene>
      </Sequence>
      <Sequence from={events.from} durationInFrames={events.duration}><Scene duration={events.duration} enter="wipe"><Celebrations props={props} beat={beat} stagger={stagger} /></Scene></Sequence>
      <Sequence from={finale.from} durationInFrames={finale.duration}><Scene duration={finale.duration} enter="fade" last><Finale props={props} beat={beat} stagger={stagger} from={finale.from} /></Scene></Sequence>
      {[middle.from, events.from, finale.from].map((at) => <LightLeak key={at} at={at} color="#FFE2B0" strength={0.22} />)}
    </AbsoluteFill>
  );
};

/** Whole-screen photo card for the opening/closing couple photo and bride/groom portraits. */
export const PinkCityPhotoScreen: React.FC<{src: string; name: string; role?: string}> = ({src, name, role}) => {
  const frame = useCurrentFrame();
  const enter = usePop(0, 200);
  return (
    <AbsoluteFill style={{background: PINK_SKY, fontFamily: montserrat}}>
      <MarigoldDefs />
      <PinkCityDefs />
      <Stage>
        <rect width={360} height={640} fill="url(#pcJaali)" opacity={0.2} />
        <path d={cuspedArch(36, 64, 288, 410, 9, 0.34)} fill={PC.ivory} />
        <JharokhaTop x={36} w={288} y={64} fill={PC.sand} />
      </Stage>
      <ArchPhoto src={src} x={50} y={78} w={260} h={390} lobes={9} frame={PC.sindoor} enter={enter} zoom={frame * 0.0006} />
      <Stage><Swag x0={50} x1={310} y={112} sag={24} size={14} seed="ps" /></Stage>
      <div style={{...centred(1460), padding: '0 110px', opacity: enter}}>
        <div style={{fontFamily: script, fontSize: name.length > 24 ? 100 : 128, lineHeight: 1.1, color: PC.sindoor, overflowWrap: 'anywhere'}}>{name}</div>
        {role ? <div style={{...caps(30, PC.maroon, 0.3), marginTop: 18}}>{role}</div> : null}
      </div>
      <RosePetals count={8} seed="ps" fromY={900} />
    </AbsoluteFill>
  );
};

