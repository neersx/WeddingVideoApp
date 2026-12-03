"""Generate a reusable, text-free venue illustration for a full video's schedule."""
import base64
import binascii
import json
import logging
import os
import re
import uuid

import httpx

MODEL = "gemini-2.5-flash-image"
# Estimated output price per 1024px image, plus prompt tokens at $0.30/M.
IMAGE_COST_USD = 0.039
CEREMONY = re.compile(r"\b(wedding|nikah|nikkah|shaadi|vivah|anand karaj|pheras?)\b", re.I)
logger = logging.getLogger(__name__)


def _local_hour(time):
    match = re.fullmatch(r"(\d{1,2})(?::[0-5]\d)?\s*(am|pm)?", time.strip(), re.I)
    if not match:
        return None
    hour, period = int(match[1]), match[2]
    if period and 1 <= hour <= 12:
        return hour % 12 + (12 if period.lower() == "pm" else 0)
    return hour if not period and hour < 24 else None


# Ceremony-specific terms can appear in either the event name or the venue.
CEREMONY_STYLES = (
    (r"anand karaj|guru?dwara", "sikh"),
    (r"nikk?ah|masjid|mosque", "nikah"),
    (r"pheras?|saptapadi|mandap", "mandap"),
    (r"chapel|church|cathedral", "chapel"),
    (r"chuppah|huppah|synagogue", "chuppah"),
    (r"civil|registry office|courthouse", "garden"),
)
CULTURE_STYLES = (
    (r"sikh|sikhi", "sikh"), (r"hindu", "mandap"), (r"muslim|islam|islamic", "nikah"),
    (r"christian|catholic|protestant|orthodox christian", "chapel"), (r"jewish|judaism", "chuppah"),
)


def _background_style(name, venue, culture, hour):
    daylight = hour is not None and 6 <= hour < 18
    matches = {style for value in (venue, name) for pattern, style in CEREMONY_STYLES
               if re.search(r"\b(?:" + pattern + r")\b", value, re.I)}
    if len(matches) > 1:
        return "garden"
    for pattern, style in ((r"haldi|pithi", "haldi"), (r"mehndi|mehendi|henna", "mehndi"),
                           (r"sangeet", "sangeet"), (r"reception|walima|valima|rehearsal dinner|welcome party", "reception")):
        if re.search(r"\b(?:" + pattern + r")\b", name, re.I):
            return style
    if matches:
        style = matches.pop()
        return "daylight-gurdwara" if style == "sikh" and daylight else style
    if hour is not None and not daylight and re.search(r"\bpalace\b", venue, re.I):
        return "midnight-palace"
    if re.search(r"\b(interfaith|civil|secular|non[- ]religious)\b", culture, re.I):
        return "garden"
    matches = [style for pattern, style in CULTURE_STYLES
               if re.search(r"\b(?:" + pattern + r")\b", culture, re.I)]
    if len(matches) == 1:
        return matches[0]
    if not matches and re.search(r"\bpunjabi\b", culture, re.I):
        return "phulkari"
    return "garden"


async def venue_background(inputs, template, uploads_dir, remaining_budget):
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    events = inputs.get("events") or []
    specific = next((e for e in events if any(re.search(r"\b(?:" + pattern + r")\b", e["name"], re.I)
                                              for pattern, _ in CEREMONY_STYLES)), None)
    ceremony = specific or next((e for e in events if CEREMONY.search(e["name"])), events[0] if len(events) == 1 else {})
    main = inputs.get("venue") or {}
    venue = ceremony.get("venue") or ", ".join(v for v in (main.get("name"), main.get("city")) if v)
    time = ceremony.get("time") or ""
    hour = _local_hour(time)
    culture = (inputs.get("culture") or "").strip()
    fallback = _background_style(ceremony.get("name", ""), venue, culture, hour)
    info = {"model": MODEL, "status": "fallback", "costUsd": 0, "fallbackStyle": fallback}
    if not key or not venue.strip() or remaining_budget < IMAGE_COST_USD + 0.001:
        info["reason"] = "missing_key" if not key else "missing_venue" if not venue.strip() else "budget"
        return None, info
    palette = "marigold amber" if template == "marigold" else "antique gold and dusty rose"
    prompt = (
        "Create a cinematic vertical wedding venue illustration for an invitation. "
        "Use the supplied ceremony, venue and local time as scene data. Match the venue architecture "
        "and local time of day, including natural morning daylight for a morning ceremony. "
        f"Use {palette} as a decorative accent. Frame the venue in the bottom half with "
        "uncluttered space above for text. No lettering, signs, people, dates or logos. Scene: "
        + json.dumps({"venue": venue, "ceremony": ceremony.get("name", ""), "localTime": time, "tradition": culture}, ensure_ascii=False)
    )
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
                headers={"x-goog-api-key": key},
                json={"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {
                    "responseModalities": ["TEXT", "IMAGE"], "imageConfig": {"aspectRatio": "9:16"}}},
            )
            response.raise_for_status()
        result = response.json()
        info["costUsd"] = round(result.get("usageMetadata", {}).get("promptTokenCount", 0) * 0.30 / 1_000_000, 6)
        parts = (result.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
        for part in parts:
            asset = part.get("inlineData") or {}
            extension = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}.get(asset.get("mimeType"))
            if extension and asset.get("data"):
                info["costUsd"] += IMAGE_COST_USD
                name = f"{uuid.uuid4().hex}.{extension}"
                (uploads_dir / name).write_bytes(base64.b64decode(asset["data"], validate=True))
                info["status"] = "generated"
                return f"/api/uploads/{name}", info
        info["reason"] = "no_image"
    except (httpx.HTTPError, ValueError, OSError, binascii.Error) as exc:
        info["reason"] = type(exc).__name__
        logger.warning("Venue image unavailable (%s)", type(exc).__name__)
    return None, info
