import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  random,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadOutfit} from '@remotion/google-fonts/Outfit';
import {ScheduleItem, WeddingProps} from './types';

const {fontFamily: cormorant} = loadCormorant();
const {fontFamily: outfit} = loadOutfit();

const C = {
  midnight: '#120B1A',
  shade: '#2B1B3D',
  gold: '#D4AF37',
  orchid: '#7A5C9E', // decoration only: too dark for text on this background
  orchidText: '#C3A9E6', // 7.6:1 or better on the background
  black: '#0B0B0F',
  white: '#E7D9F2',
  soft: '#B9A8C9',
};

const liningNums: React.CSSProperties = {fontVariantNumeric: 'lining-nums'};
const balance = {textWrap: 'balance'} as React.CSSProperties;

const label: React.CSSProperties = {
  fontSize: 32,
  fontWeight: 500,
  textTransform: 'uppercase',
  color: C.gold,
};

const Stars: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {Array.from({length: 70}).map((_, i) => {
        const x = random(`sx${i}`) * 1080;
        const y = random(`sy${i}`) * 1920;
        const bright = i % 9 === 0;
        const size = bright ? 6 + random(`ss${i}`) * 3 : 1.5 + random(`ss${i}`) * 3.5;
        const twinkle = 0.25 + 0.75 * Math.abs(Math.sin(frame * 0.05 + i * 1.7));
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: '50%',
              backgroundColor: bright ? '#F6E7B0' : C.gold,
              opacity: twinkle * (bright ? 0.95 : 0.75),
              boxShadow: bright ? `0 0 ${10 + size * 2}px rgba(246,231,176,0.8)` : undefined,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

// One shooting star crossing the upper sky early in the intro.
const ShootingStar: React.FC<{start: number}> = ({start}) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [start, start + 26], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  if (t <= 0 || t >= 1) return null;
  const x = interpolate(t, [0, 1], [880, 160]);
  const y = interpolate(t, [0, 1], [180, 560]);
  const opacity = interpolate(t, [0, 0.15, 0.7, 1], [0, 1, 1, 0]);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 220,
        height: 3,
        borderRadius: 3,
        opacity,
        transformOrigin: '0 50%',
        transform: 'rotate(-27.8deg)',
        background: 'linear-gradient(90deg, rgba(255,246,214,1), rgba(212,175,55,0))',
        boxShadow: '0 0 12px rgba(255,246,214,0.8)',
      }}
    />
  );
};

const TrackIn: React.FC<{delay?: number; children: string; style?: React.CSSProperties}> = ({
  delay = 0,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 200, mass: 0.8}});
  const spacing = interpolate(p, [0, 1], [30, 6]);
  return <div style={{opacity: p, letterSpacing: spacing, ...style}}>{children}</div>;
};

const Fade: React.FC<{delay?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  delay = 0,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame - delay, [0, 20], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <div style={{opacity, ...style}}>{children}</div>;
};

// Rises a little and comes into focus: a softer, more cinematic entrance for the names.
const Rise: React.FC<{delay?: number; children: React.ReactNode}> = ({delay = 0, children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 200, mass: 1.1}});
  return (
    <div style={{opacity: p, transform: `translateY(${(1 - p) * 30}px)`, filter: `blur(${(1 - p) * 8}px)`}}>
      {children}
    </div>
  );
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

const Center: React.FC<{children: React.ReactNode}> = ({children}) => (
  <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: 90, textAlign: 'center'}}>
    {children}
  </AbsoluteFill>
);

// Section plan: intro 18%, message 18%, photos 30%, schedule 17%, finale the rest.
// With no events, the photos get the schedule's time.
const plan = (df: number, hasEvents: boolean) => {
  const intro = Math.round(df * 0.18);
  const message = Math.round(df * 0.18);
  const schedule = hasEvents ? Math.round(df * 0.17) : 0;
  const photos = Math.round(df * 0.3) + (hasEvents ? 0 : Math.round(df * 0.17));
  const finale = df - intro - message - photos - schedule;
  return {intro, message, photos, schedule, finale};
};

// Both names share one size, set by the longer name, so they stay on one line each.
const nameSize = (a: string, b: string) => {
  const len = Math.max(a.length, b.length);
  return len <= 10 ? 160 : Math.max(96, Math.round(160 - (len - 10) * 7));
};

const messageSize = (text: string) => (text.length <= 90 ? 68 : text.length <= 160 ? 58 : 48);

// "Saturday, June 12, 2027" -> weekday "Saturday", date "June 12, 2027".
const splitDate = (eventDate: string) => {
  const m = eventDate.trim().match(/^(mon|tues|wednes|thurs|fri|satur|sun)day,?\s+(.+)$/i);
  return m ? {weekday: eventDate.trim().split(/[,\s]/)[0], date: m[2]} : {weekday: '', date: eventDate.trim()};
};

export const Midnight: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const schedule = (props.schedule ?? []).filter((item) => item?.name?.trim()).slice(0, 5);
  const p = plan(durationInFrames, schedule.length > 0);
  const photos = props.photos ?? [];
  const frame = useCurrentFrame();
  const musicVolume = interpolate(
    frame,
    [0, fps, durationInFrames - 2 * fps, durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}
  );
  const {partnerOne, partnerTwo} = props.couple;
  const names = nameSize(partnerOne, partnerTwo);
  const message = props.message?.trim() || 'Under a midnight sky, two souls become one.';

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at top, ${C.shade} 0%, ${C.midnight} 45%, ${C.black} 100%)`,
        fontFamily: outfit,
        color: C.white,
      }}
    >
      {props.musicUrl ? <Audio src={props.musicUrl} volume={musicVolume} /> : null}
      <Stars />

      <Sequence durationInFrames={p.intro}>
        <ShootingStar start={8} />
        <SectionFade duration={p.intro}>
          <Center>
            <TrackIn style={label}>Under the Stars</TrackIn>
            <div style={{marginTop: 70}} />
            <Rise delay={10}>
              <div style={{fontFamily: cormorant, fontSize: names, fontWeight: 500, lineHeight: 1.05, whiteSpace: 'nowrap'}}>
                {partnerOne}
              </div>
            </Rise>
            <Rise delay={20}>
              <div style={{fontFamily: cormorant, fontSize: 74, color: C.gold, fontStyle: 'italic', fontWeight: 500, margin: '24px 0'}}>
                and
              </div>
            </Rise>
            <Rise delay={28}>
              <div style={{fontFamily: cormorant, fontSize: names, fontWeight: 500, lineHeight: 1.05, whiteSpace: 'nowrap'}}>
                {partnerTwo}
              </div>
            </Rise>
          </Center>
        </SectionFade>
      </Sequence>

      <Sequence from={p.intro} durationInFrames={p.message}>
        <SectionFade duration={p.message}>
          <Center>
            <Fade>
              <div style={{width: 2, height: 140, backgroundColor: C.gold, margin: '0 auto 60px'}} />
              <div
                style={{
                  fontFamily: cormorant,
                  fontSize: messageSize(message),
                  fontWeight: 500,
                  lineHeight: 1.45,
                  maxWidth: 900,
                  fontStyle: 'italic',
                  ...balance,
                }}
              >
                {message}
              </div>
              <div style={{width: 2, height: 140, backgroundColor: C.gold, margin: '60px auto 0'}} />
            </Fade>
          </Center>
        </SectionFade>
      </Sequence>

      <Sequence from={p.intro + p.message} durationInFrames={p.photos}>
        <SectionFade duration={p.photos}>
          {photos.length === 0 ? (
            <Center>
              <Fade>
                <div style={{fontFamily: cormorant, fontSize: 240, color: C.gold}}>
                  {partnerOne.charAt(0)}
                  {partnerTwo.charAt(0)}
                </div>
              </Fade>
            </Center>
          ) : (
            <PhotoReel photos={photos} duration={p.photos} />
          )}
          <DateLine eventDate={props.eventDate} venueName={props.venue.name} />
        </SectionFade>
      </Sequence>

      {p.schedule > 0 ? (
        <Sequence from={p.intro + p.message + p.photos} durationInFrames={p.schedule}>
          <SectionFade duration={p.schedule}>
            <Programme schedule={schedule} />
          </SectionFade>
        </Sequence>
      ) : null}

      <Sequence from={durationInFrames - p.finale} durationInFrames={p.finale}>
        <SectionFade duration={p.finale}>
          <Finale eventDate={props.eventDate} venueName={props.venue.name} city={props.venue.city} />
        </SectionFade>
      </Sequence>
    </AbsoluteFill>
  );
};

const Programme: React.FC<{schedule: ScheduleItem[]}> = ({schedule}) => (
  <Center>
    <TrackIn style={{...label, marginBottom: 70}}>Order of Events</TrackIn>
    <div style={{width: 860}}>
      {schedule.map((item, i) => (
        <Fade key={i} delay={10 + i * 10}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 32,
              padding: '28px 0',
              borderTop: i === 0 ? 'none' : '1px solid rgba(212,175,55,0.35)',
              textAlign: 'left',
            }}
          >
            <div style={{flex: 1, minWidth: 0}}>
              <div
                style={{
                  fontFamily: cormorant,
                  fontSize: item.name.length > 12 ? 58 : 72,
                  fontWeight: 500,
                  lineHeight: 1.1,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {item.name}
              </div>
              {item.venue?.trim() ? (
                <div
                  style={{
                    fontSize: 26,
                    color: C.soft,
                    marginTop: 6,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {item.venue}
                </div>
              ) : null}
            </div>
            <div style={{fontSize: 36, fontWeight: 500, color: C.orchidText, letterSpacing: 2, flexShrink: 0, ...liningNums}}>
              {item.time}
            </div>
          </div>
        </Fade>
      ))}
    </div>
  </Center>
);

const Finale: React.FC<{eventDate: string; venueName: string; city: string}> = ({eventDate, venueName, city}) => {
  const {weekday, date} = splitDate(eventDate);
  const dateSize = Math.min(104, Math.floor(880 / (Math.max(1, date.length) * 0.46)));
  return (
    <Center>
      <TrackIn style={label}>Save the Date</TrackIn>
      <Fade delay={12} style={{marginTop: 60}}>
        {weekday ? (
          <div style={{fontSize: 34, fontWeight: 500, color: C.orchidText, letterSpacing: 8, textTransform: 'uppercase', marginBottom: 12}}>
            {weekday}
          </div>
        ) : null}
        <div style={{fontFamily: cormorant, fontSize: dateSize, fontWeight: 500, lineHeight: 1.1, whiteSpace: 'nowrap', ...liningNums}}>
          {date}
        </div>
      </Fade>
      <Fade delay={24}>
        {venueName?.trim() ? (
          <div style={{fontSize: 46, fontWeight: 500, color: C.gold, marginTop: 60, letterSpacing: 2}}>{venueName}</div>
        ) : null}
        {city?.trim() ? (
          <div style={{fontSize: 32, fontWeight: 500, color: C.orchidText, marginTop: 18, letterSpacing: 8, textTransform: 'uppercase'}}>
            {city}
          </div>
        ) : null}
      </Fade>
    </Center>
  );
};

// Date and venue held at the bottom while the photos play.
const DateLine: React.FC<{eventDate: string; venueName: string}> = ({eventDate, venueName}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [14, 34], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const rule = <div style={{width: 70, height: 1, backgroundColor: C.gold, opacity: 0.8}} />;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 150, opacity}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 28}}>
        {rule}
        <div style={{fontFamily: cormorant, fontSize: 54, fontWeight: 600, color: C.white, whiteSpace: 'nowrap', ...liningNums}}>
          {eventDate}
        </div>
        {rule}
      </div>
      {venueName?.trim() ? (
        <div style={{fontSize: 26, fontWeight: 500, color: C.gold, letterSpacing: 5, textTransform: 'uppercase', marginTop: 12}}>
          {venueName}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const PhotoReel: React.FC<{photos: string[]; duration: number}> = ({photos, duration}) => {
  const per = Math.floor(duration / photos.length);
  // The next photo fades in over the previous one, which stays visible underneath.
  const overlap = Math.max(1, Math.min(14, Math.floor(per / 3)));
  return (
    <AbsoluteFill>
      {photos.map((src, i) => {
        const last = i === photos.length - 1;
        const length = last ? duration - i * per : per + overlap;
        return (
          <Sequence key={i} from={i * per} durationInFrames={length}>
            <CinematicPhoto src={src} duration={length} fadeIn={i === 0 ? 0 : overlap} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

const CinematicPhoto: React.FC<{src: string; duration: number; fadeIn: number}> = ({src, duration, fadeIn}) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, duration], [1.08, 1.0]);
  const opacity = fadeIn > 0 ? interpolate(frame, [0, fadeIn], [0, 1], {extrapolateRight: 'clamp'}) : 1;
  return (
    <AbsoluteFill style={{opacity}}>
      <Img
        src={src}
        pauseWhenLoading
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center 30%',
          transform: `scale(${scale})`,
          filter: 'brightness(0.85) contrast(1.08)',
        }}
      />
      <AbsoluteFill
        style={{background: 'linear-gradient(180deg, rgba(11,11,15,0.45) 0%, rgba(11,11,15,0) 30%, rgba(11,11,15,0) 58%, rgba(11,11,15,0.88) 100%)'}}
      />
    </AbsoluteFill>
  );
};
