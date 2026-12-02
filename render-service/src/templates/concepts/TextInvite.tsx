// Concept: a save-the-date told as a text conversation between the couple and
// the viewer. Bubbles land on the beat; ends on a full-screen invite card.
// Deliberately generic chat styling — no real messaging app's branding.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {loadFont as loadAllura} from '@remotion/google-fonts/Allura';
import {WeddingProps} from '../types';
import {useBeat, staggerFor} from '../motion/rhythm';
import {ConfettiBurst, KineticText, MotionCaption, Scene, musicVolume} from '../motion/kit';
import {cityName, coupleNames, dottedDate, initials, parseEventDate} from './shared';

const {fontFamily: sans} = loadInter();
const {fontFamily: serif} = loadPlayfair();
const {fontFamily: script} = loadAllura();
const C = {bg: '#F6F3EF', them: '#E9E6E2', me: '#3478F6', ink: '#1C1B1F', muted: '#8A8590', blush: '#F3D9DC', gold: '#C9A15B'};

type Msg = {from: 'them' | 'me'; text?: string; card?: boolean};

const Typing: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <div style={{display: 'flex', gap: 10, background: C.them, borderRadius: 40, padding: '26px 30px', width: 'fit-content'}}>
      {[0, 1, 2].map((i) => <div key={i} style={{width: 16, height: 16, borderRadius: 99, background: C.muted, opacity: 0.4 + 0.6 * Math.max(0, Math.sin((frame - i * 4) * 0.35))}} />)}
    </div>
  );
};

const MiniCard: React.FC<{props: WeddingProps}> = ({props}) => (
  <div style={{width: 560, height: 700, borderRadius: 34, overflow: 'hidden', background: `linear-gradient(160deg, ${C.blush} 0%, #FBF4EC 60%, #EAD7B8 100%)`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 40, boxShadow: '0 10px 30px rgba(0,0,0,.08)'}}>
    <div style={{fontFamily: sans, fontSize: 22, letterSpacing: 8, color: C.gold, textTransform: 'uppercase'}}>Save the date</div>
    <div style={{fontFamily: script, fontSize: 96, color: C.ink, lineHeight: 1.05, marginTop: 30}}>{props.couple.partnerOne}<br />&amp; {props.couple.partnerTwo}</div>
    <div style={{fontFamily: serif, fontSize: 40, color: C.ink, marginTop: 30, letterSpacing: 4}}>{dottedDate(parseEventDate(props.eventDate), props.eventDate)}</div>
    {cityName(props) ? <div style={{fontFamily: sans, fontSize: 24, color: C.muted, marginTop: 14, letterSpacing: 3, textTransform: 'uppercase'}}>{cityName(props)}</div> : null}
  </div>
);

const Bubble: React.FC<{msg: Msg; at: number; props: WeddingProps}> = ({msg, at, props}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (frame < at) return null;
  const s = spring({frame: frame - at, fps, config: {damping: 13, stiffness: 170}});
  const mine = msg.from === 'me';
  return (
    <div style={{display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginTop: 18, transformOrigin: mine ? 'bottom right' : 'bottom left', transform: `scale(${0.6 + 0.4 * s}) translateY(${(1 - s) * 40}px)`, opacity: Math.min(1, s * 1.6)}}>
      {msg.card ? <MiniCard props={props} /> : (
        <div style={{maxWidth: 720, background: mine ? C.me : C.them, color: mine ? '#fff' : C.ink, fontFamily: sans, fontSize: 44, lineHeight: 1.3, padding: '24px 34px', borderRadius: 44, borderBottomRightRadius: mine ? 12 : 44, borderBottomLeftRadius: mine ? 44 : 12}}>{msg.text}</div>
      )}
    </div>
  );
};

const Chat: React.FC<{props: WeddingProps; times: number[]; msgs: Msg[]; beat: number}> = ({props, times, msgs, beat}) => {
  const frame = useCurrentFrame();
  // Show "typing…" for one beat before each of the couple's messages.
  const typingFor = msgs.findIndex((m, i) => m.from === 'them' && frame >= times[i] - beat && frame < times[i]);
  // Keep the newest message in view: when the thread outgrows the screen,
  // glide it up by the overflow (bubble heights are estimated per type).
  const visible = times.filter((t) => frame >= t).length;
  const heights = msgs.map((m) => (m.card ? 718 : 168));
  const overflowAfter = (n: number) => Math.max(0, heights.slice(0, n).reduce((a, h) => a + h, 0) + 140 - 1380);
  const since = visible ? frame - times[visible - 1] : 0;
  const lift = interpolate(since, [0, 12], [overflowAfter(Math.max(0, visible - 1)), overflowAfter(visible)], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{background: C.bg}}>
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 250, background: 'rgba(246,243,239,.96)', borderBottom: '1px solid #E2DDD7', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 26, zIndex: 2}}>
        <div style={{width: 104, height: 104, borderRadius: 99, background: `linear-gradient(135deg, ${C.gold}, #E7B8BE)`, color: '#fff', fontFamily: serif, fontSize: 42, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{initials(props)}</div>
        <div style={{fontFamily: sans, fontSize: 30, color: C.ink, marginTop: 12, fontWeight: 600}}>{coupleNames(props)} 💍</div>
      </div>
      <div style={{position: 'absolute', top: 290 - lift, left: 50, right: 50, transition: 'none'}}>
        {msgs.map((m, i) => <Bubble key={i} msg={m} at={times[i]} props={props} />)}
        {typingFor >= 0 ? <div style={{marginTop: 18}}><Typing /></div> : null}
      </div>
      <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 170, background: C.bg, borderTop: '1px solid #E2DDD7', display: 'flex', alignItems: 'center', padding: '0 46px', zIndex: 2}}>
        <div style={{flex: 1, height: 84, borderRadius: 99, border: '2px solid #DDD7D0', fontFamily: sans, fontSize: 32, color: '#B3ADB6', display: 'flex', alignItems: 'center', paddingLeft: 34}}>Message</div>
      </div>
    </AbsoluteFill>
  );
};

const Finale: React.FC<{props: WeddingProps; stagger: number}> = ({props, stagger}) => (
  <AbsoluteFill style={{background: `linear-gradient(165deg, ${C.blush} 0%, #FBF4EC 55%, #EAD7B8 100%)`, justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: 90}}>
    <MotionCaption text="Save the date" color={C.gold} rule={C.gold} fontFamily={sans} size={30} />
    <KineticText text={props.couple.partnerOne} motion="letters" start={stagger} stagger={2} style={{fontFamily: script, fontSize: 190, color: C.ink, lineHeight: 1, marginTop: 50}} />
    <KineticText text={`& ${props.couple.partnerTwo}`} motion="letters" start={stagger * 2} stagger={2} style={{fontFamily: script, fontSize: 190, color: C.ink, lineHeight: 1}} />
    <KineticText text={dottedDate(parseEventDate(props.eventDate), props.eventDate)} motion="blur" start={stagger * 3} style={{fontFamily: serif, fontSize: 64, color: C.ink, letterSpacing: 8, marginTop: 50}} />
    {cityName(props) ? <KineticText text={cityName(props).toUpperCase()} motion="rise" start={stagger * 4} style={{fontFamily: sans, fontSize: 30, color: C.muted, letterSpacing: 8, marginTop: 20}} /> : null}
    <KineticText text="Formal invitation to follow" motion="rise" start={stagger * 5} style={{fontFamily: sans, fontSize: 30, color: C.gold, marginTop: 70, fontStyle: 'italic'}} />
  </AbsoluteFill>
);

export const ConceptTextInvite: React.FC<WeddingProps> = (props) => {
  const {durationInFrames, fps} = useVideoConfig();
  const beat = useBeat(props.rhythm, 100);
  const stagger = staggerFor(beat, fps);
  const date = parseEventDate(props.eventDate);
  const when = date ? date.toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'}) : props.eventDate;
  const msgs: Msg[] = [
    {from: 'them', text: `Hey! Are you free ${when}? 👀`},
    {from: 'them', text: 'Asking for a friend… ok, it’s for us 😅'},
    {from: 'them', card: true},
    {from: 'me', text: 'WAIT 😭 are you two getting married?!'},
    {from: 'them', text: `We are!! 💍 ${cityName(props) ? `See you in ${cityName(props)}` : 'Save the date'}`},
    {from: 'me', text: 'I’ll be there 🥂'},
  ];
  // Spread the messages over ~70% of the video (at least 1.2 s apart), each
  // snapped to the nearest beat, then cut to the finale shortly after the last.
  const gap = Math.max(fps * 1.2, (durationInFrames * 0.7 - fps * 0.8) / msgs.length);
  const first = beat.beats.find((b) => b >= fps * 0.8) ?? Math.round(fps * 0.8);
  const times = msgs.map((_, i) => {
    const target = first + i * gap;
    return beat.beats.filter((b) => Math.abs(b - target) < beat.beat / 2)[0] ?? Math.round(target);
  });
  const earliest = times[times.length - 1] + Math.round(fps * 1.4);
  const finaleFrom = beat.bars.find((b) => b >= earliest && b <= earliest + fps * 1.5) ?? beat.beats.find((b) => b >= earliest) ?? earliest;
  return (
    <AbsoluteFill style={{background: C.bg}}>
      {props.musicUrl ? <Audio src={props.musicUrl} startFrom={beat.musicStartFrame} volume={(f) => musicVolume(f, durationInFrames, fps)} /> : null}
      <Sequence durationInFrames={finaleFrom}><Scene duration={finaleFrom} enter="fade"><Chat props={props} times={times} msgs={msgs} beat={beat.beat} /></Scene></Sequence>
      <Sequence from={finaleFrom} durationInFrames={durationInFrames - finaleFrom}><Scene duration={durationInFrames - finaleFrom} enter="zoom" last><Finale props={props} stagger={stagger} /></Scene></Sequence>
      <ConfettiBurst at={finaleFrom + stagger} colors={['#F3D9DC', '#C9A15B', '#FFFFFF', '#E7B8BE']} seed="ti" count={60} y={620} />
    </AbsoluteFill>
  );
};
