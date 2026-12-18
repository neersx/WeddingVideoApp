// Shared helpers for invitation templates: reading the customer's date and event
// times, measuring photos, and laying out scenes when some have nothing to show.
import {useEffect, useState} from 'react';
import {continueRender, delayRender, useVideoConfig} from 'remotion';
import type {Beat, Scene} from './motion/rhythm';
import type {WeddingProps} from './types';

// "Saturday, June 12, 2027" or "June 12, 2027" -> weekday, date lines and year.
export const readDate = (eventDate: string) => {
  let rest = (eventDate ?? '').trim();
  let weekday = '';
  const named = rest.match(/^((?:mon|tues|wednes|thurs|fri|satur|sun)day),?\s+(.+)$/i);
  if (named) [, weekday, rest] = named;
  const dated = rest.match(/^(.*?),?\s+(\d{4})$/);
  const main = dated ? dated[1] : rest;
  const year = dated ? dated[2] : '';
  if (!weekday && year) {
    const parsed = new Date(`${main} ${year} 12:00`);
    if (!Number.isNaN(parsed.getTime())) weekday = parsed.toLocaleDateString('en-US', {weekday: 'long'});
  }
  const words = main.split(/\s+/).filter(Boolean);
  return {weekday, main, year, lines: words.length === 2 ? words : main ? [main] : []};
};

// "Sat, Jun 12 · 4:30 PM" -> clock "4:30", half "PM", day "Sat, Jun 12".
export const readTime = (time: string) => {
  const text = (time ?? '').trim();
  const match = text.match(/(\d{1,2}(?:[:.]\d{2})?)\s*([ap])\.?m\.?/i) ?? text.match(/(\d{1,2}:\d{2})()/);
  if (!match) return {clock: '', half: '', day: text};
  const day = text.replace(match[0], '').replace(/^[\s·,–-]+|[\s·,–-]+$/g, '');
  return {clock: match[1], half: match[2] ? `${match[2].toUpperCase()}M` : '', day};
};

// Width / height of a photo; the frame waits until it is known.
export const useAspect = (src: string) => {
  const [aspect, setAspect] = useState<number | null>(null);
  const [handle] = useState(() => delayRender(`Measuring ${src.slice(0, 80)}`));
  useEffect(() => {
    const image = new Image();
    const done = (value: number) => {
      setAspect(value);
      continueRender(handle);
    };
    image.onload = () => done(image.naturalWidth / Math.max(1, image.naturalHeight));
    image.onerror = () => done(0.66);
    image.src = src;
  }, [src, handle]);
  return aspect;
};

/**
 * Scenes for the given relative weights; a weight of 0 means the scene is skipped
 * (null). DreamWedds videos end on a closing card drawn over the template
 * (Watermark.tsx), so the last scene finishes before it.
 */
export const useScenes = (beat: Beat, props: WeddingProps, weights: number[]): (Scene | null)[] => {
  const {fps, durationInFrames} = useVideoConfig();
  const outro = props.closingBrand === 'dreamwedds' ? Math.min(fps * 2.5, durationInFrames * 0.12) : 0;
  const used = weights.filter(Boolean);
  const total = used.reduce((a, b) => a + b, 0);
  const laidOut = beat.scenes(outro ? [...used, (total * outro) / (durationInFrames - outro)] : used);
  let next = 0;
  return weights.map((weight) => (weight ? laidOut[next++] : null));
};
