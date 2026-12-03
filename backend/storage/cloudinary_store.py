"""Permanent storage for videos a user chooses to save (paid videos only).

Rendered MP4s live on the server for 10 days; a saved copy goes to Cloudinary
so it stays available. Uses Cloudinary's signed upload REST endpoint.

Configure with either CLOUDINARY_URL (cloudinary://<key>:<secret>@<cloud>) or
CLOUDINARY_CLOUD_NAME + CLOUDINARY_API_KEY + CLOUDINARY_API_SECRET.
Optional: CLOUDINARY_FOLDER (default "invitavideos/saved").
Set CLOUDINARY_VIDEO_SAVE_ENABLED=true to allow new saves. Defaults to off.
"""
from __future__ import annotations

import hashlib
import os
import time
from pathlib import Path
from typing import Dict, Optional
from urllib.parse import urlparse

import httpx


def _credentials() -> Optional[Dict[str, str]]:
    url = os.environ.get("CLOUDINARY_URL", "").strip()
    if url:
        parsed = urlparse(url)
        if parsed.scheme == "cloudinary" and parsed.hostname and parsed.username and parsed.password:
            return {"cloud": parsed.hostname, "key": parsed.username, "secret": parsed.password}
    cloud = os.environ.get("CLOUDINARY_CLOUD_NAME", "").strip()
    key = os.environ.get("CLOUDINARY_API_KEY", "").strip()
    secret = os.environ.get("CLOUDINARY_API_SECRET", "").strip()
    if cloud and key and secret:
        return {"cloud": cloud, "key": key, "secret": secret}
    return None


def configured() -> bool:
    return _credentials() is not None


def video_saving_available() -> bool:
    enabled = os.environ.get("CLOUDINARY_VIDEO_SAVE_ENABLED", "").strip().lower()
    return enabled in {"1", "true", "yes", "on"} and configured()


def _sign(params: Dict[str, str], secret: str) -> str:
    to_sign = "&".join(f"{k}={params[k]}" for k in sorted(params))
    return hashlib.sha1(f"{to_sign}{secret}".encode()).hexdigest()


async def upload_video(path: Path, public_id: str) -> Dict[str, object]:
    """Uploads an MP4 and returns {url, publicId, bytes}. Raises RuntimeError on failure."""
    creds = _credentials()
    if not creds:
        raise RuntimeError("Cloudinary is not configured")
    params = {
        "folder": os.environ.get("CLOUDINARY_FOLDER", "invitavideos/saved").strip() or "invitavideos/saved",
        "overwrite": "true",
        "public_id": public_id,
        "timestamp": str(int(time.time())),
    }
    data = {**params, "api_key": creds["key"], "signature": _sign(params, creds["secret"])}
    endpoint = f"https://api.cloudinary.com/v1_1/{creds['cloud']}/video/upload"
    async with httpx.AsyncClient(timeout=httpx.Timeout(300.0, connect=15.0)) as client:
        with path.open("rb") as handle:
            response = await client.post(endpoint, data=data, files={"file": (path.name, handle, "video/mp4")})
    if response.status_code >= 400:
        try:
            message = response.json().get("error", {}).get("message") or response.text
        except ValueError:
            message = response.text
        raise RuntimeError(f"Cloudinary upload failed ({response.status_code}): {message[:300]}")
    body = response.json()
    return {"url": body.get("secure_url") or body.get("url"), "publicId": body.get("public_id"), "bytes": body.get("bytes")}
