"""AI video settings: governance (budget, limits, credit prices, model),
model pricing for cost logging, and the admin-editable prompt guidance.

Everything here is stored in the app database so admins can change it at
runtime from Admin → AI videos; the defaults below apply until they do.
"""
from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Optional

# Models the admin can choose for the AI director. Opus is the default for
# quality; Sonnet and Haiku trade some judgement for much lower cost.
ALLOWED_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]
ALLOWED_EFFORTS = ["low", "medium", "high"]
# The AI Story designer writes a whole scene script (copy, palette, art), so it
# may think longer; xhigh is allowed there only.
ALLOWED_STORY_EFFORTS = ["low", "medium", "high", "xhigh"]

# USD per million tokens (Anthropic first-party API). Used only to log what each
# video cost; update when Anthropic's prices change. Includes the models the API
# may fall back to when a request is declined, so their cost is logged too.
# cache_write = 5-minute cache write (1.25x input).
MODEL_PRICES_PER_MTOK: Dict[str, Dict[str, float]] = {
    "claude-opus-5-5": {"input": 4.00, "output": 20.00, "cache_read": 0.20, "cache_write": 5.00},
    "claude-sonnet-5-5": {"input": 2.00, "output": 10.00, "cache_read": 0.10, "cache_write": 2.50},
    "claude-haiku-5-5": {"input": 0.10, "output": 0.50, "cache_read": 0.01, "cache_write": 0.125},
    "claude-opus-5": {"input": 5.00, "output": 25.00, "cache_read": 0.50, "cache_write": 6.25},
    "claude-opus-4-8": {"input": 5.00, "output": 25.00, "cache_read": 0.50, "cache_write": 6.25},
    "claude-sonnet-5": {"input": 2.00, "output": 10.00, "cache_read": 0.20, "cache_write": 2.50},
}

DEFAULT_AI_SETTINGS: Dict[str, Any] = {
    # Master switch. When off, AI endpoints refuse new videos (partners included).
    "enabled": True,
    "model": "claude-opus-5-5",
    "effort": "low",
    "maxOutputTokens": 4000,
    # Spend guardrail: once this month's AI cost reaches the budget, videos are
    # still made but planned by the built-in rules instead of the AI.
    "monthlyBudgetUsd": 50.0,
    "alertThresholdPct": 80,
    # Credits, charged up front (held, captured when the render succeeds).
    # Quick (30s) costs the same as a 30s template video. A user who can't afford
    # one may use the day's free watermarked video instead, unlocked later for
    # `quickCredits`. DreamWedds (partner API) is never charged.
    "quickCredits": 60,
    "fullCredits": 100,
    # AI Story (DreamWedds AI-designed video): Claude designs the whole video.
    "storyModel": "claude-sonnet-5-5",
    "storyEffort": "medium",
    "storyMaxOutputTokens": 32000,
    # Render still frames of each AI Story, let the model review them and fix
    # the design once (about $0.03 for the review, about the design's cost again
    # when a fix is needed).
    "storyReview": True,
}

# Bumped when default prices change on purpose: prices saved by an admin under
# an older version are ignored, so the new defaults apply until saved again.
PRICING_VERSION = 2
PRICE_KEYS = ("quickCredits", "fullCredits")

# The editable part of the director's instructions. The fixed safety rules in
# director.py always apply on top of this and cannot be removed from the admin.
DEFAULT_PROMPT_GUIDANCE = """You plan short vertical wedding invitation videos (9:16) for families and friends.

Choosing a look
- Match the couple's culture and country first: South Asian and Muslim weddings suit the royal looks (Royal Palace, Royal Scroll, Moonlit Garden, Marigold, Royal Blush, Emerald Nikah); US and Western weddings suit the editorial and save-the-date looks (Circle the Date, Text Message, Boarding Pass, Story, Midnight, Heartbeat).
- If photos are provided, prefer a look that shows photos well. If there are none, never pick a look that needs a photo.
- For a destination wedding (venue far from the couple's country), Boarding Pass is a good fit.

Writing
- Warm, celebratory and concise. Guests read each line in under three seconds.
- The invitation message is one or two short sentences, no more than 120 characters.
- Match the tradition respectfully: e.g. "With the blessings of the Almighty and our families" or "Together with their families". Use religious phrases only when the tradition calls for them.
- Use the couple's language if given; otherwise US English.

Events (full videos)
- Allow more reading time for several events. The event details come from the couple’s schedule.

Music
- Pick a track that suits the mood and culture: romantic ballads for elegant looks, upbeat tracks for playful or destination looks."""

# The editable part of the AI Story designer's instructions (story_director.py
# holds the fixed rules, which always apply on top).
DEFAULT_STORY_GUIDANCE = """You design short vertical (9:16) wedding invitation videos that guests open on their phones, usually in WhatsApp.

Design
- Start from the tradition, then the country, the city and the season. A London winter wedding, a Udaipur palace wedding and a Lagos Igbo wedding should look nothing alike.
- Use motifs that belong to the tradition and place: roses, ivy and garden arches for an English church wedding; marigolds, mandalas and palace arches for a Hindu wedding; pointed arches, lanterns and a crescent for a Nikah; phulkari patterns for an Anand Karaj; coral beads, gele folds and uli lines for an Igbo wedding. Never use another faith's religious symbols.
- One idea carried through every scene: the same palette, fonts and motif family. Vary layout and motion from scene to scene, not the look.
- Draw art that reads at phone size: a few bold shapes beat many tiny ones. Corners, borders, arches and a central medallion work well.
- Photos are the heroes of their scenes. Frame them simply; keep art around them, not over faces.

Copy
- Warm, short lines a guest reads in under three seconds. English (UK spelling for the UK, India and Nigeria; US spelling for the United States).
- Use religious phrases only when the tradition calls for them, and keep them respectful (for example "With the blessings of Waheguru" for a Sikh wedding, "Bismillah" for a Nikah).

Colour
- Text must be easy to read: dark text on light backgrounds or light text on dark ones. Accent colours are for labels and art, not long lines.

Music
- Choose a track whose mood matches the design: gentle piano or strings for elegant Western weddings, festive tracks for Indian and Nigerian celebrations."""


def month_key(now: Optional[datetime] = None) -> str:
    return (now or datetime.now(timezone.utc)).strftime("%Y-%m")


def day_key(now: Optional[datetime] = None) -> str:
    return (now or datetime.now(timezone.utc)).strftime("%Y-%m-%d")


def anthropic_configured() -> bool:
    """True when the server has Anthropic credentials. Until then every AI video
    is planned by the built-in rules (logged with cost 0)."""
    return bool(os.environ.get("ANTHROPIC_API_KEY", "").strip())


def cost_usd(model: str, input_tokens: int, output_tokens: int, cache_read: int = 0, cache_write: int = 0) -> float:
    prices = MODEL_PRICES_PER_MTOK.get(model) or MODEL_PRICES_PER_MTOK["claude-opus-5-5"]
    total = (
        input_tokens * prices["input"]
        + output_tokens * prices["output"]
        + cache_read * prices["cache_read"]
        + cache_write * prices["cache_write"]
    ) / 1_000_000
    return round(total, 6)


async def load_settings(db) -> Dict[str, Any]:
    doc = await db.app_config.find_one({"_id": "ai_settings"}) or {}
    stored = dict(doc.get("settings") or {})
    if int(doc.get("pricingVersion") or 0) < PRICING_VERSION:
        for key in PRICE_KEYS:
            stored.pop(key, None)
    return {**DEFAULT_AI_SETTINGS, **{k: v for k, v in stored.items() if k in DEFAULT_AI_SETTINGS}}


def validate_settings(values: Dict[str, Any]) -> Dict[str, Any]:
    """Coerce and bound admin input; raises ValueError with a readable message."""
    out = dict(DEFAULT_AI_SETTINGS)
    for key, default in DEFAULT_AI_SETTINGS.items():
        if key not in values:
            continue
        value = values[key]
        if isinstance(default, bool):
            out[key] = bool(value)
        elif isinstance(default, int) and not isinstance(default, bool):
            out[key] = int(value)
        elif isinstance(default, float):
            out[key] = float(value)
        else:
            out[key] = str(value)
    if out["model"] not in ALLOWED_MODELS:
        raise ValueError(f"model must be one of {ALLOWED_MODELS}")
    if out["effort"] not in ALLOWED_EFFORTS:
        raise ValueError(f"effort must be one of {ALLOWED_EFFORTS}")
    if out["storyModel"] not in ALLOWED_MODELS:
        raise ValueError(f"storyModel must be one of {ALLOWED_MODELS}")
    if out["storyEffort"] not in ALLOWED_STORY_EFFORTS:
        raise ValueError(f"storyEffort must be one of {ALLOWED_STORY_EFFORTS}")
    if not 8000 <= out["storyMaxOutputTokens"] <= 64000:
        raise ValueError("storyMaxOutputTokens must be between 8000 and 64000")
    if not 1000 <= out["maxOutputTokens"] <= 16000:
        raise ValueError("maxOutputTokens must be between 1000 and 16000")
    if out["monthlyBudgetUsd"] < 0:
        raise ValueError("monthlyBudgetUsd can't be negative")
    if not 1 <= out["alertThresholdPct"] <= 100:
        raise ValueError("alertThresholdPct must be between 1 and 100")
    for key in PRICE_KEYS:
        if out[key] < 0:
            raise ValueError(f"{key} can't be negative")
    return out


async def save_settings(db, values: Dict[str, Any], admin_email: str) -> Dict[str, Any]:
    settings = validate_settings(values)
    now = datetime.now(timezone.utc).isoformat()
    record = {"settings": settings, "pricingVersion": PRICING_VERSION, "updated_at": now, "updatedBy": admin_email}
    if await db.app_config.find_one({"_id": "ai_settings"}):
        await db.app_config.update_one({"_id": "ai_settings"}, {"$set": record})
    else:
        await db.app_config.insert_one({"_id": "ai_settings", **record})
    return settings


# ───────────── prompt guidance (versioned) ─────────────
# Two independent guidance texts, each with its own version history:
#   director: the template planner (website AI videos, director.py)
#   story:    the AI Story designer (DreamWedds AI-designed videos, story_director.py)

PROMPT_COLLECTIONS = {"director": "ai_prompts", "story": "ai_story_prompts"}


def _prompt_collection(db, kind: str):
    if kind not in PROMPT_COLLECTIONS:
        raise ValueError(f"Unknown prompt kind {kind!r}")
    return getattr(db, PROMPT_COLLECTIONS[kind])


def default_guidance(kind: str = "director") -> str:
    return DEFAULT_STORY_GUIDANCE if kind == "story" else DEFAULT_PROMPT_GUIDANCE


async def list_prompt_versions(db, limit: int = 30, kind: str = "director"):
    docs = await _prompt_collection(db, kind).find({}).sort("version", -1).to_list(limit)
    return docs


async def active_prompt(db, kind: str = "director") -> Dict[str, Any]:
    versions = await list_prompt_versions(db, 1, kind)
    if versions:
        return versions[0]
    return {"_id": "default", "version": 0, "text": default_guidance(kind), "note": "Built-in default", "createdBy": "system", "created_at": None}


async def save_prompt(db, text: str, note: str, admin_email: str, kind: str = "director") -> Dict[str, Any]:
    text = (text or "").strip()
    if len(text) < 50:
        raise ValueError("Guidance is too short to be useful (at least 50 characters).")
    if len(text) > 8000:
        raise ValueError("Guidance is too long (8,000 characters max).")
    latest = await active_prompt(db, kind)
    doc = {
        "_id": uuid.uuid4().hex,
        "version": int(latest.get("version") or 0) + 1,
        "text": text,
        "note": (note or "").strip()[:200],
        "createdBy": admin_email,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await _prompt_collection(db, kind).insert_one(doc)
    return doc
