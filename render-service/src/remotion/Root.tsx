import React from 'react';
import {Composition} from 'remotion';
import {Marigold} from '../templates/Marigold';
import {Midnight} from '../templates/Midnight';
import {Heartbeat} from '../templates/Heartbeat';
import {Story} from '../templates/Story';
import {Poster} from '../templates/Poster';
import {PaperSuite} from '../templates/PaperSuite';
import {Showcase} from '../templates/Showcase';
import {EngagementGlow} from '../templates/EngagementGlow';
import {RoyalPalace} from '../templates/RoyalPalace';
import {RoyalScroll} from '../templates/RoyalScroll';
import {MoonlitGarden} from '../templates/MoonlitGarden';
import {RingReveal, VelvetRing} from '../templates/RingReveal';
import {ConfettiPop} from '../templates/ConfettiPop';
import {BirthdayEra} from '../templates/BirthdayEra';
import {GoldenHour} from '../templates/GoldenHour';
import {FromMyHeart} from '../templates/FromMyHeart';
import {ForeverSpecial} from '../templates/ForeverSpecial';
import {Journey} from '../templates/Journey';
import {Cascade} from '../templates/Cascade';
import {BrandOutro} from '../templates/BrandOutro';
import {defaultProps, FPS, WeddingProps} from '../templates/types';
import {withWatermark} from '../templates/Watermark';
import type {SealStyle} from '../templates/SignOffSeal';
import {RoyalBlushWedding} from '../templates/dreamwedds/indian/RoyalBlushWedding';
import {EmeraldNikah} from '../templates/dreamwedds/muslim/EmeraldNikah';
import {defaultDreamWeddsProps} from '../templates/dreamwedds/types';
import {AiStory, type AiStoryProps} from '../templates/dreamwedds/ai/AiStory';
import {AI_STORY_SAMPLES} from '../templates/dreamwedds/ai/samples';
import {planStory} from '../templates/dreamwedds/ai/story';
// Save-the-date templates (template ids circle-the-date, text-message, boarding-pass).
import {ConceptTextInvite} from '../templates/concepts/TextInvite';
import {ConceptBoardingPass} from '../templates/concepts/BoardingPass';
import {NewYear2027} from '../templates/NewYear2027';
import {ConceptCalendarCircle} from '../templates/concepts/CalendarCircle';

const meta = ({props}: {props: WeddingProps}) => {
  // Free videos render at a lower fps to cut cost; paid keep the default FPS.
  // durationInFrames is recomputed from the chosen fps so the real-time length
  // is identical regardless of frame rate.
  const fps = props.fps && props.fps > 0 ? Math.round(props.fps) : FPS;
  const seconds = Math.min(60, Math.max(5, props.durationInSeconds || 30));
  return {fps, durationInFrames: Math.round(seconds * fps)};
};

const aiStoryMeta = ({props}: {props: AiStoryProps}) => {
  const fps = props.fps && props.fps > 0 ? Math.round(props.fps) : FPS;
  const facts = props.aiStory?.facts ?? AI_STORY_SAMPLES[0].input.facts;
  return {fps, durationInFrames: Math.round(planStory(facts).totalSeconds * fps)};
};

const weddingPhotoTemplates = new Set(['Midnight', 'Heartbeat', 'Story', 'Showcase',
  'RoyalPalace', 'RoyalScroll', 'MoonlitGarden']);

const nativeInvitaEndings = new Set(['GoldenHour', 'BirthdayEra', 'ForeverSpecial', 'FromMyHeart', 'Journey', 'Cascade']);

// Sign-off seal per template: a colour that reads on the template's own final
// screen, and a bottom offset that keeps it clear of that screen's artwork.
const seals: Record<string, SealStyle> = {
  Marigold: {color: '#7A2E1F', bottom: 300},
  Midnight: {color: '#D4AF37'},
  Heartbeat: {color: '#9C2F4E'},
  Story: {color: '#7E5A22'},
  Poster: {color: '#F6EBD8', bottom: 80, halo: 'dark'},
  PaperSuite: {color: '#26303A', bottom: 62},
  Showcase: {color: '#D4B87A', bottom: 60},
  EngagementGlow: {color: '#F6EAD2', halo: 'dark'},
  RoyalPalace: {color: '#8A3B2E', bottom: 520, withPhotos: {color: '#8A3B2E', bottom: 70}},
  RoyalScroll: {color: '#E9C77B'},
  MoonlitGarden: {color: '#F6EAD2', halo: 'dark'},
  RingReveal: {color: '#5A3E22', halo: 'light'},
  VelvetRing: {color: '#F6EAD2', halo: 'dark'},
  ConfettiPop: {color: '#F4D27A', bottom: 220},
  BirthdayEra: {color: '#F3D9B1'},
  GoldenHour: {color: '#E8C88A', bottom: 120},
  FromMyHeart: {color: '#F2D3B3'},
  ForeverSpecial: {color: '#F2D3B3'},
  Journey: {color: '#D9C6A5'},
  Cascade: {color: '#D9C6A5'},
  ConceptTextInvite: {color: '#8A6A55'},
  ConceptBoardingPass: {color: '#2E4A62'},
  ConceptCalendarCircle: {color: '#6B5B4B', bottom: 60},
  NewYear2027: {color: '#FFE2B0', bottom: 90, halo: 'dark'},
  DreamWeddsRoyalBlush: {color: '#8E4A5A'},
  DreamWeddsEmeraldNikah: {color: '#E3C77A'},
  DreamWeddsAiStory: {color: '#E3C77A'},
};

const compositions: {id: string; component: React.FC<WeddingProps>}[] = [
  {id: 'Marigold', component: Marigold},
  {id: 'Midnight', component: Midnight},
  {id: 'Heartbeat', component: Heartbeat},
  {id: 'Story', component: Story},
  {id: 'Poster', component: Poster},
  {id: 'PaperSuite', component: PaperSuite},
  {id: 'Showcase', component: Showcase},
  {id: 'EngagementGlow', component: EngagementGlow},
  {id: 'RoyalPalace', component: RoyalPalace},
  {id: 'RoyalScroll', component: RoyalScroll},
  {id: 'MoonlitGarden', component: MoonlitGarden},
  {id: 'RingReveal', component: RingReveal},
  {id: 'VelvetRing', component: VelvetRing},
  {id: 'ConfettiPop', component: ConfettiPop},
  {id: 'BirthdayEra', component: BirthdayEra},
  {id: 'GoldenHour', component: GoldenHour},
  {id: 'FromMyHeart', component: FromMyHeart},
  {id: 'ForeverSpecial', component: ForeverSpecial},
  {id: 'Journey', component: Journey},
  {id: 'Cascade', component: Cascade},
  {id: 'ConceptTextInvite', component: ConceptTextInvite},
  {id: 'ConceptBoardingPass', component: ConceptBoardingPass},
  {id: 'ConceptCalendarCircle', component: ConceptCalendarCircle},
  {id: 'NewYear2027', component: NewYear2027},
];

export const Root: React.FC = () => (
  <>
    {compositions.map(({id, component}) => (
      <Composition
        key={id}
        id={id}
        component={withWatermark(component, ['Showcase', 'RingReveal', 'VelvetRing', 'EngagementGlow'].includes(id) ? 'both' : nativeInvitaEndings.has(id) ? 'invitavideos' : undefined, id === 'Showcase' ? 'showcase' : id === 'Marigold' ? 'marigold' : id === 'RoyalPalace' ? 'pink-city' : weddingPhotoTemplates.has(id), seals[id])}
        width={1080}
        height={1920}
        fps={FPS}
        durationInFrames={30 * FPS}
        defaultProps={defaultProps}
        calculateMetadata={meta}
      />
    ))}
    <Composition
      id="DreamWeddsRoyalBlush"
      component={withWatermark(RoyalBlushWedding, 'both', false, seals.DreamWeddsRoyalBlush)}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={30 * FPS}
      defaultProps={{...defaultProps, schedule: []}}
      calculateMetadata={meta}
    />
    <Composition
      id="DreamWeddsEmeraldNikah"
      component={withWatermark(EmeraldNikah, 'dreamwedds', true, seals.DreamWeddsEmeraldNikah)}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={30 * FPS}
      defaultProps={defaultDreamWeddsProps}
      calculateMetadata={meta}
    />
    {/* AI Story: length comes from the facts (events and photos), not durationInSeconds. */}
    <Composition
      id="DreamWeddsAiStory"
      component={withWatermark(AiStory, undefined, false, seals.DreamWeddsAiStory)}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={30 * FPS}
      defaultProps={{...defaultProps, closingBrand: 'dreamwedds', aiStory: AI_STORY_SAMPLES[0].input} as AiStoryProps}
      calculateMetadata={aiStoryMeta}
    />
    {/* Standalone preview of the shared closing branding screen — 4.5s reference cut. */}
    <Composition id="BrandOutro" component={BrandOutro} width={1080} height={1920} fps={FPS} durationInFrames={135} />
  </>
);
