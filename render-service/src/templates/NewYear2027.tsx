// New Year AI video: plays the AI-animated clip ("2026" explodes into "2027"),
// then holds its last picture under the greeting. The clip and pictures come
// from backend/ai/new_year.py; everything readable is drawn here, not by AI.
import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, interpolate, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import type {WeddingProps} from './types';

const {fontFamily: serif} = loadPlayfair('normal', {weights: ['700'], subsets: ['latin', 'latin-ext']});
const {fontFamily: sans} = loadMontserrat('normal', {weights: ['500'], subsets: ['latin', 'latin-ext']});

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const CROSSFADE_SECONDS = 0.5;
const MUSIC_DROP = 7.5; // seconds into celebration.mp3 where the beat drops (scripts/new-year-music.py)
const EMBERS = Array.from({length: 26}, (_, i) => ({
  x: random(`x${i}`) * 1080,
  size: 3 + random(`s${i}`) * 6,
  speed: 110 + random(`v${i}`) * 190,
  start: random(`y${i}`) * 2000,
  sway: random(`w${i}`) * 6,
}));

const Embers: React.FC<{seconds: number}> = ({seconds}) => (
  <>
    {EMBERS.map((e, i) => {
      const y = 1960 - ((e.start + seconds * e.speed) % 2000);
      return (
        <div
          key={i}
          style={{position: 'absolute', left: e.x + Math.sin(seconds * 1.4 + e.sway) * 26, top: y, width: e.size, height: e.size, borderRadius: '50%', background: '#FFB347', boxShadow: '0 0 12px 3px rgba(255,120,20,0.7)', opacity: interpolate(y, [0, 500, 1960], [0, 0.85, 0.5], clamp)}}
        />
      );
    })}
  </>
);

// "Happy New Year" falls from above the frame and slams down over the 2027.
const TITLE_FALL_SECONDS = 0.35;
const Title: React.FC<{since: number}> = ({since}) => {
  if (since < -TITLE_FALL_SECONDS) return null;
  const y = since < 0
    ? interpolate(since, [-TITLE_FALL_SECONDS, 0], [-420, 0], {...clamp, easing: Easing.in(Easing.quad)})
    : -26 * Math.abs(Math.sin(since * 13)) * Math.exp(-7 * since); // two small bounces
  const squash = since < 0 ? 0 : 0.12 * Math.exp(-16 * since);
  const flash = since < 0 ? 0 : Math.exp(-5 * since);
  return (
    <div style={{position: 'absolute', top: 112, left: 0, width: 1080, height: 150}}>
      <div style={{position: 'absolute', inset: '-150px -60px', opacity: flash, background: 'radial-gradient(closest-side, rgba(255,214,130,0.85), rgba(255,140,30,0.35) 55%, transparent)'}} />
      {since >= 0 && since < 1 ? Array.from({length: 22}, (_, i) => {
        const angle = Math.PI * (0.05 + 0.9 * random(`ta${i}`));
        const reach = (180 + 420 * random(`tr${i}`)) * (1 - Math.exp(-4 * since));
        return <div key={i} style={{position: 'absolute', left: 80 + 920 * random(`tx${i}`) + Math.cos(angle) * reach, top: 120 + Math.sin(angle) * reach * 0.5 + 220 * since * since, width: 7, height: 7, borderRadius: '50%', background: '#FFD27A', boxShadow: '0 0 12px 3px rgba(255,140,30,0.8)', opacity: 1 - since}} />;
      }) : null}
      <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `translateY(${y}px) scale(${1 + squash * 0.5}, ${1 - squash})`, transformOrigin: '50% 100%', filter: 'drop-shadow(0 5px 0 #6B3A08) drop-shadow(0 0 5px rgba(40,16,0,0.95)) drop-shadow(0 10px 18px rgba(0,0,0,0.8)) drop-shadow(0 0 26px rgba(255,130,30,0.55))'}}>
        <span style={{fontFamily: serif, fontWeight: 700, fontSize: 124, lineHeight: 1.2, whiteSpace: 'nowrap', background: 'linear-gradient(180deg, #FFF6DC 18%, #FFD37A 48%, #E8962B 82%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'}}>Happy New Year</span>
      </div>
    </div>
  );
};

// The message is typed in, one key press per step. Long ones type several letters a press.
const TYPE_STEP_SECONDS = 0.05; // also the spacing of the key presses in typing.mp3
const TYPE_MAX_STEPS = 26;
const letters = (text: string) => Array.from(new Intl.Segmenter().segment(text), (s) => s.segment); // keeps emoji whole
const typeSteps = (text: string) => Math.min(TYPE_MAX_STEPS, letters(text).length);

const Typed: React.FC<{text: string; since: number; caretUntil: number}> = ({text, since, caretUntil}) => {
  const steps = typeSteps(text);
  const step = Math.min(steps, Math.max(0, Math.floor(since / TYPE_STEP_SECONDS) + 1));
  const shown = Math.ceil((step / steps) * letters(text).length);
  const typing = step < steps;
  const caret = since >= 0 && since < caretUntil && (typing || Math.floor((since - steps * TYPE_STEP_SECONDS) / 0.14) % 2 === 0);
  // The whole message is always laid out, and words are kept whole, so nothing
  // jumps to the next line while it's typed.
  let start = 0;
  return (
    <>
      {text.split(/\s+/).filter(Boolean).map((word, i) => {
        const all = letters(word);
        const from = start;
        start += all.length + 1; // and the space after it
        const typed = Math.min(all.length, Math.max(0, shown - from));
        const current = shown > from && shown <= from + all.length + 1;
        return (
          <React.Fragment key={i}>
            {i ? ' ' : null}
            <span style={{whiteSpace: all.length > 14 ? undefined : 'nowrap'}}>
              {all.slice(0, Math.max(0, typed - 1)).join('')}
              {typed ? (
                <span style={{position: 'relative'}}>
                  {all[typed - 1]}
                  {caret && current ? <span style={{position: 'absolute', left: '100%', bottom: '0.08em', marginLeft: '0.06em', width: '0.07em', height: '0.95em', background: '#FFC25E', boxShadow: '0 0 18px 3px rgba(255,150,40,0.85)'}} /> : null}
                </span>
              ) : null}
              <span style={{visibility: 'hidden'}}>{all.slice(typed).join('')}</span>
            </span>
          </React.Fragment>
        );
      })}
    </>
  );
};

// The name opens from the middle, comes into focus, and a glint runs across it.
const NAME_SECONDS = 0.7;
const Name: React.FC<{text: string; since: number}> = ({text, since}) => {
  const t = interpolate(since, [0, NAME_SECONDS], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  // Longhand background styles below: changing the `background` shorthand would reset background-clip.
  const glint = interpolate(since, [0.25, 1.05], [130, -30], clamp);
  return (
    <div style={{marginTop: 24, opacity: Math.min(1, t * 1.6), filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.85))'}}>
      <div style={{width: 260 * t, height: 3, margin: '0 auto 18px', background: 'linear-gradient(90deg, transparent, #FFC25E, transparent)'}} />
      <div style={{fontFamily: sans, fontWeight: 500, fontSize: 38, letterSpacing: 3, overflowWrap: 'anywhere', transform: `scale(${1.35 - 0.35 * t})`, filter: t < 1 ? `blur(${(1 - t) * 9}px)` : undefined, clipPath: `inset(-20px ${(1 - t) * 50}%)`, backgroundImage: 'linear-gradient(100deg, #FFD594 40%, #FFFFFF 50%, #FFD594 60%)', backgroundSize: '300% 100%', backgroundPosition: `${glint}% 0`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'}}>
        {text}
      </div>
    </div>
  );
};

export const NewYear2027: React.FC<WeddingProps> = ({fields}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const seconds = frame / fps;
  const clipUrl = typeof fields?.clipUrl === 'string' ? fields.clipUrl : '';
  const endUrl = typeof fields?.endUrl === 'string' ? fields.endUrl : '';
  const greeting = String(fields?.greeting || '');
  const name = String(fields?.name || '');
  const clipSeconds = Number(fields?.clipSeconds) || 8;
  // Found in the clip by the render service (src/clipMoments.ts).
  const blastAt = Number(fields?.explosionSeconds) || 0;
  const landingAt = Number(fields?.landingSeconds) || 0;
  // Just after the 7 lands, so the two hits read as one-two. Without a found landing, a safe guess.
  const titleAt = landingAt ? landingAt + 0.7 : blastAt ? blastAt + 2.6 : clipSeconds * 0.6;
  // The title already says it, so don't repeat it at the bottom.
  const message = /^\W*happy\s+new\s+year\W*$/i.test(greeting) ? '' : greeting.trim().replace(/\s+/g, ' ');
  const clipFrames = Math.round(clipSeconds * fps);

  // The message is typed once "2027" is burning and the title has settled; the name follows it.
  const greetingAt = Math.min(clipSeconds - 1.2, Math.max(titleAt + 0.4, clipSeconds - 1.5));
  const reveal = interpolate(seconds, [greetingAt - 0.3, greetingAt + 0.2], [0, 1], clamp);
  const typedFor = message ? typeSteps(message) * TYPE_STEP_SECONDS : 0;
  const nameAt = greetingAt + typedFor + 0.1;
  const total = durationInFrames / fps;
  // The build-up plays while the spark flies, and the beat drops on the explosion.
  const dropAt = blastAt || clipSeconds * 0.4;
  const musicFrom = Math.max(0, Math.round((dropAt - MUSIC_DROP) * fps));
  const musicVolume = (f: number) => {
    const t = (musicFrom + f) / fps;
    const fade = interpolate(t, [0, 0.2, total - 1.2, total], [0, 0.55, 0.55, 0], clamp);
    return blastAt ? fade * interpolate(t, [blastAt - 0.05, blastAt, blastAt + 0.35, blastAt + 0.9], [1, 0.65, 0.65, 1], clamp) : fade;
  };
  const greetingSize = message.length <= 18 ? 104 : message.length <= 34 ? 84 : 66;

  return (
    <AbsoluteFill style={{backgroundColor: '#05080C', overflow: 'hidden'}}>
      {endUrl ? (
        <Img src={endUrl} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${interpolate(seconds, [clipSeconds - CROSSFADE_SECONDS, total], [1, 1.035], clamp)})`}} />
      ) : null}
      {clipUrl ? (
        <Sequence durationInFrames={clipFrames}>
          <AbsoluteFill style={{opacity: endUrl ? interpolate(seconds, [clipSeconds - CROSSFADE_SECONDS, clipSeconds], [1, 0], clamp) : 1}}>
            <OffthreadVideo src={clipUrl} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
          </AbsoluteFill>
        </Sequence>
      ) : null}
      <AbsoluteFill style={{opacity: reveal}}>
        <Embers seconds={seconds} />
        <AbsoluteFill style={{background: 'linear-gradient(180deg, transparent 52%, rgba(5,4,3,0.82) 80%, rgba(5,4,3,0.92) 100%)'}} />
      </AbsoluteFill>
      {/* Bottom 360px stays free for the seal and for Instagram's own caption and buttons. */}
      <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', padding: '0 130px 360px', textAlign: 'center'}}>
        <div style={{fontFamily: serif, fontWeight: 700, fontSize: greetingSize, lineHeight: 1.1, color: '#FFF3DC', textShadow: '0 4px 30px rgba(0,0,0,0.75), 0 0 46px rgba(255,130,30,0.55)', overflowWrap: 'anywhere', textWrap: 'balance'}}>
          {message ? <Typed text={message} since={seconds - greetingAt} caretUntil={name ? nameAt - greetingAt : Infinity} /> : null}
        </div>
        {name ? (
          <Name text={name} since={seconds - nameAt} />
        ) : null}
      </AbsoluteFill>
      <Title since={seconds - titleAt} />
      <AbsoluteFill style={{backgroundColor: '#000', opacity: interpolate(seconds, [0, 0.25], [1, 0], clamp)}} />
      <Sequence from={musicFrom}>
        <Audio src={staticFile('new-year/celebration.mp3')} startFrom={Math.max(0, Math.round((MUSIC_DROP - dropAt) * fps))} volume={musicVolume} />
      </Sequence>
      {blastAt ? (
        <Sequence from={Math.round(blastAt * fps)}>
          <Audio src={staticFile('new-year/explosion.mp3')} volume={(f) => (landingAt > blastAt ? interpolate(blastAt + f / fps, [landingAt - 0.12, landingAt], [0.75, 0.35], clamp) : 0.75)} />
        </Sequence>
      ) : null}
      {landingAt ? (
        <Sequence from={Math.round(landingAt * fps)}>
          <Audio src={staticFile('new-year/landing.mp3')} />
        </Sequence>
      ) : null}
      {/* title.mp3 opens with the whoosh of the fall. */}
      <Sequence from={Math.max(0, Math.round((titleAt - TITLE_FALL_SECONDS) * fps))}>
        <Audio src={staticFile('new-year/title.mp3')} volume={0.8} />
      </Sequence>
      {message ? (
        <Sequence from={Math.round(greetingAt * fps)} durationInFrames={Math.max(1, Math.round(typedFor * fps))}>
          <Audio src={staticFile('new-year/typing.mp3')} volume={0.7} />
        </Sequence>
      ) : null}
      {name ? (
        <Sequence from={Math.round(nameAt * fps)}>
          <Audio src={staticFile('new-year/name.mp3')} volume={0.45} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};
