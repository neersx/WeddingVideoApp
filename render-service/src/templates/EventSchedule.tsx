import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {KineticText} from './motion/kit';
import {ScheduleItem, WeddingProps} from './types';

const libraryStyles = new Set(['haldi', 'mehndi', 'sangeet', 'reception', 'mandap', 'nikah', 'chapel', 'chuppah', 'phulkari', 'sikh', 'garden']);
const eventsPerPage = 4;
export const schedulePageCount = (events: ScheduleItem[]) => events.some(e => e.backgroundStyle) ? events.length : Math.ceil(events.length / eventsPerPage);

type ScheduleProps = {
  events: ScheduleItem[];
  duration: number;
  fallbackStyle?: WeddingProps["scheduleFallback"];
  backgroundUrl?: string;
  gold: string;
  fontFamily: string;
};

const ceremonyName = /\b(wedding|marriage|anand karaj|nikk?ah|pheras?|saptapadi|vivah|shaadi|chuppah)\b/i;
const sideEventName = /\b(reception|rehearsal|welcome|party|dinner|haldi|meh[e]?ndi|sangeet|walima|engagement|cocktail|shower|brunch)\b/i;

export function findMainWeddingEvent(events: ScheduleItem[]) {
  const ceremonies = events.filter(event => !sideEventName.test(event.name));
  return events.find(event => event.isMain)
    ?? ceremonies.find(event => ceremonyName.test(event.name))
    ?? ceremonies.find(event => /\bceremony\b/i.test(event.name));
}

function backgroundFile(style: ScheduleProps['fallbackStyle']) {
  if (style === 'daylight-gurdwara') return staticFile('daylight-gurdwara.jpg');
  if (style === 'midnight-palace') return staticFile('midnight-venue.jpg');
  return style && libraryStyles.has(style) ? staticFile(`wedding-backgrounds/${style}.jpg`) : undefined;
}

const CelebrationPanel: React.FC<{event: ScheduleItem; index?: number; fontFamily: string}> =
  ({event, index, fontFamily}) => {
    const frame = useCurrentFrame();
    const {fps} = useVideoConfig();
    const main = index === undefined;
    const offset = interpolate(frame, [0, Math.max(1, Math.round(.45 * fps))], [100, 0], {
      extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic),
    });
    const transform = main ? undefined : index === 0 ? `translateY(${offset}%)` : `translateX(${index === 1 ? offset : -offset}%)`;
    const src = backgroundFile(event.backgroundStyle) || staticFile('wedding-backgrounds/garden.jpg');
    return <AbsoluteFill style={{transform, backgroundColor: '#192233', color: '#fff9ed', fontFamily}}>
      <Img src={src} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: main ? 'center' : '50% 78%'}} />
      <AbsoluteFill style={{
        background: main ? 'linear-gradient(180deg,rgba(8,15,27,.78),rgba(8,15,27,.59) 43%,transparent 80%)'
          : 'linear-gradient(90deg,rgba(8,15,27,.88),rgba(8,15,27,.69) 53%,rgba(8,15,27,.08))',
        padding: main ? '230px 75px' : '38px 72px', justifyContent: main ? 'flex-start' : 'center',
        alignItems: main ? 'center' : 'flex-start', textAlign: main ? 'center' : 'left',
        borderTop: index && index > 0 ? '2px solid #cabba2' : undefined,
      }}>
        {event.imageUrl && <Img src={event.imageUrl} style={{width: main ? 145 : 92, height: main ? 145 : 92, objectFit: 'contain', marginBottom: 14}} />}
        <KineticText text={event.name} stagger={1} unitStyle={() => ({maxWidth: '100%'})}
          style={{fontSize: main ? 104 : event.name.length > 32 ? 52 : 74, lineHeight: 1.08, overflowWrap: 'anywhere', maxWidth: '100%'}} />
        <div style={{height: 3, width: main ? 170 : 108, background: '#f3cc89', margin: main ? '48px 0' : '17px 0'}} />
        {main ? <>
          {event.time && <KineticText text={event.time} motion="rise" start={Math.round(.13 * fps)} stagger={.035 * fps}
            unitStyle={() => ({maxWidth: '100%'})}
            style={{fontSize: 76, lineHeight: 1.16, color: '#ffe6b6', maxWidth: '100%', overflowWrap: 'anywhere'}} />}
          {event.venue && <KineticText text={event.venue} motion="blur" start={Math.round((event.time ? .36 : .13) * fps)}
            stagger={.12 * fps / Math.max(1, event.venue.trim().split(/\s+/).length)}
            unitStyle={() => ({maxWidth: '100%'})}
            style={{fontSize: event.venue.length > 65 ? 49 : 62, lineHeight: 1.22, marginTop: event.time ? 36 : 0,
              maxWidth: '100%', overflowWrap: 'anywhere', textShadow: '0 2px 8px rgba(0,0,0,.45)'}} />}
        </> : <>
        {event.time && <div style={{font: '38px Arial', lineHeight: 1.25}}>{event.time}</div>}
        {event.venue && <div style={{font: '32px Arial', lineHeight: 1.3, marginTop: 10, overflowWrap: 'anywhere', maxWidth: '100%'}}>{event.venue}</div>}
        </>}
      </AbsoluteFill>
    </AbsoluteFill>;
  };

export const EventSchedule: React.FC<ScheduleProps> = (props) => {
  if (!props.events.some(e => e.backgroundStyle)) return <SchedulePage {...props} />;
  const main = findMainWeddingEvent(props.events);
  const sides = props.events.filter(event => event !== main);
  const mainDuration = main ? (sides.length ? Math.round(props.duration / (1 + sides.length)) : props.duration) : 0;
  // Older saved schedules can contain more than three side events.
  const groups = Math.ceil(sides.length / 3);
  const boundary = (i: number) => mainDuration + Math.round(i * (props.duration - mainDuration) / groups);
  return <AbsoluteFill style={{overflow: 'hidden', background: 'linear-gradient(155deg,#202b38,#53404b)'}}>
    {main && <Sequence durationInFrames={mainDuration}><CelebrationPanel event={main} fontFamily={props.fontFamily} /></Sequence>}
    {Array.from({length: groups}, (_, page) => {
      const events = sides.slice(page * 3, page * 3 + 3);
      const duration = boundary(page + 1) - boundary(page);
      return <Sequence key={page} from={boundary(page)} durationInFrames={duration}>
        {events.map((event, index) => {
          const delay = Math.floor(index * duration / (events.length + 1));
          return <Sequence key={index} from={delay} durationInFrames={duration - delay}>
            <div style={{position: 'absolute', top: `${index * 100 / events.length}%`,
              width: '100%', height: `${100 / events.length}%`, overflow: 'hidden'}}>
              <CelebrationPanel event={event} index={index} fontFamily={props.fontFamily} />
            </div>
          </Sequence>;
        })}
      </Sequence>;
    })}
  </AbsoluteFill>;
};

const SchedulePage: React.FC<ScheduleProps> = ({events, duration, backgroundUrl, fallbackStyle, gold, fontFamily}) => {
  const pages = schedulePageCount(events);
  const [failedUrl, setFailedUrl] = React.useState('');
  const fallback = backgroundFile(fallbackStyle);
  const src = backgroundUrl && backgroundUrl !== failedUrl ? backgroundUrl : fallback;
  return <AbsoluteFill style={{background: 'linear-gradient(145deg, #283446, #41323d 66%, #67534b)', color: '#fff8ec'}}>
    {src && <Img key={src} src={src} onError={src === fallback ? undefined : () => setFailedUrl(src)}
      style={{width: '100%', height: '100%', objectFit: 'cover'}} />}
    <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(5,14,29,.70) 0%, rgba(5,14,29,.62) 58%, rgba(5,14,29,.10) 83%)'}} />
    {Array.from({length: pages}, (_, page) => {
      const from = Math.round(page * duration / pages);
      const end = Math.round((page + 1) * duration / pages);
      const items = events.slice(page * eventsPerPage, (page + 1) * eventsPerPage);
      const dense = items.some(item => item.name.length > 32 || (item.venue?.length ?? 0) > 65);
      return <Sequence key={page} from={from} durationInFrames={end - from}>
        <AbsoluteFill style={{padding: '125px 95px', fontFamily, textShadow: '0 2px 10px #061323'}}>
          <KineticText text="Wedding Celebrations" style={{fontSize: 99, lineHeight: 1.06, color: '#ffe3a6', maxWidth: 760}} />
          <div style={{margin: '70px 0 0 12px', borderLeft: '2px solid ' + gold}}>
            {items.map((event, index) => <div key={index} style={{position: 'relative', paddingLeft: 45,
              marginBottom: index === items.length - 1 ? 0 : dense ? 28 : 48, display: 'flex', alignItems: 'center', gap: 20}}>
              <div style={{position: 'absolute', top: 22, left: -9, borderRadius: '50%', width: 16, height: 16, background: '#f4ce85'}} />
              {event.imageUrl && <Img src={event.imageUrl} style={{width: 110, height: 110, objectFit: 'contain', flexShrink: 0}} />}
              <div style={{minWidth: 0, overflowWrap: 'anywhere'}}>
                <KineticText text={event.name} start={index * 2} stagger={1}
                  style={{fontSize: dense ? 46 : 67, lineHeight: 1.1}} unitStyle={() => ({maxWidth: '100%'})} />
                {event.time && <div style={{font: '34px Arial', marginTop: 10}}>{event.time}</div>}
                {event.venue && <div style={{font: '30px Arial', marginTop: 6}}>{event.venue}</div>}
              </div>
            </div>)}
          </div>
        </AbsoluteFill>
      </Sequence>;
    })}
  </AbsoluteFill>;
};
