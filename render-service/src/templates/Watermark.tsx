// Preview watermark for locked AI quick videos (props.watermark). Wraps any
// composition: the video plays normally underneath a repeated diagonal
// "PREVIEW" mark and a bottom band, so a locked preview can't stand in for the
// paid, clean version (which is re-rendered without it on unlock).
import React from 'react';
import {AbsoluteFill, Sequence, useVideoConfig} from 'remotion';
import {WeddingPhotoSequence} from './WeddingPhotoSequence';
import {ClosingCard} from './ClosingCard';
import type {WeddingProps} from './types';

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

export function withWatermark<P extends WeddingProps>(Component: React.FC<P>, nativeClosing?: 'both' | 'invitavideos' | 'dreamwedds', weddingPhotos: boolean | 'showcase' | 'marigold' | 'pink-city' = false): React.FC<P> {
  const Wrapped: React.FC<P> = (props) => {
    const {fps, durationInFrames} = useVideoConfig();
    const brand = props.closingBrand ?? 'invitavideos';
    const outroFrames = Math.min(Math.round(fps * 2.5), Math.round(durationInFrames * .12));
    const usePhotoSequence = weddingPhotos === 'marigold' || (weddingPhotos && Boolean(props.photos?.length));
    const finishWithFooter = weddingPhotos === 'showcase' && durationInFrames <= 20 * fps;
    const showBrandCard = !finishWithFooter && (usePhotoSequence || (nativeClosing !== 'both' && nativeClosing !== brand));
    return <AbsoluteFill>
      {usePhotoSequence ? <WeddingPhotoSequence component={Component} props={props} endingFrames={showBrandCard ? outroFrames : 0} footer={finishWithFooter ? brand : undefined} mattePhotos={weddingPhotos === 'marigold' || weddingPhotos === 'pink-city' ? weddingPhotos : undefined} /> : <Component {...props} />}
      {showBrandCard && <Sequence from={durationInFrames - outroFrames} durationInFrames={outroFrames}>
        <ClosingCard brand={brand} />
      </Sequence>}
      {props.watermark ? <Mark /> : null}
    </AbsoluteFill>;
  };
  Wrapped.displayName = `withWatermark(${Component.displayName || Component.name || 'Template'})`;
  return Wrapped;
}
