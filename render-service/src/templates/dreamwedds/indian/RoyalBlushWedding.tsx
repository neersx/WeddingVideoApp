import React, { createContext, useContext, useEffect, useState } from 'react';
import { AbsoluteFill, Audio, Easing, Img, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, cancelRender } from 'remotion';
import { DreamWeddsWeddingProps, resolveDreamWeddsDetails } from '../types';
import {ClosingCard} from '../../ClosingCard';
import {EventSchedule, schedulePageCount} from '../../EventSchedule';
import {namedPhotoSlides} from '../../types';
import {KineticText, MotionCaption} from '../../motion/kit';
import {resolveWeddingStyle} from '../styles';
import {StyleOrnaments} from '../StyleOrnaments';
// Adapted from DreamWedds' Charlotte & Liam 30-second 3D invitation sample.
// Motion uses a 30fps reference clock so 24fps and 30fps renders have the same pacing.
const useMotionFrame = () => useCurrentFrame() * 30 / useVideoConfig().fps;
const SceneContext = createContext<DreamWeddsWeddingProps | null>(null);
const useWedding = () => {
  const props = useContext(SceneContext);
  if (!props) throw new Error('Royal Blush requires wedding props');
  return {
    props,
    data: resolveDreamWeddsDetails(props)
  };
};
const field = (props: DreamWeddsWeddingProps, key: string) => typeof props.fields?.[key] === 'string' ? (props.fields[key] as string).trim() : '';
const fitName = (name: string, max = 78) => Math.max(42, Math.min(max, 1100 / Math.max(14, name.length)));
const useStyle = () => resolveWeddingStyle(useWedding().props);
const clamp = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const
};
const ease = (f: number) => spring({
  frame: f,
  fps: 30,
  config: {
    damping: 22,
    stiffness: 75,
    mass: 1.1
  }
});
const Eyebrow = ({
  children
}: {
  children: React.ReactNode;
}) => { const style = useStyle(); return <div style={{
  fontFamily: 'Arial',
  fontSize: 22,
  letterSpacing: style.letterSpacing,
  textTransform: 'uppercase',
  lineHeight: 1.5
}}>{children}</div>; };
function Backdrop() {
  const style = useStyle();
  const C = style.colors;
  const f = useMotionFrame();
  return <AbsoluteFill style={{
    background: `radial-gradient(ellipse at ${45 + Math.sin(f / 120) * 12}% 30%,${C.glow} 0%,${C.bg} 52%,${C.deep} 100%)`,
    overflow: 'hidden'
  }}>
 <StyleOrnaments style={style} frame={f} />
 {Array.from({
      length: 24
    }, (_, i) => <div key={i} style={{
      position: 'absolute',
      width: 3 + i % 4,
      height: 3 + i % 4,
      borderRadius: '50%',
      background: C.gold,
      opacity: .15 + i % 4 * .09,
      left: i * 163 % 1050 + Math.sin(f / 65 + i) * 16,
      top: (i * 277 + 1900 - f * (.22 + i % 3 * .12)) % 2100,
      boxShadow: `0 0 12px ${C.gold}`
    }} />)}
 <div style={{
      position: 'absolute',
      inset: 40,
      border: `1px solid ${C.gold}55`,
      borderRadius: 10
    }} />
 </AbsoluteFill>;
}
function Ring({
  index = 0
}: {
  index?: number;
}) {
  const style = useStyle();
  const C = style.colors;
  const f = useMotionFrame();
  return <div style={{
    position: 'absolute',
    width: 900 + index * 130,
    height: 900 + index * 130,
    left: 90 - index * 65,
    top: 450 - index * 65,
    border: `${index ? 1 : 2}px solid ${C.gold}55`,
    borderRadius: '50%',
    transform: `perspective(1500px) rotateX(${63 + Math.sin(f / 85) * 8}deg) rotateY(${Math.sin(f / 100) * 18}deg) rotateZ(${f * .12 + index * 45}deg)`,
    boxShadow: `0 0 40px ${C.gold}18`
  }} />;
}
function Shine() {
  const f = useMotionFrame();
  return <AbsoluteFill style={{
    pointerEvents: 'none',
    background: `linear-gradient(115deg,transparent ${-60 + f * 1.7}%,rgba(255,255,255,.15) ${-45 + f * 1.7}%,transparent ${-30 + f * 1.7}%)`
  }} />;
}
function Photo({
  src,
  position = 'center',
  fit = 'cover'
}: {
  src?: string;
  position?: string;
  fit?: React.CSSProperties["objectFit"];
}) {
  const style = useStyle();
  const C = style.colors;
  if (!src) {
    return <div style={{height: '100%', background: `linear-gradient(135deg,${C.bg},${C.gold})`}} />;
  }
  return <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}>
    {fit === 'contain' ? <Img src={src} aria-hidden style={{
      position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
      filter: 'blur(32px)', transform: 'scale(1.12)', opacity: .44
    }} /> : null}
    <Img src={src} style={{
      position: 'relative', width: '100%', height: '100%', objectFit: fit,
      objectPosition: position, display: 'block'
    }} />
  </div>;
}
function Frame({
  children,
  style = {}
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  const preset = useStyle();
  const C = preset.colors;
  return <div style={{
    position: 'absolute',
    border: `2px solid ${C.gold}`,
    padding: 12,
    background: C.paper,
    boxShadow: '0 35px 85px #0009,6px 5px 0 #796c4f',
    transformStyle: 'preserve-3d',
    boxSizing: 'border-box',
    ...style
  }}>{children}</div>;
}
function Caption({
  title,
  sub
}: {
  title: string;
  sub: string;
}) {
  const style = useStyle();
  const C = style.colors;
  const {fps} = useVideoConfig();
  const p = ease(useMotionFrame() - 15);
  return <div style={{
    position: 'absolute',
    left: 80,
    right: 80,
    bottom: sub ? 210 : 235,
    textAlign: 'center',
    color: C.text
  }}>
    <KineticText text={title} start={Math.round(fps * .13)} stagger={Math.round(fps * .055)}
      motion="rise" style={{fontSize: fitName(title), lineHeight: 1.2, overflowWrap: 'anywhere'}}
      unitStyle={() => ({maxWidth: '100%'})} />
    {sub && <div style={{fontFamily: 'Arial', fontSize: 25, marginTop: 28, letterSpacing: 3,
      opacity: p, transform: `translateY(${(1 - p) * 16}px)`}}>{sub}</div>}
  </div>;
}
function couplePhotos(props: DreamWeddsWeddingProps, data: ReturnType<typeof resolveDreamWeddsDetails>) {
  const portraits = new Set([data.bride.imageUrl, data.groom.imageUrl, ...namedPhotoSlides(props).map(slide => slide.src)]);
  return [...new Set([field(props, 'socialImageUrl'), ...(props.photos ?? []), ...data.banners])]
    .filter(src => src && !portraits.has(src)).slice(0, 4);
}

function Folio() {
  const style = useStyle();
  const C = style.colors;
  const {
    props,
    data
  } = useWedding();
  const names = `${data.bride.name} & ${data.groom.name}`;
  const openingPhotos = couplePhotos(props, data).slice(0, 1);
  const cardHeight = 1280;
  const f = useMotionFrame();
  const open = ease(f - 28);
  const {fps} = useVideoConfig();
  const details = ease(f - 44);
  return <>
 <div style={{
      position: 'absolute',
      top: 170,
      width: '100%',
      textAlign: 'center',
      color: C.accent
    }}><MotionCaption text={style.copy.opening} color={C.accent} rule={C.gold} fontFamily="Arial" size={22} /></div>
 <div style={{
      position: 'absolute',
      left: 110,
      top: 310,
      width: 860,
      height: cardHeight,
      perspective: 2000,
      transformStyle: 'preserve-3d',
      transform: `rotateX(${5 - Math.min(f, 130) * .03}deg)`
    }}>
  <div style={{
        position: 'absolute',
        inset: 0,
        background: C.paper,
        border: `3px solid ${C.gold}`,
        boxShadow: '0 45px 100px #0009',
        color: C.ink,
        textAlign: 'center',
        padding: '48px 30px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: openingPhotos.length ? 'flex-start' : 'center',
        boxSizing: 'border-box'
      }}>
   <div style={{opacity: open}}><Eyebrow>Together with our families</Eyebrow></div>
   <KineticText text={names} start={Math.round(fps * .95)} stagger={Math.round(fps * .06)}
     motion="rise" style={{fontSize: fitName(names, 73), lineHeight: 1.2, overflowWrap: 'anywhere', marginTop: 24}}
     unitStyle={() => ({maxWidth: '100%'})} />
   {openingPhotos.length ? <div style={{
          flex: '1 1 0',
          minHeight: 0,
          marginTop: 30,
          display: 'grid',
          gridTemplateColumns: `repeat(${openingPhotos.length}, minmax(0, 1fr))`,
          gap: 12
        }}>{openingPhotos.map(src => <div key={src} style={{
            minHeight: 0,
            overflow: 'hidden',
            background: C.bg,
            boxShadow: '0 10px 30px #142d2625'
          }}><Photo src={src} fit="contain" /></div>)}</div> : null}
   <div style={{opacity: details, transform: `translateY(${(1 - details) * 18}px)`}}>
   <div style={{
          fontSize: 35,
          marginTop: 30
        }}>{data.formattedDate || props.eventDate}</div><div style={{
          fontSize: 29,
          marginTop: 17,
          overflowWrap: 'anywhere'
        }}>{data.event.venue || props.venue.name || 'Venue to be announced'}</div><div style={{
          fontFamily: 'Arial',
          fontSize: 22,
          marginTop: 12,
          overflowWrap: 'anywhere'
        }}>{data.event.city || props.venue.city}</div>
   </div>
  </div>
  {[false, true].map(right => <div key={String(right)} style={{
        position: 'absolute',
        top: 0,
        left: right ? 430 : 0,
        width: 430,
        height: cardHeight,
        transformOrigin: right ? 'right center' : 'left center',
        transform: `rotateY(${open * (right ? 145 : -145)}deg)`,
        backfaceVisibility: 'hidden',
        background: `linear-gradient(${right ? 225 : 135}deg,${C.glow},${C.deep})`,
        border: `2px solid ${C.gold}`,
        boxSizing: 'border-box',
        boxShadow: `inset 0 0 0 14px ${C.bg},inset 0 0 0 16px ${C.gold}88`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: C.accent
      }}>
    <div style={{
          position: 'absolute',
          inset: '90px 45px',
          border: `1px solid ${C.gold}88`,
          borderRadius: '220px 220px 0 0'
        }} />
    <div style={{
          fontSize: 165,
          fontStyle: 'italic'
        }}>{(right ? data.groom.name : data.bride.name).trim().charAt(0)}</div><Shine />
  </div>)}
 </div>
 <div style={{
      position: 'absolute',
      bottom: 195,
      width: '100%',
      textAlign: 'center',
      fontSize: 31,
      fontStyle: 'italic',
      color: C.text,
      opacity: interpolate(f, [30, 65], [0, 1], clamp)
    }}>A beautiful beginning awaits.</div>
 </>;
}
function SlidingAlbum({photos, names}: {photos: string[]; names: string}) {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const {colors} = useStyle();
  const interval = Math.min(fps, durationInFrames / (photos.length - 1));
  const slideFrames = Math.min(.42 * fps, interval * .58);
  const travel = (start: number) => interpolate(frame, [start, start + slideFrames], [0, 1], {
    ...clamp, easing: Easing.inOut(Easing.cubic),
  });
  return <>
    {[160, 1690].map(top => <div key={top} style={{position: 'absolute', top, left: 62, right: 62,
      borderBlock: `2px solid ${colors.gold}`, height: 9}} />)}
    {photos.map((src, i) => {
      // The opening print stays at the far right. Only the newer prints exchange the foreground.
      const enter = i < 2 ? 1 : travel((i - 1) * interval);
      const retreat = i > 0 && i < photos.length - 1 ? travel(i * interval) : 0;
      if (!enter || (i > 0 && i + 2 < photos.length && frame >= (i + 1) * interval + slideFrames)) return null;
      const x = i === 0 ? 200 : -990 * (1 - enter) + 135 * retreat;
      const scale = i === 0 ? .79 : 1 - .135 * retreat;
      return <Frame key={src} style={{left: 62, top: 300, width: 800, height: 1150,
        zIndex: i, transform: `translate(${x}px, ${i === 0 ? 45 : retreat * 24}px) scale(${scale})`,
        boxShadow: '0 20px 44px #0004', padding: 10}}>
        <Photo src={src} fit="contain" />
      </Frame>;
    })}
    <div style={{position: 'absolute', left: 54, right: 54, top: 1525, textAlign: 'center',
      color: colors.text, fontSize: fitName(names), overflowWrap: 'anywhere'}}>{names}</div>
  </>;
}

function Gallery() {
  const style = useStyle();
  const C = style.colors;
  const {
    props,
    data
  } = useWedding();
  const photos = couplePhotos(props, data);
  const f = useMotionFrame();
  const p = ease(f);
  if (photos.length > 1) {
    return <SlidingAlbum photos={photos} names={`${data.bride.name} & ${data.groom.name}`} />;
  }
  return <>
 <Ring /><Ring index={1} />
 <div style={{
      position: 'absolute',
      inset: 0,
      perspective: 1800
    }}><div style={{
        position: 'absolute',
        inset: 0,
        transformStyle: 'preserve-3d',
        transform: `rotateY(${Math.sin(f / 65) * 8}deg) rotateX(${Math.sin(f / 90) * 3}deg)`
      }}>
 {[{
          src: photos[1] || photos[0],
          x: -45,
          y: 545,
          r: -15,
          z: -160
        }, {
          src: photos[2] || photos[0],
          x: 510,
          y: 505,
          r: 16,
          z: -130
        }, {
          src: photos[0],
          x: 165,
          y: 400,
          r: -2,
          z: 90
        }].map((v, i) => <Frame key={i} style={{
          left: v.x,
          top: v.y,
          width: i === 2 ? 750 : 610,
          height: i === 2 ? 930 : 880,
          transform: `translate3d(${(1 - p) * (i === 0 ? -180 : 180)}px,${(1 - p) * 160}px,${v.z - (1 - p) * 650}px) rotateY(${v.r}deg) rotateZ(${v.r / 3}deg)`,
          opacity: p
        }}><Photo src={v.src} /><Shine /></Frame>)}
 </div></div>
 <Caption title={`${data.bride.name} & ${data.groom.name}`} sub="A LIFETIME OF LITTLE ADVENTURES" />
 </>;
}
function Portrait({
  bride, src
}: {
  bride: boolean;
  src?: string;
}) {
  const style = useStyle();
  const C = style.colors;
  const {
    data
  } = useWedding();
  const person = bride ? data.bride : data.groom;
  const f = useMotionFrame();
  const p = ease(src ? f + 18 : f);
  const angle = (1 - p) * (bride ? -68 : 68) + Math.sin(f / 50) * (bride ? 4 : -4);
  return <>
 <div style={{
      position: 'absolute',
      top: 140,
      width: '100%',
      textAlign: 'center',
      color: C.accent
    }}><MotionCaption text={bride ? 'Meet the bride' : 'Meet the groom'} color={C.accent} rule={C.gold} fontFamily="Arial" size={22} /></div><Ring />
 <div style={{
      position: 'absolute',
      inset: 0,
      perspective: 1800
    }}><Frame style={{
        left: 160,
        top: 285,
        width: 760,
        height: 1090,
        transform: `translateZ(${p * 80}px) rotateY(${angle}deg) rotateX(${(1 - p) * 9}deg)`,
        borderRadius: style.portraitRadius
      }}><div style={{
          position: 'relative',
          height: '100%',
          overflow: 'hidden',
          background: C.bg,
          borderRadius: 12
        }}><Photo src={src || person.imageUrl} fit="contain" /><Shine />
          <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, padding: '88px 38px 48px',
            background: 'linear-gradient(transparent, #231323E8 58%, #231323)', textAlign: 'center', color: '#FFF7EA'}}>
            <KineticText text={person.name} motion="rise" style={{fontSize: fitName(person.name, 92), lineHeight: 1.12,
              overflowWrap: 'anywhere'}} unitStyle={() => ({maxWidth: '100%'})} />
            <div style={{font: '25px Arial', letterSpacing: 6, color: '#F4D394', marginTop: 20}}>{bride ? 'THE BRIDE' : 'THE GROOM'}</div>
          </div>
        </div></Frame></div>
 </>;
}
function Schedule() {
  const {props} = useWedding();
  const {colors, fontFamily} = useStyle();
  const {durationInFrames} = useVideoConfig();
  return <EventSchedule events={props.schedule ?? []} duration={durationInFrames} fontFamily={fontFamily}
    fallbackStyle={props.scheduleFallback} backgroundUrl={props.scheduleBackdropUrl} gold={colors.gold} />;
}

function Event() {
  const style = useStyle();
  const C = style.colors;
  const {
    props,
    data
  } = useWedding();
  const time = field(props, 'eventTime');
  const f = useMotionFrame();
  const p = ease(f);
  return <>
 <div style={{
      position: 'absolute',
      top: 140,
      width: '100%',
      textAlign: 'center',
      color: C.accent
    }}><Eyebrow>{style.copy.event}</Eyebrow></div>
 <div style={{
      position: 'absolute',
      inset: 0,
      perspective: 2000
    }}><Frame style={{
        left: 115,
        top: 310,
        width: 850,
        height: 1310,
        padding: 24,
        transform: `translateZ(${30 + Math.sin(f / 70) * 15}px) rotateX(${(1 - p) * 58 + Math.sin(f / 100) * 2}deg) rotateY(${(1 - p) * -18}deg)`,
        transformOrigin: 'center bottom'
      }}>
 <div style={{
          height: 575,
          transform: 'translateZ(32px)',
          boxShadow: '0 18px 35px #142d2630'
        }}><Photo src={data.event.imageUrl || data.banners[0] || props.photos?.[0]} /></div>
 <div style={{
          textAlign: 'center',
          padding: '52px 25px',
          color: C.ink,
          transform: 'translateZ(55px)'
        }}><div style={{
            fontSize: fitName(data.event.title, 59),
            lineHeight: 1.2,
            overflowWrap: 'anywhere'
          }}>{data.event.title}</div><div style={{
            height: 1,
            width: 130,
            background: C.gold,
            margin: '36px auto'
          }} /><div style={{
            fontFamily: 'Arial',
            fontSize: 31,
            letterSpacing: 2
          }}>{data.event.formattedDate || data.formattedDate || props.eventDate}</div>{time ? <div style={{
            fontSize: 52,
            margin: '25px 0'
          }}>{time}</div> : <div style={{
            height: 35
          }} />}<div style={{
            fontSize: 36,
            overflowWrap: 'anywhere'
          }}>{data.event.venue || props.venue.name || 'Venue to be announced'}</div><div style={{
            fontFamily: 'Arial',
            fontSize: 25,
            marginTop: 24
          }}>{data.event.city || props.venue.city}</div></div><Shine />
 </Frame></div>
 </>;
}
function Invite() {
  const {props, data} = useWedding();
  const {colors, copy, fontFamily} = useStyle();
  const website = field(props, 'websiteUrl');
  const when = props.schedule?.find(event => event.isMain)?.time || data.event.formattedDate || data.formattedDate || props.eventDate;
  const reveal = ease(useMotionFrame());
  return <AbsoluteFill style={{overflow: 'hidden', color: colors.text, fontFamily,
    background: `radial-gradient(ellipse at 12% 24%, ${colors.glow}55, transparent 62%), linear-gradient(145deg, ${colors.bg} 25%, ${colors.deep} 94%)`}}>
    <Img src={staticFile('dreamwedds/invitation-table.webp')} style={{position: 'absolute', bottom: -12, left: '-5%',
      width: '110%', height: 'auto', transformOrigin: 'bottom center', transform: `scale(${1.025 - .025 * reveal})`}} />
    <div style={{position: 'absolute', top: 134, left: 88, right: 82, overflowWrap: 'anywhere',
      opacity: reveal, transform: `translateY(${16 * (1 - reveal)}px)`}}>
      <div style={{fontStyle: 'italic', fontSize: 48, lineHeight: 1.18}}>With love, {data.bride.name} &amp; {data.groom.name}</div>
      <div style={{margin: '42px 0 32px', fontSize: 151, lineHeight: .98, letterSpacing: -4}}>We saved<br />you a place</div>
      <div style={{maxWidth: 810, fontSize: 52, lineHeight: 1.25}}>{copy.invitation}</div>
      <div style={{width: 164, height: 3, background: colors.gold, margin: '45px 0 28px'}} />
      <div style={{fontSize: 67, lineHeight: 1.14}}>{when}</div>
      {website && <div style={{marginTop: 20, fontSize: 29, lineHeight: 1.18}}>{website}</div>}
    </div>
  </AbsoluteFill>;
}
function Closing() {
  return <ClosingCard brand={useWedding().props.closingBrand} style={useStyle()} />;
}
export const RoyalBlushWedding: React.FC<DreamWeddsWeddingProps> = props => {
  const [handle] = useState(() => delayRender('Load Royal Blush invitation font'));
  useEffect(() => {
    const font = new FontFace('InvitationSerif', `url(${staticFile('dreamwedds/invitation-serif.woff2')})`);
    font.load().then(loaded => {
      document.fonts.add(loaded);
      continueRender(handle);
    }).catch(cancelRender);
  }, [handle]);
  const frame = useCurrentFrame();
  const {
    durationInFrames,
    fps
  } = useVideoConfig();
  const slides = namedPhotoSlides(props);
  const pageCount = props.tags?.includes('ai') ? schedulePageCount(props.schedule ?? []) : 0;
  const data = resolveDreamWeddsDetails(props);
  const portraitSlides = slides.length ? slides : [
    {bride: true, src: data.bride.imageUrl},
    {bride: false, src: data.groom.imageUrl},
  ].filter(slide => Boolean(slide.src));
  const album = couplePhotos(props, data);
  const closingPhoto = album.at(-1);
  const track = [<Folio />, <Gallery />, ...portraitSlides.map(slide => <Portrait bride={slide.bride} src={slide.src} />),
    pageCount ? <Schedule /> : <Event />, <Invite />,
    ...(closingPhoto ? [<><Frame style={{left: 90, top: 275, width: 900, height: 1120}}><Photo src={closingPhoto} fit="contain" /></Frame>
      <Caption title={`${data.bride.name} & ${data.groom.name}`} sub="" /></>] : []), <Closing />];
  const weights = slides.length ? [5, 4, ...portraitSlides.map(() => 2.5), 5, 3, 2] :
    [5, 5, ...portraitSlides.map(() => 4), 6, 4, 2];
  if (pageCount) weights[2 + portraitSlides.length] = Math.max(weights[2 + portraitSlides.length], pageCount * 4);
  if (closingPhoto) weights.splice(weights.length - 1, 0, 2.5);
  // InvitaVideos videos are paid: no closing brand card. DreamWedds keeps it.
  if (props.closingBrand !== 'dreamwedds') {
    track.pop();
    weights.pop();
  }
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let elapsed = 0;
  const boundaries = [0, ...weights.map(weight => {
    elapsed += weight;
    return Math.round(elapsed / total * durationInFrames);
  })];
  const volume = interpolate(frame, [0, fps, durationInFrames - fps * 2, durationInFrames], [0, .65, .65, 0], clamp);
  return <SceneContext.Provider value={props}>
    <AbsoluteFill style={{
      fontFamily: resolveWeddingStyle(props).fontFamily,
      overflow: 'hidden'
    }}>
      <Backdrop />
      {props.musicUrl ? <Audio src={props.musicUrl} volume={volume} /> : null}
      {track.map((scene, index) => <Sequence key={index} from={boundaries[index]} durationInFrames={boundaries[index + 1] - boundaries[index]}>{scene}</Sequence>)}
    </AbsoluteFill>
  </SceneContext.Provider>;
};
