# DreamWedds video templates

DreamWedds templates are isolated from InvitaVideos' general-purpose catalogue:

```text
render-service/src/templates/dreamwedds/
├── catalog.ts
├── types.ts
├── indian/
│   └── RoyalBlushWedding.tsx
├── christian/
├── buddhist/
└── muslim/
    └── EmeraldNikah.tsx
```

Only implemented culture/template pairs are exposed. The backend allow-list is
in `backend/dreamwedds.py`; the matching Remotion composition is registered in
`render-service/src/remotion/Root.tsx`.

## Create a DreamWedds render

Use a partner key issued by the InvitaVideos admin API. Send either the complete
raw DreamWedds wedding-details response:

```bash
curl -X POST https://invitavideos.com/api/integrations/dreamwedds/renders \
  -H "Authorization: Bearer sk_live_REPLACE_ME" \
  -H "Content-Type: application/json" \
  --data @wedding.json
```

or wrap it to choose the design and culture explicitly:

```json
{
  "weddingCulture": "Indian",
  "template": "royal-blush",
  "wedding": {},
  "images": [
    "https://res.cloudinary.com/example/banner.webp"
  ]
}
```

The response uses the existing asynchronous contract:

```json
{
  "jobId": "...",
  "status": "queued",
  "poll_url": "/api/renders/...",
  "video_url": "/api/renders/.../video.mp4",
  "creditCost": 0
}
```

List the available pairs with
`GET /api/integrations/dreamwedds/templates` using the same partner key.

## Current image mapping

Royal Blush automatically uses, in order:

1. the first banner for the opening invitation folio;
2. up to three banners (or the uploaded photo order) for the floating gallery;
3. the primary bride and groom portraits for their individual screens;
4. the primary event image for the dimensional event card.

The closing screen uses the bundled DreamWedds logo.

Supplying `images` in the wrapper overrides the automatic photo ordering while
the couple, event, date, venue and culture still come from the wedding payload.

Emerald Nikah uses the same normalized wedding data and photo ordering as Royal
Blush. Select it with `weddingCulture: "Muslim"` and
`template: "emerald-nikah"`. The original `Emrald Nikash` spelling is accepted
as a compatibility alias. Its core cut is 30 seconds for one image; each
additional uploaded image receives a dedicated four-second portrait screen, up
to 58 seconds for eight images.

## Royal Blush 3D invitation

`dreamwedds-royal-blush` / `DreamWeddsRoyalBlush` now uses the motion design from
DreamWeddsManager's `output/video/charlotte-liam-3d-30s` sample: opening invitation doors, floating photo frames, rotating arched
portraits, a dimensional event card and the DreamWedds closing. It uses CSS 3D
planes and perspective, as in the sample.

The 30-second sequence is: folio (0–5s), photo gallery (5–10s), bride (10–14s),
groom (14–18s), event (18–24s), invitation (24–28s), branding (28–30s). Motion
is time-based at either 24 or 30 fps. The template ID and render API are unchanged.
Existing completed MP4s are unchanged; create or recreate a video to use this design.

Names, portraits, photos, date, event title, venue and music come from the existing
flat or normalized DreamWedds payload. Optional string fields `socialImageUrl`,
`eventTime` and `websiteUrl` add the invitation-card image, explicit event time and
wedding website address. If omitted, the folio uses the banner and the optional
text is hidden. DreamWedds' current flat request does not send these optional fields.
The sample couple's photos, names, time and URL are not bundled into the template.
The serif font and DreamWedds logo are bundled under `public/dreamwedds/` so this
composition does not need to download its font at render time.

## Culture and tradition style presets

Royal Blush shares one 3D composition with reusable presets defined in
`render-service/src/templates/dreamwedds/styles.ts`. `StyleOrnaments.tsx` draws
animated vector scenery without external image downloads. Presets control the
palette, scenery, decorative motifs, portrait shape, typography and invitation copy.

| Metadata | Preset | Appearance |
| --- | --- | --- |
| Indian / Hindu | `indian-royal` | Garnet, gold, palace arches and marigold garlands |
| English / Christian | `english-garden` | Ivory, sage, garden vines and soft flowers |
| Muslim / Islamic | `emerald-arches` | Emerald, gold, pointed arches and lanterns |
| Buddhist | `lotus-serenity` | Plum, warm ivory and lotus ornaments |
| Unknown, missing, civil or interfaith | `neutral-romance` | Blush, ivory and floral ornaments |
| Explicit override | `forest-gold` | Original sample's forest green and gold |

Selection priority: valid `videoStyle` override → recognized tradition → culture
→ neutral fallback. An Indian Christian wedding therefore gets English Garden;
an Indian Muslim wedding gets Emerald Arches. Matching ignores case and outer
whitespace and supports aliases such as British, Catholic, Islamic and Tamil Hindu.
Invalid overrides fall back to metadata. No scripture or religious vows are inserted.

For `POST /api/renders`, send the metadata in the existing fields bag:

```json
{
  "template": "dreamwedds-royal-blush",
  "category": "DreamWedds",
  "fields": {
    "partnerOne": "Charlotte",
    "partnerTwo": "Liam",
    "weddingCulture": "English",
    "weddingTradition": "Christian"
  }
}
```

Include photos/date/venue as usual. An optional `fields.videoStyle` explicitly
selects a preset, for example `forest-gold` to keep the original sample look.
The normalized integration endpoint also preserves culture, tradition (falling
back to the wedding's `weddingStyle`) and an optional wrapper `videoStyle`.
Royal Blush is available for all cultures. The separate Emerald Nikah composition
retains its existing Muslim default routing; explicitly choose `royal-blush` to
use these shared presets through the normalized endpoint.

DreamWedds already sends culture and tradition. Its complimentary-video culture
restriction has been removed, and missing culture is now forwarded as empty so
the renderer can choose the neutral fallback. Deploy both the DreamWedds backend
and WeddingVideoApp backend/render service for the complete flow.

Run preset selection tests with `npm run test:styles` in `render-service`, and
normalization tests with `python -m unittest discover -s tests -p test_dreamwedds.py`
in `backend`.

## AI Story (AI-designed videos)

`dreamwedds-ai-story` / `DreamWeddsAiStory` plays a scene script designed by the
AI. Code is in `render-service/src/templates/dreamwedds/ai/`; the plan is
DreamWeddsManager's `docs/ai-invitation-video-plan.md`. Phase 1 (the renderer),
Phase 2 (the Claude designer), Phase 3 (visual review and one fix round) and
Phase 4 (the 20-wedding test set and the admin gallery) are built.

Send it as a top-level `aiStory` object with two parts:

- `facts`: names, display-ready dates and times, venues, photo links (with an
  optional `focusX`, `focusY` and `zoom` crop), the main event (`isMain`), and
  any backgrounds the server prepared, by id.
- `script`: palette (six colours), fonts (from the allow-list in `story.ts`), art
  (shape trees, never SVG markup), scenes and copy.

Rules the renderer enforces (`normalizeStory`, never throws):

- **Length comes from the facts**, not `durationInSeconds`: opening, couple,
  bride and groom (only with their photo), one scene per event up to four (more
  share one schedule scene), closing and the DreamWedds card, fitted to 20–30 s.
- **Facts only through placeholders** such as `{{bride}}`, `{{couple}}`,
  `{{venue}}`, `{{event.time}}`. Text the AI writes itself may not contain
  digits, links or markup, so it cannot invent a date or an address. Facts an
  event or couple scene leaves out are added back.
- **Readable text**: colours below 3:1 (large) or 4.5:1 (small) are swapped.
  Dates, times, venues, cities and the website are never left in the script
  (calligraphy) role; they move to heading. Names may stay in script.
- **Art** keeps only allow-listed shapes, attributes and values (`art.ts`).
- Background images can only be ids of images the server prepared.
- Anything missing or invalid falls back to a default; every repair is listed.

Five sample scripts (`samples.ts`: UK Christian, North Indian Hindu, Nikah, Sikh,
Nigerian) are the Studio previews and the AI's worked examples. Sample photos are
AI-generated UK/US couples in `public/ai-story-samples/`.

```bash
cd render-service
npm run test:ai-story
npm run render:ai-samples -- --out /tmp/ai-story [--video] [--only uk-winter-garden]
```

### Requesting one (DreamWedds partner API)

`POST /api/integrations/dreamwedds/ai-renders` with `"mode": "story"` and the
usual DreamWedds wedding payload. Optional extras: `country`, `weddingTradition`,
`websiteUrl`, `styleWish` (a preference, never instructions) and
`storyPhotos: {couple, bride, groom}` (https links or `{url, focusX, focusY, zoom}`;
otherwise the wedding's banner and bride/groom portraits are used). Free for the
partner; the AI cost is logged in Admin → AI videos (mode "AI Story").

How it works (`backend/ai/story_director.py`):

1. `dreamwedds_story_facts` (`backend/dreamwedds.py`) builds the facts: names,
   events in order with display dates ("Friday, 12 February 2027", US style for
   the United States) and times from `startTime`, venues, photos, website.
2. The render service gives the vocabulary, worked examples and scene plan
   (`GET /ai-story/spec`, `POST /ai-story/plan`), so Claude is asked for exactly
   what renders.
3. Claude (Admin → AI videos → AI Story model, default Sonnet 5.5, effort medium)
   writes the script as schema-constrained JSON, with the two closest samples as
   examples. The wire format has flat art (no groups) and name/value attributes:
   nested groups made the structured-output grammar too large to compile.
4. `POST /ai-story/check` runs `normalizeStory`; the repairs are logged.
5. Review (Admin → AI videos → "AI Story review", on by default):
   `POST /ai-story/stills` renders one small JPEG per scene from the real render
   props, with each scene's text and role; a fresh Claude call checks them
   against the facts (unreadable or clipped text, art over faces, bad crops,
   cultural fit, wrong or missing details). It is told each line's font type
   (from the role), because from pixels alone it took elegant serifs for
   calligraphy and asked for needless fixes. If any problem is high severity, the design
   conversation continues once with the stills, the problems and the renderer's
   repairs, and the corrected script replaces the design. A failed review or fix
   keeps the design as it was; nothing here blocks the video.
6. The `dreamwedds-ai-story` template renders it (inactive template, category
   "DreamWedds AI", so it is never listed or picked by the template planner).

If Claude is not configured, over budget or fails, the closest hand-written
sample design is used, so a video is never blocked. Guidance is versioned
separately from the template planner's (Admin → AI videos → Prompt guidance →
AI Story designer); the fixed rules in `story_director.py` always apply.

Measured on Sonnet 5.5 (December 2026): a London wedding with 2 events took 27 s
and 4.7k output tokens; a Jaipur wedding with 5 events took 38 s, 28k input and
7.6k output tokens. Without a cache write that is about $0.07 to $0.13 per video
(the Hindu example is the largest input). Both designs needed no repairs.
The review adds about $0.013 and 5 s, plus about 7 s of stills; a fix round
costs about the design again (about $0.10, 22–30 s). In testing the reviewer
found real problems in both London runs (a date line crossing the arch; a
deliberately misplaced ornament over the couple photo) and the fixes cleared
them. Expect $0.09 approved, $0.19 fixed, and 40–75 s before the render starts.
Review results, problems and the fix are logged per video (Admin → AI videos,
log row → Review).

### Test set and gallery (quality gate)

`backend/ai/story_test_set.py` holds 20 sample weddings (UK, Scotland, Ireland,
US Jewish/ranch/beach/black-tie, Hindu, Tamil, Gujarati, Bengali, Sikh, Nikah in
Lahore and London, Yoruba, Igbo, Chinese Singapore, Greek Orthodox, Tuscany),
with 1 to 6 events and all, couple-only or no photos. They are DreamWedds-shaped
payloads, so they go through the same facts builder and pipeline as a customer.

Admin → AI videos → **AI Story test set** (`/admin/ai/story-tests`) runs all or
chosen cases (two at a time, one run at a time; the cost is confirmed first),
then shows every video with its concept, repairs, review, cost and time. Rate
each one Good or Needs work, with a note. Runs and results are stored in
`ai_story_test_runs` and `ai_story_test_results`; a run left unfinished by a
restart shows as "interrupted". Test videos use no credits.

API: `GET /api/admin/ai/story-tests`, `POST /api/admin/ai/story-tests/runs`
`{caseIds}` (409 while one runs), `GET /api/admin/ai/story-tests/runs/{id}`,
`PUT /api/admin/ai/story-tests/results/{id}/rating` `{rating, note}`.

Smoke run (December 2026): Malibu (1 event, no photos) and Lagos (Yoruba, 3
events, all photos) both rendered. Before the font-type fix the reviewer
flagged serif names as calligraphy in both and they paid for a fix round
($0.13 and $0.23); after it, Malibu was approved first time at $0.07 and 32 s
before the render. A full 20-case run should cost about $2–3.

### Edit before render (DreamWedds review step)

Send `"render": false` with a story-mode `ai-renders` payload and the video is
designed and reviewed but not rendered. The response has `designId` and
`design`: `{id, version, totalSeconds, scenes: [{index, kind, eventIndex,
image, lines: [{text, role, editable}]}], photos: {role: url}}`.

- The script is first *materialized* by the render service
  (`POST /ai-story/materialize`, `materializeScript` in `story.ts`): one scene
  for every slot of the video, an event scene meant for every event split per
  event, missing facts added, placeholders kept. It renders the same video, and
  each still matches one scene and each line on it one text.
- Lines the AI wrote can be rewritten (up to 70 characters; no braces, angle
  brackets or links; empty removes the line if the scene keeps one). Lines with
  a placeholder are read-only: names, dates, times, venues and the website come
  from the wedding. Photos the design uses can be swapped or removed, never
  added. Rules: `backend/ai/story_edits.py`.
- `POST /api/integrations/dreamwedds/ai-designs/{id}/preview`
  `{version, edits: [{scene, line, text}], photos: {role: url|null}}` saves the
  changes and returns fresh stills (render service only, no AI; about 8 s).
  `.../render` with the same body queues the render; asked twice it returns the
  same job. 400 = a change that can't be made (`detail` is written for the
  couple), 409 = stale version or already rendered.
- Stills are saved under `renders/designs/{id}/` and served at
  `GET /api/ai-designs/{id}/stills/v{version}-{index}.jpg` (unguessable id,
  like the videos). Old versions are deleted when a new one is saved; nothing
  cleans up abandoned designs yet.
- The design waits in `ai_logs` with status `designed` (then `rendering`,
  `queued`), `designVersion` and a `designEdits` history.

## Add another culture or design

1. Add the composition under `templates/dreamwedds/<culture>/`.
2. Add its external template ID and composition ID to `catalog.ts`.
3. Register the composition in `Root.tsx`.
4. Add the culture/template pair to `_TEMPLATE_REGISTRY` in
   `backend/dreamwedds.py`.
5. Add a seeded backend template document and normalization tests.

Do not add placeholder registry entries. A pair becomes discoverable only when
its composition is renderable.

## Render diagnostics

Backend and render-service logs are written to stdout/stderr and collected by
whichever process manager runs them (terminal, Docker logs, or systemd journal).
Restart both services after updating the code.

The backend logs `render.dispatch` with the exact outgoing JSON payload and sends
its render ID in `X-Render-Id`. The worker logs `render.received` with the received
payload and `render.input` with the resolved composition and input props. Search
for the same `renderId` across both services; `jobId` identifies the worker job.
Worker events are one JSON object per line with a UTC timestamp.

Failures include worker stage (`bundle`, `input_props`, `select_composition`, or
`render_media`), progress, error message and stack. Backend logs cover rejected
requests, polling connection/HTTP errors, timeouts, downloads, saving the video,
and credit settlement. Existing backend error records and failed-job status
remain available. `render.completed` marks successful completion in each service.

Payload logs include wedding details and media URLs; authorization headers are
not included. These logs do not create a separate log file or retention policy.

Render failures are also saved through the backend's existing `error_logs`
collection and shown under **Admin Portal → Error Logs → Rendering**. Open a row
to inspect render/worker IDs, template, stage, progress and the worker stack trace.
Polling outages create one warning per consecutive outage, followed by a separate
error if the render ultimately fails or times out. These records use the existing
error-log retention and resolve controls. MongoDB persistence requires
`STORAGE_BACKEND=mongodb`; development memory storage is cleared on restart.
Worker diagnostics arrive through the backend's job polling; direct worker calls
outside the backend flow only produce worker logs.
