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
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {WeddingProps, namedPhotoSlides, sectionPlan} from './types';
import {EventSchedule, findMainWeddingEvent, schedulePageCount} from './EventSchedule';
import {KineticText} from './motion/kit';
import {parseEventDate} from './concepts/shared';

const {fontFamily: playfair} = loadPlayfair();
const {fontFamily: montserrat} = loadMontserrat();

const C = {
  rust: '#C55A36',
  orange: '#E07A5F',
  gold: '#D4AF37',
  yellow: '#F8AB5B',
  bg: '#FFF8F0',
  dark: '#4A2545',
};

const Petals: React.FC = () => {
  const frame = useCurrentFrame();
  const {height, durationInFrames} = useVideoConfig();
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {Array.from({length: 22}).map((_, i) => {
        const x = random(`px${i}`) * 1080;
        const size = 18 + random(`ps${i}`) * 30;
        const speed = 0.6 + random(`pv${i}`) * 0.8;
        const y = ((frame * speed * 3 + random(`py${i}`) * height * 2) % (height + 200)) - 100;
        const rot = frame * (1 + random(`pr${i}`) * 3) + random(`pr2${i}`) * 360;
        const color = [C.gold, C.yellow, C.orange][i % 3];
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: size,
              height: size * 0.6,
              borderRadius: '50% 0 50% 0',
              backgroundColor: color,
              opacity: 0.35 + random(`po${i}`) * 0.3,
              transform: `rotate(${rot}deg)`,
            }}
          />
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
  return (
    <div style={{opacity: p, transform: `translateY(${(1 - p) * 60}px)`, ...style}}>{children}</div>
  );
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

const Center: React.FC<{children: React.ReactNode}> = ({children}) => (
  <AbsoluteFill
    style={{justifyContent: 'center', alignItems: 'center', padding: 90, textAlign: 'center'}}
  >
    {children}
  </AbsoluteFill>
);

const champagnePaper = 'radial-gradient(ellipse at 0% 0%, #D7846370, transparent 55%), radial-gradient(ellipse at 100% 100%, #D88D6880, transparent 54%), #FFF8F0';

const SaveTheDate: React.FC<{date: string; time?: string; venue: WeddingProps['venue']}> = ({date, time, venue}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const progress = frame / Math.max(1, durationInFrames - 1);
  const reveal = (from: number, to: number) => interpolate(progress, [from, to], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: t => 1 - (1 - t) ** 3,
  });
  const rise = (value: number): React.CSSProperties => ({opacity: value, transform: `translateY(${(1 - value) * 35}px)`});
  const parsed = /^(?:\d{4}-\d{2}-\d{2}|[A-Za-z]+ \d{1,2},? \d{4}|\d{1,2} [A-Za-z]+ \d{4})$/.test(date.trim())
    ? parseEventDate(/^\d/.test(date.trim()) && date.includes('-') ? date.trim() : `${date.trim()} UTC`) : null;
  const draw = reveal(0, .38);
  const glint = reveal(.24, .8);
  const hasDetails = time || venue.name || venue.city;

  return <AbsoluteFill style={{background: champagnePaper, overflow: 'hidden', color: C.dark}}>
    <svg aria-hidden viewBox="0 0 1080 1920" style={{position: 'absolute', width: '100%', height: '100%'}} fill="none">
      <rect x="45" y="45" width="990" height="1830" stroke="#A56A41" strokeWidth="3"
        pathLength="1" strokeDasharray={`${draw} 1`} />
      <rect x="58" y="58" width="964" height="1804" stroke="#C0966C" strokeWidth="1.5"
        pathLength="1" strokeDasharray={`${reveal(.05, .48)} 1`} />
      <rect x="45" y="45" width="990" height="1830" stroke="#FFF1B5" strokeWidth="6"
        pathLength="1" strokeDasharray=".045 .955" strokeDashoffset={-glint} opacity={Math.sin(Math.PI * glint)} />
    </svg>
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', padding: '140px 100px', textAlign: 'center'}}>
      <div style={{...rise(reveal(.03, .22)), fontFamily: montserrat, letterSpacing: 9, fontSize: 35,
        fontWeight: 700, textTransform: 'uppercase', color: '#793F32'}}>Save the Date</div>
      <div style={{width: 145, height: 2, margin: '52px 0 40px', backgroundColor: '#A56A41',
        transform: `scaleX(${reveal(.08, .3)})`}} />
      {parsed ? <>
        <div style={{...rise(reveal(.12, .34)), font: `italic 88px ${playfair}`, lineHeight: 1.13}}>
          {parsed.toLocaleDateString('en-US', {month: 'long', timeZone: 'UTC'})}
        </div>
        <div style={{...rise(reveal(.2, .44)), fontFamily: playfair, fontWeight: 700, fontSize: 370, lineHeight: 1.04}}>
          {parsed.getUTCDate()}
        </div>
        <div style={{...rise(reveal(.32, .5)), fontFamily: playfair, fontSize: 85, letterSpacing: 13, lineHeight: 1.15}}>
          {parsed.getUTCFullYear()}
        </div>
      </> : <div style={{...rise(reveal(.15, .46)), width: '100%', overflowWrap: 'anywhere',
        fontFamily: playfair, fontSize: date.length > 27 ? 84 : 110, fontWeight: 700}}>{date}</div>}
      {hasDetails && <div style={{...rise(reveal(.43, .64)), marginTop: 55, maxWidth: '100%', overflowWrap: 'anywhere',
        color: '#663F36', fontFamily: montserrat, fontSize: 31, fontWeight: 600, lineHeight: 1.4}}>
        {time && <div>{time}</div>}
        {venue.name && <div>{venue.name}</div>}
        {venue.city && <div>{venue.city}</div>}
      </div>}
    </AbsoluteFill>
  </AbsoluteFill>;
};

const ChampagneFoil: React.FC<{cover?: string; names: string; message: string; intro: number; messageDuration: number}> =
  ({cover, names, message, intro, messageDuration}) => {
    const frame = useCurrentFrame();
    const motion = (from: number, to: number) => interpolate(frame, [from, to], [0, 1], {
      extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: t => t * t * (3 - 2 * t),
    });
    const draw = motion(0, intro * .42);
    const wipe = motion(intro * .82, intro + messageDuration * .22);
    const reveal = motion(intro + messageDuration * .04, intro + messageDuration * .38);
    const foil = `linear-gradient(110deg, #9A6136 0%, #C6935B 38%, #FFF1B5 49%, #BD8753 57%, #A2683F 100%)`;
    return <AbsoluteFill style={{overflow: 'hidden', background: champagnePaper}}>
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: '150px 112px 170px', textAlign: 'center'}}>
        {cover && <div style={{width: '100%', height: 1080, border: '3px solid #BA8C58', borderRadius: 28,
          overflow: 'hidden', backgroundColor: '#F2E2D2', boxShadow: '0 18px 55px #683C3630'}}>
          <Img src={cover} pauseWhenLoading style={{width: '100%', height: '100%', objectFit: 'contain', display: 'block'}} />
        </div>}
        <KineticText text={names} motion="rise" stagger={2} unitStyle={() => ({maxWidth: '100%'})}
          style={{maxWidth: '100%', marginTop: cover ? 64 : 0, fontFamily: playfair, fontWeight: 700,
            fontSize: names.length > 40 ? 82 : 118, lineHeight: 1.12, color: C.dark, overflowWrap: 'anywhere'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{clipPath: `inset(0 ${(1 - wipe) * 100}% 0 0)`, background: champagnePaper,
        alignItems: 'center', justifyContent: 'center', padding: '152px 138px', textAlign: 'center'}}>
        <div style={{opacity: reveal, transform: `translateY(${(1 - reveal) * 30}px)`, maxWidth: '100%'}}>
          <div style={{height: 2, width: 160, margin: '0 auto 55px', background: foil}} />
          <div style={{fontFamily: playfair, color: C.dark, fontSize: message.length > 160 ? 54 : message.length > 92 ? 70 : 85,
            fontWeight: 700, lineHeight: 1.17, overflowWrap: 'anywhere'}}>{message}</div>
          <div style={{height: 2, width: 160, margin: '55px auto 0', background: foil}} />
        </div>
      </AbsoluteFill>
      <div style={{position: 'absolute', inset: 42, border: '2px solid #B07B52', pointerEvents: 'none',
        clipPath: `inset(0 ${(1 - draw) * 100}% 0 0)`}} />
      <div style={{position: 'absolute', inset: 52, border: '1px solid #BB8D63', pointerEvents: 'none'}} />
      <div style={{position: 'absolute', top: 42, bottom: 42, left: `calc(42px + (100% - 84px) * ${wipe})`, width: 3,
        opacity: Math.sin(wipe * Math.PI), background: 'linear-gradient(#FFF1B5 0 6%, transparent 10% 90%, #FFF1B5 94%)',
        pointerEvents: 'none'}} />
    </AbsoluteFill>;
  };

export const Marigold: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const plan = sectionPlan(durationInFrames);
  const photos = (props.photos ?? []).slice(0, 4);
  const slides = namedPhotoSlides(props).filter(slide => photos.includes(slide.src));
  const gallery = photos.map(src => ({src, name: slides.find(slide => slide.src === src)?.name ?? ''}));
  const cover = photos.find(src => !slides.some(slide => slide.src === src));
  const message = props.message || 'Two hearts, one beautiful journey.';
  if (slides.length) {
    const extra = Math.min(Math.round(plan.message * .55), Math.max(0, Math.round(slides.length * 1.8 * fps) - plan.photos));
    plan.message -= extra;
    plan.photos += extra;
  }
  const schedule = (props.schedule ?? []).filter(event => event.name.trim());
  const main = findMainWeddingEvent(schedule);
  const additionalEvents = schedule.filter(event => event !== main);
  const aiSchedule = props.tags?.includes('ai') ? schedule : [];
  const showSchedule = aiSchedule.length > 0 || additionalEvents.length > 0;
  const pages = schedulePageCount(aiSchedule);
  if (!showSchedule) {
    const extraMessage = Math.round(plan.schedule * .55);
    plan.message += extraMessage;
    plan.finale += plan.schedule - extraMessage;
    plan.schedule = 0;
  }
  if (pages) {
    const extra = Math.min(Math.round(plan.message * .55), Math.max(0, Math.round(pages * 3 * fps) - plan.schedule));
    plan.message -= extra;
    plan.schedule += extra;
  }
  if (pages > 1 && schedule.some(event => event.backgroundStyle)) {
    const target = Math.min(Math.round(durationInFrames * .62), pages * 3 * fps);
    for (const section of ['message', 'photos', 'intro', 'finale'] as const) {
      const minimum = section === 'photos' && slides.length ? slides.length * fps : Math.round(1.5 * fps);
      const transfer = Math.min(Math.max(0, target - plan.schedule), Math.max(0, plan[section] - minimum));
      plan[section] -= transfer;
      plan.schedule += transfer;
    }
  }
  const frame = useCurrentFrame();
  const musicVolume = interpolate(
    frame,
    [0, fps, durationInFrames - 2 * fps, durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}
  );

  return (
    <AbsoluteFill style={{backgroundColor: C.bg, fontFamily: montserrat}}>
      {props.musicUrl ? <Audio src={props.musicUrl} volume={musicVolume} /> : null}
      <Petals />

      <Sequence durationInFrames={plan.intro + plan.message}>
        <ChampagneFoil cover={cover} names={`${props.couple.partnerOne} & ${props.couple.partnerTwo}`}
          message={message} intro={plan.intro} messageDuration={plan.message} />
      </Sequence>

      <Sequence from={plan.intro + plan.message} durationInFrames={plan.photos}>
        {photos.length === 0 ? <SectionFade duration={plan.photos}>
            <Center>
              <FadeUp>
                <div style={{fontFamily: playfair, fontSize: 200, color: C.gold}}>
                  {props.couple.partnerOne.charAt(0)}
                  <span style={{color: C.rust}}> · </span>
                  {props.couple.partnerTwo.charAt(0)}
                </div>
              </FadeUp>
            </Center>
        </SectionFade> : <PhotoSlideshow photos={gallery} duration={plan.photos} />}
      </Sequence>

      {showSchedule && <Sequence from={plan.intro + plan.message + plan.photos} durationInFrames={plan.schedule}>
        {pages ? <EventSchedule events={main && !additionalEvents.length ? [{...main, isMain: true,
          backgroundStyle: main.backgroundStyle || props.scheduleFallback || 'garden'}] : aiSchedule} duration={plan.schedule} fontFamily={playfair}
          fallbackStyle={props.scheduleFallback} backgroundUrl={props.scheduleBackdropUrl} gold={C.gold} /> : <SectionFade duration={plan.schedule}>
          <Center>
            <FadeUp>
              <div style={{fontSize: 34, letterSpacing: 12, textTransform: 'uppercase', color: C.rust, marginBottom: 60}}>
                Celebrations
              </div>
            </FadeUp>
            {additionalEvents.map((item, i) => (
              <FadeUp key={i} delay={8 + i * 8}>
                <div style={{display: 'flex', alignItems: 'baseline', gap: 40, margin: '28px 0'}}>
                  <span style={{fontFamily: playfair, fontSize: 72, color: C.dark, fontWeight: 600}}>{item.name}</span>
                  <span style={{fontSize: 40, color: C.orange, letterSpacing: 3}}>{item.time}</span>
                </div>
              </FadeUp>
            ))}
          </Center>
        </SectionFade>}
      </Sequence>}

      <Sequence from={durationInFrames - plan.finale} durationInFrames={plan.finale}>
        <SaveTheDate date={props.eventDate || main?.time || ''} venue={props.venue}
          time={props.eventDate && main?.time !== props.eventDate && !aiSchedule.length ? main?.time : undefined} />
      </Sequence>
    </AbsoluteFill>
  );
};

const PhotoSlideshow: React.FC<{photos: {src: string; name: string}[]; duration: number}> = ({photos, duration}) => {
  const per = Math.floor(duration / photos.length);
  return (
    <AbsoluteFill>
      {photos.map(({src, name}, i) => {
        const length = i === photos.length - 1 ? duration - i * per : per;
        return <Sequence key={src} from={i * per} durationInFrames={length}>
          <GalleryPhoto src={src} name={name} duration={length} index={i} />
        </Sequence>;
      })}
    </AbsoluteFill>
  );
};

const GalleryPhoto: React.FC<{src: string; name: string; duration: number; index: number}> = ({src, name, duration, index}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const settle = interpolate(frame, [0, Math.max(1, Math.min(12, duration - 1))], [1, 0], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', transform: `translateX(${settle * (index % 2 ? -24 : 24)}px)`}}>
      <div
        style={{
          width: 840,
          height: 1200,
          overflow: 'hidden',
          borderRadius: 24,
          backgroundColor: '#F2E2D2',
          border: `6px solid ${C.gold}`,
          boxShadow: '0 40px 80px rgba(74,37,69,0.25)',
        }}
      >
        <Img
          src={src}
          pauseWhenLoading
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
          }}
        />
      </div>
      {name && <KineticText
        text={name}
        start={Math.round(Math.min(fps * 0.12, duration * 0.08))}
        stagger={Math.round(Math.min(fps * 0.055, duration * 0.035))}
        motion="rise"
        style={{marginTop: 44, maxWidth: 870, textAlign: 'center', fontFamily: playfair,
          fontSize: 76, lineHeight: 1.1, overflowWrap: 'anywhere', color: C.dark}}
        unitStyle={() => ({maxWidth: '100%'})}
      />}
    </AbsoluteFill>
  );
};
