"""Normalize DreamWedds wedding data for culture-specific video templates."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Iterable, List, Mapping, Optional


_CULTURE_ALIASES = {
    "": "neutral", "neutral": "neutral",
    "english": "english", "british": "english", "english-christian": "english", "hindu": "indian", "india": "indian", "indian": "indian",
    "christian": "christian", "christianity": "christian",
    "buddhist": "buddhist", "buddhism": "buddhist",
    "muslim": "muslim", "islam": "muslim", "islamic": "muslim",
}

# This is the partner allow-list. Add a key only when the matching Remotion
# composition has been implemented and registered.
_TEMPLATE_REGISTRY = {
    **{(culture, "royal-blush"): "dreamwedds-royal-blush" for culture in
       ("indian", "english", "christian", "buddhist", "muslim", "neutral")},
    ("muslim", "emerald-nikah"): "dreamwedds-emerald-nikah",
}

_TEMPLATE_ALIASES = {
    ("muslim", "emrald-nikash"): "emerald-nikah",
    ("muslim", "emerald-nikash"): "emerald-nikah",
    ("muslim", "emrald-nikah"): "emerald-nikah",
}

_DEFAULT_TEMPLATE_BY_CULTURE = {
    "indian": "royal-blush",
    "muslim": "emerald-nikah",
}


def _clean(value: Any) -> str:
    return str(value or "").strip()


def _full_name(person: Optional[Mapping[str, Any]]) -> str:
    if not person:
        return ""
    return " ".join(part for part in (_clean(person.get("firstName")), _clean(person.get("lastName"))) if part)


def _first_person(rows: Any, primary_key: str) -> Mapping[str, Any]:
    people = [row for row in (rows or []) if isinstance(row, Mapping)]
    return next((row for row in people if bool(row.get(primary_key))), people[0] if people else {})


def _image_urls(value: Any) -> List[str]:
    values: Iterable[Any] = value.split(",") if isinstance(value, str) else value if isinstance(value, list) else []
    return [_clean(item) for item in values if _clean(item)]


def _unique(values: Iterable[Any], limit: int = 8) -> List[str]:
    result: List[str] = []
    seen = set()
    for value in values:
        url = _clean(value)
        if url and url not in seen:
            result.append(url)
            seen.add(url)
        if len(result) >= limit:
            break
    return result


def _format_date(value: Any) -> str:
    raw = _clean(value)
    if not raw:
        return ""
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00")).strftime("%d %B %Y").lstrip("0")
    except ValueError:
        return raw


def _culture(value: Any) -> str:
    normalized = _clean(value).lower().replace("_", "-")
    culture = _CULTURE_ALIASES.get(normalized)
    # Unknown cultures still use the reusable invitation with its neutral preset.
    return culture or normalized or "neutral"


def _template_id(culture: str, value: Any) -> str:
    requested = _clean(value).lower().replace("_", "-").replace(" ", "-") or "royal-blush"
    requested = requested.removeprefix("dreamwedds-")
    requested = _TEMPLATE_ALIASES.get((culture, requested), requested)
    composition = ("dreamwedds-royal-blush" if requested == "royal-blush"
                   else _TEMPLATE_REGISTRY.get((culture, requested)))
    if not composition:
        available = sorted(key for item_culture, key in _TEMPLATE_REGISTRY if item_culture == culture)
        raise ValueError(
            f"Template '{value or requested}' is not available for {culture} weddings. "
            f"Available templates: {', '.join(available) or 'none'}."
        )
    return composition


def normalize_dreamwedds_request(payload: Mapping[str, Any]) -> Dict[str, Any]:
    """Accept raw wedding JSON or ``{wedding, template, weddingCulture}``."""
    wrapped_wedding = payload.get("wedding")
    wedding = wrapped_wedding if isinstance(wrapped_wedding, Mapping) else payload
    if not isinstance(wedding, Mapping) or not wedding:
        raise ValueError("A DreamWedds wedding payload is required.")

    culture = _culture(payload.get("weddingCulture") or wedding.get("weddingCulture") or "")
    tradition = _clean(payload.get("weddingTradition") or wedding.get("weddingTradition") or wedding.get("weddingStyle"))
    video_style = _clean(payload.get("videoStyle") or wedding.get("videoStyle"))
    # Raw wedding JSON already has a `template` object describing its website
    # theme (for example Miraya). That is not a video-template selector. Only a
    # wrapper's string `template`, or an explicit `videoTemplate`, may select a
    # Remotion design.
    requested_template = payload.get("template") if isinstance(wrapped_wedding, Mapping) else payload.get("videoTemplate")
    template = _template_id(culture, requested_template or _DEFAULT_TEMPLATE_BY_CULTURE.get(culture, "royal-blush"))

    bride = _first_person(wedding.get("brideAndMaids"), "isBride")
    groom = _first_person(wedding.get("groomAndMen"), "isGroom")
    bride_name, groom_name = _full_name(bride), _full_name(groom)
    title = _clean(wedding.get("title")) or "Wedding Celebration"
    if "&" in title:
        title_parts = title.split("&", 1)
        bride_name = bride_name or title_parts[0].strip()
        groom_name = groom_name or title_parts[1].strip()
    bride_name, groom_name = bride_name or "The Bride", groom_name or "The Groom"

    events = [row for row in (wedding.get("weddingEvents") or []) if isinstance(row, Mapping)]
    active_events = [row for row in events if row.get("isActive", True)]
    primary_event = next((row for row in active_events if bool(row.get("isPrimary"))), active_events[0] if active_events else {})
    venue = primary_event.get("venue") if isinstance(primary_event.get("venue"), Mapping) else {}

    banners = _unique([
        *_image_urls(wedding.get("backgroundImage")),
        *_image_urls(wedding.get("backgroundImages")),
        wedding.get("thumbnailImageUrl"),
    ], limit=6)
    event_image = _clean(primary_event.get("imageUrl") or primary_event.get("backGroundImage"))
    timelines = [row for row in (wedding.get("timeLines") or []) if isinstance(row, Mapping)]
    galleries = [row for row in (wedding.get("weddingGalleries") or []) if isinstance(row, Mapping)]

    selected = payload.get("images")
    selected_urls = [item.get("imageUrl") if isinstance(item, Mapping) else item for item in selected] if isinstance(selected, list) else []
    photos = _unique(selected_urls or [
        banners[0] if banners else "",
        bride.get("imageUrl"), groom.get("imageUrl"),
        event_image or (banners[1] if len(banners) > 1 else ""),
        *[row.get("imageUrl") for row in timelines],
        *[row.get("imageUrl") for row in galleries],
        *banners[2:],
    ])

    if template == "dreamwedds-royal-blush" and not selected_urls:
        photos = photos[:4]

    wedding_date = _clean(primary_event.get("eventDate") or wedding.get("weddingDate"))
    venue_name, venue_city = _clean(venue.get("name")), _clean(venue.get("city"))
    normalized_details = {
        "source": "dreamwedds", "culture": culture, "tradition": tradition, "videoStyle": video_style, "template": template,
        "weddingId": wedding.get("id"), "title": title,
        "bride": {"name": bride_name, "imageUrl": _clean(bride.get("imageUrl"))},
        "groom": {"name": groom_name, "imageUrl": _clean(groom.get("imageUrl"))},
        "date": wedding_date, "formattedDate": _format_date(wedding_date),
        "event": {
            "title": _clean(primary_event.get("title")) or "Wedding Celebration",
            "date": _clean(primary_event.get("eventDate")) or wedding_date,
            "formattedDate": _format_date(primary_event.get("eventDate") or wedding_date),
            "imageUrl": event_image or (banners[1] if len(banners) > 1 else (banners[0] if banners else "")),
            "venue": venue_name, "city": venue_city, "address": _clean(venue.get("address")),
        },
        "banners": banners,
        "storyImageUrl": _clean(timelines[0].get("imageUrl")) if timelines else "",
        "closingImageUrl": _clean(
            (timelines[-1].get("imageUrl") if timelines else "")
            or (galleries[0].get("imageUrl") if galleries else "")
            or (banners[-1] if banners else "")
        ),
    }
    schedule = [{"name": _clean(row.get("title")) or "Wedding Event", "time": _format_date(row.get("eventDate"))} for row in active_events[:4]]
    music = wedding.get("music") if isinstance(wedding.get("music"), Mapping) else {}
    music_url = _clean(music.get("sourcePath")) if music.get("enabled", True) else ""
    # Emerald Nikah gives every image after the primary couple portrait its own
    # four-second screen. One image keeps the core 30-second cut; eight images
    # produce the longest 58-second cut supported by this template.
    duration = 30 + (min(max(len(photos), 1), 8) - 1) * 4 if template == "dreamwedds-emerald-nikah" else 30

    result: Dict[str, Any] = {
        "template": template, "category": "DreamWedds",
        "couple": {"partnerOne": bride_name, "partnerTwo": groom_name},
        "fields": {
            "partnerOne": bride_name, "partnerTwo": groom_name, "eventDate": wedding_date,
            "venueName": venue_name, "city": venue_city, "dreamwedds": normalized_details,
            "weddingCulture": culture, "weddingTradition": tradition, "videoStyle": video_style,
        },
        "eventDate": wedding_date, "venue": {"name": venue_name, "city": venue_city},
        "message": "Together with their families, they invite you to celebrate their wedding.",
        "photos": photos, "schedule": schedule, "durationInSeconds": duration,
        "tags": ["dreamwedds", culture, f"wedding-{wedding.get('id')}"] if wedding.get("id") else ["dreamwedds", culture],
    }
    if music_url:
        result.update({"musicId": "my-music", "customMusicUrl": music_url})
    return result


def available_dreamwedds_templates() -> List[Dict[str, str]]:
    return [{"culture": culture, "template": template, "templateId": template_id} for (culture, template), template_id in sorted(_TEMPLATE_REGISTRY.items())]


def dreamwedds_ai_inputs(payload: Mapping[str, Any]) -> Dict[str, Any]:
    """Inputs for an AI ("full details") video from a DreamWedds payload.

    Unlike the template path, keeps every active event (with its own image and
    venue when present) so the AI can plan up to the full 45 seconds.
    """
    base = normalize_dreamwedds_request(payload)
    wrapped_wedding = payload.get("wedding")
    wedding = wrapped_wedding if isinstance(wrapped_wedding, Mapping) else payload
    events = []
    for row in (wedding.get("weddingEvents") or []):
        if not isinstance(row, Mapping) or not row.get("isActive", True):
            continue
        venue = row.get("venue") if isinstance(row.get("venue"), Mapping) else {}
        events.append({
            "name": _clean(row.get("title")) or "Wedding Event",
            "date": _format_date(row.get("eventDate")),
            "time": _clean(row.get("eventTime") or row.get("startTime")),
            "venue": ", ".join(part for part in (_clean(venue.get("name")), _clean(venue.get("city"))) if part),
            "imageUrl": _clean(row.get("imageUrl") or row.get("backGroundImage")),
        })
    events.sort(key=lambda e: e["date"] or "")
    fields = base.get("fields") or {}
    details = fields.get("dreamwedds") or {}
    primary_venue = base.get("venue") or {}
    country = _clean(payload.get("country") or wedding.get("country") or "")
    return {
        "partnerOne": base["couple"]["partnerOne"],
        "partnerTwo": base["couple"]["partnerTwo"],
        "eventDate": _format_date(base.get("eventDate")) or base.get("eventDate") or "",
        "venue": {"name": primary_venue.get("name", ""), "city": primary_venue.get("city", "")},
        "country": country,
        "culture": fields.get("weddingCulture") or "",
        "tradition": fields.get("weddingTradition") or "",
        "photos": base.get("photos") or [],
        "bridePhotoUrl": details["bride"]["imageUrl"],
        "groomPhotoUrl": details["groom"]["imageUrl"],
        "events": events[:12],
        "weddingId": (fields.get("dreamwedds") or {}).get("weddingId"),
        "customMusicUrl": base.get("customMusicUrl"),
    }


# ───────────────────────── AI Story (AI-designed video) ─────────────────────────

_US_COUNTRIES = {"united states", "united states of america", "usa", "us", "america"}


def _parse_when(value: Any) -> Optional[datetime]:
    raw = _clean(value)
    if not raw:
        return None
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return None


def _story_date(moment: Optional[datetime], us: bool) -> str:
    """"Friday, 12 February 2027" (US: "Friday, February 12, 2027")."""
    if not moment:
        return ""
    return f"{moment:%A}, {moment:%B} {moment.day}, {moment.year}" if us else f"{moment:%A}, {moment.day} {moment:%B} {moment.year}"


def _story_time(start: Optional[datetime], event_date: Optional[datetime], raw_time: str) -> str:
    """"10:30 AM" from the start time, else the event date's time when it isn't midnight."""
    moment = start or (event_date if event_date and (event_date.hour or event_date.minute) else None)
    if moment:
        return f"{moment.hour % 12 or 12}:{moment.minute:02d} {'AM' if moment.hour < 12 else 'PM'}"
    parsed = _parse_when(raw_time)
    if parsed:
        return _story_time(parsed, None, "")
    return raw_time[:20]


def _story_photo(value: Any) -> Optional[Dict[str, Any]]:
    """A photo for AI Story: https only, with an optional focus point and zoom."""
    if isinstance(value, Mapping):
        url = _clean(value.get("url") or value.get("imageUrl"))
        extra = {key: value[key] for key in ("focusX", "focusY", "zoom") if isinstance(value.get(key), (int, float))}
    else:
        url, extra = _clean(value), {}
    if not url.lower().startswith("https://") or len(url) > 1000:
        return None
    return {"url": url, **extra}


def story_photo_set(candidates: Mapping[str, Any]) -> Dict[str, Dict[str, Any]]:
    """The couple, bride and groom photos for AI Story: https only, and the same
    picture twice (a banner reused as a portrait) shows once, as the couple."""
    photos = {role: photo for role, photo in ((role, _story_photo(candidates.get(role))) for role in ("couple", "bride", "groom")) if photo}
    seen = set()
    for role in ("couple", "bride", "groom"):
        if role in photos:
            if photos[role]["url"] in seen:
                photos.pop(role)
            else:
                seen.add(photos[role]["url"])
    return photos


def dreamwedds_story_facts(payload: Mapping[str, Any]) -> Dict[str, Any]:
    """Facts and design context for an AI Story video from a DreamWedds payload.

    Facts (names, events, photos, website) go to the renderer as they are; the
    AI never writes them. Context (tradition, country, season) only guides the
    design. Photos: one couple, one bride and one groom photo, from
    ``storyPhotos`` when given, otherwise from the wedding itself.
    """
    base = normalize_dreamwedds_request(payload)
    wrapped_wedding = payload.get("wedding")
    wedding = wrapped_wedding if isinstance(wrapped_wedding, Mapping) else payload
    country = _clean(payload.get("country") or wedding.get("country"))
    us = country.lower() in _US_COUNTRIES
    details = base["fields"]["dreamwedds"]

    rows = [row for row in (wedding.get("weddingEvents") or []) if isinstance(row, Mapping) and row.get("isActive", True)]
    rows.sort(key=lambda row: _clean(row.get("startTime")) or _clean(row.get("eventDate")))
    primary_index = next((i for i, row in enumerate(rows) if row.get("isPrimary")), None)
    events = []
    for i, row in enumerate(rows):
        venue = row.get("venue") if isinstance(row.get("venue"), Mapping) else {}
        event_date, start = _parse_when(row.get("eventDate")), _parse_when(row.get("startTime"))
        event = {
            "name": _clean(row.get("title"))[:60] or "Wedding Celebration",
            "date": _story_date(start or event_date, us),
            "time": _story_time(start, event_date, _clean(row.get("eventTime"))),
            "venue": _clean(venue.get("name"))[:80],
            "city": _clean(venue.get("city"))[:60],
        }
        if i == primary_index:
            event["isMain"] = True
        events.append({key: value for key, value in event.items() if value != ""})
    if not events:
        wedding_date = _parse_when(base.get("eventDate"))
        events.append({key: value for key, value in {
            "name": "Wedding Celebration", "date": _story_date(wedding_date, us),
            "venue": (base.get("venue") or {}).get("name", ""), "city": (base.get("venue") or {}).get("city", ""), "isMain": True,
        }.items() if value != ""})

    chosen = payload.get("storyPhotos") if isinstance(payload.get("storyPhotos"), Mapping) else {}
    selected = [item.get("imageUrl") if isinstance(item, Mapping) else item for item in payload.get("images") or []] if isinstance(payload.get("images"), list) else []
    candidates = {
        "couple": chosen.get("couple") or (selected[0] if selected else None) or (base.get("photos") or [None])[0],
        "bride": chosen.get("bride") or details["bride"]["imageUrl"],
        "groom": chosen.get("groom") or details["groom"]["imageUrl"],
    }
    photos = story_photo_set(candidates)

    website = _clean(payload.get("websiteUrl") or wedding.get("websiteUrl"))
    website = website.removeprefix("https://").removeprefix("http://").rstrip("/")[:80]
    facts: Dict[str, Any] = {
        "bride": base["couple"]["partnerOne"][:60],
        "groom": base["couple"]["partnerTwo"][:60],
        "events": events[:12],
        "photos": photos,
    }
    if website:
        facts["websiteUrl"] = website
    main = next((row for row in rows if row.get("isPrimary")), rows[0] if rows else {})
    main_date = _parse_when(main.get("startTime")) or _parse_when(main.get("eventDate")) or _parse_when(base.get("eventDate"))
    context = {
        "country": country,
        "culture": _clean(payload.get("weddingCulture") or wedding.get("weddingCulture")),
        "tradition": _clean(payload.get("weddingTradition") or wedding.get("weddingTradition") or wedding.get("weddingStyle")),
        "month": f"{main_date:%B}" if main_date else "",
        "styleWish": _clean(payload.get("styleWish") or payload.get("note"))[:200],
        "spelling": "US" if us else "UK",
    }
    return {
        "facts": facts, "context": context, "weddingId": details.get("weddingId"),
        "customMusicUrl": base.get("customMusicUrl"),
    }
