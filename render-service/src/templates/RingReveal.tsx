import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Line, VenueAddress, CeremonyTime} from './EngagementText';
import {RingBox} from './RingBox';
import {WeddingProps} from './types';
import {musicVolume} from './motion/kit';

type Look = 'garden' | 'velvet';
const scenes = ['01-announcement', '02-couple', '03-ring-reveal', '04-ceremony', '05-invitation'];
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const transitionSeconds = .52;
// The highlight tracks the solitaire inside the same moving layer as the photograph.
function SolitaireLight({look}: {look: Look}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pulse = (.5 + .5 * Math.cos((frame / fps - 1.15) * Math.PI)) ** 4;
  return <div style={{position: 'absolute', left: look === 'garden' ? '50.4%' : '50%', top: look === 'garden' ? '58%' : '59.4%',
    width: 135, height: 135, transform: 'translate(-50%, -50%)', opacity: .23 + .77 * pulse,
    background: 'radial-gradient(circle,#fffef7 0%,#ffe4a9b8 6%,#ffc66a52 24%,transparent 66%)'}}>
    {[0, 78].map(angle => <div key={angle} style={{position: 'absolute', top: '49%', width: '100%', height: 4,
      background: 'linear-gradient(90deg,transparent,#fff8db,transparent)', transform: `rotate(${angle + 12}deg) scaleX(${.3 + pulse * .7})`}} />)}
  </div>;
}

function Screen({look, index, props}: {look: Look; index: number; props: WeddingProps}) {
  const frame = useCurrentFrame();
  const {durationInFrames, fps} = useVideoConfig();
  const progress = frame / Math.max(1, durationInFrames - 1);
  const transition = Math.max(1, Math.ceil(fps * transitionSeconds));
  const enter = interpolate(frame, [0, transition], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const exit = index < scenes.length - 1
    ? interpolate(frame, [durationInFrames - transition, durationInFrames - 1], [0, 1], {...clamp, easing: Easing.in(Easing.quad)})
    : 0;
  const zoom = 1 + (index ? .055 * enter : 0) + .16 * exit;
  const opening = interpolate(frame, [fps * .28, Math.min(fps * 2.05, durationInFrames * .78)], [0, 1],
    {...clamp, easing: Easing.inOut(Easing.cubic)});
  const dark = look === 'velvet';
  const photos = (props.photos || []).filter(Boolean);
  const group = Math.min(Math.floor(progress * Math.ceil(photos.length / 2)), Math.max(0, Math.ceil(photos.length / 2) - 1));
  const portraits = photos.slice(group * 2, group * 2 + 2);
  const names = [props.couple.partnerOne, props.couple.partnerTwo].filter(Boolean);
  const venueName = props.venue.name?.trim() || '';
  const city = props.venue.city?.trim() || '';
  const cityAlreadyIncluded = venueName.split(',').some(part => part.trim().toLowerCase() === city.toLowerCase());
  const venue = [venueName, cityAlreadyIncluded ? '' : city].filter(Boolean).join(', ');
  const rows = (props.schedule || []).slice(0, 3);
  const top = [32, photos.length ? 30 : 50, 22, 50, 31][index];
  const caption = props.message?.trim() || 'We hope you can join us.';
  return <AbsoluteFill style={{color: dark ? '#fff0d7' : '#35401c', overflow: 'hidden',
    transform: `scale(${zoom})`, transformOrigin: index === 2 ? '50% 59%' : '50% 48%', opacity: index ? enter : 1}}>
    <AbsoluteFill style={{transform: `scale(${1 + .035 * progress})`}}>
      {index === 2 ? <RingBox look={look} opening={opening} /> : <Img src={staticFile(`ring-reveal/${scenes[index]}-${look}.jpg`)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />}
      {index === 2 && <AbsoluteFill style={{opacity: interpolate(opening, [.35, .85], [0, 1], clamp)}}><SolitaireLight look={look} /></AbsoluteFill>}
    </AbsoluteFill>
    {index === 1 && portraits.length > 0 && <div key={group} style={{position: 'absolute', top: '46%', height: '33%', left: '13%', right: '13%', display: 'flex', justifyContent: 'center', gap: 20}}>
      {portraits.map((src, i) => <Img key={i} src={src} style={{width: portraits.length === 1 ? '62%' : '47%', height: '100%', objectFit: 'cover',
        borderRadius: '180px 180px 12px 12px', border: '4px solid #bda16a', boxShadow: '0 12px 30px #33221133'}} />)}
    </div>}
    <div style={{position: 'absolute', top: `${top}%`, left: '11%', right: '11%', transform: 'translateY(-50%)', textAlign: 'center', display: 'grid', gap: index >= 3 ? 30 : 16}}>
      {index === 0 && <>
        <Line size={47} small>You're invited to our</Line>
        <Line size={138} delay={.15}>Engagement<br/>Ceremony</Line>
      </>}
      {index === 1 && names.map((name, i) => <React.Fragment key={i}>
        {i > 0 && <Line size={70} italic delay={.15}>&amp;</Line>}
        <Line size={Math.min(photos.length ? 125 : 190, Math.max(58, 1540 / name.length))} delay={i * .28}>{name}</Line>
      </React.Fragment>)}
      {index === 2 && <Line size={112} italic>Join us as we<br/>exchange rings</Line>}
      {index === 3 && <>
        <Line size={47} small>Engagement ceremony</Line>
        {props.eventDate && <Line size={props.eventDate.length > 20 ? 80 : 113} delay={.12}>{props.eventDate}</Line>}
        {rows.map((row, i) => <React.Fragment key={i}>
          {(rows.length > 1 || !row.time) && row.name && <Line size={54} small>{row.name}</Line>}
          {row.time && <CeremonyTime time={row.time} dark={dark} delay={.18 + i * .08} />}
        </React.Fragment>)}
        {venue && <VenueAddress address={venue} />}
      </>}
      {index === 4 && <>
        <Line size={112} italic>Celebrate with us</Line>
        <Line size={caption.length > 90 ? 73 : 82} delay={.18}>{caption}</Line>
      </>}
    </div>
    {/* Paid InvitaVideos videos end with the shared sign-off seal instead. */}
    {index === 4 && props.closingBrand === 'dreamwedds' && <div style={{position: 'absolute', bottom: 55, alignSelf: 'center', padding: '10px 26px', borderRadius: 30,
      font: '30px Arial', color: '#fff5df', background: '#26190ed9'}}>dreamwedds.com</div>}
  </AbsoluteFill>;
}

function Invitation({look, props}: {look: Look; props: WeddingProps}) {
  const {durationInFrames, fps} = useVideoConfig();
  const cuts = [0, .15, .35, .55, .8, 1].map(fraction => Math.round(durationInFrames * fraction));
  return <AbsoluteFill style={{background: look === 'garden' ? '#efe3c9' : '#320c1a'}}>
    <style>{`@font-face{font-family:RingInvitation;src:url("${staticFile('dreamwedds/invitation-serif.woff2')}") format("woff2");}`}</style>
    {props.musicUrl && <Audio src={props.musicUrl} volume={frame => musicVolume(frame, durationInFrames, fps)} />}
    {scenes.map((name, index) => <Sequence key={name} from={cuts[index]}
      durationInFrames={cuts[index + 1] - cuts[index] + (index < 4 ? Math.ceil(fps * transitionSeconds) : 0)}>
      <Screen index={index} look={look} props={props} />
    </Sequence>)}
  </AbsoluteFill>;
}

export const RingReveal: React.FC<WeddingProps> = props => <Invitation look="garden" props={props} />;
export const VelvetRing: React.FC<WeddingProps> = props => <Invitation look="velvet" props={props} />;
