// Paper Suite: a luxury invitation suite filmed from above on sage linen. A
// wax-sealed envelope opens and the card slides out; photo prints land on the
// cloth; each event has its own card; and it ends on the full invitation.
import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadBodoni} from '@remotion/google-fonts/BodoniModa';
import {loadFont as loadScript} from '@remotion/google-fonts/ImperialScript';
import {readDate, readTime, useAspect, useScenes} from './invite';
import {KineticText, musicVolume} from './motion/kit';
import {useBeat} from './motion/rhythm';
import {namedPhotoSlides, ScheduleItem, WeddingProps} from './types';

const {fontFamily: bodoni} = loadBodoni('normal', {weights: ['400', '500'], subsets: ['latin', 'latin-ext']});
loadBodoni('italic', {weights: ['400'], subsets: ['latin', 'latin-ext']});
const {fontFamily: script} = loadScript('normal', {weights: ['400'], subsets: ['latin', 'latin-ext']});

const C = {paper: '#FDFCF8', ink: '#26303A', blue: '#5F7E9C', blueDark: '#4A6680', wax: '#8E2438', blush: '#FBEDEA'};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
const easeInOut = Easing.inOut(Easing.cubic);
const balance = {textWrap: 'balance'} as React.CSSProperties;
const LIFT = '0 42px 72px rgba(35,45,40,.28), 0 6px 12px rgba(35,45,40,.22)';

// Rough line widths in em, generous enough for the script's swashes.
const scriptEm = (text: string) =>
  Array.from(text).reduce((sum, ch) => sum + (/[A-Z&]/.test(ch) ? 0.88 : /[mw]/.test(ch) ? 0.64 : /[iltj ,.']/.test(ch) ? 0.25 : 0.4), 0);
const bodoniEm = (text: string) =>
  Array.from(text).reduce((sum, ch) => sum + (/[A-Zmw&]/.test(ch) ? 0.8 : /[iltjfr ,.':]/.test(ch) ? 0.34 : 0.54), 0);
const fit = (em: number, width: number, max: number, min: number) => Math.round(Math.max(min, Math.min(max, width / Math.max(0.5, em))));

// The estimate runs wide for short names, so they can go larger.
const fitName = (text: string, width: number, max: number) => {
  const em = scriptEm(text);
  return fit(em, width * (em < 9 ? 1.2 : 1), max, 40);
};

const FadeUp: React.FC<{at: number; children: React.ReactNode; style?: React.CSSProperties}> = ({at, children, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = interpolate(frame - at * fps, [0, fps * 0.6], [0, 1], {...clamp, easing: easeOut});
  return <div style={{opacity: t, transform: `translateY(${(1 - t) * 26}px)`, ...style}}>{children}</div>;
};

// ───────────────────────── the table ─────────────────────────

const SHADOWS = [[120, 120, 30], [270, 258, 52], [54, 330, 8], [450, 120, 70], [900, 1680, 30], [1020, 1500, 60], [750, 1830, 10], [990, 1800, 80]];

const Table: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const sway = Math.sin((frame / fps) * 0.9) * 10;
  return (
    <AbsoluteFill style={{background: 'linear-gradient(150deg, #C8D2C4, #B7C3B4 55%, #A3B1A1)'}}>
      <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(255,255,255,.09) 0 3px, transparent 3px 9px), repeating-linear-gradient(90deg, rgba(40,60,45,.06) 0 3px, transparent 3px 9px)'}} />
      <svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, transform: `translate(${sway}px, ${sway * 0.5}px)`}}>
        <defs>
          <radialGradient id="suite-leaf"><stop offset="0.25" stopColor="#33443A" stopOpacity="0.24" /><stop offset="1" stopColor="#33443A" stopOpacity="0" /></radialGradient>
        </defs>
        {SHADOWS.map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx={200} ry={62} transform={`rotate(${r} ${x} ${y})`} fill="url(#suite-leaf)" />)}
      </svg>
    </AbsoluteFill>
  );
};

const LEAVES = [[1, '#5E7D62'], [-1, '#7C9A7C'], [1, '#6C8B6D'], [-1, '#547259'], [1, '#86A283'], [-1, '#6C8B6D'], [1, '#7C9A7C']] as const;

const Sprig: React.FC<{x: number; y: number; rotate: number; scale?: number; at?: number}> = ({x, y, rotate, scale = 1, at = 0}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = interpolate(frame - at * fps, [0, fps * 0.8], [0, 1], {...clamp, easing: easeOut});
  const sway = Math.sin((frame / fps) * 1.3 + x) * 1.2;
  return (
    <svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, opacity: t, overflow: 'visible'}}>
      <g transform={`translate(${x} ${y}) rotate(${rotate + sway + (1 - t) * 14}) scale(${scale * 3 * (0.85 + 0.15 * t)})`} style={{filter: 'drop-shadow(0 4px 4px rgba(35,45,40,.35))'}}>
        <path d="M0 6Q4 -70 0 -138" stroke="#4B664F" strokeWidth={2.4} fill="none" />
        {LEAVES.map(([side, fill], i) => <path key={i} d={`M0 ${-(i + 1) * 17} q${side * 15} -13 ${side * 31} -8 q${-side * 9} 15 ${-side * 31} 8Z`} fill={fill} />)}
        <circle cy={-143} r={5} fill="#F4F1E4" /><circle cx={9} cy={-133} r={4} fill="#F4F1E4" />
      </g>
    </svg>
  );
};

// A wax seal, 2r wide. `crack` (0 to 1) draws the break across it; `mend` fades it so
// the initials stay readable once the card is out.
const Seal: React.FC<{r: number; initials: string; crack?: number; mend?: number}> = ({r, initials, crack = 0, mend = 0}) => {
  const points = Array.from({length: 22}, (_, i) => {
    const radius = r * (1 + (i % 2 ? 0.07 : -0.02) + 0.045 * Math.sin(i * 1.7));
    const angle = (2 * Math.PI * i) / 22;
    return `${(radius * Math.cos(angle)).toFixed(1)},${(radius * Math.sin(angle)).toFixed(1)}`;
  }).join(' ');
  return (
    <svg width={r * 3} height={r * 3} viewBox={`${-r * 1.5} ${-r * 1.5} ${r * 3} ${r * 3}`} style={{display: 'block', overflow: 'visible'}}>
      <defs>
        <radialGradient id="suite-wax" cx=".35" cy=".3"><stop stopColor="#C24A5E" /><stop offset=".55" stopColor={C.wax} /><stop offset="1" stopColor="#5F1221" /></radialGradient>
      </defs>
      <polygon points={points} fill="url(#suite-wax)" stroke="url(#suite-wax)" strokeWidth={r * 0.18} strokeLinejoin="round" style={{filter: 'drop-shadow(0 10px 10px rgba(40,10,15,.42))'}} />
      <circle r={r * 0.74} fill="none" stroke="rgba(60,5,15,.5)" strokeWidth={r * 0.05} />
      <circle r={r * 0.74} cy={r * 0.025} fill="none" stroke="rgba(255,190,200,.35)" strokeWidth={r * 0.025} />
      <text y={r * 0.23} textAnchor="middle" fontFamily={bodoni} fontSize={r * (initials.length > 1 ? 0.64 : 0.9)} fill="#F3C9CF">{initials}</text>
      {crack > 0 && mend < 1 ? <path opacity={1 - mend} d={`M${-r} ${-r * 0.12}L${-r * 0.5} ${r * 0.06}L${-r * 0.15} ${-r * 0.1}L${r * 0.3} ${r * 0.1}L${r} ${-r * 0.06}`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - crack} fill="none" stroke="#3E0812" strokeWidth={r * 0.045} /> : null}
    </svg>
  );
};

const Border: React.FC<{inset: number; color: string; opacity?: number}> = ({inset, color, opacity = 1}) => (
  <div style={{position: 'absolute', inset, border: `3px solid ${color}`, opacity, pointerEvents: 'none'}} />
);

// Items lift away at the end of a scene; the table stays.
const Leave: React.FC<{duration: number; children: React.ReactNode}> = ({duration, children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = interpolate(frame, [duration - fps * 0.35, duration], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  return <AbsoluteFill style={t > 0 ? {opacity: 1 - t, transform: `translateY(${-t * 180}px)`} : undefined}>{children}</AbsoluteFill>;
};

// ───────────────────────── template ─────────────────────────

export const PaperSuite: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const beat = useBeat(props.rhythm, 84);
  const names = [props.couple.partnerOne, props.couple.partnerTwo].map((name) => (name ?? '').trim()).filter(Boolean);
  const initials = names.map((name) => Array.from(name)[0].toUpperCase()).join('&');
  const photos = Array.from(new Set((props.photos ?? []).filter(Boolean))).slice(0, 5);
  const captions = new Map(namedPhotoSlides(props).map((photo) => [photo.src, photo.name]));
  const schedule = (props.schedule ?? []).filter((item) => item?.name?.trim()).slice(0, 6);
  const [open, prints, day, end] = useScenes(beat, props, [
    26, photos.length ? 14 + 4 * photos.length : 0, schedule.length ? 14 + 2 * schedule.length : 0, 30,
  ]);
  const finalLength = durationInFrames - end!.from;

  return (
    <AbsoluteFill style={{fontFamily: bodoni, color: C.ink}}>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <Table />
      <Sequence durationInFrames={open!.duration}>
        <Leave duration={open!.duration}><Envelope names={names} initials={initials} eventDate={props.eventDate} /></Leave>
      </Sequence>
      {prints ? (
        <Sequence from={prints.from} durationInFrames={prints.duration}>
          <Leave duration={prints.duration}><Prints photos={photos} captions={captions} duration={prints.duration} /></Leave>
        </Sequence>
      ) : null}
      {day ? (
        <Sequence from={day.from} durationInFrames={day.duration}>
          <Leave duration={day.duration}><Day schedule={schedule} /></Leave>
        </Sequence>
      ) : null}
      <Sequence from={end!.from} durationInFrames={finalLength}>
        <Invitation names={names} initials={initials} eventDate={props.eventDate} venue={props.venue} message={props.message?.trim() ?? ''} />
      </Sequence>
    </AbsoluteFill>
  );
};

// ───────────────────────── 1. the envelope ─────────────────────────

const TOP = 1188; // where the envelope's flap folds
const BOTTOM = 1794;

const Envelope: React.FC<{names: string[]; initials: string; eventDate: string}> = ({names, initials, eventDate}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const at = (from: number, to: number, easing = easeInOut) => interpolate(frame, [fps * from, fps * to], [0, 1], {...clamp, easing});
  const crack = at(0.35, 0.55, Easing.linear);
  const flap = 1 - 2 * at(0.55, 1.0); // 1 closed, -1 open
  const rise = at(0.9, 1.8, easeOut);
  const camera = -430 * (1 - at(0.75, 1.65));
  const shake = crack > 0 && crack < 1 ? Math.sin(frame * 2.4) * 5 : 0;
  const size = Math.min(...names.map((name) => fitName(name, 690, 252)), 252);
  const flapShape = (
    <svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      <g transform={`translate(0 ${TOP}) scale(1 ${flap || 0.001})`}>
        <path d="M60 0H1020L540 344Z" fill={flap > 0 ? '#6B8AA8' : C.blueDark} stroke="rgba(255,255,255,.4)" strokeWidth={3} />
        {flap < 0 ? <path d="M130 0H950L540 294Z" fill="url(#suite-liner)" /> : null}
      </g>
      <defs>
        <pattern id="suite-liner" width={120} height={120} patternUnits="userSpaceOnUse">
          <rect width={120} height={120} fill="#3F586F" />
          {[[30, 30], [90, 90]].map(([x, y]) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              {[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cy={-15} rx={6} ry={11} fill="#E9EDE6" transform={`rotate(${a})`} />)}
              <circle r={7} fill="#E7C98C" />
            </g>
          ))}
        </pattern>
      </defs>
    </svg>
  );
  return (
    <AbsoluteFill style={{transform: `translate(${shake}px, ${camera}px)`}}>
      <div style={{position: 'absolute', top: 780, left: 0, right: 0, textAlign: 'center', opacity: 1 - at(0.5, 0.8)}}>
        <div style={{fontFamily: script, fontSize: 190, lineHeight: 1}}>You&rsquo;re invited</div>
      </div>
      {/* back of the envelope */}
      <div style={{position: 'absolute', left: 60, top: TOP, width: 960, height: BOTTOM - TOP, backgroundColor: C.blueDark, boxShadow: LIFT}} />
      {flap < 0 ? flapShape : null}
      {/* the card slides up out of the pocket, clipped at the envelope's bottom edge */}
      <div style={{position: 'absolute', left: 0, right: 0, top: -600, height: 600 + BOTTOM - 30, overflow: 'hidden'}}>
        <div style={{position: 'absolute', left: 132, top: 600 + 150 + (1 - rise) * (TOP - 110), width: 816, height: 1230, backgroundColor: C.paper, boxShadow: LIFT, opacity: flap < 0 ? 1 : 0}}>
          <Border inset={30} color={C.blue} />
          <div style={{height: 1010, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '50px 50px 0', boxSizing: 'border-box'}}>
            <FadeUp at={1.2} style={{fontStyle: 'italic', fontSize: 46}}>Together with their families</FadeUp>
            <div style={{marginTop: 56, fontFamily: script, fontSize: size, lineHeight: 1}}>
              <KineticText text={names[0] ?? ''} motion="blur" start={Math.round(fps * 1.15)} style={{whiteSpace: 'nowrap'}} />
              {names[1] ? (
                <>
                  <FadeUp at={1.35} style={{fontFamily: bodoni, fontSize: Math.max(70, size * 0.4), lineHeight: 1, color: C.blue, margin: '4px 0'}}>&amp;</FadeUp>
                  <KineticText text={names[1]} motion="blur" start={Math.round(fps * 1.45)} style={{whiteSpace: 'nowrap'}} />
                </>
              ) : null}
            </div>
            {eventDate?.trim() ? <FadeUp at={1.75} style={{fontSize: 54, fontWeight: 500, marginTop: 56}}>{eventDate}</FadeUp> : null}
          </div>
        </div>
      </div>
      {/* the pocket */}
      <svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
        <path d={`M60 ${TOP}L540 1500L1020 ${TOP}V${BOTTOM}H60Z`} fill={C.blue} style={{filter: 'drop-shadow(0 -6px 14px rgba(30,45,60,.28))'}} />
        <path d={`M60 ${BOTTOM}L480 1461M1020 ${BOTTOM}L600 1461`} stroke="rgba(20,40,60,.3)" strokeWidth={4} />
        <path d={`M60 ${TOP}L540 1500L1020 ${TOP}`} fill="none" stroke="rgba(255,255,255,.45)" strokeWidth={4} />
      </svg>
      {flap >= 0 ? flapShape : null}
      <div style={{position: 'absolute', left: 540 - 171, top: 1518 - 171}}><Seal r={114} initials={initials} crack={crack} mend={at(1.1, 1.6)} /></div>
    </AbsoluteFill>
  );
};

// ───────────────────────── 2. the prints ─────────────────────────

// Centre, size (side of a square of the same area) and tilt of each print, by photo count.
const PILES: Record<number, [number, number, number, number][]> = {
  1: [[540, 900, 980, -2]],
  2: [[480, 560, 760, -4], [610, 1300, 760, 4]],
  3: [[612, 560, 800, 3], [336, 1270, 590, -6], [770, 1400, 560, 5]],
  4: [[340, 480, 610, -5], [750, 660, 610, 4], [330, 1190, 600, 3], [752, 1400, 590, -4]],
  5: [[330, 420, 560, -5], [760, 560, 560, 4], [330, 1420, 560, 4], [762, 1500, 540, -5], [540, 980, 620, -1]],
};

const Print: React.FC<{src: string; caption?: string; place: [number, number, number, number]; at: number}> = ({src, caption, place, at}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const aspect = useAspect(src);
  if (aspect === null || frame < at) return null;
  const [cx, cy, side, tilt] = place;
  const shape = Math.min(1.5, Math.max(0.68, aspect));
  const width = Math.min(2 * Math.min(cx, 1080 - cx) - 40, side * Math.sqrt(shape));
  const height = width / shape;
  const p = spring({frame: frame - at, fps, config: {damping: 17, stiffness: 120}});
  const from = (random(`print-${src}`) - 0.5) * 30;
  return (
    <div style={{position: 'absolute', left: cx - width / 2, top: cy - height / 2, width, boxSizing: 'border-box', padding: 24, paddingBottom: caption ? 14 : 24, backgroundColor: '#FFF', boxShadow: LIFT,
      opacity: Math.min(1, p * 3), transform: `translateY(${(1 - p) * 260}px) rotate(${tilt + (1 - p) * from}deg) scale(${1.3 - 0.3 * p})`}}>
      <div style={{height: height - 48 - (caption ? 70 : 0), overflow: 'hidden'}}>
        <Img src={src} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 22%'}} />
      </div>
      {caption ? <div style={{height: 84, fontFamily: script, fontSize: fit(scriptEm(caption), width - 70, 88, 40), lineHeight: '84px', textAlign: 'center', whiteSpace: 'nowrap'}}>{caption}</div> : null}
    </div>
  );
};

const Prints: React.FC<{photos: string[]; captions: Map<string, string>; duration: number}> = ({photos, captions, duration}) => {
  const {fps} = useVideoConfig();
  const step = Math.min(fps * 0.75, (duration * 0.5) / photos.length);
  return (
    <AbsoluteFill>
      <Sprig x={150} y={1060} rotate={-28} scale={1.25} />
      {photos.map((src, i) => <Print key={src} src={src} caption={captions.get(src)} place={PILES[photos.length][i]} at={Math.round(i * step)} />)}
      <Sprig x={960} y={1900} rotate={24} scale={0.8} at={0.4} />
    </AbsoluteFill>
  );
};

// ───────────────────────── 3. the day ─────────────────────────

const STOCK = [{bg: C.paper, fg: C.ink}, {bg: C.blue, fg: '#FFFFFF'}, {bg: C.wax, fg: C.blush}];
const TILT = [-2, 1.6, -1.2, 1.4, -1.6, 1];

const EventCard: React.FC<{item: ScheduleItem; index: number; height: number}> = ({item, index, height}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - fps * (0.2 + index * 0.16), fps, config: {damping: 17, stiffness: 115}});
  const {bg, fg} = STOCK[index % STOCK.length];
  const {clock, half, day} = readTime(item.time);
  const time = clock ? `${clock}${half ? ` ${half}` : ''}` : day;
  const when = [clock ? day : '', time].filter(Boolean).join(', ');
  const place = item.venue?.trim();
  const tall = height >= 400;
  const line = {whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 820} as const;
  return (
    <div style={{position: 'relative', width: 900, height, boxSizing: 'border-box', backgroundColor: bg, color: fg, boxShadow: LIFT, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
      opacity: Math.min(1, p * 2.5), transform: `translateY(${(1 - p) * 420}px) rotate(${TILT[index] * (height < 300 ? 0.6 : 1) + (1 - p) * 8}deg)`}}>
      <Border inset={tall ? 24 : 16} color={fg} opacity={0.45} />
      <div style={{fontFamily: script, fontSize: fit(scriptEm(item.name), 780, tall ? 156 : height >= 300 ? 122 : 98, 56), lineHeight: 1.12, whiteSpace: 'nowrap'}}>{item.name}</div>
      {tall ? (
        <>
          {when ? <div style={{...line, fontSize: 56, fontWeight: 500, marginTop: 22}}>{when}</div> : null}
          {place ? <div style={{...line, fontSize: 45, marginTop: 8}}>{place}</div> : null}
        </>
      ) : (
        <div style={{...line, fontSize: fit(bodoniEm([when, place].filter(Boolean).join(', ')), 820, 40, 30), marginTop: 4}}><span style={{fontWeight: 500}}>{when}</span>{when && place ? ', ' : ''}{place}</div>
      )}
    </div>
  );
};

const Day: React.FC<{schedule: ScheduleItem[]}> = ({schedule}) => {
  const {fps} = useVideoConfig();
  const count = schedule.length;
  const height = count <= 3 ? 420 : count === 4 ? 310 : count === 5 ? 256 : 222;
  const severalDays = schedule.some((item) => readTime(item.time).day && readTime(item.time).clock);
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', gap: count <= 3 ? 60 : 42}}>
      <Sprig x={1010} y={1910} rotate={12} scale={0.62} at={0.3} />
      <KineticText text={severalDays ? 'The celebration' : 'The day'} motion="blur" start={Math.round(fps * 0.1)} style={{fontFamily: script, fontSize: 190, lineHeight: 1, marginBottom: 14}} />
      {schedule.map((item, i) => <EventCard key={i} item={item} index={i} height={height} />)}
    </AbsoluteFill>
  );
};

// ───────────────────────── 4. the invitation ─────────────────────────

const Invitation: React.FC<{names: string[]; initials: string; eventDate: string; venue: WeddingProps['venue']; message: string}> = ({names, initials, eventDate, venue, message}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 20, stiffness: 90}});
  const stamp = spring({frame: frame - fps * 1.5, fps, config: {damping: 14, stiffness: 170}});
  const {weekday, main, year} = readDate(eventDate);
  const together = names.join(' & ');
  const oneLine = scriptEm(together) < 9; // long names go on two lines
  const lines = oneLine ? [together] : names.map((name, i) => (i ? `& ${name}` : name));
  const nameSize = Math.min(...lines.map((line) => fitName(line, 770, 186)), 186);
  const place = venue?.name?.trim() ?? '';
  const city = venue?.city?.trim();
  return (
    <AbsoluteFill>
      <Sprig x={130} y={470} rotate={-32} scale={1.1} at={0.3} />
      <div style={{position: 'absolute', left: 90, top: 100, width: 900, height: 1560, backgroundColor: C.paper, boxShadow: LIFT, opacity: Math.min(1, p * 2.5), transform: `translateY(${(1 - p) * 700}px) rotate(${(1 - p) * -7}deg)`}}>
        <Border inset={33} color={C.blue} />
        <div style={{position: 'absolute', inset: '60px 60px 270px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-evenly', textAlign: 'center'}}>
          <FadeUp at={0.3} style={{fontStyle: 'italic', fontSize: 50, lineHeight: 1.35}}>Please join us to celebrate<br />the wedding of</FadeUp>
          <div style={{fontFamily: script, fontSize: nameSize, lineHeight: 1.06}}>
            {lines.map((line, i) => <KineticText key={i} text={line} motion="blur" start={Math.round(fps * (0.45 + i * 0.2))} style={{whiteSpace: 'nowrap'}} />)}
          </div>
          {main ? (
            <FadeUp at={0.8}>
              {weekday ? <div style={{fontSize: 56}}>{weekday}</div> : null}
              <div style={{fontSize: fit(bodoniEm(main), 760, 180, 60), lineHeight: 1.12, letterSpacing: '-0.02em', color: C.wax, whiteSpace: 'nowrap'}}>{main}</div>
              {year ? <div style={{fontSize: 56}}>{year}</div> : null}
            </FadeUp>
          ) : null}
          {place || city ? (
            <FadeUp at={1.05} style={{maxWidth: 770}}>
              {place ? <div style={{fontSize: place.length > 36 ? 54 : fit(bodoniEm(place), 760, 80, 54), fontWeight: 500, lineHeight: 1.15, ...balance}}>{place}</div> : null}
              {city ? <div style={{fontSize: 50, marginTop: 14, ...balance}}>{city}</div> : null}
            </FadeUp>
          ) : null}
          {message ? <FadeUp at={1.25} style={{fontStyle: 'italic', fontSize: message.length > 90 ? 42 : 48, lineHeight: 1.35, maxWidth: 740, ...balance}}>{message}</FadeUp> : null}
        </div>
        <div style={{position: 'absolute', left: 450 - 126, bottom: 26, opacity: Math.min(1, stamp * 3), transform: `scale(${1.8 - 0.8 * stamp})`}}><Seal r={84} initials={initials} /></div>
      </div>
      <Sprig x={990} y={1890} rotate={28} scale={0.9} at={0.5} />
    </AbsoluteFill>
  );
};
