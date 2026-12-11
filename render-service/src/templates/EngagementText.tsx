import React from 'react';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const serif = 'RingInvitation, Georgia, serif';
const sans = 'Arial, sans-serif';

export function Line({children, size, delay = 0, small = false, italic = false}: {
  children: React.ReactNode; size: number; delay?: number; small?: boolean; italic?: boolean;
}) {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = Math.min(1, Math.max(0, (frame / fps - delay) / Math.min(.52, durationInFrames / fps * .22)));
  const eased = 1 - (1 - t) ** 3;
  return <div style={{fontFamily: small ? sans : serif, fontSize: size, fontStyle: italic ? 'italic' : undefined,
    lineHeight: small ? 1.25 : 1.06, letterSpacing: small ? 1 : -1.5, textWrap: 'balance', overflowWrap: 'anywhere',
    opacity: eased, transform: `translateY(${(1 - eased) * 36}px)`}}>{children}</div>;
}

export function CeremonyTime({time, dark, delay, gold}: {time: string; dark: boolean; delay: number; gold?: boolean}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const reveal = interpolate(frame / fps, [delay, delay + .38], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return <div style={{justifySelf: 'center', maxWidth: '100%', boxSizing: 'border-box', padding: '9px 40px 13px',
    background: gold ? '#efd09a' : dark ? '#54192b' : '#354621', color: gold ? '#261a12' : '#fff6df', border: '3px solid #c1a365', borderRadius: 64,
    fontFamily: sans, fontSize: 76, fontWeight: 600, lineHeight: 1.1, overflowWrap: 'anywhere',
    opacity: reveal, transform: `translateY(${16 * (1 - reveal)}px) scale(${.88 + .12 * reveal})`}}>{time}</div>;
}

export function VenueAddress({address}: {address: string}) {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const letters = React.useMemo(() => Array.from(new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(address), part => part.segment), [address]);
  const end = Math.min(1.65, durationInFrames / fps * .48);
  const fraction = interpolate(frame / fps, [Math.min(.48, end * .4), end], [0, 1], clamp);
  const count = Math.floor(fraction * letters.length);
  // The hidden suffix reserves its final line breaks while the address types on.
  return <div style={{fontFamily: serif, fontSize: address.length > 65 ? 76 : 91, lineHeight: 1.12,
    textWrap: 'balance', overflowWrap: 'anywhere'}}>
    {letters.slice(0, count).join('')}<span style={{visibility: 'hidden'}}>{letters.slice(count).join('')}</span>
  </div>;
}
