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
import {loadFont as loadArchivo} from '@remotion/google-fonts/ArchivoBlack';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {ScheduleItem, WeddingProps} from './types';

const {fontFamily: archivo} = loadArchivo();
const {fontFamily: inter} = loadInter();
const {fontFamily: playfair} = loadPlayfair();

const C = {
  bg: '#F2EEE5',
  ink: '#0A0A0A',
  red: '#E63946', // shapes and shadows; cream text on it is only 3.6:1
  redDeep: '#C62834', // red surfaces that carry cream text (4.8:1)
  yellow: '#F4C542',
  blue: '#264653',
};

// Archivo Black capitals run about 0.74em wide: size text so it fits on one line.
const fit = (text: string, width: number, max: number, min = 40) =>
  Math.max(min, Math.min(max, Math.floor(width / (Math.max(1, text.length) * 0.74))));

const balance = {textWrap: 'balance'} as React.CSSProperties;

const tag = (bg: string, color: string): React.CSSProperties => ({
  display: 'inline-block',
  padding: '12px 26px',
  backgroundColor: bg,
  color,
  fontFamily: inter,
  fontSize: 30,
  fontWeight: 800,
  letterSpacing: 5,
  textTransform: 'uppercase',
});

const FadeIn: React.FC<{delay?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  delay = 0,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 200}});
  return <div style={{opacity: p, transform: `translateY(${(1 - p) * 40}px)`, ...style}}>{children}</div>;
};

const ScaleIn: React.FC<{delay?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  delay = 0,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 14, stiffness: 150, mass: 0.8}});
  const opacity = interpolate(frame - delay, [0, 6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return <div style={{opacity, transform: `scale(${interpolate(p, [0, 1], [0.6, 1])})`, ...style}}>{children}</div>;
};

// Lands from slightly larger: the date's punch.
const PunchIn: React.FC<{delay?: number; children: React.ReactNode}> = ({delay = 0, children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 13, stiffness: 170, mass: 0.7}});
  const opacity = interpolate(frame - delay, [0, 5], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return <div style={{opacity, transform: `scale(${interpolate(p, [0, 1], [1.4, 1])})`}}>{children}</div>;
};

const SlideFrom: React.FC<{delay?: number; from: 'left' | 'right'; children: React.ReactNode}> = ({
  delay = 0,
  from,
  children,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 18, stiffness: 140}});
  const x = (1 - p) * (from === 'left' ? -1100 : 1100);
  return <div style={{transform: `translateX(${x}px)`}}>{children}</div>;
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

// Sections: monogram intro 18%, photo grid 32%, events 22%, message 14%, invitation 14%.
// With no events, the photos get their time.
const plan = (df: number, hasEvents: boolean) => {
  const intro = Math.round(df * 0.18);
  const events = hasEvents ? Math.round(df * 0.22) : 0;
  const photos = Math.round(df * 0.32) + (hasEvents ? 0 : Math.round(df * 0.22));
  const message = Math.round(df * 0.14);
  const finale = df - intro - photos - events - message;
  return {intro, photos, events, message, finale};
};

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

// The shapes slide in from the edges, then turn slowly. They stay in the corners,
// clear of the centred text.
const GeoShapes: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = (delay: number) => spring({frame: frame - delay, fps, config: {damping: 16, stiffness: 120}});
  const turn = frame * 0.25;
  const a = enter(0);
  const b = enter(4);
  const c = enter(8);
  const d = enter(12);
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <div
        style={{
          position: 'absolute',
          top: -110,
          right: -170,
          width: 470,
          height: 470,
          borderRadius: '50%',
          backgroundColor: C.yellow,
          transform: `translate(${(1 - a) * 500}px, ${(1 - a) * -500}px)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -190,
          left: -150,
          width: 500,
          height: 500,
          backgroundColor: C.red,
          transform: `translate(${(1 - b) * -600}px, ${(1 - b) * 600}px) rotate(${18 - turn * 0.5}deg)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 210,
          left: -70,
          width: 170,
          height: 170,
          backgroundColor: C.blue,
          transform: `translateX(${(1 - c) * -300}px) rotate(${turn * 0.6}deg)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 150,
          right: 110,
          width: 56,
          height: 260,
          backgroundColor: C.ink,
          transform: `translateY(${(1 - d) * 600}px) rotate(${-24 + turn * 0.15}deg)`,
        }}
      />
    </AbsoluteFill>
  );
};

export const Poster: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const schedule = (props.schedule ?? []).filter((item) => item?.name?.trim()).slice(0, 5);
  const p = plan(durationInFrames, schedule.length > 0);
  const photos = Array.from(new Set((props.photos ?? []).filter(Boolean))).slice(0, 5);
  const frame = useCurrentFrame();
  const musicVolume = interpolate(
    frame,
    [0, fps, durationInFrames - 2 * fps, durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}
  );
  const {partnerOne, partnerTwo} = props.couple;
  const initials = `${partnerOne.charAt(0)}${partnerTwo.charAt(0)}`.toUpperCase();

  return (
    <AbsoluteFill style={{backgroundColor: C.bg, fontFamily: inter}}>
      {props.musicUrl ? <Audio src={props.musicUrl} volume={musicVolume} /> : null}

      <Sequence durationInFrames={p.intro}>
        <SectionFade duration={p.intro}>
          <Intro partnerOne={partnerOne} partnerTwo={partnerTwo} initials={initials} />
        </SectionFade>
      </Sequence>

      <Sequence from={p.intro} durationInFrames={p.photos}>
        <SectionFade duration={p.photos}>
          <PhotoGrid photos={photos} initials={initials} eventDate={props.eventDate} duration={p.photos} />
        </SectionFade>
      </Sequence>

      {p.events > 0 ? (
        <Sequence from={p.intro + p.photos} durationInFrames={p.events}>
          <SectionFade duration={p.events}>
            <Events schedule={schedule} />
          </SectionFade>
        </Sequence>
      ) : null}

      <Sequence from={p.intro + p.photos + p.events} durationInFrames={p.message}>
        <SectionFade duration={p.message}>
          <Message
            message={props.message?.trim() || 'Two hearts, one bold new chapter.'}
            couple={`${partnerOne} & ${partnerTwo}`}
          />
        </SectionFade>
      </Sequence>

      <Sequence from={p.intro + p.photos + p.events + p.message} durationInFrames={p.finale}>
        <SectionFade duration={p.finale}>
          <Finale eventDate={props.eventDate} venueName={props.venue.name} city={props.venue.city} />
        </SectionFade>
      </Sequence>
    </AbsoluteFill>
  );
};

const Intro: React.FC<{partnerOne: string; partnerTwo: string; initials: string}> = ({
  partnerOne,
  partnerTwo,
  initials,
}) => {
  const size = Math.min(fit(partnerOne, 880, 96, 56), fit(partnerTwo, 880, 96, 56));
  const name = (text: string) => (
    <div
      style={{
        fontFamily: archivo,
        fontSize: size,
        color: C.ink,
        lineHeight: 1.02,
        textTransform: 'uppercase',
        letterSpacing: -1,
        whiteSpace: 'nowrap',
      }}
    >
      {text}
    </div>
  );
  return (
    <AbsoluteFill style={{backgroundColor: C.bg}}>
      <GeoShapes />
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: 80, textAlign: 'center'}}>
        <ScaleIn delay={6}>
          <div
            style={{
              width: 440,
              height: 440,
              borderRadius: '50%',
              backgroundColor: C.ink,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              boxShadow: `20px 20px 0 ${C.red}`,
            }}
          >
            <div style={{fontFamily: archivo, fontSize: initials.length > 2 ? 190 : 240, color: C.bg, lineHeight: 1, letterSpacing: -6}}>
              {initials}
            </div>
          </div>
        </ScaleIn>
        <div style={{marginTop: 64}} />
        <FadeIn delay={18}>{name(partnerOne)}</FadeIn>
        <FadeIn delay={24}>
          <div style={{fontFamily: archivo, fontSize: Math.max(52, Math.round(size * 0.7)), color: C.red, lineHeight: 1.1}}>&amp;</div>
        </FadeIn>
        <FadeIn delay={30}>{name(partnerTwo)}</FadeIn>
        <FadeIn delay={40} style={{marginTop: 40}}>
          <div style={tag(C.redDeep, C.bg)}>You&rsquo;re Invited</div>
        </FadeIn>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// A two-column grid that builds cell by cell: the photos, plus a red monogram block
// and a yellow date block. With an odd number of cells, the first photo spans both columns.
const PhotoGrid: React.FC<{photos: string[]; initials: string; eventDate: string; duration: number}> = ({
  photos,
  initials,
  eventDate,
  duration,
}) => {
  if (photos.length === 0) {
    return (
      <AbsoluteFill style={{backgroundColor: C.yellow, justifyContent: 'center', alignItems: 'center'}}>
        <ScaleIn>
          <div style={{fontFamily: archivo, fontSize: 460, color: C.ink, letterSpacing: -20, lineHeight: 1}}>{initials}</div>
        </ScaleIn>
        <FadeIn delay={14} style={{marginTop: 40}}>
          <DateBlock eventDate={eventDate} width={900} />
        </FadeIn>
      </AbsoluteFill>
    );
  }
  const cells = photos.length + 2;
  const span = cells % 2 === 1;
  const rows = Math.ceil(cells / 2);
  const cellWidth = (1080 - 48 - 20) / 2;
  const items: React.ReactNode[] = [
    ...photos.map((src, i) => (
      <GridCell key={`p${i}`} index={i} span={span && i === 0} duration={duration}>
        <KenBurns src={src} duration={duration} index={i} />
      </GridCell>
    )),
    <GridCell key="mono" index={photos.length} duration={duration}>
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: C.redDeep,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          fontFamily: archivo,
          fontSize: Math.min(220, cellWidth * 0.42),
          color: C.bg,
          letterSpacing: -6,
        }}
      >
        {initials}
      </div>
    </GridCell>,
    <GridCell key="date" index={photos.length + 1} duration={duration}>
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: C.yellow,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
          boxSizing: 'border-box',
        }}
      >
        <DateBlock eventDate={eventDate} width={cellWidth - 48} />
      </div>
    </GridCell>,
  ];
  return (
    <AbsoluteFill style={{padding: 24, backgroundColor: C.ink}}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gridTemplateRows: `repeat(${rows}, 1fr)`,
          gap: 20,
          width: '100%',
          height: '100%',
        }}
      >
        {items}
      </div>
    </AbsoluteFill>
  );
};

const DateBlock: React.FC<{eventDate: string; width: number}> = ({eventDate, width}) => {
  const {main, year} = splitDate(eventDate);
  const size = fit(main, width, 150, 36);
  return (
    <div style={{textAlign: 'center', color: C.ink}}>
      <div style={{fontFamily: inter, fontSize: 26, fontWeight: 800, letterSpacing: 4, textTransform: 'uppercase'}}>
        Save the Date
      </div>
      <div style={{fontFamily: archivo, fontSize: size, lineHeight: 1, marginTop: 12, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>
        {main}
      </div>
      {year ? <div style={{fontFamily: archivo, fontSize: Math.round(size * 0.62), lineHeight: 1.1, color: C.redDeep}}>{year}</div> : null}
    </div>
  );
};

// Each cell wipes open from alternating sides, one after another.
const GridCell: React.FC<{index: number; span?: boolean; duration: number; children: React.ReactNode}> = ({
  index,
  span,
  children,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - 6 - index * 7, fps, config: {damping: 200}, durationInFrames: 22});
  const hidden = (1 - p) * 100;
  const clip =
    index % 4 === 0
      ? `inset(0 ${hidden}% 0 0)`
      : index % 4 === 1
        ? `inset(${hidden}% 0 0 0)`
        : index % 4 === 2
          ? `inset(0 0 0 ${hidden}%)`
          : `inset(0 0 ${hidden}% 0)`;
  return <div style={{overflow: 'hidden', clipPath: clip, gridColumn: span ? 'span 2' : undefined, minHeight: 0}}>{children}</div>;
};

const KenBurns: React.FC<{src: string; duration: number; index: number}> = ({src, duration, index}) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [0, duration], [0, 1], {extrapolateRight: 'clamp'});
  const scale = index % 2 === 0 ? 1.12 - 0.08 * t : 1.04 + 0.08 * t;
  return (
    <Img
      src={src}
      pauseWhenLoading
      style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 30%', transform: `scale(${scale})`}}
    />
  );
};

const CARD_COLORS = [
  {bg: C.yellow, fg: C.ink, num: C.redDeep},
  {bg: C.redDeep, fg: C.bg, num: C.yellow},
  {bg: C.blue, fg: C.bg, num: C.yellow},
];

const Events: React.FC<{schedule: ScheduleItem[]}> = ({schedule}) => (
  <AbsoluteFill style={{backgroundColor: C.ink, padding: '80px 70px', justifyContent: 'center'}}>
    <FadeIn>
      <div style={{fontFamily: archivo, fontSize: 96, color: C.bg, textTransform: 'uppercase', lineHeight: 0.95, letterSpacing: -2}}>
        The
        <br />
        Program
      </div>
    </FadeIn>
    <FadeIn delay={6}>
      <div style={{width: 140, height: 8, backgroundColor: C.red, margin: '30px 0 44px'}} />
    </FadeIn>
    {schedule.map((item, i) => {
      const color = CARD_COLORS[i % CARD_COLORS.length];
      const nameSize = fit(item.name, 560, 60, 38);
      return (
        <SlideFrom key={i} delay={12 + i * 6} from={i % 2 === 0 ? 'left' : 'right'}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 28,
              backgroundColor: color.bg,
              color: color.fg,
              padding: '26px 34px',
              marginBottom: 18,
            }}
          >
            <div style={{fontFamily: archivo, fontSize: 56, color: color.num, width: 84, flexShrink: 0, lineHeight: 1}}>
              {String(i + 1).padStart(2, '0')}
            </div>
            <div style={{flex: 1, minWidth: 0}}>
              <div
                style={{
                  fontFamily: archivo,
                  fontSize: nameSize,
                  lineHeight: 1.02,
                  textTransform: 'uppercase',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {item.name}
              </div>
              {item.venue?.trim() ? (
                <div style={{fontSize: 26, fontWeight: 600, marginTop: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                  {item.venue}
                </div>
              ) : null}
            </div>
            <div style={{fontSize: 34, fontWeight: 800, flexShrink: 0, letterSpacing: 1}}>{item.time}</div>
          </div>
        </SlideFrom>
      );
    })}
  </AbsoluteFill>
);

const Message: React.FC<{message: string; couple: string}> = ({message, couple}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const circle = spring({frame, fps, config: {damping: 18, stiffness: 110}});
  const bar = spring({frame: frame - 6, fps, config: {damping: 18, stiffness: 110}});
  const size = message.length <= 60 ? 70 : message.length <= 120 ? 60 : 48;
  return (
    <AbsoluteFill style={{backgroundColor: C.redDeep, overflow: 'hidden'}}>
      <div
        style={{
          position: 'absolute',
          right: -200,
          bottom: -200,
          width: 620,
          height: 620,
          borderRadius: '50%',
          backgroundColor: C.yellow,
          transform: `translate(${(1 - circle) * 500}px, ${(1 - circle) * 500}px)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 90,
          top: 0,
          width: 22,
          height: 420,
          backgroundColor: C.ink,
          transform: `translateY(${(bar - 1) * 460}px)`,
        }}
      />
      <AbsoluteFill style={{padding: 100, justifyContent: 'center', alignItems: 'center', textAlign: 'center'}}>
        <FadeIn>
          <div style={{fontFamily: playfair, fontSize: 200, color: C.yellow, lineHeight: 0.8, fontWeight: 700}}>&ldquo;</div>
        </FadeIn>
        <FadeIn delay={8}>
          <div
            style={{
              fontFamily: playfair,
              fontSize: size,
              color: C.bg,
              fontStyle: 'italic',
              maxWidth: 860,
              lineHeight: 1.3,
              fontWeight: 600,
              ...balance,
            }}
          >
            {message}
          </div>
        </FadeIn>
        <FadeIn delay={18}>
          <div style={{width: 90, height: 6, backgroundColor: C.yellow, margin: '44px auto 26px'}} />
          <div style={{fontSize: 30, fontWeight: 800, color: C.bg, letterSpacing: 4, textTransform: 'uppercase'}}>{couple}</div>
        </FadeIn>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Finale: React.FC<{eventDate: string; venueName: string; city: string}> = ({eventDate, venueName, city}) => {
  const {weekday, main, year} = splitDate(eventDate);
  const words = main.split(/\s+/).filter(Boolean);
  const mainSize = fit(main, 900, 180, 72);
  const venueSize = venueName.length <= 18 ? 56 : venueName.length <= 30 ? 46 : 38;
  return (
    <AbsoluteFill style={{backgroundColor: C.bg}}>
      <GeoShapes />
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: 80, textAlign: 'center'}}>
        <FadeIn>
          <div style={{fontFamily: archivo, fontSize: 36, color: C.ink, letterSpacing: 8, textTransform: 'uppercase'}}>Save the Date</div>
        </FadeIn>
        {weekday ? (
          <FadeIn delay={6} style={{marginTop: 30}}>
            <div style={tag(C.ink, C.bg)}>{weekday}</div>
          </FadeIn>
        ) : null}
        <div style={{display: 'flex', gap: mainSize * 0.3, marginTop: 26, whiteSpace: 'nowrap'}}>
          {words.map((word, i) => (
            <PunchIn key={i} delay={12 + i * 7}>
              <div
                style={{
                  fontFamily: archivo,
                  fontSize: mainSize,
                  color: C.ink,
                  lineHeight: 1,
                  letterSpacing: -3,
                  textTransform: 'uppercase',
                  textShadow: `8px 8px 0 ${C.red}`,
                }}
              >
                {word}
              </div>
            </PunchIn>
          ))}
        </div>
        {year ? (
          <PunchIn delay={12 + words.length * 7}>
            <div style={{fontFamily: archivo, fontSize: Math.round(mainSize * 0.62), color: C.blue, lineHeight: 1.05, letterSpacing: 4}}>
              {year}
            </div>
          </PunchIn>
        ) : null}
        <FadeIn delay={28 + words.length * 7}>
          {venueName?.trim() ? (
            <div
              style={{
                marginTop: 56,
                fontFamily: archivo,
                fontSize: venueSize,
                color: C.blue,
                textTransform: 'uppercase',
                lineHeight: 1.1,
                maxWidth: 880,
                ...balance,
              }}
            >
              {venueName}
            </div>
          ) : null}
          {city?.trim() ? (
            <div style={{fontSize: 30, fontWeight: 700, color: C.ink, letterSpacing: 6, textTransform: 'uppercase', marginTop: 16}}>
              {city}
            </div>
          ) : null}
        </FadeIn>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
