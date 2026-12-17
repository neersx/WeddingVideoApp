import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {sanitizeArt} from './art';
import {AI_STORY_SAMPLES} from './samples';
import {BRAND_SECONDS, MAX_SECONDS, MIN_SECONDS, contrast, fillText, materializeScript, minContrast, normalizeStory, planStory, backgroundTone, type StoryFacts} from './story';

const event = (name: string, extra: Partial<StoryFacts['events'][number]> = {}) =>
  ({name, date: 'Friday, 12 February 2027', time: '10:30 AM', venue: 'Marriott Hotel', city: 'London', ...extra});
const facts = (events: number, photos: Partial<NonNullable<StoryFacts['photos']>> = {}): StoryFacts => ({
  bride: 'Chloe Sarah', groom: 'Arvin David', photos,
  events: Array.from({length: events}, (_, i) => event(`Event ${String.fromCharCode(65 + i)}`)),
});
const photo = {url: 'https://res.cloudinary.com/demo/a.jpg'};

// ───────────────────────── plan ─────────────────────────

test('length stays within 20–30 seconds for every event and photo count', () => {
  for (let events = 0; events <= 9; events++) {
    for (const photos of [{}, {couple: photo}, {couple: photo, bride: photo, groom: photo}]) {
      const plan = planStory(facts(events, photos));
      assert.ok(plan.totalSeconds >= MIN_SECONDS && plan.totalSeconds <= MAX_SECONDS, `${events} events: ${plan.totalSeconds}s`);
      const last = plan.scenes.at(-1)!;
      assert.ok(Math.abs(last.start + last.seconds + BRAND_SECONDS - plan.totalSeconds) < 0.02);
    }
  }
});

test('more events make a longer video, up to the cap', () => {
  const lengths = [1, 2, 3, 4].map(n => planStory(facts(n, {couple: photo, bride: photo, groom: photo})).totalSeconds);
  assert.deepEqual([...lengths].sort((a, b) => a - b), lengths);
  assert.equal(lengths[3], MAX_SECONDS);
  assert.equal(planStory(facts(1)).totalSeconds, MIN_SECONDS, 'one event, no portraits is padded to the minimum');
});

test('bride and groom scenes only with their photos; over four events share one schedule scene', () => {
  const kinds = (f: StoryFacts) => planStory(f).scenes.map(s => s.kind).join(',');
  assert.equal(kinds(facts(2)), 'opening,couple,event,event,closing');
  assert.equal(kinds(facts(1, {bride: photo, groom: photo})), 'opening,couple,bride,groom,event,closing');
  assert.equal(kinds(facts(5)), 'opening,couple,schedule,closing');
});

// ───────────────────────── placeholders ─────────────────────────

test('placeholders are filled from the facts', () => {
  const f = facts(1);
  assert.deepEqual(fillText('{{bride}} & {{groom}}', f), {ok: true, text: 'Chloe Sarah & Arvin David'});
  assert.deepEqual(fillText('{{couple}}', f), {ok: true, text: 'Chloe & Arvin'});
  assert.deepEqual(fillText('{{event.time}}', f, f.events[0]), {ok: true, text: '10:30 AM'});
  assert.deepEqual(fillText('Join us at {{venue}}', f), {ok: true, text: 'Join us at Marriott Hotel'});
});

test('{{venue}} and {{date}} come from the main event', () => {
  const f: StoryFacts = {...facts(0), events: [event('Haldi', {venue: 'Courtyard'}), event('Wedding', {venue: 'Lake Palace', isMain: true})]};
  assert.deepEqual(fillText('{{venue}}', f), {ok: true, text: 'Lake Palace'});
});

test('AI-written text may not carry facts of its own', () => {
  const f = facts(1);
  for (const bad of ['Saturday at 6pm', 'Join us on the 14th', 'See www.example.org', 'RSVP to a@b.co', '<b>hi</b>', '{{secret}}', 'x'.repeat(71)]) {
    assert.equal(fillText(bad, f).ok, false, bad);
  }
  assert.equal(fillText('{{event.name}}', f).ok, false, 'event placeholder outside an event scene');
  assert.equal(fillText('{{website}}', f).ok, false, 'missing fact');
});

// ───────────────────────── normalize ─────────────────────────

test('every sample normalizes cleanly', () => {
  for (const sample of AI_STORY_SAMPLES) {
    const {story, issues} = normalizeStory(sample.input.script, sample.input.facts);
    assert.deepEqual(issues, [], `${sample.id}: ${issues.join('; ')}`);
    assert.equal(story.scenes.length, planStory(sample.input.facts).scenes.length);
  }
});

test('garbage input still produces a renderable story', () => {
  for (const raw of [null, 42, 'nope', [], {scenes: 'x', palette: {ink: 'red'}, fonts: {display: 'Comic Sans'}}]) {
    const {story, issues} = normalizeStory(raw, facts(2, {couple: photo}));
    assert.equal(story.scenes.length, 5);
    assert.ok(issues.length > 0);
    for (const scene of story.scenes) assert.ok(scene.texts.length > 0, `${scene.kind} has text`);
    assert.equal(story.fonts.display, 'Cormorant Garamond');
  }
});

test('facts the script leaves out are added, and invented text is dropped', () => {
  const script = {scenes: [
    {kind: 'couple', texts: [{text: '{{bride}}', role: 'display'}]},
    {kind: 'event', texts: [{text: 'Saturday 14 June, 6pm', role: 'heading'}, {text: '{{event.name}}', role: 'label'}]},
  ]};
  const {story, issues} = normalizeStory(script, facts(1));
  const couple = story.scenes.find(s => s.kind === 'couple')!;
  assert.ok(couple.texts.some(t => t.text === 'Arvin David'));
  const ev = story.scenes.find(s => s.kind === 'event')!;
  const texts = ev.texts.map(t => t.text);
  assert.ok(!texts.some(t => t.includes('14 June')));
  for (const fact of ['Event A', 'Friday, 12 February 2027', '10:30 AM', 'Marriott Hotel']) assert.ok(texts.includes(fact), fact);
  assert.ok(issues.some(i => i.includes('digits')));
});

test('dates, times and venues never stay in the script font; names may', () => {
  const script = {scenes: [
    {kind: 'opening', texts: [{text: '{{couple}}', role: 'script'}]},
    {kind: 'event', texts: [{text: '{{event.name}}', role: 'script'}, {text: '{{event.date}}', role: 'heading'},
      {text: '{{event.time}}', role: 'script'}, {text: '{{event.venue}}, {{event.city}}', role: 'script'}]},
  ]};
  const {story, issues} = normalizeStory(script, facts(1));
  assert.equal(story.scenes[0].texts[0].role, 'script');
  const roles = Object.fromEntries(story.scenes.find(s => s.kind === 'event')!.texts.map(t => [t.text, t.role]));
  assert.equal(roles['Event A'], 'script');
  assert.equal(roles['10:30 AM'], 'heading');
  assert.equal(roles['Marriott Hotel, London'], 'heading');
  assert.equal(issues.filter(i => i.includes('script font')).length, 2);
});

test('unreadable text colours are replaced', () => {
  const script = {
    palette: {background: '#FFFFFF', surface: '#FFFFFF', ink: '#F5F5F5', accent: '#EEEEEE', highlight: '#DDDDDD', muted: '#CCCCCC'},
    scenes: [{kind: 'opening', background: {type: 'solid', color: 'background'}, texts: [{text: '{{couple}}', role: 'script', color: 'ink'}, {text: 'You are invited', role: 'label'}]}],
  };
  const {story} = normalizeStory(script, facts(1));
  const opening = story.scenes[0];
  const tone = backgroundTone(opening.background, story.palette);
  for (const text of opening.texts) assert.ok(contrast(text.color, tone) >= minContrast(text.role), `${text.text} ${text.color}`);
});

test('background images must be ones the server prepared', () => {
  const script = {scenes: [{kind: 'opening', background: {type: 'image', image: 'https://evil.example/x.jpg'}}]};
  const {story, issues} = normalizeStory(script, facts(1));
  assert.notEqual(story.scenes[0].background.type, 'image');
  assert.ok(issues.some(i => i.includes('not one the server prepared')));
  const ok = normalizeStory({scenes: [{kind: 'opening', background: {type: 'image', image: 'bg1', tint: 'ink', tintOpacity: 0.5}}]},
    {...facts(1), backgrounds: {bg1: 'https://cdn.example/bg1.jpg'}});
  assert.equal(ok.story.scenes[0].backgroundUrl, 'https://cdn.example/bg1.jpg');
});

// ───────────────────────── art ─────────────────────────

test('art keeps only allow-listed shapes, attributes and values', () => {
  const {art, issues} = sanitizeArt({
    viewBox: '0 0 100 100',
    nodes: [
      {tag: 'path', attrs: {d: 'M0 0 L10 10 Z', stroke: 'accent', 'stroke-width': 2, onclick: 'alert(1)'}},
      {tag: 'script', attrs: {}},
      {tag: 'image', attrs: {href: 'https://evil.example/x.png'}},
      {tag: 'circle', attrs: {cx: 5, cy: 5, r: 3, fill: 'url(#x)'}},
      {tag: 'path', attrs: {d: 'M0 0 javascript:alert(1)'}},
      {tag: 'g', attrs: {transform: 'rotate(45 50 50)'}, children: [{tag: 'rect', attrs: {x: 1, y: 1, width: 5, height: 5, fill: '#abc', transform: 'url(x)'}}]},
    ],
  });
  assert.ok(art);
  assert.deepEqual(art.nodes[0], {tag: 'path', attrs: {d: 'M0 0 L10 10 Z', stroke: 'accent', strokeWidth: 2}});
  assert.deepEqual(art.nodes[1], {tag: 'circle', attrs: {cx: 5, cy: 5, r: 3}});
  assert.deepEqual(art.nodes[2], {tag: 'path', attrs: {}});
  assert.deepEqual(art.nodes[3], {tag: 'g', attrs: {transform: 'rotate(45 50 50)'}, children: [{tag: 'rect', attrs: {x: 1, y: 1, width: 5, height: 5, fill: '#abc'}}]});
  assert.equal(JSON.stringify(art).includes('evil'), false);
  assert.ok(issues[0].includes('script') && issues[0].includes('onclick'));
});

test('art without a valid viewBox, or too large, is refused or truncated', () => {
  assert.equal(sanitizeArt({viewBox: '0 0 0 10', nodes: [{tag: 'circle', attrs: {r: 1}}]}).art, null);
  assert.equal(sanitizeArt({viewBox: '0 0 10 10', nodes: []}).art, null);
  const big = sanitizeArt({viewBox: '0 0 10 10', nodes: Array.from({length: 1000}, () => ({tag: 'circle', attrs: {r: 1}}))});
  assert.equal(big.art?.nodes.length, 400);
  assert.ok(big.issues.some(i => i.includes('truncated')));
});

// ───────────────────────── materialize (edit before render) ─────────────────────────

const T = (text: string, role: string) => ({text, role, animation: 'rise'});
const strip = (story: ReturnType<typeof normalizeStory>['story']) => JSON.parse(JSON.stringify(story));

test('a materialized script renders the same video as the original', () => {
  const cases = [
    ...AI_STORY_SAMPLES.map(sample => ({id: sample.id, facts: sample.input.facts, script: sample.input.script})),
    {id: 'garbage', facts: facts(3, {couple: photo}), script: {scenes: 'x'}},
  ];
  for (const {id, facts: f, script} of cases) {
    const before = normalizeStory(script, f).story;
    const {script: materialized} = materializeScript(script, f);
    const after = normalizeStory(materialized, f);
    assert.deepEqual(strip(after.story), strip(before), id);
    if (id !== 'garbage') assert.deepEqual(after.issues, [], `${id}: ${after.issues.join('; ')}`);
  }
});

test('a materialized script has one scene per slot and one text per line on screen', () => {
  const f = facts(3, {couple: photo, bride: photo, groom: photo});
  // One event scene for every event, and a couple scene that leaves the groom out.
  const script = {
    scenes: [
      {kind: 'couple', texts: [T('{{bride}}', 'display'), T('Forever starts here', 'body')]},
      {kind: 'event', texts: [T('Join us', 'label'), T('{{event.name}}', 'heading')]},
    ],
  };
  const {script: materialized} = materializeScript(script, f);
  const story = normalizeStory(script, f).story;
  assert.equal(materialized.scenes.length, story.scenes.length);
  materialized.scenes.forEach((scene, i) => {
    assert.equal(scene.kind, story.scenes[i].kind);
    assert.equal(scene.eventIndex, story.scenes[i].eventIndex);
    assert.equal(scene.texts.length, story.scenes[i].texts.length, `scene ${i}`);
  });
  const events = materialized.scenes.filter(s => s.kind === 'event');
  assert.deepEqual(events.map(s => s.eventIndex), [0, 1, 2]);
  assert.ok(events.every(s => s.texts.some(t => t.text === '{{event.venue}}')), 'missing facts are added');
  const couple = materialized.scenes.find(s => s.kind === 'couple')!;
  assert.ok(couple.texts.some(t => t.text === '{{groom}}'));
  // Editing one event's own words leaves the others alone.
  events[1].texts[0].text = 'Dance with us';
  const edited = normalizeStory(materialized, f).story.scenes.filter(s => s.kind === 'event');
  assert.deepEqual(edited.map(s => s.texts[0].text), ['Join us', 'Dance with us', 'Join us']);
});
