import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {WeddingProps, namedPhotoSlides, sectionPlan} from './types';
import {EventSchedule, findMainWeddingEvent, schedulePageCount} from './EventSchedule';
import {KineticText} from './motion/kit';
import {parseEventDate} from './concepts/shared';
import {
  ARCH, ArchGarland, ArchPhoto, Diya, Frame, IVORY, MarigoldDefs, MarigoldDivider, PALETTE, Petals, Head,
  devanagari, montserrat, playfair,
} from './marigold/decor';

const DEFAULT_BLESSING = '॥ शुभ विवाह ॥';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** "June 12, 2027", "2027-06-12" and "12 June 2027" parse, with or without a leading weekday; anything else is shown as typed. */
export const parseDate = (date: string) => {
  const d = date.trim().replace(/^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/i, '');
  return /^(?:\d{4}-\d{2}-\d{2}|[A-Za-z]+ \d{1,2},? \d{4}|\d{1,2} [A-Za-z]+ \d{4})$/.test(d)
    ? parseEventDate(/^\d/.test(d) && d.includes('-') ? d : `${d} UTC`) : null;
};

const longDate = (date: string) => {
  const parsed = parseDate(date);
  return parsed ? parsed.toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}) : date.trim();
};

const FadeUp: React.FC<{delay?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({delay = 0, children, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 200}});
  return <div style={{opacity: p, transform: `translateY(${(1 - p) * 50}px)`, ...style}}>{children}</div>;
};

const SectionFade: React.FC<{duration: number; children: React.ReactNode}> = ({duration, children}) => {
  const frame = useCurrentFrame();
  const edge = Math.max(1, Math.min(12, Math.floor(duration / 2) - 1));
  const opacity = interpolate(frame, [0, edge, duration - edge, duration], [0, 1, 1, 0], clamp);
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

const Eyebrow: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = PALETTE.rustText}) => (
  <div style={{fontFamily: montserrat, fontSize: 30, letterSpacing: 6, textTransform: 'uppercase', fontWeight: 700, color}}>{children}</div>
);

/** Opening: blessing line, names, date and place. */
const Names: React.FC<{one: string; two: string; date: string; place: string; blessing: string}> = ({one, two, date, place, blessing}) => {
  const widest = Math.max(one.length, two.length, 1);
  const size = Math.max(64, Math.min(160, Math.floor(740 / (widest * 0.62))));
  const nameStyle: React.CSSProperties = {maxWidth: 760, fontFamily: playfair, fontWeight: 700, fontSize: size, lineHeight: 1.04, color: PALETTE.ink, overflowWrap: 'anywhere'};
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '200px 150px 140px'}}>
      <FadeUp delay={6}>
        {blessing && <div style={{fontFamily: devanagari, fontSize: 62, color: PALETTE.rust, marginBottom: 26}}>{blessing}</div>}
        <Eyebrow color={PALETTE.warm}>The wedding of</Eyebrow>
      </FadeUp>
      <div style={{marginTop: 70}}>
        <KineticText text={one} motion="rise" start={10} stagger={3} style={nameStyle} />
        <FadeUp delay={22}><div style={{fontFamily: playfair, fontStyle: 'italic', fontSize: Math.max(56, Math.round(size * 0.62)), color: PALETTE.orange, margin: '10px 0 6px'}}>&amp;</div></FadeUp>
        <KineticText text={two} motion="rise" start={26} stagger={3} style={nameStyle} />
      </div>
      <FadeUp delay={44} style={{marginTop: 64}}>
        <MarigoldDivider />
        {date && <div style={{fontFamily: montserrat, fontSize: 36, letterSpacing: 9, fontWeight: 600, color: PALETTE.warm, marginTop: 30, textTransform: 'uppercase'}}>{longDate(date)}</div>}
        {place && <div style={{fontFamily: montserrat, fontSize: 33, fontWeight: 500, color: PALETTE.warm, marginTop: 18}}>{place}</div>}
      </FadeUp>
    </AbsoluteFill>
  );
};

/** The invitation text. */
const Message: React.FC<{message: string}> = ({message}) => {
  const size = message.length > 160 ? 56 : message.length > 92 ? 68 : 82;
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '200px 170px 140px'}}>
      <FadeUp delay={4}><Eyebrow>You are invited</Eyebrow></FadeUp>
      <FadeUp delay={12} style={{margin: '56px 0'}}><MarigoldDivider width={300} /></FadeUp>
      <FadeUp delay={18}>
        <div style={{fontFamily: playfair, fontStyle: 'italic', fontWeight: 600, fontSize: size, lineHeight: 1.22, color: PALETTE.ink, overflowWrap: 'anywhere', maxWidth: 740}}>{message}</div>
      </FadeUp>
      <FadeUp delay={30} style={{marginTop: 56}}><MarigoldDivider width={300} /></FadeUp>
    </AbsoluteFill>
  );
};

/** Closing date card: big date, venue and a row of diyas that light one by one. */
const SaveTheDate: React.FC<{date: string; time?: string; venue: WeddingProps['venue']}> = ({date, time, venue}) => {
  const frame = useCurrentFrame();
  const {durationInFrames, fps} = useVideoConfig();
  // Timed in seconds (the whole reveal takes ~2s), squeezed only when the finale is shorter than that.
  const pace = Math.min(1, (durationInFrames * 0.7) / (2 * fps));
  const at = (seconds: number) => seconds * fps * pace;
  const reveal = (from: number, to: number) => interpolate(frame, [at(from), at(to)], [0, 1], {...clamp, easing: t => 1 - (1 - t) ** 3});
  const rise = (value: number): React.CSSProperties => ({opacity: value, transform: `translateY(${(1 - value) * 35}px)`});
  const parsed = parseDate(date);
  const hasDetails = time || venue.name || venue.city;
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'flex-start', textAlign: 'center', padding: '330px 100px 0'}}>
      <div style={rise(reveal(0.05, 0.6))}><Eyebrow>Save the date</Eyebrow></div>
      {parsed ? <>
        <div style={{...rise(reveal(0.25, 0.85)), marginTop: 36, fontFamily: playfair, fontStyle: 'italic', fontSize: 102, color: PALETTE.ink, lineHeight: 1.1}}>
          {parsed.toLocaleDateString('en-US', {month: 'long', timeZone: 'UTC'})}
        </div>
        <div style={{...rise(reveal(0.45, 1.1)), fontFamily: playfair, fontWeight: 700, fontSize: 440, lineHeight: 1, color: PALETTE.rust}}>{parsed.getUTCDate()}</div>
        <div style={{...rise(reveal(0.75, 1.3)), fontFamily: playfair, fontSize: 80, letterSpacing: 24, color: PALETTE.ink, marginTop: 4}}>{parsed.getUTCFullYear()}</div>
      </> : <div style={{...rise(reveal(0.4, 1.1)), marginTop: 60, width: '100%', overflowWrap: 'anywhere', fontFamily: playfair, fontWeight: 700, fontSize: date.length > 27 ? 84 : 110, color: PALETTE.ink}}>{date}</div>}
      {hasDetails && <div style={{...rise(reveal(1.2, 1.8)), marginTop: 60, maxWidth: '100%', overflowWrap: 'anywhere', fontFamily: montserrat, fontSize: 34, fontWeight: 600, lineHeight: 1.45, color: PALETTE.ink}}>
        {time && <div>{time}</div>}
        {venue.name && <div style={{color: PALETTE.warm}}>{venue.name}</div>}
        {venue.city && <div style={{color: PALETTE.warm, fontWeight: 500}}>{venue.city}</div>}
      </div>}
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <rect y={1650} width={1080} height={270} fill="#F3DFBE" opacity={0.6} />
        {[180, 360, 540, 720, 900].map((x, i) => (
          <Diya key={x} x={x} y={1790 + (i % 2) * 14} size={150} delay={Math.round(at(1 + i * 0.2))} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/** Celebrations list for plain (non-AI) schedules: one marigold per row. */
const Celebrations: React.FC<{events: {name: string; time: string; venue?: string}[]}> = ({events}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const shown = events.slice(0, 7);
  const scale = shown.length > 5 ? 0.82 : 1;
  const tones = ['O', 'Y', 'R', 'O', 'Y', 'R', 'O'] as const;
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: '200px 150px 140px'}}>
      <FadeUp><Eyebrow>The celebrations</Eyebrow></FadeUp>
      <FadeUp delay={6} style={{marginBottom: 40}}>
        <div style={{fontFamily: playfair, fontStyle: 'italic', fontSize: 92, color: PALETTE.ink, marginTop: 16, textAlign: 'center'}}>Join us in joy</div>
      </FadeUp>
      <div style={{width: '100%'}}>
        {shown.map((item, i) => {
          const bloom = spring({frame: frame - 14 - i * 8, fps, config: {damping: 11, stiffness: 120}});
          return (
            <FadeUp key={i} delay={12 + i * 8}>
              <div style={{display: 'flex', alignItems: 'center', gap: 36, padding: `${34 * scale}px 6px`, borderBottom: '3px dashed #D9A77A'}}>
                <svg width={72} height={72} viewBox="0 0 72 72" style={{transform: `scale(${bloom}) rotate(${(1 - bloom) * -90}deg)`, flexShrink: 0}}>
                  <Head x={36} y={36} size={66} tone={tones[i]} />
                </svg>
                <div style={{flex: 1, textAlign: 'left', minWidth: 0}}>
                  <div style={{fontFamily: playfair, fontWeight: 600, fontSize: 70 * scale, color: PALETTE.ink, lineHeight: 1.1, overflowWrap: 'anywhere'}}>{item.name}</div>
                  {item.venue && <div style={{fontFamily: montserrat, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', fontWeight: 500, color: PALETTE.warm, marginTop: 6}}>{item.venue}</div>}
                </div>
                <div style={{fontFamily: montserrat, fontWeight: 600, fontSize: 38 * scale, color: PALETTE.rustText, whiteSpace: 'nowrap'}}>{item.time}</div>
              </div>
            </FadeUp>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const Marigold: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const plan = sectionPlan(durationInFrames);
  const photos = (props.photos ?? []).slice(0, 4);
  const slides = namedPhotoSlides(props).filter(slide => photos.includes(slide.src));
  const gallery = photos.map(src => ({src, name: slides.find(slide => slide.src === src)?.name ?? ''}));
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
    clamp
  );
  const scheduleFrom = plan.intro + plan.message + plan.photos;
  // The toran and garlands step aside for the AI schedule pages, which bring their own backdrops.
  const hide = pages && showSchedule
    ? interpolate(frame, [scheduleFrom - 8, scheduleFrom, scheduleFrom + plan.schedule, scheduleFrom + plan.schedule + 8], [0, 1, 1, 0], clamp)
    : 0;
  const one = props.couple.partnerOne;
  const two = props.couple.partnerTwo;
  const blessing = typeof props.fields?.blessing === 'string' ? props.fields.blessing.trim() : DEFAULT_BLESSING;
  const place = [props.venue.name, props.venue.city].filter(Boolean).join(', ');

  return (
    <AbsoluteFill style={{background: IVORY, fontFamily: montserrat}}>
      <MarigoldDefs />
      {props.musicUrl ? <Audio src={props.musicUrl} volume={musicVolume} /> : null}

      <Sequence durationInFrames={plan.intro}>
        <SectionFade duration={plan.intro}>
          <Names one={one} two={two} date={props.eventDate} place={place} blessing={blessing} />
        </SectionFade>
      </Sequence>

      <Sequence from={plan.intro} durationInFrames={plan.message}>
        <SectionFade duration={plan.message}>
          <Message message={message} />
        </SectionFade>
      </Sequence>

      <Sequence from={plan.intro + plan.message} durationInFrames={plan.photos}>
        {photos.length === 0
          ? <SectionFade duration={plan.photos}><Monogram one={one} two={two} /></SectionFade>
          : <PhotoSlideshow photos={gallery} duration={plan.photos} fallbackName={`${one} & ${two}`} date={props.eventDate} />}
      </Sequence>

      {showSchedule && <Sequence from={scheduleFrom} durationInFrames={plan.schedule}>
        {pages ? <EventSchedule events={main && !additionalEvents.length ? [{...main, isMain: true,
          backgroundStyle: main.backgroundStyle || props.scheduleFallback || 'garden'}] : aiSchedule} duration={plan.schedule} fontFamily={playfair}
          fallbackStyle={props.scheduleFallback} backgroundUrl={props.scheduleBackdropUrl} gold={PALETTE.gold} /> : <SectionFade duration={plan.schedule}>
          <Celebrations events={additionalEvents} />
        </SectionFade>}
      </Sequence>}

      <Sequence from={durationInFrames - plan.finale} durationInFrames={plan.finale}>
        <SaveTheDate date={props.eventDate || main?.time || ''} venue={props.venue}
          time={props.eventDate && main?.time !== props.eventDate && !aiSchedule.length ? main?.time : undefined} />
      </Sequence>

      <Frame hide={hide} />
      <Petals count={hide > 0.5 ? 0 : 14} />
    </AbsoluteFill>
  );
};

const PhotoSlideshow: React.FC<{photos: {src: string; name: string}[]; duration: number; fallbackName: string; date: string}> = ({photos, duration, fallbackName, date}) => {
  const per = Math.floor(duration / photos.length);
  // The couple's names already open and close the video: say them once here, not on every photo.
  const firstUnnamed = photos.findIndex(photo => !photo.name);
  return (
    <AbsoluteFill>
      {photos.map(({src, name}, i) => {
        const length = i === photos.length - 1 ? duration - i * per : per;
        return <Sequence key={src} from={i * per} durationInFrames={length}>
          <GalleryPhoto src={src} name={name || (i === firstUnnamed ? fallbackName : '')} date={!name && i === firstUnnamed ? date : ''} duration={length} index={i} />
        </Sequence>;
      })}
    </AbsoluteFill>
  );
};

const GalleryPhoto: React.FC<{src: string; name: string; date: string; duration: number; index: number}> = ({src, name, date, duration, index}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const settle = interpolate(frame, [0, Math.max(1, Math.min(14, duration - 1))], [1, 0], {...clamp});
  const edge = Math.max(1, Math.min(10, Math.floor(duration / 3)));
  const fade = interpolate(frame, [0, edge, duration - edge, duration], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{opacity: fade}}>
      <div style={{transform: `translateX(${settle * (index % 2 ? -40 : 40)}px)`}}>
        <ArchPhoto src={src} zoom={frame * 0.0007} />
        <ArchGarland />
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 1400, textAlign: 'center', padding: '0 120px'}}>
        {name ? <KineticText text={name} start={Math.round(Math.min(fps * 0.12, duration * 0.08))}
          stagger={Math.round(Math.min(fps * 0.055, duration * 0.035))} motion="rise"
          style={{fontFamily: playfair, fontStyle: 'italic', fontWeight: 600, fontSize: name.length > 28 ? 62 : 82, lineHeight: 1.1, color: PALETTE.ink, overflowWrap: 'anywhere'}}
          unitStyle={() => ({maxWidth: '100%'})} /> : <FadeUp delay={8}><MarigoldDivider /></FadeUp>}
        {date && <div style={{fontFamily: montserrat, fontSize: 30, letterSpacing: 6, fontWeight: 600, color: PALETTE.rustText, marginTop: 22, textTransform: 'uppercase'}}>{longDate(date)}</div>}
      </div>
    </AbsoluteFill>
  );
};

/** No photos uploaded: the couple's initials in the arch. */
const Monogram: React.FC<{one: string; two: string}> = ({one, two}) => (
  <AbsoluteFill>
    <ArchPhoto>
      <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 60%, #FFF9EE, #F3DFBE)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: playfair, fontWeight: 700, fontSize: 230, color: PALETTE.ink}}>
        {one.charAt(0)}<span style={{color: PALETTE.orange, fontStyle: 'italic', fontWeight: 400, fontSize: 150, margin: '0 18px'}}>&amp;</span>{two.charAt(0)}
      </div>
    </ArchPhoto>
    <ArchGarland />
  </AbsoluteFill>
);
