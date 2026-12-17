"""Edit before render: the couple's changes to a designed AI Story.

A design waiting for review keeps a *materialized* script (render-service
``/ai-story/materialize``): one scene for every slot of the video, in order,
so scene ``i`` is still ``i`` and line ``j`` of a scene is line ``j`` on that
still. The couple may rewrite the lines the AI wrote itself; lines with a
placeholder (names, dates, times, venues, the website) come from the wedding
and are changed in the wedding, not here. Photos the design uses can be
swapped for another or removed, never added: a scene the design never had
would fall back to a plain default.
"""
from __future__ import annotations

import copy
import re
from typing import Any, Dict, List, Mapping, Optional, Sequence

from dreamwedds import story_photo_set

PLACEHOLDER = re.compile(r"\{\{\s*[a-zA-Z.]+\s*\}\}")
PHOTO_ROLES = ("couple", "bride", "groom")
MAX_LINE = 70
MAX_EDITS = 80
# Braces would read as placeholders, angle brackets as markup, and the video
# is no place for links: the website line comes from the wedding.
_NOT_ALLOWED = re.compile(r"[{}<>]|https?://|www\.", re.IGNORECASE)


class EditError(ValueError):
    """A change that can't be made; the message is shown to the couple."""


def is_editable(text: str) -> bool:
    return not PLACEHOLDER.search(text or "")


def clean_line(text: Any) -> str:
    return re.sub(r"\s+", " ", text if isinstance(text, str) else "").strip()


def design_scenes(script: Mapping[str, Any], frames: Sequence[Mapping[str, Any]], still_url) -> List[Dict[str, Any]]:
    """What the couple reviews: one entry per scene with its still and lines.

    ``frames`` are the render service's stills for the same script (one per
    scene, their ``texts`` filled in); ``still_url(i)`` is the address of
    scene ``i``'s saved JPEG."""
    by_index = {frame.get("index"): frame for frame in frames}
    out = []
    for i, scene in enumerate(script.get("scenes") or []):
        frame = by_index.get(i) or {}
        shown = frame.get("texts") or []
        lines = []
        for j, block in enumerate(scene.get("texts") or []):
            template = block.get("text", "")
            filled = shown[j].get("text") if j < len(shown) and isinstance(shown[j], Mapping) else template
            lines.append({"text": filled if not is_editable(template) else template, "role": block.get("role", "body"), "editable": is_editable(template)})
        out.append({
            "index": i, "kind": scene.get("kind"), "eventIndex": scene.get("eventIndex"),
            "image": still_url(i) if frame.get("image") else None, "lines": lines,
        })
    return out


def apply_line_edits(script: Mapping[str, Any], edits: Any) -> tuple[Dict[str, Any], int]:
    """A copy of the script with the couple's line edits; returns (script, changes).

    Each edit is ``{"scene": i, "line": j, "text": "..."}`` against the script
    as stored. An empty text removes the line, as long as the scene keeps one."""
    if edits is None:
        return copy.deepcopy(dict(script)), 0
    if not isinstance(edits, list):
        raise EditError("The changes could not be read.")
    if len(edits) > MAX_EDITS:
        raise EditError("Too many changes at once.")
    out = copy.deepcopy(dict(script))
    scenes = out.get("scenes") or []
    wanted: Dict[tuple, str] = {}
    for edit in edits:
        if not isinstance(edit, Mapping) or not isinstance(edit.get("scene"), int) or not isinstance(edit.get("line"), int):
            raise EditError("The changes could not be read.")
        i, j = edit["scene"], edit["line"]
        if not (0 <= i < len(scenes)) or not (0 <= j < len(scenes[i].get("texts") or [])):
            raise EditError("This design has changed. Please reload it and try again.")
        if not is_editable(scenes[i]["texts"][j].get("text", "")):
            raise EditError("Names, dates, times and venues come from your wedding details. Change them there.")
        text = clean_line(edit.get("text"))
        if len(text) > MAX_LINE:
            raise EditError(f"Keep each line to {MAX_LINE} characters or fewer.")
        if _NOT_ALLOWED.search(text):
            raise EditError("Lines can't contain links, braces or angle brackets.")
        wanted[(i, j)] = text

    changes = 0
    for (i, j), text in wanted.items():
        if scenes[i]["texts"][j].get("text") != text:
            scenes[i]["texts"][j]["text"] = text
            changes += 1
    for i, scene in enumerate(scenes):
        kept = [block for block in scene.get("texts") or [] if block.get("text", "") != ""]
        if not kept:
            raise EditError(f"Scene {i + 1} needs at least one line.")
        scene["texts"] = kept
    return out, changes


def apply_photo_changes(photos: Mapping[str, Any], changes: Any) -> tuple[Dict[str, Any], bool]:
    """The design's photos with the couple's swaps; returns (photos, removed_any).

    ``changes`` maps a role to a new https link (swap) or to null/"" (remove).
    A role the design has no photo for can't be added."""
    current = {role: dict(photo) for role, photo in (photos or {}).items() if role in PHOTO_ROLES and isinstance(photo, Mapping)}
    if changes is None:
        return current, False
    if not isinstance(changes, Mapping):
        raise EditError("The photo changes could not be read.")
    wanted: Dict[str, Optional[Any]] = {role: photo for role, photo in current.items()}
    for role, value in changes.items():
        if role not in PHOTO_ROLES:
            raise EditError("The photo changes could not be read.")
        if role not in current:
            if value in (None, ""):
                continue
            raise EditError(f"This design has no {role} photo to change. Design a new video to add one.")
        wanted[role] = None if value in (None, "") else value
    chosen = story_photo_set({role: value for role, value in wanted.items() if value is not None})
    for role, value in wanted.items():
        if value is not None and role not in chosen:
            raise EditError("Photos must be secure (https) links, and each photo can be used once.")
    removed = any(role not in chosen for role in current)
    return chosen, removed
