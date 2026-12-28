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

export const NewYear2027: React.FC<WeddingProps> = ({fields}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const seconds = frame / fps;
  const clipUrl = typeof fields?.clipUrl === 'string' ? fields.clipUrl : '';
  const endUrl = typeof fields?.endUrl === 'string' ? fields.endUrl : '';
  const greeting = String(fields?.greeting || 'Happy New Year');
  const name = String(fields?.name || '');
  const clipSeconds = Number(fields?.clipSeconds) || 8;
  // Found in the clip by the render service (src/clipMoments.ts).
  const blastAt = Number(fields?.explosionSeconds) || 0;
  const landingAt = Number(fields?.landingSeconds) || 0;
  const clipFrames = Math.round(clipSeconds * fps);

  // The greeting arrives once "2027" is burning, and stays to the end.
  const greetingAt = clipSeconds * 0.76;
  const reveal = interpolate(seconds, [greetingAt, greetingAt + 0.8], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const nameReveal = interpolate(seconds, [greetingAt + 0.5, greetingAt + 1.2], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const total = durationInFrames / fps;
  // The build-up plays while the spark flies, and the beat drops on the explosion.
  const dropAt = blastAt || clipSeconds * 0.4;
  const musicFrom = Math.max(0, Math.round((dropAt - MUSIC_DROP) * fps));
  const musicVolume = (f: number) => {
    const t = (musicFrom + f) / fps;
    const fade = interpolate(t, [0, 0.2, total - 1.2, total], [0, 0.55, 0.55, 0], clamp);
    return blastAt ? fade * interpolate(t, [blastAt - 0.05, blastAt, blastAt + 0.35, blastAt + 0.9], [1, 0.65, 0.65, 1], clamp) : fade;
  };
  const greetingSize = greeting.length <= 18 ? 104 : greeting.length <= 34 ? 84 : 66;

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
        <div style={{fontFamily: serif, fontWeight: 700, fontSize: greetingSize, lineHeight: 1.1, color: '#FFF3DC', textShadow: '0 4px 30px rgba(0,0,0,0.75), 0 0 46px rgba(255,130,30,0.55)', overflowWrap: 'anywhere', opacity: reveal, transform: `translateY(${(1 - reveal) * 40}px)`}}>
          {greeting}
        </div>
        {name ? (
          <div style={{marginTop: 26, fontFamily: sans, fontWeight: 500, fontSize: 38, letterSpacing: 3, color: '#FFD594', textShadow: '0 2px 14px rgba(0,0,0,0.8)', overflowWrap: 'anywhere', opacity: nameReveal, transform: `translateY(${(1 - nameReveal) * 24}px)`}}>
            {name}
          </div>
        ) : null}
      </AbsoluteFill>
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
    </AbsoluteFill>
  );
};
