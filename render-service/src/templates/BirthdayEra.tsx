// Birthday Era — a warm film-tone birthday reel for one to four photos.
//
// Name → photos → invitation → date, venue and message → branded outro. Scenes
// are weighted shares of the chosen length and cuts land on the beat, so the
// date and venue show in 10, 20 and 30 second videos alike.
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
const C = {ink: '#241A18', cream: '#FFF7EA', amber: '#F1B56B', rose: '#D98774', brown: '#6B4438', muted: 'rgba(255,247,234,.86)'};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
const shadow = '0 6px 30px rgba(0,0,0,.55)';
const CAPTIONS = ['Another year of smiles.', 'Another year of stories.', 'Another year of laughter.', 'Another year of you.'];

/** A font size that fits `text` across `width` px for faces averaging `em` per character. */
const fit = (text: string, max: number, width: number, em: number) => Math.round(Math.max(max * 0.45, Math.min(max, width / (Math.max(1, text.length) * em))));
const possessive = (name: string) => (/s$/i.test(name) ? `${name}’` : `${name}’s`);

const useEase = (at: number, seconds = 0.8) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return interpolate(frame - at, [0, fps * seconds], [0, 1], {...clamp, easing: easeOut});
};

/** Spaced capitals that draw together as they fade in. */
const Eyebrow: React.FC<{text: string; at?: number; color?: string; size?: number; style?: React.CSSProperties}> = ({text, at = 0, color = C.amber, size = 40, style}) => {
  const t = useEase(at, 1);
  return <div style={{fontFamily: sans, fontWeight: 600, fontSize: size, color, textTransform: 'uppercase', textAlign: 'center', letterSpacing: `${0.4 - 0.2 * t}em`, paddingLeft: '0.2em', opacity: t, ...style}}>{text}</div>;
};

const Rule: React.FC<{at: number; color?: string; width?: number; style?: React.CSSProperties}> = ({at, color = C.amber, width = 280, style}) => {
  const t = useEase(at, 1);
  return <div style={{height: 3, width: width * t, background: color, margin: '0 auto', ...style}} />;
};

// ───────────────────────── picture ─────────────────────────

const WarmBackground: React.FC<{pulse: number}> = ({pulse}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const drift = interpolate(frame, [0, durationInFrames], [0, 60], clamp);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: 'radial-gradient(circle at 50% 22%, #9C6249 0%, #4B302A 43%, #1E1515 100%)'}}>
      <AbsoluteFill style={{transform: `scale(1.15) translate(${drift}px, ${-drift}px)`, opacity: 0.85 + pulse * 0.15, background: 'radial-gradient(ellipse at 25% 18%, rgba(255,224,170,.42), transparent 22%), radial-gradient(ellipse at 85% 35%, rgba(244,166,121,.28), transparent 26%), radial-gradient(ellipse at 45% 85%, rgba(38,17,18,.64), transparent 55%)'}} />
      <Sparkles count={20} color="#FFDDAA" seed="era" pulse={pulse} />
    </AbsoluteFill>
  );
};

/** Warm-graded photo, framed toward faces, with a slow pull back. */
const Photo: React.FC<{src: string; duration: number; reverse?: boolean}> = ({src, duration, reverse}) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, Math.max(1, duration)], reverse ? [1.02, 1.12] : [1.12, 1.02], clamp);
  return <Img src={src} pauseWhenLoading style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 28%', transform: `scale(${scale})`, filter: 'sepia(.14) saturate(.92) brightness(.94)'}} />;
};

const PhotoCard: React.FC<{src: string; duration: number; index: number; caption: string; title?: string; stagger: number}> = ({src, duration, index, caption, title, stagger}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 18, stiffness: 90}});
  const side = index % 2 ? 1 : -1;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', inset: 45, overflow: 'hidden', borderRadius: 40, border: '2px solid rgba(255,247,234,.55)', boxShadow: '0 28px 80px rgba(0,0,0,.4)',
        transform: `translateX(${(1 - enter) * 1100 * side}px) rotate(${(1 - enter) * 5 * side}deg)`}}>
        <Photo src={src} duration={duration} reverse={index % 2 === 1} />
        <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(17,10,10,0) 48%, rgba(17,10,10,.88) 90%)'}} />
      </div>
      <div style={{position: 'absolute', left: 90, right: 90, bottom: 215, textAlign: 'center', color: C.cream, textShadow: shadow}}>
        {title ? <KineticText text={title} motion="letters" start={Math.round(stagger / 2)} stagger={2} style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 600, fontSize: fit(title, 150, 880, 0.45), color: C.amber, lineHeight: 1.1, whiteSpace: 'nowrap'}} /> : null}
        <KineticText text={caption} motion="rise" start={stagger} stagger={Math.ceil(stagger / 2)} style={{fontFamily: serif, fontWeight: 500, fontSize: title ? 72 : 92, lineHeight: 1.15, textWrap: 'balance'}} />
      </div>
    </AbsoluteFill>
  );
};

/** Two tilted prints, used when there are four photos. */
const Montage: React.FC<{photos: string[]; duration: number; stagger: number}> = ({photos, duration, stagger}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill>
      <Eyebrow text="The moments that matter" size={38} style={{position: 'absolute', left: 0, right: 0, top: 130}} />
      {photos.map((src, i) => {
        const s = spring({frame: frame - i * stagger, fps, config: {damping: 16, stiffness: 80}});
        return (
          <div key={src + i} style={{position: 'absolute', left: i ? 350 : 70, top: i ? 700 : 240, width: 660, height: 800, padding: 16, borderRadius: 30, background: C.cream, boxShadow: '0 30px 70px rgba(0,0,0,.45)',
            opacity: Math.min(1, s * 2), transform: `translateX(${(1 - s) * (i ? 800 : -800)}px) rotate(${i ? 4 : -4}deg)`}}>
            <div style={{width: '100%', height: '100%', overflow: 'hidden', borderRadius: 18}}><Photo src={src} duration={duration} reverse={i === 1} /></div>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: 90, right: 90, bottom: 195}}>
        <KineticText text="And a thousand more memories to make." motion="rise" start={stagger * 2} stagger={Math.ceil(stagger / 2)} style={{fontFamily: serif, fontSize: 80, lineHeight: 1.15, textAlign: 'center', color: C.cream, textShadow: shadow, textWrap: 'balance'}} />
      </div>
    </AbsoluteFill>
  );
};

/** Holds a card under the next one, optionally fading it away from frame `from`. */
const Leaving: React.FC<{from: number; over: number; fade: boolean; children: React.ReactNode}> = ({from, over, fade, children}) => {
  const frame = useCurrentFrame();
  const opacity = fade ? interpolate(frame, [from, from + over], [1, 0], clamp) : 1;
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

/** One full card per photo; four photos end on a two-up montage. */
const Photos: React.FC<{photos: string[]; duration: number; beats: number[]; stagger: number; title?: string}> = ({photos, duration, beats, stagger, title}) => {
  const {fps} = useVideoConfig();
  const parts: {photos: string[]; weight: number}[] = photos.length === 4
    ? [{photos: [photos[0]], weight: 1}, {photos: [photos[1]], weight: 1}, {photos: photos.slice(2), weight: 1.5}]
    : photos.map((src) => ({photos: [src], weight: 1}));
  const total = parts.reduce((sum, part) => sum + part.weight, 0);
  let share = 0;
  const cuts = [0, ...parts.map((part, i) => {
    share += part.weight;
    const target = (duration * share) / total;
    if (i === parts.length - 1) return duration;
    const near = beats.find((b) => Math.abs(b - target) < fps * 0.3);
    return Math.round(near ?? target);
  })];
  return (
    <AbsoluteFill>
      {parts.map((part, i) => {
        const length = Math.max(1, cuts[i + 1] - cuts[i]);
        const pace = Math.min(stagger, Math.max(2, Math.round(length / 12)));
        // Stay on screen while the next card slides in, so the cut is never blank.
        const overlap = i < parts.length - 1 ? Math.round(fps * 0.6) : 0;
        const montageNext = parts[i + 1]?.photos.length > 1;
        return (
          <Sequence key={i} from={cuts[i]} durationInFrames={length + overlap}>
            <Leaving from={length} over={Math.max(1, overlap)} fade={montageNext}>
              {part.photos.length > 1
                ? <Montage photos={part.photos} duration={length} stagger={pace} />
                : <PhotoCard src={part.photos[0]} duration={length} index={i} caption={CAPTIONS[i]} title={i === 0 ? title : undefined} stagger={pace} />}
            </Leaving>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

// ───────────────────────── text scenes ─────────────────────────

const Intro: React.FC<{name: string; stagger: number}> = ({name, stagger}) => {
  const title = possessive(name);
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', color: C.cream, padding: '0 80px'}}>
      <Eyebrow text="A birthday story" />
      <KineticText text={title} motion="letters" start={stagger} stagger={2} style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 600, fontSize: fit(title, 250, 900, 0.45), color: C.amber, lineHeight: 1.15, marginTop: 30, whiteSpace: 'nowrap'}} />
      <KineticText text="birthday era" motion="pop" start={stagger * 2} stagger={stagger} style={{fontFamily: serif, fontSize: 156, lineHeight: 1.05}} />
      <Rule at={stagger * 3} style={{marginTop: 54}} />
      <KineticText text="Another trip around the sun" motion="blur" start={stagger * 3} stagger={2} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 68, lineHeight: 1.2, color: C.muted, marginTop: 50, textWrap: 'balance'}} />
    </AbsoluteFill>
  );
};

const Invitation: React.FC<{name: string; stagger: number}> = ({name, stagger}) => (
  <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', color: C.cream, padding: '0 80px'}}>
    <Eyebrow text="So let’s celebrate" size={46} />
    <KineticText text={name} motion="letters" start={stagger} stagger={2} style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 600, fontSize: fit(name, 290, 900, 0.45), lineHeight: 1.15, marginTop: 40, whiteSpace: 'nowrap', textShadow: shadow}} />
    <Rule at={stagger * 3} style={{margin: '40px auto'}} />
    <KineticText text="A day made for joy, laughter and love" motion="rise" start={stagger * 3} stagger={2} style={{fontFamily: serif, fontSize: 70, lineHeight: 1.25, color: C.muted, textWrap: 'balance'}} />
  </AbsoluteFill>
);

const DetailsCard: React.FC<{props: WeddingProps; stagger: number}> = ({props, stagger}) => {
  const card = useEase(0, 0.9);
  const date = props.eventDate || 'Your special day';
  const [, weekday, day] = /^(\w+day),\s*(.+)$/i.exec(date) ?? [null, '', date];
  const venue = props.venue.name?.trim();
  const city = props.venue.city?.trim();
  const message = props.message?.trim() ?? '';
  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: '0 80px 90px'}}>
      <div style={{padding: '100px 60px', textAlign: 'center', borderRadius: 44, background: 'rgba(255,247,234,.96)', color: C.ink, boxShadow: '0 30px 90px rgba(0,0,0,.35)', border: `3px solid ${C.amber}`,
        opacity: card, transform: `translateY(${(1 - card) * 160}px)`}}>
        <Eyebrow text="Save the date" color={C.brown} />
        {weekday ? <KineticText text={weekday} motion="blur" start={stagger} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 76, lineHeight: 1.1, marginTop: 34}} /> : null}
        <KineticText text={day} motion="rise" start={stagger} stagger={stagger} style={{fontFamily: serif, fontWeight: 700, fontSize: fit(day, 124, 780, 0.45), lineHeight: 1.15, marginTop: weekday ? 6 : 34}} />
        <Rule at={stagger * 2} color={C.rose} width={420} style={{margin: '50px auto'}} />
        {venue ? <KineticText text={venue} motion="rise" start={stagger * 3} stagger={2} style={{fontFamily: sans, fontWeight: 600, fontSize: fit(venue, 72, 1400, 0.55), lineHeight: 1.2, textWrap: 'balance'}} /> : null}
        {city ? <KineticText text={city} motion="rise" start={stagger * 4} stagger={2} style={{fontFamily: sans, fontSize: 56, color: C.brown, marginTop: 14}} /> : null}
        {!venue && !city ? <div style={{fontFamily: sans, fontSize: 56, color: C.brown}}>With the people we love</div> : null}
        {message && message.length <= 160 ? (
          <KineticText text={message} motion="blur" start={stagger * 5} stagger={1} style={{fontFamily: serif, fontStyle: 'italic', fontSize: message.length > 90 ? 48 : 56, lineHeight: 1.35, color: C.brown, marginTop: 56, textWrap: 'balance'}} />
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

const SignOff: React.FC<{stagger: number}> = ({stagger}) => (
  <AbsoluteFill style={{justifyContent: 'center', textAlign: 'center', color: C.cream, padding: '0 80px'}}>
    <KineticText text="Come for the celebration." motion="rise" stagger={stagger} style={{fontFamily: serif, fontSize: 112, lineHeight: 1.15, textWrap: 'balance'}} />
    <KineticText text="Leave with memories." motion="rise" start={stagger * 4} stagger={stagger} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 112, lineHeight: 1.15, color: C.amber, marginTop: 44, textWrap: 'balance'}} />
  </AbsoluteFill>
);

// ───────────────────────── brand ─────────────────────────

/** The logo has dark lettering, so it sits on cream. */
const BrandFooter: React.FC = () => {
  const opacity = useEase(0, 0.8);
  return (
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 72, display: 'flex', justifyContent: 'center', opacity}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 16, padding: '10px 30px', borderRadius: 60, background: 'rgba(255,247,234,.94)', color: C.ink, fontFamily: sans, fontWeight: 600, fontSize: 34, boxShadow: '0 8px 30px rgba(0,0,0,.35)'}}>
        <Img src={staticFile('logo.png')} style={{width: 130, height: 'auto'}} />
        <span>InvitaVideos.com</span>
      </div>
    </div>
  );
};

const Outro: React.FC<{name: string; stagger: number}> = ({name, stagger}) => {
  const card = useEase(stagger, 0.9);
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', textAlign: 'center', background: 'linear-gradient(145deg, #28191A, #6A4138 55%, #B87962)', color: C.cream, padding: 80}}>
      <Eyebrow text="Love this reel?" color={C.cream} />
      <KineticText text="Create yours in minutes" motion="rise" start={stagger} stagger={2} style={{fontFamily: serif, fontSize: 88, lineHeight: 1.15, marginTop: 30, textWrap: 'balance'}} />
      <div style={{marginTop: 70, padding: '44px 60px', borderRadius: 48, background: C.cream, opacity: card, transform: `scale(${0.85 + 0.15 * card})`, boxShadow: '0 0 90px rgba(255,221,173,.4)'}}>
        <Img src={staticFile('logo.png')} style={{width: 540, height: 'auto', display: 'block'}} />
      </div>
      <div style={{fontFamily: sans, fontWeight: 600, fontSize: 64, marginTop: 64}}>InvitaVideos.com</div>
      <div style={{fontFamily: sans, fontSize: 36, letterSpacing: 4, marginTop: 22, color: C.muted}}>Create · Personalize · Share</div>
      <div style={{position: 'absolute', bottom: 100, fontFamily: serif, fontStyle: 'italic', fontSize: 56}}>{possessive(name)} birthday</div>
    </AbsoluteFill>
  );
};

// ───────────────────────── composition ─────────────────────────

export const BirthdayEra: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const beat = useBeat(props.rhythm, 96);
  const seconds = durationInFrames / fps;
  const short = seconds < 15;
  // Short videos bring their lines in faster so each can still be read.
  const stagger = short ? Math.max(3, Math.round(staggerFor(beat, fps) * 0.55)) : staggerFor(beat, fps);
  const pulse = beat.pulse(frame, 0.3);
  const photos = (props.photos ?? []).filter(Boolean).slice(0, 4);
  const name = props.couple.partnerOne?.trim() || 'Your';

  type Part = 'intro' | 'photos' | 'invitation' | 'details' | 'signoff';
  // [scene, share of the time before the outro]. Short videos drop the intro
  // (the name sits on the first photo instead); long ones add the sign-off.
  const all: [Part, number][] = [
    ['intro', short ? 0 : 3.2],
    ['photos', photos.length ? (short ? 2.6 : 2.4 + 2.1 * photos.length) : 0],
    ['invitation', short ? 1.9 : 3.4],
    ['details', short ? 3.2 : 5.5],
    ['signoff', seconds >= 25 ? 3 : 0],
  ];
  const plan = all.filter(([, weight]) => weight > 0);
  const content = plan.reduce((sum, [, weight]) => sum + weight, 0);
  const outroFrames = Math.round(Math.min(3, seconds * 0.13) * fps);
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

  const scene = (part: Part, span: {from: number; duration: number}) => {
    if (part === 'intro') return <Intro name={name} stagger={stagger} />;
    if (part === 'invitation') return <Invitation name={name} stagger={stagger} />;
    if (part === 'details') return <DetailsCard props={props} stagger={stagger} />;
    if (part === 'signoff') return <SignOff stagger={stagger} />;
    const local = beat.beats.map((b) => b - span.from).filter((b) => b > 0 && b < span.duration);
    return <Photos photos={photos} duration={span.duration} beats={local} stagger={stagger} title={short ? `${possessive(name)} era` : undefined} />;
  };

  return (
    <AbsoluteFill style={{background: C.ink, fontFamily: sans}}>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <WarmBackground pulse={pulse} />
      {plan.map(([part], i) => (
        <Sequence key={part} from={spans[i].from} durationInFrames={spans[i].duration}>
          <Scene duration={spans[i].duration} enter={part === 'photos' ? 'fade' : 'zoom'}>{scene(part, spans[i])}</Scene>
        </Sequence>
      ))}
      {spans.slice(1).map((span) => <LightLeak key={span.from} at={span.from} color="#FFCF9A" strength={0.32} />)}
      <Sequence from={end.from} durationInFrames={end.duration}>
        <Scene duration={end.duration} enter="fade" last><Outro name={name} stagger={Math.min(stagger, Math.round(end.duration / 8))} /></Scene>
      </Sequence>
      <Sequence from={spans[0].duration} durationInFrames={Math.max(1, end.from - spans[0].duration)}><BrandFooter /></Sequence>
    </AbsoluteFill>
  );
};
