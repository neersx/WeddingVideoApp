// Golden Hour — a warm, editorial birthday film for one to three photos.
//
// Scenes are weighted shares of the chosen length, cut on bar lines, so 10, 20
// and 30 second videos all reach the invitation, the details and the outro.
// Short videos drop the two mood scenes rather than rushing every line.
// Text on the 1080×1920 frame is never smaller than 34 px.
import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadOutfit} from '@remotion/google-fonts/Outfit';
import {WeddingProps} from './types';
import {useBeat, staggerFor} from './motion/rhythm';
import {KineticText, LightLeak, Scene, Sparkles, musicVolume} from './motion/kit';

const {fontFamily: serif} = loadCormorant();
const {fontFamily: sans} = loadOutfit();
const C = {black: '#0D0A09', brown: '#2C1A15', ivory: '#FFF7EA', gold: '#E2B872', muted: 'rgba(255,247,234,.86)'};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

/** A font size that fits `text` across `width` px for faces averaging `em` per character. */
const fit = (text: string, max: number, width: number, em: number) => Math.round(Math.max(max * 0.45, Math.min(max, width / (Math.max(1, text.length) * em))));
const possessive = (name: string) => (/s$/i.test(name) ? `${name}’` : `${name}’s`);

const useEase = (at: number, seconds = 0.8) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return interpolate(frame - at, [0, fps * seconds], [0, 1], {...clamp, easing: easeOut});
};

// ───────────────────────── type ─────────────────────────

/** Small-caps line whose letters draw together as it fades in. */
const Caption: React.FC<{text: string; at?: number; color?: string; size?: number; style?: React.CSSProperties}> = ({text, at = 0, color = C.gold, size = 40, style}) => {
  const t = useEase(at, 1);
  return <div style={{fontFamily: sans, fontWeight: 600, fontSize: size, color, textTransform: 'uppercase', textAlign: 'center', letterSpacing: `${0.42 - 0.2 * t}em`, paddingLeft: '0.2em', opacity: t, ...style}}>{text}</div>;
};

/** Gold foil for one word or letter, with a highlight that keeps sweeping across. */
const useFoil = (start: number) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (index: number): React.CSSProperties => {
    const cycle = fps * 2.6;
    const since = (((frame - start - index * 2) % cycle) + cycle) % cycle;
    const x = interpolate(since, [0, fps * 1.2], [130, -30], clamp);
    return {
      backgroundImage: 'linear-gradient(100deg, #D9A758 0%, #E9C583 35%, #FFF6D5 50%, #E9C583 65%, #D9A758 100%)',
      backgroundSize: '260% 100%',
      backgroundPosition: `${x}% 0`,
      WebkitBackgroundClip: 'text',
      backgroundClip: 'text',
      color: 'transparent',
      padding: '0 0.04em 0.12em',
    };
  };
};

/** A hairline that draws outward from the centre. */
const Rule: React.FC<{at: number; width?: number; style?: React.CSSProperties}> = ({at, width = 320, style}) => {
  const t = useEase(at, 1);
  return <div style={{height: 3, width: width * t, background: C.gold, margin: '0 auto', ...style}} />;
};

const titleShadow = '0 6px 30px rgba(0,0,0,.55)';

// ───────────────────────── picture ─────────────────────────

const FilmBackdrop: React.FC<{pulse: number}> = ({pulse}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const lightX = interpolate(frame, [0, durationInFrames], [-25, 115], clamp);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: `radial-gradient(circle at 50% 35%, #59382B 0%, ${C.brown} 44%, ${C.black} 100%)`}}>
      <AbsoluteFill style={{transform: `translateX(${lightX - 50}%)`, width: '120%', background: 'linear-gradient(105deg, transparent 36%, rgba(240,183,99,.3) 47%, rgba(255,226,165,.1) 52%, transparent 62%)', filter: 'blur(24px)', opacity: 0.7 + pulse * 0.2}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 14% 16%, rgba(255,211,151,.32), transparent 22%), radial-gradient(ellipse at 82% 78%, rgba(126,65,43,.32), transparent 32%)'}} />
      <AbsoluteFill style={{boxShadow: 'inset 0 0 180px rgba(0,0,0,.65)'}} />
      <Sparkles count={22} color="#F6D9A2" seed="gh" pulse={pulse} />
    </AbsoluteFill>
  );
};

const GoldReflection: React.FC<{at?: number}> = ({at = 0}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const x = interpolate(frame - at, [0, fps * 3], [-35, 135], clamp);
  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', opacity: 0.6, mixBlendMode: 'screen'}}>
      <div style={{position: 'absolute', top: -100, bottom: -100, left: `${x}%`, width: 190, transform: 'rotate(16deg)', background: 'linear-gradient(90deg, transparent, rgba(247,205,126,.5), rgba(255,245,202,.13), transparent)', filter: 'blur(18px)'}} />
    </div>
  );
};

/** Warm-graded photo with a slow push in or pull out, framed toward faces. */
const Photo: React.FC<{src: string; duration: number; from?: number; to?: number; position?: string}> = ({src, duration, from = 1.12, to = 1.02, position = '50% 30%'}) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, Math.max(1, duration)], [from, to], clamp);
  return <Img src={src} pauseWhenLoading style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: position, transform: `scale(${scale})`, filter: 'sepia(.14) saturate(.9) brightness(.92)'}} />;
};

/** A framed print that glides into place. */
const Print: React.FC<{src: string; duration: number; at: number; style: React.CSSProperties; fromX?: number; fromY?: number; tilt?: number; arch?: boolean}> = ({src, duration, at, style, fromX = 0, fromY = 0, tilt = 0, arch}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - at, fps, config: {damping: 16, stiffness: 70}});
  const radius = arch ? '999px 999px 12px 12px' : 12;
  return (
    <div style={{position: 'absolute', padding: 14, background: 'linear-gradient(150deg, #FFF3D0, #C9973F 55%, #F3DCA6)', borderRadius: radius, boxShadow: '0 30px 70px rgba(0,0,0,.5)', opacity: Math.min(1, s * 1.6),
      transform: `translate(${(1 - s) * fromX}px, ${(1 - s) * fromY}px) rotate(${tilt * (2 - s)}deg)`, ...style}}>
      <div style={{width: '100%', height: '100%', overflow: 'hidden', borderRadius: radius}}><Photo src={src} duration={duration} /></div>
    </div>
  );
};

/** Fallback when no photo arrived (the app requires one, so this is for safety). */
const Glow: React.FC = () => <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 40%, rgba(226,184,114,.35), transparent 55%)'}} />;

// ───────────────────────── scenes ─────────────────────────

type SceneProps = {props: WeddingProps; photos: string[]; name: string; duration: number; stagger: number};

const Opening: React.FC<SceneProps> = ({stagger}) => {
  const foil = useFoil(stagger * 4);
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', color: C.ivory, padding: 80}}>
      <Caption text="Some moments" size={50} color={C.ivory} />
      <KineticText text="deserve to" motion="letters" start={stagger} stagger={2} style={{fontFamily: serif, fontSize: 158, lineHeight: 1, marginTop: 50}} />
      <KineticText text="glow" motion="letters" start={stagger * 3} stagger={4} unitStyle={foil} style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 600, fontSize: 290, lineHeight: 1.05}} />
      <Rule at={stagger * 4} style={{marginTop: 30}} />
      <GoldReflection />
    </AbsoluteFill>
  );
};

const Hero: React.FC<SceneProps> = ({photos, name, duration, stagger}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const foil = useFoil(stagger * 4);
  const open = useEase(0, 0.9);
  const size = fit(name, 210, 940, 0.46);
  const drift = interpolate(frame, [0, duration], [0, -fps * 0.6], clamp);
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', inset: 40, overflow: 'hidden', border: '2px solid rgba(226,184,114,.7)', clipPath: `inset(${(1 - open) * 50}% 0 ${(1 - open) * 50}% 0)`}}>
        {photos[0] ? <Photo src={photos[0]} duration={duration} from={1.16} to={1.03} /> : <Glow />}
        <GoldReflection at={stagger} />
      </div>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0) 46%, rgba(10,6,4,.9) 88%)'}} />
      <div style={{position: 'absolute', left: 60, right: 60, bottom: 225, transform: `translateY(${drift}px)`, textAlign: 'center', color: C.ivory, textShadow: titleShadow}}>
        <Caption text="This moment" at={stagger} />
        <KineticText text="belongs to" motion="blur" start={stagger * 2} stagger={stagger} style={{fontFamily: serif, fontSize: 104, lineHeight: 1.1, marginTop: 24}} />
        <KineticText text={name} motion="letters" start={stagger * 4} stagger={2} unitStyle={foil} style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 600, fontSize: size, lineHeight: 1.1, textShadow: 'none', whiteSpace: 'nowrap'}} />
      </div>
    </AbsoluteFill>
  );
};

/** The remaining photos: a single arch, two staggered prints, or three. */
const Moments: React.FC<SceneProps> = ({photos, duration, stagger}) => {
  const phrases = ['A little more light', 'A little more magic'];
  const half = Math.floor(duration / 2);
  const second = useCurrentFrame() >= half;
  const [a, b, c] = photos;
  return (
    <AbsoluteFill>
      {photos.length >= 3 ? (
        <>
          <Print src={b} duration={duration} at={0} fromX={-500} tilt={-3} style={{left: 60, top: 140, width: 620, height: 820}} />
          <Print src={c} duration={duration} at={stagger * 2} fromX={500} tilt={3} style={{right: 60, top: 720, width: 560, height: 760}} />
          <Print src={a} duration={duration} at={stagger * 4} fromY={500} tilt={-2} style={{left: 90, top: 1080, width: 380, height: 450}} />
        </>
      ) : photos.length === 2 ? (
        <>
          <Print src={b} duration={duration} at={0} fromX={-500} tilt={-3} style={{left: 70, top: 130, width: 700, height: 930}} />
          <Print src={a} duration={duration} at={stagger * 2} fromX={500} tilt={4} style={{right: 70, top: 870, width: 560, height: 690}} />
        </>
      ) : a ? (
        <Print src={a} duration={duration} at={0} fromY={400} arch style={{left: 140, top: 150, width: 800, height: 1350}} />
      ) : <Glow />}
      <div style={{position: 'absolute', left: 50, right: 50, bottom: 200, textShadow: titleShadow}}>
        <KineticText key={second ? 'b' : 'a'} text={phrases[second ? 1 : 0]} motion="rise" start={second ? half : stagger} stagger={Math.ceil(stagger / 2)}
          style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 100, lineHeight: 1.1, textAlign: 'center', color: C.ivory}} />
      </div>
    </AbsoluteFill>
  );
};

const Toast: React.FC<SceneProps> = ({photos, duration, stagger}) => {
  const src = photos[2] ?? photos[0];
  const foil = useFoil(stagger * 3);
  return (
    <AbsoluteFill>
      {src ? <Photo src={src} duration={duration} from={1.02} to={1.14} /> : <Glow />}
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(8,5,4,.35) 0%, rgba(8,5,4,.15) 34%, rgba(8,5,4,.92) 76%)'}} />
      <GoldReflection />
      <div style={{position: 'absolute', left: 60, right: 60, bottom: 250, textAlign: 'center', color: C.ivory, textShadow: titleShadow}}>
        <Caption text="Here’s to" size={52} />
        <KineticText text="another" motion="blur" start={stagger} style={{fontFamily: serif, fontSize: 170, lineHeight: 1, marginTop: 20}} />
        <KineticText text="beautiful year" motion="rise" start={stagger * 2} stagger={stagger} unitStyle={foil} style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 600, fontSize: 150, lineHeight: 1.05, textShadow: 'none'}} />
        <Rule at={stagger * 4} style={{margin: '34px auto'}} />
        <KineticText text="and memories still waiting to be made" motion="rise" start={stagger * 4} stagger={2} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 56, lineHeight: 1.25, color: C.muted}} />
      </div>
    </AbsoluteFill>
  );
};

const Frame: React.FC = () => {
  const t = useEase(0, 1.4);
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <rect x={56} y={56} width={968} height={1668} fill="none" stroke={C.gold} strokeWidth={2} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - t} />
      <rect x={76} y={76} width={928} height={1628} fill="none" stroke={C.gold} strokeWidth={1} opacity={0.45} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - t} />
    </svg>
  );
};

const Invitation: React.FC<SceneProps> = ({photos, name, duration, stagger}) => {
  const foil = useFoil(stagger * 3);
  const title = possessive(name);
  return (
    <AbsoluteFill style={{textAlign: 'center', color: C.ivory}}>
      <Frame />
      {photos[0] ? <Print src={photos[0]} duration={duration} at={0} fromY={-200} arch style={{left: 310, top: 170, width: 460, height: 610}} /> : null}
      <div style={{position: 'absolute', left: 90, right: 90, top: 870}}>
        <Caption text="You are warmly invited" at={stagger} size={36} />
        <KineticText text="to celebrate" motion="blur" start={stagger * 2} stagger={stagger} style={{fontFamily: serif, fontSize: 100, lineHeight: 1.1, marginTop: 40}} />
        <KineticText text={title} motion="letters" start={stagger * 3} stagger={2} unitStyle={foil} style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 600, fontSize: fit(title, 200, 880, 0.45), lineHeight: 1.15, whiteSpace: 'nowrap'}} />
        <KineticText text="birthday" motion="pop" start={stagger * 4} style={{fontFamily: serif, fontSize: 150, lineHeight: 1.05}} />
        <Rule at={stagger * 5} width={260} style={{marginTop: 44}} />
        <Caption text="A Golden Hour celebration" at={stagger * 5} size={34} color={C.muted} style={{marginTop: 44}} />
      </div>
    </AbsoluteFill>
  );
};

const Details: React.FC<SceneProps> = ({props, stagger}) => {
  const date = props.eventDate || 'The date to remember';
  const venue = props.venue.name?.trim();
  const city = props.venue.city?.trim();
  const message = props.message?.trim() ?? '';
  const foil = useFoil(stagger * 3);
  const [, weekday, day] = /^(\w+day),\s*(.+)$/i.exec(date) ?? [null, '', date];
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: '0 100px 140px', color: C.ivory, textAlign: 'center'}}>
      <Frame />
      <Caption text="Save the date" />
      {weekday ? <KineticText text={weekday} motion="blur" start={stagger} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 80, lineHeight: 1.1, marginTop: 40}} /> : null}
      <KineticText text={day} motion="rise" start={stagger} stagger={stagger} style={{fontFamily: serif, fontWeight: 600, fontSize: fit(day, 128, 880, 0.45), lineHeight: 1.15, marginTop: weekday ? 8 : 40}} />
      <Rule at={stagger * 3} style={{margin: '56px auto'}} />
      {venue || city ? <Caption text="Where" at={stagger * 3} size={36} style={{marginBottom: 26}} /> : null}
      {venue ? <KineticText text={venue} motion="blur" start={stagger * 4} stagger={stagger} style={{fontFamily: sans, fontWeight: 600, fontSize: fit(venue, 80, 1500, 0.55), lineHeight: 1.2}} /> : null}
      {city ? <KineticText text={city} motion="pop" start={stagger * 5} unitStyle={foil} style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 600, fontSize: 90, lineHeight: 1.2, marginTop: 10}} /> : null}
      {message && message.length <= 160 ? (
        <KineticText text={message} motion="rise" start={stagger * 6} stagger={2} style={{fontFamily: serif, fontStyle: 'italic', fontSize: message.length > 90 ? 50 : 58, lineHeight: 1.35, color: C.muted, marginTop: 70}} />
      ) : null}
    </AbsoluteFill>
  );
};

// ───────────────────────── brand ─────────────────────────

/** The logo has dark lettering, so it sits on ivory. */
const BrandFooter: React.FC = () => {
  const opacity = useEase(0, 0.8);
  return (
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 66, display: 'flex', justifyContent: 'center', opacity}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 16, padding: '10px 30px', borderRadius: 60, background: 'rgba(255,247,234,.94)', color: C.brown, fontFamily: sans, fontWeight: 600, fontSize: 34, boxShadow: '0 8px 30px rgba(0,0,0,.35)'}}>
        <Img src={staticFile('logo.png')} style={{width: 130, height: 'auto'}} />
        <span>InvitaVideos.com</span>
      </div>
    </div>
  );
};

const Outro: React.FC<{stagger: number}> = ({stagger}) => {
  const card = useEase(stagger, 0.9);
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', background: 'linear-gradient(145deg, #120D0B, #4A2E22 54%, #9A6544)', color: C.ivory, padding: 80}}>
      <Caption text="Create your moment" color={C.ivory} />
      <div style={{marginTop: 70, padding: '44px 60px', borderRadius: 48, background: C.ivory, opacity: card, transform: `scale(${0.85 + 0.15 * card})`, boxShadow: '0 0 90px rgba(255,214,137,.45)'}}>
        <Img src={staticFile('logo.png')} style={{width: 540, height: 'auto', display: 'block'}} />
      </div>
      <KineticText text="InvitaVideos.com" motion="rise" start={stagger * 2} style={{fontFamily: sans, fontWeight: 600, fontSize: 64, marginTop: 70}} />
      <KineticText text="Beautiful stories, made in minutes." motion="blur" start={stagger * 3} stagger={2} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 52, color: C.muted, marginTop: 26}} />
    </AbsoluteFill>
  );
};

// ───────────────────────── composition ─────────────────────────

export const GoldenHour: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const beat = useBeat(props.rhythm, 90);
  const stagger = staggerFor(beat, fps);
  const pulse = beat.pulse(frame, 0.3);
  const photos = (props.photos ?? []).filter(Boolean).slice(0, 3);
  const name = props.couple.partnerOne?.trim() || 'Your';
  const seconds = durationInFrames / fps;

  // [scene, share of the time before the outro].
  const short = seconds < 15;
  const plan: [React.FC<SceneProps>, number][] = short
    ? [[Hero, 2.3], [Moments, 2], [Invitation, 2.3], [Details, 3]]
    : [[Opening, 3], [Hero, 4.5], [Moments, 4.5], [Toast, 4.5], [Invitation, 4.5], [Details, 5.5]];
  const content = plan.reduce((sum, [, weight]) => sum + weight, 0);
  const outroFrames = Math.round(Math.min(3, seconds * 0.13) * fps);
  // Cuts land on the nearest beat. Bar lines are too far apart here: snapping to
  // them can halve a scene in a 10 second video.
  const onBeat = (target: number) => {
    const near = beat.beats.reduce((best, b) => (Math.abs(b - target) < Math.abs(best - target) ? b : best), Infinity);
    return Math.abs(near - target) <= beat.beat / 2 ? near : Math.round(target);
  };
  let share = 0;
  const cuts = [0, ...plan.map(([, weight]) => {
    share += weight;
    return onBeat(((durationInFrames - outroFrames) * share) / content);
  }), durationInFrames];
  const spans = cuts.slice(1).map((to, i) => ({from: cuts[i], duration: Math.max(1, to - cuts[i])}));
  const end = spans[spans.length - 1];
  // Short videos bring their lines in faster so each can still be read.
  const pace = short ? Math.max(3, Math.round(stagger * 0.55)) : stagger;

  return (
    <AbsoluteFill style={{background: C.black}}>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <FilmBackdrop pulse={pulse} />
      {plan.map(([Component], i) => (
        <Sequence key={i} from={spans[i].from} durationInFrames={spans[i].duration}>
          <Scene duration={spans[i].duration} enter={i % 2 ? 'zoom' : 'fade'}>
            <Component props={props} photos={photos} name={name} duration={spans[i].duration} stagger={pace} />
          </Scene>
        </Sequence>
      ))}
      {spans.slice(1).map((span) => <LightLeak key={span.from} at={span.from} color="#FFD49A" strength={0.34} />)}
      <Sequence from={end.from} durationInFrames={end.duration}>
        <Scene duration={end.duration} enter="fade" last><Outro stagger={Math.min(stagger, Math.round(end.duration / 8))} /></Scene>
      </Sequence>
      <Sequence from={spans[1].from} durationInFrames={Math.max(1, end.from - spans[1].from)}><BrandFooter /></Sequence>
    </AbsoluteFill>
  );
};
