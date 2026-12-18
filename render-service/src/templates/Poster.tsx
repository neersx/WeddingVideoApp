// Poster ("Now Showing"): the wedding as a film. A one-sheet with the couple's
// photo, names as the title and a billing block; starring cards and stills cut on
// the beat; the message as a title card; events as tickets; and a red curtain that
// closes on the date. It places the couple's photos itself, so Root.tsx does not
// wrap it in WeddingPhotoSequence.
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {loadFont as loadInstrument} from '@remotion/google-fonts/InstrumentSerif';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadSixCaps} from '@remotion/google-fonts/SixCaps';
import {KenBurns, KineticText, musicVolume, photoSlots, Scene} from './motion/kit';
import {useBeat} from './motion/rhythm';
import {namedPhotoSlides, ScheduleItem, WeddingProps} from './types';

const {fontFamily: serif} = loadInstrument('normal', {weights: ['400'], subsets: ['latin', 'latin-ext']});
loadInstrument('italic', {weights: ['400'], subsets: ['latin', 'latin-ext']});
const {fontFamily: inter} = loadInter('normal', {weights: ['600', '700'], subsets: ['latin', 'latin-ext']});
const {fontFamily: sixCaps} = loadSixCaps('normal', {weights: ['400'], subsets: ['latin', 'latin-ext']});

const C = {night: '#15130F', ivory: '#F6EBD8', credits: '#D9CDB8', crimson: '#B3202A', coral: '#FF6B5E', brown: '#5D5243'};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
const balance = {textWrap: 'balance'} as React.CSSProperties;

// Rough width of a line of Instrument Serif, in em.
const emWidth = (text: string) =>
  Array.from(text).reduce((sum, ch) => sum + (/[mwMW@]/.test(ch) ? 0.74 : /[A-Z&]/.test(ch) ? 0.58 : /[ijltfr.,:' ]/.test(ch) ? 0.28 : 0.45), 0);
const fit = (text: string, width: number, max: number, min: number) =>
  Math.round(Math.max(min, Math.min(max, width / Math.max(0.5, emWidth(text)))));

const FadeUp: React.FC<{delay?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({delay = 0, children, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = interpolate(frame - delay * fps, [0, fps * 0.6], [0, 1], {...clamp, easing: easeOut});
  return <div style={{opacity: t, transform: `translateY(${(1 - t) * 30}px)`, ...style}}>{children}</div>;
};

// ───────────────────────── details ─────────────────────────

// "Saturday, June 12, 2027" or "June 12, 2027" -> weekday, date lines and year.
const readDate = (eventDate: string) => {
  let rest = (eventDate ?? '').trim();
  let weekday = '';
  const named = rest.match(/^((?:mon|tues|wednes|thurs|fri|satur|sun)day),?\s+(.+)$/i);
  if (named) [, weekday, rest] = named;
  const dated = rest.match(/^(.*?),?\s+(\d{4})$/);
  const main = dated ? dated[1] : rest;
  const year = dated ? dated[2] : '';
  if (!weekday && year) {
    const parsed = new Date(`${main} ${year} 12:00`);
    if (!Number.isNaN(parsed.getTime())) weekday = parsed.toLocaleDateString('en-US', {weekday: 'long'});
  }
  const words = main.split(/\s+/).filter(Boolean);
  return {weekday, main, year, lines: words.length === 2 ? words : main ? [main] : []};
};

// "Sat, Jun 12 · 4:30 PM" -> clock "4:30", half "PM", day "Sat, Jun 12".
const readTime = (time: string) => {
  const text = (time ?? '').trim();
  const match = text.match(/(\d{1,2}(?:[:.]\d{2})?)\s*([ap])\.?m\.?/i) ?? text.match(/(\d{1,2}:\d{2})()/);
  if (!match) return {clock: '', half: '', day: text};
  const day = text.replace(match[0], '').replace(/^[\s·,–-]+|[\s·,–-]+$/g, '');
  return {clock: match[1], half: match[2] ? `${match[2].toUpperCase()}M` : '', day};
};

// ───────────────────────── photos ─────────────────────────

// Width / height of a photo; the frame waits until it is known.
const useAspect = (src: string) => {
  const [aspect, setAspect] = useState<number | null>(null);
  const [handle] = useState(() => delayRender(`Measuring ${src.slice(0, 80)}`));
  useEffect(() => {
    const image = new Image();
    const done = (value: number) => {
      setAspect(value);
      continueRender(handle);
    };
    image.onload = () => done(image.naturalWidth / Math.max(1, image.naturalHeight));
    image.onerror = () => done(0.66);
    image.src = src;
  }, [src, handle]);
  return aspect;
};

// Fills the frame with a tall photo. A wide one would lose a person at the edges, so
// it keeps most of its width in the upper part of the frame, over a blurred copy.
const FilmPhoto: React.FC<{src: string; duration: number; height?: number}> = ({src, duration, height = 1920}) => {
  const aspect = useAspect(src);
  if (aspect === null) return null;
  const wide = height > 1200 && aspect > 1.05;
  if (!wide) {
    // Half-height cards crop a portrait hard: keep the top, where the face is.
    const style = height < 1200 ? {objectPosition: '50% 8%', transformOrigin: '50% 15%'} : undefined;
    return <AbsoluteFill style={{overflow: 'hidden'}}><KenBurns src={src} duration={duration} seed={src} style={style} /></AbsoluteFill>;
  }
  const box = Math.min(1180, Math.max(700, 1200 / aspect));
  const fade = 'linear-gradient(180deg, transparent, #000 4%, #000 82%, transparent)';
  return (
    <AbsoluteFill style={{overflow: 'hidden', backgroundColor: C.night}}>
      <Img src={src} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(36px) brightness(0.55)', transform: 'scale(1.12)'}} />
      <div style={{position: 'absolute', top: 170, left: 0, right: 0, height: box, overflow: 'hidden', WebkitMaskImage: fade, maskImage: fade}}>
        <KenBurns src={src} duration={duration} seed={src} style={{transformOrigin: '50% 10%'}} />
      </div>
    </AbsoluteFill>
  );
};

const Shade: React.FC<{stops: string}> = ({stops}) => <AbsoluteFill style={{background: `linear-gradient(180deg, ${stops})`}} />;

// ───────────────────────── template ─────────────────────────

type Shot = {kind: 'pair'; bride: string; groom: string} | {kind: 'star'; src: string; name: string} | {kind: 'still'; src: string};

export const Poster: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const beat = useBeat(props.rhythm, 96);
  const {partnerOne, partnerTwo} = props.couple;
  const names = [partnerOne, partnerTwo].map((name) => (name ?? '').trim()).filter(Boolean);

  const photos = Array.from(new Set((props.photos ?? []).filter(Boolean)));
  const portraits = namedPhotoSlides(props).filter((photo) => photos.includes(photo.src));
  const bride = portraits.find((photo) => photo.bride);
  const groom = portraits.find((photo) => !photo.bride);
  const tagged = new Set(portraits.map((photo) => photo.src));
  const cover = photos.find((src) => !tagged.has(src)) ?? photos[0];
  const starring = [bride, groom].filter((photo) => photo && photo.src !== cover);
  const stills = photos.filter((src) => src !== cover && !starring.some((photo) => photo?.src === src));
  const shots: Shot[] = [
    ...(starring.length === 2
      ? [{kind: 'pair' as const, bride: bride!.src, groom: groom!.src}]
      : starring.map((photo) => ({kind: 'star' as const, src: photo!.src, name: photo!.name}))),
    ...stills.map((src) => ({kind: 'still' as const, src})),
  ];

  const schedule = (props.schedule ?? []).filter((item) => item?.name?.trim()).slice(0, 6);
  const message = props.message?.trim() ?? '';
  const card = message.length > 60; // a longer message gets its own title card

  // DreamWedds videos end on a closing card over this template (Watermark.tsx): keep clear of it.
  const outro = props.closingBrand === 'dreamwedds' ? Math.min(fps * 2.5, durationInFrames * 0.12) : 0;
  const weights = [22, shots.length ? 12 + 6 * Math.min(4, shots.length) : 0, card ? 15 : 0, schedule.length ? 16 + schedule.length * 2 : 0, 27];
  const total = weights.reduce((a, b) => a + b, 0);
  const used = weights.filter(Boolean);
  const laidOut = beat.scenes(outro ? [...used, (total * outro) / (durationInFrames - outro)] : used);
  let next = 0;
  const [open, reel, title, times, end] = weights.map((weight) => (weight ? laidOut[next++] : null));

  return (
    <AbsoluteFill style={{backgroundColor: C.night, fontFamily: inter, color: C.ivory}}>
      {props.musicUrl ? (
        <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} />
      ) : null}
      <Sequence durationInFrames={open!.duration}>
        <Scene duration={open!.duration}>
          <OneSheet names={names} cover={cover} eventDate={props.eventDate} venue={props.venue} duration={open!.duration} />
        </Scene>
      </Sequence>
      {reel ? (
        <Sequence from={reel.from} durationInFrames={reel.duration}>
          <Reel shots={shots} names={[partnerOne, partnerTwo]} duration={reel.duration} beats={beat.beats.map((b) => b - reel.from)} />
        </Sequence>
      ) : null}
      {title ? (
        <Sequence from={title.from} durationInFrames={title.duration}>
          <Scene duration={title.duration}><TitleCard message={message} /></Scene>
        </Sequence>
      ) : null}
      {times ? (
        <Sequence from={times.from} durationInFrames={times.duration}>
          <Scene duration={times.duration}><Showtimes schedule={schedule} eventDate={props.eventDate} venue={props.venue} /></Scene>
        </Sequence>
      ) : null}
      <Sequence from={end!.from} durationInFrames={durationInFrames - end!.from}>
        <Finale names={names} cover={cover} eventDate={props.eventDate} venue={props.venue} message={card ? '' : message} schedule={schedule}
          duration={durationInFrames - end!.from} />
      </Sequence>
    </AbsoluteFill>
  );
};

// ───────────────────────── 1. the one-sheet ─────────────────────────

const Credit: React.FC<{children: React.ReactNode}> = ({children}) => (
  <span style={{fontSize: '0.62em', verticalAlign: '0.3em', margin: '0 0.22em 0 0.3em'}}>{children}</span>
);

const OneSheet: React.FC<{names: string[]; cover?: string; eventDate: string; venue: WeddingProps['venue']; duration: number}> = ({names, cover, eventDate, venue, duration}) => {
  const {fps} = useVideoConfig();
  const lines = names.map((name, i) => (i ? `& ${name}` : name));
  const size = Math.min(...lines.map((line) => fit(line, 960, 276, 48)), 276);
  const place = [venue?.name?.trim(), venue?.city?.trim()];
  const creditLines = [`THE FAMILIES OF ${names.join(' & ')} PRESENT A WEDDING`, `ON LOCATION AT ${place.filter(Boolean).join(' IN ')}`];
  // Shrinks for long names and venues, then wraps rather than running off the edge.
  const creditSize = Math.round(Math.max(54, 75 * (54 / Math.max(54, ...creditLines.map((line) => line.length)))));
  return (
    <AbsoluteFill>
      {cover ? <FilmPhoto src={cover} duration={duration} /> : <AbsoluteFill style={{background: `radial-gradient(ellipse 75% 45% at 50% 32%, ${C.crimson}, ${C.night})`}} />}
      <Shade stops="rgba(15,14,10,.6), transparent 20%, transparent 40%, rgba(15,14,10,.8) 66%, #12110D 86%" />
      <FadeUp delay={0.2} style={{position: 'absolute', top: 92, left: 60, right: 60, textAlign: 'center', fontFamily: serif, fontStyle: 'italic', fontSize: 62, textShadow: '0 2px 16px rgba(0,0,0,.6)'}}>
        Two families, one love story
      </FadeUp>
      <div style={{position: 'absolute', left: 40, right: 40, bottom: 84, textAlign: 'center'}}>
        {lines.map((line, i) => (
          <KineticText key={i} text={line} motion="blur" start={Math.round(fps * (0.35 + i * 0.25))}
            style={{fontFamily: serif, fontSize: size, lineHeight: 0.86, letterSpacing: '-0.03em', whiteSpace: 'nowrap'}} />
        ))}
        <FadeUp delay={0.9} style={{marginTop: 58, fontFamily: sixCaps, fontSize: creditSize, lineHeight: 1.18, letterSpacing: '0.07em', color: C.credits, textTransform: 'uppercase', ...balance}}>
          <div><Credit>The families of</Credit>{names.join(' & ')}<Credit>present</Credit>a wedding</div>
          {place.some(Boolean) ? (
            <div><Credit>On location {place[0] ? 'at' : 'in'}</Credit>{place[0] || place[1]}{place[0] && place[1] ? <><Credit>in</Credit>{place[1]}</> : null}</div>
          ) : null}
        </FadeUp>
        {eventDate?.trim() ? (
          <FadeUp delay={1.1} style={{marginTop: 34, fontSize: 42, fontWeight: 700, letterSpacing: '0.12em', color: C.coral, textTransform: 'uppercase'}}>{eventDate}</FadeUp>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── 2. starring cards and stills ─────────────────────────

const TRAILER = ['A love story', 'Two families', 'One big day', 'Happily ever after', 'Coming soon'];

const StarName: React.FC<{lead: string; name: string}> = ({lead, name}) => (
  <div style={{position: 'absolute', left: 66, right: 60, bottom: 46, fontFamily: serif}}>
    <FadeUp style={{fontStyle: 'italic', fontSize: 58}}>{lead}</FadeUp>
    <KineticText text={name} motion="rise" start={3} style={{fontSize: fit(name, 940, 240, 90), lineHeight: 1, letterSpacing: '-0.03em', whiteSpace: 'nowrap'}} />
  </div>
);

const Reel: React.FC<{shots: Shot[]; names: string[]; duration: number; beats: number[]}> = ({shots, names, duration, beats}) => {
  const {fps} = useVideoConfig();
  // Every shot gets a slot, however short the video: photoSlots drops what doesn't fit minFrames.
  const slots = photoSlots(shots.map((_, i) => String(i)), duration, beats, Math.min(fps, Math.floor(duration / shots.length)));
  const stillsBefore = (index: number) => shots.slice(0, index).filter((shot) => shot.kind === 'still').length;
  return (
    <>
      {slots.map((slot, i) => {
        const shot = shots[i];
        return (
          <Sequence key={i} from={slot.from} durationInFrames={slot.duration}>
            {shot.kind === 'pair' ? (
              <AbsoluteFill style={{backgroundColor: C.night}}>
                {[shot.bride, shot.groom].map((src, half) => (
                  <Sequence key={half} from={half ? Math.round(slot.duration * 0.18) : 0} layout="none">
                    <div style={{position: 'absolute', top: half ? 966 : 0, left: 0, width: 1080, height: 954, overflow: 'hidden'}}>
                      <FilmPhoto src={src} duration={slot.duration} height={954} />
                      <Shade stops="transparent 45%, rgba(15,12,8,.85)" />
                      <StarName lead={half ? 'and' : 'Starring'} name={names[half]} />
                    </div>
                  </Sequence>
                ))}
              </AbsoluteFill>
            ) : (
              <AbsoluteFill>
                <FilmPhoto src={shot.src} duration={slot.duration} />
                <Shade stops="transparent 58%, rgba(15,12,8,.88) 92%" />
                <AbsoluteFill style={{top: -90}}>
                  {shot.kind === 'star' ? <StarName lead="Starring" name={shot.name} /> : (
                    <KineticText text={TRAILER[stillsBefore(i) % TRAILER.length]} motion="blur" stagger={2}
                      style={{position: 'absolute', left: 60, right: 60, bottom: 60, textAlign: 'center', fontFamily: serif, fontStyle: 'italic', fontSize: 150, lineHeight: 1, letterSpacing: '-0.02em'}} />
                  )}
                </AbsoluteFill>
              </AbsoluteFill>
            )}
          </Sequence>
        );
      })}
    </>
  );
};

// ───────────────────────── 3. the message ─────────────────────────

const TitleCard: React.FC<{message: string}> = ({message}) => (
  <AbsoluteFill style={{background: `radial-gradient(ellipse 80% 55% at 50% 50%, #2B251C, ${C.night})`}}>
    <div style={{position: 'absolute', inset: 64, border: `3px solid ${C.credits}`, opacity: 0.55}} />
    <div style={{position: 'absolute', inset: 80, border: `1px solid ${C.credits}`, opacity: 0.55}} />
    <AbsoluteFill style={{padding: 140, justifyContent: 'center', textAlign: 'center'}}>
      <KineticText text={message} motion="rise" stagger={1} start={4}
        style={{fontFamily: serif, fontStyle: 'italic', fontSize: message.length <= 110 ? 98 : message.length <= 180 ? 80 : message.length <= 300 ? 64 : 50, lineHeight: 1.2, overflowWrap: 'anywhere', ...balance}} />
    </AbsoluteFill>
  </AbsoluteFill>
);

// ───────────────────────── 4. showtimes ─────────────────────────

const Ticket: React.FC<{item: ScheduleItem; index: number; height: number}> = ({item, index, height}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - fps * (0.25 + index * 0.13), fps, config: {damping: 15, stiffness: 130}});
  const {clock, half, day} = readTime(item.time);
  // The day sits under the time on the stub; without a time it joins the venue.
  const detail = [clock ? '' : day, item.venue?.trim()].filter(Boolean).join(', ');
  const nameWidth = clock ? 530 : 800;
  const notch = {position: 'absolute', top: '50%', width: 66, height: 66, marginTop: -33, borderRadius: '50%', backgroundColor: C.crimson} as const;
  return (
    <div style={{position: 'relative', width: 924, height, display: 'flex', backgroundColor: C.ivory, color: C.night, opacity: Math.min(1, p * 2),
      transform: `translateY(${(1 - p) * 220}px) rotate(${(1 - p) * (index % 2 ? 5 : -5)}deg)`}}>
      <div style={{...notch, left: -33}} />
      <div style={{...notch, right: -33}} />
      <div style={{flex: 1, minWidth: 0, padding: '0 20px 0 78px', display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
        <div style={{fontFamily: serif, fontSize: fit(item.name, nameWidth, height > 280 ? 120 : 94, 38), lineHeight: 1.08, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{item.name}</div>
        {detail ? <div style={{fontSize: 38, fontWeight: 600, color: C.brown, marginTop: height > 280 ? 14 : 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{detail}</div> : null}
      </div>
      {clock ? (
        <div style={{width: 312, margin: '34px 0', paddingRight: 34, borderLeft: '5px dashed rgba(21,19,15,.35)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{fontFamily: serif, fontSize: height > 280 ? 124 : 100, lineHeight: 0.95, color: C.crimson, letterSpacing: '-0.02em', whiteSpace: 'nowrap'}}>
            {clock}{day && half ? <span style={{fontFamily: inter, fontSize: 30, fontWeight: 700, letterSpacing: 0, marginLeft: 10}}>{half}</span> : null}
          </div>
          {day || half ? <div style={{fontSize: day ? 34 : 36, fontWeight: 700, letterSpacing: day ? 0 : '0.08em', marginTop: 6, whiteSpace: 'nowrap'}}>{day || half}</div> : null}
        </div>
      ) : null}
    </div>
  );
};

const Showtimes: React.FC<{schedule: ScheduleItem[]; eventDate: string; venue: WeddingProps['venue']}> = ({schedule, eventDate, venue}) => {
  const {weekday, main} = readDate(eventDate);
  const ownDays = schedule.some((item) => readTime(item.time).day);
  const date = ownDays ? '' : [weekday, main].filter(Boolean).join(', ');
  const place = [venue?.name?.trim(), venue?.city?.trim()].filter(Boolean).join(', ');
  const height = schedule.length <= 3 ? 340 : schedule.length === 4 ? 290 : schedule.length === 5 ? 232 : 196;
  return (
    <AbsoluteFill style={{backgroundColor: C.crimson, alignItems: 'center', justifyContent: 'center', gap: schedule.length <= 4 ? 46 : 30}}>
      <div style={{textAlign: 'center', marginBottom: 16}}>
        <KineticText text={schedule.length > 1 ? 'Showtimes' : 'Showtime'} motion="rise" style={{fontFamily: serif, fontSize: 216, lineHeight: 1, letterSpacing: '-0.03em'}} />
        {date ? <FadeUp delay={0.15} style={{fontSize: 45, fontWeight: 600, marginTop: 20}}>{date}</FadeUp> : null}
      </div>
      {schedule.map((item, i) => <Ticket key={i} item={item} index={i} height={height} />)}
      {place ? (
        <FadeUp delay={0.7} style={{fontFamily: serif, fontStyle: 'italic', fontSize: fit(place, 940, 58, 38), marginTop: 12, textAlign: 'center', maxWidth: 960, ...balance}}>{place}</FadeUp>
      ) : null}
    </AbsoluteFill>
  );
};

// ───────────────────────── 5. the curtain and the date ─────────────────────────

const FOLDS = 'repeating-linear-gradient(90deg, #6D0D16 0, #A51C27 40px, #C22C35 60px, #96161F 90px, #5D0A12 120px)';

const Finale: React.FC<{
  names: string[]; cover?: string; eventDate: string; venue: WeddingProps['venue']; message: string; schedule: ScheduleItem[]; duration: number;
}> = ({names, cover, eventDate, venue, message, schedule, duration}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const close = interpolate(frame, [0, fps * 0.9], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const light = interpolate(frame, [fps * 0.7, fps * 1.3], [0, 1], clamp);
  const fade = interpolate(frame, [duration - fps * 0.5, duration], [1, 0], clamp);
  const {weekday, lines, year} = readDate(eventDate);
  // Celebrations that run over several days aren't "one day only".
  const severalDays = schedule.some((item) => readTime(item.time).day);
  const lead = !lines.length ? 'Coming soon' : severalDays ? 'Save the date' : weekday ? `One ${weekday} only` : 'One day only';
  const venueName = venue?.name?.trim() ?? '';
  const start = 0.75;
  return (
    <AbsoluteFill style={{opacity: fade}}>
      {cover && close < 1 ? <><FilmPhoto src={cover} duration={duration} /><AbsoluteFill style={{backgroundColor: `rgba(15,12,8,${0.15 + close * 0.5})`}} /></> : null}
      {(['left', 'right'] as const).map((side) => (
        <div key={side} style={{position: 'absolute', top: 0, bottom: 0, [side]: 0, width: 541, background: FOLDS,
          transformOrigin: `${side} center`, transform: `scaleX(${close})`}} />
      ))}
      <AbsoluteFill style={{opacity: light, background: 'radial-gradient(ellipse 85% 55% at 50% 40%, rgba(255,170,120,.26), transparent 70%), linear-gradient(180deg, rgba(20,0,0,.6), transparent 26%, transparent 64%, rgba(20,0,0,.72))'}} />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '90px 70px 270px', textShadow: '0 6px 30px rgba(40,0,0,.55)'}}>
        <FadeUp delay={start} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 80}}>{lead}</FadeUp>
        <div style={{fontFamily: serif, letterSpacing: '-0.04em', marginTop: 34}}>
          {lines.map((line, i) => (
            <KineticText key={i} text={line} motion="blur" start={Math.round(fps * (start + 0.15 + i * 0.15))}
              style={{fontSize: fit(line, 900, 390, 90), lineHeight: 0.82, whiteSpace: 'nowrap'}} />
          ))}
        </div>
        {year ? <FadeUp delay={start + 0.4} style={{fontFamily: serif, fontSize: 96, marginTop: 44, lineHeight: 1}}>{year}</FadeUp> : null}
        <FadeUp delay={start + 0.5} style={{marginTop: 64}}>
          {venueName ? <div style={{fontFamily: serif, fontSize: venueName.length > 40 ? 68 : fit(venueName, 920, 108, 80), lineHeight: 1.05, ...balance}}>{venueName}</div> : null}
          {venue?.city?.trim() ? <div style={{fontSize: 45, fontWeight: 600, marginTop: 18, ...balance}}>{venue.city}</div> : null}
        </FadeUp>
        {message ? <FadeUp delay={start + 0.65} style={{fontFamily: serif, fontStyle: 'italic', fontSize: 62, lineHeight: 1.2, marginTop: 56, maxWidth: 860, ...balance}}>{message}</FadeUp> : null}
        <FadeUp delay={start + 0.75} style={{fontFamily: serif, fontSize: fit(names.join(' & '), 920, 76, 46), marginTop: 48, whiteSpace: 'nowrap'}}>{names.join(' & ')}</FadeUp>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
