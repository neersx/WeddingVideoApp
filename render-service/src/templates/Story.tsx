import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadArchivo} from '@remotion/google-fonts/ArchivoBlack';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {ScheduleItem, WeddingProps} from './types';

const {fontFamily: cormorant} = loadCormorant();
const {fontFamily: archivo} = loadArchivo();
const {fontFamily: inter} = loadInter();

const C = {
  sage: '#7A9B76',
  sageDeep: '#4A6B48',
  ivory: '#F4EFE6',
  ink: '#1F1F1F',
  brass: '#A67B39', // decoration only on ivory (3.3:1)
  brassText: '#7E5A22', // 5.4:1 on ivory
  brassLight: '#D4B87A', // text on dark backgrounds and photo shade
  grey: '#5A5650',
};

const liningNums: React.CSSProperties = {fontVariantNumeric: 'lining-nums'};
const balance = {textWrap: 'balance'} as React.CSSProperties;

const label = (color: string): React.CSSProperties => ({
  fontFamily: inter,
  fontSize: 30,
  fontWeight: 600,
  letterSpacing: 6,
  textTransform: 'uppercase',
  color,
});

const FadeIn: React.FC<{delay?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  delay = 0,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 200}});
  return <div style={{opacity: p, transform: `translateY(${(1 - p) * 30}px)`, ...style}}>{children}</div>;
};

const SlideInLeft: React.FC<{delay?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  delay = 0,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 180}});
  return <div style={{opacity: p, transform: `translateX(${(1 - p) * -120}px)`, ...style}}>{children}</div>;
};

// Lands from slightly larger, for the date reveal.
const PunchIn: React.FC<{delay?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  delay = 0,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 14, stiffness: 160, mass: 0.7}});
  const opacity = interpolate(frame - delay, [0, 6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return <div style={{opacity, transform: `scale(${interpolate(p, [0, 1], [1.35, 1])})`, ...style}}>{children}</div>;
};

const SectionFade: React.FC<{duration: number; children: React.ReactNode}> = ({duration, children}) => {
  const frame = useCurrentFrame();
  const edge = Math.max(1, Math.min(14, Math.floor(duration / 2) - 1));
  const opacity = interpolate(frame, [0, edge, duration - edge, duration], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

// 5 chapters: names 20%, date 20%, place + message 22%, events 20%, invitation 18%.
// With no events, their time goes to the names and place chapters.
const plan = (df: number, hasEvents: boolean) => {
  const spare = hasEvents ? 0 : Math.round(df * 0.2);
  const primary = Math.round(df * 0.2) + Math.round(spare / 2);
  const date = Math.round(df * 0.2);
  const place = Math.round(df * 0.22) + (spare - Math.round(spare / 2));
  const events = hasEvents ? Math.round(df * 0.2) : 0;
  const finale = df - primary - date - place - events;
  return {primary, date, place, events, finale};
};

// When the wrapper shows the first photo just before chapter 1, chapter 1 must not
// open on it too. It may come back in a later chapter, never right after itself.
// Chapters left without a photo show a monogram instead.
const chapterPhotos = (photos: string[], managedEnding?: boolean): (string | undefined)[] => {
  const all = Array.from(new Set(photos.filter(Boolean)));
  if (!managedEnding) return [all[0], all[1] ?? undefined, all[2] ?? undefined];
  const first = all[0];
  const picks: (string | undefined)[] = [all[1], all[2], all[3]];
  let reused = false;
  for (let i = 1; i < 3 && first && !reused; i++) {
    if (!picks[i] && picks[i - 1] !== first) {
      picks[i] = first;
      reused = true;
    }
  }
  return picks;
};

type Motion = 'drift-left' | 'punch' | 'drift-side';

const FullBleedPhoto: React.FC<{
  src?: string;
  duration: number;
  fallbackBg: string;
  monogram: string;
  motion: Motion;
  shade?: 'normal' | 'deep';
}> = ({src, duration, fallbackBg, monogram, motion, shade = 'normal'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  let transform: string;
  if (motion === 'punch') {
    const hit = spring({frame, fps, config: {damping: 200}, durationInFrames: 24});
    const settle = interpolate(frame, [0, duration], [0, 0.03]);
    transform = `scale(${interpolate(hit, [0, 1], [1.12, 1.0]) + settle})`;
  } else if (motion === 'drift-left') {
    const t = interpolate(frame, [0, duration], [0, 1]);
    transform = `scale(${1.06 - 0.02 * t}) translateX(${interpolate(t, [0, 1], [20, -20])}px)`;
  } else {
    const t = interpolate(frame, [0, duration], [0, 1]);
    transform = `scale(1.06) translateX(${interpolate(t, [0, 1], [-25, 25])}px)`;
  }
  const gradient =
    shade === 'deep'
      ? 'linear-gradient(180deg, rgba(31,31,31,0.3) 0%, rgba(31,31,31,0) 22%, rgba(31,31,31,0.65) 48%, rgba(31,31,31,0.94) 100%)'
      : 'linear-gradient(180deg, rgba(31,31,31,0.3) 0%, rgba(31,31,31,0) 30%, rgba(31,31,31,0.55) 58%, rgba(31,31,31,0.92) 100%)';
  return (
    <AbsoluteFill style={{backgroundColor: fallbackBg, overflow: 'hidden'}}>
      {src ? (
        <>
          <Img
            src={src}
            pauseWhenLoading
            style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 30%', transform}}
          />
          <AbsoluteFill style={{background: gradient}} />
        </>
      ) : (
        <AbsoluteFill style={{justifyContent: 'flex-start', alignItems: 'center', paddingTop: 220}}>
          <div style={{fontFamily: cormorant, fontSize: 420, fontWeight: 700, color: C.brassLight, opacity: 0.16, transform}}>
            {monogram}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// Both names share one size, set by the longer name.
const nameSize = (a: string, b: string, max: number, min: number, fits: number) => {
  const len = Math.max(a.length, b.length);
  return len <= fits ? max : Math.max(min, Math.round(max - (len - fits) * ((max - min) / 10)));
};

const venueSize = (name: string) => (name.length <= 16 ? 108 : Math.max(64, Math.round(108 - (name.length - 16) * 2.2)));
const messageSize = (text: string) => (text.length <= 90 ? 44 : text.length <= 160 ? 38 : 34);

// "Saturday, June 12, 2027" -> {weekday: "Saturday", main: "June 12", year: "2027"}
const splitDate = (eventDate: string) => {
  let rest = eventDate.trim();
  let weekday = '';
  const wd = rest.match(/^((?:mon|tues|wednes|thurs|fri|satur|sun)day),?\s+(.+)$/i);
  if (wd) {
    weekday = wd[1];
    rest = wd[2];
  }
  const yr = rest.match(/^(.*?),?\s+(\d{4})$/);
  return yr ? {weekday, main: yr[1], year: yr[2]} : {weekday, main: rest, year: ''};
};

export const Story: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const schedule = (props.schedule ?? []).filter((item) => item?.name?.trim()).slice(0, 4);
  const p = plan(durationInFrames, schedule.length > 0);
  const [p1, p2, p3] = chapterPhotos(props.photos ?? [], props.managedPhotoEnding);
  const frame = useCurrentFrame();
  const musicVolume = interpolate(
    frame,
    [0, fps, durationInFrames - 2 * fps, durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}
  );
  const {partnerOne, partnerTwo} = props.couple;
  const monogram = `${partnerOne.charAt(0)}${partnerTwo.charAt(0)}`;
  const place = [props.venue.name, props.venue.city].map((s) => s?.trim()).filter(Boolean).join(' · ');

  return (
    <AbsoluteFill style={{backgroundColor: C.ivory, fontFamily: inter}}>
      {props.musicUrl ? <Audio src={props.musicUrl} volume={musicVolume} /> : null}

      {/* Chapter 1: names */}
      <Sequence durationInFrames={p.primary}>
        <SectionFade duration={p.primary}>
          <FullBleedPhoto src={p1} duration={p.primary} fallbackBg={C.sageDeep} monogram={monogram} motion="drift-left" />
          <Names partnerOne={partnerOne} partnerTwo={partnerTwo} />
        </SectionFade>
      </Sequence>

      {/* Chapter 2: the date reveal */}
      <Sequence from={p.primary} durationInFrames={p.date}>
        <SectionFade duration={p.date}>
          <FullBleedPhoto src={p2} duration={p.date} fallbackBg={C.ink} monogram={monogram} motion="punch" />
          <DateReveal eventDate={props.eventDate} couple={`${partnerOne} & ${partnerTwo}`} />
        </SectionFade>
      </Sequence>

      {/* Chapter 3: place + message */}
      <Sequence from={p.primary + p.date} durationInFrames={p.place}>
        <SectionFade duration={p.place}>
          <FullBleedPhoto src={p3} duration={p.place} fallbackBg={C.sageDeep} monogram={monogram} motion="drift-side" shade="deep" />
          <Venue
            name={props.venue.name}
            city={props.venue.city}
            message={props.message?.trim() || 'A place chosen with love, where our story begins.'}
          />
        </SectionFade>
      </Sequence>

      {/* Chapter 4: events */}
      {p.events > 0 ? (
        <Sequence from={p.primary + p.date + p.place} durationInFrames={p.events}>
          <SectionFade duration={p.events}>
            <Events schedule={schedule} />
          </SectionFade>
        </Sequence>
      ) : null}

      {/* Chapter 5: invitation */}
      <Sequence from={p.primary + p.date + p.place + p.events} durationInFrames={p.finale}>
        <SectionFade duration={p.finale}>
          <Invitation partnerOne={partnerOne} partnerTwo={partnerTwo} eventDate={props.eventDate} place={place} />
        </SectionFade>
      </Sequence>
    </AbsoluteFill>
  );
};

const Names: React.FC<{partnerOne: string; partnerTwo: string}> = ({partnerOne, partnerTwo}) => {
  const size = nameSize(partnerOne, partnerTwo, 130, 84, 9);
  const name = (text: string) => (
    <div
      style={{
        fontFamily: cormorant,
        fontSize: size,
        color: C.ivory,
        lineHeight: 1,
        fontWeight: 700,
        letterSpacing: -1,
        whiteSpace: 'nowrap',
      }}
    >
      {text}
    </div>
  );
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', padding: '90px 90px 150px', alignItems: 'flex-start'}}>
      <SlideInLeft>
        <div style={{...label(C.brassLight), marginBottom: 28}}>The Wedding Of</div>
      </SlideInLeft>
      <SlideInLeft delay={10}>{name(partnerOne)}</SlideInLeft>
      <SlideInLeft delay={16}>
        <div style={{fontFamily: cormorant, fontSize: 64, color: C.brassLight, fontStyle: 'italic', fontWeight: 600, margin: '6px 0'}}>
          and
        </div>
      </SlideInLeft>
      <SlideInLeft delay={22}>{name(partnerTwo)}</SlideInLeft>
    </AbsoluteFill>
  );
};

const DateReveal: React.FC<{eventDate: string; couple: string}> = ({eventDate, couple}) => {
  const {weekday, main, year} = splitDate(eventDate);
  const words = main.split(/\s+/).filter(Boolean);
  const mainSize = Math.min(170, Math.floor(920 / (Math.max(1, main.length) * 0.74)));
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', padding: '60px 60px 170px', textAlign: 'center'}}>
      <FadeIn>
        <div style={{...label(C.brassLight), marginBottom: 26}}>
          Save the Date{weekday ? ` · ${weekday}` : ''}
        </div>
      </FadeIn>
      <div style={{display: 'flex', gap: mainSize * 0.28, justifyContent: 'center', whiteSpace: 'nowrap'}}>
        {words.map((word, i) => (
          <PunchIn key={i} delay={8 + i * 7}>
            <div
              style={{
                fontFamily: archivo,
                fontSize: mainSize,
                color: C.ivory,
                lineHeight: 0.95,
                textTransform: 'uppercase',
                letterSpacing: -3,
                textShadow: '0 6px 40px rgba(0,0,0,0.5)',
              }}
            >
              {word}
            </div>
          </PunchIn>
        ))}
      </div>
      {year ? (
        <PunchIn delay={8 + words.length * 7}>
          <div style={{fontFamily: archivo, fontSize: 96, color: C.brassLight, lineHeight: 1, marginTop: 14, letterSpacing: 6}}>
            {year}
          </div>
        </PunchIn>
      ) : null}
      <FadeIn delay={28 + words.length * 7}>
        <div style={{width: 240, height: 4, backgroundColor: C.brass, margin: '40px auto 30px'}} />
        <div style={{fontFamily: cormorant, fontSize: 48, fontWeight: 600, color: C.ivory, fontStyle: 'italic'}}>{couple}</div>
      </FadeIn>
    </AbsoluteFill>
  );
};

const Venue: React.FC<{name: string; city: string; message: string}> = ({name, city, message}) => (
  <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', padding: '80px 80px 160px', textAlign: 'center'}}>
    <FadeIn>
      <div style={{...label(C.brassLight), marginBottom: 22}}>The Venue</div>
    </FadeIn>
    {name?.trim() ? (
      <FadeIn delay={8}>
        <div style={{fontFamily: cormorant, fontSize: venueSize(name), color: C.ivory, lineHeight: 1.05, fontWeight: 700, maxWidth: 920, ...balance}}>
          {name}
        </div>
      </FadeIn>
    ) : null}
    {city?.trim() ? (
      <FadeIn delay={16}>
        <div style={{fontSize: 32, fontWeight: 600, color: C.brassLight, letterSpacing: 6, textTransform: 'uppercase', marginTop: 16}}>
          {city}
        </div>
      </FadeIn>
    ) : null}
    <FadeIn delay={26}>
      <div style={{width: 120, height: 3, backgroundColor: C.brass, margin: '40px auto'}} />
      <div
        style={{
          fontFamily: cormorant,
          fontStyle: 'italic',
          fontWeight: 500,
          fontSize: messageSize(message),
          color: C.ivory,
          maxWidth: 860,
          lineHeight: 1.4,
          ...balance,
        }}
      >
        {message}
      </div>
    </FadeIn>
  </AbsoluteFill>
);

const Events: React.FC<{schedule: ScheduleItem[]}> = ({schedule}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const draw = spring({frame: frame - 6, fps, config: {damping: 200}});
  return (
    <AbsoluteFill style={{backgroundColor: C.ivory, padding: 90, justifyContent: 'center'}}>
      <FadeIn>
        <div style={{...label(C.brassText), marginBottom: 20}}>The Celebrations</div>
      </FadeIn>
      <div style={{width: 180 * draw, height: 4, backgroundColor: C.brass, marginBottom: 40}} />
      {schedule.map((item, i) => (
        <FadeIn key={i} delay={12 + i * 8}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 28,
              padding: '30px 0',
              borderBottom: '1px solid rgba(31,31,31,0.15)',
            }}
          >
            <div style={{fontSize: 28, fontWeight: 600, color: C.brassText, width: 52, flexShrink: 0, ...liningNums}}>
              {String(i + 1).padStart(2, '0')}
            </div>
            <div style={{flex: 1, minWidth: 0}}>
              <div
                style={{
                  fontFamily: cormorant,
                  fontSize: item.name.length > 14 ? 54 : 68,
                  color: C.ink,
                  fontWeight: 700,
                  lineHeight: 1.05,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {item.name}
              </div>
              {item.venue?.trim() ? (
                <div style={{fontSize: 26, color: C.grey, marginTop: 6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                  {item.venue}
                </div>
              ) : null}
            </div>
            <div style={{fontFamily: archivo, fontSize: 34, color: C.brassText, letterSpacing: 1, flexShrink: 0}}>{item.time}</div>
          </div>
        </FadeIn>
      ))}
    </AbsoluteFill>
  );
};

const Invitation: React.FC<{partnerOne: string; partnerTwo: string; eventDate: string; place: string}> = ({
  partnerOne,
  partnerTwo,
  eventDate,
  place,
}) => {
  const size = nameSize(partnerOne, partnerTwo, 100, 68, 11);
  const name = (text: string) => (
    <div style={{fontFamily: cormorant, fontSize: size, color: C.ivory, fontWeight: 700, lineHeight: 1.05, whiteSpace: 'nowrap'}}>
      {text}
    </div>
  );
  return (
    <AbsoluteFill
      style={{backgroundColor: C.ink, justifyContent: 'center', alignItems: 'center', padding: 90, textAlign: 'center'}}
    >
      <FadeIn>
        <div style={{...label(C.brassLight), marginBottom: 24}}>You&rsquo;re Invited</div>
      </FadeIn>
      <FadeIn delay={8}>
        <div style={{fontFamily: cormorant, fontStyle: 'italic', fontWeight: 500, fontSize: 50, color: C.ivory, marginBottom: 44}}>
          Join us as our story begins.
        </div>
      </FadeIn>
      <FadeIn delay={18}>
        {name(partnerOne)}
        <div style={{fontFamily: cormorant, fontSize: 60, fontStyle: 'italic', fontWeight: 600, color: C.brassLight, margin: '4px 0'}}>&amp;</div>
        {name(partnerTwo)}
      </FadeIn>
      <FadeIn delay={30}>
        <div style={{width: 240, height: 4, backgroundColor: C.brass, margin: '44px auto'}} />
        <div style={{fontFamily: cormorant, fontSize: 60, fontWeight: 600, color: C.ivory, lineHeight: 1.15, ...liningNums, ...balance}}>
          {eventDate}
        </div>
      </FadeIn>
      {place ? (
        <FadeIn delay={40}>
          <div style={{fontSize: 28, fontWeight: 600, color: C.brassLight, letterSpacing: 4, textTransform: 'uppercase', marginTop: 20, maxWidth: 900, ...balance}}>
            {place}
          </div>
        </FadeIn>
      ) : null}
    </AbsoluteFill>
  );
};
