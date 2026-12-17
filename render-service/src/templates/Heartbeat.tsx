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
import {loadFont as loadDancing} from '@remotion/google-fonts/DancingScript';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {ScheduleItem, WeddingProps} from './types';

const {fontFamily: cormorant} = loadCormorant();
const {fontFamily: dancing} = loadDancing();
const {fontFamily: montserrat} = loadMontserrat();

const C = {
  blush: '#F5D0D8',
  rose: '#B4405F',
  deep: '#7A1E3A',
  cream: '#FFF7F0',
  gold: '#C7A365', // decoration only: too light for text on cream
  ink: '#2A1620',
  // Text-safe tones on cream (WCAG AA, 4.5:1 or better).
  roseText: '#9C2F4E', // 6.8:1
  goldText: '#8A6A2E', // 4.7:1
  muted: '#6B4A55',
};

const liningNums: React.CSSProperties = {fontVariantNumeric: 'lining-nums'};

const smallCaps: React.CSSProperties = {
  fontSize: 30,
  fontWeight: 600,
  letterSpacing: 6,
  textTransform: 'uppercase',
  color: C.roseText,
};

const heartPath =
  'M12 21s-7-4.5-9.5-9C.7 8.3 3 4 7 4c2 0 3.5 1.2 5 3 1.5-1.8 3-3 5-3 4 0 6.3 4.3 4.5 8-2.5 4.5-9.5 9-9.5 9z';

// A "lub-dub": two quick pulses, then a rest, repeating every 0.85s.
const BEAT_PERIOD = 0.85;
const pulse = (t: number, at: number, width: number) => Math.exp(-Math.pow((t - at) / width, 2));

const Beating: React.FC<{size: number; color: string; edgeColor?: string}> = ({size, color, edgeColor}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = (frame / fps) % BEAT_PERIOD;
  const lub = pulse(t, 0.1, 0.05);
  const dub = pulse(t, 0.28, 0.05);
  const scale = 1 + 0.1 * lub + 0.06 * dub;
  const glow = Math.max(lub, dub * 0.7);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={{
        transform: `scale(${scale})`,
        filter: `drop-shadow(0 0 ${6 + 22 * glow}px rgba(180,64,95,${0.2 + 0.35 * glow}))`,
        overflow: 'visible',
      }}
    >
      <path d={heartPath} fill={color} stroke={edgeColor || 'none'} strokeWidth={edgeColor ? 0.4 : 0} />
    </svg>
  );
};

// Hearts drift up the two side margins only, so they never cross the centred text.
const FloatingHearts: React.FC = () => {
  const frame = useCurrentFrame();
  const {height} = useVideoConfig();
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {Array.from({length: 14}).map((_, i) => {
        const spread = (i * 0.618034) % 1;
        const size = 20 + ((i * 7.3) % 1) * 30;
        const x = i % 2 === 0 ? 30 + spread * (230 - size) : 820 + spread * (230 - size);
        const speed = 0.6 + ((i * 0.37) % 1) * 0.9;
        const y = height + 150 - ((frame * speed * 2 + spread * (height + 300)) % (height + 300));
        const opacity = 0.22 + ((i * 0.53) % 1) * 0.3;
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, width: size, height: size, opacity}}>
            <svg viewBox="0 0 24 24" width={size} height={size}>
              <path d={heartPath} fill={i % 3 === 0 ? C.gold : C.rose} />
            </svg>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const FadeUp: React.FC<{delay?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  delay = 0,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 200}});
  return <div style={{opacity: p, transform: `translateY(${(1 - p) * 50}px)`, ...style}}>{children}</div>;
};

const SectionFade: React.FC<{duration: number; children: React.ReactNode}> = ({duration, children}) => {
  const frame = useCurrentFrame();
  const edge = Math.max(1, Math.min(12, Math.floor(duration / 2) - 1));
  const opacity = interpolate(frame, [0, edge, duration - edge, duration], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

const Center: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <AbsoluteFill
    style={{justifyContent: 'center', alignItems: 'center', padding: 90, textAlign: 'center', ...style}}
  >
    {children}
  </AbsoluteFill>
);

// Long names shrink so they stay on one line in the 900px text column.
const nameSize = (name: string) => {
  const len = name.length;
  if (len <= 10) return 96;
  return Math.max(64, Math.round(96 - (len - 10) * 3.5));
};

const placeLine = (...parts: (string | undefined)[]) => parts.map((s) => s?.trim()).filter(Boolean).join(' · ');

// Section plan: intro heart 18%, photos w/ date 42%, events 20%, message + invite 20%.
// With no events, the photos get the events' time.
const plan = (df: number, hasEvents: boolean) => {
  const intro = Math.round(df * 0.18);
  const events = hasEvents ? Math.round(df * 0.2) : 0;
  const photos = Math.round(df * 0.42) + (hasEvents ? 0 : Math.round(df * 0.2));
  const finale = df - intro - photos - events;
  return {intro, photos, events, finale};
};

export const Heartbeat: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const schedule = (props.schedule ?? []).filter((item) => item?.name?.trim()).slice(0, 4);
  const p = plan(durationInFrames, schedule.length > 0);
  const photos = (props.photos ?? []).slice(0, 6);
  const frame = useCurrentFrame();
  const musicVolume = interpolate(
    frame,
    [0, fps, durationInFrames - 2 * fps, durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}
  );

  return (
    <AbsoluteFill style={{backgroundColor: C.cream, fontFamily: montserrat}}>
      {props.musicUrl ? <Audio src={props.musicUrl} volume={musicVolume} /> : null}
      <FloatingHearts />

      <Sequence durationInFrames={p.intro}>
        <SectionFade duration={p.intro}>
          <Intro partnerOne={props.couple.partnerOne} partnerTwo={props.couple.partnerTwo} />
        </SectionFade>
      </Sequence>

      <Sequence from={p.intro} durationInFrames={p.photos}>
        <SectionFade duration={p.photos}>
          <PhotoBook photos={photos} duration={p.photos} eventDate={props.eventDate} venueName={props.venue.name} />
        </SectionFade>
      </Sequence>

      {p.events > 0 ? (
        <Sequence from={p.intro + p.photos} durationInFrames={p.events}>
          <SectionFade duration={p.events}>
            <Events schedule={schedule} />
          </SectionFade>
        </Sequence>
      ) : null}

      <Sequence from={p.intro + p.photos + p.events} durationInFrames={p.finale}>
        <SectionFade duration={p.finale}>
          <Finale
            duration={p.finale}
            message={props.message}
            eventDate={props.eventDate}
            place={placeLine(props.venue.name, props.venue.city)}
          />
        </SectionFade>
      </Sequence>
    </AbsoluteFill>
  );
};

const Intro: React.FC<{partnerOne: string; partnerTwo: string}> = ({partnerOne, partnerTwo}) => {
  // Both names share one size, set by the longer name, so the pair stays balanced.
  const size = Math.min(nameSize(partnerOne), nameSize(partnerTwo));
  const name = (text: string) => (
    <div
      style={{
        fontFamily: dancing,
        fontSize: size,
        color: C.deep,
        fontWeight: 700,
        lineHeight: 1.1,
        whiteSpace: 'nowrap',
      }}
    >
      {text}
    </div>
  );
  return (
    <Center>
      <FadeUp>
        <div style={{marginBottom: 48}}>
          <Beating size={220} color={C.rose} />
        </div>
      </FadeUp>
      <FadeUp delay={6}>{name(partnerOne)}</FadeUp>
      <FadeUp delay={12}>
        <div style={{fontFamily: dancing, fontSize: 64, fontWeight: 700, color: C.rose, margin: '6px 0'}}>&amp;</div>
      </FadeUp>
      <FadeUp delay={18}>{name(partnerTwo)}</FadeUp>
      <FadeUp delay={26}>
        <div style={{...smallCaps, marginTop: 44}}>Are Getting Married</div>
      </FadeUp>
    </Center>
  );
};

const Events: React.FC<{schedule: ScheduleItem[]}> = ({schedule}) => (
  <Center>
    <FadeUp>
      <div style={{...smallCaps, marginBottom: 44}}>The Celebrations</div>
    </FadeUp>
    {schedule.map((item, i) => (
      <FadeUp key={i} delay={8 + i * 8}>
        <div
          style={{
            width: 820,
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            gap: 28,
            padding: '20px 40px 20px 34px',
            margin: '12px 0',
            background: 'rgba(180,64,95,0.07)',
            borderRadius: 48,
            borderLeft: `5px solid ${C.gold}`,
            textAlign: 'left',
          }}
        >
          <svg viewBox="0 0 24 24" width={28} height={28} style={{flexShrink: 0}}>
            <path d={heartPath} fill={C.rose} />
          </svg>
          <div style={{flex: 1, minWidth: 0}}>
            <div
              style={{
                fontFamily: cormorant,
                fontSize: item.name.length > 16 ? 46 : 56,
                color: C.deep,
                fontWeight: 700,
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
                  fontWeight: 500,
                  color: C.muted,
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
          <div style={{fontSize: 32, fontWeight: 600, color: C.goldText, letterSpacing: 1, flexShrink: 0, ...liningNums}}>
            {item.time}
          </div>
        </div>
      </FadeUp>
    ))}
  </Center>
);

const Finale: React.FC<{duration: number; message?: string; eventDate: string; place: string}> = ({
  duration,
  message,
  eventDate,
  place,
}) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, duration], [1, 1.03], {extrapolateRight: 'clamp'});
  return (
    <Center style={{transform: `scale(${zoom})`}}>
      <FadeUp>
        <div style={smallCaps}>Join Us</div>
      </FadeUp>
      <FadeUp delay={14}>
        <div
          style={{
            fontFamily: cormorant,
            fontStyle: 'italic',
            fontWeight: 500,
            fontSize: 50,
            color: C.deep,
            maxWidth: 860,
            lineHeight: 1.35,
            margin: '32px 0',
          }}
        >
          &ldquo;{message?.trim() || 'Two hearts, one beat. We\u2019d love for you to be there as we begin our forever.'}&rdquo;
        </div>
      </FadeUp>
      <FadeUp delay={30}>
        <div style={{margin: '16px 0 24px'}}>
          <Beating size={90} color={C.rose} />
        </div>
      </FadeUp>
      <FadeUp delay={40}>
        <div style={{fontFamily: cormorant, fontSize: 68, color: C.deep, fontWeight: 700, lineHeight: 1.1, ...liningNums}}>
          {eventDate}
        </div>
      </FadeUp>
      {place ? (
        <FadeUp delay={52}>
          <div style={{fontSize: 28, fontWeight: 600, color: C.goldText, marginTop: 18, letterSpacing: 3, textTransform: 'uppercase'}}>
            {place}
          </div>
        </FadeUp>
      ) : null}
    </Center>
  );
};

const PhotoBook: React.FC<{photos: string[]; duration: number; eventDate: string; venueName: string}> = ({
  photos,
  duration,
  eventDate,
  venueName,
}) => {
  if (photos.length === 0) {
    return (
      <Center>
        <div
          style={{
            width: 720,
            height: 960,
            borderRadius: 30,
            background: `linear-gradient(135deg, ${C.blush}, ${C.rose})`,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            boxShadow: '0 40px 80px rgba(122,30,58,0.3)',
          }}
        >
          <div style={{width: 260}}>
            <Beating size={260} color={C.cream} edgeColor={C.gold} />
          </div>
        </div>
        <DateBar eventDate={eventDate} venueName={venueName} />
      </Center>
    );
  }
  const per = Math.floor(duration / photos.length);
  // Each next photo fades in on top of the previous one, which stays fully visible
  // underneath, so the change is a true crossfade with no dip to the background.
  const overlap = Math.max(1, Math.min(12, Math.floor(per / 3)));
  return (
    <AbsoluteFill>
      {photos.map((src, i) => {
        const last = i === photos.length - 1;
        const length = last ? duration - i * per : per + overlap;
        return (
          <Sequence key={i} from={i * per} durationInFrames={length}>
            <PhotoCard src={src} duration={length} index={i} fadeIn={i === 0 ? 0 : overlap} />
          </Sequence>
        );
      })}
      <DateBar eventDate={eventDate} venueName={venueName} />
    </AbsoluteFill>
  );
};

const PhotoCard: React.FC<{src: string; duration: number; index: number; fadeIn: number}> = ({
  src,
  duration,
  index,
  fadeIn,
}) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, duration], [1.04, 1.14]);
  const pan = interpolate(frame, [0, duration], [0, index % 2 === 0 ? -20 : 20]);
  const opacity = fadeIn > 0 ? interpolate(frame, [0, fadeIn], [0, 1], {extrapolateRight: 'clamp'}) : 1;
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', opacity}}>
      <div
        style={{
          width: 900,
          height: 1250,
          overflow: 'hidden',
          borderRadius: 30,
          boxShadow: '0 40px 80px rgba(122,30,58,0.25)',
          border: `8px solid ${C.cream}`,
        }}
      >
        <Img
          src={src}
          pauseWhenLoading
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `scale(${scale}) translateX(${pan}px)`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

const DateBar: React.FC<{eventDate: string; venueName: string}> = ({eventDate, venueName}) => {
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', padding: 90, pointerEvents: 'none'}}>
      <div
        style={{
          background: 'rgba(42,22,32,0.88)',
          padding: '22px 60px',
          borderRadius: 999,
          backdropFilter: 'blur(20px)',
          display: 'flex',
          alignItems: 'center',
          gap: 30,
          border: `2px solid ${C.gold}`,
        }}
      >
        <svg viewBox="0 0 24 24" width={34} height={34} style={{flexShrink: 0}}>
          <path d={heartPath} fill={C.rose} />
        </svg>
        <div style={{textAlign: 'left'}}>
          <div style={{color: C.cream, fontFamily: cormorant, fontSize: 46, fontWeight: 700, lineHeight: 1, ...liningNums}}>
            {eventDate}
          </div>
          {venueName?.trim() ? (
            <div style={{color: C.gold, fontSize: 26, fontWeight: 600, letterSpacing: 3, textTransform: 'uppercase', marginTop: 8}}>
              {venueName}
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
