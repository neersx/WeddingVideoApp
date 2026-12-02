import React from 'react';
import {AbsoluteFill, Img, Sequence} from 'remotion';
import {KineticText, MotionCaption} from './motion/kit';
import {ScheduleItem} from './types';

const eventsPerPage = 4;
export const schedulePageCount = (events: ScheduleItem[]) => Math.ceil(events.length / eventsPerPage);

export const EventSchedule: React.FC<{
  events: ScheduleItem[];
  duration: number;
  colors: {paper: string; ink: string; accent: string; rule: string};
  fontFamily: string;
}> = ({events, duration, colors, fontFamily}) => {
  const pages = schedulePageCount(events);
  return <>
    {Array.from({length: pages}, (_, page) => {
      const from = Math.round(page * duration / pages);
      const end = Math.round((page + 1) * duration / pages);
      return <Sequence key={page} from={from} durationInFrames={end - from}>
        <AbsoluteFill style={{justifyContent: 'center', padding: '110px 90px'}}>
          <div style={{padding: '62px 55px', background: colors.paper, border: `2px solid ${colors.rule}`}}>
            <MotionCaption text="Wedding celebrations" color={colors.accent} rule={colors.rule} fontFamily="Arial" size={24} />
            <div style={{display: 'grid', gap: 34, marginTop: 46}}>
              {events.slice(page * eventsPerPage, (page + 1) * eventsPerPage).map((event, index) => (
                <div key={index} style={{display: 'flex', alignItems: 'center', gap: 26, borderTop: index ? `1px solid ${colors.rule}` : undefined, paddingTop: index ? 26 : 0}}>
                  {event.imageUrl && <Img src={event.imageUrl} style={{width: 126, height: 126, objectFit: 'contain', flexShrink: 0}} />}
                  <div style={{minWidth: 0, overflowWrap: 'anywhere'}}>
                    <KineticText text={event.name} start={index * 2} stagger={1}
                      style={{fontFamily, color: colors.ink, fontSize: 58, lineHeight: 1.05}}
                      unitStyle={() => ({maxWidth: '100%'})} />
                    {event.time && <div style={{font: '30px Arial', color: colors.accent, marginTop: 13, lineHeight: 1.2}}>{event.time}</div>}
                    {event.venue && <div style={{font: '27px Arial', color: colors.ink, marginTop: 8, lineHeight: 1.2}}>{event.venue}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </AbsoluteFill>
      </Sequence>;
    })}
  </>;
};
