// Circle the Date — "The Wedding Times", a newspaper save-the-date.
// Front page: blackletter masthead, the wedding date as the dateline, a
// headline and a halftone engagement photo that develops from dots. Then the
// society page's calendar with the date circled in red marker, a "Where &
// When" details page (20 s and longer), and an EXTRA! EXTRA! front page that
// spins in for the finale. Photos are optional: without one the front page
// carries a typographic SAVE THE DATE block instead.
import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {loadFont as loadOldStandard} from '@remotion/google-fonts/OldStandardTT';
import {loadFont as loadBlackletter} from '@remotion/google-fonts/UnifrakturMaguntia';
import {loadFont as loadMarker} from '@remotion/google-fonts/PermanentMarker';
import {WeddingProps} from '../types';
import {useBeat, staggerFor} from '../motion/rhythm';
import {KineticText, LightLeak, Scene, musicVolume} from '../motion/kit';
import {parseEventDate} from './shared';

const {fontFamily: serif} = loadPlayfair();
const {fontFamily: news} = loadOldStandard();
const {fontFamily: blackletter} = loadBlackletter();
const {fontFamily: marker} = loadMarker();

const C = {paper: '#F2ECDF', ink: '#1E1A16', soft: '#3A332D', red: '#D7262E', night: '#1E1A16'};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// ───────────────────────────── helpers ─────────────────────────────

const longDate = (d: Date | null, fallback: string) =>
  d ? d.toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}) : fallback;
const dotDate = (d: Date | null, fallback: string) =>
  d ? [d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).concat(String(d.getFullYear())).join(' · ') : fallback;
const place = (props: WeddingProps) => [props.venue.name, props.venue.city].filter(Boolean).join(', ');
const season = (d: Date | null) => (d ? ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][d.getMonth()] : 'season');

/** Paper grain: one SVG noise layer, multiplied over the page. */
const Grain: React.FC = () => (
  <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, mixBlendMode: 'multiply', opacity: 0.4, pointerEvents: 'none'}}>
    <filter id="wtGrain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={4} /><feColorMatrix values="0 0 0 0 .4  0 0 0 0 .3  0 0 0 0 .2  0 0 0 .3 0" /></filter>
    <rect width={1080} height={1920} filter="url(#wtGrain)" />
  </svg>
);

const Rule: React.FC<{top: number; double?: boolean; inset?: number; grow?: number}> = ({top, double, inset = 54, grow = 1}) => (
  <div style={{position: 'absolute', left: inset, right: inset, top, borderTop: double ? `9px double ${C.ink}` : `3px solid ${C.ink}`, transform: `scaleX(${grow})`}} />
);

const Paper: React.FC<{children: React.ReactNode}> = ({children}) => (
  <AbsoluteFill style={{background: C.paper, color: C.ink, overflow: 'hidden'}}>
    {children}
    <Grain />
  </AbsoluteFill>
);

/** Fades and lifts in from `at`. */
const In: React.FC<{at: number; children: React.ReactNode; style?: React.CSSProperties; y?: number}> = ({at, children, style, y = 24}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = interpolate(frame - at, [0, fps * 0.45], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return <div style={{...style, opacity: t, transform: `${style?.transform ?? ''} translateY(${(1 - t) * y}px)`}}>{children}</div>;
};

/** Masthead that stamps down: scales from 1.25 and un-blurs. */
const Masthead: React.FC<{at: number; size: number; top: number}> = ({at, size, top}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - at, fps, config: {damping: 14, stiffness: 180}});
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top, textAlign: 'center', fontFamily: blackletter, fontSize: size, lineHeight: 1, opacity: Math.min(1, s * 1.6), transform: `scale(${1.25 - 0.25 * s})`, filter: s < 0.95 ? `blur(${(1 - s) * 8}px)` : 'none'}}>
      The Wedding Times
    </div>
  );
};

/** A photo printed in halftone that "develops" from dots over `develop` frames. */
const Halftone: React.FC<{src: string; at: number; style: React.CSSProperties; develop?: number}> = ({src, at, style, develop = 30}) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame - at, [0, develop], [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
  return (
    <div style={{position: 'absolute', overflow: 'hidden', background: '#E4DCCB', ...style}}>
      <Img src={src} pauseWhenLoading style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 30%', filter: `grayscale(1) contrast(${1.2 + 0.15 * t}) brightness(${1.6 - 0.55 * t})`, transform: `scale(${1.06 - 0.04 * t})`}} />
      <div style={{position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(20,16,12,.6) 30%, transparent 33%)', backgroundSize: '11px 11px', mixBlendMode: 'multiply', opacity: 0.95 - 0.4 * t}} />
    </div>
  );
};

/** Headline sized to fit one line per row inside the column width. */
const fitSize = (lines: string[], width: number, max: number, perChar = 0.66) =>
  Math.floor(Math.min(max, ...lines.map((l) => width / (Math.max(4, l.length) * perChar))));

/** Marker loop that overshoots its start, drawn in over `draw` 0–1. */
const MarkerCircle: React.FC<{cx: number; cy: number; r: number; draw: number; width?: number}> = ({cx, cy, r, draw, width = 10}) => (
  <path d={`M${cx - 10} ${cy - r} C${cx + r * 1.15} ${cy - r * 1.1} ${cx + r * 1.3} ${cy + r * 0.85} ${cx + 4} ${cy + r * 0.9} C${cx - r * 1.2} ${cy + r * 0.95} ${cx - r * 1.25} ${cy - r * 0.72} ${cx + r * 0.25} ${cy - r * 0.98}`}
    fill="none" stroke={C.red} strokeWidth={width} strokeLinecap="round" pathLength={1} strokeDasharray={`${draw} 1`} />
);

// ───────────────────────────── scenes ─────────────────────────────

const FrontPage: React.FC<{props: WeddingProps; date: Date | null; stagger: number}> = ({props, date, stagger}) => {
  const frame = useCurrentFrame();
  const photo = props.photos?.[0];
  const one = props.couple.partnerOne.toUpperCase();
  const two = props.couple.partnerTwo.toUpperCase();
  const line1 = `${one} & ${two}`;
  const twoLines = line1.length > 18;
  const rows = twoLines ? [`${one} &`, two, 'TO WED'] : [line1, 'TO WED'];
  const size = fitSize(rows, 972, 132);
  const headTop = 342;
  const headBottom = headTop + rows.length * size * 1.02;
  const month = date ? date.toLocaleDateString('en-US', {month: 'long'}) : 'wedding';
  const where = props.venue.city || props.venue.name;
  const sub = `Couple announces ${month} nuptials${where ? ` in ${where}` : ''}; guests urged to save the date`;
  const photoTop = headBottom + 140;
  const photoH = Math.max(560, 1520 - photoTop);
  const body = (props.message || 'Together with their families, the couple invites you to celebrate the beginning of their forever.').trim();
  const dateline = (where || 'HOMETOWN').toUpperCase();
  return (
    <Paper>
      <Masthead at={0} size={122} top={96} />
      <In at={stagger} style={{position: 'absolute', inset: 0}}>
        <Rule top={252} double />
        <div style={{position: 'absolute', left: 54, right: 54, top: 270, display: 'flex', justifyContent: 'space-between', fontFamily: news, fontWeight: 700, fontSize: 22, letterSpacing: '0.14em'}}>
          <span>VOL. I · NO. 1</span><span>{longDate(date, props.eventDate || 'SAVE THE DATE').toUpperCase()}</span><span>FREE TO ATTEND</span>
        </div>
        <Rule top={314} />
      </In>
      <div style={{position: 'absolute', left: 54, right: 54, top: headTop, textAlign: 'center'}}>
        {rows.map((r, i) => (
          <KineticText key={i} text={r} motion="rise" start={stagger * (2 + i)} stagger={2} style={{fontFamily: serif, fontWeight: 900, fontSize: size, lineHeight: 1.02, letterSpacing: '-0.01em', whiteSpace: 'nowrap'}} />
        ))}
      </div>
      <In at={stagger * (2 + rows.length)} style={{position: 'absolute', left: 80, right: 80, top: headBottom + 18, textAlign: 'center', fontFamily: news, fontStyle: 'italic', fontSize: 36, lineHeight: 1.25, color: C.soft}}>{sub}</In>
      {photo ? (
        <Halftone src={photo} at={stagger * (3 + rows.length)} style={{left: 54, right: 54, top: photoTop, height: photoH}} develop={40} />
      ) : (
        <In at={stagger * (3 + rows.length)} style={{position: 'absolute', left: 54, right: 54, top: photoTop, height: photoH, border: `4px solid ${C.ink}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          backgroundImage: 'radial-gradient(rgba(20,16,12,.16) 30%, transparent 33%)', backgroundSize: '12px 12px'}}>
          <div style={{fontFamily: news, fontWeight: 700, fontSize: 26, letterSpacing: '0.3em'}}>A SPECIAL ANNOUNCEMENT</div>
          <div style={{fontFamily: serif, fontWeight: 900, fontSize: 190, lineHeight: 0.92, marginTop: 30, textAlign: 'center'}}>SAVE<br />THE<br />DATE</div>
          <div style={{fontFamily: news, fontStyle: 'italic', fontSize: 40, marginTop: 30}}>{dotDate(date, props.eventDate)}</div>
        </In>
      )}
      <In at={stagger * (4 + rows.length)} style={{position: 'absolute', left: 54, right: 54, top: photoTop + photoH + 14}}>
        {photo ? <div style={{fontFamily: news, fontStyle: 'italic', fontSize: 24, color: '#4A423A'}}>PICTURED: The happy couple, photographed shortly after the proposal.</div> : null}
        <div style={{marginTop: 16, columnCount: 2, columnGap: 42, columnRule: `2px solid ${C.ink}`, fontFamily: news, fontSize: 27, lineHeight: 1.36, textAlign: 'justify', maxHeight: 1920 - (photoTop + photoH) - 110, overflow: 'hidden'}}>
          <b>{dateline}</b> — {body} Travel notes, the full programme and the formal invitation will follow.
        </div>
      </In>
      {/* Page-turn shimmer as the press "prints". */}
      <div style={{position: 'absolute', inset: 0, background: `linear-gradient(100deg, transparent 40%, rgba(255,255,255,.35) 50%, transparent 60%)`, transform: `translateX(${interpolate(frame, [0, 26], [-1200, 1200], clamp)}px)`, pointerEvents: 'none'}} />
    </Paper>
  );
};

const CalendarPage: React.FC<{props: WeddingProps; date: Date | null; circleAt: number; stagger: number}> = ({props, date, circleAt, stagger}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const draw = interpolate(frame, [circleAt, circleAt + fps * 0.7], [0, 1], {...clamp, easing: Easing.bezier(0.45, 0, 0.2, 1)});
  const note = interpolate(frame, [circleAt + fps * 0.6, circleAt + fps * 1.2], [0, 1], clamp);
  const push = interpolate(frame, [circleAt + fps * 1.1, circleAt + fps * 2.4], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const cell = 129;
  const gridLeft = 88;
  const gridTop = 620;
  let body: React.ReactNode;
  let focus = {x: 540, y: 960};
  if (date) {
    const first = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
    const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    const k = first + date.getDate() - 1;
    const cx = gridLeft + (k % 7 + 0.5) * cell;
    const cy = gridTop + 70 + Math.floor(k / 7) * cell + cell * 0.42;
    const rows = Math.ceil((first + days) / 7);
    const noteY = gridTop + 70 + rows * cell + 40;
    focus = {x: cx, y: cy};
    body = (
      <>
        <In at={stagger} style={{position: 'absolute', left: 0, right: 0, top: 410, textAlign: 'center', fontFamily: serif, fontStyle: 'italic', fontSize: 86}}>{date.toLocaleDateString('en-US', {month: 'long', year: 'numeric'})}</In>
        <Rule top={540} grow={interpolate(frame - stagger, [0, 14], [0, 1], clamp)} />
        {DOW.map((d, i) => <div key={`h${i}`} style={{position: 'absolute', left: gridLeft + i * cell, width: cell, top: gridTop - 40, textAlign: 'center', fontFamily: news, fontWeight: 700, fontSize: 30, color: C.soft}}>{d}</div>)}
        <Rule top={gridTop + 6} inset={gridLeft} />
        {Array.from({length: days}, (_, i) => {
          const kk = first + i;
          const appear = interpolate(frame, [stagger + 6 + i * 0.7, stagger + 14 + i * 0.7], [0, 1], clamp);
          const target = i + 1 === date.getDate();
          return (
            <div key={i} style={{position: 'absolute', left: gridLeft + (kk % 7) * cell, width: cell, top: gridTop + 70 + Math.floor(kk / 7) * cell, textAlign: 'center', fontFamily: news, fontSize: 58, fontWeight: target ? 700 : 400, color: target ? C.ink : C.soft, opacity: appear}}>{i + 1}</div>
          );
        })}
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          <MarkerCircle cx={cx} cy={cy} r={64} draw={draw} />
          <path d={`M${cx + 30} ${cy + 72} C${cx + 90} ${cy + 200} ${Math.max(cx - 40, 300)} ${noteY - 30} ${Math.max(cx - 170, 220)} ${noteY + 6}`} fill="none" stroke={C.red} strokeWidth={7} strokeLinecap="round" pathLength={1} strokeDasharray={`${note} 1`} />
        </svg>
        <div style={{position: 'absolute', left: 0, right: 0, top: noteY - 10, textAlign: 'center', fontFamily: marker, fontSize: 64, color: C.red, transform: `rotate(-4deg) scale(${0.8 + 0.2 * note})`, opacity: note}}>the big day!</div>
      </>
    );
  } else {
    body = (
      <>
        <div style={{position: 'absolute', left: 80, right: 80, top: 820, textAlign: 'center', fontFamily: serif, fontWeight: 900, fontSize: 110, lineHeight: 1.1}}>{props.eventDate || 'Date to be announced'}</div>
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, overflow: 'visible'}}><MarkerCircle cx={540} cy={900} r={260} draw={draw} width={12} /></svg>
      </>
    );
  }
  const boxes: [string, string, string][] = [
    ['WEATHER', '100% chance of love', 'Warm, with a high of dancing'],
    ['FORECAST', date ? date.toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'}) : props.eventDate || 'Save the date', place(props) || 'Details to follow'],
  ];
  return (
    <Paper>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${1 + 0.06 * push})`, transformOrigin: `${540 + (focus.x - 540) * 0.4}px ${focus.y}px`}}>
        <In at={0} style={{position: 'absolute', left: 0, right: 0, top: 100, textAlign: 'center', fontFamily: news, fontWeight: 700, fontSize: 30, letterSpacing: '0.3em'}}>SECTION B · SOCIETY</In>
        <Rule top={160} double />
        <KineticText text="THE CALENDAR" motion="rise" start={4} stagger={3} style={{position: 'absolute', left: 0, right: 0, top: 196, textAlign: 'center', fontFamily: serif, fontWeight: 900, fontSize: 104}} />
        <In at={stagger} style={{position: 'absolute', left: 0, right: 0, top: 326, textAlign: 'center', fontFamily: news, fontStyle: 'italic', fontSize: 40}}>Events of note this {season(date)}</In>
        {body}
        <In at={circleAt + fps * 0.9} style={{position: 'absolute', left: 54, right: 54, top: 1500, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 42}}>
          {boxes.map(([h, t, s]) => (
            <div key={h} style={{border: `3px solid ${C.ink}`, padding: '26px 28px'}}>
              <div style={{fontFamily: news, fontWeight: 700, fontSize: 24, letterSpacing: '0.2em'}}>{h}</div>
              <div style={{fontFamily: serif, fontWeight: 700, fontSize: 46, lineHeight: 1.12, marginTop: 12}}>{t}</div>
              <div style={{fontFamily: news, fontStyle: 'italic', fontSize: 28, marginTop: 10}}>{s}</div>
            </div>
          ))}
        </In>
      </div>
    </Paper>
  );
};

const DetailsPage: React.FC<{props: WeddingProps; date: Date | null; stagger: number}> = ({props, date, stagger}) => {
  const photo = props.photos?.[1] ?? props.photos?.[0];
  const events = (props.schedule ?? []).slice(0, 3);
  const blocks: [string, React.ReactNode][] = [
    ['THE DATE', date ? <>{date.toLocaleDateString('en-US', {weekday: 'long'})},<br />{date.toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'})}</> : props.eventDate || 'To be announced'],
    ...(props.venue.name || props.venue.city ? [['THE PLACE', <>{props.venue.name || props.venue.city}{props.venue.name && props.venue.city ? <div style={{fontFamily: news, fontStyle: 'italic', fontWeight: 400, fontSize: 36, marginTop: 6}}>{props.venue.city}</div> : null}</>] as [string, React.ReactNode]] : []),
    ...(events.length ? [['THE PROGRAMME', <div style={{fontSize: 40}}>{events.map((e, i) => <div key={i}>{e.name}{e.time ? <span style={{fontFamily: news, fontWeight: 400, fontStyle: 'italic'}}> — {e.time}</span> : null}</div>)}</div>] as [string, React.ReactNode]] : []),
  ];
  const wide = !photo;
  return (
    <Paper>
      <In at={0} style={{position: 'absolute', left: 0, right: 0, top: 100, textAlign: 'center', fontFamily: news, fontWeight: 700, fontSize: 30, letterSpacing: '0.3em'}}>PAGE 3 · THE DETAILS</In>
      <Rule top={160} double />
      <div style={{position: 'absolute', left: 0, right: 0, top: 190, textAlign: 'center'}}>
        <KineticText text="WHERE &" motion="rise" start={4} style={{fontFamily: serif, fontWeight: 900, fontSize: 116, lineHeight: 1}} />
        <KineticText text="WHEN" motion="rise" start={4 + stagger} style={{fontFamily: serif, fontWeight: 900, fontSize: 116, lineHeight: 1}} />
      </div>
      <div style={{position: 'absolute', left: 54, width: wide ? 972 : 560, top: 480}}>
        {blocks.map(([h, b], i) => (
          <In key={h} at={stagger * (2 + i)} style={{padding: '30px 0', borderBottom: `3px solid ${C.ink}`}}>
            <div style={{fontFamily: news, fontWeight: 700, fontSize: 25, letterSpacing: '0.24em'}}>{h}</div>
            <div style={{fontFamily: serif, fontWeight: 700, fontSize: wide ? 66 : 56, lineHeight: 1.15, marginTop: 12}}>{b}</div>
          </In>
        ))}
      </div>
      {photo ? (
        <>
          <Halftone src={photo} at={stagger * 2} style={{left: 652, width: 374, top: 500, height: 620}} />
          <In at={stagger * 3} style={{position: 'absolute', left: 652, width: 374, top: 1134, fontFamily: news, fontStyle: 'italic', fontSize: 24, lineHeight: 1.3}}>The couple, in a rare interview: "Bring your dancing shoes."</In>
        </>
      ) : null}
      <In at={stagger * (3 + blocks.length)} style={{position: 'absolute', left: 54, right: 54, bottom: 260, border: `6px solid ${C.ink}`, padding: '36px 40px', textAlign: 'center'}}>
        <div style={{fontFamily: news, fontWeight: 700, fontSize: 26, letterSpacing: '0.26em'}}>A NOTICE TO ALL GUESTS</div>
        <div style={{fontFamily: serif, fontWeight: 900, fontSize: 62, marginTop: 12}}>Please save the date</div>
        <div style={{fontFamily: news, fontStyle: 'italic', fontSize: 34, marginTop: 10}}>Formal invitation to follow</div>
      </In>
    </Paper>
  );
};

const Extra: React.FC<{props: WeddingProps; date: Date | null; landAt: number; stagger: number}> = ({props, date, landAt, stagger}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - Math.max(0, landAt - Math.round(fps * 0.9)), fps, config: {damping: 16, stiffness: 70}, durationInFrames: Math.round(fps * 0.9)});
  const names = `${props.couple.partnerOne} & ${props.couple.partnerTwo}`;
  const after = landAt + stagger;
  return (
    <AbsoluteFill style={{background: C.night}}>
      {/* Stacked papers behind, for depth. */}
      {[0, 1].map((i) => <div key={i} style={{position: 'absolute', left: 90 + i * 20, right: 90 - i * 20, top: 330 + i * 18, height: 1300, background: '#D9D1C2', transform: `rotate(${3 + i * 3}deg)`, opacity: s * 0.6}} />)}
      <div style={{position: 'absolute', left: 72, right: 72, top: 300, height: 1290, background: C.paper, color: C.ink, boxShadow: '0 60px 120px rgba(0,0,0,.55)', overflow: 'hidden',
        transform: `rotate(${-4 + (1 - s) * 720}deg) scale(${0.05 + 0.95 * s})`, opacity: Math.min(1, s * 3)}}>
        <Grain />
        <div style={{position: 'absolute', left: 0, right: 0, top: 50, textAlign: 'center', fontFamily: blackletter, fontSize: 80}}>The Wedding Times</div>
        <Rule top={164} double inset={42} />
        <div style={{position: 'absolute', left: 0, right: 0, top: 210, textAlign: 'center', fontFamily: serif, fontWeight: 900, fontSize: 196, lineHeight: 0.9, color: C.red}}>EXTRA!<br />EXTRA!</div>
        <div style={{position: 'absolute', left: 40, right: 40, top: 610, textAlign: 'center'}}>
          <KineticText text={names} motion="rise" start={after} stagger={3} style={{fontFamily: serif, fontStyle: 'italic', fontSize: names.length > 22 ? 70 : 90, lineHeight: 1.1}} />
          <KineticText text={dotDate(date, props.eventDate || 'Save the date')} motion="blur" start={after + stagger} style={{fontFamily: serif, fontWeight: 900, fontSize: 104, letterSpacing: '0.03em', marginTop: 24}} />
          {place(props) ? <In at={after + stagger * 2}><div style={{fontFamily: news, fontWeight: 700, fontSize: 32, letterSpacing: '0.24em', marginTop: 24}}>{place(props).toUpperCase()}</div></In> : null}
          <In at={after + stagger * 3}><div style={{fontFamily: news, fontStyle: 'italic', fontSize: 44, marginTop: 60}}>Formal invitation to follow</div></In>
        </div>
      </div>
      <In at={after + stagger * 3} style={{position: 'absolute', left: 0, right: 0, top: 1700, textAlign: 'center', fontFamily: news, fontWeight: 700, fontSize: 30, letterSpacing: '0.34em', color: C.paper}}>READ ALL ABOUT IT</In>
      {/* Flash-bulb pop as the paper lands. */}
      <AbsoluteFill style={{background: '#FFFFFF', opacity: interpolate(frame - landAt, [-2, 0, 6], [0, 0.5, 0], clamp), pointerEvents: 'none'}} />
    </AbsoluteFill>
  );
};

export const ConceptCalendarCircle: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const beat = useBeat(props.rhythm, 96);
  const stagger = staggerFor(beat, fps);
  const date = parseEventDate(props.eventDate);
  const withDetails = durationInFrames >= fps * 19;
  // The brand card covers the last ~12% (see Watermark.tsx), so the story ends before it.
  const outro = Math.min(Math.round(fps * 2.5), Math.round(durationInFrames * 0.12)) / durationInFrames;
  const weights = withDetails ? [0.3, 0.26, 0.22, 0.22] : [0.34, 0.33, 0.33];
  const scenes = beat.scenes([...weights.map((w) => w * (1 - outro)), outro]).slice(0, weights.length);
  const [front, cal] = scenes;
  const details = withDetails ? scenes[2] : null;
  const extra = scenes[scenes.length - 1];
  const onBeat = (scene: {from: number}, min: number) => beat.beats.map((b) => b - scene.from).find((b) => b >= min) ?? min;
  const circleAt = Math.min(cal.duration - Math.round(fps * 1.6), onBeat(cal, Math.round(fps * 0.6)));
  const landAt = Math.max(Math.round(fps * 0.5), Math.min(extra.duration - Math.round(fps * 2), onBeat(extra, Math.round(fps * 0.7))));
  return (
    <AbsoluteFill style={{background: C.paper}}>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <Sequence from={front.from} durationInFrames={front.duration}><Scene duration={front.duration} enter="fade"><FrontPage props={props} date={date} stagger={stagger} /></Scene></Sequence>
      <Sequence from={cal.from} durationInFrames={cal.duration}><Scene duration={cal.duration} enter="slide"><CalendarPage props={props} date={date} circleAt={circleAt} stagger={stagger} /></Scene></Sequence>
      {details ? <Sequence from={details.from} durationInFrames={details.duration}><Scene duration={details.duration} enter="slide"><DetailsPage props={props} date={date} stagger={stagger} /></Scene></Sequence> : null}
      {/* The finale runs on under the brand card, so its fade-out is never seen. */}
      <Sequence from={extra.from} durationInFrames={durationInFrames - extra.from}><Scene duration={durationInFrames - extra.from} enter="fade" last><Extra props={props} date={date} landAt={landAt} stagger={stagger} /></Scene></Sequence>
      <LightLeak at={extra.from + landAt} color="#FFF1D6" strength={0.22} />
    </AbsoluteFill>
  );
};
