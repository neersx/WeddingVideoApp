import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {WeddingProps} from './types';
import {WEDDING_STYLES, WeddingStyle} from './dreamwedds/styles';

export function ClosingCard({brand, style = WEDDING_STYLES['neutral-romance']}: {
  brand?: WeddingProps['closingBrand']; style?: WeddingStyle;
}) {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const p = interpolate(frame, [0, Math.max(1, Math.min(fps * .35, durationInFrames / 4))], [.2, 1], {extrapolateRight: 'clamp'});
  const {closing, colors} = style;
  if (brand === 'dreamwedds') return <AbsoluteFill style={{background: '#102c26', color: '#fff5df', alignItems: 'center', justifyContent: 'center', fontFamily: 'Georgia, serif'}}>
    <Img src={staticFile('dreamwedds/logo.png')} style={{width: '74%', objectFit: 'contain', opacity: p}} />
    <div style={{fontSize: 42, marginTop: 54, fontStyle: 'italic'}}>Your story. Beautifully shared.</div>
    <div style={{font: '32px Arial', letterSpacing: 4, marginTop: 32}}>dreamwedds.com</div>
  </AbsoluteFill>;
  const reveal = {opacity: p, transform: `translateY(${18 * (1 - p)}px)`};
  const logo = staticFile('invita-videos-mark.png');
  if (closing === 'midnight') return <AbsoluteFill style={{
    padding: '210px 96px 160px', justifyContent: 'space-between', color: '#fff1ed', overflow: 'hidden',
    background: `radial-gradient(ellipse at 90% 10%, ${colors.bg}, transparent 58%),linear-gradient(135deg,#231320,${colors.deep})`,
  }}>
    <div style={{position: 'absolute', right: -300, top: -340, width: 1020, height: 1020, borderRadius: '50%', border: '2px solid ' + colors.gold, opacity: .36}} />
    <div style={reveal}>
      <Img src={logo} style={{width: 410, height: 410, objectFit: 'contain'}} />
      <div style={{font: '26px Arial', letterSpacing: 6, marginTop: 78, textTransform: 'uppercase'}}>Video created by</div>
      <div style={{font: '108px InvitationSerif, Georgia, serif'}}>InvitaVideos</div>
    </div>
    <div style={{...reveal, paddingTop: 44, borderTop: '2px solid ' + colors.gold}}>
      <div style={{font: 'italic 76px Georgia, serif'}}>Create yours now</div>
      <div style={{font: '46px Arial', color: colors.gold, marginTop: 24}}>invitavideos.com</div>
    </div>
  </AbsoluteFill>;
  if (closing === 'garden') return <AbsoluteFill style={{alignItems: 'center', paddingTop: 220, background: '#405240'}}>
    <Img src={staticFile('wedding-backgrounds/garden.jpg')} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} />
    <div style={{...reveal, width: '86%', padding: '82px 24px', textAlign: 'center', background: '#fffaf0f5',
      outline: '2px solid #c3af87', outlineOffset: -20, color: colors.ink}}>
      <Img src={logo} style={{width: 248, height: 248, objectFit: 'contain'}} />
      <div style={{font: '24px Arial', letterSpacing: 5, marginTop: 36, textTransform: 'uppercase'}}>Video created by</div>
      <div style={{font: '98px InvitationSerif, Georgia, serif'}}>InvitaVideos</div>
      <div style={{font: 'italic 56px Georgia, serif', marginTop: 52}}>Create yours now</div>
      <div style={{font: 'bold 42px Arial', marginTop: 20}}>invitavideos.com</div>
    </div>
  </AbsoluteFill>;
  return <AbsoluteFill style={{
    alignItems: 'center', justifyContent: 'center', color: '#422137',
    background: 'radial-gradient(ellipse at 85% 10%, #f5d8dc, transparent 55%), linear-gradient(150deg,#fff9ed,#fff3ef 68%,#f5d7cc)',
  }}>
    <div style={{position: 'absolute', inset: 58, border: '2px solid #c99a86', borderRadius: '470px 470px 8px 8px'}} />
    <div style={{textAlign: 'center', opacity: p, transform: `translateY(${18 * (1 - p)}px)`}}>
      <Img src={logo} style={{width: 306, height: 306, objectFit: 'contain'}} />
      <div style={{font: '26px Arial', letterSpacing: 6, marginTop: 48, textTransform: 'uppercase'}}>Video created by</div>
      <div style={{fontFamily: 'InvitationSerif, Georgia, serif', fontSize: 116, lineHeight: 1.2}}>InvitaVideos</div>
      <div style={{width: 132, height: 2, background: '#bd8a70', margin: '76px auto 50px'}} />
      <div style={{font: 'italic 54px Georgia, serif'}}>Create yours now</div>
      <div style={{font: 'bold 46px Arial', marginTop: 24}}>invitavideos.com</div>
    </div>
  </AbsoluteFill>;
}
