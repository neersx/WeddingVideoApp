// The InvitaVideos sign-off seal: a small single-colour mark and the domain,
// centred near the bottom of the final frame. It replaces the old closing brand
// slide (every video is paid) and fades in over the last ~2 seconds, staying
// fully visible while the template itself fades out underneath.
import React from 'react';
import {AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';

const {fontFamily: montserrat} = loadMontserrat('normal', {weights: ['500'], subsets: ['latin']});

export type SealStyle = {
  // Colour of the mark and the domain on the template's own final screen.
  color: string;
  // Distance from the bottom of the frame, in px, to keep clear of the design.
  bottom?: number;
  // 'dark' adds a soft dark shadow (for light seals on photos or busy art),
  // 'light' a soft light glow (for dark seals on busy light art).
  halo?: 'dark' | 'light';
  // Overrides for when the video has photos and the template's final screen changes
  // with them (e.g. a framed couple photo pushes the names down).
  withPhotos?: Omit<SealStyle, 'withPhotos'>;
};

// Seal for videos that end on a full-bleed couple photo (dark gradient at the bottom).
export const PHOTO_SEAL: SealStyle = {color: '#F6EAD2', bottom: 70, halo: 'dark'};

export const SEAL_SECONDS = 2.2;

export const SignOffSeal: React.FC<{seal: SealStyle}> = ({seal}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = interpolate(frame, [Math.round(fps * 0.2), Math.round(fps * 0.9)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const shadow =
    seal.halo === 'dark'
      ? 'drop-shadow(0 2px 10px rgba(0,0,0,0.55))'
      : seal.halo === 'light'
        ? 'drop-shadow(0 0 10px rgba(255,255,255,0.75))'
        : 'none';
  const mask = `url(${staticFile('invita-videos-mark-mask.png')})`;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', pointerEvents: 'none'}}>
      <div
        style={{
          marginBottom: seal.bottom ?? 90,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
          opacity: p * 0.92,
          transform: `translateY(${(1 - p) * 12}px)`,
          filter: shadow,
        }}
      >
        <div
          style={{
            width: 58,
            height: 58,
            backgroundColor: seal.color,
            WebkitMaskImage: mask,
            maskImage: mask,
            WebkitMaskSize: 'contain',
            maskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
          }}
        />
        <div style={{fontFamily: montserrat, fontWeight: 500, fontSize: 24, letterSpacing: 5, textTransform: 'uppercase', color: seal.color}}>
          invitavideos.com
        </div>
      </div>
    </AbsoluteFill>
  );
};
