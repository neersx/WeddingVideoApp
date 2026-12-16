// Five hand-written scene scripts, one per tradition, written the way the AI
// director is asked to write them (plain JSON; art as shape trees). They prove
// the renderer, serve as Studio previews and are the AI's worked examples.
//
// Helpers below only build that JSON; the output is what matters.
import type {StoryFacts} from './story';

type Node = {tag: string; attrs: Record<string, string | number>; children?: Node[]};
const r1 = (v: number) => Math.round(v * 10) / 10;
const node = (tag: string, attrs: Record<string, string | number>, children?: Node[]): Node => ({tag, attrs, ...(children ? {children} : {})});
const g = (attrs: Record<string, string | number>, children: Node[]) => node('g', attrs, children);

const sample = (file: string) => `static:ai-story-samples/${file}`;

// ───────────────────────── art builders ─────────────────────────

/** Roses and leaves growing from a corner (viewBox 400×400, origin top-left). */
const roseSprig = () => ({
  viewBox: '0 0 400 400',
  nodes: [
    node('path', {d: 'M10 10 C 90 70, 150 110, 260 140', stroke: 'muted', strokeWidth: 3}),
    node('path', {d: 'M10 10 C 60 100, 90 170, 120 280', stroke: 'muted', strokeWidth: 3}),
    ...[[200, 112, 28], [150, 78, -20], [245, 150, 50], [92, 190, 70], [72, 120, 115], [128, 250, 40]].map(([x, y, a], i) =>
      node('ellipse', {cx: x, cy: y, rx: i % 2 ? 30 : 34, ry: 12, fill: 'muted', fillOpacity: 0.85, transform: `rotate(${a} ${x} ${y})`})),
    node('circle', {cx: 92, cy: 80, r: 58, fill: 'highlight'}),
    node('circle', {cx: 92, cy: 80, r: 40, fill: '#D9918D'}),
    node('path', {d: 'M92 52 C 116 56, 120 92, 96 104 C 74 112, 62 86, 80 74 C 94 66, 104 82, 94 90', stroke: '#A85F5E', strokeWidth: 4, strokeLinecap: 'round'}),
    node('circle', {cx: 182, cy: 62, r: 30, fill: '#F2CFC9'}),
    node('path', {d: 'M182 48 C 196 52, 196 72, 182 76 C 170 78, 166 62, 178 60', stroke: '#C98A88', strokeWidth: 3}),
    node('circle', {cx: 60, cy: 178, r: 24, fill: '#F2CFC9'}),
    node('circle', {cx: 60, cy: 178, r: 10, fill: '#D99A96'}),
    ...[[270, 138, 7], [118, 290, 7], [232, 92, 5], [40, 240, 5]].map(([x, y, r]) => node('circle', {cx: x, cy: y, r, fill: 'accent'})),
  ],
});

/** A tall double garden arch framing the whole screen. */
const gardenArch = () => ({
  viewBox: '0 0 1080 1920',
  nodes: [
    node('path', {d: 'M110 1830 V700 Q110 260 540 200 Q970 260 970 700 V1830', stroke: 'accent', strokeWidth: 3}),
    node('path', {d: 'M140 1800 V712 Q140 300 540 240 Q940 300 940 712 V1800', stroke: 'accent', strokeWidth: 1.5, strokeOpacity: 0.6}),
  ],
});

/** Radial mandala of petals (viewBox centred on 0,0). */
const mandala = () => ({
  viewBox: '-200 -200 400 400',
  nodes: [
    ...Array.from({length: 16}, (_, i) => node('ellipse', {cx: 0, cy: -128, rx: 20, ry: 56, stroke: 'accent', strokeWidth: 2, fill: 'accent', fillOpacity: 0.08, transform: `rotate(${i * 22.5})`})),
    ...Array.from({length: 12}, (_, i) => node('ellipse', {cx: 0, cy: -72, rx: 16, ry: 38, fill: 'highlight', fillOpacity: 0.35, stroke: 'accent', strokeWidth: 1.5, transform: `rotate(${i * 30 + 15})`})),
    node('circle', {cx: 0, cy: 0, r: 34, stroke: 'accent', strokeWidth: 3, fill: 'accent', fillOpacity: 0.2}),
    node('circle', {cx: 0, cy: 0, r: 186, stroke: 'accent', strokeWidth: 1.5, strokeDasharray: '2 10'}),
    ...Array.from({length: 24}, (_, i) => {
      const a = (i * 15 * Math.PI) / 180;
      return node('circle', {cx: r1(Math.sin(a) * 196), cy: r1(-Math.cos(a) * 196), r: 3.5, fill: 'accent'});
    }),
  ],
});

const flower = (x: number, y: number, r: number): Node => g({}, [
  node('circle', {cx: r1(x), cy: r1(y), r, fill: 'highlight'}),
  node('circle', {cx: r1(x), cy: r1(y), r: r1(r * 0.62), fill: '#F7B733'}),
  node('circle', {cx: r1(x), cy: r1(y), r: r1(r * 0.25), fill: '#B35A12'}),
]);

/** A marigold garland swag with hanging strands (viewBox 1080×340). */
const marigoldGarland = () => {
  const p = (t: number) => ({x: (1 - t) ** 2 * -20 + 2 * (1 - t) * t * 540 + t ** 2 * 1100, y: (1 - t) ** 2 * 30 + 2 * (1 - t) * t * 250 + t ** 2 * 30});
  const strands = [0.18, 0.38, 0.62, 0.82].map(t => {
    const {x, y} = p(t);
    return g({}, [node('line', {x1: r1(x), y1: r1(y), x2: r1(x), y2: r1(y + 120), stroke: 'accent', strokeWidth: 2}),
      ...[34, 64, 94].map(dy => flower(x, y + dy, 11))]);
  });
  return {
    viewBox: '0 0 1080 340',
    nodes: [
      node('path', {d: 'M-20 30 Q540 250 1100 30', stroke: 'accent', strokeWidth: 3}),
      ...strands,
      ...Array.from({length: 23}, (_, i) => {
        const {x, y} = p(i / 22);
        return flower(x, y, 19);
      }),
    ],
  };
};

/** A scalloped Rajasthani palace arch framing the screen. */
const palaceArch = () => ({
  viewBox: '0 0 1080 1920',
  nodes: [
    node('path', {d: 'M90 1840 V700 Q90 470 300 420 Q330 300 430 270 Q470 170 540 120 Q610 170 650 270 Q750 300 780 420 Q990 470 990 700 V1840', stroke: 'accent', strokeWidth: 3}),
    node('path', {d: 'M126 1810 V712 Q126 506 324 458 Q352 344 450 314 Q486 224 540 180 Q594 224 630 314 Q728 344 756 458 Q954 506 954 712 V1810', stroke: 'accent', strokeWidth: 1.5, strokeOpacity: 0.55}),
    node('circle', {cx: 540, cy: 96, r: 12, fill: 'accent'}),
  ],
});

/** A pointed Mughal arch with a small star at its peak. */
const pointedArch = () => ({
  viewBox: '0 0 1080 1920',
  nodes: [
    node('path', {d: 'M100 1840 V780 Q100 520 540 230 Q980 520 980 780 V1840', stroke: 'accent', strokeWidth: 3}),
    node('path', {d: 'M134 1806 V792 Q134 552 540 278 Q946 552 946 792 V1806', stroke: 'accent', strokeWidth: 1.5, strokeOpacity: 0.55}),
    node('polygon', {points: '540,150 552,186 590,186 559,208 571,244 540,222 509,244 521,208 490,186 528,186', fill: 'accent'}),
  ],
});

/** A hanging lantern (viewBox 120×380). */
const lantern = () => ({
  viewBox: '0 0 120 380',
  nodes: [
    node('line', {x1: 60, y1: 0, x2: 60, y2: 150, stroke: 'accent', strokeWidth: 2}),
    node('circle', {cx: 60, cy: 262, r: 58, fill: 'highlight', fillOpacity: 0.18}),
    node('polygon', {points: '60,150 90,186 98,250 82,320 38,320 22,250 30,186', fill: 'highlight', fillOpacity: 0.35, stroke: 'accent', strokeWidth: 3}),
    node('path', {d: 'M60 150 V320 M30 186 H90 M22 250 H98', stroke: 'accent', strokeWidth: 1.5}),
    node('polygon', {points: '44,320 76,320 66,348 54,348', fill: 'accent'}),
    node('line', {x1: 60, y1: 348, x2: 60, y2: 376, stroke: 'accent', strokeWidth: 2}),
  ],
});

/** A crescent moon among small stars (viewBox 400×300). */
const crescentStars = () => ({
  viewBox: '0 0 400 300',
  nodes: [
    node('path', {d: 'M215 40 A112 112 0 1 0 215 260 A92 92 0 1 1 215 40 Z', fill: 'accent'}),
    ...[[300, 70, 12], [340, 150, 8], [280, 220, 10], [80, 60, 7], [60, 210, 9]].map(([x, y, s]) =>
      node('polygon', {points: `${x},${y - s} ${x + s * 0.3},${y - s * 0.3} ${x + s},${y} ${x + s * 0.3},${y + s * 0.3} ${x},${y + s} ${x - s * 0.3},${y + s * 0.3} ${x - s},${y} ${x - s * 0.3},${y - s * 0.3}`, fill: 'highlight'})),
  ],
});

/** A band of eight-point stars, as in Islamic geometric tiling (viewBox 1080×180). */
const starBand = () => ({
  viewBox: '0 0 1080 180',
  nodes: Array.from({length: 7}, (_, i) => {
    const x = 90 + i * 150;
    return g({}, [
      node('rect', {x: x - 42, y: 48, width: 84, height: 84, stroke: 'accent', strokeWidth: 2}),
      node('rect', {x: x - 42, y: 48, width: 84, height: 84, stroke: 'accent', strokeWidth: 2, transform: `rotate(45 ${x} 90)`}),
      node('circle', {cx: x, cy: 90, r: 14, fill: 'accent', fillOpacity: 0.5}),
    ]);
  }),
});

const diamond = (x: number, y: number, w: number, h: number, fill: string) =>
  node('polygon', {points: `${r1(x)},${r1(y - h)} ${r1(x + w)},${r1(y)} ${r1(x)},${r1(y + h)} ${r1(x - w)},${r1(y)}`, fill});

/** A phulkari embroidery band of nested diamonds (viewBox 1080×170). */
const phulkariBand = () => ({
  viewBox: '0 0 1080 170',
  nodes: Array.from({length: 12}, (_, i) => {
    const x = 45 + i * 90;
    return g({}, [diamond(x, 85, 44, 70, i % 2 ? 'highlight' : 'accent'), diamond(x, 85, 26, 42, 'surface'), diamond(x, 85, 12, 20, i % 2 ? 'accent' : 'highlight')]);
  }),
});

/** A phulkari medallion: a star of diamonds around a centre (viewBox centred). */
const phulkariMedallion = () => ({
  viewBox: '-220 -220 440 440',
  nodes: [
    ...Array.from({length: 8}, (_, i) => g({transform: `rotate(${i * 45})`}, [
      diamond(0, -130, 34, 70, i % 2 ? 'highlight' : 'accent'),
      diamond(0, -130, 16, 34, 'surface'),
    ])),
    diamond(0, 0, 50, 50, 'accent'),
    diamond(0, 0, 26, 26, 'highlight'),
    node('circle', {cx: 0, cy: 0, r: 210, stroke: 'accent', strokeWidth: 2, strokeDasharray: '4 12'}),
  ],
});

/** Strands of coral beads with gold spacers (viewBox 1080×380). */
const coralBeads = () => {
  const strand = (sag: number, y0: number) => {
    const p = (t: number) => ({x: (1 - t) ** 2 * -40 + 2 * (1 - t) * t * 540 + t ** 2 * 1120, y: (1 - t) ** 2 * y0 + 2 * (1 - t) * t * (y0 + sag) + t ** 2 * y0});
    return Array.from({length: 30}, (_, i) => {
      const {x, y} = p(i / 29);
      return node('circle', {cx: r1(x), cy: r1(y), r: i % 4 === 0 ? 9 : 15, fill: i % 4 === 0 ? 'accent' : 'highlight'});
    });
  };
  return {viewBox: '0 0 1080 380', nodes: [...strand(170, 20), ...strand(250, 40), ...strand(330, 60)]};
};

/** Uli-inspired line art: spirals, arcs and dots (viewBox 400×400). */
const uliSwirls = () => ({
  viewBox: '0 0 400 400',
  nodes: [
    node('path', {d: 'M200 200 m0 -10 a10 10 0 1 1 -10 10 a20 20 0 1 1 20 20 a30 30 0 1 1 -30 -30 a45 45 0 1 1 45 45 a62 62 0 1 1 -62 -62', stroke: 'accent', strokeWidth: 4, strokeLinecap: 'round'}),
    node('path', {d: 'M40 360 Q120 250 60 160 Q10 80 110 30', stroke: 'surface', strokeWidth: 3, strokeLinecap: 'round'}),
    node('path', {d: 'M360 40 Q280 150 340 240 Q390 320 290 370', stroke: 'surface', strokeWidth: 3, strokeLinecap: 'round'}),
    ...Array.from({length: 9}, (_, i) => node('circle', {cx: 70 + i * 32, cy: 380 - (i % 2) * 10, r: 4, fill: 'accent'})),
  ],
});

/** A pleated gele (head-wrap) fan (viewBox 400×260). */
const geleFan = () => ({
  viewBox: '0 0 400 260',
  nodes: [
    ...Array.from({length: 9}, (_, i) => {
      const a0 = Math.PI * (1 + i / 9);
      const a1 = Math.PI * (1 + (i + 1) / 9);
      return node('polygon', {points: `200,250 ${r1(200 + Math.cos(a0) * 190)},${r1(250 + Math.sin(a0) * 230)} ${r1(200 + Math.cos(a1) * 190)},${r1(250 + Math.sin(a1) * 230)}`,
        fill: i % 2 ? 'accent' : 'highlight', fillOpacity: i % 2 ? 0.9 : 0.8, stroke: 'surface', strokeWidth: 2});
    }),
    node('circle', {cx: 200, cy: 250, r: 22, fill: 'surface'}),
  ],
});

// ───────────────────────── samples ─────────────────────────

const T = (text: string, role: string, animation = 'rise', color?: string) => ({text, role, animation, ...(color ? {color} : {})});
const art = (ref: string, anchor: string, size: number, extra: Record<string, unknown> = {}) => ({art: ref, anchor, size, ...extra});

export type AiStorySample = {id: string; label: string; input: {facts: StoryFacts; script: unknown}};

export const AI_STORY_SAMPLES: AiStorySample[] = [
  {
    id: 'uk-winter-garden',
    label: 'UK Christian · winter garden · 2 events · couple, bride and groom photos',
    input: {
      facts: {
        bride: 'Chloe Sarah', groom: 'Arvin David',
        photos: {
          couple: {url: sample('couple-english-garden.webp'), focusX: 80, focusY: 30},
          bride: {url: sample('bride-garden.webp'), focusX: 50, focusY: 22, zoom: 1.25},
          groom: {url: sample('groom-suit.webp'), focusX: 50, focusY: 20, zoom: 1.25},
        },
        events: [
          {name: 'The Wedding Ceremony', date: 'Friday, 12 February 2027', time: '10:30 AM', venue: 'Marriott Hotel', city: 'London West', isMain: true},
          {name: 'Evening Dinner & Dancing', date: 'Friday, 12 February 2027', time: '7:30 PM', venue: 'Marriott Hotel', city: 'London West'},
        ],
        websiteUrl: 'dreamwedds.com/chloe-and-arvin',
      },
      script: {
        version: 1,
        concept: {title: 'Winter garden romance', mood: 'romantic, elegant, hushed winter morning', rationale: 'A London winter wedding two days before Valentine\'s Day: forest green, blush roses and soft falling snow.'},
        palette: {background: '#16302A', surface: '#FBF6EE', ink: '#F4EDE0', accent: '#C9A96E', highlight: '#E8B4B0', muted: '#8FAE9C'},
        fonts: {display: 'Cormorant Garamond', script: 'Pinyon Script', body: 'Montserrat'},
        art: {'rose-sprig': roseSprig(), 'garden-arch': gardenArch()},
        scenes: [
          {kind: 'opening', background: {type: 'radial', colors: ['#2C5141', 'background'], at: 'center'},
            texts: [T('You are invited', 'label', 'fade', 'accent'), T('{{couple}}', 'script', 'blur'), T('to a winter garden wedding', 'body', 'fade', 'muted')],
            art: [art('rose-sprig', 'top-left', 0.46, {motion: 'draw'}), art('rose-sprig', 'bottom-right', 0.46, {motion: 'draw', flipX: true, flipY: true})],
            particles: 'snow', transition: 'fade'},
          {kind: 'couple', background: {type: 'solid', color: 'surface'}, photo: {frame: 'arch', motion: 'slow-zoom', border: 'accent'},
            texts: [T('{{bride}}', 'display', 'blur', 'background'), T('&', 'script', 'pop', '#8E6B3A'), T('{{groom}}', 'display', 'blur', 'background')],
            art: [art('rose-sprig', 'top-left', 0.34, {motion: 'grow'}), art('rose-sprig', 'bottom-right', 0.34, {motion: 'grow', flipX: true, flipY: true})],
            particles: 'none', transition: 'slide-up'},
          {kind: 'bride', background: {type: 'radial', colors: ['#2C5141', 'background'], at: 'top'}, photo: {frame: 'oval', motion: 'pan-up', border: 'highlight'},
            texts: [T('The bride', 'label', 'fade', 'accent'), T('{{bride}}', 'script', 'blur', 'highlight')],
            art: [art('rose-sprig', 'bottom-right', 0.4, {motion: 'grow', flipX: true, flipY: true, front: true})], particles: 'snow', transition: 'wipe'},
          {kind: 'groom', background: {type: 'radial', colors: ['#2C5141', 'background'], at: 'top'}, photo: {frame: 'oval', motion: 'pan-up', border: 'accent'},
            texts: [T('The groom', 'label', 'fade', 'accent'), T('{{groom}}', 'script', 'blur')],
            art: [art('rose-sprig', 'bottom-left', 0.4, {motion: 'grow', flipY: true, front: true})], particles: 'snow', transition: 'wipe'},
          {kind: 'event', background: {type: 'linear', colors: ['background', '#0E211C'], angle: 170},
            texts: [T('{{event.name}}', 'label', 'fade', 'accent'), T('{{event.date}}', 'heading', 'rise'), T('{{event.time}}', 'heading', 'blur', 'highlight'), T('{{event.venue}}, {{event.city}}', 'body', 'fade', 'muted')],
            art: [art('garden-arch', 'full', 1, {motion: 'draw', opacity: 0.7})],
            particles: 'snow', transition: 'iris'},
          {kind: 'closing', background: {type: 'radial', colors: ['#2C5141', 'background'], at: 'center'},
            texts: [T('We can\'t wait to celebrate with you', 'heading', 'blur'), T('{{couple}}', 'script', 'fade', 'highlight'), T('{{website}}', 'body', 'fade', 'accent')],
            art: [art('rose-sprig', 'top-left', 0.4, {motion: 'sway'}), art('rose-sprig', 'bottom-right', 0.4, {motion: 'sway', flipX: true, flipY: true})],
            particles: 'sparkles', transition: 'zoom'},
        ],
        music: {mood: 'gentle string quartet waltz, romantic, slow'},
      },
    },
  },
  {
    id: 'hindu-udaipur',
    label: 'North Indian Hindu · palace · 5 events · no photos',
    input: {
      facts: {
        bride: 'Ananya Sharma', groom: 'Rohan Mehta',
        events: [
          {name: 'Haldi', date: 'Wednesday, 9 December 2026', time: '10:00 AM', venue: 'The Courtyard', city: 'Udaipur'},
          {name: 'Mehndi', date: 'Wednesday, 9 December 2026', time: '6:00 PM', venue: 'The Courtyard', city: 'Udaipur'},
          {name: 'Sangeet', date: 'Thursday, 10 December 2026', time: '7:30 PM', venue: 'Durbar Hall', city: 'Udaipur'},
          {name: 'Wedding', date: 'Friday, 11 December 2026', time: '7:00 PM', venue: 'Taj Lake Palace', city: 'Udaipur', isMain: true},
          {name: 'Reception', date: 'Saturday, 12 December 2026', time: '8:00 PM', venue: 'Taj Lake Palace', city: 'Udaipur'},
        ],
      },
      script: {
        version: 1,
        concept: {title: 'Garnet palace and marigolds', mood: 'regal, festive, warm candlelight', rationale: 'A five-day Udaipur celebration: palace arches, marigold garlands and garnet with gold.'},
        palette: {background: '#5B1023', surface: '#FFF3DC', ink: '#FFF3DC', accent: '#E9B54A', highlight: '#F08A24', muted: '#E8C9A0'},
        fonts: {display: 'Cinzel', script: 'Great Vibes', body: 'Josefin Sans'},
        art: {mandala: mandala(), garland: marigoldGarland(), 'palace-arch': palaceArch()},
        scenes: [
          {kind: 'opening', background: {type: 'radial', colors: ['#8A2238', 'background', '#2E0711'], at: 'center'},
            texts: [T('Together with their families', 'label', 'fade', 'accent'), T('{{couple}}', 'script', 'blur'), T('invite you to their wedding celebrations', 'body', 'fade', 'muted')],
            art: [art('mandala', 'center', 0.95, {motion: 'spin', opacity: 0.35}), art('garland', 'top', 1, {motion: 'grow', front: true})],
            particles: 'petals', transition: 'fade'},
          {kind: 'couple', background: {type: 'linear', colors: ['#7A1A30', 'background'], angle: 180}, photo: {frame: 'arch', motion: 'slow-zoom', border: 'accent'},
            texts: [T('{{bride}}', 'display', 'blur'), T('&', 'script', 'pop', 'accent'), T('{{groom}}', 'display', 'blur')],
            art: [art('palace-arch', 'full', 1, {motion: 'draw', opacity: 0.6})],
            particles: 'sparkles', transition: 'zoom'},
          {kind: 'bride', background: {type: 'radial', colors: ['#8A2238', 'background'], at: 'top'}, photo: {frame: 'oval', motion: 'pan-up', border: 'accent'},
            texts: [T('The bride', 'label', 'fade', 'accent'), T('{{bride}}', 'heading', 'letters')],
            art: [art('garland', 'top', 1, {motion: 'sway', front: true})], particles: 'petals', transition: 'wipe'},
          {kind: 'groom', background: {type: 'radial', colors: ['#8A2238', 'background'], at: 'top'}, photo: {frame: 'oval', motion: 'pan-up', border: 'accent'},
            texts: [T('The groom', 'label', 'fade', 'accent'), T('{{groom}}', 'heading', 'letters')],
            art: [art('garland', 'top', 1, {motion: 'sway', front: true})], particles: 'petals', transition: 'wipe'},
          {kind: 'schedule', background: {type: 'radial', colors: ['#7A1A30', 'background', '#2E0711'], at: 'center'},
            texts: [T('The celebrations', 'label', 'fade', 'accent')],
            art: [art('palace-arch', 'full', 1, {opacity: 0.5}), art('mandala', 'bottom', 0.7, {motion: 'spin', opacity: 0.18})],
            particles: 'sparkles', transition: 'slide-up'},
          {kind: 'closing', background: {type: 'radial', colors: ['#8A2238', 'background', '#2E0711'], at: 'center'},
            texts: [T('With the blessings of our families', 'body', 'fade', 'muted'), T('{{couple}}', 'script', 'blur'), T('{{city}}', 'label', 'fade', 'accent')],
            art: [art('mandala', 'center', 0.9, {motion: 'spin', opacity: 0.3}), art('garland', 'top', 1, {front: true})],
            particles: 'petals', transition: 'iris'},
        ],
        music: {mood: 'shehnai and sitar, festive, warm'},
      },
    },
  },
  {
    id: 'nikah-hyderabad',
    label: 'Muslim Nikah · emerald arches · 2 events · no photos',
    input: {
      facts: {
        bride: 'Aisha Rahman', groom: 'Yusuf Khan',
        events: [
          {name: 'Nikah', date: 'Friday, 5 March 2027', time: '4:00 PM', venue: 'Al Noor Hall', city: 'Hyderabad', isMain: true},
          {name: 'Walima', date: 'Sunday, 7 March 2027', time: '8:00 PM', venue: 'Taj Krishna', city: 'Hyderabad'},
        ],
      },
      script: {
        version: 1,
        concept: {title: 'Emerald arches by lantern light', mood: 'serene, graceful, evening', rationale: 'Pointed arches, hanging lanterns and a crescent moon in emerald and soft gold.'},
        palette: {background: '#0E3B33', surface: '#FFF6E3', ink: '#FFF6E3', accent: '#D9BA7A', highlight: '#F2D9A0', muted: '#A9C4B8'},
        fonts: {display: 'Marcellus', script: 'Parisienne', body: 'Raleway'},
        art: {arch: pointedArch(), lantern: lantern(), crescent: crescentStars(), stars: starBand()},
        scenes: [
          {kind: 'opening', background: {type: 'radial', colors: ['#1C5A4D', 'background', '#06201B'], at: 'top'},
            texts: [T('Together with their families', 'label', 'fade', 'accent'), T('{{couple}}', 'script', 'blur'), T('request the honour of your presence', 'body', 'fade', 'muted')],
            art: [art('crescent', 'top', 0.45, {motion: 'float', opacity: 0.9}), art('lantern', 'top-left', 0.14, {motion: 'sway', front: true}), art('lantern', 'top-right', 0.14, {motion: 'sway', front: true}), art('stars', 'bottom', 1, {motion: 'draw', opacity: 0.6})],
            particles: 'none', transition: 'fade'},
          {kind: 'couple', background: {type: 'radial', colors: ['#1C5A4D', 'background'], at: 'center'},
            texts: [T('{{bride}}', 'display', 'blur'), T('&', 'script', 'pop', 'accent'), T('{{groom}}', 'display', 'blur')],
            art: [art('arch', 'full', 1, {motion: 'draw'}), art('lantern', 'top-left', 0.12, {motion: 'sway', front: true}), art('lantern', 'top-right', 0.12, {motion: 'sway', front: true})],
            particles: 'lanterns', transition: 'iris'},
          {kind: 'event', background: {type: 'linear', colors: ['background', '#06201B'], angle: 180},
            texts: [T('{{event.name}}', 'script', 'blur', 'highlight'), T('{{event.date}}', 'heading', 'rise'), T('{{event.time}}', 'label', 'fade', 'accent'), T('{{event.venue}}', 'body', 'fade'), T('{{event.city}}', 'body', 'fade', 'muted')],
            art: [art('arch', 'full', 1, {opacity: 0.65}), art('stars', 'bottom', 1, {opacity: 0.4})],
            particles: 'lanterns', transition: 'slide-up'},
          {kind: 'closing', background: {type: 'radial', colors: ['#1C5A4D', 'background', '#06201B'], at: 'center'},
            texts: [T('Your presence will make our day complete', 'heading', 'blur'), T('{{couple}}', 'script', 'fade', 'highlight')],
            art: [art('crescent', 'top', 0.4, {motion: 'float'}), art('stars', 'bottom', 1, {opacity: 0.5})],
            particles: 'sparkles', transition: 'zoom'},
        ],
        music: {mood: 'oud and soft strings, serene, graceful'},
      },
    },
  },
  {
    id: 'sikh-southall',
    label: 'Sikh Anand Karaj · phulkari · 2 events · no photos',
    input: {
      facts: {
        bride: 'Simran Kaur', groom: 'Harjeet Singh',
        events: [
          {name: 'Anand Karaj', date: 'Saturday, 20 February 2027', time: '9:00 AM', venue: 'Gurdwara Sri Guru Singh Sabha', city: 'Southall', isMain: true},
          {name: 'Reception', date: 'Saturday, 20 February 2027', time: '7:00 PM', venue: 'The Grand Pavilion', city: 'Hayes'},
        ],
      },
      script: {
        version: 1,
        concept: {title: 'Phulkari in saffron and rose', mood: 'joyful, vibrant, warm morning', rationale: 'Phulkari embroidery patterns in saffron and rose pink on deep indigo for an Anand Karaj.'},
        palette: {background: '#241A52', surface: '#FFF4E0', ink: '#FFF4E0', accent: '#F2A900', highlight: '#E4407B', muted: '#CBBEF2'},
        fonts: {display: 'Yeseva One', script: 'Allura', body: 'Poppins'},
        art: {band: phulkariBand(), medallion: phulkariMedallion()},
        scenes: [
          {kind: 'opening', background: {type: 'radial', colors: ['#3B2C7A', 'background'], at: 'center'},
            texts: [T('With joy in our hearts', 'label', 'fade', 'accent'), T('{{couple}}', 'script', 'blur'), T('invite you to their Anand Karaj', 'body', 'fade', 'muted')],
            art: [art('band', 'top', 1, {motion: 'grow'}), art('band', 'bottom', 1, {motion: 'grow', flipY: true}), art('medallion', 'center', 0.9, {motion: 'spin', opacity: 0.22})],
            particles: 'sparkles', transition: 'fade'},
          {kind: 'couple', background: {type: 'linear', colors: ['#3B2C7A', 'background'], angle: 160},
            texts: [T('{{bride}}', 'display', 'pop'), T('&', 'script', 'pop', 'accent'), T('{{groom}}', 'display', 'pop')],
            art: [art('medallion', 'center', 1, {motion: 'spin', opacity: 0.3}), art('band', 'top', 1), art('band', 'bottom', 1, {flipY: true})],
            particles: 'confetti', transition: 'zoom'},
          {kind: 'event', background: {type: 'solid', color: 'surface'},
            texts: [T('{{event.name}}', 'script', 'blur', 'highlight'), T('{{event.date}}', 'heading', 'rise', 'background'), T('{{event.time}}', 'label', 'fade', '#8A5200'), T('{{event.venue}}', 'body', 'fade', 'background'), T('{{event.city}}', 'body', 'fade', '#5A4C8F')],
            art: [art('band', 'top', 1, {motion: 'grow'}), art('band', 'bottom', 1, {motion: 'grow', flipY: true})],
            particles: 'none', transition: 'wipe'},
          {kind: 'closing', background: {type: 'radial', colors: ['#3B2C7A', 'background'], at: 'center'},
            texts: [T('Come celebrate with us', 'heading', 'blur'), T('{{couple}}', 'script', 'fade', 'accent')],
            art: [art('medallion', 'center', 0.95, {motion: 'spin', opacity: 0.28}), art('band', 'top', 1), art('band', 'bottom', 1, {flipY: true})],
            particles: 'confetti', transition: 'iris'},
        ],
        music: {mood: 'joyful dhol and flute, bright'},
      },
    },
  },
  {
    id: 'nigerian-igbo',
    label: 'Nigerian Igbo · coral and gold · 3 events · no photos',
    input: {
      facts: {
        bride: 'Adaeze Okafor', groom: 'Chidi Nwosu',
        events: [
          {name: 'Traditional Wedding (Igba Nkwu)', date: 'Saturday, 10 April 2027', time: '12:00 PM', venue: 'Okafor Family Compound', city: 'Enugu'},
          {name: 'White Wedding', date: 'Saturday, 17 April 2027', time: '10:00 AM', venue: 'Holy Trinity Church', city: 'Lagos', isMain: true},
          {name: 'Reception', date: 'Saturday, 17 April 2027', time: '4:00 PM', venue: 'Eko Hotel', city: 'Lagos'},
        ],
      },
      script: {
        version: 1,
        concept: {title: 'Coral beads and gold', mood: 'celebratory, rich, high-energy', rationale: 'Coral beads, a gele fan and uli-inspired lines in green, coral and gold for an Igbo celebration.'},
        palette: {background: '#0B4D3A', surface: '#FFF8EC', ink: '#FFF8EC', accent: '#E0B04F', highlight: '#D9481C', muted: '#A7D8C4'},
        fonts: {display: 'Playfair Display', script: 'Great Vibes', body: 'Outfit'},
        art: {beads: coralBeads(), uli: uliSwirls(), gele: geleFan()},
        scenes: [
          {kind: 'opening', background: {type: 'radial', colors: ['#137258', 'background', '#052A20'], at: 'center'},
            texts: [T('You are invited', 'label', 'fade', 'accent'), T('{{couple}}', 'script', 'blur'), T('are getting married', 'body', 'fade', 'muted')],
            art: [art('beads', 'top', 1, {motion: 'grow', front: true}), art('uli', 'bottom-left', 0.5, {motion: 'draw', opacity: 0.6}), art('uli', 'bottom-right', 0.5, {motion: 'draw', opacity: 0.6, flipX: true})],
            particles: 'confetti', transition: 'fade'},
          {kind: 'couple', background: {type: 'linear', colors: ['#137258', 'background'], angle: 200},
            texts: [T('{{bride}}', 'display', 'pop'), T('&', 'script', 'pop', 'accent'), T('{{groom}}', 'display', 'pop')],
            art: [art('gele', 'top', 0.7, {motion: 'grow'}), art('beads', 'bottom', 1, {flipY: true, opacity: 0.9})],
            particles: 'sparkles', transition: 'slide-up'},
          {kind: 'event', background: {type: 'solid', color: 'surface'},
            texts: [T('{{event.name}}', 'label', 'fade', '#B23A14'), T('{{event.date}}', 'heading', 'rise', 'background'), T('{{event.time}}', 'heading', 'blur', '#B23A14'), T('{{event.venue}}, {{event.city}}', 'body', 'fade', 'background')],
            art: [art('beads', 'top', 1, {motion: 'grow'}), art('uli', 'bottom-right', 0.45, {motion: 'draw', opacity: 0.5, flipX: true})],
            particles: 'none', transition: 'zoom'},
          {kind: 'closing', background: {type: 'radial', colors: ['#137258', 'background', '#052A20'], at: 'center'},
            texts: [T('Come and dance with us', 'heading', 'blur'), T('{{couple}}', 'script', 'fade', 'accent')],
            art: [art('gele', 'top', 0.6, {motion: 'pulse'}), art('beads', 'bottom', 1, {flipY: true})],
            particles: 'confetti', transition: 'wipe'},
        ],
        music: {mood: 'highlife guitar, joyful, upbeat'},
      },
    },
  },
];
