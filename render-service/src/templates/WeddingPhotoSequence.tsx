import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, useVideoConfig} from 'remotion';
import {KineticText, musicVolume} from './motion/kit';
import {namedPhotoSlides, WeddingProps} from './types';
import {ArchPhotoScreen} from './marigold/decor';
import {PinkCityPhotoScreen} from './RoyalPalace';

export type PhotoScreenStyle = 'marigold' | 'pink-city';
const SCREENS = {marigold: ArchPhotoScreen, 'pink-city': PinkCityPhotoScreen};

const Photo: React.FC<{src: string; name: string; role?: string; matte?: PhotoScreenStyle}> = ({src, name, role, matte}) => {
  if (matte) {
    const Screen = SCREENS[matte];
    return <Screen src={src} name={name} role={role} />;
  }
  return (
  <AbsoluteFill style={{overflow: 'hidden', backgroundColor: matte ? '#FFF8F0' : '#291a24'}}>
    {!matte && <Img src={src} style={{position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(28px)', opacity: .42, transform: 'scale(1.08)'}} />}
    <Img src={src} style={{width: '100%', height: matte ? '78%' : '100%', objectFit: 'contain'}} />
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, padding: matte ? '35px 80px 180px' : '140px 80px 230px',
      background: matte ? '#FFF8F0' : 'linear-gradient(transparent, #241622EA 72%, #241622)',
      textAlign: 'center', color: matte ? '#4A2545' : '#FFF7EA'}}>
      <KineticText text={name} motion="rise" stagger={1} style={{font: 'bold 88px Georgia, serif', overflowWrap: 'anywhere'}}
        unitStyle={() => ({maxWidth: '100%'})} />
      {role && <div style={{font: '27px Arial', letterSpacing: 6, color: matte ? '#805038' : '#F4D394', marginTop: 16}}>{role}</div>}
    </div>
  </AbsoluteFill>
  );
};

export function WeddingPhotoSequence<P extends WeddingProps>({component: Component, props, endingFrames, footer, mattePhotos}: {
  component: React.FC<P>; props: P; endingFrames: number; footer?: WeddingProps['closingBrand']; mattePhotos?: PhotoScreenStyle;
}) {
  const {fps, durationInFrames} = useVideoConfig();
  const photos = props.photos ?? [];
  const uploaded = new Set(photos);
  const portraits = namedPhotoSlides(props).filter(photo => uploaded.has(photo.src));
  const solo = new Set(portraits.map(photo => photo.src));
  const couples = photos.filter(src => !solo.has(src));
  const first = couples[0];
  const last = couples.at(-1);

  const intro = first ? Math.round(Math.min(fps * 1.2, durationInFrames * .09)) : 0;
  const closing = last ? Math.round(Math.min(fps * 2, durationInFrames * .12)) : 0;
  const portraitDuration = portraits.length
    ? Math.max(1, Math.floor(Math.min(fps * 2, durationInFrames * .32 / portraits.length)))
    : 0;
  const coreDuration = durationInFrames - endingFrames - intro - closing - portraitDuration * portraits.length;
  const portraitStart = intro + coreDuration;
  const names = `${props.couple.partnerOne} & ${props.couple.partnerTwo}`;
  const templateProps = {...props, photos: couples, musicUrl: null, managedPhotoEnding: true, fields: {...props.fields, namedPhotos: []}};

  return <>
    {props.musicUrl && <Audio src={props.musicUrl} volume={frame => musicVolume(frame, durationInFrames, fps)} />}
    {first && <Sequence durationInFrames={intro}><Photo matte={mattePhotos} src={first} name={names} /></Sequence>}
    <Sequence from={intro} durationInFrames={coreDuration}><Component {...templateProps} /></Sequence>
    {portraits.map(({src, name, bride}, index) => (
      <Sequence key={`${src}-${index}`} from={portraitStart + portraitDuration * index} durationInFrames={portraitDuration}>
        <Photo matte={mattePhotos} src={src} name={name} role={bride ? 'THE BRIDE' : 'THE GROOM'} />
      </Sequence>
    ))}
    {last && <Sequence from={durationInFrames - endingFrames - closing} durationInFrames={closing}><Photo matte={mattePhotos} src={last} name={names} /></Sequence>}
    {footer && <Sequence from={durationInFrames - Math.max(closing, portraitDuration, Math.round(fps))}>
      <div style={{position: 'absolute', bottom: props.watermark ? 134 : 42, left: 0, right: 0,
        textAlign: 'center', color: '#FFF7EA', font: 'bold 30px Arial', padding: '14px 0',
        background: 'linear-gradient(90deg, transparent, #241622E0 25%, #241622E0 75%, transparent)'}}>
        {footer === 'dreamwedds' ? 'dreamwedds.com' : 'Create yours at invitavideos.com'}
      </div>
    </Sequence>}
  </>;
}
