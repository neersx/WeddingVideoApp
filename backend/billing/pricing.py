"""Pure credit-cost lookup. No I/O — callers pass in the template's already-
loaded settings dict.

Product rule: every website video is paid. A length costs its admin-set price
(Admin → Pricing); a length still priced at 0 costs CREDITS_PER_SECOND per
second (10s = 20, 20s = 40, 30s = 60 credits), so nothing is free by accident.
New accounts get WELCOME_CREDITS once; when a user can't afford a video they
may make FREE_PREVIEWS_PER_DAY watermarked previews a day instead."""
import os

CREDITS_PER_SECOND = int(os.environ.get("CREDITS_PER_SECOND", "2"))
WELCOME_CREDITS = int(os.environ.get("WELCOME_CREDITS", "100"))
FREE_PREVIEWS_PER_DAY = int(os.environ.get("FREE_PREVIEWS_PER_DAY", "1"))


def default_credits(duration: int) -> int:
    return int(duration) * CREDITS_PER_SECOND


def cost_in_credits(settings: dict, duration: int) -> int:
    duration = int(duration)
    pricing = settings.get("pricing") or {}
    by_duration = pricing.get("byDuration") or {}
    configured = int(by_duration[str(duration)]) if str(duration) in by_duration else int(pricing.get("default", 0))
    return configured if configured > 0 else default_credits(duration)
