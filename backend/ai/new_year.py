"""New Year AI video (website only, vertical 9:16): the user's photo becomes
a short film in which "2026" explodes into a blazing "2027".

1. POST /new-year-videos           photo -> start and end pictures. Free
                                   to the user, limited per day.
2. POST /new-year-videos/{id}/animate   the user approved the pictures: credits are
                                   held, they are animated, and the regular
                                   renderer adds greeting, music and the seal.
Credits are captured when the finished video is ready and released on any failure.

Two options (TIERS). The price sits close to what the AI costs, so only bought
credits count here: welcome credits can't pay for these videos.

Runway makes both the pictures and the animation. Off until RUNWAYML_API_SECRET is set. Spend is capped by
NEW_YEAR_MONTHLY_BUDGET_USD, separately from the AI director's budget.
"""
from __future__ import annotations

import asyncio
import base64
import io
import logging
import math
import os
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Awaitable, Callable, Dict, List, Literal, Optional

import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field

from billing import wallet
from billing.db import get_db
from server import (
    INTERNAL_BASE_URL, PAID_VIDEO_FPS, UPLOADS_DIR, Couple, GoogleUser, RenderRequest,
    _create_render, _verify_human_pass, log_error, require_admin_user, require_registered_user,
)

router = APIRouter(prefix="/api/new-year-videos", tags=["New Year videos"])
logger = logging.getLogger(__name__)

TEMPLATE_ID = "new-year-2027"
HOLD_SECONDS = 2  # after the clip, its last picture is held under the greeting
# 1 credit is sold for Rs 10 / $0.20. Provider prices checked 2026-12-28.
TIERS: Dict[str, Dict[str, Any]] = {
    "standard": {
        "credits": 7, "clipSeconds": 5, "resolution": "480p", "renderScale": 0.45,  # 486x864: both sides must be even
        "videoModel": "h3_max", "videoOptions": {"resolution": "480p"}, "videoCostUsd": 0.05 * 5, "clipMinutes": 1.5,
        "imageRatio": "756:1344", "imageCostUsd": 0.04,
    },
    "premium": {
        "credits": 20, "clipSeconds": 14, "shades": True, "resolution": "720p", "renderScale": 720 / 1080,
        "videoModel": "h3_max", "videoOptions": {"resolution": "768p"}, "videoCostUsd": 0.08 * 14, "clipMinutes": 2,
        "imageRatio": "756:1344", "imageCostUsd": 0.04,
    },
}
OLD_CREDITS = {"standard": 5, "premium": 15}  # videos from before the price was saved with them
MAX_PICTURE_TRIES = 3  # per video
MAX_VIDEOS_STARTED_PER_DAY = 3  # pictures cost money before any credits are taken
# Running jobs refresh updated_at every HEARTBEAT_SECONDS, so an older one was lost in a restart.
HEARTBEAT_SECONDS = 30
STALE_AFTER = timedelta(minutes=4)
MAX_WAIT_MINUTES = 60  # with a longer line than this, new videos are refused before charging

IMAGE_MODEL = os.environ.get("NEW_YEAR_IMAGE_MODEL", "nano_banana_3")
RUNWAY_URL = "https://api.dev.runwayml.com/v1"
RUNWAY_TIMEOUT_SECONDS = 15 * 60  # once Runway has started the task
QUEUE_TIMEOUT_SECONDS = 2 * 60 * 60  # including the wait for its turn
POLL_SECONDS = 6
# Every render needs a library track, but this template plays its own (new-year/celebration.mp3).
DEFAULT_MUSIC = "romantic-adventure"
HOLD_PREFIX = "new-year-"  # wallet holds made by this feature

OUTFITS = {
    "keep": "Keep exactly the clothes they wear in the photo; extend them naturally if the photo is cropped.",
    "indian": "Dress them in elegant, modest festive Indian formal wear that suits them, such as a silk saree or an embroidered kurta or sherwani.",
    "western": "Dress them in elegant, modest formal evening wear that suits them, such as a tailored suit or a floor-length gown with sleeves.",
}
SCENE = (
    "Photorealistic cinematic vertical 9:16 night photograph. The adult from the supplied photo stands centred, "
    "full length, facing the camera with a calm, confident expression, on a wide open plaza of cracked concrete. "
    "Preserve their face, age, skin tone, hair, body shape and any glasses or head covering exactly. "
)
START_PROMPT = SCENE + (
    'Far behind them stand giant three-dimensional brushed-gold numerals reading exactly "2026", wide across the frame, '
    "all four digits complete and readable above and around the person's head. Deep blue-black sky, distant city lights, soft "
    "moonlit teal light. In one hand, at waist height, they hold a small glowing sparkler that lights their "
    "clothes warmly. {outfit} One person only. No other text, no logos, no watermark, no interface elements."
)
END_PROMPT = (
    "Edit this picture and keep the same person, face, clothes, location, camera and framing of the numerals. It is a "
    "few seconds later and the person has walked several steps towards the camera, away from the numerals: they are now "
    "much closer, seen from the knees up, caught in mid stride, centred, looking into the camera with a calm, confident "
    'half smile. Behind them the giant numerals, unchanged in size and position, now read exactly "2027", outlined in '
    "blazing orange fire with glowing embers; every digit can still be recognised around the person. Dark smoke drifts "
    "high in the sky, sparks float in the air and warm orange light falls on the ground and the edges of the person. "
    "Their hands are empty. No other text, no logos, no watermark."
)
MOTION_PROMPT = (
    "One continuous cinematic shot, locked camera, no cuts. The person throws the small sparkler over their shoulder and "
    "at once walks slowly and calmly forwards, straight towards the camera, away from the giant golden numerals, never "
    "looking back. Every step brings them closer, so they steadily grow larger in the frame and never move backwards. The "
    "sparkler arcs through the night sky and lands behind the numerals. An enormous festive fireball erupts far behind "
    "them and blasts the last digit, the 6, away into sparks, leaving an empty gap. Then a giant golden digit 7 drops "
    "straight down out of the sky into that gap and slams onto the ground with a heavy impact, a ring of dust and a burst "
    "of sparks, and all the numerals catch fire. The person keeps walking towards the camera, unharmed and "
    "confident, clothes moving in the warm wind. The face stays the same throughout. Realistic motion."
)

# Premium only: after the 7 lands the person stops and puts on sunglasses with a movie hero's flick.
SHADES_START = (
    " The sparkler is in the hand on the right side of the picture. The hand on the left side of the picture hangs relaxed and "
    "holds a pair of folded black sunglasses, clearly visible. They wear no "
    "sunglasses on their face or head."
)
SHADES_END = (
    " The person has now stopped walking and stands still in a powerful hero pose, chin slightly raised, wearing the black "
    "sunglasses from their hand (instead of any other glasses). The hand on the left side of the picture, the same one that held "
    "them, is raised and just leaving the sunglasses at the temple; the other hand hangs empty at their side. The orange fire glints in the lenses. Their nose, mouth, jaw and hair are unchanged."
)
SHADES_MOTION = (
    "One continuous cinematic shot, locked camera, no cuts. First the person throws the small sparkler over their shoulder "
    "and walks calmly forwards, straight towards the camera, away from the giant golden numerals, never looking back. Every "
    "step brings them closer; they never move backwards. The sparkler lands behind the numerals and an enormous festive "
    "fireball erupts far behind them, blasting the last digit, the 6, away into sparks and leaving an empty gap. Then a giant "
    "golden digit 7 drops straight down out of the sky into that gap and slams onto the ground with a ring of dust and "
    "sparks, and all the numerals catch fire, while the person keeps walking. In the last five seconds the person stops close "
    "to the camera and stands tall, raises the folded black sunglasses in the same hand that has held them all along, flicks them open with a quick stylish twirl of the "
    "fingers and slides them onto their face in one smooth, swaggering move, then holds still with a confident half smile. "
    "There is only one pair of sunglasses. The face stays the same throughout. Realistic motion."
)


def _prompts(tier: str) -> Dict[str, str]:
    if not TIERS[tier].get("shades"):
        return {"start": START_PROMPT, "end": END_PROMPT, "motion": MOTION_PROMPT}
    return {
        "start": START_PROMPT + SHADES_START, "motion": SHADES_MOTION,
        "end": END_PROMPT.replace(", caught in mid stride", "").replace(" Their hands are empty.", "") + SHADES_END,
    }


class ProviderError(Exception):
    """`message` is safe to show the user; the exception text is for our logs."""

    def __init__(self, detail: str, message: str = "The AI service couldn't make this one. Please try again.", retryable: bool = False):
        super().__init__(detail)
        self.message = message
        self.retryable = retryable


FULLY_BOOKED = "New Year videos are fully booked right now. Please try again in a few hours."
PHOTO_REJECTED = "The AI service couldn't use this photo. Try a clear, front-facing photo of one adult."


class NewYearRequest(BaseModel):
    photoUrl: str = Field(pattern=r"^/api/uploads/[A-Za-z0-9]+\.(jpg|jpeg|png|webp)$")
    tier: Literal["standard", "premium"] = "standard"
    outfit: Literal["keep", "indian", "western"] = "keep"
    # Shown at the bottom; "Happy New Year" itself always drops in above the 2027.
    greeting: str = Field(default="This Is Going to Be My Year", min_length=1, max_length=60)
    name: str = Field(default="", max_length=40)
    # The person in the photo is an adult who agreed to it.
    consent: bool = False
    humanToken: Optional[str] = None


def _key() -> str:
    return os.environ.get("RUNWAYML_API_SECRET", "").strip()


def _enabled() -> bool:
    return bool(_key())


def _budget() -> float:
    return float(os.environ.get("NEW_YEAR_MONTHLY_BUDGET_USD", "100") or 0)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _jpeg(data: bytes, size: Optional[tuple] = None) -> bytes:
    """Upright RGB JPEG; exactly `size` when given, otherwise at most 2048px."""
    # Imported here so an environment without Pillow can still start the server.
    from PIL import Image, ImageOps

    image = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    if size:
        image = ImageOps.fit(image, size, Image.LANCZOS)
    else:
        image.thumbnail((2048, 2048), Image.LANCZOS)
    out = io.BytesIO()
    image.save(out, "JPEG", quality=90)
    return out.getvalue()


def _upload_path(url: str) -> Path:
    return UPLOADS_DIR / Path(url).name


def _store(data: bytes, extension: str) -> str:
    name = f"{uuid.uuid4().hex}.{extension}"
    (UPLOADS_DIR / name).write_bytes(data)
    return f"/api/uploads/{name}"


# ───────────────────────────── providers ─────────────────────────────

def _headers() -> Dict[str, str]:
    return {"Authorization": f"Bearer {_key()}", "X-Runway-Version": "2024-11-06"}


async def _runway(path: str, body: Dict[str, Any], task_id: Optional[str] = None, on_task: Optional[Callable[[str], Awaitable[None]]] = None) -> bytes:
    """Start a Runway task (or pick up `task_id`), wait for it, and return the file it made.

    Runway runs a few tasks at a time and keeps the rest THROTTLED, in order.
    That waiting doesn't count towards the time a task gets to finish."""
    clock = asyncio.get_running_loop().time
    async with httpx.AsyncClient(timeout=60) as client:
        if not task_id:
            response = await client.post(f"{RUNWAY_URL}/{path}", headers=_headers(), json=body)
            if response.status_code == 429:
                raise ProviderError(f"Runway daily limit: {response.text[:500]}", FULLY_BOOKED)
            if response.status_code != 200:
                raise ProviderError(f"Runway {response.status_code}: {response.text[:500]}")
            task_id = response.json()["id"]
            if on_task:
                await on_task(task_id)
        give_up, deadline = clock() + QUEUE_TIMEOUT_SECONDS, clock() + RUNWAY_TIMEOUT_SECONDS
        while clock() < min(give_up, deadline):
            await asyncio.sleep(POLL_SECONDS)
            try:
                response = await client.get(f"{RUNWAY_URL}/tasks/{task_id}", headers=_headers())
                if response.status_code == 404:
                    raise ProviderError(f"Runway task {task_id} no longer exists", retryable=True)
                response.raise_for_status()
            except httpx.HTTPError:
                continue  # the task is still running at Runway; keep polling until the deadline
            task = response.json()
            if task["status"] == "THROTTLED":
                deadline = clock() + RUNWAY_TIMEOUT_SECONDS
            if task["status"] == "SUCCEEDED":
                # Sent without our key: the file is on another host.
                file = await client.get(task["output"][0], timeout=180, follow_redirects=True)
                file.raise_for_status()
                return file.content
            if task["status"] in ("FAILED", "CANCELLED"):
                code = str(task.get("failureCode") or "")
                rejected = "SAFETY" in code
                raise ProviderError(
                    f"Runway task {task_id} {task['status']} {code}: {task.get('failure')}",
                    PHOTO_REJECTED if rejected else "The AI service couldn't make this one. Please try again.",
                    retryable=not rejected and (not code or code.startswith("INTERNAL")),
                )
        # Nobody will collect it now, so stop it (Runway refunds tasks that hadn't started).
        try:
            await client.delete(f"{RUNWAY_URL}/tasks/{task_id}", headers=_headers())
        except httpx.HTTPError:
            logger.warning("new_year: could not cancel Runway task %s", task_id)
    raise ProviderError(f"Runway task {task_id} timed out", "This took too long. Please try again.")


_limits_cache: Dict[str, Any] = {"at": 0.0, "data": None}


async def runway_limits() -> Dict[str, Any]:
    """Our Runway balance and per-model limits, at most a minute old; {} if unknown."""
    now = time.monotonic()
    if not _limits_cache["data"] or now - _limits_cache["at"] > 60:
        try:
            async with httpx.AsyncClient(timeout=15) as client:
                response = await client.get(f"{RUNWAY_URL}/organization", headers=_headers())
                response.raise_for_status()
            _limits_cache.update(at=now, data=response.json())
        except (httpx.HTTPError, ValueError):
            logger.warning("new_year: Runway limits unavailable", exc_info=True)
            return {}
    return _limits_cache["data"]


def _data_uri(jpeg: bytes) -> str:
    return "data:image/jpeg;base64," + base64.b64encode(jpeg).decode()


async def generate_picture(prompt: str, source: bytes, tier: str) -> bytes:
    """One picture from a prompt and a source picture, as a 1080x1920 JPEG."""
    return _jpeg(await _runway("text_to_image", {
        "model": IMAGE_MODEL, "promptText": prompt, "ratio": TIERS[tier]["imageRatio"],
        "referenceImages": [{"uri": _data_uri(source)}],
    }), (1080, 1920))


async def animate_pictures(start: bytes, end: bytes, tier: str, task_id: Optional[str] = None, on_task=None) -> bytes:
    """The start picture animated into the end picture, as MP4 bytes."""
    return await _runway("image_to_video", {
        "model": TIERS[tier]["videoModel"], **TIERS[tier]["videoOptions"],
        "promptText": _prompts(tier)["motion"], "duration": TIERS[tier]["clipSeconds"],
        "promptImage": [{"uri": _data_uri(start), "position": "first"}, {"uri": _data_uri(end), "position": "last"}],
    }, task_id, on_task)


# ───────────────────────────── jobs ─────────────────────────────

async def _set(db, video_id: str, **values) -> None:
    await db.new_year_videos.update_one({"_id": video_id}, {"$set": {**values, "updated_at": _now()}})


async def _spend(db, video_id: str, usd: float) -> None:
    await db.new_year_videos.update_one({"_id": video_id}, {"$inc": {"costUsd": usd}})


async def _month_spend(db) -> float:
    start = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
    rows = await db.new_year_videos.find({"created_at": {"$gte": start}}).to_list(100_000)
    return sum(float(row.get("costUsd") or 0) for row in rows)


async def _failure(stage: str, video_id: str, exc: Exception) -> str:
    logger.exception("new_year.%s failed id=%s", stage, video_id)
    await log_error("rendering", f"New Year video: {stage} failed", detail=str(exc)[:2000], path=f"/api/new-year-videos/{video_id}")
    return exc.message if isinstance(exc, ProviderError) else "Something went wrong. Please try again."


@asynccontextmanager
async def _heartbeat(db, video_id: str):
    async def beat():
        while True:
            await asyncio.sleep(HEARTBEAT_SECONDS)
            try:
                await _set(db, video_id)
            except Exception:  # noqa: BLE001 - one missed beat is harmless
                logger.warning("new_year: heartbeat failed id=%s", video_id, exc_info=True)
    task = asyncio.create_task(beat())
    try:
        yield
    finally:
        task.cancel()


async def _make_pictures(db, doc: Dict[str, Any]) -> None:
    video_id, tier = doc["_id"], TIERS[doc["tier"]]
    try:
        async with _heartbeat(db, video_id):
            photo = _jpeg(_upload_path(doc["photoUrl"]).read_bytes())
            start = await generate_picture(_prompts(doc["tier"])["start"].format(outfit=OUTFITS[doc["outfit"]]), photo, doc["tier"])
            await _spend(db, video_id, tier["imageCostUsd"])
            end = await generate_picture(_prompts(doc["tier"])["end"], start, doc["tier"])
            await _spend(db, video_id, tier["imageCostUsd"])
        await _set(db, video_id, status="ready", startUrl=_store(start, "jpg"), endUrl=_store(end, "jpg"), clipUrl=None, taskId=None, error=None)
    except Exception as exc:  # noqa: BLE001 - a background job must always leave a final status
        # Earlier pictures (if any) stay usable.
        await _set(db, video_id, status="ready" if doc.get("startUrl") else "failed", error=await _failure("pictures", video_id, exc))


async def _clip(db, doc: Dict[str, Any]) -> str:
    """The animated clip's URL. Survives a restart: the finished clip, or the
    Runway task already paid for, is picked up again on the next try."""
    if doc.get("clipUrl"):
        return doc["clipUrl"]
    video_id = doc["_id"]
    start, end = (_upload_path(doc[key]).read_bytes() for key in ("startUrl", "endUrl"))
    task_id = doc.get("taskId")
    for last_try in (False, True):
        try:
            clip = await animate_pictures(start, end, doc["tier"], task_id, lambda new_id: _set(db, video_id, taskId=new_id))
            break
        except ProviderError as exc:
            task_id = None
            await _set(db, video_id, taskId=None)
            if last_try or not exc.retryable:
                raise
            logger.warning("new_year.animate retrying id=%s: %s", video_id, exc)
    await _spend(db, video_id, TIERS[doc["tier"]]["videoCostUsd"])
    return _store(clip, "mp4")


async def _make_video(db, doc: Dict[str, Any], hold_ref: str, user: GoogleUser, request: Request) -> None:
    async with _heartbeat(db, doc["_id"]):
        await _run_video(db, doc, hold_ref, user, request)


async def _run_video(db, doc: Dict[str, Any], hold_ref: str, user: GoogleUser, request: Request) -> None:
    video_id, tier = doc["_id"], TIERS[doc["tier"]]
    error = "Something went wrong. Please try again."
    render_id = None
    done = False
    try:
        clip_url = await _clip(db, doc)
        await _set(db, video_id, status="finishing", clipUrl=clip_url, taskId=None)

        jobs = BackgroundTasks()
        job = await _create_render(
            RenderRequest(
                template=TEMPLATE_ID, category="New Year", couple=Couple(partnerOne=doc["name"] or "New Year", partnerTwo="2027"),
                musicId=DEFAULT_MUSIC, durationInSeconds=tier["clipSeconds"] + HOLD_SECONDS,
                fields={
                    "clipUrl": f"{INTERNAL_BASE_URL}{clip_url}", "endUrl": f"{INTERNAL_BASE_URL}{doc['endUrl']}",
                    "clipSeconds": tier["clipSeconds"], "greeting": doc["greeting"], "name": doc["name"],
                },
            ),
            jobs, request, user,
            # Credits are held and settled here, because animation is paid for before the render exists.
            credit_override=0, skip_human_check=True, any_duration=True,
            extra_doc={"creditCost": tier["credits"], "paid": True, "isPremium": True, "isPublic": False, "fps": PAID_VIDEO_FPS, "newYearVideoId": video_id},
            extra_payload={"fps": PAID_VIDEO_FPS, "qualityProfile": {"crf": 17, "jpegQuality": 95, "scale": tier["renderScale"]}},
        )
        render_id = job["jobId"]
        await _set(db, video_id, renderId=render_id)
        await jobs()
        render = await db.renders.find_one({"_id": render_id}) or {}
        if render.get("status") != "done":
            raise RuntimeError(f"Final render {render_id} ended as {render.get('status')}: {render.get('error')}")
        done = True
    except Exception as exc:  # noqa: BLE001 - a background job must always settle the credits
        error = await _failure("video", video_id, exc)
    finally:
        await (wallet.capture if done else wallet.release)(db, user.sub, hold_ref)
        await _set(db, video_id, **({"status": "done", "error": None} if done else {"status": "ready", "error": error}))


# ───────────────────────────── endpoints ─────────────────────────────

async def _line(db, tier: str, since: Optional[str] = None) -> Dict[str, int]:
    """Videos ahead in line (all of them, or those approved before `since`) and the likely wait."""
    alive = (datetime.now(timezone.utc) - STALE_AFTER).isoformat()
    rows = await db.new_year_videos.find({"status": "animating", "updated_at": {"$gte": alive}}).to_list(10_000)
    # Runway runs a fixed number per model at once, so tiers with the same model share a line.
    same_line = {key for key, t in TIERS.items() if t["videoModel"] == TIERS[tier]["videoModel"]}
    ahead = sum(row["tier"] in same_line and (since is None or row["approvedAt"] < since) for row in rows)
    model = (((await runway_limits()).get("tier") or {}).get("models") or {}).get(TIERS[tier]["videoModel"]) or {}
    parallel = max(1, int(model.get("maxConcurrentGenerations") or 1))
    # One more minute for the final render.
    return {"ahead": max(0, ahead - parallel + 1), "waitMinutes": math.ceil((ahead // parallel + 1) * TIERS[tier]["clipMinutes"] + 1)}


async def _view(db, doc: Dict[str, Any]) -> Dict[str, Any]:
    line = await _line(db, doc["tier"], doc.get("approvedAt") if doc["status"] == "animating" else None) if doc["status"] in ("ready", "animating") else {}
    return {**_public(doc), **line}


def _public(doc: Dict[str, Any]) -> Dict[str, Any]:
    render_id = doc.get("renderId") if doc["status"] == "done" else None
    return {
        "id": doc["_id"], "status": doc["status"], "error": doc.get("error"), "greeting": doc["greeting"], "name": doc["name"],
        "startUrl": doc.get("startUrl"), "endUrl": doc.get("endUrl"), "tier": doc["tier"], "credits": TIERS[doc["tier"]]["credits"],
        "pictureTriesLeft": max(0, MAX_PICTURE_TRIES - doc["pictureTries"]),
        "renderId": render_id, "videoUrl": f"/api/renders/{render_id}/video.mp4" if render_id else None,
    }


async def _load(db, video_id: str, user: GoogleUser) -> Dict[str, Any]:
    doc = await db.new_year_videos.find_one({"_id": video_id})
    if not doc or doc["userId"] != user.sub:
        raise HTTPException(status_code=404, detail="Video not found")
    # A server restart loses background jobs: give the credits back and let the user retry.
    if doc["status"] in ("pictures", "animating", "finishing") and datetime.fromisoformat(doc["updated_at"]) < datetime.now(timezone.utc) - STALE_AFTER:
        if doc.get("holdRef"):
            await wallet.release(db, user.sub, doc["holdRef"])
        await _set(db, video_id, status="ready" if doc.get("startUrl") else "failed", error="This was interrupted. Please try again.")
        doc = await db.new_year_videos.find_one({"_id": video_id})
    return doc


async def _require_available(db, tier_id: str, pictures: bool, video: bool, resuming: bool = False) -> None:
    """Refuse, before anything is charged, what we already know can't be finished."""
    tier = TIERS[tier_id]
    cost = 2 * tier["imageCostUsd"] * pictures + tier["videoCostUsd"] * video
    if not _enabled() or await _month_spend(db) + (0 if resuming else cost) > _budget():
        raise HTTPException(status_code=503, detail="New Year videos aren't available right now. Please try again later.")
    if resuming:
        return  # Runway has been paid already
    limits = await runway_limits()
    problem = None
    if limits.get("creditBalance") is not None and limits["creditBalance"] < cost * 100:
        problem = f"Runway balance too low: {limits['creditBalance']} credits"
    for model, count in ((IMAGE_MODEL, 2 * pictures), (tier["videoModel"], int(video))):
        most = (((limits.get("tier") or {}).get("models") or {}).get(model) or {}).get("maxDailyGenerations")
        used = (((limits.get("usage") or {}).get("models") or {}).get(model) or {}).get("dailyGenerations") or 0
        if count and most is not None and used + count > most:
            problem = f"Runway daily limit reached for {model}: {used} of {most}"
    if problem:
        await log_error("rendering", f"New Year videos refused: {problem}", severity="error", status_code=503, path="/api/new-year-videos")
        raise HTTPException(status_code=503, detail=FULLY_BOOKED)
    if video and (await _line(db, tier_id))["waitMinutes"] > MAX_WAIT_MINUTES:
        raise HTTPException(status_code=503, detail="We're very busy right now, with a wait of over an hour. Please try again later.")


async def _bought_credits_left(db, user_id: str) -> int:
    """Credits bought (or given by an admin), minus those already used here.
    Can be negative only while two requests race; see animate()."""
    left = 0
    for entry in await db.wallet_transactions.find({"userId": user_id}).to_list(100_000):
        if entry["type"] in ("topup", "admin"):
            left += entry["amount"]
        elif entry["type"] == "hold" and entry["status"] != "released" and str(entry["refId"]).startswith(HOLD_PREFIX):
            left += entry["amount"]  # negative
    return left


def _needs_credits(required: int, available: int) -> HTTPException:
    return HTTPException(status_code=402, detail={
        "message": f"This offer costs {required} bought credits; free welcome credits can't be used.",
        "required": required, "balance": max(0, available),
    })


async def _require_credits(db, user: GoogleUser, required: int) -> None:
    balance = int((await wallet.get_wallet(db, user.sub)).get("balance", 0))
    available = min(balance, await _bought_credits_left(db, user.sub))
    if available < required:
        raise _needs_credits(required, available)


@router.get("/info", summary="Price and availability (public)")
async def info():
    return {"enabled": _enabled(), "tiers": [
        {"id": key, "credits": tier["credits"], "seconds": tier["clipSeconds"] + HOLD_SECONDS, "resolution": tier["resolution"]}
        for key, tier in TIERS.items()
    ]}


@router.get("/admin/costs", summary="What these videos cost in AI (admin)", tags=["Admin"])
async def admin_costs(month: str = Query("", pattern=r"^(\d{4}-\d{2})?$"), limit: int = Query(25, ge=1, le=200), offset: int = Query(0, ge=0), _: GoogleUser = Depends(require_admin_user)):
    """Costs are our own count at Runway's list prices, by the month a video was started (UTC)."""
    db = get_db()
    month = month or _now()[:7]
    rows = await db.new_year_videos.find({"created_at": {"$gte": month}}).sort("created_at", -1).to_list(100_000)
    rows = [row for row in rows if row["created_at"].startswith(month)]
    cost = lambda some: round(sum(float(row.get("costUsd") or 0) for row in some), 4)  # noqa: E731
    credits = lambda some: sum(row.get("credits") or OLD_CREDITS[row["tier"]] for row in some if row["status"] == "done")  # noqa: E731
    done = [row for row in rows if row["status"] == "done"]
    alive = (datetime.now(timezone.utc) - STALE_AFTER).isoformat()

    items = []
    for row in rows[offset:offset + limit]:
        user = await db.users.find_one({"_id": row["userId"]}) or {}
        lost = row["status"] in ("pictures", "animating", "finishing") and row["updated_at"] < alive
        items.append({
            "id": row["_id"], "created_at": row["created_at"], "user": user.get("email") or row["userId"], "tier": row["tier"],
            "status": "interrupted" if lost else row["status"], "error": row.get("error"), "pictureTries": row["pictureTries"],
            "costUsd": cost([row]), "credits": credits([row]), "renderId": row.get("renderId"),
        })
    balance = (await runway_limits()).get("creditBalance") if _key() else None
    return {
        "enabled": _enabled(), "month": month, "budgetUsd": _budget(), "spendUsd": cost(rows),
        "started": len(rows), "finished": len(done), "credits": credits(rows),
        "unfinishedUsd": cost([row for row in rows if row["status"] != "done"]),
        "runwayBalanceUsd": None if balance is None else balance / 100,  # 1 Runway credit is $0.01
        "tiers": [
            {"id": key, "started": sum(row["tier"] == key for row in rows), "finished": len(mine), "avgCostUsd": round(cost(mine) / len(mine), 4) if mine else None}
            for key in TIERS for mine in [[row for row in done if row["tier"] == key]]
        ],
        "total": len(rows), "items": items,
    }


@router.post("", summary="Make the start and end pictures from a photo")
async def create(req: NewYearRequest, background: BackgroundTasks, user: GoogleUser = Depends(require_registered_user)):
    db = get_db()
    if not req.consent:
        raise HTTPException(status_code=400, detail="Please confirm the person in the photo is an adult who agreed to this")
    if not req.greeting.strip():
        raise HTTPException(status_code=400, detail="Add your message")
    if _verify_human_pass(req.humanToken) is None:
        raise HTTPException(status_code=403, detail="Security check failed. Please try again.")
    if not _upload_path(req.photoUrl).exists():
        raise HTTPException(status_code=400, detail="Upload your photo again")
    await _require_available(db, req.tier, pictures=True, video=True)
    await _require_credits(db, user, TIERS[req.tier]["credits"])
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    started: List[Dict[str, Any]] = await db.new_year_videos.find({"userId": user.sub, "created_at": {"$gte": today}}).to_list(100)
    # Finished videos were paid for, so only unfinished ones count.
    if sum(row["status"] != "done" for row in started) >= MAX_VIDEOS_STARTED_PER_DAY:
        raise HTTPException(status_code=429, detail="You've reached today's limit for new pictures. Finish one you've started, or come back tomorrow.")
    doc = {
        "_id": uuid.uuid4().hex, "userId": user.sub, "tier": req.tier, "photoUrl": req.photoUrl, "outfit": req.outfit,
        "greeting": req.greeting.strip(), "name": req.name.strip(), "consentAt": _now(), "status": "pictures",
        "pictureTries": 1, "costUsd": 0.0, "created_at": _now(), "updated_at": _now(),
    }
    await db.new_year_videos.insert_one(doc)
    background.add_task(_make_pictures, db, doc)
    return _public(doc)


@router.get("/{video_id}", summary="Progress of a New Year video")
async def get_video(video_id: str, user: GoogleUser = Depends(require_registered_user)):
    db = get_db()
    return await _view(db, await _load(db, video_id, user))


@router.post("/{video_id}/pictures", summary="Make the pictures again")
async def retry_pictures(video_id: str, background: BackgroundTasks, user: GoogleUser = Depends(require_registered_user)):
    db = get_db()
    doc = await _load(db, video_id, user)
    if doc["pictureTries"] >= MAX_PICTURE_TRIES:
        raise HTTPException(status_code=429, detail="You've used all the tries for this photo. Start again with another photo.")
    await _require_available(db, doc["tier"], pictures=True, video=True)
    if doc["status"] not in ("ready", "failed"):
        raise HTTPException(status_code=409, detail="This video is already being made")
    # Matching the status we read makes a double click start one job, not two.
    doc = await db.new_year_videos.find_one_and_update(
        {"_id": video_id, "status": doc["status"], "pictureTries": doc["pictureTries"]},
        {"$set": {"status": "pictures", "error": None, "updated_at": _now()}, "$inc": {"pictureTries": 1}}, return_document=True)
    if not doc:
        raise HTTPException(status_code=409, detail="This video is already being made")
    background.add_task(_make_pictures, db, doc)
    return _public(doc)


@router.post("/{video_id}/animate", summary="Approve the pictures and make the video (charges credits)")
async def animate(video_id: str, background: BackgroundTasks, request: Request, user: GoogleUser = Depends(require_registered_user)):
    db = get_db()
    doc = await _load(db, video_id, user)
    tier = TIERS[doc["tier"]]
    await _require_available(db, doc["tier"], pictures=False, video=True, resuming=bool(doc.get("clipUrl") or doc.get("taskId")))
    await _require_credits(db, user, tier["credits"])
    hold_ref = f"{HOLD_PREFIX}{uuid.uuid4().hex}"
    doc = await db.new_year_videos.find_one_and_update(
        {"_id": video_id, "status": "ready"},
        {"$set": {"status": "animating", "error": None, "holdRef": hold_ref, "credits": tier["credits"], "approvedAt": _now(), "updated_at": _now()}}, return_document=True)
    if not doc:
        raise HTTPException(status_code=409, detail="This video isn't ready to animate")
    try:
        await wallet.reserve(db, user.sub, tier["credits"], hold_ref)
    except wallet.InsufficientCreditsError as exc:
        await _set(db, video_id, status="ready")
        raise _needs_credits(tier["credits"], exc.balance) from exc
    # Two videos approved at once could both pass the check above, so check again now that the hold counts.
    if await _bought_credits_left(db, user.sub) < 0:
        await wallet.release(db, user.sub, hold_ref)
        await _set(db, video_id, status="ready")
        raise _needs_credits(tier["credits"], 0)
    background.add_task(_make_video, db, doc, hold_ref, user, request)
    return await _view(db, doc)
