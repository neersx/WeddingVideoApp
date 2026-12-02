// Preview watermark for locked AI quick videos (props.watermark). Wraps any
// composition: the video plays normally underneath a repeated diagonal
// "PREVIEW" mark and a bottom band, so a locked preview can't stand in for the
// paid, clean version (which is re-rendered without it on unlock).
import React from 'react';
import {AbsoluteFill} from 'remotion';

const Mark: React.FC = () => (
  <AbsoluteFill style={{pointerEvents: 'none', overflow: 'hidden'}}>
    <div style={{position: 'absolute', inset: -400, transform: 'rotate(-28deg)', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 150}}>
      {Array.from({length: 9}).map((_, row) => (
        <div key={row} style={{whiteSpace: 'nowrap', fontFamily: 'Arial, sans-serif', fontWeight: 800, fontSize: 64, letterSpacing: 18, color: 'rgba(255,255,255,0.22)', textShadow: '0 0 6px rgba(0,0,0,0.25)', marginLeft: row % 2 ? -260 : 0}}>
          {'PREVIEW · INVITAVIDEOS · '.repeat(6)}
        </div>
      ))}
    </div>
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, padding: '34px 40px', background: 'linear-gradient(180deg, transparent, rgba(0,0,0,0.65))', textAlign: 'center', fontFamily: 'Arial, sans-serif', color: '#fff', fontSize: 34, fontWeight: 700, letterSpacing: 2}}>
      Preview · unlock on invitavideos.com to download
    </div>
  </AbsoluteFill>
);

export function withWatermark<P extends {watermark?: boolean}>(Component: React.FC<P>): React.FC<P> {
  const Wrapped: React.FC<P> = (props) => (
    <AbsoluteFill>
      <Component {...props} />
      {props.watermark ? <Mark /> : null}
    </AbsoluteFill>
  );
  Wrapped.displayName = `withWatermark(${Component.displayName || Component.name || 'Template'})`;
  return Wrapped;
}
