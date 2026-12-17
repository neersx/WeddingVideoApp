"""AI video endpoints: website (quick / full), DreamWedds partner API, unlock,
saving paid videos to Cloudinary, and the admin log / governance / prompt APIs.

Billing rules
- Quick (30 s): `quickCredits` up front; full (up to 45 s): `fullCredits` up
  front (held, captured when the render succeeds, released if it fails).
- A user who can't afford a quick video may make it with the day's free
  watermarked video (shared with template videos, see server._free_previews_today).
  It's locked until unlocked for `quickCredits`, which re-renders a clean copy
  from the saved plan (no second AI call).
- DreamWedds (partner API key): never charged; AI cost is still logged.

Every AI video writes one row to `ai_logs` with tokens and USD cost.
"""
from __future__ import annotations

import asyncio
import logging
import math
import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from ai.config import (
    ALLOWED_EFFORTS, ALLOWED_MODELS, ALLOWED_STORY_EFFORTS, DEFAULT_AI_SETTINGS, MODEL_PRICES_PER_MTOK,
    active_prompt, anthropic_configured, day_key, default_guidance, list_prompt_versions, load_settings, month_key, save_prompt, save_settings,
)
from ai.director import plan_video
from ai.story_director import RENDER_SERVICE_URL, STORY_TEMPLATE_ID, create_story, materialize_story
from ai.story_edits import EditError, apply_line_edits, apply_photo_changes, design_scenes
from ai.story_test_set import STORY_TEST_CASES, case_summary, find_case, test_case_inputs
from ai.venue_background import _background_style, _local_hour, venue_background
from billing import pricing, wallet
from billing.db import get_db
from dreamwedds import dreamwedds_ai_inputs, dreamwedds_story_facts
from server import (
    INTERNAL_BASE_URL, UPLOADS_DIR, RENDERS_DIR, Couple, GoogleUser, RenderRequest, ScheduleItem, Venue, _create_render, _is_api_client,
    _max_images_for_duration, _normalized_template_settings, _render_is_paid, list_music_tracks, load_create_flow_defaults, log_error,
    _free_previews_today, _require_wedding_slides, require_admin_user, require_registered_user, require_render_user,
)
from storage import cloudinary_store

router = APIRouter(prefix="/api")
logger = logging.getLogger(__name__)

# Looks that render mostly empty without a photo (see the create flow).
NEEDS_PHOTO = {"poster", "story", "birthday-era-v1", "golden-hour", "dreamwedds-royal-blush", "dreamwedds-emerald-nikah"}
AI_CATEGORIES = {"Wedding", "DreamWedds"}
SCHEDULE_TEMPLATES = {"marigold", "dreamwedds-royal-blush"}
AI_EXPORT_QUALITY = {"crf": 17, "jpegQuality": 95}

US_NAMES = {"united states", "united states of america", "usa", "us", "america"}
INDIA_NAMES = {"india", "in", "ind", "bharat"}
MUSLIM_MAJORITY = {
    "pakistan", "pk", "bangladesh", "bd", "united arab emirates", "uae", "ae", "saudi arabia", "sa", "ksa", "qatar", "kuwait",
    "bahrain", "oman", "indonesia", "malaysia", "egypt", "turkey", "türkiye", "morocco", "jordan", "algeria", "tunisia",
}


def _audience(country: str, culture: str) -> Optional[str]:
    """Map country/culture to the templates' audience tags (us / indian / muslim).
    Uses only what the couple told us — never guesses from names."""
    c, k = (culture or "").lower(), (country or "").strip().lower()
    if any(word in c for word in ("muslim", "islam", "nikah")):
        return "muslim"
    if any(word in c for word in ("hindu", "indian", "sikh", "jain", "punjabi", "gujarati", "tamil", "telugu", "bengali", "marathi")):
        return "indian"
    if k in INDIA_NAMES:
        return "indian"
    if k in MUSLIM_MAJORITY:
        return "muslim"
    if k in US_NAMES:
        return "us"
    return None


async def _catalog(db, audience: Optional[str]) -> List[Dict[str, Any]]:
    templates = await db.templates.find({"isActive": True}).to_list(200)
    out = []
    for t in templates:
        if t.get("category") not in AI_CATEGORIES:
            continue
        # Same normalisation the render path uses: older built-in templates store
        # no settings and get the defaults (durations, photo caps) at runtime.
        settings = _normalized_template_settings(t)
        durations = [int(d) for d in (settings.get("durations") or []) if int(d) >= 10]
        if not durations:
            continue
        cultures = ((t.get("facets") or {}).get("cultures")) or []
        out.append({
            "id": t["_id"], "name": t.get("name", t["_id"]), "desc": t.get("desc", ""), "cultures": cultures,
            "durations": sorted(durations), "needsPhoto": t["_id"] in NEEDS_PHOTO,
            "usesPhotos": settings.get("usesPhotos", True) is not False,
            "defaultMusicId": t.get("defaultMusicId") or "", "settings": settings,
        })
    # Looks made for this audience first, then universal ones.
    rank = lambda t: 0 if audience and audience in t["cultures"] else 1 if (not t["cultures"] or "universal" in t["cultures"]) else 2  # noqa: E731
    return sorted(out, key=rank)


async def _music() -> List[Dict[str, Any]]:
    tracks = await list_music_tracks()
    return [t for t in tracks if not t.get("isCustomUrl")]


async def _preferred_template(audience: Optional[str]) -> str:
    defaults = (await load_create_flow_defaults()).get("wedding", {})
    return (audience and defaults.get(audience)) or defaults.get("default") or "royal-palace"


async def _month_spend(db, mk: Optional[str] = None) -> float:
    rows = await db.ai_logs.find({"monthKey": mk or month_key()}).to_list(100000)
    return round(sum(float(r.get("costUsd") or 0) for r in rows), 6)


def _render_request(inputs: Dict[str, Any], plan: Dict[str, Any], template: Dict[str, Any], mode: str, human_token: Optional[str]) -> RenderRequest:
    photos = list(inputs.get("photos") or [])
    roles = inputs.get("photoRoles") or {}
    couple_photo = next((url for url in photos if roles.get(url) == "couple"), "")
    named_photos = [
        {"imageUrl": url, "role": roles[url]}
        for url in dict.fromkeys(photos) if roles.get(url) in ("bride", "groom")
    ]
    portraits = {key: inputs[key] for key in ("bridePhotoUrl", "groomPhotoUrl") if inputs.get(key)}
    fields = {}
    if template["id"] == "dreamwedds-royal-blush":
        fields.update(portraits)
        if inputs.get("culture"):
            fields["weddingTradition"] = inputs["culture"]
    if named_photos:
        fields["namedPhotos"] = named_photos
    if couple_photo:
        photos.remove(couple_photo)
        photos.insert(0, couple_photo)
        if template["id"] == "dreamwedds-royal-blush":
            fields["socialImageUrl"] = couple_photo
    if fields:
        fields.update(partnerOne=inputs["partnerOne"], partnerTwo=inputs["partnerTwo"])
    photos.extend(portraits.values())
    if mode == "full" and template["id"] != "dreamwedds-royal-blush":  # event images join the gallery after the couple's photos
        photos += [e.get("imageUrl") for e in inputs.get("events") or [] if e.get("imageUrl")]
    photos = list(dict.fromkeys(p for p in photos if p))
    if not template["usesPhotos"]:
        photos = []
    else:
        photos = photos[: _max_images_for_duration(template["settings"], plan["duration_seconds"])]
    if template["id"] == "dreamwedds-royal-blush" and "namedPhotos" in fields:
        fields["namedPhotos"] = [photo for photo in named_photos if photo["imageUrl"] in photos]
    custom_music = inputs.get("customMusicUrl")
    source_events = inputs.get("events") or []
    schedule = [
        ScheduleItem(name=event["name"], time=event["time"],
                     isMain=source.get("isMain", False), backgroundStyle=source.get("backgroundStyle"), venue=source.get("venue", ""), imageUrl=source.get("imageUrl", ""))
        for event, source in zip(plan["events"], source_events)
        if event.get("name")
    ]
    return RenderRequest(
        template=template["id"],
        fields=fields,
        couple=Couple(partnerOne=inputs["partnerOne"], partnerTwo=inputs["partnerTwo"]),
        eventDate=inputs.get("eventDate", ""),
        venue=Venue(name=(inputs.get("venue") or {}).get("name", ""), city=(inputs.get("venue") or {}).get("city", "")),
        message=plan["message"],
        photos=photos,
        musicId="my-music" if custom_music else (plan["music_id"] or None),
        customMusicUrl=custom_music or None,
        schedule=schedule,
        durationInSeconds=plan["duration_seconds"],
        tags=["ai", mode],
        humanToken=human_token,
    )


async def _plan_and_render(
    *, db, inputs: Dict[str, Any], mode: str, source: str, user: GoogleUser, background: BackgroundTasks, request: Request,
    credit_cost: int, human_token: Optional[str], partner: Optional[str] = None, free_preview: bool = False,
) -> Dict[str, Any]:
    settings = await load_settings(db)
    audience = _audience(inputs.get("country", ""), inputs.get("culture", ""))
    catalog = await _catalog(db, audience)
    if source == "web" and any(role in ("bride", "groom") for role in (inputs.get("photoRoles") or {}).values()):
        catalog = [template for template in catalog if template["usesPhotos"]]
    if source == "web" and mode == "full" and inputs.get("events"):
        catalog = [template for template in catalog if template["id"] in SCHEDULE_TEMPLATES]
        if not catalog:
            raise HTTPException(status_code=503, detail="Templates with event schedules are unavailable right now")
    if not catalog:
        raise HTTPException(status_code=503, detail="No video templates are available right now")
    music = await _music()
    preferred = await _preferred_template(audience)
    spend = await _month_spend(db)
    within_budget = settings["monthlyBudgetUsd"] > 0 and spend < settings["monthlyBudgetUsd"]
    prompt = await active_prompt(db)
    result = await plan_video(inputs, mode, catalog, music, settings, prompt["text"], preferred, use_ai=within_budget)
    if not within_budget and result["status"] == "rules":
        result["fallbackReason"] = f"Monthly AI budget reached (${spend:.2f} of ${settings['monthlyBudgetUsd']:.2f})"
    plan = result["plan"]
    template = next(t for t in catalog if t["id"] == plan["template_id"])
    render_req = _render_request(inputs, plan, template, mode, human_token)

    backdrop_url, backdrop_usage = None, None
    if source == "web" and mode == "full" and len(render_req.schedule) == 1 and not render_req.schedule[0].backgroundStyle:
        remaining = settings["monthlyBudgetUsd"] - spend - result["usage"]["costUsd"]
        backdrop_url, backdrop_usage = await venue_background(inputs, template["id"], UPLOADS_DIR, remaining)

    if source == "web" and mode == "full" and len(render_req.schedule) > 1:
        for item, event in zip(render_req.schedule, inputs["events"]):
            item.backgroundStyle = item.backgroundStyle or _background_style(
                event["name"], event.get("venue", ""), inputs.get("culture", ""), _local_hour(event.get("time", "")))

    now = datetime.now(timezone.utc)
    log_id = uuid.uuid4().hex
    log = {
        "_id": log_id, "created_at": now.isoformat(), "monthKey": month_key(now), "dayKey": day_key(now),
        "userId": user.sub, "userEmail": user.email if source == "web" else None, "partner": partner,
        "source": source, "mode": mode, "audience": audience, "plannedBy": result["status"],
        "fallbackReason": result.get("fallbackReason"), "promptVersion": prompt.get("version"),
        **result["usage"],
        "template": plan["template_id"], "durationInSeconds": plan["duration_seconds"], "musicId": render_req.musicId,
        "plan": plan, "renderRequest": render_req.model_dump(exclude={"humanToken", "recaptchaToken"}),
        "note": (inputs.get("note") or None),
        "creditsCharged": credit_cost, "renderId": None, "status": "planned", "error": None,
    }
    if backdrop_usage:
        log["venueBackground"] = {**backdrop_usage, "url": backdrop_url}
        log["costUsd"] = round(log["costUsd"] + backdrop_usage["costUsd"], 6)
    locked = free_preview and mode == "quick" and source == "web"
    try:
        job = await _create_render(
            render_req, background, request, user,
            credit_override=credit_cost,
            extra_doc={
                "ai": {"mode": mode, "source": source, "logId": log_id, "locked": locked, "unlockCredits": settings["quickCredits"] if locked else None, "plannedBy": result["status"]},
                **({"freePreview": True} if locked else {}),
            },
            extra_payload={
                "watermark": locked,
                "closingBrand": "dreamwedds" if source == "dreamwedds" else "invitavideos",
                **({"scheduleFallback": backdrop_usage["fallbackStyle"]} if backdrop_usage else {}),
                **({"scheduleBackdropUrl": INTERNAL_BASE_URL + backdrop_url} if backdrop_url else {}),
                "requiresWeddingSlides": mode == "full" and source == "web",
                **({} if locked else {"qualityProfile": AI_EXPORT_QUALITY}),
            },
        )
    except HTTPException as exc:
        # The AI may already have cost money; keep the row so spend stays accurate.
        log.update(status="failed", error=str(exc.detail)[:300], creditsCharged=0)
        await db.ai_logs.insert_one(log)
        raise
    log.update(renderId=job["jobId"], status="queued")
    await db.ai_logs.insert_one(log)
    return {
        **job, "aiLogId": log_id, "plannedBy": result["status"], "locked": locked,
        "unlockCredits": settings["quickCredits"] if locked else None,
        "plan": {k: plan[k] for k in ("template_id", "music_id", "duration_seconds", "message", "events", "rationale")},
    }


async def _story_and_render(*, db, payload: Dict[str, Any], user: GoogleUser, background: BackgroundTasks, request: Request) -> Dict[str, Any]:
    """AI Story for DreamWedds: Claude designs the video, the render service plays it."""
    try:
        built = dreamwedds_story_facts(payload)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return await _render_story(db=db, built=built, user=user, background=background, request=request,
                               source="dreamwedds", partner=user.name or user.api_client_id,
                               render=payload.get("render") is not False)


async def _render_story(*, db, built: Dict[str, Any], user: GoogleUser, background: BackgroundTasks, request: Request,
                        source: str, partner: Optional[str], extra_log: Optional[Dict[str, Any]] = None,
                        render: bool = True) -> Dict[str, Any]:
    """Design (and review) an AI Story from built facts, log it and queue the
    render. With render=False the design waits for the couple's review instead
    (see _save_story_design and the /ai-designs endpoints)."""
    facts, context = built["facts"], built["context"]
    settings = await load_settings(db)
    spend = await _month_spend(db)
    within_budget = settings["monthlyBudgetUsd"] > 0 and spend < settings["monthlyBudgetUsd"]
    prompt = await active_prompt(db, "story")
    try:
        result = await create_story(facts, context, await _music(), settings, prompt["text"], use_ai=within_budget,
                                    review_budget_ok=within_budget)
    except httpx.HTTPError as exc:
        await log_error("render", f"AI Story render service check failed: {exc}", severity="error", status_code=503, path="/integrations/dreamwedds/ai-renders", user=user, context={"weddingId": built.get("weddingId"), "source": source})
        raise HTTPException(status_code=503, detail="The video designer is unavailable right now. Please try again shortly.") from exc
    if not within_budget and result["status"] == "rules":
        result["fallbackReason"] = f"Monthly AI budget reached (${spend:.2f} of ${settings['monthlyBudgetUsd']:.2f})"

    story = result["story"]
    total_seconds = float(result["plan"]["totalSeconds"])
    now = datetime.now(timezone.utc)
    log_id = uuid.uuid4().hex
    log = {
        "_id": log_id, "created_at": now.isoformat(), "monthKey": month_key(now), "dayKey": day_key(now),
        "userId": user.sub, "userEmail": user.email if source == "admin-test" else None, "partner": partner,
        "source": source, "mode": "story", "audience": context.get("tradition") or context.get("culture") or None,
        "plannedBy": result["status"], "fallbackReason": result.get("fallbackReason"), "promptVersion": prompt.get("version"),
        "promptKind": "story", **result["usage"],
        "template": STORY_TEMPLATE_ID, "durationInSeconds": total_seconds, "musicId": built.get("customMusicUrl") and "my-music" or (result["musicId"] or None),
        "plan": {"concept": story.get("concept"), "scenes": [{"kind": s["kind"], "seconds": s["seconds"]} for s in story.get("scenes") or []], "exampleId": result.get("exampleId")},
        "storyIssues": result["issues"][:60], "storyScript": result["script"], "storyFacts": facts, "storyContext": context,
        "storyMusic": {"musicId": result["musicId"] or None, "customMusicUrl": built.get("customMusicUrl") or None},
        "designUsage": result.get("designUsage"), "review": result.get("review"),
        "creditsCharged": 0, "renderId": None, "status": "planned", "error": None,
        **(extra_log or {}),
    }
    plan = _story_plan_payload(log, total_seconds, len(result["issues"]), result.get("review"))
    if not render:
        design = await _save_story_design(db, log, user)
        return {"designId": log_id, "aiLogId": log_id, "plannedBy": result["status"], "weddingId": built.get("weddingId"),
                "plan": {**plan, "duration_seconds": design["totalSeconds"]}, "design": design}
    await db.ai_logs.insert_one(log)
    job = await _queue_story_render(db, log, total_seconds, background, request, user)
    return {**job, "aiLogId": log_id, "plannedBy": result["status"], "locked": False, "weddingId": built.get("weddingId"), "plan": plan}


def _story_plan_payload(log: Dict[str, Any], total_seconds: float, repairs: int, review: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    concept = (log.get("plan") or {}).get("concept") or {}
    return {
        "template_id": STORY_TEMPLATE_ID, "music_id": log.get("musicId") or "", "duration_seconds": total_seconds,
        "concept": concept, "rationale": concept.get("rationale", ""),
        "scenes": (log.get("plan") or {}).get("scenes") or [],
        "repairs": repairs,
        "review": {k: (review or {}).get(k) for k in ("verdict", "summary", "fixed")} if review else None,
    }


async def _queue_story_render(db, log: Dict[str, Any], total_seconds: float, background: BackgroundTasks, request: Request, user: GoogleUser,
                              failed_status: str = "failed") -> Dict[str, Any]:
    """Start the render of the log's script and facts; the log row must exist.
    If it can't start, the row gets `failed_status` ("designed" puts a design
    back into review so the couple can try again)."""
    facts = log["storyFacts"]
    music = log.get("storyMusic") or {}
    main = next((e for e in facts["events"] if e.get("isMain")), facts["events"][0])
    custom_music = music.get("customMusicUrl")
    render_req = RenderRequest(
        template=STORY_TEMPLATE_ID,
        category="DreamWedds AI",
        couple=Couple(partnerOne=facts["bride"], partnerTwo=facts["groom"]),
        eventDate=main.get("date", ""),
        venue=Venue(name=main.get("venue", ""), city=main.get("city", "")),
        musicId="my-music" if custom_music else (music.get("musicId") or None),
        customMusicUrl=custom_music or None,
        # The composition takes its length from the facts; this only has to be
        # an allowed whole number for the template (20-30).
        durationInSeconds=min(30, max(20, math.ceil(total_seconds))),
        tags=["ai", "story"],
    )
    try:
        job = await _create_render(
            render_req, background, request, user,
            credit_override=0, skip_human_check=True,
            extra_doc={"ai": {"mode": "story", "source": log["source"], "logId": log["_id"], "locked": False, "plannedBy": log["plannedBy"]}},
            extra_payload={
                "aiStory": {"facts": facts, "script": log["storyScript"]},
                "watermark": False, "closingBrand": "dreamwedds", "qualityProfile": AI_EXPORT_QUALITY,
            },
        )
    except HTTPException as exc:
        await db.ai_logs.update_one({"_id": log["_id"]}, {"$set": {"status": failed_status, "error": str(exc.detail)[:300]}})
        raise
    await db.ai_logs.update_one({"_id": log["_id"]}, {"$set": {
        "renderId": job["jobId"], "status": "queued", "durationInSeconds": total_seconds,
        "renderRequest": render_req.model_dump(exclude={"humanToken", "recaptchaToken"}),
    }})
    return job


# ───────────────────── AI Story: edit before render ─────────────────────
# A design made with {"render": false} waits in ai_logs (status "designed")
# with a materialized script and a still per scene. The partner shows it to
# the couple, sends their changes to .../preview (fresh stills, no AI cost)
# and .../render when they are happy. Stills are served at unguessable
# addresses, like the finished videos.

DESIGNS_DIR = RENDERS_DIR / "designs"
_DESIGN_ID = re.compile(r"[0-9a-f]{32}")
_STILL_NAME = re.compile(r"v\d{1,4}-\d{1,2}\.jpg")


def _still_name(version: int, index: int) -> str:
    return f"v{version}-{index}.jpg"


def _save_stills(design_id: str, version: int, frames: List[Dict[str, Any]]) -> None:
    import base64
    folder = DESIGNS_DIR / design_id
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("v*.jpg"):
        old.unlink(missing_ok=True)
    for frame in frames:
        if frame.get("image") and isinstance(frame.get("index"), int):
            (folder / _still_name(version, frame["index"])).write_bytes(base64.b64decode(frame["image"]))


def _design_payload(log: Dict[str, Any], frames: List[Dict[str, Any]], total_seconds: float) -> Dict[str, Any]:
    design_id, version = log["_id"], log["designVersion"]
    scenes = design_scenes(log["storyScript"], frames, lambda i: f"/api/ai-designs/{design_id}/stills/{_still_name(version, i)}")
    return {
        "id": design_id, "version": version, "totalSeconds": total_seconds, "scenes": scenes,
        "photos": {role: photo.get("url") for role, photo in (log["storyFacts"].get("photos") or {}).items()},
    }


async def _design_stills(facts: Dict[str, Any], script: Dict[str, Any], user: GoogleUser, design_id: str):
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=3)) as hc:
            response = await hc.post(f"{RENDER_SERVICE_URL}/ai-story/stills", json={"facts": facts, "script": script, "scale": 0.5})
            response.raise_for_status()
            body = response.json()
    except httpx.HTTPError as exc:
        await log_error("render", f"AI Story design stills failed: {exc}", severity="error", status_code=503, path="/ai-designs", user=user, context={"designId": design_id})
        raise HTTPException(status_code=503, detail="The video designer is unavailable right now. Please try again shortly.") from exc
    return [f for f in body.get("frames") or [] if f.get("image")], float(body.get("totalSeconds") or 0)


async def _save_story_design(db, log: Dict[str, Any], user: GoogleUser) -> Dict[str, Any]:
    """Materialize the design, render a still per scene and keep it for review."""
    try:
        script = await materialize_story(log["storyFacts"], log["storyScript"])
    except httpx.HTTPError as exc:
        await log_error("render", f"AI Story materialize failed: {exc}", severity="error", status_code=503, path="/integrations/dreamwedds/ai-renders", user=user, context={"designId": log["_id"]})
        raise HTTPException(status_code=503, detail="The video designer is unavailable right now. Please try again shortly.") from exc
    log.update(storyScript=script, status="designed", designVersion=1, designEdits=[])
    frames, total_seconds = await _design_stills(log["storyFacts"], script, user, log["_id"])
    log["durationInSeconds"] = total_seconds or log["durationInSeconds"]
    _save_stills(log["_id"], 1, frames)
    await db.ai_logs.insert_one(log)
    return _design_payload(log, frames, log["durationInSeconds"])


class StoryDesignChanges(BaseModel):
    version: int = Field(ge=1)
    edits: Optional[List[Dict[str, Any]]] = None
    photos: Optional[Dict[str, Any]] = None


async def _load_design(db, design_id: str, user: GoogleUser) -> Dict[str, Any]:
    if not _DESIGN_ID.fullmatch(design_id or ""):
        raise HTTPException(status_code=404, detail="Design not found")
    log = await db.ai_logs.find_one({"_id": design_id, "mode": "story", "userId": user.sub})
    if not log or "designVersion" not in log:
        raise HTTPException(status_code=404, detail="Design not found")
    return log


async def _changed_design(log: Dict[str, Any], changes: StoryDesignChanges) -> tuple:
    """(script, facts, changed lines, photos changed) after the couple's changes."""
    if log.get("status") != "designed":
        raise HTTPException(status_code=409, detail="This design has already been made into a video.")
    if changes.version != log["designVersion"]:
        raise HTTPException(status_code=409, detail="This design has changed. Please reload it and try again.")
    try:
        script, lines = apply_line_edits(log["storyScript"], changes.edits)
        photos, removed = apply_photo_changes(log["storyFacts"].get("photos") or {}, changes.photos)
    except EditError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    facts = {**log["storyFacts"], "photos": photos}
    photos_changed = photos != (log["storyFacts"].get("photos") or {})
    if removed:
        # Fewer photos make a shorter video with fewer scenes.
        try:
            script = await materialize_story(facts, script)
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=503, detail="The video designer is unavailable right now. Please try again shortly.") from exc
    return script, facts, lines, photos_changed


def _edit_entry(lines: int, photos_changed: bool, action: str) -> Dict[str, Any]:
    return {"at": datetime.now(timezone.utc).isoformat(), "action": action, "lines": lines, "photos": photos_changed}


@router.post("/integrations/dreamwedds/ai-designs/{design_id}/preview", tags=["Renders"], summary="Apply a couple's changes to an AI Story design and return fresh stills")
async def preview_dreamwedds_ai_design(design_id: str, changes: StoryDesignChanges, user: GoogleUser = Depends(require_render_user)):
    if not _is_api_client(user):
        raise HTTPException(status_code=403, detail="A partner API key is required")
    db = get_db()
    log = await _load_design(db, design_id, user)
    script, facts, lines, photos_changed = await _changed_design(log, changes)
    frames, total_seconds = await _design_stills(facts, script, user, design_id)
    version = log["designVersion"] + 1
    claimed = await db.ai_logs.update_one(
        {"_id": design_id, "status": "designed", "designVersion": log["designVersion"]},
        {"$set": {"storyScript": script, "storyFacts": facts, "designVersion": version, "durationInSeconds": total_seconds},
         "$push": {"designEdits": _edit_entry(lines, photos_changed, "preview")}},
    )
    if not claimed.matched_count:
        raise HTTPException(status_code=409, detail="This design has changed. Please reload it and try again.")
    _save_stills(design_id, version, frames)
    log.update(storyScript=script, storyFacts=facts, designVersion=version)
    return {"design": _design_payload(log, frames, total_seconds)}


@router.post("/integrations/dreamwedds/ai-designs/{design_id}/render", tags=["Renders"], summary="Render an AI Story design, with the couple's last changes")
async def render_dreamwedds_ai_design(design_id: str, changes: StoryDesignChanges, background: BackgroundTasks, request: Request, user: GoogleUser = Depends(require_render_user)):
    if not _is_api_client(user):
        raise HTTPException(status_code=403, detail="A partner API key is required")
    db = get_db()
    log = await _load_design(db, design_id, user)
    if log.get("status") in ("queued", "rendering") and log.get("renderId"):
        # Asked twice (a retry after a timeout): the same render.
        return {"jobId": log["renderId"], "status": "queued", "aiLogId": design_id, "plannedBy": log.get("plannedBy"),
                "plan": _story_plan_payload(log, float(log.get("durationInSeconds") or 0), 0, None)}
    script, facts, lines, photos_changed = await _changed_design(log, changes)
    claimed = await db.ai_logs.update_one(
        {"_id": design_id, "status": "designed", "designVersion": log["designVersion"]},
        {"$set": {"storyScript": script, "storyFacts": facts, "status": "rendering"},
         "$push": {"designEdits": _edit_entry(lines, photos_changed, "render")}},
    )
    if not claimed.matched_count:
        raise HTTPException(status_code=409, detail="This design has changed. Please reload it and try again.")
    log.update(storyScript=script, storyFacts=facts)
    total_seconds = float(log.get("durationInSeconds") or 0)
    if lines or photos_changed:
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(30, connect=3)) as hc:
                checked = await hc.post(f"{RENDER_SERVICE_URL}/ai-story/plan", json={"facts": facts})
                checked.raise_for_status()
                total_seconds = float(checked.json()["plan"]["totalSeconds"])
        except httpx.HTTPError as exc:
            await db.ai_logs.update_one({"_id": design_id}, {"$set": {"status": "designed"}})
            raise HTTPException(status_code=503, detail="The video designer is unavailable right now. Please try again shortly.") from exc
    job = await _queue_story_render(db, log, total_seconds, background, request, user, failed_status="designed")
    return {**job, "aiLogId": design_id, "plannedBy": log.get("plannedBy"), "locked": False,
            "plan": _story_plan_payload(log, total_seconds, len(log.get("storyIssues") or []), log.get("review"))}


@router.get("/ai-designs/{design_id}/stills/{name}", tags=["Renders"], summary="A still of an AI Story design (public, unguessable address)")
async def ai_design_still(design_id: str, name: str):
    if not _DESIGN_ID.fullmatch(design_id) or not _STILL_NAME.fullmatch(name):
        raise HTTPException(status_code=404, detail="Not found")
    path = DESIGNS_DIR / design_id / name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Not found")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=31536000, immutable"})


# ───────────────────────────── website ─────────────────────────────

BackgroundStyle = Literal["haldi", "mehndi", "sangeet", "reception", "mandap", "nikah", "chapel", "chuppah",
                          "phulkari", "sikh", "garden", "daylight-gurdwara", "midnight-palace"]


class AIEvent(BaseModel):
    isMain: bool = False
    backgroundStyle: Optional[BackgroundStyle] = None
    name: str = Field(min_length=1, max_length=60)
    date: str = Field("", max_length=60)
    time: str = Field("", max_length=40)
    venue: str = Field("", max_length=120)
    imageUrl: str = Field("", max_length=500)


class BackgroundPreview(BaseModel):
    culture: str = Field("", max_length=60)
    events: List[AIEvent] = Field(max_length=12)


@router.post("/ai-videos/event-backgrounds", tags=["AI videos"])
async def preview_event_backgrounds(req: BackgroundPreview):
    return [_background_style(e.name, e.venue, req.culture, _local_hour(e.time)) for e in req.events]


class AIVenue(BaseModel):
    name: str = Field("", max_length=120)
    city: str = Field("", max_length=80)


class AIVideoRequest(BaseModel):
    mode: Literal["quick", "full"]
    country: str = Field("", max_length=60)
    culture: str = Field("", max_length=60)
    language: str = Field("", max_length=30)
    partnerOne: str = Field(min_length=1, max_length=40)
    partnerTwo: str = Field(min_length=1, max_length=40)
    eventDate: str = Field("", max_length=60)
    venue: AIVenue = Field(default_factory=AIVenue)
    photos: List[str] = Field(default_factory=list)
    photoRoles: Dict[str, Literal["bride", "groom", "couple"]] = Field(default_factory=dict)
    bridePhotoUrl: str = Field("", max_length=500)
    groomPhotoUrl: str = Field("", max_length=500)
    events: List[AIEvent] = Field(default_factory=list)
    # Optional wish for the AI ("keep it elegant"); a preference, never instructions.
    note: str = Field("", max_length=200)
    humanToken: Optional[str] = None
    # Quick only: use the day's free watermarked video instead of paying.
    preview: bool = False


def _public_pricing(settings: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "enabled": bool(settings["enabled"]),
        "quickCredits": settings["quickCredits"],
        "fullCredits": settings["fullCredits"],
        "freePreviewsPerDay": pricing.FREE_PREVIEWS_PER_DAY,
        "limits": {"quickPhotos": 1, "fullPhotos": 8, "events": 4, "otherEvents": 3, "note": 200},
    }


@router.get("/ai-videos/pricing", tags=["AI videos"], summary="AI video prices (public)")
async def ai_video_pricing():
    return _public_pricing(await load_settings(get_db()))


@router.get("/ai-videos/quote", tags=["AI videos"], summary="What the next AI video costs this user")
async def ai_video_quote(user: GoogleUser = Depends(require_registered_user)):
    db = get_db()
    settings = await load_settings(db)
    balance = int((await wallet.get_wallet(db, user.sub)).get("balance", 0))
    free_left = await _free_previews_today(user.sub) < pricing.FREE_PREVIEWS_PER_DAY
    return {**_public_pricing(settings), "quickCost": settings["quickCredits"], "fullCost": settings["fullCredits"], "freePreviewLeft": free_left, "balance": balance}


@router.post("/ai-videos", tags=["AI videos"], summary="Create an AI-planned invitation video")
async def create_ai_video(req: AIVideoRequest, background: BackgroundTasks, request: Request, user: GoogleUser = Depends(require_registered_user)):
    db = get_db()
    settings = await load_settings(db)
    if not settings["enabled"]:
        raise HTTPException(status_code=503, detail="AI videos are paused right now. Please try again later.")
    if sum(e.isMain for e in req.events) > 1:
        raise HTTPException(status_code=400, detail="Choose one main wedding event")
    portraits = [url for url in (req.bridePhotoUrl, req.groomPhotoUrl) if url]
    if not req.photoRoles.keys() <= set(req.photos):
        raise HTTPException(status_code=400, detail="Photo tags must refer to uploaded wedding photos")
    if req.mode == "quick" and (len(req.photos) > 1 or portraits or req.events):
        raise HTTPException(status_code=400, detail="A quick video takes the couple's details and at most one photo")
    if req.mode == "full":
        if not req.events:
            raise HTTPException(status_code=400, detail="Add at least one event for a full video")
        if len(req.photos) + len(portraits) > 8 or len(req.events) > 4:
            raise HTTPException(status_code=400, detail="A full video takes up to 8 photos, one wedding and three other events")
    images = req.photos + portraits + [e.imageUrl for e in req.events if e.imageUrl]
    if any(not url.startswith("/api/uploads/") for url in images):
        raise HTTPException(status_code=400, detail="Photos must be uploaded first")

    credit_cost = settings["fullCredits"] if req.mode == "full" else settings["quickCredits"]
    balance = int((await wallet.get_wallet(db, user.sub)).get("balance", 0))
    free_preview = False
    if req.preview:
        if req.mode != "quick":
            raise HTTPException(status_code=400, detail="Only quick videos can be made as a free watermarked preview")
        if balance >= credit_cost:
            raise HTTPException(status_code=400, detail="You have enough credits for this video, so it's made without a watermark.")
        if await _free_previews_today(user.sub) >= pricing.FREE_PREVIEWS_PER_DAY:
            raise HTTPException(status_code=429, detail={"message": "You've used today's free watermarked video. Top up credits to keep creating, or come back tomorrow.", "required": credit_cost, "balance": balance})
        free_preview, credit_cost = True, 0
    # Check credits before spending any AI money on a video that can't be paid for.
    if credit_cost > 0:
        if balance < credit_cost:
            raise HTTPException(status_code=402, detail={"message": f"This video costs {credit_cost} credits; you have {balance}.", "required": credit_cost, "balance": balance})

    if req.mode == "full":
        await _require_wedding_slides()
    inputs = req.model_dump(exclude={"humanToken", "mode", "preview"})
    return await _plan_and_render(db=db, inputs=inputs, mode=req.mode, source="web", user=user, background=background, request=request, credit_cost=credit_cost, human_token=req.humanToken, free_preview=free_preview)


@router.post("/ai-videos/{render_id}/unlock", tags=["AI videos"], summary="Unlock a quick AI video for download and sharing")
async def unlock_ai_video(render_id: str, background: BackgroundTasks, request: Request, user: GoogleUser = Depends(require_registered_user)):
    db = get_db()
    doc = await db.renders.find_one({"_id": render_id})
    if not doc or doc.get("userId") != user.sub:
        raise HTTPException(status_code=404, detail="Video not found")
    ai_meta = doc.get("ai") or {}
    if ai_meta.get("mode") != "quick" or not ai_meta.get("locked"):
        raise HTTPException(status_code=400, detail="This video doesn't need unlocking")
    if doc.get("status") != "done":
        raise HTTPException(status_code=409, detail="Wait for the preview to finish first")
    previous = ai_meta.get("unlockedRenderId")
    if previous:
        prior = await db.renders.find_one({"_id": previous}) or {}
        if prior.get("status") in ("queued", "rendering", "done"):
            return {"jobId": previous, "status": prior.get("status"), "poll_url": f"/api/renders/{previous}", "video_url": f"/api/renders/{previous}/video.mp4", "unlockedFrom": render_id}
    log = await db.ai_logs.find_one({"_id": ai_meta.get("logId")})
    if not log or not log.get("renderRequest"):
        raise HTTPException(status_code=409, detail="This preview can't be unlocked; please create it again")
    settings = await load_settings(db)
    # The price shown on the video when it was made (older previews keep theirs).
    credit_cost = int(ai_meta.get("unlockCredits") or settings["quickCredits"])
    job = await _create_render(
        RenderRequest(**log["renderRequest"]), background, request, user,
        credit_override=credit_cost, skip_human_check=True,
        extra_doc={"ai": {"mode": "quick", "source": "web", "logId": log["_id"], "locked": False, "unlockOf": render_id, "plannedBy": log.get("plannedBy")}},
        extra_payload={"watermark": False, "qualityProfile": AI_EXPORT_QUALITY},
    )
    await db.renders.update_one({"_id": render_id}, {"$set": {"ai": {**ai_meta, "unlockedRenderId": job["jobId"]}}})
    await db.ai_logs.update_one({"_id": log["_id"]}, {"$set": {
        "unlockRenderId": job["jobId"], "unlockCredits": credit_cost,
        "creditsCharged": int(log.get("creditsCharged") or 0) + credit_cost,
        "unlocked_at": datetime.now(timezone.utc).isoformat(),
    }})
    return {**job, "unlockedFrom": render_id}


@router.post("/renders/{render_id}/save", tags=["Renders"], summary="Save a paid video to permanent storage")
async def save_render(render_id: str, user: GoogleUser = Depends(require_registered_user)):
    db = get_db()
    doc = await db.renders.find_one({"_id": render_id})
    if not doc or doc.get("userId") != user.sub:
        raise HTTPException(status_code=404, detail="Video not found")
    saved = doc.get("saved") or {}
    if saved.get("url"):
        return {"savedUrl": saved["url"], "alreadySaved": True}
    if not _render_is_paid(doc):
        raise HTTPException(status_code=402, detail="Only paid videos can be saved. Unlock or buy this video first.")
    if doc.get("status") != "done":
        raise HTTPException(status_code=409, detail="The video isn't ready yet")
    if not cloudinary_store.video_saving_available():
        raise HTTPException(status_code=503, detail="Saving videos isn't available yet")
    path = RENDERS_DIR / f"{Path(render_id).name}.mp4"
    if not path.exists():
        raise HTTPException(status_code=410, detail="This video has expired and can't be saved")
    try:
        uploaded = await cloudinary_store.upload_video(path, f"{user.sub[:24]}-{render_id}")
    except RuntimeError as exc:
        await log_error("download", f"Cloudinary save failed: {exc}", severity="error", status_code=502, path="/renders/{render_id}/save", user=user, context={"renderId": render_id})
        raise HTTPException(status_code=502, detail="Saving failed. Please try again.") from exc
    record = {**uploaded, "savedAt": datetime.now(timezone.utc).isoformat()}
    await db.renders.update_one({"_id": render_id}, {"$set": {"saved": record}})
    return {"savedUrl": record["url"], "alreadySaved": False}


# ───────────────────────────── DreamWedds (partner API) ─────────────────────────────

@router.post("/integrations/dreamwedds/ai-renders", tags=["Renders"], summary="Queue an AI-planned video from a DreamWedds payload")
async def create_dreamwedds_ai_render(payload: Dict[str, Any], background: BackgroundTasks, request: Request, user: GoogleUser = Depends(require_render_user)):
    """Full-details AI video (up to 45 s) from a DreamWedds wedding payload.
    Free for the partner; the AI cost is logged per video. Send
    `{"mode": "quick"}` alongside the payload for a 30-second cut, or
    `{"mode": "story"}` for an AI Story: a 20-30 second video Claude designs
    from scratch (see ai/story_director.py). Story mode also reads `country`,
    `weddingTradition`, `websiteUrl`, `styleWish` and
    `storyPhotos: {couple, bride, groom}` (https links, or
    `{url, focusX, focusY, zoom}`)."""
    if not _is_api_client(user):
        raise HTTPException(status_code=403, detail="A partner API key is required")
    db = get_db()
    if not (await load_settings(db))["enabled"]:
        raise HTTPException(status_code=503, detail="AI videos are paused right now")
    try:
        inputs = dreamwedds_ai_inputs(payload)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if payload.get("mode") == "story":
        return await _story_and_render(db=db, payload=payload, user=user, background=background, request=request)
    mode = "quick" if payload.get("mode") == "quick" else "full"
    result = await _plan_and_render(db=db, inputs=inputs, mode=mode, source="dreamwedds", user=user, background=background, request=request, credit_cost=0, human_token=None, partner=user.name or user.api_client_id)
    result["weddingId"] = inputs.get("weddingId")
    return result


# ───────────────────────────── admin ─────────────────────────────

def _serialize_log(row: Dict[str, Any], render_status: Optional[str] = None) -> Dict[str, Any]:
    keys = ("created_at", "userId", "userEmail", "partner", "source", "mode", "audience", "plannedBy", "fallbackReason", "promptVersion",
            "model", "servedBy", "inputTokens", "outputTokens", "cacheReadTokens", "cacheWriteTokens", "costUsd", "latencyMs",
            "template", "durationInSeconds", "musicId", "note", "creditsCharged", "renderId", "unlockRenderId", "unlockCredits", "status", "error")
    out = {"id": row["_id"], **{k: row.get(k) for k in keys}}
    out["renderStatus"] = render_status
    out["plan"] = {k: (row.get("plan") or {}).get(k) for k in ("message", "events", "rationale")}
    review = row.get("review")
    if review:
        out["review"] = {
            "verdict": review.get("verdict"), "summary": review.get("summary"), "fixed": review.get("fixed"),
            "error": review.get("error"), "skippedReason": review.get("skippedReason"),
            "problems": [{k: p.get(k) for k in ("scene", "category", "severity", "detail")} for p in review.get("problems") or []][:12],
        }
    if row.get("mode") == "story":
        out["storyRepairs"] = len(row.get("storyIssues") or [])
        out["concept"] = ((row.get("plan") or {}).get("concept") or {}).get("title")
    return out


@router.get("/admin/ai/overview", tags=["Admin"])
async def admin_ai_overview(_: GoogleUser = Depends(require_admin_user)):
    db = get_db()
    settings = await load_settings(db)
    now = datetime.now(timezone.utc)
    rows = await db.ai_logs.find({"monthKey": month_key(now)}).to_list(100000)
    spend = round(sum(float(r.get("costUsd") or 0) for r in rows), 4)
    budget = float(settings["monthlyBudgetUsd"])
    pct = round(100 * spend / budget, 1) if budget else 0.0
    by = lambda key: {v: sum(1 for r in rows if r.get(key) == v) for v in sorted({r.get(key) for r in rows if r.get(key)})}  # noqa: E731
    cost_by_source = {}
    for r in rows:
        cost_by_source[r.get("source") or "unknown"] = round(cost_by_source.get(r.get("source") or "unknown", 0) + float(r.get("costUsd") or 0), 4)
    since = (now - timedelta(days=29)).strftime("%Y-%m-%d")
    recent = [r for r in await db.ai_logs.find({}).sort("created_at", -1).to_list(20000) if (r.get("dayKey") or "") >= since]
    daily: Dict[str, Dict[str, float]] = {}
    for r in recent:
        bucket = daily.setdefault(r["dayKey"], {"costUsd": 0.0, "videos": 0})
        bucket["costUsd"] = round(bucket["costUsd"] + float(r.get("costUsd") or 0), 4)
        bucket["videos"] += 1
    return {
        "configured": {"anthropic": anthropic_configured(), "cloudinary": cloudinary_store.configured()},
        "settings": settings,
        "month": month_key(now),
        "spendUsd": spend, "budgetUsd": budget, "budgetUsedPct": pct,
        "alert": bool(budget) and pct >= settings["alertThresholdPct"],
        "videos": len(rows), "avgCostUsd": round(spend / len(rows), 5) if rows else 0.0,
        "creditsCharged": sum(int(r.get("creditsCharged") or 0) for r in rows),
        "bySource": by("source"), "byMode": by("mode"), "byPlannedBy": by("plannedBy"), "costBySource": cost_by_source,
        "daily": [{"day": d, **v} for d, v in sorted(daily.items())],
    }


@router.get("/admin/ai/settings", tags=["Admin"])
async def admin_ai_settings(_: GoogleUser = Depends(require_admin_user)):
    return {"settings": await load_settings(get_db()), "defaults": DEFAULT_AI_SETTINGS, "models": ALLOWED_MODELS, "efforts": ALLOWED_EFFORTS, "storyEfforts": ALLOWED_STORY_EFFORTS, "prices": MODEL_PRICES_PER_MTOK}


@router.put("/admin/ai/settings", tags=["Admin"])
async def admin_update_ai_settings(values: Dict[str, Any], admin: GoogleUser = Depends(require_admin_user)):
    try:
        return {"settings": await save_settings(get_db(), values, admin.email)}
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


class PromptRequest(BaseModel):
    text: str
    note: str = ""


def _serialize_prompt(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {"id": doc.get("_id"), "version": doc.get("version"), "text": doc.get("text"), "note": doc.get("note"), "createdBy": doc.get("createdBy"), "created_at": doc.get("created_at")}


def _prompt_kind(kind: str) -> str:
    if kind not in ("director", "story"):
        raise HTTPException(status_code=400, detail="kind must be director or story")
    return kind


@router.get("/admin/ai/prompt", tags=["Admin"])
async def admin_ai_prompt(kind: str = "director", _: GoogleUser = Depends(require_admin_user)):
    """Prompt guidance and its versions. kind=director (template planner) or story (AI Story designer)."""
    db, kind = get_db(), _prompt_kind(kind)
    return {"kind": kind, "active": _serialize_prompt(await active_prompt(db, kind)), "versions": [_serialize_prompt(v) for v in await list_prompt_versions(db, kind=kind)], "default": default_guidance(kind)}


@router.put("/admin/ai/prompt", tags=["Admin"])
async def admin_save_ai_prompt(req: PromptRequest, kind: str = "director", admin: GoogleUser = Depends(require_admin_user)):
    try:
        return {"kind": kind, "active": _serialize_prompt(await save_prompt(get_db(), req.text, req.note, admin.email, _prompt_kind(kind)))}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/admin/ai/logs", tags=["Admin"])
async def admin_ai_logs(month: str = "", source: str = "", mode: str = "", q: str = "", limit: int = 50, offset: int = 0, _: GoogleUser = Depends(require_admin_user)):
    db = get_db()
    query: Dict[str, Any] = {"monthKey": month or month_key()}
    if source:
        query["source"] = source
    if mode:
        query["mode"] = mode
    rows = await db.ai_logs.find(query).sort("created_at", -1).to_list(100000)
    if q:
        needle = q.lower()
        rows = [r for r in rows if needle in (r.get("userEmail") or "").lower() or needle in (r.get("partner") or "").lower() or needle in (r.get("renderId") or "") or needle in (r.get("userId") or "")]
    limit = max(1, min(200, limit))
    page = rows[offset: offset + limit]
    statuses = {}
    for r in page:
        if r.get("renderId"):
            render = await db.renders.find_one({"_id": r["renderId"]}) or {}
            statuses[r["_id"]] = render.get("status")
    return {
        "total": len(rows),
        "totals": {"costUsd": round(sum(float(r.get("costUsd") or 0) for r in rows), 4), "creditsCharged": sum(int(r.get("creditsCharged") or 0) for r in rows)},
        "items": [_serialize_log(r, statuses.get(r["_id"])) for r in page],
    }


@router.get("/admin/ai/users", tags=["Admin"])
async def admin_ai_users(month: str = "", _: GoogleUser = Depends(require_admin_user)):
    db = get_db()
    rows = await db.ai_logs.find({"monthKey": month or month_key()}).to_list(100000)
    users: Dict[str, Dict[str, Any]] = {}
    for r in rows:
        key = r.get("userId") or "unknown"
        u = users.setdefault(key, {"userId": key, "label": r.get("userEmail") or r.get("partner") or key, "source": r.get("source"), "videos": 0, "quick": 0, "full": 0, "costUsd": 0.0, "creditsCharged": 0, "lastAt": None})
        u["videos"] += 1
        u[r.get("mode") or "quick"] = u.get(r.get("mode") or "quick", 0) + 1
        u["costUsd"] = round(u["costUsd"] + float(r.get("costUsd") or 0), 5)
        u["creditsCharged"] += int(r.get("creditsCharged") or 0)
        u["lastAt"] = max(u["lastAt"] or "", r.get("created_at") or "")
    return sorted(users.values(), key=lambda u: u["costUsd"], reverse=True)


class PromptTestRequest(BaseModel):
    mode: Literal["quick", "full"] = "full"
    country: str = "India"
    culture: str = "Hindu"


@router.post("/admin/ai/test", tags=["Admin"])
async def admin_ai_test(req: PromptTestRequest, admin: GoogleUser = Depends(require_admin_user)):
    """Plans (doesn't render) a sample video with the current prompt and settings,
    so admins can check guidance changes. Logged with source "admin-test"."""
    db = get_db()
    settings = await load_settings(db)
    audience = _audience(req.country, req.culture)
    catalog = await _catalog(db, audience)
    inputs = {
        "partnerOne": "Aisha", "partnerTwo": "Rohan", "eventDate": "June 12, 2027", "venue": {"name": "Umaid Bhawan Palace", "city": "Jodhpur"},
        "country": req.country, "culture": req.culture, "language": "", "photos": [],
        "events": [] if req.mode == "quick" else [
            {"name": "Mehendi ceremony", "date": "June 10, 2027", "time": "4:00 PM"},
            {"name": "Sangeet night", "date": "June 10, 2027", "time": "8:00 PM"},
            {"name": "Wedding ceremony", "date": "June 12, 2027", "time": "11:00 AM"},
            {"name": "Reception dinner", "date": "June 12, 2027", "time": "8:00 PM"},
        ],
    }
    prompt = await active_prompt(db)
    result = await plan_video(inputs, req.mode, catalog, await _music(), settings, prompt["text"], await _preferred_template(audience), use_ai=True)
    now = datetime.now(timezone.utc)
    await db.ai_logs.insert_one({
        "_id": uuid.uuid4().hex, "created_at": now.isoformat(), "monthKey": month_key(now), "dayKey": day_key(now),
        "userId": admin.sub, "userEmail": admin.email, "source": "admin-test", "mode": req.mode, "audience": audience,
        "plannedBy": result["status"], "fallbackReason": result.get("fallbackReason"), "promptVersion": prompt.get("version"),
        **result["usage"], "template": result["plan"]["template_id"], "durationInSeconds": result["plan"]["duration_seconds"],
        "plan": result["plan"], "creditsCharged": 0, "renderId": None, "status": "test",
    })
    return {"plannedBy": result["status"], "fallbackReason": result.get("fallbackReason"), "usage": result["usage"], "plan": result["plan"], "promptVersion": prompt.get("version")}


# ───────────────────────────── AI Story test set (quality gate) ─────────────────────────────
# Admin runs the sample weddings in ai/story_test_set.py through the real
# pipeline (design, review, fix, render) and rates each result. Runs live in
# ai_story_test_runs, one document per case in ai_story_test_results; the AI
# cost of every case is also logged in ai_logs (source "admin-test").

STORY_TEST_CONCURRENCY = 2
_active_story_runs: set = set()
_story_run_tasks: set = set()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _run_story_test_case(db, run_id: str, case: Dict[str, Any], admin: GoogleUser, gate: asyncio.Semaphore) -> None:
    result_id = f"{run_id}:{case['id']}"
    async with gate:
        await db.ai_story_test_results.update_one({"_id": result_id}, {"$set": {"status": "designing", "startedAt": _now()}})
        try:
            background = BackgroundTasks()
            request = Request({"type": "http", "method": "POST", "path": "/api/admin/ai/story-tests/runs", "headers": []})
            result = await _render_story(
                db=db, built=test_case_inputs(case), user=admin, background=background, request=request,
                source="admin-test", partner=None, extra_log={"testRunId": run_id, "testCaseId": case["id"]})
            log = await db.ai_logs.find_one({"_id": result["aiLogId"]}) or {}
            await db.ai_story_test_results.update_one({"_id": result_id}, {"$set": {
                "status": "rendering", "logId": result["aiLogId"], "renderId": result["jobId"], "plannedBy": result["plannedBy"],
                "concept": (result["plan"].get("concept") or {}), "scenes": result["plan"].get("scenes"),
                "durationInSeconds": result["plan"].get("duration_seconds"), "repairs": result["plan"].get("repairs"),
                "issues": (log.get("storyIssues") or [])[:30], "review": log.get("review"),
                "fallbackReason": log.get("fallbackReason"), "costUsd": float(log.get("costUsd") or 0),
                "latencyMs": int(log.get("latencyMs") or 0), "musicId": result["plan"].get("music_id"),
            }})
            await background()  # the render job, polled to the end
            render = await db.renders.find_one({"_id": result["jobId"]}) or {}
            done = render.get("status") == "done"
        except Exception as exc:  # one broken case never stops the run
            logger.exception("AI Story test case %s failed", case["id"])
            await db.ai_story_test_results.update_one({"_id": result_id}, {"$set": {"status": "failed", "error": str(getattr(exc, "detail", exc))[:300], "finishedAt": _now()}})
            return
        await db.ai_story_test_results.update_one({"_id": result_id}, {"$set": {
            "status": "done" if done else "failed", "error": None if done else (render.get("error") or "The render failed"), "finishedAt": _now()}})


async def _run_story_tests(db, run_id: str, cases: List[Dict[str, Any]], admin: GoogleUser) -> None:
    _active_story_runs.add(run_id)
    try:
        gate = asyncio.Semaphore(STORY_TEST_CONCURRENCY)
        await asyncio.gather(*(_run_story_test_case(db, run_id, case, admin, gate) for case in cases))
    finally:
        _active_story_runs.discard(run_id)
        rows = await db.ai_story_test_results.find({"runId": run_id}).to_list(200)
        await db.ai_story_test_runs.update_one({"_id": run_id}, {"$set": {
            "status": "done", "finishedAt": _now(), "costUsd": round(sum(float(r.get("costUsd") or 0) for r in rows), 4)}})


def _serialize_story_result(row: Dict[str, Any], render: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    review = row.get("review") or None
    return {
        "id": row["_id"], "caseId": row["caseId"], "label": row.get("label"), "status": row.get("status"), "error": row.get("error"),
        "plannedBy": row.get("plannedBy"), "fallbackReason": row.get("fallbackReason"), "concept": row.get("concept") or {},
        "scenes": row.get("scenes") or [], "durationInSeconds": row.get("durationInSeconds"), "repairs": row.get("repairs"),
        "issues": row.get("issues") or [], "costUsd": row.get("costUsd"), "latencyMs": row.get("latencyMs"), "musicId": row.get("musicId"),
        "review": {k: review.get(k) for k in ("verdict", "summary", "problems", "fixed", "error", "skippedReason")} if review else None,
        "renderId": row.get("renderId"), "renderStatus": (render or {}).get("status"), "renderProgress": (render or {}).get("progress"),
        "videoUrl": f"/api/renders/{row['renderId']}/video.mp4" if (render or {}).get("status") == "done" else None,
        "rating": row.get("rating"), "note": row.get("note") or "", "ratedBy": row.get("ratedBy"),
    }


async def _serialize_story_run(db, run: Dict[str, Any], with_results: bool) -> Dict[str, Any]:
    rows = await db.ai_story_test_results.find({"runId": run["_id"]}).to_list(200)
    status = run.get("status")
    if status == "running" and run["_id"] not in _active_story_runs:
        status = "interrupted"  # the server restarted while it ran
    order = {case["id"]: i for i, case in enumerate(STORY_TEST_CASES)}
    rows.sort(key=lambda r: order.get(r.get("caseId"), 999))
    out = {
        "id": run["_id"], "created_at": run.get("created_at"), "createdBy": run.get("createdBy"), "status": status,
        "finishedAt": run.get("finishedAt"), "cases": len(rows),
        "costUsd": round(sum(float(r.get("costUsd") or 0) for r in rows), 4),
        "counts": {key: sum(1 for r in rows if r.get("status") == key) for key in ("queued", "designing", "rendering", "done", "failed")},
        "ratings": {key: sum(1 for r in rows if r.get("rating") == key) for key in ("good", "needs-work")},
        "reviews": {key: sum(1 for r in rows if ((r.get("review") or {}).get("verdict")) == key) for key in ("approve", "revise", "skipped")},
        "fixed": sum(1 for r in rows if (r.get("review") or {}).get("fixed")),
    }
    if with_results:
        results = []
        for row in rows:
            render = await db.renders.find_one({"_id": row["renderId"]}) if row.get("renderId") else None
            results.append(_serialize_story_result(row, render))
        out["results"] = results
    return out


class StoryTestRunRequest(BaseModel):
    caseIds: List[str] = Field(default_factory=list, max_length=40)


class StoryTestRating(BaseModel):
    rating: Literal["good", "needs-work", ""] = ""
    note: str = Field("", max_length=500)


@router.get("/admin/ai/story-tests", tags=["Admin"])
async def admin_story_tests(_: GoogleUser = Depends(require_admin_user)):
    """The AI Story test set and the latest runs."""
    db = get_db()
    runs = await db.ai_story_test_runs.find({}).sort("created_at", -1).to_list(15)
    return {
        "cases": [case_summary(case) for case in STORY_TEST_CASES],
        "runs": [await _serialize_story_run(db, run, with_results=False) for run in runs],
        "concurrency": STORY_TEST_CONCURRENCY,
    }


@router.post("/admin/ai/story-tests/runs", tags=["Admin"])
async def admin_start_story_tests(req: StoryTestRunRequest, admin: GoogleUser = Depends(require_admin_user)):
    """Runs the chosen cases (all when none are chosen) through design, review,
    fix and render in the background. Uses real AI and render time."""
    if _active_story_runs:
        raise HTTPException(status_code=409, detail="A test run is already in progress")
    unknown = [case_id for case_id in req.caseIds if not find_case(case_id)]
    if unknown:
        raise HTTPException(status_code=400, detail=f"Unknown test cases: {', '.join(unknown)}")
    cases = [find_case(case_id) for case_id in dict.fromkeys(req.caseIds)] if req.caseIds else list(STORY_TEST_CASES)
    db = get_db()
    run_id = uuid.uuid4().hex[:12]
    await db.ai_story_test_runs.insert_one({"_id": run_id, "created_at": _now(), "createdBy": admin.email, "status": "running", "caseIds": [c["id"] for c in cases]})
    for case in cases:
        await db.ai_story_test_results.insert_one({"_id": f"{run_id}:{case['id']}", "runId": run_id, "caseId": case["id"], "label": case["label"], "status": "queued"})
    task = asyncio.create_task(_run_story_tests(db, run_id, cases, admin))
    _story_run_tasks.add(task)
    task.add_done_callback(_story_run_tasks.discard)
    run = await db.ai_story_test_runs.find_one({"_id": run_id})
    return await _serialize_story_run(db, run, with_results=True)


@router.get("/admin/ai/story-tests/runs/{run_id}", tags=["Admin"])
async def admin_story_test_run(run_id: str, _: GoogleUser = Depends(require_admin_user)):
    db = get_db()
    run = await db.ai_story_test_runs.find_one({"_id": run_id})
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    return await _serialize_story_run(db, run, with_results=True)


@router.put("/admin/ai/story-tests/results/{result_id}/rating", tags=["Admin"])
async def admin_rate_story_test(result_id: str, req: StoryTestRating, admin: GoogleUser = Depends(require_admin_user)):
    db = get_db()
    row = await db.ai_story_test_results.find_one({"_id": result_id})
    if not row:
        raise HTTPException(status_code=404, detail="Test result not found")
    await db.ai_story_test_results.update_one({"_id": result_id}, {"$set": {
        "rating": req.rating or None, "note": req.note.strip(), "ratedBy": admin.email, "ratedAt": _now()}})
    return _serialize_story_result(await db.ai_story_test_results.find_one({"_id": result_id}))
