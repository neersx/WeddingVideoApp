#!/usr/bin/env python3
"""Render a short preview clip and thumbnail for every template in the create flow.

Each template is rendered through the real backend + render service with
sample details, then compressed to a small looping 360x640 WebM (with quiet
music) and a WebP thumbnail. Output:

    frontend/public/previews/<template>.<hash>.webm / .webp
    frontend/src/templatePreviews.json   (template id -> file URLs; bundled)

The static pages (frontend/public/index.html, frontend/landing-pages/*.html)
link to these files by name, so their links are updated too.

File names carry a content hash because nginx caches media for a year.

Run against a local backend with auth disabled (nothing touches your data):

    cd render-service && PORT=4011 npx tsx src/index.ts
    cd backend && STORAGE_BACKEND=memory DISABLE_GOOGLE_AUTH=true CREDITS_PER_SECOND=0 \\
        RENDER_SERVICE_URL=http://localhost:4011 INTERNAL_BASE_URL=http://localhost:8011 \\
        .venv/bin/python -m uvicorn server:app --port 8011
    python3 scripts/generate_template_previews.py            # all templates
    python3 scripts/generate_template_previews.py royal-palace boarding-pass

Demos use US/UK people, venues and wording. Templates tagged for Indian or
Muslim audiences (facets.cultures) use Indian or Muslim names and ceremonies,
never English names. Sample photos come from
render-service/preview-assets/photos-us-uk: couple-*.jpg for weddings and
engagements, person-*.jpg for birthdays, and bride.jpg + groom.jpg for Poster's
starring cards Paper Suite's captioned prints and
Showcase's portraits. Without them, templates that look
complete with no photo are rendered without one, and the rest are skipped.
Requires ffmpeg and cwebp.
"""
import hashlib
import json
import mimetypes
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = os.environ.get("PREVIEW_BACKEND", "http://localhost:8011")
PHOTOS_DIR = ROOT / "render-service" / "preview-assets" / "photos-us-uk"
# Looks that render mostly empty without photos (see NEEDS_PHOTO in CreateFlow.jsx).
NEEDS_PHOTO = {"poster", "story", "birthday-era-v1", "golden-hour", "dreamwedds-royal-blush", "dreamwedds-emerald-nikah"}
OUT_DIR = ROOT / "frontend" / "public" / "previews"
MANIFEST = ROOT / "frontend" / "src" / "templatePreviews.json"
STATIC_PAGES = [ROOT / "frontend" / "public" / "index.html", *sorted((ROOT / "frontend" / "landing-pages").rglob("*.html"))]
CATEGORIES = {"Wedding", "DreamWedds", "Engagement", "Birthday"}
AUTH = {"Authorization": "Bearer preview"}

EVENT_COPY = {
    "Wedding": ("Together with their families, they invite you to celebrate the beginning of their forever.",
                "The moment we've all been waiting for — {{brideFirstName}} & {{groomFirstName}} invite you to witness their wedding vows{{#weddingDate}} on {{weddingDate}}{{/weddingDate}}{{#location}} in {{location}}{{/location}}."),
    "Engagement": ("Your presence would mean the world to us.",
                   "{{brideFirstName}} & {{groomFirstName}} invite you to their engagement party{{#weddingDate}} on {{weddingDate}}{{/weddingDate}}{{#location}} at {{location}}{{/location}}."),
    "Birthday": ("Come celebrate a wonderful birthday filled with cake, music and memories!",
                 "You're invited to celebrate {{brideFirstName}}'s birthday{{#weddingDate}} on {{weddingDate}}{{/weddingDate}}{{#location}} at {{location}}{{/location}}."),
}
SOUTH_ASIAN_EVENTS = [{"name": "Mehndi", "time": "Fri · 4 PM"}, {"name": "Sangeet", "time": "Fri · 8 PM"}, {"name": "Wedding", "time": "Sat · 11 AM"}, {"name": "Reception", "time": "Sat · 8 PM"}]
NIKAH_EVENTS = [{"name": "Mehndi", "time": "Thu · 6 PM"}, {"name": "Nikah", "time": "Fri · 4 PM"}, {"name": "Walima", "time": "Sat · 8 PM"}]
US_EVENTS = [{"name": "Ceremony", "time": "4:30 PM"}, {"name": "Reception", "time": "6:00 PM"}]


def request(method, path, body=None, headers=None, raw=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(BACKEND + path, data=data, method=method, headers={**AUTH, **({"Content-Type": "application/json"} if body is not None else {}), **(headers or {})})
    with urllib.request.urlopen(req, timeout=300) as resp:
        payload = resp.read()
        return json.loads(payload) if resp.headers.get_content_type() == "application/json" else payload


def upload(path: Path) -> str:
    boundary = uuid.uuid4().hex
    mime = mimetypes.guess_type(path.name)[0] or "image/jpeg"
    body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{path.name}\"\r\nContent-Type: {mime}\r\n\r\n").encode() + path.read_bytes() + f"\r\n--{boundary}--\r\n".encode()
    return request("POST", "/api/upload", raw=body, headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})["url"]


def sample_for(template, form, couple_urls, person_urls):
    """Sample details that suit the template's event, audience and photo use."""
    category = template["category"] if template["category"] in EVENT_COPY else "Wedding"
    cultures = set((template.get("facets") or {}).get("cultures") or [])
    uses_photos = form["steps"]["photos"]["enabled"]
    durations = form["steps"]["details"]["durations"] or [20]
    duration = min((d for d in durations if d >= 15), default=min(durations))
    max_photos = int(form["steps"]["photos"]["imagesPerDuration"].get(str(duration)) or form["steps"]["photos"]["maxImages"] or 3)
    message, display = EVENT_COPY[category]
    photo_urls = person_urls if category == "Birthday" else couple_urls
    sample = {"eventDate": "June 12, 2027", "message": message, "displayMessage": display, "durationInSeconds": duration,
              "photos": photo_urls[:max(0, min(3, max_photos))] if uses_photos else []}
    if template["id"] in {"ring-reveal", "velvet-ring", "engagement-glow"}:
        sample.update(photos=[], couple={"partnerOne": "Olivia", "partnerTwo": "Ethan"}, eventDate="July 18, 2027",
                      venue={"name": "The Rose Garden", "city": "Bath"}, schedule=[{"name": "Engagement party", "time": "6:00 PM"}])
    elif category == "Birthday":
        sample.update(couple={"partnerOne": "James", "partnerTwo": ""}, venue={"name": "The Garden House", "city": "Austin"}, schedule=[])
        if template["id"] == "confetti-pop":
            sample["fields"] = {"firstName": "James", "age": 30}
    elif {"indian", "muslim"} & cultures:
        nikah = cultures == {"muslim"}
        couple = {"partnerOne": "Ayesha", "partnerTwo": "Omar"} if nikah else {"partnerOne": "Richa", "partnerTwo": "Neeraj"}
        sample.update(couple=couple, venue={"name": "The Stone Barn", "city": "Dorset"}, schedule=NIKAH_EVENTS if nikah else SOUTH_ASIAN_EVENTS)
    else:
        sample.update(couple={"partnerOne": "Emily", "partnerTwo": "Jack"}, venue={"name": "The Stone Barn", "city": "Dorset"}, schedule=US_EVENTS if category == "Wedding" else [])
        if cultures == {"us"}:
            sample["venue"] = {"name": "Rosewood Gardens", "city": "Austin, Texas"}
    return sample


def render(template, sample):
    human = request("POST", "/api/verify-human", {"recaptchaToken": ""})["token"]
    payload = {"template": template["id"], **sample, "musicId": template.get("defaultMusicId"), "tags": ["preview"], "humanToken": human}
    job = request("POST", "/api/renders", payload)["jobId"]
    for _ in range(600):
        status = request("GET", f"/api/renders/{job}")
        if status["status"] == "done":
            return request("GET", status["video_url"])
        if status["status"] == "failed":
            raise RuntimeError(status.get("error") or "render failed")
        time.sleep(1)
    raise TimeoutError("render timed out")


def encode(mp4: bytes, template_id: str, duration: int):
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "in.mp4"
        src.write_bytes(mp4)
        webm, webp = Path(tmp) / "out.webm", Path(tmp) / "out.webp"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vf", "scale=360:640", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "42", "-row-mt", "1",
                        "-deadline", "good", "-cpu-used", "2", "-c:a", "libopus", "-b:a", "40k", str(webm)], check=True)
        # Thumbnail: sample frames through the video and keep the most detailed one
        # (largest JPEG = most going on), so it's never a blank transition.
        best, best_size = None, -1
        for k in range(10):
            jpg = Path(tmp) / f"c{k}.jpg"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{duration * (0.12 + 0.08 * k):.2f}", "-i", str(src), "-frames:v", "1", "-vf", "scale=360:640", "-q:v", "3", str(jpg)], check=True)
            if jpg.exists() and jpg.stat().st_size > best_size:
                best, best_size = jpg, jpg.stat().st_size
        subprocess.run(["cwebp", "-quiet", "-q", "72", str(best), "-o", str(webp)], check=True)  # many ffmpeg builds lack libwebp
        digest = hashlib.sha1(webm.read_bytes() + webp.read_bytes()).hexdigest()[:8]
        for old in OUT_DIR.glob(f"{template_id}.*"):
            old.unlink()
        names = {"video": f"{template_id}.{digest}.webm", "poster": f"{template_id}.{digest}.webp"}
        (OUT_DIR / names["video"]).write_bytes(webm.read_bytes())
        (OUT_DIR / names["poster"]).write_bytes(webp.read_bytes())
        return {key: f"/previews/{name}" for key, name in names.items()}


def update_static_pages(manifest):
    """Point preview links in the static HTML pages at the current files."""
    def current(match):
        entry = manifest.get(match[1])
        return entry["video" if match[2] == "webm" else "poster"] if entry else match[0]

    for page in STATIC_PAGES:
        html = page.read_text(encoding="utf-8")
        updated = re.sub(r"/previews/([a-z0-9-]+)\.[0-9a-f]{8}\.(webm|webp)", current, html)
        if updated != html:
            page.write_text(updated, encoding="utf-8")
            print(f"updated preview links in {page.relative_to(ROOT)}")


def main(only):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    couple_urls = [upload(p) for p in sorted(PHOTOS_DIR.glob("couple-*.jp*g"))]
    person_urls = [upload(p) for p in sorted(PHOTOS_DIR.glob("person-*.jp*g"))]
    templates = [t for t in request("GET", "/api/templates") if t["category"] in CATEGORIES and t.get("isActive", True)]
    for template in templates:
        if only and template["id"] not in only:
            continue
        started = time.time()
        try:
            form = request("GET", f"/api/templates/{template['id']}/form")
            sample = sample_for(template, form, couple_urls, person_urls)
            portraits = {role: PHOTOS_DIR / f"{role}.jpg" for role in ("bride", "groom")}
            if template["id"] in {"poster", "paper-suite", "showcase"} and sample["photos"] and all(p.exists() for p in portraits.values()):
                named = [{"imageUrl": upload(p), "role": role} for role, p in portraits.items()]
                couples = 2 if template["id"] == "showcase" else 1
                sample["photos"] = [*sample["photos"][:couples], *(photo["imageUrl"] for photo in named)]
                sample["fields"] = {"namedPhotos": named}
            if template["id"] in NEEDS_PHOTO and not sample["photos"]:
                print(f"- {template['id']:<28} skipped: needs sample photos in {PHOTOS_DIR.name}")
                continue
            files = encode(render(template, sample), template["id"], sample["durationInSeconds"])
            manifest[template["id"]] = {**files, "duration": sample["durationInSeconds"]}
            size = sum((OUT_DIR / Path(f).name).stat().st_size for f in files.values()) // 1024
            print(f"✓ {template['id']:<28} {sample['durationInSeconds']:>2}s  {size:>4} KB  ({time.time() - started:.0f}s)")
        except Exception as exc:  # keep going; report at the end
            print(f"✗ {template['id']:<28} {exc}")
    MANIFEST.write_text(json.dumps(dict(sorted(manifest.items())), indent=2) + "\n")
    update_static_pages(manifest)
    print(f"wrote {MANIFEST.relative_to(ROOT)} ({len(manifest)} templates)")


if __name__ == "__main__":
    main(set(sys.argv[1:]))
