import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CeremonyTime, Line, VenueAddress} from './EngagementText';
import {ThemeScreen} from './ThemeLayers';
import {musicVolume} from './motion/kit';
import {WeddingProps} from './types';

const scenes = [
  {id: 'opening', art: 'lantern', top: 61},
  {id: 'message', art: 'arch', top: 47},
  {id: 'photos', art: 'aisle', top: 50},
  {id: 'schedule', art: 'details', top: 51},
  {id: 'closing', art: 'seats', top: 36},
];
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

function CourtyardScene({scene, props, length, overlap}: {
  scene: typeof scenes[number]; props: WeddingProps; length: number; overlap: number;
}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const progress = frame / Math.max(1, length - 1);
  const enter = interpolate(frame, [0, overlap], [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
  const photos = (props.photos || []).filter(Boolean);
  const venue = props.venue.name?.trim() || '';
  const city = props.venue.city?.trim() || '';
  const address = [venue, venue.split(',').some(part => part.trim().toLowerCase() === city.toLowerCase()) ? '' : city].filter(Boolean).join(', ');
  const rows = (props.schedule || []).slice(0, 4);
  const names = [props.couple.partnerOne, props.couple.partnerTwo].filter(Boolean);
  const message = props.message?.trim();
  const hasDetails = Boolean(props.eventDate || rows.length || address);
  return <AbsoluteFill style={{overflow: 'hidden', opacity: scene.id === 'opening' ? 1 : enter}}>
    <Img src={staticFile(`engagement-courtyard/${scene.art}.jpg`)} style={{width: '100%', height: '100%', objectFit: 'cover',
      transform: `scale(${1 + progress * (scene.id === 'photos' ? .1 : .045)})`}}/>
    <ThemeScreen theme={props.theme} screenId={scene.id} durationInFrames={length}>
      {scene.id === 'photos' && photos.length > 0 && photos.map((src, i) => {
        const from = Math.floor(i * length / photos.length);
        const to = Math.floor((i + 1) * length / photos.length);
        return <Sequence key={i} from={from} durationInFrames={to - from}>
          <div style={{position: 'absolute', inset: '17% 17% 20%', overflow: 'hidden', borderRadius: '410px 410px 8px 8px',
            border: '4px solid #e4bd81', boxShadow: '0 14px 52px #0d172cb3'}}>
            <Img src={src} style={{width: '100%', height: '100%', objectFit: 'cover'}}/>
          </div>
        </Sequence>;
      })}
      <div style={{position: 'absolute', left: '12%', right: '12%', top: `${scene.top}%`, transform: 'translateY(-50%)',
        color: '#fff0d5', display: 'grid', gap: rows.length > 2 && scene.id === 'schedule' ? 10 : 24, textAlign: 'center', textShadow: '0 3px 19px #100e12'}}>
        {scene.id === 'opening' && <Line size={133}>An engagement invitation</Line>}
        {scene.id === 'message' && names.map((name, i) => <React.Fragment key={i}>
          {i > 0 && <Line size={76} italic delay={.14}>&amp;</Line>}
          <Line size={Math.max(58, Math.min(172, 1490 / name.length))} delay={.23 * i}>{name}</Line>
        </React.Fragment>)}
        {scene.id === 'schedule' && <>
          {props.eventDate && <Line size={110}>{props.eventDate}</Line>}
          {rows.map((row, i) => <React.Fragment key={i}>
            {(rows.length > 1 || !row.time) && row.name && <Line size={49} small>{row.name}</Line>}
            {row.time && <div style={{display: 'grid', textShadow: 'none'}}><CeremonyTime time={row.time} delay={.16 + .08 * i} dark gold/></div>}
          </React.Fragment>)}
          {address && <VenueAddress address={address}/>}
          {!hasDetails && <Line size={104}>Engagement ceremony</Line>}
        </>}
        {scene.id === 'closing' && <>
          <Line size={104} italic>Join us as we<br/>exchange rings.</Line>
          {message && <Line size={message.length > 90 ? 68 : 78} delay={.2}>{message}</Line>}
        </>}
      </div>
      {/* Paid InvitaVideos videos end with the shared sign-off seal instead. */}
      {scene.id === 'closing' && props.closingBrand === 'dreamwedds' && <div style={{position: 'absolute', bottom: 54, width: '100%', color: '#fff0d5', font: '32px Arial', textShadow: '0 1px 8px #000', textAlign: 'center'}}>
        dreamwedds.com
      </div>}
    </ThemeScreen>
  </AbsoluteFill>;
}

export function EngagementGlow(props: WeddingProps) {
  const {durationInFrames, fps} = useVideoConfig();
  const cuts = [0, .15, .35, .55, .8, 1].map(ratio => Math.round(durationInFrames * ratio));
  const overlap = Math.max(1, Math.round(.42 * fps));
  return <AbsoluteFill style={{background: '#101d35'}}>
    <style>{`@font-face{font-family:RingInvitation;src:url("${staticFile('dreamwedds/invitation-serif.woff2')}") format("woff2");}`}</style>
    {props.musicUrl && <Audio src={props.musicUrl} volume={f => musicVolume(f, durationInFrames, fps)}/>}
    {scenes.map((scene, i) => {
      const length = cuts[i + 1] - cuts[i] + (i < scenes.length - 1 ? overlap : 0);
      return <Sequence key={scene.id} from={cuts[i]} durationInFrames={length}>
        <CourtyardScene scene={scene} props={props} length={length} overlap={overlap}/>
      </Sequence>;
    })}
  </AbsoluteFill>;
}
