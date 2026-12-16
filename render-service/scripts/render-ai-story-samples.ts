// Renders the AI Story samples for review: still frames for every scene and,
// with --video, the full MP4. Nothing is written into the repository unless
// --out points there.
//
//   npm run render:ai-samples -- --out /tmp/ai-story [--video] [--only uk-winter-garden]
import path from 'path';
import os from 'os';
import fs from 'fs';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {AI_STORY_SAMPLES} from '../src/templates/dreamwedds/ai/samples';
import {normalizeStory, OVERLAP_SECONDS} from '../src/templates/dreamwedds/ai/story';

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const out = path.resolve(arg('--out') ?? path.join(os.tmpdir(), 'ai-story-samples'));
const only = arg('--only');
const video = process.argv.includes('--video');
const browserExecutable = process.env.BROWSER_EXECUTABLE || null;

const main = async () => {
  fs.mkdirSync(out, {recursive: true});
  const serveUrl = await bundle({entryPoint: path.join(__dirname, '..', 'src', 'remotion', 'index.ts')});
  for (const sample of AI_STORY_SAMPLES.filter(s => !only || s.id === only)) {
    const inputProps = {closingBrand: 'dreamwedds', aiStory: sample.input};
    const composition = await selectComposition({serveUrl, id: 'DreamWeddsAiStory', inputProps, browserExecutable});
    const {story, issues} = normalizeStory(sample.input.script, sample.input.facts);
    console.log(`\n${sample.id}: ${composition.durationInFrames / composition.fps}s, ${story.scenes.length} scenes`);
    if (issues.length) console.log(`  repairs: ${issues.join('; ')}`);
    // One still per scene, once its entrance and text have settled.
    const frames = story.scenes.map(scene => Math.round((scene.start + Math.min(scene.seconds - 0.2, OVERLAP_SECONDS + 1.6)) * composition.fps));
    frames.unshift(0);
    for (const frame of frames) {
      const file = path.join(out, `${sample.id}-${String(frame).padStart(4, '0')}.png`);
      await renderStill({composition, serveUrl, frame, output: file, inputProps, browserExecutable});
    }
    console.log(`  stills: ${frames.length} → ${out}`);
    if (video) {
      const file = path.join(out, `${sample.id}.mp4`);
      await renderMedia({composition, serveUrl, codec: 'h264', outputLocation: file, inputProps, browserExecutable, x264Preset: 'veryfast'});
      console.log(`  video: ${file}`);
    }
  }
};

main().catch(err => {
  console.error(err);
  process.exit(1);
});
