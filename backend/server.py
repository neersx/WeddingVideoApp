from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Form, BackgroundTasks, Header, Depends, Request
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response, StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import DuplicateKeyError
from billing import catalog, pricing, wallet
from geoip import client_ip, country_for_ip
from dreamwedds import available_dreamwedds_templates, normalize_dreamwedds_request
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from jose import jwt as jose_jwt
import os
import time
import logging
import traceback
import httpx
import uuid
import asyncio
import re
import ipaddress
import socket
import secrets
import hashlib
import json
import mimetypes
import shutil
from collections import defaultdict, deque
from urllib.parse import urlparse
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta, timezone

ROOT_DIR = Path(__file__).parent

# Select the backend configuration before reading any application settings.
# Values supplied by the host environment keep priority over dotenv files.
APP_ENV = os.environ.get('APP_ENV', 'development').strip().lower()
if APP_ENV not in {'development', 'production'}:
    raise RuntimeError("APP_ENV must be either 'development' or 'production'")

load_dotenv(ROOT_DIR / f'.env.{APP_ENV}')

# Preserve the original local .env as a development-only fallback while the
# project transitions to environment-specific files. It is never loaded in
# production, which prevents local settings from leaking into a production run.
if APP_ENV == 'development':
    load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
db_name = os.environ.get('DB_NAME', 'invitavideodb')
storage_backend = os.environ.get('STORAGE_BACKEND', 'memory').strip().lower()
if storage_backend not in {'memory', 'mongodb'}:
    raise RuntimeError("STORAGE_BACKEND must be either 'memory' or 'mongodb'")
RENDER_SERVICE_URL = os.environ.get('RENDER_SERVICE_URL', 'http://localhost:4001')
INTERNAL_BASE_URL = os.environ.get('INTERNAL_BASE_URL', 'http://localhost:8001')
# Free videos render at a lower frame rate to cut render cost (fewer frames);
# paid videos keep the full frame rate. Both tunable via env.
FREE_VIDEO_FPS = int(os.environ.get('FREE_VIDEO_FPS', '24'))
PAID_VIDEO_FPS = int(os.environ.get('PAID_VIDEO_FPS', '30'))
GOOGLE_CLIENT_ID = os.environ.get('GOOGLE_CLIENT_ID', '').strip()
GOOGLE_CLIENT_IDS = [client_id.strip() for client_id in GOOGLE_CLIENT_ID.split(',') if client_id.strip()]
DISABLE_GOOGLE_AUTH = os.environ.get('DISABLE_GOOGLE_AUTH', 'false').strip().lower() in {'1', 'true', 'yes', 'on'}
CONFIGURED_ADMIN_EMAILS = {
    email.strip().lower()
    for email in os.environ.get('ADMIN_EMAILS', '').split(',')
    if email.strip()
}
ADMIN_EMAILS = CONFIGURED_ADMIN_EMAILS or {'neer19ultimate@gmail.com'}
# Native app sign-ins carry the iOS/Android OAuth client ID in the token's azp
# claim; those clients can't produce a reCAPTCHA v3 web token, so they bypass it.
MOBILE_GOOGLE_CLIENT_IDS = {
    client_id.strip()
    for client_id in os.environ.get('MOBILE_GOOGLE_CLIENT_IDS', '').split(',')
    if client_id.strip()
}
# First-party session tokens: after a Google/Apple sign-in is verified, we mint
# our own signed session JWT and the app uses THAT as the Bearer thereafter.
# This decouples us from the provider token's lifetime (critical for Apple, whose
# identity tokens are short-lived and can't be silently refreshed).
SESSION_SECRET = os.environ.get('SESSION_SECRET', '').strip() or 'insecure-dev-session-secret-change-me-in-prod'
SESSION_TTL_DAYS = int(os.environ.get('SESSION_TTL_DAYS', '30'))
# Guest (signed-out) sessions for the native apps. App Store Guideline 5.1.1(v)
# forbids requiring registration for features that aren't account-based, and
# rendering a video isn't — so the app can mint a guest session from a device id
# and render without signing in. Guests are native-only (the web app never calls
# /auth/guest), carry no personal data, and are capped per device per day.
GUEST_PROVIDER = 'guest'
GUEST_SUB_PREFIX = 'guest:'
GUEST_DAILY_RENDER_LIMIT = int(os.environ.get('GUEST_DAILY_RENDER_LIMIT', '2'))
# Guest sessions are cheap to re-mint (the device id is stored locally and never
# changes), so they don't need the 30-day life a real sign-in gets.
GUEST_SESSION_TTL_DAYS = int(os.environ.get('GUEST_SESSION_TTL_DAYS', '7'))
# Third-party partners rendering programmatically via an API key. Not
# credit-gated or recaptcha-gated like guest/web traffic, but still rate
# limited per key so one partner can't exhaust the render worker.
API_CLIENT_PROVIDER = 'api_client'
API_KEY_PREFIX = 'sk_live_'
DEFAULT_API_CLIENT_RPM = int(os.environ.get('DEFAULT_API_CLIENT_RPM', '30'))
DEFAULT_API_CLIENT_MAX_CONCURRENT = int(os.environ.get('DEFAULT_API_CLIENT_MAX_CONCURRENT', '5'))
# Sign in with Apple. The native flow issues identity tokens whose `aud` is the
# app's bundle id and `iss` is Apple. Accept one or more bundle ids (comma-sep).
APPLE_ISSUER = 'https://appleid.apple.com'
APPLE_KEYS_URL = 'https://appleid.apple.com/auth/keys'
APPLE_AUDIENCES = [
    a.strip() for a in os.environ.get('APPLE_BUNDLE_IDS', 'com.invitavideos.app').split(',') if a.strip()
]
_apple_jwks_cache = {'keys': None, 'fetched': 0.0}
# Centralized error log retention — bounds the error_logs collection so it
# can't grow forever (see _ensure_error_log_indexes, a Mongo TTL index).
ERROR_LOG_RETENTION_DAYS = int(os.environ.get('ERROR_LOG_RETENTION_DAYS', '90'))
ERROR_LOG_CATEGORIES = {"login", "payment", "rendering", "image_upload", "download", "unhandled"}
RECAPTCHA_SECRET_KEY = os.environ.get('RECAPTCHA_SECRET_KEY', '').strip()
RECAPTCHA_EXPECTED_ACTION = os.environ.get('RECAPTCHA_EXPECTED_ACTION', 'render_video').strip()
try:
    RECAPTCHA_SCORE_THRESHOLD = float(os.environ.get('RECAPTCHA_SCORE_THRESHOLD', '0.5') or '0.5')
except ValueError:
    RECAPTCHA_SCORE_THRESHOLD = 0.5
# How long a /verify-human pass stays usable. Long enough to fill the wizard
# (photos + music) without re-checking, short enough that a scraped pass isn't
# a durable bypass.
try:
    HUMAN_PASS_TTL_MINUTES = int(os.environ.get('HUMAN_PASS_TTL_MINUTES', '45') or '45')
except ValueError:
    HUMAN_PASS_TTL_MINUTES = 45
UPLOADS_DIR = ROOT_DIR / 'uploads'
RENDERS_DIR = ROOT_DIR / 'renders'
MUSIC_DIR = ROOT_DIR / 'music'
TEMPLATE_ASSETS_DIR = ROOT_DIR / 'template-assets'
TEMPLATE_DEMOS_DIR = ROOT_DIR / 'template-demos'
UPLOADS_DIR.mkdir(exist_ok=True)
RENDERS_DIR.mkdir(exist_ok=True)
TEMPLATE_ASSETS_DIR.mkdir(exist_ok=True)
TEMPLATE_DEMOS_DIR.mkdir(exist_ok=True)

# How long a rendered .mp4 stays downloadable before the background cleanup
# loop deletes it (the render's database record and history are kept).
RENDER_FILE_RETENTION_DAYS = 10
RENDER_CLEANUP_INTERVAL_SECONDS = 3600

ALLOWED_IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp'}
ALLOWED_TEMPLATE_ASSET_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.svg', '.webm', '.mp4'}
TEMPLATE_ASSET_LAYERS = {'base', 'background', 'midground', 'foreground', 'overlay', 'watermark'}
TEMPLATE_SCREEN_SELECTOR_MODES = {'all', 'first', 'center', 'last', 'selected', 'all-except'}
BUNDLED_TEMPLATE_ASSETS = [
    {
        "id": "asset-ivory-chapel-background",
        "name": "Ivory Chapel Background",
        "filename": "ivory-chapel-background.png",
        "tags": ["christian", "wedding", "ivory-chapel", "sacred", "timeless", "background"],
    },
    {
        "id": "asset-garden-vows-background",
        "name": "Garden Vows Background",
        "filename": "garden-vows-background.png",
        "tags": ["christian", "wedding", "garden-vows", "outdoor", "contemporary", "background"],
    },
    {
        "id": "asset-emerald-nikah-background",
        "name": "Emerald Nikah Background",
        "filename": "emerald-nikah-background.png",
        "tags": ["muslim", "nikah", "emerald", "traditional", "lantern", "background"],
    },
    {
        "id": "asset-moonlit-noor-background",
        "name": "Moonlit Noor Background",
        "filename": "moonlit-noor-background.png",
        "tags": ["muslim", "wedding", "moonlit-noor", "cinematic", "evening", "background"],
    },
    {
        "id": "asset-ivory-chapel-mobile-long",
        "name": "Ivory Chapel Mobile Long",
        "filename": "ivory-chapel-mobile-long.png",
        "tags": ["christian", "wedding", "ivory-chapel", "mobile", "long-view", "background"],
    },
    {
        "id": "asset-garden-vows-mobile-long",
        "name": "Garden Vows Mobile Long",
        "filename": "garden-vows-mobile-long.png",
        "tags": ["christian", "wedding", "garden-vows", "mobile", "long-view", "background"],
    },
    {
        "id": "asset-emerald-nikah-mobile-long",
        "name": "Emerald Nikah Mobile Long",
        "filename": "emerald-nikah-mobile-long.png",
        "tags": ["muslim", "nikah", "emerald", "mobile", "long-view", "background"],
    },
    {
        "id": "asset-moonlit-noor-mobile-long",
        "name": "Moonlit Noor Mobile Long",
        "filename": "moonlit-noor-mobile-long.png",
        "tags": ["muslim", "wedding", "moonlit-noor", "mobile", "long-view", "background"],
    },
]
ROYAL_BLUSH_MIGRATION_ASSETS = [
    {
        "id": "asset-royal-blush-palace-arch",
        "name": "Royal Blush Palace Arch",
        "filename": "royal-blush-palace-arch.png",
        "tags": ["hindu", "indian", "wedding", "dreamwedds-royal-blush", "palace", "blush", "background"],
    },
    {
        "id": "asset-royal-blush-evening-palace",
        "name": "Royal Blush Evening Palace",
        "filename": "royal-blush-evening-palace.png",
        "tags": ["hindu", "indian", "wedding", "dreamwedds-royal-blush", "sunset", "palace", "background"],
    },
    {
        "id": "asset-royal-blush-floral-overlay",
        "name": "Royal Blush Floral Overlay",
        "filename": "royal-blush-floral-overlay.png",
        "tags": ["hindu", "indian", "wedding", "dreamwedds-royal-blush", "floral", "gold", "overlay", "transparent"],
    },
]
DEFAULT_TEMPLATE_SCREENS = [
    {'id': 'opening', 'role': 'first', 'label': 'Opening'},
    {'id': 'message', 'role': 'center', 'label': 'Message'},
    {'id': 'photos', 'role': 'center', 'label': 'Photos'},
    {'id': 'schedule', 'role': 'center', 'label': 'Event details'},
    {'id': 'closing', 'role': 'last', 'label': 'Closing'},
]

# Bundled royalty-free music library. Files live in /app/backend/music/.
MUSIC_LIBRARY = [
    {
        "id": "tere-sang",
        "title": "Tere Sang (With You)",
        "mood": "Hindi · Romantic ballad",
        "filename": "tere-sang.mp3",
        "duration": 120,
        "credit": "Selectric Music & Lyrics",
        "categories": ["Wedding", "Engagement"],
    },
    {
        "id": "wedding-romantic",
        "title": "Wedding Romantic",
        "mood": "Cinematic · Ceremony",
        "filename": "wedding-romantic.mp3",
        "duration": 86,
        "credit": "Leberch",
        "categories": ["Wedding"],
    },
    {
        "id": "romantic-adventure",
        "title": "Romantic Adventure",
        "mood": "Uplifting · Cinematic",
        "filename": "romantic-adventure.mp3",
        "duration": 140,
        "credit": "Paul Yudin",
        "categories": ["Wedding", "Engagement"],
    },
    {
        "id": "romantic",
        "title": "Romantic",
        "mood": "Soft · Intimate",
        "filename": "romantic.mp3",
        "duration": 35,
        "credit": "PrettyJohn1",
        "categories": ["Wedding", "Engagement", "Birthday"],
    },
    {
        "id": "hindi-love-rap",
        "title": "Hindi Love Rap",
        "mood": "Trap · Hip-hop duet",
        "filename": "hindi-love-rap.mp3",
        "duration": 210,
        "credit": "Rahul Sapkal",
        "categories": ["Birthday"],
    },
]
MUSIC_BY_ID = {t["id"]: t for t in MUSIC_LIBRARY}

# Pseudo-track: not a file, a passthrough for a user-supplied public audio URL.
# Selecting it sends musicId="my-music" + customMusicUrl; resolution happens in
# create_render (falls back to the template's admin-set URL, then the bundled
# default, if the user's link is missing or unreachable).
MY_MUSIC_TRACK_ID = "my-music"
MY_MUSIC_TRACK = {
    "id": MY_MUSIC_TRACK_ID,
    "title": "My Music",
    "mood": "Paste a link to your own song",
    "duration": 0,
    "credit": "",
    "categories": [],
    "isCustomUrl": True,
}


async def list_music_tracks():
    """Return bundled tracks plus admin-uploaded tracks persisted in MongoDB."""
    dynamic = await db.music.find().to_list(500)
    overrides = {track.get("id"): track for track in dynamic}
    bundled = [{**track, **overrides[track["id"]]} if track["id"] in overrides else track for track in MUSIC_LIBRARY]
    return [MY_MUSIC_TRACK] + bundled + [track for track in dynamic if track.get("id") not in MUSIC_BY_ID]


async def find_music_track(music_id: str):
    if music_id == MY_MUSIC_TRACK_ID:
        return MY_MUSIC_TRACK
    override = await db.music.find_one({"id": music_id})
    if override:
        return override
    track = MUSIC_BY_ID.get(music_id)
    if track:
        return track
    return None

DEFAULT_TEMPLATE_DOCUMENTS = [
    {
        "_id": "circle-the-date",
        "id": "circle-the-date",
        "name": "Circle the Date",
        "desc": "A newspaper save-the-date: your names headline the front page of The Wedding Times over a halftone photo, the date is circled in red on the society calendar, and an EXTRA! EXTRA! front page spins in.",
        "category": "Wedding",
        "style": "Newspaper Save the Date",
        "swatch": ["#F2ECDF", "#1E1A16", "#D7262E", "#8F877C"],
        "bg": "#F2ECDF",
        "text": "#1E1A16",
        "font": "'Playfair Display', serif",
        "defaultMusicId": "romantic",
        "settings": {"minImages": 0, "maxImages": 2, "durations": [15, 20, 30], "pricing": {"default": 0, "byDuration": {}}},
        "isActive": True,
        "sortOrder": 1,
    },
    {
        "_id": "text-message",
        "id": "text-message",
        "name": "Text Message",
        "desc": "Save-the-date told as a text conversation: typing dots, a save-the-date card in the thread, and a delighted reply.",
        "category": "Wedding",
        "style": "Chat Save the Date",
        "swatch": ["#F6F3EF", "#F3D9DC", "#3478F6", "#C9A15B"],
        "bg": "#F6F3EF",
        "text": "#1C1B1F",
        "font": "'Inter', sans-serif",
        "defaultMusicId": "wedding-romantic",
        "settings": {"minImages": 0, "maxImages": 1, "durations": [15, 20, 30], "usesPhotos": False, "pricing": {"default": 0, "byDuration": {}}},
        "isActive": True,
        "sortOrder": 2,
    },
    {
        "_id": "boarding-pass",
        "id": "boarding-pass",
        "name": "Boarding Pass",
        "desc": "Destination save-the-date: a plane draws its route, a boarding pass fills itself in and a Save the Date stamp lands.",
        "category": "Wedding",
        "style": "Destination Save the Date",
        "swatch": ["#BFE1F2", "#F7E6D6", "#1F2A44", "#E4572E"],
        "bg": "#BFE1F2",
        "text": "#1F2A44",
        "font": "'Space Mono', monospace",
        "defaultMusicId": "romantic-adventure",
        "settings": {"minImages": 0, "maxImages": 1, "durations": [15, 20, 30], "usesPhotos": False, "pricing": {"default": 0, "byDuration": {}}},
        "isActive": True,
        "sortOrder": 3,
    },
    {
        "_id": "paper-suite",
        "id": "paper-suite",
        "name": "Paper Suite",
        "desc": "A luxury invitation suite on sage linen: a wax-sealed envelope opens, photo prints land one by one, every event has its own card, and it ends on the full invitation.",
        "category": "Wedding",
        "style": "Classic Stationery",
        "swatch": ["#B7C3B4", "#5F7E9C", "#8E2438", "#FDFCF8"],
        "bg": "#B7C3B4",
        "text": "#26303A",
        "font": "'Bodoni Moda', serif",
        "defaultMusicId": "romantic",
        "settings": {"minImages": 0, "maxImages": 5, "durations": [10, 20, 30], "pricing": {"default": 0, "byDuration": {}}},
        "isActive": True,
        "sortOrder": 4,
    },
    {
        "_id": "marigold",
        "id": "marigold",
        "name": "Marigold",
        "desc": "Rustic-luxe traditional. Burnt orange, gold, floating petals.",
        "category": "Wedding",
        "swatch": ["#C55A36", "#D4AF37", "#F8AB5B", "#FFF8F0"],
        "bg": "#FFF8F0",
        "text": "#4A2545",
        "font": "'Playfair Display', serif",
        "isActive": True,
        "sortOrder": 10,
    },
    {
        "_id": "midnight",
        "id": "midnight",
        "name": "Midnight",
        "desc": "Dark romance. Cinematic black, gold typography, starfield.",
        "category": "Wedding",
        "swatch": ["#0B0B0F", "#2B1B3D", "#D4AF37", "#7A5C9E"],
        "bg": "#0B0B0F",
        "text": "#E7D9F2",
        "font": "'Cormorant Garamond', serif",
        "isActive": True,
        "sortOrder": 20,
    },
    {
        "_id": "heartbeat",
        "id": "heartbeat",
        "name": "Heartbeat",
        "desc": "Beating heart intro, blush photobook with floating date bar, romantic invitation.",
        "category": "Wedding",
        "swatch": ["#B4405F", "#F5D0D8", "#C7A365", "#FFF7F0"],
        "bg": "#FFF7F0",
        "text": "#7A1E3A",
        "font": "'Dancing Script', cursive",
        "isActive": True,
        "sortOrder": 30,
    },
    {
        "_id": "story",
        "id": "story",
        "name": "Story",
        "desc": "Editorial full-bleed photos, huge bold date reveal, chapter-by-chapter invitation.",
        "category": "Wedding",
        "swatch": ["#7A9B76", "#F4EFE6", "#A67B39", "#1F1F1F"],
        "bg": "#1F1F1F",
        "text": "#F4EFE6",
        "font": "'Cormorant Garamond', serif",
        "isActive": True,
        "sortOrder": 40,
    },
    {
        "_id": "poster",
        "id": "poster",
        "name": "Poster",
        "desc": "Your wedding as a film poster: names as the title, starring cards, events as showtime tickets and a red curtain that closes on the date.",
        "category": "Wedding",
        "swatch": ["#15130F", "#B3202A", "#F6EBD8", "#FF6B5E"],
        "bg": "#B3202A",
        "text": "#F6EBD8",
        "font": "'Instrument Serif', serif",
        "isActive": True,
        "sortOrder": 50,
    },
    {
        "_id": "showcase",
        "id": "showcase",
        "name": "Showcase",
        "desc": "Premium promo. Three animated wedding-website heroes with cinematic camera moves, live RSVP & countdown, Invita Videos logo outro.",
        "category": "Wedding",
        "swatch": ["#0E0D0B", "#B08D57", "#7A9B76", "#F5EFE2"],
        "bg": "#0E0D0B",
        "text": "#B08D57",
        "font": "'Playfair Display', serif",
        "isActive": True,
        "sortOrder": 60,
    },
    {
        "_id": "engagement-glow",
        "id": "engagement-glow",
        "name": "Engagement Glow",
        "desc": "A lantern-lit courtyard engagement invitation with carved sandstone arches, warm brass and an indigo evening sky.",
        "category": "Engagement",
        "swatch": ["#101D35", "#BC7850", "#E3B878", "#FFF0D5"],
        "bg": "#101D35",
        "text": "#FFF0D5",
        "settings": {"minImages": 0},
        "font": "'Cormorant Garamond', serif",
        "isActive": True,
        "sortOrder": 10,
    },
    {
        "_id": "royal-palace",
        "id": "royal-palace",
        "name": "Royal Palace",
        "desc": "A Hindu wedding in Jaipur's Pink City: elephants salute at a palace gate under ॥ श्री गणेशाय नमः ॥, photos open in Hawa Mahal windows, a kalash for every event and diyas over a rangoli.",
        "category": "Wedding",
        "swatch": ["#E39880", "#B3202E", "#D9A94E", "#FFF8EC"],
        "bg": "#E39880",
        "text": "#5A0F1E",
        "font": "'Playfair Display', serif",
        "isActive": True,
        "sortOrder": 70,
    },
    {
        "_id": "royal-scroll",
        "id": "royal-scroll",
        "name": "Royal Scroll",
        "desc": "A royal proclamation: the wax seal splits, the parchment unrolls and the invitation, date and programme are written in calligraphy.",
        "category": "Wedding",
        "style": "Royal Proclamation",
        "swatch": ["#4A0C1C", "#A3192F", "#F3E2BE", "#C9A15B"],
        "bg": "#4A0C1C",
        "text": "#F2DDA0",
        "font": "'Allura', cursive",
        "defaultMusicId": "tere-sang",
        "settings": {"minImages": 0, "maxImages": 1, "durations": [20, 30], "pricing": {"default": 0, "byDuration": {}}},
        "isActive": True,
        "sortOrder": 71,
    },
    {
        "_id": "moonlit-garden",
        "id": "moonlit-garden",
        "name": "Moonlit Garden",
        "desc": "A night palace mirrored in a garden pool: moonrise, floating diyas, a walk through arches, portraits in a moonlit arch and sky lanterns.",
        "category": "Wedding",
        "style": "Moonlit Mughal Garden",
        "swatch": ["#081428", "#1C3A5E", "#F4E2A6", "#E8D7A8"],
        "bg": "#081428",
        "text": "#F4E2A6",
        "font": "'Allura', cursive",
        "defaultMusicId": "romantic",
        "settings": {"minImages": 0, "maxImages": 4, "durations": [20, 30], "pricing": {"default": 0, "byDuration": {}}},
        "isActive": True,
        "sortOrder": 72,
    },
    {
        "_id": "dreamwedds-royal-blush",
        "id": "dreamwedds-royal-blush",
        "name": "Royal Blush Wedding",
        "desc": "DreamWedds Indian invitation with blush florals, champagne-gold details, couple portraits, ceremony date and venue.",
        "category": "DreamWedds",
        "style": "Indian Royal Romance",
        "swatch": ["#6F2946", "#D8A0AD", "#D5AF67", "#FFF8F1"],
        "bg": "#FFF8F1",
        "text": "#4A2034",
        "font": "'Cormorant Garamond', serif",
        "settings": {
            "minImages": 1,
            "maxImages": 4,
            "durations": [30],
            "pricing": {"default": 0, "byDuration": {}},
        },
        "isActive": True,
        "sortOrder": 10,
    },
    {
        "_id": "dreamwedds-emerald-nikah",
        "id": "dreamwedds-emerald-nikah",
        "name": "Emerald Nikah",
        "desc": "DreamWedds Muslim Nikah invitation with emerald arches, ivory florals, antique-gold lanterns, couple portraits, ceremony date and venue.",
        "category": "DreamWedds",
        "style": "Muslim Emerald Elegance",
        "swatch": ["#063F32", "#01271F", "#D7B56D", "#FFF7E5"],
        "bg": "#01271F",
        "text": "#FFF7E5",
        "font": "'Cormorant Garamond', serif",
        "settings": {
            "minImages": 1,
            "maxImages": 8,
            "durations": [30, 34, 38, 42, 46, 50, 54, 58],
            "pricing": {"default": 0, "byDuration": {}},
        },
        "isActive": True,
        "sortOrder": 20,
    },
    {
        # AI Story: Claude designs the whole video (ai/story_director.py). Only
        # the DreamWedds AI endpoint renders it, so it is never listed (inactive)
        # and has its own category, kept out of the template AI planner's catalog.
        "_id": "dreamwedds-ai-story",
        "id": "dreamwedds-ai-story",
        "name": "AI Story",
        "desc": "A DreamWedds invitation designed by AI for each wedding: palette, art, copy and motion from the tradition, place and events.",
        "category": "DreamWedds AI",
        "style": "AI designed",
        "swatch": ["#1E2B3A", "#B08D57", "#7A1F2B", "#F7F1E6"],
        "bg": "#F7F1E6",
        "text": "#1E2B3A",
        "font": "'Cormorant Garamond', serif",
        "defaultMusicId": "romantic",
        "settings": {
            "minImages": 0,
            "maxImages": 3,
            "durations": list(range(20, 31)),
            "pricing": {"default": 0, "byDuration": {}},
        },
        "isActive": False,
        "sortOrder": 30,
    },
    {
        "_id": "ring-reveal",
        "id": "ring-reveal",
        "name": "Ring Reveal",
        "desc": "A garden engagement ceremony invitation with jasmine, olive stationery and a glowing solitaire.",
        "category": "Engagement",
        "swatch": ["#35421E", "#B89A52", "#F4E7C7", "#738254"],
        "bg": "#F4E7C7",
        "text": "#35421E",
        "font": "'Cormorant Garamond', serif",
        "settings": {"minImages": 0},
        "isActive": True,
        "sortOrder": 20,
    },
    {
        "_id": "velvet-ring",
        "id": "velvet-ring",
        "name": "Velvet Ring",
        "desc": "A candlelit engagement ceremony invitation with burgundy velvet, antique gold and a glowing solitaire.",
        "category": "Engagement",
        "swatch": ["#FFF1D6", "#B89A52", "#390D20", "#74213B"],
        "bg": "#390D20",
        "text": "#FFF1D6",
        "font": "'Cormorant Garamond', serif",
        "settings": {"minImages": 0},
        "isActive": True,
        "sortOrder": 21,
    },
    {
        "_id": "confetti-pop",
        "id": "confetti-pop",
        "name": "Confetti Pop",
        "desc": "Balloon Pop birthday invite that adapts to the age: bouncy balloons, bunting and a candle blow-out for kids; gold disco and a champagne toast for grown-ups. One photo, or an illustrated backdrop.",
        "category": "Birthday",
        "swatch": ["#FF5A7A", "#FFD447", "#42C6D7", "#7454D8"],
        "bg": "#FFF6D8",
        "text": "#24213A",
        "font": "'Fredoka', sans-serif",
        "settings": {"minImages": 0, "maxImages": 1, "age": True, "durations": [10, 20, 30], "pricing": {"default": 0, "byDuration": {}}},
        "isActive": True,
        "sortOrder": 10,
    },
    {
        "_id": "birthday-era-v1",
        "id": "birthday-era-v1",
        "name": "Birthday Era",
        "desc": "Emotional cinematic birthday reel with warm film tones, four-photo storytelling, gentle motion and a branded InvitaVideos outro.",
        "category": "Birthday",
        "style": "Trendy Beat Sync",
        "duration": 30,
        "maxImages": 4,
        "swatch": ["#9C6249", "#4B302A", "#F1B56B", "#FFF7EA"],
        "bg": "#4B302A",
        "text": "#FFF7EA",
        "font": "'Cormorant Garamond', serif",
        "isActive": True,
        "sortOrder": 5,
    },
    {
        "_id": "golden-hour",
        "id": "golden-hour",
        "name": "Golden Hour",
        "desc": "Luxury cinematic birthday short film with warm sunset light, editorial typography, moving golden reflections and a branded InvitaVideos outro.",
        "category": "Birthday",
        "style": "Cinematic Editorial",
        "duration": 30,
        "maxImages": 3,
        "settings": {"minImages": 1, "maxImages": 3, "durations": [10, 20, 30], "pricing": {"default": 0, "byDuration": {}}},
        "swatch": ["#0D0A09", "#2C1A15", "#D9AE65", "#FFF7EA"],
        "bg": "#2C1A15",
        "text": "#FFF7EA",
        "font": "'Cormorant Garamond', serif",
        "isActive": True,
        "sortOrder": 15,
    },
    {
        "_id": "from-my-heart-cinematic",
        "id": "from-my-heart-cinematic",
        "name": "From My Heart",
        "desc": "A heartfelt, relationship-aware message reel with warm cinematic tones, per-photo messages and a personal sign-off.",
        "category": "Heartfelt",
        "style": "Emotional Cinematic",
        "duration": 30,
        "maxImages": 5,
        "swatch": ["#7A1E3A", "#D98774", "#F1B56B", "#FFF7EA"],
        "bg": "#2A0E1B",
        "text": "#FFF7EA",
        "font": "'Cormorant Garamond', serif",
        # Settings describe what THIS video can render and the limits the form
        # must enforce. Capability-gated fields appear only when supported here.
        "settings": {
            "minImages": 3,
            "maxImages": 5,
            "maxSlides": 5,
            "durations": [10, 20, 30],
            # Shorter reels hold fewer photos. Effective max = this map's value for
            # the chosen duration, falling back to maxImages.
            "imagesPerDuration": {"10": 3, "20": 4, "30": 5},
            "captionPerImage": True,
            # No standalone opening/closing message fields: the first and last
            # image messages ARE the opening and closing text (the render gives
            # those two slides a longer, emphasised beat). See the render service
            # (FromMyHeart.tsx / ForeverSpecial.tsx).
            "perImageMessage": {"supported": True, "maxLength": 120},
            "eventDate": {"supported": True},
            "relationship": {"supported": True},
        },
        "isActive": True,
        "sortOrder": 5,
    },
    {
        "_id": "forever-special",
        "id": "forever-special",
        "name": "Forever Special",
        "desc": "A message-first reel in soft rose-gold — each photo holds for a breath before its words rise, alternating between a full-screen reveal and a bottom message panel.",
        "category": "Heartfelt",
        "style": "Emotional Cinematic",
        "duration": 30,
        "maxImages": 5,
        "swatch": ["#3B1220", "#D98F7B", "#F3B6B0", "#FFF7F2"],
        "bg": "#2A1016",
        "text": "#FFF7F2",
        "font": "'Cormorant Garamond', serif",
        # Same settings contract as From My Heart — this template is a visual
        # variant within the same Heartfelt category, not a different form.
        "settings": {
            "minImages": 3,
            "maxImages": 5,
            "maxSlides": 5,
            "durations": [10, 20, 30],
            "imagesPerDuration": {"10": 3, "20": 4, "30": 5},
            "captionPerImage": True,
            # No standalone opening/closing message fields — the first and last
            # image messages serve as the opening and closing text. See the
            # matching note on from-my-heart-cinematic above.
            "perImageMessage": {"supported": True, "maxLength": 120},
            "eventDate": {"supported": True},
            "relationship": {"supported": True},
        },
        "isActive": True,
        "sortOrder": 6,
    },
    {
        "_id": "journey",
        "id": "journey",
        "name": "Journey",
        "desc": "A chronological photo-timeline: a full-bleed opening, then each moment as its own captioned chapter with date, closing on a look ahead.",
        "category": "Timeline",
        "style": "Cinematic Timeline",
        "swatch": ["#1A1526", "#6D3B8F", "#C58BD8", "#F3E6C4"],
        "bg": "#1A1526",
        "text": "#F5EEFF",
        "font": "'Cormorant Garamond', serif",
        "settings": {
            # Duration is derived from screen count, not user-picked: each screen
            # (opening + every moment + closing + branding) runs secondsPerScreen.
            "durationMode": "perScreen",
            "secondsPerScreen": 3.5,
            "durations": [],
            "timeline": {"minItems": 3, "maxItems": 12, "fixedScreens": 3},
            # Capabilities enabled for THIS template — the Timeline category's
            # capability-gated fields appear only because these are supported here.
            "eventDate": {"supported": True},
            "introBackgroundImage": {"supported": True},
            "introTitle": {"supported": True, "maxLength": 70},
            "introMessage": {"supported": True, "maxLength": 200},
            "timelineItems": {"supported": True},
            "finalBackgroundImage": {"supported": True},
            "finalTitle": {"supported": True, "maxLength": 70},
            "finalMessage": {"supported": True, "maxLength": 200},
            "relationship": {"supported": True},
            "pricing": {"default": 0, "byDuration": {}},
        },
        "isActive": True,
        "sortOrder": 10,
    },
    {
        "_id": "cascade",
        "id": "cascade",
        "name": "Cascade",
        "desc": "The same chronological timeline as Journey, with a vertical slide — each chapter glides down from the top over the last.",
        "category": "Timeline",
        "style": "Vertical Slide Timeline",
        "swatch": ["#1A1526", "#6D3B8F", "#C58BD8", "#F3E6C4"],
        "bg": "#1A1526",
        "text": "#F5EEFF",
        "font": "'Cormorant Garamond', serif",
        # Identical rules/contract to Journey — only the on-screen transition
        # differs (vertical slide vs. cross-fade). Slides hold a second longer
        # than Journey (3.5s vs 2.5s) so the vertical motion reads less rushed.
        "settings": {
            "durationMode": "perScreen",
            "secondsPerScreen": 3.5,
            "durations": [],
            "timeline": {"minItems": 3, "maxItems": 12, "fixedScreens": 3},
            "eventDate": {"supported": True},
            "introBackgroundImage": {"supported": True},
            "introTitle": {"supported": True, "maxLength": 70},
            "introMessage": {"supported": True, "maxLength": 200},
            "timelineItems": {"supported": True},
            "finalBackgroundImage": {"supported": True},
            "finalTitle": {"supported": True, "maxLength": 70},
            "finalMessage": {"supported": True, "maxLength": 200},
            "relationship": {"supported": True},
            "pricing": {"default": 0, "byDuration": {}},
        },
        "isActive": True,
        "sortOrder": 20,
    },
]

# Relationship catalog for relationship-driven templates ("From My Heart").
# One row per sender->recipient pairing; drives select options AND copy tokens
# so template text personalizes without any hardcoded "wife"/"mother".
RELATIONSHIPS = {
    "husband-wife":    {"label": "To my Wife",     "recipientTerm": "wife",     "senderTerm": "husband",  "recipientPronoun": "her"},
    "wife-husband":    {"label": "To my Husband",  "recipientTerm": "husband",  "senderTerm": "wife",     "recipientPronoun": "his"},
    "brother-sister":  {"label": "To my Sister",   "recipientTerm": "sister",   "senderTerm": "brother",  "recipientPronoun": "her"},
    "sister-brother":  {"label": "To my Brother",  "recipientTerm": "brother",  "senderTerm": "sister",   "recipientPronoun": "his"},
    "son-mother":      {"label": "To my Mother",   "recipientTerm": "mother",   "senderTerm": "son",      "recipientPronoun": "her"},
    "daughter-father": {"label": "To my Father",   "recipientTerm": "father",   "senderTerm": "daughter", "recipientPronoun": "his"},
    "friend-friend":   {"label": "To my Friend",   "recipientTerm": "friend",   "senderTerm": "friend",   "recipientPronoun": "their"},
}


def _relationship_options():
    return [{"value": key, "label": value["label"]} for key, value in RELATIONSHIPS.items()]


# Occasions for the "Heartfelt" category — a personal message reel can mark any
# of these (or none). Labels double as {{occasion}} copy tokens.
OCCASIONS = {
    "birthday": "Birthday",
    "anniversary": "Anniversary",
    "mothers-day": "Mother's Day",
    "fathers-day": "Father's Day",
    "valentines-day": "Valentine's Day",
    "thank-you": "Thank You",
    "congratulations": "Congratulations",
    "miss-you": "Missing You",
    "just-because": "Just Because",
}


def _occasion_options():
    return [{"value": key, "label": label} for key, label in OCCASIONS.items()]


# Occasions for the "Timeline" category — journeys aren't all relationship-driven
# (travel, graduation, childhood), so this list is broader and the relationship
# field is optional for these. Labels double as {{occasion}} copy tokens.
TIMELINE_OCCASIONS = {
    "birthday": "Birthday",
    "anniversary": "Anniversary",
    "love-story": "Love Story",
    "friendship": "Friendship",
    "childhood-journey": "Childhood Journey",
    "family-memories": "Family Memories",
    "travel-memories": "Travel Memories",
    "graduation": "Graduation",
    "custom": "Custom",
}


def _timeline_occasion_options():
    return [{"value": key, "label": label} for key, label in TIMELINE_OCCASIONS.items()]


_MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]


def _format_month_year(value) -> str:
    """Turn a stored 'YYYY-MM' month value into a display label ('June 2015').
    Falls back to the raw value if it isn't in that shape."""
    text = str(value or "").strip()
    match = re.fullmatch(r"(\d{4})-(\d{2})", text)
    if not match:
        return text
    year, month = int(match.group(1)), int(match.group(2))
    if 1 <= month <= 12:
        return f"{_MONTH_NAMES[month - 1]} {year}"
    return text


# First-class category documents. A category owns the IDENTITY fields (who the
# video is about); capability-gated fields (marked with "capability") appear only
# when the chosen template supports that capability. Categories without a doc
# here (Wedding/Engagement/Birthday) fall back to the client's legacy form.
CATEGORY_TYPES = ["invitation", "personal"]
DEFAULT_CATEGORY_TYPE = "personal"

# Only offered for templates whose settings enable "age" (see resolve_template_form).
BIRTHDAY_AGE_FIELD = {
    "key": "age", "type": "number", "label": "Turning (age)", "placeholder": "5", "maxLength": 3,
    "help": "Shown as the big number. Ages 1–12 get the kids' party style.", "capability": "age",
}

DEFAULT_CATEGORY_DOCUMENTS = [
    {
        "_id": "wedding",
        "id": "wedding",
        "name": "Wedding",
        "type": "invitation",
        "description": "Classic wedding invitation with couple names, venue and an event schedule.",
        "icon": "💍",
        "sharedSteps": ["photos", "music"],
        "form": {
            "fields": [
                {"key": "partnerOne", "type": "text", "label": "Partner 1", "placeholder": "Aarav", "required": True},
                {"key": "partnerTwo", "type": "text", "label": "Partner 2", "placeholder": "Meera", "required": True},
                {"key": "eventDate", "type": "date", "label": "Event date"},
                {"key": "venueName", "type": "text", "label": "Venue", "placeholder": "The Grand Palace"},
                {"key": "city", "type": "text", "label": "City", "placeholder": "Jaipur"},
                {"key": "message", "type": "textarea", "label": "Message to guests",
                 "placeholder": "Join us as we begin our forever…", "maxLength": 120},
                {"key": "schedule", "type": "repeater", "label": "Event schedule", "max": 6,
                 "itemFields": [
                     {"key": "name", "placeholder": "Haldi"},
                     {"key": "time", "placeholder": "10:00 AM"},
                 ],
                 "default": [
                     {"name": "Haldi", "time": "10:00 AM"},
                     {"name": "Sangeet", "time": "7:00 PM"},
                     {"name": "Wedding", "time": "11:30 AM"},
                 ]},
            ]
        },
        "isActive": True,
        "sortOrder": 10,
    },
    {
        "_id": "engagement",
        "id": "engagement",
        "name": "Engagement",
        "type": "invitation",
        "description": "Engagement ceremony invitation with couple names, date and venue.",
        "icon": "💐",
        "sharedSteps": ["photos", "music"],
        "form": {
            "fields": [
                {"key": "partnerOne", "type": "text", "label": "Partner 1", "placeholder": "Aarav", "required": True},
                {"key": "partnerTwo", "type": "text", "label": "Partner 2", "placeholder": "Meera", "required": True},
                {"key": "eventDate", "type": "date", "label": "Event date"},
                {"key": "venueName", "type": "text", "label": "Venue", "placeholder": "The Grand Palace"},
                {"key": "city", "type": "text", "label": "City", "placeholder": "Jaipur"},
                {"key": "message", "type": "textarea", "label": "Message to guests",
                 "placeholder": "Celebrate our engagement with us…", "maxLength": 120},
            ]
        },
        "isActive": True,
        "sortOrder": 20,
    },
    {
        "_id": "birthday",
        "id": "birthday",
        "name": "Birthday",
        "type": "invitation",
        "description": "Birthday invitation with the celebrant's name, date and venue.",
        "icon": "🎂",
        "sharedSteps": ["photos", "music"],
        "form": {
            "fields": [
                {"key": "firstName", "type": "text", "label": "First name", "placeholder": "Ava", "required": True},
                {"key": "lastName", "type": "text", "label": "Last name", "placeholder": "Sharma"},
                BIRTHDAY_AGE_FIELD,
                {"key": "eventDate", "type": "date", "label": "Event date"},
                {"key": "venueName", "type": "text", "label": "Venue", "placeholder": "The Grand Palace"},
                {"key": "city", "type": "text", "label": "City", "placeholder": "Jaipur"},
                {"key": "message", "type": "textarea", "label": "Message to guests",
                 "placeholder": "Come celebrate with us…", "maxLength": 120},
            ]
        },
        "isActive": True,
        "sortOrder": 30,
    },
    {
        "_id": "heartfelt",
        "id": "heartfelt",
        "name": "Heartfelt",
        "type": "personal",
        "description": "Personal message reels for the people you love — birthdays, Mother's Day, thank-yous, or just because.",
        "icon": "❤️",
        "sharedSteps": ["photos", "music"],
        "form": {
            "fields": [
                {"key": "celebrantName", "type": "text", "label": "Who is this for?",
                 "placeholder": "Richa", "required": True},
                {"key": "senderName", "type": "text", "label": "Your name",
                 "placeholder": "Neeraj", "required": False},
                {"key": "relationshipType", "type": "select", "label": "Your relationship",
                 "optionsRef": "relationships", "required": True},
                {"key": "occasion", "type": "select", "label": "Occasion",
                 "options": _occasion_options(), "required": False},
                {"key": "eventDate", "type": "date", "label": "Special date",
                 "required": False, "capability": "eventDate"},
                {"key": "introMessage", "type": "textarea", "label": "Opening message",
                 "placeholder": "Happy birthday to someone truly special…",
                 "maxLength": 120, "capability": "introMessage"},
                {"key": "finalMessage", "type": "textarea", "label": "Closing message",
                 "placeholder": "Here's to you, today and always ❤️",
                 "maxLength": 120, "capability": "finalMessage"},
            ]
        },
        "isActive": True,
        "sortOrder": 5,
    },
    {
        "_id": "timeline",
        "id": "timeline",
        "name": "Timeline",
        "type": "personal",
        "description": "Tell a story chapter by chapter — a chronological journey of moments, each with its own photo, date and message.",
        "icon": "🕰️",
        # No shared photos step: every image lives inside the form (opening,
        # per-moment, closing). Music is still a shared step.
        "sharedSteps": ["music"],
        "form": {
            "fields": [
                {"key": "celebrantName", "type": "text", "label": "Who is this timeline for?",
                 "placeholder": "Richa", "required": True, "maxLength": 50},
                {"key": "senderName", "type": "text", "label": "Your name",
                 "placeholder": "Neeraj", "required": False, "maxLength": 50},
                # Optional: journeys like travel/graduation aren't relationship-driven.
                {"key": "relationshipType", "type": "select", "label": "Your relationship (optional)",
                 "optionsRef": "relationships", "required": False},
                {"key": "occasion", "type": "select", "label": "Timeline occasion",
                 "options": _timeline_occasion_options(), "required": True},
                {"key": "customOccasion", "type": "text", "label": "Custom occasion name",
                 "placeholder": "Our First Home", "required": False, "maxLength": 40,
                 "description": "Only used when the occasion above is set to Custom."},
                {"key": "eventDate", "type": "date", "label": "Celebration date (optional)",
                 "required": False, "capability": "eventDate"},
                {"key": "introBackgroundImage", "type": "image", "label": "Opening background image",
                 "required": True, "capability": "introBackgroundImage"},
                {"key": "introTitle", "type": "text", "label": "Opening title",
                 "placeholder": "A Journey Through Beautiful Memories",
                 "required": True, "maxLength": 70, "capability": "introTitle"},
                {"key": "introMessage", "type": "textarea", "label": "Opening message",
                 "placeholder": "Every picture holds a memory, and every memory tells a part of your beautiful story.",
                 "required": False, "maxLength": 200, "capability": "introMessage"},
                {"key": "timelineItems", "type": "repeater", "label": "Timeline moments",
                 "description": "Add 3–12 moments — they're arranged in date order automatically.",
                 "required": True, "minItems": 3, "maxItems": 12,
                 "addButtonLabel": "Add timeline moment", "capability": "timelineItems",
                 "itemFields": [
                     {"key": "backgroundImage", "type": "image", "label": "Background image", "required": True},
                     {"key": "title", "type": "text", "label": "Moment title",
                      "placeholder": "The Day We First Met", "required": True, "maxLength": 65},
                     {"key": "monthYear", "type": "month", "label": "Month and year", "required": True},
                     {"key": "message", "type": "textarea", "label": "Moment message",
                      "placeholder": "A simple hello became the beginning of our most beautiful story.",
                      "required": True, "maxLength": 220},
                 ]},
                {"key": "finalBackgroundImage", "type": "image", "label": "Closing background image",
                 "required": True, "capability": "finalBackgroundImage"},
                {"key": "finalTitle", "type": "text", "label": "Closing title",
                 "placeholder": "And the Story Continues…",
                 "required": True, "maxLength": 70, "capability": "finalTitle"},
                {"key": "finalMessage", "type": "textarea", "label": "Closing message",
                 "placeholder": "Here's to every memory we've created and all the beautiful moments still waiting for us.",
                 "required": True, "maxLength": 200, "capability": "finalMessage"},
            ]
        },
        "isActive": True,
        "sortOrder": 40,
    },
]

app = FastAPI(
    title="DreamWedds Render API",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    openapi_tags=[
        {"name": "Renders", "description": "Create and track video render jobs."},
        {
            "name": "API Clients",
            "description": "Admin-only: issue and manage partner API keys for uncapped, "
            "rate-limited third-party render automation (see POST /renders auth).",
        },
    ],
)
api_router = APIRouter(prefix="/api")


class _InMemoryInsertResult:
    def __init__(self, inserted_id: str):
        self.inserted_id = inserted_id


class _InMemoryUpdateResult:
    def __init__(self, matched_count: int):
        self.matched_count = matched_count


class _InMemoryDeleteResult:
    def __init__(self, deleted_count: int):
        self.deleted_count = deleted_count


class _InMemoryCursor:
    def __init__(self, documents):
        self._documents = list(documents)

    def sort(self, key: str, direction: int):
        reverse = direction < 0
        self._documents.sort(key=lambda doc: doc.get(key), reverse=reverse)
        return self

    async def to_list(self, length: int):
        return self._documents[:length]


def _op_match(actual, expected, present=True):
    """Supports the small slice of query operators the billing module (and
    migrations) need ($gte/$gt/$lte/$lt/$ne/$in/$exists) alongside plain
    equality. `present` tells $exists whether the key was actually in the
    document, since a missing key and a key set to None both read as None
    via dict.get()."""
    if isinstance(expected, dict) and any(k.startswith("$") for k in expected):
        for op, value in expected.items():
            if op == "$exists" and bool(value) != present:
                return False
            elif op == "$gte" and not (actual is not None and actual >= value):
                return False
            elif op == "$gt" and not (actual is not None and actual > value):
                return False
            elif op == "$lte" and not (actual is not None and actual <= value):
                return False
            elif op == "$lt" and not (actual is not None and actual < value):
                return False
            elif op == "$ne" and actual == value:
                return False
            elif op == "$in" and actual not in value:
                return False
        return True
    return actual == expected


def _matches(doc, filter_query):
    return all(_op_match(doc.get(key), value, key in doc) for key, value in filter_query.items())


def _apply_update(document, update):
    if "$set" in update:
        document.update(update["$set"])
    if "$inc" in update:
        for key, delta in update["$inc"].items():
            document[key] = document.get(key, 0) + delta
    if "$push" in update:
        for key, value in update["$push"].items():
            document[key] = [*(document.get(key) or []), value]
    return document


class _InMemoryCollection:
    def __init__(self, unique_fields=None):
        self._documents = {}
        # Each entry is a tuple of field names enforced as jointly unique
        # across documents, emulating a MongoDB unique index for tests/dev.
        self._unique_fields = unique_fields or []

    def _check_unique(self, document, ignore_id=None):
        for fields in self._unique_fields:
            key = tuple(document.get(f) for f in fields)
            if any(v is None for v in key):
                continue  # sparse: unenforced when any part of the key is absent
            for other_id, other in self._documents.items():
                if other_id == ignore_id:
                    continue
                if tuple(other.get(f) for f in fields) == key:
                    raise DuplicateKeyError(f"duplicate key on {fields}")

    async def insert_one(self, document):
        self._check_unique(document)
        self._documents[document["_id"]] = dict(document)
        return _InMemoryInsertResult(document["_id"])

    async def update_one(self, filter_query, update):
        document = await self.find_one(filter_query)
        if not document:
            return _InMemoryUpdateResult(0)
        _apply_update(document, update)
        self._documents[document["_id"]] = document
        return _InMemoryUpdateResult(1)

    async def find_one_and_update(self, filter_query, update, return_document=None):
        document = await self.find_one(filter_query)
        if not document:
            return None
        _apply_update(document, update)
        self._documents[document["_id"]] = document
        return dict(document)

    async def find_one(self, filter_query):
        document = next(
            (doc for doc in self._documents.values() if _matches(doc, filter_query)),
            None,
        )
        return dict(document) if document else None

    async def delete_one(self, filter_query):
        document = next(
            (doc for doc in self._documents.values() if _matches(doc, filter_query)),
            None,
        )
        if document:
            del self._documents[document["_id"]]
            return _InMemoryDeleteResult(1)
        return _InMemoryDeleteResult(0)

    async def delete_many(self, filter_query):
        ids = [doc["_id"] for doc in self._documents.values() if _matches(doc, filter_query)]
        for doc_id in ids:
            del self._documents[doc_id]
        return _InMemoryDeleteResult(len(ids))

    async def count_documents(self, filter_query):
        return sum(1 for document in self._documents.values() if _matches(document, filter_query))

    def find(self, filter_query=None):
        filter_query = filter_query or {}
        documents = [doc for doc in self._documents.values() if _matches(doc, filter_query)]
        return _InMemoryCursor(documents)

    async def create_index(self, *args, **kwargs):
        return None


class _InMemoryDB:
    def __init__(self):
        self.renders = _InMemoryCollection()
        self.new_year_videos = _InMemoryCollection()
        self.users = _InMemoryCollection()
        self.templates = _InMemoryCollection()
        self.media_assets = _InMemoryCollection()
        self.template_asset_placements = _InMemoryCollection()
        self.music = _InMemoryCollection()
        self.categories = _InMemoryCollection()
        # --- billing ---
        self.wallets = _InMemoryCollection()
        self.wallet_transactions = _InMemoryCollection(unique_fields=[("idempotencyKey",)])
        self.credit_packs = _InMemoryCollection()
        self.payments = _InMemoryCollection(unique_fields=[("razorpayOrderId",)])
        self.coupons = _InMemoryCollection(unique_fields=[("code",)])
        self.coupon_redemptions = _InMemoryCollection(unique_fields=[("couponId", "userId")])
        self.pack_discounts = _InMemoryCollection()
        self.error_logs = _InMemoryCollection()
        self.api_clients = _InMemoryCollection(unique_fields=[("hashedKey",)])
        self.app_config = _InMemoryCollection()
        self.ai_logs = _InMemoryCollection()
        self.ai_prompts = _InMemoryCollection()
        self.ai_story_prompts = _InMemoryCollection()
        self.ai_story_test_runs = _InMemoryCollection()
        self.ai_story_test_results = _InMemoryCollection()


client = None
db = _InMemoryDB()


class Couple(BaseModel):
    partnerOne: str
    partnerTwo: str


class Venue(BaseModel):
    name: str = ""
    city: str = ""


class ScheduleItem(BaseModel):
    isMain: bool = False
    backgroundStyle: Optional[str] = None
    name: str
    time: str
    venue: str = ""
    imageUrl: str = ""


class RenderImage(BaseModel):
    imageUrl: str
    text: str = ""


class RenderRequest(BaseModel):
    template: str = "marigold"
    category: str = ""
    # couple is optional now: data-driven categories send a generic `fields` bag
    # instead, and the adapter derives couple from it for backward compatibility.
    couple: Optional[Couple] = None
    fields: Dict[str, Any] = Field(default_factory=dict)
    eventDate: str = ""
    venue: Venue = Field(default_factory=Venue)
    message: str = ""
    displayMessage: str = ""
    photos: List[str] = Field(default_factory=list)
    # Preferred image payload: photo + its caption travel together.
    images: List[RenderImage] = Field(default_factory=list)
    musicUrl: Optional[str] = None
    musicId: Optional[str] = None
    # Set alongside musicId="my-music" when the user pastes their own public
    # audio link. Falls back per-template if missing/unreachable — see
    # resolve_music_url().
    customMusicUrl: Optional[str] = None
    schedule: List[ScheduleItem] = Field(default_factory=list)
    durationInSeconds: int = 30
    tags: List[str] = Field(default_factory=list)
    recaptchaToken: Optional[str] = None
    # Pass issued by /verify-human earlier in the wizard (see create_human_pass).
    # Preferred over recaptchaToken so the check fails while the user is still
    # filling the form rather than after they've uploaded every photo.
    humanToken: Optional[str] = None
    # "Try it" for a paid length: no charge, but the video is watermarked, can't
    # be downloaded or shared, and is unlocked (re-rendered clean) with credits.
    preview: bool = False


class VerifyHumanRequest(BaseModel):
    recaptchaToken: Optional[str] = None


class GoogleLoginRequest(BaseModel):
    credential: str
    # Client-reported device class ("iOS Phone", "iPad", "Android Phone",
    # "Android Tablet", "Web", ...) — stored on the user for support/diagnostics,
    # never trusted for anything security-relevant.
    source: Optional[str] = None
    # Two-letter country guessed by the client (from its time zone), used only
    # for the admin dashboard's users-by-country when no proxy header has one.
    country: Optional[str] = None


class AppleLoginRequest(BaseModel):
    identityToken: str
    # Apple returns the user's name/email only on the FIRST authorization, via the
    # native flow (not inside every token), so the client forwards them once here.
    fullName: Optional[str] = None
    email: Optional[str] = None
    source: Optional[str] = None
    country: Optional[str] = None


class GuestLoginRequest(BaseModel):
    # A UUID the app generates once and persists on-device (never a real
    # identifier — no IDFA/IMEI/etc). Used only to key the daily render limit;
    # never surfaced to the web app or treated as a real account.
    deviceId: str
    source: Optional[str] = None


class GoogleUser(BaseModel):
    sub: str
    email: str
    name: str = ""
    picture: str = ""
    email_verified: bool = False
    azp: str = ""
    provider: str = "google"
    # True when this identity was established by the native iOS/Android app.
    # Native clients can't produce a reCAPTCHA v3 web token, so they skip that
    # check. Derived from the Google `azp` claim (native OAuth client id) or the
    # Apple flow, then carried in the session JWT — `azp` itself only exists on a
    # raw Google id token, not on our own session tokens.
    native_client: bool = False
    # Set for identities authenticated via an API key (see require_api_or_google_user).
    # Carries the client's own per-key rate limit so the render endpoint doesn't
    # need a second DB lookup to enforce it.
    api_client_id: Optional[str] = None
    api_rate_limit_rpm: int = DEFAULT_API_CLIENT_RPM
    api_max_concurrent: int = DEFAULT_API_CLIENT_MAX_CONCURRENT


class TemplateUpdateRequest(BaseModel):
    category: str
    isActive: bool = True
    sortOrder: int = 100
    defaultMusicId: Optional[str] = None
    name: Optional[str] = None
    desc: Optional[str] = None
    style: Optional[str] = None
    bg: Optional[str] = None
    text: Optional[str] = None
    font: Optional[str] = None
    swatch: Optional[List[str]] = None
    screens: Optional[List[Dict[str, Any]]] = None
    settings: Optional[Dict[str, Any]] = None
    primaryCategoryId: Optional[str] = None
    facets: Optional[Dict[str, List[str]]] = None
    qualityProfile: Optional[Dict[str, Any]] = None


class TemplatePlacementCreateRequest(BaseModel):
    assetId: str
    layer: str = "background"
    screenSelector: Dict[str, Any] = Field(default_factory=lambda: {"mode": "all", "screenIds": []})
    zIndex: int = 10
    opacity: float = 1.0
    blendMode: str = "normal"
    layout: Dict[str, Any] = Field(default_factory=lambda: {"fit": "cover", "positionX": 50, "positionY": 50, "scale": 1, "rotation": 0})
    timing: Dict[str, Any] = Field(default_factory=lambda: {"startOffsetSeconds": 0, "endOffsetSeconds": None, "loop": True})
    animation: Dict[str, Any] = Field(default_factory=lambda: {"preset": "none"})
    behavior: str = "stack"
    isActive: bool = True
    sortOrder: int = 100


class TemplatePlacementUpdateRequest(BaseModel):
    layer: Optional[str] = None
    screenSelector: Optional[Dict[str, Any]] = None
    zIndex: Optional[int] = None
    opacity: Optional[float] = None
    blendMode: Optional[str] = None
    layout: Optional[Dict[str, Any]] = None
    timing: Optional[Dict[str, Any]] = None
    animation: Optional[Dict[str, Any]] = None
    behavior: Optional[str] = None
    isActive: Optional[bool] = None
    sortOrder: Optional[int] = None


class MediaAssetUpdateRequest(BaseModel):
    name: Optional[str] = None
    tags: Optional[List[str]] = None
    status: Optional[str] = None


class MusicUpdateRequest(BaseModel):
    categories: List[str] = Field(default_factory=list)


class TemplateSettingsRequest(BaseModel):
    settings: Dict[str, Any] = Field(default_factory=dict)


class CreateFlowConfigRequest(BaseModel):
    # {event: {"default" | audience: templateId | null}}; null/"" clears an override.
    defaults: Dict[str, Dict[str, Optional[str]]]


class TemplateAudiencesRequest(BaseModel):
    audiences: List[str]


class TemplateOrderRequest(BaseModel):
    ids: List[str]


class CategoryFormRequest(BaseModel):
    name: str
    type: str = DEFAULT_CATEGORY_TYPE
    description: str = ""
    icon: str = "✨"
    form: Dict[str, Any] = Field(default_factory=dict)
    sharedSteps: List[str] = Field(default_factory=lambda: ["photos", "music"])
    isActive: bool = True
    sortOrder: int = 100


class ApiClientCreateRequest(BaseModel):
    name: str
    contactEmail: str
    requestsPerMinute: int = DEFAULT_API_CLIENT_RPM
    maxConcurrentRenders: int = DEFAULT_API_CLIENT_MAX_CONCURRENT


class ApiClientUpdateRequest(BaseModel):
    isActive: Optional[bool] = None
    requestsPerMinute: Optional[int] = None
    maxConcurrentRenders: Optional[int] = None


class ApiClientResponse(BaseModel):
    id: str
    name: str
    contactEmail: str
    # First chars of the issued key (e.g. "sk_live_bb21b8…") — enough to tell
    # keys apart in a list. The full key is never retrievable after issuance.
    keyPrefix: str
    requestsPerMinute: int
    maxConcurrentRenders: int
    isActive: bool
    created_at: str
    lastUsedAt: Optional[str] = None


class ApiClientCreateResponse(BaseModel):
    # Only ever present in the response to the create call itself — shown
    # once, never persisted or returned by GET/PATCH.
    apiKey: str
    client: ApiClientResponse


def _redact_email(email: str) -> str:
    """`ada@example.com` -> `a**@example.com`. Enough to correlate a support
    report with a log line without writing the address itself to the log."""
    if not email or "@" not in email:
        return "<none>"
    local, _, domain = email.partition("@")
    return f"{local[:1]}**@{domain}"


def _redact_sub(sub: str) -> str:
    """Provider subject ids are stable account identifiers, so log only enough to
    tell two accounts apart across lines (`apple:0016..a3f1`)."""
    if not sub:
        return "<none>"
    provider, _, raw = sub.partition(":")
    if not raw:
        provider, raw = "", sub
    tail = raw if len(raw) <= 12 else f"{raw[:4]}..{raw[-4:]}"
    return f"{provider}:{tail}" if provider else tail


def _sanitize_login_source(source: Optional[str]) -> str:
    """Clamp the client-reported device class before it's stored — it's a free
    text field from the client, so treat it as untrusted input, not an enum."""
    value = (source or "").strip()
    return value[:40] if value else "Unknown"


def _login_error_text(exc: HTTPException) -> str:
    return f"{exc.status_code}: {exc.detail}"[:500]


def _unverified_sub(token: str, provider: str) -> Optional[str]:
    """Best-effort account id from a login token that failed verification, so a
    failed attempt can still be recorded against the right user doc. Reads the
    `sub` claim WITHOUT verifying the signature — fine here because the result
    is only ever used as an update_one filter (never created, never trusted for
    identity/authorization), same namespacing as the verified path."""
    try:
        claims = jose_jwt.get_unverified_claims(token)
    except Exception:  # noqa: BLE001
        return None
    sub = claims.get("sub")
    if not sub:
        return None
    return f"apple:{sub}" if provider == "apple" else str(sub)


async def _record_login_success(sub: str, source: str):
    try:
        await db.users.update_one(
            {"_id": sub},
            {"$set": {
                "lastLoggedInSource": source,
                "lastLoggedInError": None,
                "lastLoggedInAt": datetime.now(timezone.utc).isoformat(),
            }},
        )
    except Exception:  # noqa: BLE001 — diagnostics must never break a successful login
        logger.exception("Auth: failed to record login success for %s", _redact_sub(sub))


async def _record_login_failure(sub: Optional[str], detail: str):
    """No-op if we can't identify the account (garbage token, unrelated 4xx before
    a sub was ever read) — never upserts, so a failed attempt can't create a
    user doc or write into one that doesn't already exist."""
    if not sub:
        return
    try:
        await db.users.update_one(
            {"_id": sub},
            {"$set": {
                "lastLoggedInError": detail,
                "lastLoggedInErrorAt": datetime.now(timezone.utc).isoformat(),
            }},
        )
    except Exception:  # noqa: BLE001 — diagnostics must never mask the real error
        logger.exception("Auth: failed to record login failure for %s", _redact_sub(sub))


async def log_error(
    category: str,
    message: str,
    *,
    detail: Optional[str] = None,
    severity: str = "error",
    status_code: Optional[int] = None,
    path: Optional[str] = None,
    user: Optional[GoogleUser] = None,
    source: Optional[str] = None,
    error_id: Optional[str] = None,
    context: Optional[Dict[str, Any]] = None,
) -> None:
    """Central write path for the errorLogs collection — every error-prone
    flow (login, payment, rendering, image upload, download, plus any
    unhandled exception) funnels through here so the Admin Portal has one
    place to search/filter/triage failures, instead of grepping server logs
    per incident (see the iPad Apple sign-in 500 that started this).

    Never raises: a logging failure must never break the request it's
    describing. `category` isn't hard-validated against ERROR_LOG_CATEGORIES
    (a typo shouldn't drop the log), just recorded as given."""
    try:
        doc = {
            "_id": uuid.uuid4().hex,
            "category": (category or "unhandled")[:40],
            "severity": severity if severity in ("error", "warning") else "error",
            "message": (message or "")[:300],
            "detail": (detail or "")[:2000] or None,
            "statusCode": status_code,
            "path": path,
            "userId": _redact_sub(user.sub) if user and user.sub else None,
            "userEmail": _redact_email(user.email) if user and user.email else None,
            "source": source,
            "errorId": error_id,
            "context": context or None,
            "resolved": False,
            # A real BSON Date (not the ISO string every other collection uses)
            # — required for the Mongo TTL index in _ensure_error_log_indexes
            # to auto-expire old entries.
            "created_at": datetime.now(timezone.utc),
        }
        await db.error_logs.insert_one(doc)
    except Exception:  # noqa: BLE001 — logging the error must never mask it
        logger.exception("Failed to write error log (category=%s): %s", category, message)


async def _ensure_error_log_indexes():
    """TTL index bounds collection growth to ERROR_LOG_RETENTION_DAYS; the
    compound index supports the admin listing's category+date filter/sort.

    Mongo rejects create_index on an existing index whose options differ, so
    if ERROR_LOG_RETENTION_DAYS is ever changed, drop the stale TTL index
    first rather than erroring at startup."""
    if not hasattr(db.error_logs, "index_information"):
        return
    ttl_seconds = ERROR_LOG_RETENTION_DAYS * 86400
    indexes = await db.error_logs.index_information()
    for index_name, index in indexes.items():
        if index.get("key") == [("created_at", 1)] and index.get("expireAfterSeconds") != ttl_seconds:
            logger.info("Replacing error_logs TTL index %s (retention changed)", index_name)
            await db.error_logs.drop_index(index_name)
    await db.error_logs.create_index("created_at", expireAfterSeconds=ttl_seconds)
    await db.error_logs.create_index([("category", 1), ("created_at", -1)])
    await db.error_logs.create_index("resolved")


def _user_doc_from_google_user(user: GoogleUser):
    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "_id": user.sub,
        "provider": user.provider or "google",
        "email": user.email,
        "name": user.name,
        "picture": user.picture,
        "email_verified": user.email_verified,
        "updated_at": now,
    }
    if (user.provider or "google") == "google":
        doc["googleSub"] = user.sub
    else:
        doc["appleSub"] = user.sub
    return doc


async def _save_google_user(user: GoogleUser):
    user_doc = _user_doc_from_google_user(user)
    existing = await db.users.find_one({"_id": user.sub})
    if existing:
        # Never blank out a stored name/email with an empty value (Apple omits
        # these on sign-ins after the first).
        if not user_doc.get("name"):
            user_doc.pop("name", None)
        if not user_doc.get("email"):
            user_doc.pop("email", None)
        await db.users.update_one({"_id": user.sub}, {"$set": user_doc})
        logger.info("Auth: signed in returning %s user %s", user_doc.get("provider"), _redact_sub(user.sub))
        return user_doc

    user_doc["created_at"] = user_doc["updated_at"]
    try:
        await db.users.insert_one(user_doc)
    except DuplicateKeyError as exc:
        # Registering a *new* account is the only place a stale index can bite.
        # A legacy non-sparse unique index on googleSub/appleSub indexes every
        # user missing that field under a single `null`, so the first Apple user
        # registers and every later one collides — surfacing as an unhandled
        # E11000 (bare HTTP 500) on a device that just happens to be signing in
        # with an account we've never seen. _ensure_user_auth_indexes() repairs
        # that, but it only runs at startup, so a server that hasn't restarted
        # since it shipped still carries the bad index. Repair in place and retry
        # once rather than failing a legitimate sign-up.
        logger.warning(
            "Auth: duplicate key registering new %s user %s (%s) — repairing user indexes and retrying",
            user_doc.get("provider"), _redact_sub(user.sub), exc,
        )
        try:
            await _ensure_user_auth_indexes()
        except Exception:  # noqa: BLE001 — repair is best-effort; the retry still gets a chance
            logger.exception("Auth: user index repair failed")
        try:
            await db.users.insert_one(user_doc)
        except DuplicateKeyError:
            logger.exception(
                "Auth: could not register new %s user %s after index repair",
                user_doc.get("provider"), _redact_sub(user.sub),
            )
            raise HTTPException(
                status_code=500, detail="Could not create your account. Please try again.",
            ) from exc
    logger.info("Auth: registered new %s user %s", user_doc.get("provider"), _redact_sub(user.sub))
    await _grant_welcome_credits(user.sub)
    return user_doc


async def _grant_welcome_credits(sub: str):
    """One-time onboarding credits for a new account. Idempotent on the user id,
    so a retried sign-up never grants twice. Never blocks sign-in."""
    if pricing.WELCOME_CREDITS <= 0:
        return
    try:
        await wallet.grant(db, sub, pricing.WELCOME_CREDITS, "welcome", sub, f"welcome:{sub}")
    except Exception:  # noqa: BLE001
        logger.exception("Auth: could not grant welcome credits to %s", _redact_sub(sub))


async def _ensure_user_auth_indexes():
    """Create provider-specific identity indexes without indexing missing IDs.

    A non-sparse unique index on ``googleSub`` also indexes Apple users as a
    single ``null`` value. That lets the first Apple user register, then makes
    every subsequent Apple insert fail with E11000/HTTP 500. Repair the legacy
    index in place before creating sparse unique indexes for both providers.

    Also called on the duplicate-key path in _save_google_user, so it has to be
    safe to run against the in-memory backend (which has no real indexes).
    """
    if not hasattr(db.users, "index_information"):
        return

    indexes = await db.users.index_information()
    provider_fields = ("googleSub", "appleSub")

    for index_name, index in indexes.items():
        keys = index.get("key", [])
        indexed_provider = next(
            (field for field in provider_fields if keys == [(field, 1)]),
            None,
        )
        if indexed_provider and (not index.get("unique") or not index.get("sparse")):
            logger.info("Replacing legacy users index %s with a sparse unique index", index_name)
            await db.users.drop_index(index_name)

    await db.users.create_index("email")
    await db.users.create_index("googleSub", unique=True, sparse=True)
    await db.users.create_index("appleSub", unique=True, sparse=True)
    # Logged so a sign-in 500 can be diagnosed from the deploy's own logs without
    # needing shell access to the database.
    logger.info("Auth: users indexes now %s", sorted(await db.users.index_information()))


def create_human_pass(result: Optional[dict]) -> str:
    """Mint a short-lived pass proving reCAPTCHA already succeeded for this
    session of the create wizard.

    reCAPTCHA v3 tokens are single-use and expire in ~2 minutes, so they can't be
    minted at the start of the form and spent at the end. Instead /verify-human
    redeems the token immediately and hands back this pass, which the client
    presents when it finally submits the render. Carries the verification
    metadata so the render doc's audit record stays identical."""
    now = datetime.now(timezone.utc)
    payload = {
        "typ": "human",
        "iss": "invitavideos",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=HUMAN_PASS_TTL_MINUTES)).timestamp()),
        # None when reCAPTCHA isn't configured (local dev) — mirrors
        # verify_recaptcha_token returning None so nothing is recorded.
        "recaptcha": None if result is None else {
            "score": result.get("score"),
            "action": result.get("action"),
            "hostname": result.get("hostname"),
        },
    }
    return jose_jwt.encode(payload, SESSION_SECRET, algorithm="HS256")


def _verify_human_pass(token: Optional[str]) -> Optional[dict]:
    """Return the pass's recorded reCAPTCHA metadata dict for a valid, unexpired
    pass; None if the pass is missing, malformed, expired or not a human pass.

    A valid pass whose check ran without reCAPTCHA configured yields {} — falsy
    like a failure, so callers must test `is not None`, not truthiness."""
    if not token:
        return None
    try:
        payload = jose_jwt.decode(token, SESSION_SECRET, algorithms=["HS256"], options={"verify_aud": False})
    except Exception:  # noqa: BLE001 — any decode/expiry error => not a valid pass
        return None
    if payload.get("typ") != "human":
        return None
    return payload.get("recaptcha") or {}


def _is_native_client(user: GoogleUser) -> bool:
    """Whether this identity came from the native iOS/Android app.

    Two signals, checked at sign-in while the provider's own claims are still in
    hand: a Google id token whose `azp` is one of the app's OAuth client ids, or
    the Apple flow (only the native app calls /auth/apple — the web app signs in
    with Google). `native_client` covers users already restored from a session
    JWT, where neither raw claim survives."""
    if user.native_client:
        return True
    if user.provider in ("apple", GUEST_PROVIDER):
        return True
    return bool(user.azp and user.azp in MOBILE_GOOGLE_CLIENT_IDS)


def _is_guest(user: GoogleUser) -> bool:
    return user.provider == GUEST_PROVIDER


def create_session_token(user: GoogleUser) -> str:
    """Mint a first-party session JWT (HS256) the app uses as its Bearer."""
    now = datetime.now(timezone.utc)
    ttl_days = GUEST_SESSION_TTL_DAYS if _is_guest(user) else SESSION_TTL_DAYS
    payload = {
        "sub": user.sub,
        "email": user.email,
        "name": user.name,
        "picture": user.picture,
        "provider": user.provider or "google",
        # Preserve "this came from the native app" across the session's lifetime;
        # the raw provider claims that prove it aren't available on later requests.
        "native": _is_native_client(user),
        "typ": "session",
        "iss": "invitavideos",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(days=ttl_days)).timestamp()),
    }
    return jose_jwt.encode(payload, SESSION_SECRET, algorithm="HS256")


def _verify_session_token(token: str) -> Optional[GoogleUser]:
    """Return the user for a valid first-party session JWT, else None (so callers
    can fall back to verifying a raw Google token for the web app)."""
    try:
        payload = jose_jwt.decode(token, SESSION_SECRET, algorithms=["HS256"], options={"verify_aud": False})
    except Exception:  # noqa: BLE001 — any decode/expiry error => not a session token
        return None
    if payload.get("typ") != "session" or not payload.get("sub"):
        return None
    provider = str(payload.get("provider", "google"))
    # Session tokens minted before the "native" claim existed have to be treated
    # as native: they were only ever issued to the app (the web app authenticates
    # with its raw Google credential), and without this every already-signed-in
    # app user would hit "reCAPTCHA verification is required" until their 30-day
    # token expired. Safe to drop this fallback once SESSION_TTL_DAYS has passed
    # since deploying the claim.
    native = bool(payload.get("native", True))
    return GoogleUser(
        sub=str(payload.get("sub", "")),
        email=str(payload.get("email", "")),
        name=str(payload.get("name", "")),
        picture=str(payload.get("picture", "")),
        email_verified=True,
        provider=provider,
        native_client=native,
    )


async def _get_apple_jwks():
    """Apple's rotating public keys, cached ~1h.

    Raises HTTPException (never lets an httpx error propagate unhandled) so a
    transient DNS/TLS/timeout blip fetching Apple's endpoint surfaces to the
    client as a diagnosable 503 instead of a bare, unlogged 500."""
    if _apple_jwks_cache["keys"] and (time.time() - _apple_jwks_cache["fetched"]) < 3600:
        return _apple_jwks_cache["keys"]
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(10, connect=5)) as hc:
            resp = await hc.get(APPLE_KEYS_URL)
        resp.raise_for_status()
        keys = resp.json().get("keys", [])
    except httpx.HTTPError as exc:
        logger.error("Failed to fetch Apple JWKS from %s: %s", APPLE_KEYS_URL, exc)
        # Serve a stale cache rather than fail outright if we have one — Apple's
        # keys rotate infrequently, so a cache that's a bit over an hour old is
        # still almost certainly valid.
        if _apple_jwks_cache["keys"]:
            return _apple_jwks_cache["keys"]
        raise HTTPException(status_code=503, detail="Could not reach Apple to verify sign-in. Please try again.") from exc
    _apple_jwks_cache["keys"] = keys
    _apple_jwks_cache["fetched"] = time.time()
    return keys


async def _verify_apple_credential(identity_token: str) -> GoogleUser:
    """Verify a Sign in with Apple identity token against Apple's public keys."""
    try:
        header = jose_jwt.get_unverified_header(identity_token)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Apple sign-in: unparseable identity token (%d chars): %s", len(identity_token or ""), exc)
        raise HTTPException(status_code=401, detail="Invalid Apple credential") from exc

    kid = header.get("kid")
    keys = await _get_apple_jwks()
    key = next((k for k in keys if k.get("kid") == kid), None)
    if not key:
        # Key may have rotated — refetch once.
        _apple_jwks_cache["keys"] = None
        keys = await _get_apple_jwks()
        key = next((k for k in keys if k.get("kid") == kid), None)
    if not key:
        logger.warning(
            "Apple sign-in: no signing key for kid=%s (Apple currently publishes %s)",
            kid, [k.get("kid") for k in keys],
        )
        raise HTTPException(status_code=401, detail="Unknown Apple signing key")

    payload = None
    last_error: Optional[Exception] = None
    for audience in APPLE_AUDIENCES:
        try:
            payload = jose_jwt.decode(
                identity_token, key, algorithms=["RS256"], audience=audience, issuer=APPLE_ISSUER,
            )
            break
        except Exception as exc:  # noqa: BLE001 — try the next allowed audience
            last_error = exc
    if payload is None:
        # Report the token's own aud/iss against what we accept: an audience
        # mismatch (a build signed with a bundle id missing from
        # APPLE_BUNDLE_IDS) is otherwise indistinguishable from an expired or
        # forged token, and both come back as the same opaque 401.
        try:
            unverified = jose_jwt.get_unverified_claims(identity_token)
            token_aud, token_iss = unverified.get("aud"), unverified.get("iss")
        except Exception:  # noqa: BLE001 — diagnostics only
            token_aud = token_iss = "<unreadable>"
        logger.warning(
            "Apple sign-in: token rejected (aud=%r iss=%r; accepted aud=%s iss=%s): %s",
            token_aud, token_iss, APPLE_AUDIENCES, APPLE_ISSUER, last_error,
        )
        raise HTTPException(status_code=401, detail="Invalid Apple credential") from last_error

    apple_sub = str(payload.get("sub", ""))
    if not apple_sub:
        logger.warning("Apple sign-in: verified token carried no `sub` claim (aud=%r)", payload.get("aud"))
        raise HTTPException(status_code=401, detail="Apple credential missing account details")
    return GoogleUser(
        # Namespace the id so Apple and Google subs can never collide in `users`.
        sub=f"apple:{apple_sub}",
        email=str(payload.get("email", "")),
        name="",
        picture="",
        email_verified=bool(payload.get("email_verified", True)),
        provider="apple",
        # Sign in with Apple is only wired up in the native app.
        native_client=True,
    )


def _verify_google_credential(credential: str) -> GoogleUser:
    if not GOOGLE_CLIENT_IDS:
        raise HTTPException(status_code=503, detail="Google login is not configured")

    try:
        payload = id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            GOOGLE_CLIENT_IDS,
        )
    except ValueError as exc:
        # The real reason (e.g. "Wrong recipient, payload audience != accepted
        # audiences" — the #1 Android cause, a client id missing from
        # GOOGLE_CLIENT_IDS) is swallowed by the generic 401 sent to the client.
        # Log it so an Android-only sign-in failure is diagnosable server-side.
        logger.warning("Google credential verification failed: %s", exc)
        raise HTTPException(status_code=401, detail="Invalid Google credential") from exc

    if payload.get("iss") not in {"accounts.google.com", "https://accounts.google.com"}:
        logger.warning("Google credential had unexpected issuer: %s", payload.get("iss"))
        raise HTTPException(status_code=401, detail="Invalid Google issuer")

    user = GoogleUser(
        sub=str(payload.get("sub", "")),
        email=str(payload.get("email", "")),
        name=str(payload.get("name", "")),
        picture=str(payload.get("picture", "")),
        email_verified=bool(payload.get("email_verified", False)),
        azp=str(payload.get("azp", "")),
    )

    if not user.sub or not user.email:
        raise HTTPException(status_code=401, detail="Google credential missing account details")

    return user


async def require_google_user(authorization: str = Header(default="")) -> GoogleUser:
    if DISABLE_GOOGLE_AUTH:
        return GoogleUser(
            sub="local-development-user",
            email=os.environ.get('DEV_USER_EMAIL', 'local-dev@invitavideos.test'),
            name="Local Development User",
            picture="",
            email_verified=True,
        )
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="Login is required to render a video")

    # First-party session token (mobile, both Google & Apple) — no external call,
    # trust its signature. Fall back to verifying a raw Google token (web app).
    session_user = _verify_session_token(token)
    if session_user:
        return session_user

    user = _verify_google_credential(token)
    await _save_google_user(user)
    return user


async def require_admin_user(user: GoogleUser = Depends(require_google_user)) -> GoogleUser:
    if ADMIN_EMAILS and user.email.lower() not in ADMIN_EMAILS:
        raise HTTPException(status_code=403, detail="Admin access is required")
    return user


async def require_registered_user(user: GoogleUser = Depends(require_google_user)) -> GoogleUser:
    """Like require_google_user, but rejects guest sessions — for endpoints that
    are genuinely account-based (My Videos, account deletion, wallet, payments).
    Guests can render; only a real sign-in unlocks these."""
    if _is_guest(user):
        raise HTTPException(status_code=401, detail="Sign in to access this")
    return user


def _api_client_sub(client_id: str) -> str:
    return f"api:{client_id}"


def _is_api_client(user: GoogleUser) -> bool:
    return user.provider == API_CLIENT_PROVIDER


def _hash_api_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


def _generate_api_key() -> tuple:
    """Mint a new API key. Returns (raw_key, hashed_key, display_prefix) — only
    the hash is ever stored; the raw key is shown to the admin exactly once."""
    raw_key = f"{API_KEY_PREFIX}{secrets.token_hex(24)}"
    display_prefix = raw_key[: len(API_KEY_PREFIX) + 6]
    return raw_key, _hash_api_key(raw_key), display_prefix


async def _verify_api_key(raw_key: str) -> GoogleUser:
    doc = await db.api_clients.find_one({"hashedKey": _hash_api_key(raw_key)})
    if not doc or not doc.get("isActive", True):
        raise HTTPException(status_code=401, detail="Invalid or revoked API key")
    await db.api_clients.update_one(
        {"_id": doc["_id"]}, {"$set": {"lastUsedAt": datetime.now(timezone.utc).isoformat()}}
    )
    return GoogleUser(
        sub=_api_client_sub(doc["_id"]),
        email=doc.get("contactEmail", ""),
        name=doc.get("name", ""),
        picture="",
        email_verified=True,
        provider=API_CLIENT_PROVIDER,
        native_client=True,
        api_client_id=doc["_id"],
        api_rate_limit_rpm=int(doc.get("requestsPerMinute") or DEFAULT_API_CLIENT_RPM),
        api_max_concurrent=int(doc.get("maxConcurrentRenders") or DEFAULT_API_CLIENT_MAX_CONCURRENT),
    )


async def require_render_user(authorization: str = Header(default="")) -> GoogleUser:
    """Identity check for /renders: accepts everything require_google_user does
    (session JWT, raw Google credential), plus a partner API key — Authorization:
    Bearer sk_live_... — for unattended third-party integrations."""
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() == "bearer" and token.startswith(API_KEY_PREFIX):
        return await _verify_api_key(token)
    return await require_google_user(authorization)


# In-process sliding-window counter, keyed by API client id. Resets on restart
# and isn't shared across instances — fine at single-process scale; move to
# Redis if the backend is ever horizontally scaled.
_api_rate_limit_windows: Dict[str, deque] = defaultdict(deque)


def _check_api_rate_limit(client_id: str, requests_per_minute: int) -> None:
    now = time.monotonic()
    window = _api_rate_limit_windows[client_id]
    cutoff = now - 60
    while window and window[0] < cutoff:
        window.popleft()
    if len(window) >= requests_per_minute:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded: this API key allows {requests_per_minute} render requests/minute",
        )
    window.append(now)


async def _check_api_concurrency(client_id: str, max_concurrent: int) -> None:
    in_flight = await db.renders.count_documents(
        {"userId": _api_client_sub(client_id), "status": {"$in": ["queued", "rendering"]}}
    )
    if in_flight >= max_concurrent:
        raise HTTPException(
            status_code=429,
            detail=f"Too many renders in flight for this API key (limit {max_concurrent}). Poll existing jobs before starting more.",
        )


def _guest_sub(device_id: str) -> str:
    return f"{GUEST_SUB_PREFIX}{device_id}"


def create_guest_user(device_id: str) -> GoogleUser:
    return GoogleUser(
        sub=_guest_sub(device_id),
        email="",
        name="Guest",
        picture="",
        email_verified=False,
        provider=GUEST_PROVIDER,
        native_client=True,
    )


async def _guest_renders_today(sub: str) -> int:
    day_start_iso = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    return await db.renders.count_documents({"userId": sub, "created_at": {"$gte": day_start_iso}})


DEFAULT_TEMPLATE_DURATIONS = [10, 20, 30]


def _normalized_template_settings(document):
    """Return the template's merged settings, deriving them from legacy fields
    (capabilities / top-level maxImages / duration) for docs seeded before the
    settings object existed."""
    settings = dict(document.get("settings") or {})
    legacy_capabilities = document.get("capabilities") or {}
    for key, value in legacy_capabilities.items():
        settings.setdefault(key, value)
    settings.setdefault("minImages", 1)
    settings.setdefault("maxImages", document.get("maxImages") or 6)
    settings.setdefault("maxSlides", settings["maxImages"])
    settings.setdefault("durations", list(DEFAULT_TEMPLATE_DURATIONS))
    # Normalize the per-duration image map to string keys / int values.
    raw_map = settings.get("imagesPerDuration") or {}
    settings["imagesPerDuration"] = {str(k): int(v) for k, v in raw_map.items() if str(v).strip()}
    if (document.get("_id") or document.get("id")) in {"marigold", "showcase", "dreamwedds-royal-blush"}:
        settings["maxImages"] = min(int(settings["maxImages"]), 4)
        settings["imagesPerDuration"] = {
            duration: min(limit, settings["maxImages"])
            for duration, limit in settings["imagesPerDuration"].items()
        }
    # Golden Hour is laid out for one to three photos (GoldenHour.tsx).
    if (document.get("_id") or document.get("id")) == "golden-hour":
        settings["minImages"] = 1
        settings["maxImages"] = settings["maxSlides"] = min(int(settings["maxImages"]), 3)
        settings["imagesPerDuration"] = {
            duration: min(limit, settings["maxImages"])
            for duration, limit in settings["imagesPerDuration"].items()
        }
    # maxSlides bounds how many photo slides the render draws (see
    # FromMyHeart.tsx / ForeverSpecial.tsx). It must never sit below the most
    # images any allowed duration lets a user upload — otherwise those extra
    # images upload and validate fine, then silently never render (a 6-image /
    # 60s reel with maxSlides=5 dropped its 6th photo). Raise it to the true
    # ceiling from imagesPerDuration, falling back to maxImages for any duration
    # without its own cap.
    overall_max = int(settings.get("maxImages") or 0)
    images_per_duration = settings["imagesPerDuration"]
    max_uploadable = max(
        (images_per_duration.get(str(int(d)), overall_max) for d in (settings.get("durations") or [])),
        default=overall_max,
    )
    settings["maxSlides"] = max(int(settings.get("maxSlides") or 0), max_uploadable)
    per_image = settings.get("perImageMessage") or {}
    settings.setdefault("captionPerImage", bool(per_image.get("supported")))
    # Admin-set fallback for "My Music" when the user's own link is missing or
    # unreachable. Empty by default (falls through to the bundled default track).
    settings.setdefault("customMusicFallbackUrl", "")
    # Credit cost per duration (billing/pricing.py). Defaults to free (0) so
    # templates seeded before pricing existed keep rendering without charge.
    pricing = dict(settings.get("pricing") or {})
    pricing.setdefault("default", 0)
    raw_pricing_map = pricing.get("byDuration") or {}
    pricing["byDuration"] = {str(k): int(v) for k, v in raw_pricing_map.items() if str(v).strip()}
    settings["pricing"] = pricing
    return settings


def _max_images_for_duration(settings, duration):
    """Effective image cap for a chosen duration: the per-duration override if
    present, otherwise the template's overall maxImages."""
    overall = int(settings.get("maxImages") or 6)
    per_duration = settings.get("imagesPerDuration") or {}
    value = per_duration.get(str(int(duration))) if duration is not None else None
    return int(value) if value else overall


def _serialize_template(document):
    category = document.get("category", "Wedding")
    primary_category_id = document.get("primaryCategoryId") or re.sub(r"[^a-z0-9]+", "-", category.lower()).strip("-")
    facets = document.get("facets") or {
        "contentTypes": ["invitation"],
        "occasions": [primary_category_id],
        "ceremonies": [],
        "cultures": [],
        "styles": [re.sub(r"[^a-z0-9]+", "-", str(document.get("style") or "").lower()).strip("-")] if document.get("style") else [],
        "themes": [],
    }
    return {
        "id": document.get("id") or document.get("_id"),
        "name": document.get("name", ""),
        "desc": document.get("desc", ""),
        "category": category,
        "primaryCategoryId": primary_category_id,
        "facets": facets,
        "screens": document.get("screens") or DEFAULT_TEMPLATE_SCREENS,
        "assetSetVersion": int(document.get("assetSetVersion", 1)),
        "qualityProfile": document.get("qualityProfile") or {},
        "swatch": document.get("swatch", []),
        "bg": document.get("bg", "#FFFFFF"),
        "text": document.get("text", "#111111"),
        "font": document.get("font", "'Playfair Display', serif"),
        "style": document.get("style", ""),
        "duration": document.get("duration"),
        "maxImages": document.get("maxImages"),
        # settings is the merged object; capabilities kept as an alias so older
        # clients reading template.capabilities keep working.
        "settings": (settings := _normalized_template_settings(document)),
        "capabilities": settings,
        "defaultMusicId": document["defaultMusicId"] if "defaultMusicId" in document else "tere-sang",
        "renderCount": int(document.get("renderCount", 0)),
        "isActive": bool(document.get("isActive", True)),
        "sortOrder": int(document.get("sortOrder", 100)),
        "demo": _serialize_template_demo(document),
        "updated_at": document.get("updated_at"),
    }


def _serialize_template_demo(document):
    """Admin-assigned demo video for public marketing pages, or None."""
    demo = document.get("demo")
    if not demo or not demo.get("video"):
        return None
    return {
        "video": demo["video"],
        "poster": demo.get("poster") or None,
        "source": demo.get("source", "upload"),
        "updated_at": demo.get("updated_at"),
    }


def _serialize_media_asset(document):
    asset_id = document.get("id") or document.get("_id")
    return {
        "id": asset_id,
        "name": document.get("name", ""),
        "type": document.get("type", "image"),
        "mimeType": document.get("mimeType", "application/octet-stream"),
        "url": f"/api/template-assets/{asset_id}/file",
        "filename": document.get("filename", ""),
        "fileSize": int(document.get("fileSize", 0)),
        "checksum": document.get("checksum", ""),
        "tags": document.get("tags", []),
        "status": document.get("status", "draft"),
        "version": int(document.get("version", 1)),
        "created_at": document.get("created_at"),
        "updated_at": document.get("updated_at"),
    }


def _serialize_template_placement(document):
    return {
        "id": document.get("id") or document.get("_id"),
        "templateId": document.get("templateId"),
        "templateVersion": int(document.get("templateVersion", 1)),
        "assetId": document.get("assetId"),
        "layer": document.get("layer", "background"),
        "screenSelector": document.get("screenSelector") or {"mode": "all", "screenIds": []},
        "zIndex": int(document.get("zIndex", 10)),
        "opacity": float(document.get("opacity", 1)),
        "blendMode": document.get("blendMode", "normal"),
        "layout": document.get("layout") or {},
        "timing": document.get("timing") or {},
        "animation": document.get("animation") or {"preset": "none"},
        "behavior": document.get("behavior", "stack"),
        "isActive": bool(document.get("isActive", True)),
        "sortOrder": int(document.get("sortOrder", 100)),
    }


def _validate_placement(values, template_doc):
    layer = values.get("layer", "background")
    if layer not in TEMPLATE_ASSET_LAYERS:
        raise HTTPException(status_code=400, detail=f"Unknown asset layer: {layer}")
    selector = values.get("screenSelector") or {}
    mode = selector.get("mode", "all")
    if mode not in TEMPLATE_SCREEN_SELECTOR_MODES:
        raise HTTPException(status_code=400, detail=f"Unknown screen selector mode: {mode}")
    known_ids = {screen["id"] for screen in (template_doc.get("screens") or DEFAULT_TEMPLATE_SCREENS)}
    selected_ids = list(dict.fromkeys(str(value) for value in selector.get("screenIds", []) if str(value)))
    unknown_ids = [screen_id for screen_id in selected_ids if screen_id not in known_ids]
    if unknown_ids:
        raise HTTPException(status_code=400, detail=f"Unknown template screen(s): {', '.join(unknown_ids)}")
    if mode in {"selected", "all-except"} and not selected_ids:
        raise HTTPException(status_code=400, detail=f"screenSelector.screenIds is required for mode '{mode}'")
    try:
        opacity = float(values.get("opacity", 1))
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="opacity must be numeric") from exc
    if opacity < 0 or opacity > 1:
        raise HTTPException(status_code=400, detail="opacity must be between 0 and 1")
    layout = dict(values.get("layout") or {})
    if layout.get("fit", "cover") not in {"cover", "contain", "fill", "none"}:
        raise HTTPException(status_code=400, detail="Unknown asset fit mode")
    try:
        position_x = float(layout.get("positionX", 50))
        position_y = float(layout.get("positionY", 50))
        scale = float(layout.get("scale", 1))
        rotation = float(layout.get("rotation", 0))
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Asset layout values must be numeric") from exc
    if not 0 <= position_x <= 100 or not 0 <= position_y <= 100:
        raise HTTPException(status_code=400, detail="Asset position must be between 0 and 100 percent")
    if not 0.1 <= scale <= 5:
        raise HTTPException(status_code=400, detail="Asset scale must be between 0.1 and 5")
    if not -360 <= rotation <= 360:
        raise HTTPException(status_code=400, detail="Asset rotation must be between -360 and 360 degrees")
    blend_mode = values.get("blendMode", "normal")
    if blend_mode not in {"normal", "multiply", "screen", "overlay", "soft-light", "lighten"}:
        raise HTTPException(status_code=400, detail="Unknown asset blend mode")
    animation = dict(values.get("animation") or {})
    if animation.get("preset", "none") not in {"none", "fade-in", "slow-zoom", "float-up", "slow-drift", "petal-fall", "rotate-slow"}:
        raise HTTPException(status_code=400, detail="Unknown asset animation preset")
    return {
        **values,
        "layer": layer,
        "screenSelector": {"mode": mode, "screenIds": selected_ids},
        "opacity": opacity,
        "blendMode": blend_mode,
        "layout": {**layout, "positionX": position_x, "positionY": position_y, "scale": scale, "rotation": rotation},
        "animation": animation,
    }


def _selector_matches_screen(selector, screen):
    mode = (selector or {}).get("mode", "all")
    ids = set((selector or {}).get("screenIds") or [])
    if mode == "all":
        return True
    if mode in {"first", "center", "last"}:
        return screen.get("role") == mode
    if mode == "selected":
        return screen.get("id") in ids
    if mode == "all-except":
        return screen.get("id") not in ids
    return False


async def resolve_template_theme(template_doc):
    """Compile published asset placements into a render-only per-screen manifest.

    The renderer receives immutable URLs and never reads MongoDB while rendering
    frames. Templates with no published placements receive an empty manifest and
    continue using their existing hardcoded visuals.
    """
    if not template_doc:
        return {"version": 1, "screens": {}}
    template_id = template_doc.get("id") or template_doc.get("_id")
    screens = template_doc.get("screens") or DEFAULT_TEMPLATE_SCREENS
    placement_docs = await db.template_asset_placements.find({"templateId": template_id}).to_list(500)
    placements = [doc for doc in placement_docs if doc.get("isActive", True)]
    asset_ids = {doc.get("assetId") for doc in placements if doc.get("assetId")}
    assets = {}
    for asset_id in asset_ids:
        asset = await db.media_assets.find_one({"_id": asset_id})
        if asset and asset.get("status") == "published":
            assets[asset_id] = asset

    resolved_screens = {}
    used_asset_ids = set()
    for screen in screens:
        layers = defaultdict(list)
        matching = sorted(
            (doc for doc in placements if doc.get("assetId") in assets and _selector_matches_screen(doc.get("screenSelector"), screen)),
            key=lambda doc: (int(doc.get("zIndex", 10)), int(doc.get("sortOrder", 100))),
        )
        for placement in matching:
            asset = assets[placement["assetId"]]
            serialized = _serialize_template_placement(placement)
            serialized.update({
                "assetType": asset.get("type", "image"),
                "mimeType": asset.get("mimeType", "application/octet-stream"),
                "url": f"{INTERNAL_BASE_URL}/api/template-assets/{asset['_id']}/file",
            })
            if serialized.get("behavior") == "replace":
                layers[serialized["layer"]].clear()
            layers[serialized["layer"]].append(serialized)
            used_asset_ids.add(asset["_id"])
        resolved_screens[screen["id"]] = {"role": screen.get("role", "center"), "layers": dict(layers)}
    return {
        "version": int(template_doc.get("assetSetVersion", 1)),
        "assetIds": sorted(used_asset_ids),
        "screens": resolved_screens,
    }


async def _bump_template_asset_version(template_id):
    await db.templates.update_one(
        {"_id": template_id},
        {"$inc": {"assetSetVersion": 1}, "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}},
    )
    updated = await db.templates.find_one({"_id": template_id})
    return int((updated or {}).get("assetSetVersion", 1))


async def _attach_template_render_counts(templates):
    for template in templates:
        template["renderCount"] = await db.renders.count_documents({"template": template["id"]})
    return templates


# Audience tags (facets.cultures) for the built-in templates. The create flow
# shows looks tagged for the visitor's region first, then "universal" ones.
# Values: "us", "indian", "muslim", "universal". Admins can change them per
# template; seeding only fills them in where they are still empty.
DEFAULT_TEMPLATE_CULTURES = {
    "circle-the-date": ["us"],
    "text-message": ["us"],
    "boarding-pass": ["us"],
    "paper-suite": ["us"],
    "marigold": ["indian"],
    "royal-palace": ["indian"],
    "royal-scroll": ["indian", "muslim"],
    "moonlit-garden": ["indian", "muslim"],
    "dreamwedds-royal-blush": ["indian"],
    "dreamwedds-emerald-nikah": ["muslim"],
    "midnight": ["universal"],
    "heartbeat": ["universal"],
    "story": ["universal"],
    "poster": ["universal"],
    "showcase": ["universal"],
    "engagement-glow": ["universal"],
    "ring-reveal": ["universal"],
    "velvet-ring": ["universal"],
    "confetti-pop": ["universal"],
    "birthday-era-v1": ["universal"],
    "golden-hour": ["universal"],
    "from-my-heart-cinematic": ["universal"],
    "forever-special": ["universal"],
    "journey": ["universal"],
    "cascade": ["universal"],
}


# Previous built-in descriptions, replaced on startup when still unedited.
REPLACED_TEMPLATE_DESCRIPTIONS = {
    "engagement-glow": ("Moody purple-rose engagement invite with soft bokeh background, champagne typography and cinematic reveal.",),
    "ring-reveal": ("Luxury engagement announcement with interlocking gold rings, diamond light and an elegant portrait reveal.",),
    "circle-the-date": ("Save-the-date: the wedding month builds in, the date is circled by hand, then bold editorial type lands on the beat.",),
    "confetti-pop": ("Bright birthday invitation with balloons, falling confetti, bold party typography and a playful photo stack.",),
    "poster": ("Bauhaus-modern. Bold monogram, geometric mosaic, red/yellow accents, editorial punch.",),
    "royal-palace": (
        "Regal emerald and antique-gold wedding invitation with palace arches, a couple crest and ceremonial details.",
        "Carved emerald-and-gold palace doors open on the beat onto a palace at dusk: gold-foil names, photos in arched windows, one arch per event and fireworks.",
    ),
}


async def seed_default_templates():
    now = datetime.now(timezone.utc).isoformat()
    for template in DEFAULT_TEMPLATE_DOCUMENTS:
        existing = await db.templates.find_one({"_id": template["_id"]})
        cultures = DEFAULT_TEMPLATE_CULTURES.get(template["_id"], [])
        if existing:
            # Backfill additive template metadata. The legacy category remains
            # authoritative for form selection until every client has migrated.
            updates = {}
            if not existing.get("settings"):
                updates["settings"] = _normalized_template_settings({**existing, **({"settings": template.get("settings")} if template.get("settings") else {})})
            if not existing.get("primaryCategoryId"):
                updates["primaryCategoryId"] = re.sub(r"[^a-z0-9]+", "-", str(existing.get("category") or "Wedding").lower()).strip("-")
            if not existing.get("facets"):
                updates["facets"] = _serialize_template(existing)["facets"]
            # Refresh built-in copy that changed in a redesign, unless an admin edited it.
            if existing.get("desc") in REPLACED_TEMPLATE_DESCRIPTIONS.get(template["_id"], ()):
                updates["desc"] = template["desc"]
            if template["_id"] in {"ring-reveal", "engagement-glow"}:
                old_palette = {"bg": "#111111", "text": "#F7E9DC", "swatch": ["#111111", "#D5B36A", "#F7E9DC", "#FFFFFF"]}
                if template["_id"] == "engagement-glow":
                    old_palette = {"bg": "#150D1F", "text": "#FFF7F3", "swatch": ["#150D1F", "#6D3B63", "#C58B7D", "#E7C694"]}
                for key, old_value in old_palette.items():
                    if existing.get(key) == old_value:
                        updates[key] = template[key]
                if (existing.get("settings") or {}).get("minImages") == 1:
                    updates["settings"] = {**existing["settings"], "minImages": 0}
            if template["_id"] == "circle-the-date":
                # Redesigned as "The Wedding Times": photos are now optional (up to two).
                old_palette = {"bg": "#FBF7F0", "text": "#2B2420", "swatch": ["#FBF7F0", "#E9C3C0", "#C8323C", "#2B2420"], "style": "Editorial Save the Date"}
                for key, old_value in old_palette.items():
                    if existing.get(key) == old_value:
                        updates[key] = template[key]
                existing_settings = dict(updates.get("settings") or existing.get("settings") or {})
                if existing_settings.get("usesPhotos") is False:
                    existing_settings.pop("usesPhotos")
                    existing_settings["maxImages"] = max(2, int(existing_settings.get("maxImages") or 0))
                    updates["settings"] = existing_settings
            if template["_id"] == "confetti-pop":
                # Redesigned as "Balloon Pop": one optional photo; without it the
                # template draws an illustrated backdrop.
                existing_settings = dict(updates.get("settings") or existing.get("settings") or {})
                if int(existing_settings.get("maxImages") or 0) != 1 or existing_settings.get("minImages") != 0:
                    existing_settings["minImages"] = 0
                    existing_settings["maxImages"] = 1
                    existing_settings["maxSlides"] = 1
                    existing_settings["imagesPerDuration"] = {str(k): 1 for k in (existing_settings.get("imagesPerDuration") or {})}
                    existing_settings.pop("usesPhotos", None)
                    updates["settings"] = _normalized_template_settings({"settings": existing_settings})
                current_settings = updates.get("settings") or existing.get("settings") or {}
                if "age" not in current_settings:
                    updates["settings"] = {**current_settings, "age": True}
                if existing.get("font") == "'Outfit', sans-serif":
                    updates["font"] = template["font"]
            if template["_id"] == "poster":
                # Redesigned from a Bauhaus look to a film poster ("Now Showing").
                old_palette = {"bg": "#F2EEE5", "text": "#0A0A0A", "swatch": ["#E63946", "#F4C542", "#264653", "#F2EEE5"], "font": "'Archivo Black', sans-serif"}
                for key, old_value in old_palette.items():
                    if existing.get(key) == old_value:
                        updates[key] = template[key]
            if template["_id"] == "royal-palace":
                # Redesigned from an emerald (Mughal) look to a Hindu Pink City one.
                old_palette = {"bg": "#0D3028", "text": "#FFF4D6", "swatch": ["#0D3028", "#741E35", "#D6B56D", "#FFF4D6"], "font": "'Cormorant Garamond', serif"}
                for key, old_value in old_palette.items():
                    if existing.get(key) == old_value:
                        updates[key] = template[key]
                facets = existing.get("facets") or {}
                if sorted(facets.get("cultures") or []) == ["indian", "muslim"]:
                    updates["facets"] = {**facets, "cultures": ["indian"]}
            existing_facets = updates.get("facets") or existing.get("facets") or {}
            if cultures and not existing_facets.get("cultures"):
                updates["facets"] = {**existing_facets, "cultures": cultures}
            if not existing.get("screens"):
                updates["screens"] = DEFAULT_TEMPLATE_SCREENS
            if template["_id"] == "dreamwedds-emerald-nikah":
                existing_settings = dict(existing.get("settings") or {})
                if existing_settings.get("durations") in (None, [], [30]):
                    existing_settings["durations"] = [30, 34, 38, 42, 46, 50, 54, 58]
                    updates["settings"] = _normalized_template_settings({"settings": existing_settings})
            if updates:
                updates["updated_at"] = now
                await db.templates.update_one({"_id": template["_id"]}, {"$set": updates})
            continue
        doc = dict(template)
        serialized = _serialize_template(doc)
        doc["primaryCategoryId"] = serialized["primaryCategoryId"]
        doc["facets"] = {**serialized["facets"], "cultures": serialized["facets"].get("cultures") or cultures}
        doc["screens"] = DEFAULT_TEMPLATE_SCREENS
        doc["assetSetVersion"] = 1
        doc["created_at"] = now
        doc["updated_at"] = now
        await db.templates.insert_one(doc)


async def _seed_template_asset_definitions(definitions):
    """Register project-owned artwork without overwriting later admin edits."""
    now = datetime.now(timezone.utc).isoformat()
    for definition in definitions:
        asset_id = definition["id"]
        path = TEMPLATE_ASSETS_DIR / definition["filename"]
        if not path.is_file():
            logger.warning("Bundled template asset is missing: %s", path)
            continue
        data = path.read_bytes()
        checksum = f"sha256:{hashlib.sha256(data).hexdigest()}"
        existing = await db.media_assets.find_one({"_id": asset_id})
        if existing:
            if existing.get("checksum") != checksum:
                await db.media_assets.update_one(
                    {"_id": asset_id},
                    {
                        "$set": {
                            "type": "image",
                            "mimeType": "image/png",
                            "filename": definition["filename"],
                            "fileSize": len(data),
                            "checksum": checksum,
                            "updated_at": now,
                        },
                        "$inc": {"version": 1},
                    },
                )
                affected = await db.template_asset_placements.find({"assetId": asset_id}).to_list(500)
                for template_id in {item.get("templateId") for item in affected if item.get("templateId")}:
                    await _bump_template_asset_version(template_id)
            continue
        await db.media_assets.insert_one({
            "_id": asset_id,
            "id": asset_id,
            "name": definition["name"],
            "type": "image",
            "mimeType": "image/png",
            "filename": definition["filename"],
            "fileSize": len(data),
            "checksum": checksum,
            "tags": definition["tags"],
            "status": "published",
            "version": 1,
            "created_at": now,
            "updated_at": now,
        })


async def seed_bundled_template_assets():
    await _seed_template_asset_definitions(BUNDLED_TEMPLATE_ASSETS)


async def migrate_royal_blush_asset_library():
    """Publish Royal Blush Hindu artwork into old and new production DBs.

    Idempotent and checksum-aware: first deploy inserts the records; later asset
    revisions update only immutable file metadata and preserve admin-managed
    names, tags, and publication status.
    """
    await _seed_template_asset_definitions(ROYAL_BLUSH_MIGRATION_ASSETS)


async def seed_default_categories():
    now = datetime.now(timezone.utc).isoformat()
    for category in DEFAULT_CATEGORY_DOCUMENTS:
        existing = await db.categories.find_one({"_id": category["_id"]})
        if existing:
            # Add the age field to a Birthday form seeded before it existed.
            fields = list((existing.get("form") or {}).get("fields") or [])
            if category["_id"] == "birthday" and fields and not any(f.get("key") == "age" for f in fields):
                after = next((i for i, f in enumerate(fields) if f.get("key") == "lastName"), len(fields) - 1)
                fields.insert(after + 1, BIRTHDAY_AGE_FIELD)
                await db.categories.update_one({"_id": "birthday"}, {"$set": {"form": {**existing["form"], "fields": fields}, "updated_at": now}})
            continue
        doc = dict(category)
        doc["created_at"] = now
        doc["updated_at"] = now
        await db.categories.insert_one(doc)


async def migrate_heartfelt_rename():
    """One-time rename of the category "From My Heart" -> "Heartfelt" (the
    template keeps its display name). Idempotent: carries any admin edits over
    to the new id, adds the occasion field if missing, and retags templates and
    music tracks that referenced the old category name."""
    now = datetime.now(timezone.utc).isoformat()
    old = await db.categories.find_one({"_id": "from-my-heart"})
    if old:
        if not await db.categories.find_one({"_id": "heartfelt"}):
            doc = dict(old)
            doc["_id"] = "heartfelt"
            doc["id"] = "heartfelt"
            doc["name"] = "Heartfelt"
            doc["description"] = "Personal message reels for the people you love — birthdays, Mother's Day, thank-yous, or just because."
            fields = list(((doc.get("form") or {}).get("fields")) or [])
            if not any(f.get("key") == "occasion" for f in fields):
                rel_index = next((i for i, f in enumerate(fields) if f.get("key") == "relationshipType"), len(fields) - 1)
                fields.insert(rel_index + 1, {"key": "occasion", "type": "select", "label": "Occasion",
                                              "options": _occasion_options(), "required": False})
            doc["form"] = {**(doc.get("form") or {}), "fields": fields}
            doc["updated_at"] = now
            await db.categories.insert_one(doc)
        await db.categories.delete_one({"_id": "from-my-heart"})
    for template in await db.templates.find({"category": "From My Heart"}).to_list(200):
        await db.templates.update_one({"_id": template["_id"]}, {"$set": {"category": "Heartfelt", "updated_at": now}})
    # Backfill the per-duration image cap onto the Heartfelt template if it was
    # seeded before this field existed (seeding is insert-only).
    fmh = await db.templates.find_one({"_id": "from-my-heart-cinematic"})
    if fmh:
        settings = fmh.get("settings") or {}
        if not settings.get("imagesPerDuration"):
            settings["imagesPerDuration"] = {"10": 3, "20": 4, "30": 5}
            await db.templates.update_one({"_id": "from-my-heart-cinematic"}, {"$set": {"settings": settings, "updated_at": now}})
    for track in await db.music.find().to_list(500):
        categories = track.get("categories") or []
        if "From My Heart" in categories:
            await db.music.update_one(
                {"_id": track["_id"]},
                {"$set": {"categories": ["Heartfelt" if c == "From My Heart" else c for c in categories]}},
            )


async def migrate_heartfelt_drop_opening_closing():
    """Remove the standalone opening/closing message capabilities from the two
    Heartfelt templates. The first and last image messages now serve as the
    opening and closing text, so these fields are dropped from the form. Seeding
    is insert-only, so already-seeded docs need their settings updated directly.
    Must also strip the legacy `capabilities` field: _normalized_template_settings
    merges it into `settings` via setdefault, so a doc with a stale capabilities
    entry silently reintroduces a field removed from settings alone. Idempotent."""
    now = datetime.now(timezone.utc).isoformat()
    for template_id in ("from-my-heart-cinematic", "forever-special"):
        doc = await db.templates.find_one({"_id": template_id})
        if not doc:
            continue
        update = {}
        settings = dict(doc.get("settings") or {})
        if "introMessage" in settings or "finalMessage" in settings:
            settings.pop("introMessage", None)
            settings.pop("finalMessage", None)
            update["settings"] = settings
        capabilities = doc.get("capabilities")
        if isinstance(capabilities, dict) and ("introMessage" in capabilities or "finalMessage" in capabilities):
            capabilities = dict(capabilities)
            capabilities.pop("introMessage", None)
            capabilities.pop("finalMessage", None)
            update["capabilities"] = capabilities
        if update:
            update["updated_at"] = now
            await db.templates.update_one({"_id": template_id}, {"$set": update})


async def migrate_message_maxlength_120():
    """Unify every message-type text box's default max length at 120 chars.
    Seeding is insert-only, so templates/categories already in the database
    need their existing maxLength values updated directly."""
    now = datetime.now(timezone.utc).isoformat()
    for template_id in ("from-my-heart-cinematic", "forever-special"):
        doc = await db.templates.find_one({"_id": template_id})
        if not doc:
            continue
        settings = dict(doc.get("settings") or {})
        changed = False
        for key in ("introMessage", "perImageMessage", "finalMessage"):
            entry = settings.get(key)
            if isinstance(entry, dict) and entry.get("maxLength") != 120:
                settings[key] = {**entry, "maxLength": 120}
                changed = True
        if changed:
            await db.templates.update_one({"_id": template_id}, {"$set": {"settings": settings, "updated_at": now}})

    for category_id in ("wedding", "engagement", "birthday", "heartfelt"):
        doc = await db.categories.find_one({"_id": category_id})
        if not doc:
            continue
        form = dict(doc.get("form") or {})
        fields = list(form.get("fields") or [])
        changed = False
        for field in fields:
            if field.get("type") == "textarea" and field.get("maxLength") != 120:
                field["maxLength"] = 120
                changed = True
        if changed:
            form["fields"] = fields
            await db.categories.update_one({"_id": category_id}, {"$set": {"form": form, "updated_at": now}})


async def migrate_render_visibility_defaults():
    """Backfill isPublic/isPremium onto renders created before these fields
    existed: free renders default public, paid ("premium") renders default
    private — same rule create_render applies to new renders."""
    docs = await db.renders.find({"isPublic": {"$exists": False}}).to_list(10000)
    for doc in docs:
        is_premium = bool(doc.get("paid") or doc.get("creditCost", 0) > 0)
        await db.renders.update_one(
            {"_id": doc["_id"]},
            {"$set": {"isPremium": is_premium, "isPublic": not is_premium}},
        )


async def migrate_category_types():
    """Backfill `type` onto categories seeded before the field existed, using
    the same mapping as DEFAULT_CATEGORY_DOCUMENTS; anything not in that list
    (custom admin-created categories) falls back to DEFAULT_CATEGORY_TYPE."""
    types_by_id = {c["_id"]: c["type"] for c in DEFAULT_CATEGORY_DOCUMENTS}
    docs = await db.categories.find({"type": {"$exists": False}}).to_list(200)
    for doc in docs:
        category_type = types_by_id.get(doc["_id"], DEFAULT_CATEGORY_TYPE)
        await db.categories.update_one({"_id": doc["_id"]}, {"$set": {"type": category_type}})


def _serialize_category(document):
    form = document.get("form") or {}
    return {
        "id": document.get("id") or document.get("_id"),
        "name": document.get("name", ""),
        "type": document.get("type") or DEFAULT_CATEGORY_TYPE,
        "description": document.get("description", ""),
        "icon": document.get("icon", "✨"),
        "sharedSteps": document.get("sharedSteps", ["photos", "music"]),
        "form": form,
        # Resolve any optionsRef so the client gets ready-to-render select options.
        "relationships": _relationship_options(),
        "isActive": bool(document.get("isActive", True)),
        "sortOrder": int(document.get("sortOrder", 100)),
    }


def resolve_template_form(template_doc, category_doc):
    """Merge a category's form schema with a template's settings into the final,
    ready-to-render form manifest. Single source of truth: served to clients via
    GET /templates/{id}/form AND used by create_render for validation, so the
    form users see and the rules the server enforces can never drift."""
    template_doc = template_doc or {}
    category_doc = category_doc or {}
    settings = _normalized_template_settings(template_doc)

    fields_out = []
    for field in ((category_doc.get("form") or {}).get("fields") or []):
        capability = field.get("capability")
        cap_entry = settings.get(capability) if capability else None
        if capability:
            supported = bool(cap_entry.get("supported")) if isinstance(cap_entry, dict) else bool(cap_entry)
            if not supported:
                continue
        resolved = {k: v for k, v in field.items() if k != "capability"}
        if isinstance(cap_entry, dict) and cap_entry.get("maxLength") and not resolved.get("maxLength"):
            resolved["maxLength"] = int(cap_entry["maxLength"])
        if resolved.get("optionsRef") == "relationships":
            resolved.pop("optionsRef", None)
            resolved["options"] = _relationship_options()
        fields_out.append(resolved)

    per_image = settings.get("perImageMessage") or {}
    shared_steps = category_doc.get("sharedSteps") or ["photos", "music"]
    # Duration is either user-picked (default) or derived from screen count
    # ("perScreen", used by the Timeline/Journey template) — the client reads
    # durationMode to decide whether to show a length picker.
    duration_mode = settings.get("durationMode") or "pick"
    return {
        "templateId": template_doc.get("id") or template_doc.get("_id"),
        "category": category_doc.get("name") or template_doc.get("category", ""),
        "hasForm": bool(category_doc.get("form")),
        "settings": settings,
        "steps": {
            "details": {
                "fields": fields_out,
                "durations": [int(d) for d in (settings.get("durations") or DEFAULT_TEMPLATE_DURATIONS)],
                "durationMode": duration_mode,
                "secondsPerScreen": float(settings.get("secondsPerScreen") or 2.5),
                "timeline": settings.get("timeline") or {},
                # Credit cost per duration (billing/pricing.py) so the client can
                # show a price badge per option without a separate round-trip.
                # Effective prices: every offered length is resolved through the
                # same rule the render endpoint charges by (billing/pricing.py).
                "pricing": {
                    "default": int((settings.get("pricing") or {}).get("default") or 0),
                    "byDuration": {str(int(d)): pricing.cost_in_credits(settings, int(d)) for d in (settings.get("durations") or DEFAULT_TEMPLATE_DURATIONS)},
                },
            },
            "photos": {
                # A template can opt out of photos entirely (settings.usesPhotos
                # = false), e.g. text-only save-the-dates.
                "enabled": "photos" in shared_steps and settings.get("usesPhotos", True) is not False,
                "minImages": int(settings.get("minImages", 1)),
                "maxImages": int(settings.get("maxImages") or 6),
                "imagesPerDuration": settings.get("imagesPerDuration") or {},
                "captionPerImage": bool(settings.get("captionPerImage")),
                "captionMaxLength": int(per_image.get("maxLength") or 120) if isinstance(per_image, dict) else 120,
            },
            "music": {"enabled": "music" in shared_steps},
        },
    }


def resolve_render_copy(template: str, category: str, fields: Dict[str, Any]) -> Dict[str, Any]:
    """Resolve relationship terms and substitute {{tokens}} in user copy — done
    once here so every relationship-driven template renders personalized strings
    without reimplementing token logic."""
    fields = fields or {}
    rel = RELATIONSHIPS.get(str(fields.get("relationshipType") or ""), {})
    occasion_key = str(fields.get("occasion") or "")
    # Timeline occasions include a "Custom" free-text choice; everything else
    # resolves via one of the occasion catalogs.
    if occasion_key == "custom":
        occasion_label = str(fields.get("customOccasion") or "").strip()
    else:
        occasion_label = OCCASIONS.get(occasion_key) or TIMELINE_OCCASIONS.get(occasion_key, "")
    ctx = {
        "celebrantName": str(fields.get("celebrantName") or "").strip(),
        "senderName": str(fields.get("senderName") or "").strip(),
        "recipientTerm": rel.get("recipientTerm", ""),
        "senderTerm": rel.get("senderTerm", ""),
        "recipientPronoun": rel.get("recipientPronoun", "their"),
        "occasion": occasion_label,
    }

    def fill(text: str) -> str:
        if not text:
            return ""
        for key, value in ctx.items():
            text = text.replace("{{" + key + "}}", value)
        return text

    photo_messages = [fill(m) for m in (fields.get("photoMessages") or []) if isinstance(m, str)]
    result = {
        **ctx,
        "relationshipLabel": rel.get("label", ""),
        "occasionLabel": occasion_label,
        "introMessage": fill(str(fields.get("introMessage") or "")),
        "finalMessage": fill(str(fields.get("finalMessage") or "")),
        "photoMessages": photo_messages,
    }

    # Timeline: build the ready-to-render, chronologically-sorted payload. The
    # opening always renders first and the closing last; only the moments in
    # between are date-sorted (by the stored YYYY-MM value). Image URLs are
    # already absolute here (rewritten in create_render before this runs).
    if category == "Timeline":
        moments = []
        for item in (fields.get("timelineItems") or []):
            if not isinstance(item, dict):
                continue
            month_year = str(item.get("monthYear") or "")
            moments.append({
                "backgroundImage": str(item.get("backgroundImage") or ""),
                "title": fill(str(item.get("title") or "")),
                "monthYear": _format_month_year(month_year),
                "message": fill(str(item.get("message") or "")),
                "_sort": month_year,
            })
        moments.sort(key=lambda m: m["_sort"])
        for m in moments:
            m.pop("_sort", None)
        result["timeline"] = {
            "opening": {
                "backgroundImage": str(fields.get("introBackgroundImage") or ""),
                "title": fill(str(fields.get("introTitle") or "")),
                "message": fill(str(fields.get("introMessage") or "")),
            },
            "items": moments,
            "closing": {
                "backgroundImage": str(fields.get("finalBackgroundImage") or ""),
                "title": fill(str(fields.get("finalTitle") or "")),
                "message": fill(str(fields.get("finalMessage") or "")),
            },
        }
    return result


def _is_public_https_url(url: str) -> bool:
    """Reject anything that isn't a plain https:// link to a public host —
    the first line of defense before the server fetches a user-supplied URL."""
    try:
        parsed = urlparse(url)
        if parsed.scheme != "https" or not parsed.hostname:
            return False
        for info in socket.getaddrinfo(parsed.hostname, None):
            ip = ipaddress.ip_address(info[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
                return False
        return True
    except Exception:  # noqa: BLE001
        return False


async def _check_music_url_reachable(url: str) -> bool:
    """SSRF-safe reachability check for a user-supplied music URL: public
    https host, then a quick HEAD (falling back to a small ranged GET, since
    some hosts don't support HEAD) with a short timeout so a slow/dead link
    can't stall the render request."""
    if not _is_public_https_url(url):
        return False
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(5, connect=3), follow_redirects=True) as hc:
            resp = await hc.head(url)
            if resp.status_code >= 400:
                resp = await hc.get(url, headers={"Range": "bytes=0-2048"})
            return resp.status_code < 400
    except Exception:  # noqa: BLE001
        return False


async def resolve_music_url(template_settings: Dict[str, Any], music_id: Optional[str], custom_url: Optional[str]) -> Dict[str, Any]:
    """Resolve the "My Music" pseudo-track to a playable URL, or say it isn't
    in play at all. Chain: the user's own link (if given and reachable) ->
    the template's admin-set fallback link (if set and reachable) -> signal
    the caller to fall through to the template's normal bundled default."""
    if music_id != MY_MUSIC_TRACK_ID:
        return {"active": False}
    if custom_url and await _check_music_url_reachable(custom_url):
        return {"active": True, "url": custom_url, "source": "custom"}
    fallback_url = (template_settings.get("customMusicFallbackUrl") or "").strip()
    if fallback_url and await _check_music_url_reachable(fallback_url):
        return {"active": True, "url": fallback_url, "source": "template_fallback"}
    return {"active": True, "url": None, "source": "bundled_default"}


async def verify_recaptcha_token(token: Optional[str], remote_ip: Optional[str] = None):
    if not RECAPTCHA_SECRET_KEY:
        return None
    if not token:
        raise HTTPException(status_code=403, detail="reCAPTCHA verification is required")

    try:
        async with httpx.AsyncClient(timeout=10) as hc:
            form = {"secret": RECAPTCHA_SECRET_KEY, "response": token}
            if remote_ip:
                form["remoteip"] = remote_ip
            response = await hc.post(
                "https://www.google.com/recaptcha/api/siteverify",
                data=form,
            )
            result = response.json()
    except Exception as exc:  # noqa: BLE001
        logger.warning("reCAPTCHA verification request failed: %s", exc)
        raise HTTPException(status_code=503, detail="Could not verify reCAPTCHA") from exc

    score = float(result.get("score") or 0)
    action = result.get("action")
    if not result.get("success"):
        logger.warning("reCAPTCHA verification failed: %s", result.get("error-codes", []))
        raise HTTPException(status_code=403, detail="reCAPTCHA verification failed")
    if RECAPTCHA_EXPECTED_ACTION and action != RECAPTCHA_EXPECTED_ACTION:
        logger.warning("reCAPTCHA action mismatch: expected=%s actual=%s", RECAPTCHA_EXPECTED_ACTION, action)
        raise HTTPException(status_code=403, detail="Invalid reCAPTCHA action")
    if score < RECAPTCHA_SCORE_THRESHOLD:
        logger.warning("reCAPTCHA score too low: score=%s threshold=%s", score, RECAPTCHA_SCORE_THRESHOLD)
        raise HTTPException(status_code=403, detail="reCAPTCHA score was too low")
    return result


@api_router.get("/")
async def root():
    return {"message": "DreamWedds Render API"}


@api_router.get("/health")
async def health():
    try:
        async with httpx.AsyncClient(timeout=5) as hc:
            r = await hc.get(f"{RENDER_SERVICE_URL}/health")
            render_status = r.json()
    except Exception:
        render_status = {"status": "unreachable"}
    return {"api": "ok", "storage_backend": storage_backend, "render_service": render_status}


def _login_severity(status_code: int) -> str:
    """5xx means something on our side broke; 4xx is an expected rejection
    (bad/expired credential, wrong audience) — still worth seeing, but not
    at the same urgency."""
    return "error" if status_code >= 500 else "warning"


async def _log_login_failure(provider: str, sub: Optional[str], source: str, path: str, exc: HTTPException):
    await log_error(
        "login",
        f"{provider} sign-in failed: {exc.detail}",
        detail=_login_error_text(exc),
        severity=_login_severity(exc.status_code),
        status_code=exc.status_code,
        path=path,
        source=source,
        context={"provider": provider, "userId": _redact_sub(sub) if sub else None},
    )


# Country signals, most trusted first: a CDN header, then a local IP lookup
# (geoip.py), then the browser's own guess (time zone / language).
COUNTRY_HEADERS = ("cf-ipcountry", "cloudfront-viewer-country", "x-vercel-ip-country", "x-country-code")


def _login_country(request: Optional[Request], claimed: Optional[str]) -> Optional[str]:
    for header in COUNTRY_HEADERS:
        value = (request.headers.get(header) if request else "") or ""
        if re.fullmatch(r"[A-Za-z]{2}", value.strip()) and value.strip().upper() not in ("XX", "T1"):
            return value.strip().upper()
    if request is not None:
        looked_up = country_for_ip(client_ip(request.headers, request.client.host if request.client else None))
        if looked_up:
            return looked_up
    claimed = (claimed or "").strip()
    return claimed.upper() if re.fullmatch(r"[A-Za-z]{2}", claimed) else None


async def _remember_country(sub: str, country: Optional[str]) -> None:
    """Keeps the first known country (where the user signed up from)."""
    if not country:
        return
    try:
        await db.users.update_one({"_id": sub, "country": {"$in": [None, ""]}}, {"$set": {"country": country}})
    except Exception:  # noqa: BLE001 — analytics only; never block sign-in
        logger.exception("Auth: could not store country for %s", _redact_sub(sub))


@api_router.post("/auth/google")
async def google_login(req: GoogleLoginRequest, request: Request):
    source = _sanitize_login_source(req.source)
    try:
        user = _verify_google_credential(req.credential)
    except HTTPException as exc:
        sub = _unverified_sub(req.credential, "google")
        await _record_login_failure(sub, _login_error_text(exc))
        await _log_login_failure("google", sub, source, "/auth/google", exc)
        raise
    logger.info("Google sign-in: verified %s (%s) source=%s", _redact_sub(user.sub), _redact_email(user.email), source)
    try:
        await _save_google_user(user)
    except HTTPException as exc:
        await _record_login_failure(user.sub, _login_error_text(exc))
        await _log_login_failure("google", user.sub, source, "/auth/google", exc)
        raise
    # `token` is a first-party session JWT for clients that want a stable session
    # (mobile). The web app can keep using its Google credential as before.
    await _remember_country(user.sub, _login_country(request, req.country))
    await _record_login_success(user.sub, source)
    return {"user": user.model_dump(), "token": create_session_token(user)}


@api_router.post("/auth/apple")
async def apple_login(req: AppleLoginRequest, request: Request):
    source = _sanitize_login_source(req.source)
    if not req.identityToken:
        logger.warning("Apple sign-in: request carried no identityToken")
        raise HTTPException(status_code=400, detail="identityToken is required")
    # Apple sends name/email only on the *first* authorization for an account, so
    # which of these are present is the main thing that varies between two
    # devices signing in with the same app — worth recording before we verify.
    logger.info(
        "Apple sign-in: received token (%d chars), fullName=%s email=%s source=%s",
        len(req.identityToken), bool(req.fullName and req.fullName.strip()),
        bool(req.email and req.email.strip()), source,
    )
    try:
        user = await _verify_apple_credential(req.identityToken)
    except HTTPException as exc:
        sub = _unverified_sub(req.identityToken, "apple")
        await _record_login_failure(sub, _login_error_text(exc))
        await _log_login_failure("apple", sub, source, "/auth/apple", exc)
        raise
    # Apple only sends name/email on the first authorization, so take them from
    # the request when present; otherwise keep whatever we stored previously.
    if req.fullName and req.fullName.strip():
        user.name = req.fullName.strip()
    if req.email and req.email.strip():
        user.email = req.email.strip()
    if not user.email:
        existing = await db.users.find_one({"_id": user.sub})
        if existing:
            user.email = existing.get("email", "")
    logger.info("Apple sign-in: verified %s (%s)", _redact_sub(user.sub), _redact_email(user.email))
    try:
        await _save_google_user(user)
    except HTTPException as exc:
        await _record_login_failure(user.sub, _login_error_text(exc))
        await _log_login_failure("apple", user.sub, source, "/auth/apple", exc)
        raise
    await _remember_country(user.sub, _login_country(request, req.country))
    await _record_login_success(user.sub, source)
    return {"user": user.model_dump(), "token": create_session_token(user)}


@api_router.post("/auth/guest")
async def guest_login(req: GuestLoginRequest):
    """Mints a signed-out session for the native apps (Guideline 5.1.1(v) —
    rendering isn't account-based, so the app must not require sign-in for it).
    Web never calls this: it has no device id to key off, and it already has a
    working reCAPTCHA-gated anonymous flow via /verify-human."""
    device_id = (req.deviceId or "").strip()
    if not device_id or len(device_id) > 128:
        raise HTTPException(status_code=400, detail="A valid deviceId is required")
    user = create_guest_user(device_id)
    return {"user": user.model_dump(), "token": create_session_token(user)}


@api_router.post("/verify-human")
async def verify_human(req: VerifyHumanRequest, request: Request):
    """Run the reCAPTCHA check early in the create wizard and hand back a pass.

    Called by the web app as the user leaves the details step, so a failed check
    surfaces there instead of after they've uploaded every photo. Raises the same
    403s as the render-time check (see verify_recaptcha_token)."""
    result = await verify_recaptcha_token(req.recaptchaToken, request.client.host if request.client else None)
    return {"token": create_human_pass(result), "expiresIn": HUMAN_PASS_TTL_MINUTES * 60}


@api_router.post("/upload")
async def upload_photo(file: UploadFile = File(...)):
    ext = Path(file.filename or '').suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        await log_error(
            "image_upload", f"Rejected upload: unsupported file type {ext}",
            severity="warning", status_code=400, path="/upload", context={"filename": file.filename},
        )
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")
    name = f"{uuid.uuid4().hex}{ext}"
    data = await file.read()
    if len(data) > 15 * 1024 * 1024:
        await log_error(
            "image_upload", "Rejected upload: file too large",
            severity="warning", status_code=400, path="/upload",
            context={"filename": file.filename, "sizeBytes": len(data)},
        )
        raise HTTPException(status_code=400, detail="File too large (max 15MB)")
    try:
        (UPLOADS_DIR / name).write_bytes(data)
    except OSError as exc:
        await log_error(
            "image_upload", "Failed to write uploaded file to disk",
            detail=str(exc), status_code=500, path="/upload", context={"filename": file.filename},
        )
        raise HTTPException(status_code=500, detail="Could not save your photo. Please try again.") from exc
    return {"url": f"/api/uploads/{name}"}


@api_router.get("/uploads/{filename}")
async def get_upload(filename: str):
    path = UPLOADS_DIR / Path(filename).name
    if not path.exists():
        raise HTTPException(status_code=404, detail="Not found")
    return FileResponse(path)


@api_router.get("/music")
async def list_music():
    tracks = await list_music_tracks()
    return [
        {
            "id": t["id"],
            "title": t["title"],
            "mood": t["mood"],
            "duration": t["duration"],
            "credit": t["credit"],
            # The "My Music" pseudo-track has no bundled file — clients show a
            # URL input instead of a play-preview button when this is set.
            "isCustomUrl": bool(t.get("isCustomUrl")),
            "url": None if t.get("isCustomUrl") else f"/api/music/{t['id']}",
            "categories": t.get("categories", []),
        }
        for t in tracks
    ]


@api_router.get("/music/{music_id}")
async def get_music(music_id: str):
    track = await find_music_track(music_id)
    if not track:
        raise HTTPException(status_code=404, detail="Track not found")
    if track.get("isCustomUrl"):
        raise HTTPException(status_code=400, detail="This track has no bundled file")
    path = MUSIC_DIR / track["filename"]
    if not path.exists():
        raise HTTPException(status_code=404, detail="Track file missing")
    return FileResponse(path, media_type="audio/mpeg", filename=track["filename"], content_disposition_type="inline")


@api_router.post("/admin/music")
async def admin_upload_music(
    file: UploadFile = File(...),
    title: str = Form(...),
    mood: str = Form("Uploaded track"),
    credit: str = Form("Uploaded by admin"),
    duration: int = Form(30),
    categories: str = Form(""),
    templateId: str = Form(""),
    _: GoogleUser = Depends(require_admin_user),
):
    filename = file.filename or ""
    if Path(filename).suffix.lower() != ".mp3":
        raise HTTPException(status_code=400, detail="Only MP3 files are supported")
    clean_title = title.strip()
    if not clean_title:
        raise HTTPException(status_code=400, detail="Track title is required")
    data = await file.read()
    if len(data) > 50 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="MP3 file too large (max 50MB)")
    safe_id = re.sub(r"[^a-z0-9]+", "-", clean_title.lower()).strip("-") or "track"
    track_categories = list(dict.fromkeys(item.strip() for item in categories.split(",") if item.strip()))
    if not track_categories:
        raise HTTPException(status_code=400, detail="Select at least one music category")
    assigned_template = None
    if templateId:
        assigned_template = await db.templates.find_one({"_id": templateId})
        if not assigned_template:
            raise HTTPException(status_code=404, detail="Template not found")
    music_id = f"{safe_id}-{uuid.uuid4().hex[:8]}"
    stored_filename = f"{music_id}.mp3"
    (MUSIC_DIR / stored_filename).write_bytes(data)
    track = {
        "_id": music_id,
        "id": music_id,
        "title": clean_title,
        "mood": mood.strip() or "Uploaded track",
        "duration": max(1, min(900, int(duration or 30))),
        "credit": credit.strip() or "Uploaded by admin",
        "categories": track_categories,
        "filename": stored_filename,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.music.insert_one(track)
    if templateId:
        await db.templates.update_one(
            {"_id": templateId},
            {"$set": {"defaultMusicId": music_id, "updated_at": datetime.now(timezone.utc).isoformat()}},
        )
    return {"track": {**track, "url": f"/api/music/{music_id}"}, "assignedTemplateId": templateId or None}


@api_router.patch("/admin/music/{music_id}")
async def admin_update_music(
    music_id: str,
    req: MusicUpdateRequest,
    _: GoogleUser = Depends(require_admin_user),
):
    current = await find_music_track(music_id)
    if not current:
        raise HTTPException(status_code=404, detail="Track not found")
    categories = list(dict.fromkeys(item.strip() for item in req.categories if item.strip()))
    if not categories:
        raise HTTPException(status_code=400, detail="Select at least one music category")
    existing = await db.music.find_one({"id": music_id})
    if existing:
        await db.music.update_one({"_id": existing["_id"]}, {"$set": {"categories": categories, "updated_at": datetime.now(timezone.utc).isoformat()}})
    else:
        override = dict(current)
        override["_id"] = music_id
        override["id"] = music_id
        override["categories"] = categories
        override["updated_at"] = datetime.now(timezone.utc).isoformat()
        await db.music.insert_one(override)
    updated = await find_music_track(music_id)
    return {"id": updated["id"], "title": updated["title"], "mood": updated.get("mood", ""), "duration": updated.get("duration", 0), "credit": updated.get("credit", ""), "categories": updated.get("categories", []), "url": f"/api/music/{music_id}"}


@api_router.get("/templates")
async def list_templates(
    category: Optional[str] = None,
    contentType: Optional[str] = None,
    occasion: Optional[str] = None,
    ceremony: Optional[str] = None,
    culture: Optional[str] = None,
    style: Optional[str] = None,
    theme: Optional[str] = None,
):
    filter_query = {"isActive": True}
    if category:
        filter_query["category"] = category
    docs = await db.templates.find(filter_query).to_list(200)
    templates = [_serialize_template(d) for d in docs]
    requested_facets = {
        "contentTypes": contentType,
        "occasions": occasion,
        "ceremonies": ceremony,
        "cultures": culture,
        "styles": style,
        "themes": theme,
    }
    for facet_key, requested in requested_facets.items():
        if requested:
            normalized = re.sub(r"[^a-z0-9]+", "-", requested.strip().lower()).strip("-")
            templates = [template for template in templates if normalized in template.get("facets", {}).get(facet_key, [])]
    templates = await _attach_template_render_counts(templates)
    templates.sort(key=lambda t: (t["category"].lower(), t["sortOrder"], t["name"].lower()))
    return templates


@api_router.get("/templates/{template_id}/form")
async def get_template_form(template_id: str):
    """Resolved form manifest for a template: category fields gated and merged
    with the template's settings. Called by clients when a template is selected."""
    template_doc = await db.templates.find_one({"_id": template_id})
    if not template_doc:
        raise HTTPException(status_code=404, detail="Template not found")
    category_doc = await db.categories.find_one({"name": template_doc.get("category", "")})
    return resolve_template_form(template_doc, category_doc)


@api_router.get("/template-categories")
async def list_template_categories():
    docs = await db.templates.find({"isActive": True}).to_list(200)
    categories = sorted({(d.get("category") or "Wedding") for d in docs})
    return [{"name": category} for category in categories]


@api_router.get("/categories")
async def list_categories():
    """Data-driven category manifest. Categories with a seeded document carry a
    `form` schema (dynamic form); categories that only exist as template tags
    (Wedding/Engagement/Birthday) are returned with `form: null` so the client
    uses its legacy form for them."""
    template_docs = await db.templates.find({"isActive": True}).to_list(200)
    template_category_names = {(d.get("category") or "Wedding") for d in template_docs}

    category_docs = await db.categories.find({"isActive": True}).to_list(200)
    defined = {c["name"]: _serialize_category(c) for c in category_docs}

    legacy_icons = {"Wedding": "💍", "Engagement": "💐", "Birthday": "🎂"}
    result = []
    for name in sorted(template_category_names):
        if name in defined:
            result.append(defined[name])
        else:
            result.append({
                "id": name.lower().replace(" ", "-"),
                "name": name,
                "description": "",
                "icon": legacy_icons.get(name, "✨"),
                "sharedSteps": ["photos", "music"],
                "form": None,
                "relationships": [],
                "isActive": True,
                "sortOrder": 100,
            })
    # Surface any defined category that has no active template yet, so it is not hidden.
    for name, serialized in defined.items():
        if name not in template_category_names:
            result.append(serialized)
    result.sort(key=lambda c: (c["sortOrder"], c["name"].lower()))
    return result


@api_router.get("/admin/templates")
async def admin_list_templates(_: GoogleUser = Depends(require_admin_user)):
    docs = await db.templates.find().to_list(200)
    templates = await _attach_template_render_counts([_serialize_template(d) for d in docs])
    templates.sort(key=lambda t: (t["category"].lower(), t["sortOrder"], t["name"].lower()))
    return templates


# ───────────── Audiences and create-flow default looks ─────────────
# Audience tags live on each template as facets.cultures. The website detects a
# visitor's audience (us / indian / muslim) from their browser and shows looks
# tagged for them first, then "universal" ones. Admins set the tags and the
# default look per event and audience in Admin → Audiences & defaults.
AUDIENCES = [
    {"id": "us", "label": "United States", "detected": True},
    {"id": "indian", "label": "Indian", "detected": True},
    {"id": "muslim", "label": "Muslim", "detected": True},
    {"id": "universal", "label": "Universal", "detected": False},
]
AUDIENCE_IDS = {a["id"] for a in AUDIENCES}
DETECTED_AUDIENCE_IDS = {a["id"] for a in AUDIENCES if a["detected"]}
CREATE_FLOW_EVENTS = [
    {"id": "wedding", "label": "Wedding", "categories": ["Wedding", "DreamWedds"]},
    {"id": "engagement", "label": "Engagement", "categories": ["Engagement"]},
    {"id": "birthday", "label": "Birthday", "categories": ["Birthday"]},
]
# Built-in defaults; admin choices are layered on top.
DEFAULT_CREATE_FLOW_LOOKS = {
    "wedding": {"default": "royal-palace", "us": "circle-the-date", "muslim": "dreamwedds-emerald-nikah"},
    "engagement": {"default": "ring-reveal"},
    "birthday": {"default": "confetti-pop"},
}


async def load_create_flow_defaults() -> Dict[str, Dict[str, str]]:
    doc = await db.app_config.find_one({"_id": "create_flow"})
    stored = (doc or {}).get("defaults") or {}
    merged = {}
    for event in CREATE_FLOW_EVENTS:
        looks = dict(DEFAULT_CREATE_FLOW_LOOKS.get(event["id"], {}))
        for key, value in (stored.get(event["id"]) or {}).items():
            if value:
                looks[key] = value
            elif key != "default":
                looks.pop(key, None)  # admin cleared this audience's override
        merged[event["id"]] = looks
    return merged


@api_router.get("/create-flow/config")
async def get_create_flow_config():
    return {"audiences": AUDIENCES, "events": CREATE_FLOW_EVENTS, "defaults": await load_create_flow_defaults()}


@api_router.put("/admin/create-flow/config")
async def admin_update_create_flow_config(req: CreateFlowConfigRequest, _: GoogleUser = Depends(require_admin_user)):
    events = {event["id"]: event for event in CREATE_FLOW_EVENTS}
    cleaned: Dict[str, Dict[str, Optional[str]]] = {}
    for event_id, looks in req.defaults.items():
        event = events.get(event_id)
        if not event:
            raise HTTPException(status_code=400, detail=f"Unknown event: {event_id}")
        cleaned[event_id] = {}
        for key, template_id in looks.items():
            if key != "default" and key not in DETECTED_AUDIENCE_IDS:
                raise HTTPException(status_code=400, detail=f"Unknown audience: {key}")
            template_id = (template_id or "").strip() or None
            if key == "default" and not template_id:
                raise HTTPException(status_code=400, detail=f"{event['label']} needs a default look for everyone")
            if template_id:
                template = await db.templates.find_one({"_id": template_id})
                if not template or template.get("isActive") is False:
                    raise HTTPException(status_code=400, detail=f"Template '{template_id}' is not an active template")
                if template.get("category") not in event["categories"]:
                    raise HTTPException(status_code=400, detail=f"'{template.get('name', template_id)}' is not a {event['label'].lower()} template")
            cleaned[event_id][key] = template_id
    now = datetime.now(timezone.utc).isoformat()
    if await db.app_config.find_one({"_id": "create_flow"}):
        await db.app_config.update_one({"_id": "create_flow"}, {"$set": {"defaults": cleaned, "updated_at": now}})
    else:
        await db.app_config.insert_one({"_id": "create_flow", "defaults": cleaned, "updated_at": now})
    return {"audiences": AUDIENCES, "events": CREATE_FLOW_EVENTS, "defaults": await load_create_flow_defaults()}


@api_router.put("/admin/templates/order")
async def admin_set_template_order(req: TemplateOrderRequest, _: GoogleUser = Depends(require_admin_user)):
    """Set the display sequence: the listed templates get sortOrder 10, 20, 30… in that order.

    Templates not listed keep their sortOrder, so one event's looks can be
    reordered without touching another's.
    """
    ids = list(dict.fromkeys(i.strip() for i in req.ids if i and i.strip()))
    if not ids:
        raise HTTPException(status_code=400, detail="Give at least one template")
    found = {doc["_id"] for doc in await db.templates.find({"_id": {"$in": ids}}).to_list(500)}
    missing = [i for i in ids if i not in found]
    if missing:
        raise HTTPException(status_code=404, detail=f"Unknown template: {', '.join(missing)}")
    now = datetime.now(timezone.utc).isoformat()
    for index, template_id in enumerate(ids):
        await db.templates.update_one({"_id": template_id}, {"$set": {"sortOrder": (index + 1) * 10, "updated_at": now}})
    return {"order": [{"id": i, "sortOrder": (n + 1) * 10} for n, i in enumerate(ids)]}


@api_router.put("/admin/templates/{template_id}/audiences")
async def admin_update_template_audiences(template_id: str, req: TemplateAudiencesRequest, _: GoogleUser = Depends(require_admin_user)):
    existing = await db.templates.find_one({"_id": template_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Template not found")
    audiences = list(dict.fromkeys(a.strip().lower() for a in req.audiences if a and a.strip()))
    unknown = [a for a in audiences if a not in AUDIENCE_IDS]
    if unknown:
        raise HTTPException(status_code=400, detail=f"Unknown audience: {', '.join(unknown)}")
    facets = dict(_serialize_template(existing)["facets"])
    facets["cultures"] = audiences
    await db.templates.update_one({"_id": template_id}, {"$set": {"facets": facets, "updated_at": datetime.now(timezone.utc).isoformat()}})
    return _serialize_template(await db.templates.find_one({"_id": template_id}))


@api_router.patch("/admin/templates/{template_id}")
async def admin_update_template(
    template_id: str,
    req: TemplateUpdateRequest,
    _: GoogleUser = Depends(require_admin_user),
):
    existing = await db.templates.find_one({"_id": template_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Template not found")

    category = req.category.strip()
    if not category:
        raise HTTPException(status_code=400, detail="Category is required")

    updates = {
        "category": category,
        "isActive": req.isActive,
        "sortOrder": req.sortOrder,
        "defaultMusicId": req.defaultMusicId.strip() if req.defaultMusicId else None,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    for field in ("name", "desc", "style", "bg", "text", "font"):
        value = getattr(req, field)
        if value is not None:
            updates[field] = value.strip()
    if req.name is not None and not req.name.strip():
        raise HTTPException(status_code=400, detail="Template name is required")
    if req.swatch is not None:
        updates["swatch"] = [str(color).strip() for color in req.swatch if str(color).strip()][:8]
    if req.screens is not None:
        screens = []
        seen_screen_ids = set()
        for raw_screen in req.screens:
            screen_id = re.sub(r"[^a-z0-9]+", "-", str(raw_screen.get("id") or "").lower()).strip("-")
            role = str(raw_screen.get("role") or "center").lower()
            if not screen_id or screen_id in seen_screen_ids:
                raise HTTPException(status_code=400, detail="Every template screen needs a unique id")
            if role not in {"first", "center", "last"}:
                raise HTTPException(status_code=400, detail=f"Unknown screen role: {role}")
            seen_screen_ids.add(screen_id)
            screens.append({"id": screen_id, "role": role, "label": str(raw_screen.get("label") or screen_id).strip()})
        if not screens:
            raise HTTPException(status_code=400, detail="A template needs at least one screen")
        updates["screens"] = screens
    if req.settings is not None:
        settings = dict(req.settings)
        try:
            max_images = int(settings.get("maxImages") or 0)
            max_slides = int(settings.get("maxSlides") or 0)
            durations = [int(value) for value in (settings.get("durations") or [])]
        except (TypeError, ValueError) as exc:
            raise HTTPException(status_code=400, detail="Template render settings contain invalid numbers") from exc
        if max_images < 1 or max_images > 12:
            raise HTTPException(status_code=400, detail="maxImages must be between 1 and 12")
        if max_slides < 1 or max_slides > 24:
            raise HTTPException(status_code=400, detail="maxSlides must be between 1 and 24")
        if not durations or any(value < 5 or value > 60 for value in durations):
            raise HTTPException(status_code=400, detail="durations must contain values between 5 and 60 seconds")
        updates["settings"] = settings
    if req.primaryCategoryId is not None:
        updates["primaryCategoryId"] = re.sub(r"[^a-z0-9]+", "-", req.primaryCategoryId.lower()).strip("-")
    if req.facets is not None:
        updates["facets"] = {
            str(key): list(dict.fromkeys(re.sub(r"[^a-z0-9]+", "-", str(value).lower()).strip("-") for value in values if str(value).strip()))
            for key, values in req.facets.items()
        }
    if req.qualityProfile is not None:
        quality = dict(req.qualityProfile)
        try:
            if "fps" in quality and not 12 <= int(quality["fps"]) <= 60:
                raise HTTPException(status_code=400, detail="qualityProfile.fps must be between 12 and 60")
            if "crf" in quality and not 0 <= int(quality["crf"]) <= 51:
                raise HTTPException(status_code=400, detail="qualityProfile.crf must be between 0 and 51")
            if "jpegQuality" in quality and not 0 <= int(quality["jpegQuality"]) <= 100:
                raise HTTPException(status_code=400, detail="qualityProfile.jpegQuality must be between 0 and 100")
        except (TypeError, ValueError) as exc:
            raise HTTPException(status_code=400, detail="Template quality values must be numeric") from exc
        allowed_presets = {"ultrafast", "superfast", "veryfast", "faster", "fast", "medium", "slow", "slower", "veryslow"}
        if quality.get("x264Preset") and quality["x264Preset"] not in allowed_presets:
            raise HTTPException(status_code=400, detail="Unknown qualityProfile.x264Preset")
        updates["qualityProfile"] = quality
    if updates["defaultMusicId"]:
        music_track = await find_music_track(updates["defaultMusicId"])
        if not music_track:
            raise HTTPException(status_code=400, detail="Unknown default music track")
        if music_track.get("isCustomUrl"):
            raise HTTPException(status_code=400, detail="A template default needs an uploaded or bundled music file")
    await db.templates.update_one({"_id": template_id}, {"$set": updates})
    updated = await db.templates.find_one({"_id": template_id})
    return (await _attach_template_render_counts([_serialize_template(updated)]))[0]


@api_router.get("/admin/templates/{template_id}/assets")
async def admin_list_template_assets(template_id: str, _: GoogleUser = Depends(require_admin_user)):
    template_doc = await db.templates.find_one({"_id": template_id})
    if not template_doc:
        raise HTTPException(status_code=404, detail="Template not found")
    placements = await db.template_asset_placements.find({"templateId": template_id}).to_list(500)
    asset_ids = {placement.get("assetId") for placement in placements if placement.get("assetId")}
    assets = []
    for asset_id in asset_ids:
        asset = await db.media_assets.find_one({"_id": asset_id})
        if asset:
            assets.append(_serialize_media_asset(asset))
    return {
        "template": _serialize_template(template_doc),
        "assets": sorted(assets, key=lambda asset: asset["name"].lower()),
        "placements": sorted((_serialize_template_placement(item) for item in placements), key=lambda item: (item["layer"], item["zIndex"], item["sortOrder"])),
        "resolvedTheme": await resolve_template_theme(template_doc),
    }


@api_router.post("/admin/template-assets")
async def admin_upload_template_asset(
    file: UploadFile = File(...),
    name: str = Form(""),
    tags: str = Form(""),
    status: str = Form("draft"),
    _: GoogleUser = Depends(require_admin_user),
):
    original_name = file.filename or ""
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_TEMPLATE_ASSET_EXTS:
        raise HTTPException(status_code=400, detail=f"Unsupported template asset type: {ext}")
    if status not in {"draft", "published", "archived"}:
        raise HTTPException(status_code=400, detail="status must be draft, published, or archived")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Asset file is empty")
    if len(data) > 75 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Template asset is too large (max 75MB)")
    asset_id = f"asset-{uuid.uuid4().hex}"
    stored_filename = f"{asset_id}{ext}"
    try:
        (TEMPLATE_ASSETS_DIR / stored_filename).write_bytes(data)
    except OSError as exc:
        raise HTTPException(status_code=500, detail="Could not save template asset") from exc
    mime_type = file.content_type or mimetypes.guess_type(original_name)[0] or "application/octet-stream"
    now = datetime.now(timezone.utc).isoformat()
    document = {
        "_id": asset_id,
        "id": asset_id,
        "name": name.strip() or Path(original_name).stem,
        "type": "video" if ext in {".webm", ".mp4"} else "image",
        "mimeType": mime_type,
        "filename": stored_filename,
        "fileSize": len(data),
        "checksum": f"sha256:{hashlib.sha256(data).hexdigest()}",
        "tags": list(dict.fromkeys(re.sub(r"[^a-z0-9]+", "-", item.lower()).strip("-") for item in tags.split(",") if item.strip())),
        "status": status,
        "version": 1,
        "created_at": now,
        "updated_at": now,
    }
    await db.media_assets.insert_one(document)
    return _serialize_media_asset(document)


@api_router.get("/admin/template-assets")
async def admin_list_media_assets(_: GoogleUser = Depends(require_admin_user)):
    assets = await db.media_assets.find().to_list(1000)
    return sorted((_serialize_media_asset(asset) for asset in assets), key=lambda asset: (asset["status"], asset["name"].lower()))


@api_router.get("/template-assets/{asset_id}/file")
async def get_template_asset_file(asset_id: str):
    asset = await db.media_assets.find_one({"_id": asset_id})
    if not asset:
        raise HTTPException(status_code=404, detail="Template asset not found")
    path = TEMPLATE_ASSETS_DIR / Path(asset.get("filename", "")).name
    if not path.exists():
        raise HTTPException(status_code=404, detail="Template asset file missing")
    return FileResponse(path, media_type=asset.get("mimeType") or "application/octet-stream")


# ───────────── Template demo videos (public marketing pages) ─────────────
# An admin can attach one demo video (+ poster) to a template. Uploaded files
# live in TEMPLATE_DEMOS_DIR under content-hashed names so they cache forever;
# alternatively a demo can point at any https:// or /api/ URL (e.g. a render).
DEMO_VIDEO_EXTS = {".webm", ".mp4"}
DEMO_POSTER_EXTS = {".webp", ".jpg", ".jpeg", ".png"}
DEMO_VIDEO_MAX_BYTES = 40 * 1024 * 1024
DEMO_POSTER_MAX_BYTES = 3 * 1024 * 1024


def _delete_demo_files(demo):
    for key in ("video", "poster"):
        url = (demo or {}).get(key) or ""
        if url.startswith("/api/template-demos/"):
            (TEMPLATE_DEMOS_DIR / Path(url).name).unlink(missing_ok=True)


async def _extract_demo_poster(video_path: Path, out_path: Path) -> bool:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        return False
    try:
        proc = await asyncio.create_subprocess_exec(
            ffmpeg, "-y", "-loglevel", "error", "-ss", "1", "-i", str(video_path),
            "-frames:v", "1", "-vf", "scale=540:-2", str(out_path),
            stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL,
        )
        await asyncio.wait_for(proc.wait(), timeout=30)
    except Exception:
        return False
    return out_path.exists() and out_path.stat().st_size > 0


@api_router.get("/template-demos")
async def list_template_demos():
    """Public map of template id → demo video for templates that have one."""
    docs = await db.templates.find({"isActive": True}).to_list(200)
    result = {}
    for doc in docs:
        demo = _serialize_template_demo(doc)
        if demo:
            result[doc.get("id") or doc.get("_id")] = demo
    return result


@api_router.get("/template-demos/{filename}")
async def get_template_demo_file(filename: str):
    path = TEMPLATE_DEMOS_DIR / Path(filename).name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Demo file not found")
    media_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    return FileResponse(path, media_type=media_type, headers={"Cache-Control": "public, max-age=31536000, immutable"})


@api_router.post("/admin/templates/{template_id}/demo")
async def admin_set_template_demo(
    template_id: str,
    file: Optional[UploadFile] = File(None),
    poster: Optional[UploadFile] = File(None),
    videoUrl: str = Form(""),
    posterUrl: str = Form(""),
    _: GoogleUser = Depends(require_admin_user),
):
    template = await db.templates.find_one({"_id": template_id})
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    video_url = videoUrl.strip()
    poster_url = posterUrl.strip()
    has_file = file is not None and bool(file.filename)
    if has_file == bool(video_url):
        raise HTTPException(status_code=400, detail="Upload a video file or give a video URL, not both")
    for value in (video_url, poster_url):
        if value and not (value.startswith("https://") or value.startswith("/api/")):
            raise HTTPException(status_code=400, detail="URLs must start with https:// or /api/")

    stored = {}
    if has_file:
        ext = Path(file.filename).suffix.lower()
        if ext not in DEMO_VIDEO_EXTS:
            raise HTTPException(status_code=400, detail="Demo video must be .webm or .mp4")
        data = await file.read()
        if not data:
            raise HTTPException(status_code=400, detail="Video file is empty")
        if len(data) > DEMO_VIDEO_MAX_BYTES:
            raise HTTPException(status_code=400, detail="Demo video is too large (max 40MB)")
        digest = hashlib.sha256(data).hexdigest()[:8]
        name = f"{re.sub(r'[^a-z0-9-]+', '-', template_id.lower()).strip('-')}.{digest}{ext}"
        video_path = TEMPLATE_DEMOS_DIR / name
        video_path.write_bytes(data)
        stored["video"] = f"/api/template-demos/{name}"
        poster_url = ""
        if poster is not None and poster.filename:
            pext = Path(poster.filename).suffix.lower()
            if pext not in DEMO_POSTER_EXTS:
                raise HTTPException(status_code=400, detail="Poster must be .webp, .jpg or .png")
            pdata = await poster.read()
            if len(pdata) > DEMO_POSTER_MAX_BYTES:
                raise HTTPException(status_code=400, detail="Poster is too large (max 3MB)")
            pname = f"{Path(name).stem}-poster{pext}"
            (TEMPLATE_DEMOS_DIR / pname).write_bytes(pdata)
            stored["poster"] = f"/api/template-demos/{pname}"
        else:
            pname = f"{Path(name).stem}-poster.jpg"
            if await _extract_demo_poster(video_path, TEMPLATE_DEMOS_DIR / pname):
                stored["poster"] = f"/api/template-demos/{pname}"
    else:
        stored["video"] = video_url
        if poster_url:
            stored["poster"] = poster_url

    _delete_demo_files({k: v for k, v in (template.get("demo") or {}).items() if v not in stored.values()})
    now = datetime.now(timezone.utc).isoformat()
    demo = {**stored, "source": "upload" if has_file else "url", "updated_at": now}
    await db.templates.update_one({"_id": template_id}, {"$set": {"demo": demo, "updated_at": now}})
    updated = await db.templates.find_one({"_id": template_id})
    return _serialize_template(updated)


@api_router.delete("/admin/templates/{template_id}/demo")
async def admin_clear_template_demo(template_id: str, _: GoogleUser = Depends(require_admin_user)):
    template = await db.templates.find_one({"_id": template_id})
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    _delete_demo_files(template.get("demo"))
    await db.templates.update_one({"_id": template_id}, {"$set": {"demo": None, "updated_at": datetime.now(timezone.utc).isoformat()}})
    updated = await db.templates.find_one({"_id": template_id})
    return _serialize_template(updated)


@api_router.patch("/admin/template-assets/{asset_id}")
async def admin_update_template_asset(asset_id: str, req: MediaAssetUpdateRequest, _: GoogleUser = Depends(require_admin_user)):
    asset = await db.media_assets.find_one({"_id": asset_id})
    if not asset:
        raise HTTPException(status_code=404, detail="Template asset not found")
    updates = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if req.name is not None:
        updates["name"] = req.name.strip() or asset.get("name", "")
    if req.tags is not None:
        updates["tags"] = list(dict.fromkeys(re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-") for value in req.tags if value.strip()))
    if req.status is not None:
        if req.status not in {"draft", "published", "archived"}:
            raise HTTPException(status_code=400, detail="status must be draft, published, or archived")
        updates["status"] = req.status
    await db.media_assets.update_one({"_id": asset_id}, {"$set": updates})
    if req.status is not None and req.status != asset.get("status"):
        affected = await db.template_asset_placements.find({"assetId": asset_id}).to_list(500)
        for template_id in {placement.get("templateId") for placement in affected if placement.get("templateId")}:
            await _bump_template_asset_version(template_id)
    return _serialize_media_asset(await db.media_assets.find_one({"_id": asset_id}))


@api_router.delete("/admin/template-assets/{asset_id}")
async def admin_delete_template_asset(asset_id: str, _: GoogleUser = Depends(require_admin_user)):
    asset = await db.media_assets.find_one({"_id": asset_id})
    if not asset:
        raise HTTPException(status_code=404, detail="Template asset not found")
    assignment_count = await db.template_asset_placements.count_documents({"assetId": asset_id})
    if assignment_count:
        raise HTTPException(status_code=409, detail=f"Remove this asset's {assignment_count} template assignment(s) before deleting it")
    path = TEMPLATE_ASSETS_DIR / Path(asset.get("filename", "")).name
    await db.media_assets.delete_one({"_id": asset_id})
    try:
        if path.is_file():
            path.unlink()
    except OSError as exc:
        logger.warning("Deleted template asset metadata but could not remove %s: %s", path, exc)
    return {"deleted": True, "id": asset_id}


@api_router.post("/admin/templates/{template_id}/asset-placements")
async def admin_create_template_placement(template_id: str, req: TemplatePlacementCreateRequest, _: GoogleUser = Depends(require_admin_user)):
    template_doc = await db.templates.find_one({"_id": template_id})
    if not template_doc:
        raise HTTPException(status_code=404, detail="Template not found")
    if not await db.media_assets.find_one({"_id": req.assetId}):
        raise HTTPException(status_code=404, detail="Template asset not found")
    values = _validate_placement(req.model_dump(), template_doc)
    asset_version = await _bump_template_asset_version(template_id)
    placement_id = f"placement-{uuid.uuid4().hex}"
    document = {"_id": placement_id, "id": placement_id, "templateId": template_id, "templateVersion": asset_version, **values}
    await db.template_asset_placements.insert_one(document)
    return _serialize_template_placement(document)


@api_router.patch("/admin/template-asset-placements/{placement_id}")
async def admin_update_template_placement(placement_id: str, req: TemplatePlacementUpdateRequest, _: GoogleUser = Depends(require_admin_user)):
    placement = await db.template_asset_placements.find_one({"_id": placement_id})
    if not placement:
        raise HTTPException(status_code=404, detail="Template asset placement not found")
    template_doc = await db.templates.find_one({"_id": placement.get("templateId")})
    updates = {key: value for key, value in req.model_dump().items() if value is not None}
    updates = _validate_placement({**placement, **updates}, template_doc)
    updates.pop("_id", None)
    updates["templateVersion"] = await _bump_template_asset_version(placement.get("templateId"))
    await db.template_asset_placements.update_one({"_id": placement_id}, {"$set": updates})
    return _serialize_template_placement(await db.template_asset_placements.find_one({"_id": placement_id}))


@api_router.delete("/admin/template-asset-placements/{placement_id}")
async def admin_delete_template_placement(placement_id: str, _: GoogleUser = Depends(require_admin_user)):
    placement = await db.template_asset_placements.find_one({"_id": placement_id})
    if not placement:
        raise HTTPException(status_code=404, detail="Template asset placement not found")
    await db.template_asset_placements.delete_one({"_id": placement_id})
    await _bump_template_asset_version(placement.get("templateId"))
    return {"deleted": True, "id": placement_id}


@api_router.patch("/admin/templates/{template_id}/settings")
async def admin_update_template_settings(
    template_id: str,
    req: TemplateSettingsRequest,
    _: GoogleUser = Depends(require_admin_user),
):
    existing = await db.templates.find_one({"_id": template_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Template not found")
    settings = dict(req.settings or {})
    # Basic sanity checks so a typo can't brick the create flow.
    max_images = int(settings.get("maxImages") or 0)
    if max_images < 1 or max_images > 12:
        raise HTTPException(status_code=400, detail="maxImages must be between 1 and 12")
    max_slides = int(settings.get("maxSlides") or 0)
    if max_slides < 1 or max_slides > 24:
        raise HTTPException(status_code=400, detail="maxSlides must be between 1 and 24")
    durations = settings.get("durations") or []
    if not isinstance(durations, list) or not durations or not all(isinstance(d, (int, float)) and 5 <= int(d) <= 60 for d in durations):
        raise HTTPException(status_code=400, detail="durations must be a non-empty list of seconds between 5 and 60")
    settings["durations"] = sorted({int(d) for d in durations})
    settings["captionPerImage"] = bool(settings.get("captionPerImage"))
    # Per-duration image caps: keys must be allowed durations, values 1..maxImages.
    per_duration_raw = settings.get("imagesPerDuration") or {}
    if not isinstance(per_duration_raw, dict):
        raise HTTPException(status_code=400, detail="imagesPerDuration must be a mapping of duration to image count")
    per_duration = {}
    for key, value in per_duration_raw.items():
        if str(value).strip() == "":
            continue
        try:
            d, n = int(key), int(value)
        except (TypeError, ValueError):
            raise HTTPException(status_code=400, detail="imagesPerDuration must contain whole numbers")
        if d not in settings["durations"]:
            raise HTTPException(status_code=400, detail=f"imagesPerDuration has a duration ({d}) not in the allowed durations")
        if n < 1 or n > max_images:
            raise HTTPException(status_code=400, detail=f"imagesPerDuration[{d}] must be between 1 and maxImages ({max_images})")
        per_duration[str(d)] = n
    settings["imagesPerDuration"] = per_duration
    # Credit cost per duration: default must be a non-negative int, and every
    # keyed override must reference an allowed duration (same shape/rules as
    # imagesPerDuration above, since pricing is dynamic-duration-aware too).
    pricing_raw = settings.get("pricing") or {}
    if not isinstance(pricing_raw, dict):
        raise HTTPException(status_code=400, detail="pricing must be an object with 'default' and 'byDuration'")
    try:
        pricing_default = int(pricing_raw.get("default", 0))
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="pricing.default must be a whole number of credits")
    if pricing_default < 0:
        raise HTTPException(status_code=400, detail="pricing.default must be 0 or more credits")
    by_duration_raw = pricing_raw.get("byDuration") or {}
    if not isinstance(by_duration_raw, dict):
        raise HTTPException(status_code=400, detail="pricing.byDuration must be a mapping of duration to credit cost")
    by_duration = {}
    for key, value in by_duration_raw.items():
        if str(value).strip() == "":
            continue
        try:
            d, cost = int(key), int(value)
        except (TypeError, ValueError):
            raise HTTPException(status_code=400, detail="pricing.byDuration must contain whole numbers")
        if d not in settings["durations"]:
            raise HTTPException(status_code=400, detail=f"pricing.byDuration has a duration ({d}) not in the allowed durations")
        if cost < 0:
            raise HTTPException(status_code=400, detail=f"pricing.byDuration[{d}] must be 0 or more credits")
        by_duration[str(d)] = cost
    settings["pricing"] = {"default": pricing_default, "byDuration": by_duration}
    # Fallback URL for "My Music": optional, but if set it must at least look
    # like a fetchable public link — the real reachability check happens at
    # render time (a link that's fine today might go dead later).
    fallback_url = str(settings.get("customMusicFallbackUrl") or "").strip()
    if fallback_url and not fallback_url.startswith("https://"):
        raise HTTPException(status_code=400, detail="customMusicFallbackUrl must start with https://")
    settings["customMusicFallbackUrl"] = fallback_url
    await db.templates.update_one(
        {"_id": template_id},
        {"$set": {"settings": settings, "updated_at": datetime.now(timezone.utc).isoformat()}},
    )
    updated = await db.templates.find_one({"_id": template_id})
    return (await _attach_template_render_counts([_serialize_template(updated)]))[0]


@api_router.get("/admin/categories")
async def admin_list_categories(_: GoogleUser = Depends(require_admin_user)):
    docs = await db.categories.find().to_list(200)
    categories = [_serialize_category(d) for d in docs]
    categories.sort(key=lambda c: (c["sortOrder"], c["name"].lower()))
    return categories


@api_router.post("/admin/categories")
async def admin_create_category(req: CategoryFormRequest, _: GoogleUser = Depends(require_admin_user)):
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Category name is required")
    category_id = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    if not category_id:
        raise HTTPException(status_code=400, detail="Category name must contain letters or numbers")
    if await db.categories.find_one({"_id": category_id}):
        raise HTTPException(status_code=409, detail="A category with this name already exists")
    category_type = req.type if req.type in CATEGORY_TYPES else DEFAULT_CATEGORY_TYPE
    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "_id": category_id,
        "id": category_id,
        "name": name,
        "type": category_type,
        "description": req.description.strip(),
        "icon": req.icon or "✨",
        "sharedSteps": req.sharedSteps or ["photos", "music"],
        "form": req.form or {"fields": []},
        "isActive": req.isActive,
        "sortOrder": req.sortOrder,
        "created_at": now,
        "updated_at": now,
    }
    await db.categories.insert_one(doc)
    return _serialize_category(doc)


@api_router.patch("/admin/categories/{category_id}")
async def admin_update_category(category_id: str, req: CategoryFormRequest, _: GoogleUser = Depends(require_admin_user)):
    existing = await db.categories.find_one({"_id": category_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Category not found")
    updates = {
        "name": req.name.strip() or existing.get("name"),
        "type": req.type if req.type in CATEGORY_TYPES else DEFAULT_CATEGORY_TYPE,
        "description": req.description.strip(),
        "icon": req.icon or "✨",
        "sharedSteps": req.sharedSteps or ["photos", "music"],
        "form": req.form or {"fields": []},
        "isActive": req.isActive,
        "sortOrder": req.sortOrder,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.categories.update_one({"_id": category_id}, {"$set": updates})
    updated = await db.categories.find_one({"_id": category_id})
    return _serialize_category(updated)


@api_router.delete("/admin/categories/{category_id}")
async def admin_delete_category(category_id: str, _: GoogleUser = Depends(require_admin_user)):
    existing = await db.categories.find_one({"_id": category_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Category not found")
    await db.categories.delete_one({"_id": category_id})
    return {"deleted": category_id}


@api_router.get("/admin/dashboard")
async def admin_dashboard(_: GoogleUser = Depends(require_admin_user)):
    users = await db.users.count_documents({})
    renders = await db.renders.count_documents({})
    queued = await db.renders.count_documents({"status": "queued"})
    rendering = await db.renders.count_documents({"status": "rendering"})
    done = await db.renders.count_documents({"status": "done"})
    failed = await db.renders.count_documents({"status": "failed"})
    active_since = datetime.now(timezone.utc).timestamp() - 15 * 60
    recent_docs = await db.renders.find().sort("created_at", -1).to_list(200)
    live_users = len({d.get("userId") for d in recent_docs if d.get("userId") and d.get("created_at") and datetime.fromisoformat(d["created_at"]).timestamp() >= active_since})
    since_24h = datetime.now(timezone.utc) - timedelta(hours=24)
    error_counts_24h = {
        cat: await db.error_logs.count_documents({"category": cat, "created_at": {"$gte": since_24h}})
        for cat in sorted(ERROR_LOG_CATEGORIES)
    }
    return {
        "users": users,
        "videos": renders,
        "liveUsers": live_users,
        "renders": {"queued": queued, "rendering": rendering, "done": done, "failed": failed},
        "errorCounts24h": error_counts_24h,
        "recent": [
            {"id": d["_id"], "userEmail": d.get("userEmail"), "template": d.get("template"), "status": d.get("status"), "created_at": d.get("created_at")}
            for d in recent_docs[:10]
        ],
    }


@api_router.get("/admin/users")
async def admin_users(_: GoogleUser = Depends(require_admin_user)):
    users = await db.users.find().sort("updated_at", -1).to_list(500)
    result = []
    for user in users:
        user_renders = await db.renders.find({"userId": user["_id"]}).to_list(500)
        wallet_doc = await db.wallets.find_one({"_id": user["_id"]})
        result.append({"id": user["_id"], "balance": (wallet_doc or {}).get("balance", 0), "email": user.get("email"), "name": user.get("name"), "picture": user.get("picture"), "created_at": user.get("created_at"), "updated_at": user.get("updated_at"), "renderCount": len(user_renders), "lastRender": user_renders[-1].get("created_at") if user_renders else None})
    return result


def _serialize_api_client(doc: dict) -> dict:
    return {
        "id": doc["_id"],
        "name": doc.get("name"),
        "contactEmail": doc.get("contactEmail"),
        "keyPrefix": doc.get("keyPrefix"),
        "requestsPerMinute": doc.get("requestsPerMinute", DEFAULT_API_CLIENT_RPM),
        "maxConcurrentRenders": doc.get("maxConcurrentRenders", DEFAULT_API_CLIENT_MAX_CONCURRENT),
        "isActive": bool(doc.get("isActive", True)),
        "created_at": doc.get("created_at"),
        "lastUsedAt": doc.get("lastUsedAt"),
    }


@api_router.post(
    "/admin/api-clients",
    tags=["API Clients"],
    summary="Issue a new partner API key",
    response_model=ApiClientCreateResponse,
)
async def admin_create_api_client(req: ApiClientCreateRequest, _: GoogleUser = Depends(require_admin_user)):
    """Issues a new partner API key for third-party render automation.

    The raw key (`apiKey`) is returned **exactly once**, in this response —
    only its SHA-256 hash is persisted, so it can't be recovered later, only
    revoked (`PATCH .../{id}` with `isActive: false`) and reissued.

    Callers authenticate to `POST /api/renders` with
    `Authorization: Bearer <apiKey>` in place of the usual session JWT. That
    identity is exempt from reCAPTCHA and credit charges, but is rate limited
    per key — see `requestsPerMinute` and `maxConcurrentRenders` below."""
    name = req.name.strip()
    email = req.contactEmail.strip()
    if not name:
        raise HTTPException(status_code=400, detail="name is required")
    if not email:
        raise HTTPException(status_code=400, detail="contactEmail is required")
    raw_key, hashed_key, display_prefix = _generate_api_key()
    client_id = uuid.uuid4().hex
    doc = {
        "_id": client_id,
        "name": name,
        "contactEmail": email,
        "hashedKey": hashed_key,
        "keyPrefix": display_prefix,
        "requestsPerMinute": max(1, int(req.requestsPerMinute or DEFAULT_API_CLIENT_RPM)),
        "maxConcurrentRenders": max(1, int(req.maxConcurrentRenders or DEFAULT_API_CLIENT_MAX_CONCURRENT)),
        "isActive": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "lastUsedAt": None,
    }
    await db.api_clients.insert_one(doc)
    return {"apiKey": raw_key, "client": _serialize_api_client(doc)}


@api_router.get(
    "/admin/api-clients",
    tags=["API Clients"],
    summary="List partner API clients",
    response_model=List[ApiClientResponse],
)
async def admin_list_api_clients(_: GoogleUser = Depends(require_admin_user)):
    """Every issued API client, active or revoked. Never includes the raw
    key — only `keyPrefix`, enough to tell keys apart in a list."""
    docs = await db.api_clients.find().to_list(500)
    return [_serialize_api_client(d) for d in docs]


@api_router.patch(
    "/admin/api-clients/{client_id}",
    tags=["API Clients"],
    summary="Update or revoke a partner API key",
    response_model=ApiClientResponse,
)
async def admin_update_api_client(client_id: str, req: ApiClientUpdateRequest, _: GoogleUser = Depends(require_admin_user)):
    """Adjusts a client's rate/concurrency limits, and/or flips `isActive`.

    Setting `isActive: false` is how a key is revoked — it starts failing
    `POST /api/renders` with 401 immediately. There's no raw-key rotation
    endpoint; issue a new client and revoke the old one instead."""
    current = await db.api_clients.find_one({"_id": client_id})
    if not current:
        raise HTTPException(status_code=404, detail="API client not found")
    update: Dict[str, Any] = {}
    if req.isActive is not None:
        update["isActive"] = req.isActive
    if req.requestsPerMinute is not None:
        update["requestsPerMinute"] = max(1, int(req.requestsPerMinute))
    if req.maxConcurrentRenders is not None:
        update["maxConcurrentRenders"] = max(1, int(req.maxConcurrentRenders))
    if update:
        await db.api_clients.update_one({"_id": client_id}, {"$set": update})
    updated = await db.api_clients.find_one({"_id": client_id})
    return _serialize_api_client(updated)


@api_router.get("/admin/renders")
async def admin_renders(
    page: int = 1,
    pageSize: int = 50,
    status: Optional[str] = None,
    dateFrom: Optional[str] = None,
    dateTo: Optional[str] = None,
    _: GoogleUser = Depends(require_admin_user),
):
    page = max(1, page)
    pageSize = max(1, min(200, pageSize))
    filter_query: Dict[str, Any] = {}
    if status:
        filter_query["status"] = status
    if dateFrom or dateTo:
        # created_at is stored as an ISO 8601 string, which sorts/compares
        # lexicographically the same as chronologically — plain string
        # bounds work without parsing, on both storage backends.
        date_range: Dict[str, Any] = {}
        if dateFrom:
            date_range["$gte"] = dateFrom if len(dateFrom) > 10 else f"{dateFrom}T00:00:00"
        if dateTo:
            date_range["$lte"] = dateTo if len(dateTo) > 10 else f"{dateTo}T23:59:59.999999"
        filter_query["created_at"] = date_range

    total = await db.renders.count_documents(filter_query)
    all_matching = await db.renders.find(filter_query).sort("created_at", -1).to_list(100000)
    start = (page - 1) * pageSize
    docs = all_matching[start:start + pageSize]

    templates_by_id = {t["_id"]: t for t in await db.templates.find().to_list(1000)}
    items = [
        {
            "id": d["_id"],
            "userId": d.get("userId"),
            "userEmail": d.get("userEmail"),
            "template": d.get("template"),
            "templateName": templates_by_id.get(d.get("template"), {}).get("name", d.get("template")),
            "category": d.get("category"),
            "durationInSeconds": d.get("durationInSeconds"),
            "status": d.get("status"),
            "progress": d.get("progress", 0),
            "created_at": d.get("created_at"),
            "finished_at": d.get("finished_at"),
            "error": d.get("error"),
            "video_url": _render_video_url(d),
            "isPublic": bool(d.get("isPublic", False)),
            "isPremium": bool(d.get("isPremium", False)),
        }
        for d in docs
    ]
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


class AdminRenderUpdateRequest(BaseModel):
    videoUrl: Optional[str] = None
    isPublic: Optional[bool] = None
    isPremium: Optional[bool] = None


@api_router.patch("/admin/renders/{render_id}")
async def admin_update_render(
    render_id: str,
    req: AdminRenderUpdateRequest,
    _: GoogleUser = Depends(require_admin_user),
):
    existing = await db.renders.find_one({"_id": render_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Render not found")
    update: Dict[str, Any] = {}
    if req.videoUrl is not None:
        video_url = req.videoUrl.strip()
        if video_url and not (video_url.startswith("http://") or video_url.startswith("https://") or video_url.startswith("/")):
            raise HTTPException(status_code=400, detail="videoUrl must be an absolute URL or an absolute path")
        # Empty string clears the override, reverting to our own streaming endpoint.
        update["videoUrlOverride"] = video_url or None
    if req.isPublic is not None:
        update["isPublic"] = bool(req.isPublic)
    if req.isPremium is not None:
        update["isPremium"] = bool(req.isPremium)
    if update:
        await db.renders.update_one({"_id": render_id}, {"$set": update})
    updated = await db.renders.find_one({"_id": render_id})
    return {
        "id": updated["_id"],
        "video_url": _render_video_url(updated),
        "isPublic": bool(updated.get("isPublic", False)),
        "isPremium": bool(updated.get("isPremium", False)),
    }


def _parse_date_bound(value: str, end_of_day: bool) -> datetime:
    """error_logs.created_at is a real BSON Date (unlike every other
    collection's ISO string), so its admin filter needs an actual datetime
    to compare against rather than the string bounds /admin/renders uses."""
    text = value if len(value) > 10 else f"{value}T{'23:59:59.999999' if end_of_day else '00:00:00'}"
    parsed = datetime.fromisoformat(text)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


@api_router.get("/admin/error-logs")
async def admin_error_logs(
    page: int = 1,
    pageSize: int = 50,
    category: Optional[str] = None,
    severity: Optional[str] = None,
    resolved: Optional[bool] = None,
    dateFrom: Optional[str] = None,
    dateTo: Optional[str] = None,
    _: GoogleUser = Depends(require_admin_user),
):
    page = max(1, page)
    pageSize = max(1, min(200, pageSize))
    filter_query: Dict[str, Any] = {}
    if category:
        filter_query["category"] = category
    if severity:
        filter_query["severity"] = severity
    if resolved is not None:
        filter_query["resolved"] = resolved
    if dateFrom or dateTo:
        date_range: Dict[str, Any] = {}
        if dateFrom:
            date_range["$gte"] = _parse_date_bound(dateFrom, end_of_day=False)
        if dateTo:
            date_range["$lte"] = _parse_date_bound(dateTo, end_of_day=True)
        filter_query["created_at"] = date_range

    total = await db.error_logs.count_documents(filter_query)
    all_matching = await db.error_logs.find(filter_query).sort("created_at", -1).to_list(100000)
    start = (page - 1) * pageSize
    docs = all_matching[start:start + pageSize]

    items = [
        {
            "id": d["_id"],
            "category": d.get("category"),
            "severity": d.get("severity"),
            "message": d.get("message"),
            "detail": d.get("detail"),
            "statusCode": d.get("statusCode"),
            "path": d.get("path"),
            "userId": d.get("userId"),
            "userEmail": d.get("userEmail"),
            "source": d.get("source"),
            "errorId": d.get("errorId"),
            "context": d.get("context"),
            "resolved": bool(d.get("resolved", False)),
            "created_at": d["created_at"].isoformat() if isinstance(d.get("created_at"), datetime) else d.get("created_at"),
        }
        for d in docs
    ]
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


class AdminErrorLogUpdateRequest(BaseModel):
    resolved: bool


@api_router.patch("/admin/error-logs/{log_id}")
async def admin_update_error_log(
    log_id: str,
    req: AdminErrorLogUpdateRequest,
    _: GoogleUser = Depends(require_admin_user),
):
    existing = await db.error_logs.find_one({"_id": log_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Error log not found")
    await db.error_logs.update_one({"_id": log_id}, {"$set": {"resolved": req.resolved}})
    return {"id": log_id, "resolved": req.resolved}


WEDDING_SLIDES_VERSION = 7
WEDDING_SLIDES_UNAVAILABLE = "The video renderer is being updated. No credits were charged. Please try again shortly."


async def _require_wedding_slides():
    async with httpx.AsyncClient(timeout=5) as client:
        try:
            response = await client.get(f"{RENDER_SERVICE_URL}/health")
            response.raise_for_status()
            ready = response.json().get("weddingSlidesVersion") == WEDDING_SLIDES_VERSION
        except (httpx.HTTPError, ValueError, AttributeError):
            ready = False
    if not ready:
        raise HTTPException(status_code=503, detail=WEDDING_SLIDES_UNAVAILABLE)


async def _run_render_job(job_id: str, payload: dict, user_id: Optional[str] = None, credit_cost: int = 0):
    """Background worker: dispatch to render-service, poll progress, download mp4, update Mongo doc.

    Any credits reserved for this job (see create_render) are settled exactly
    once in the `finally` block below, based on the render doc's final status
    — capture on "done", release (refund) otherwise — regardless of which of
    the several return points below the job exits through."""
    internal_id = None
    stage = "dispatch"
    last_progress = 0.0

    async def record_render_error(message, *, detail=None, status_code=None,
                                  severity="error", worker_error=None, source="backend"):
        diagnostics = worker_error if isinstance(worker_error, dict) else {}
        await log_error(
            "rendering", message, detail=detail, status_code=status_code,
            severity=severity, source=source,
            path=f"/api/renders/{job_id}",
            context={
                "renderId": job_id, "jobId": internal_id,
                "stage": diagnostics.get("stage") or stage,
                "template": payload.get("template"), "category": payload.get("category"),
                "progress": last_progress,
                "userId": _redact_sub(user_id) if user_id else None,
                "stack": str(diagnostics.get("stack") or "")[:16000] or None,
            },
        )
    try:
        current_db = db
        logger.info("render.dispatch %s", json.dumps({"renderId": job_id, "endpoint": f"{RENDER_SERVICE_URL}/render-async", "payload": payload}, default=str))
        async with httpx.AsyncClient(timeout=httpx.Timeout(30, connect=10)) as hc:
            start = await hc.post(f"{RENDER_SERVICE_URL}/render-async", json=payload, headers={"X-Render-Id": job_id})
        if start.status_code != 200:
            detail = start.text[:4000] or 'render service rejected job'
            logger.error('render.rejected renderId=%s status=%s response=%s', job_id, start.status_code, detail)
            await current_db.renders.update_one({"_id": job_id}, {"$set": {"status": "failed", "error": detail}})
            await record_render_error("Render service rejected job", detail=detail, status_code=start.status_code, source="render-service")
            return
        accepted = start.json()
        if payload.get("requiresWeddingSlides") and accepted.get("weddingSlidesVersion") != WEDDING_SLIDES_VERSION:
            await current_db.renders.update_one({"_id": job_id}, {"$set": {"status": "failed", "error": WEDDING_SLIDES_UNAVAILABLE}})
            await record_render_error("Render worker does not support the required wedding slides", source="render-service")
            return
        internal_id = accepted["jobId"]
        logger.info("render.accepted renderId=%s jobId=%s", job_id, internal_id)
        stage = "poll"
        await current_db.renders.update_one({"_id": job_id}, {"$set": {"status": "rendering", "internal_id": internal_id}})

        # Poll every 2s, up to 15 min.
        deadline = asyncio.get_event_loop().time() + 15 * 60
        last_progress = -1.0
        poll_error_logged = False
        async with httpx.AsyncClient(timeout=httpx.Timeout(20, connect=5)) as hc:
            while True:
                if asyncio.get_event_loop().time() > deadline:
                    logger.error("render.timeout renderId=%s jobId=%s", job_id, internal_id)
                    await current_db.renders.update_one({"_id": job_id}, {"$set": {"status": "failed", "error": "timeout"}})
                    await record_render_error("Render job timed out after 15 minutes")
                    return
                await asyncio.sleep(2)
                try:
                    poll = await hc.get(f"{RENDER_SERVICE_URL}/jobs/{internal_id}")
                except httpx.HTTPError:
                    logger.warning("render.poll_error renderId=%s jobId=%s", job_id, internal_id, exc_info=True)
                    if not poll_error_logged:
                        await record_render_error("Render service polling connection failed; retrying", detail=traceback.format_exc(), severity="warning")
                        poll_error_logged = True
                    continue
                if poll.status_code != 200:
                    logger.warning("render.poll_rejected renderId=%s jobId=%s status=%s response=%s", job_id, internal_id, poll.status_code, poll.text[:4000])
                    if not poll_error_logged:
                        await record_render_error("Render service polling request rejected; retrying", detail=poll.text[:2000], status_code=poll.status_code, severity="warning")
                        poll_error_logged = True
                    continue
                poll_error_logged = False
                data = poll.json()
                progress = float(data.get("progress") or 0)
                status = data.get("status")
                if abs(progress - last_progress) >= 0.02 or status != "rendering":
                    last_progress = progress
                    await current_db.renders.update_one(
                        {"_id": job_id},
                        {"$set": {"status": status, "progress": progress}},
                    )
                if status == "done":
                    stage = "download"
                    # download the mp4
                    dl = await hc.get(f"{RENDER_SERVICE_URL}/jobs/{internal_id}/video", timeout=httpx.Timeout(120, connect=10))
                    if dl.status_code != 200:
                        logger.error("render.download_failed renderId=%s jobId=%s status=%s response=%s", job_id, internal_id, dl.status_code, dl.text[:4000])
                        await current_db.renders.update_one({"_id": job_id}, {"$set": {"status": "failed", "error": "download failed"}})
                        await record_render_error("Failed to download finished video from render service", status_code=dl.status_code, detail=dl.text[:2000])
                        return
                    stage = "save_video"
                    out_path = RENDERS_DIR / f"{job_id}.mp4"
                    out_path.write_bytes(dl.content)
                    finished_at = datetime.now(timezone.utc)
                    await current_db.renders.update_one(
                        {"_id": job_id},
                        {"$set": {
                            "status": "done",
                            "progress": 1.0,
                            "size_bytes": len(dl.content),
                            "finished_at": finished_at.isoformat(),
                            # The downloadable file is deleted RENDER_FILE_RETENTION_DAYS
                            # after it becomes available — see _cleanup_expired_renders().
                            "expiresAt": (finished_at + timedelta(days=RENDER_FILE_RETENTION_DAYS)).isoformat(),
                            "fileRemoved": False,
                        }},
                    )
                    logger.info("render.completed renderId=%s jobId=%s sizeBytes=%s", job_id, internal_id, len(dl.content))
                    return
                if status == "failed":
                    render_error = data.get("error") or "render failed"
                    logger.error("render.failed renderId=%s jobId=%s error=%s", job_id, internal_id, render_error)
                    await current_db.renders.update_one(
                        {"_id": job_id},
                        {"$set": {"status": "failed", "error": render_error}},
                    )
                    await record_render_error("Render service reported job failure", detail=render_error, worker_error=data.get("errorDetails"), source="render-service")
                    return
    except Exception as e:  # noqa: BLE001
        logger.exception("render.crashed renderId=%s jobId=%s stage=%s", job_id, internal_id, stage)
        await record_render_error("Render job crashed with an unhandled exception", detail=str(e),
                                  worker_error={"stage": stage, "stack": traceback.format_exc()})
        await db.renders.update_one({"_id": job_id}, {"$set": {"status": "failed", "error": str(e)}})
    finally:
        if credit_cost > 0 and user_id:
            final_doc = await db.renders.find_one({"_id": job_id})
            final_status = (final_doc or {}).get("status")
            try:
                if final_status == "done":
                    await wallet.capture(db, user_id, job_id)
                else:
                    await wallet.release(db, user_id, job_id)
            except Exception:
                logger.exception("render.credit_settlement_failed renderId=%s jobId=%s status=%s", job_id, internal_id, final_status)
                stage = "credit_settlement"
                await record_render_error("Render credit settlement failed", detail=traceback.format_exc())
                raise


async def _cleanup_expired_renders():
    """Deletes the on-disk .mp4 for any render whose expiresAt has passed.
    The database record is kept (My Downloads still lists it, marked
    expired) — only the large binary file is removed."""
    now = datetime.now(timezone.utc).isoformat()
    candidates = await db.renders.find({"status": "done", "fileRemoved": {"$ne": True}}).to_list(1000)
    for doc in candidates:
        expires_at = doc.get("expiresAt")
        if not expires_at or expires_at > now:
            continue
        path = RENDERS_DIR / f"{doc['_id']}.mp4"
        try:
            path.unlink(missing_ok=True)
        except OSError:
            logger.exception("failed to delete expired render file for %s", doc["_id"])
            continue
        await db.renders.update_one({"_id": doc["_id"]}, {"$set": {"fileRemoved": True}})


async def _expiry_cleanup_loop():
    while True:
        try:
            await _cleanup_expired_renders()
        except Exception:  # noqa: BLE001
            logger.exception("render expiry cleanup pass failed")
        await asyncio.sleep(RENDER_CLEANUP_INTERVAL_SECONDS)


async def _free_previews_today(sub: str) -> int:
    day_start_iso = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    return await db.renders.count_documents({"userId": sub, "freePreview": True, "created_at": {"$gte": day_start_iso}})


def _lock_info(doc: dict) -> dict:
    """The lock metadata of a watermarked preview: AI quick videos keep it under
    `ai`, website "try it" previews under `preview`."""
    ai_meta = doc.get("ai") or {}
    return ai_meta if ai_meta.get("locked") else (doc.get("preview") or {})


def _is_locked_preview(doc: dict) -> bool:
    return bool(_lock_info(doc).get("locked"))


@api_router.post("/renders", tags=["Renders"], summary="Queue a video render")
async def create_render(
    req: RenderRequest,
    background: BackgroundTasks,
    request: Request,
    user: GoogleUser = Depends(require_render_user),
):
    """Validates the payload against the template's form rules and queues a
    background render job; the video is not ready when this returns — poll
    `GET /renders/{id}`.

    `Authorization: Bearer <token>` accepts either a first-party session JWT
    (from `/auth/google`, `/auth/apple`, or `/auth/guest`) or a partner API
    key issued via `POST /admin/api-clients` (`sk_live_...`). API-key callers
    skip reCAPTCHA and credit charges but are rate limited — see
    `requestsPerMinute` / `maxConcurrentRenders` on the issuing client."""
    return await _create_render(req, background, request, user)


async def _create_render(
    req: RenderRequest,
    background: BackgroundTasks,
    request: Request,
    user: GoogleUser,
    *,
    credit_override: Optional[int] = None,
    skip_human_check: bool = False,
    any_duration: bool = False,
    extra_doc: Optional[Dict[str, Any]] = None,
    extra_payload: Optional[Dict[str, Any]] = None,
):
    """The render lifecycle behind POST /renders, shared with the AI video and
    DreamWedds flows. The keyword-only overrides are for server-side callers:
    `credit_override` replaces the template's credit price (partners stay free),
    `skip_human_check` is for re-renders the server starts itself (e.g. an AI
    preview unlock), `any_duration` skips the template's list of lengths (the
    caller sets the length itself), and `extra_doc` / `extra_payload` add fields to the render
    record and the render-service payload (e.g. `ai` metadata, `watermark`)."""
    # Kept untouched (the validation below rewrites req in place) so a watermarked
    # preview can be re-rendered clean from exactly what the user submitted.
    submitted_request = req.model_dump(exclude={"recaptchaToken", "humanToken", "preview"})
    # Guests (signed-out native users) get a small daily render allowance keyed
    # by their on-device id — enough to try the app under Guideline 5.1.1(v)
    # without needing an account, but not an unlimited free render farm.
    if _is_guest(user):
        today_count = await _guest_renders_today(user.sub)
        if today_count >= GUEST_DAILY_RENDER_LIMIT:
            raise HTTPException(
                status_code=429,
                detail=f"Guests can create up to {GUEST_DAILY_RENDER_LIMIT} videos per day. Sign in to keep creating.",
            )

    # Partner API clients aren't credit- or recaptcha-gated, but they are rate
    # limited (requests/minute) and capped on how many jobs can be in flight at
    # once — the two backstops that keep one partner from exhausting the render
    # worker. Checked before anything else so a throttled call never reserves
    # credits or starts validating a payload we're about to reject anyway.
    if _is_api_client(user):
        _check_api_rate_limit(user.api_client_id, user.api_rate_limit_rpm)
        await _check_api_concurrency(user.api_client_id, user.api_max_concurrent)

    # Native app clients can't run reCAPTCHA v3 (it's a browser API), and API
    # clients are server-to-server with no browser at all — both are exempt.
    # See _is_native_client — this must not test `azp` directly, which is
    # absent from the session JWTs the app actually sends.
    if skip_human_check or _is_native_client(user) or _is_api_client(user):
        recaptcha_result = None
    else:
        # Preferred path: a pass from /verify-human, redeemed while the user was
        # still filling the form. Fall back to verifying a raw token here for
        # clients that haven't picked up the new flow yet (or whose pass expired
        # during a long session).
        pass_result = _verify_human_pass(req.humanToken)
        if pass_result is not None:
            recaptcha_result = pass_result or None
        else:
            recaptcha_result = await verify_recaptcha_token(req.recaptchaToken, request.client.host if request.client else None)
    template_doc = await db.templates.find_one({"_id": req.template})
    category_doc = await db.categories.find_one({"name": (template_doc or {}).get("category", "")})
    # The same manifest the client rendered its form from — form and validation
    # cannot drift because both come from resolve_template_form.
    form_manifest = resolve_template_form(template_doc, category_doc)
    template_settings = form_manifest["settings"]
    photos_step = form_manifest["steps"]["photos"]

    # Preferred payload: images[{imageUrl,text}]. Unpack into photos[] (render
    # service contract) and photoMessages (caption resolution) keeping pairs aligned.
    if req.images:
        req.photos = [image.imageUrl for image in req.images]
        cap_len = photos_step["captionMaxLength"]
        req.fields = {**(req.fields or {}), "photoMessages": [image.text[:cap_len] for image in req.images]}

    # Duration: either derived from screen count ("perScreen", Timeline/Journey)
    # or a user pick validated against the template's allowed durations.
    duration_mode = template_settings.get("durationMode")
    if duration_mode == "perScreen":
        timeline_settings = template_settings.get("timeline") or {}
        min_items = int(timeline_settings.get("minItems") or 1)
        max_items = int(timeline_settings.get("maxItems") or 12)
        fixed_screens = int(timeline_settings.get("fixedScreens") or 3)
        seconds_per_screen = float(template_settings.get("secondsPerScreen") or 2.5)
        items = [it for it in ((req.fields or {}).get("timelineItems") or []) if isinstance(it, dict)]
        if len(items) < min_items:
            raise HTTPException(status_code=400, detail=f"Add at least {min_items} timeline moments")
        if len(items) > max_items:
            raise HTTPException(status_code=400, detail=f"A timeline can have at most {max_items} moments")
        total_screens = len(items) + fixed_screens
        # Server is authoritative: recompute the length so a tampered client
        # value can't stretch/shrink the video off its per-screen budget.
        req.durationInSeconds = int(round(min(60, max(5, total_screens * seconds_per_screen))))
    else:
        allowed_durations = form_manifest["steps"]["details"]["durations"]
        if allowed_durations and not any_duration and req.durationInSeconds not in allowed_durations:
            raise HTTPException(status_code=400, detail=f"Duration must be one of {allowed_durations} seconds for this template")
    # The native app and partner API keep their own (free) rules, and
    # server-started renders (AI, unlock) set their own price.
    is_website_user = credit_override is None and not _is_native_client(user) and not _is_api_client(user)
    max_images = _max_images_for_duration(template_settings, req.durationInSeconds)
    # Golden Hour is built around photos. Other looks have their own fallbacks,
    # so the minimum is not enforced for them here.
    if req.template == "golden-hour" and not req.photos:
        raise HTTPException(status_code=400, detail="Add at least 1 photo for Golden Hour")
    if len(req.photos) > max_images:
        raise HTTPException(status_code=400, detail=f"At {req.durationInSeconds} seconds this template accepts at most {max_images} images")

    # When the template requires a caption per photo, every photo must carry a
    # non-empty message — regardless of whether it arrived via images[] or a
    # fields.photoMessages array, so no client submission path can bypass this.
    if photos_step["captionPerImage"] and req.photos:
        captions = (req.fields or {}).get("photoMessages") or []
        if len(captions) < len(req.photos) or any(not str(c).strip() for c in captions[: len(req.photos)]):
            raise HTTPException(status_code=400, detail="Each photo needs a message for this template")

    # A couple-shaped request can include photo tags in fields while still
    # supplying the names in couple. Accept both shapes during form validation.
    if req.fields or req.images:
        if req.couple is not None:
            for key, name in req.couple.model_dump().items():
                if name.strip():
                    req.fields.setdefault(key, name)
        for field in form_manifest["steps"]["details"]["fields"]:
            key = field.get("key")
            if not key:
                continue
            value = req.fields.get(key)
            if field.get("type") == "repeater":
                # Validate each row against the repeater's own required itemFields,
                # and truncate over-long text subfields. (Row count is enforced by
                # the perScreen block above for Timeline.)
                rows = value if isinstance(value, list) else []
                if field.get("required") and not rows:
                    raise HTTPException(status_code=400, detail=f"'{field.get('label') or key}' needs at least one entry")
                for row_index, row in enumerate(rows):
                    if not isinstance(row, dict):
                        continue
                    for item_field in field.get("itemFields") or []:
                        item_key = item_field.get("key")
                        if not item_key:
                            continue
                        item_value = row.get(item_key)
                        if item_field.get("required") and not (isinstance(item_value, str) and item_value.strip()):
                            raise HTTPException(status_code=400, detail=f"{field.get('label') or key} #{row_index + 1}: '{item_field.get('label') or item_key}' is required")
                        item_max = item_field.get("maxLength")
                        if item_max and isinstance(item_value, str) and len(item_value) > int(item_max):
                            row[item_key] = item_value[: int(item_max)]
                continue
            if field.get("required") and (value is None or (isinstance(value, str) and not value.strip())):
                raise HTTPException(status_code=400, detail=f"'{field.get('label') or key}' is required")
            max_length = field.get("maxLength")
            if max_length and isinstance(value, str) and len(value) > int(max_length):
                req.fields[key] = value[: int(max_length)]

    # Make image URLs inside the fields bag absolute for the render service (a
    # separate process). Only the flat photos[] array is rewritten elsewhere;
    # Timeline's images live in fields (opening/closing + per-moment), so rewrite
    # them here — a no-op for categories without these keys.
    if req.fields:
        def _absolutize(url):
            return f"{INTERNAL_BASE_URL}{url}" if isinstance(url, str) and url.startswith("/api/uploads/") else url
        for image_key in ("introBackgroundImage", "finalBackgroundImage", "socialImageUrl", "bridePhotoUrl", "groomPhotoUrl"):
            if req.fields.get(image_key):
                req.fields[image_key] = _absolutize(req.fields[image_key])
        named_photos = req.fields.get("namedPhotos")
        if isinstance(named_photos, list):
            req.fields["namedPhotos"] = [
                {**photo, "imageUrl": _absolutize(photo.get("imageUrl"))}
                for photo in named_photos if isinstance(photo, dict)
            ][:12]
        timeline_rows = req.fields.get("timelineItems")
        if isinstance(timeline_rows, list):
            for row in timeline_rows:
                if isinstance(row, dict) and row.get("backgroundImage"):
                    row["backgroundImage"] = _absolutize(row["backgroundImage"])

    # Adapter: data-driven categories send a generic `fields` bag instead of the
    # wedding-shaped payload. Map it onto couple/venue/schedule/message/eventDate
    # so the existing Remotion templates keep rendering unchanged.
    f = req.fields or {}
    if req.couple is None:
        # partnerOne/Two (Wedding, Engagement) | firstName/lastName (Birthday) | celebrant/sender (From My Heart)
        p1 = str(f.get("partnerOne") or f.get("firstName") or f.get("celebrantName") or "").strip()
        p2 = str(f.get("partnerTwo") or f.get("lastName") or f.get("senderName") or "").strip()
        req.couple = Couple(partnerOne=p1 or "Someone", partnerTwo=p2 or "Special")
    if not req.eventDate and f.get("eventDate"):
        req.eventDate = str(f.get("eventDate"))
    if (not req.venue or (not req.venue.name and not req.venue.city)) and (f.get("venueName") or f.get("city")):
        req.venue = Venue(name=str(f.get("venueName") or ""), city=str(f.get("city") or ""))
    if not req.message and f.get("message"):
        req.message = str(f.get("message"))
    if not req.schedule and isinstance(f.get("schedule"), list):
        req.schedule = [
            ScheduleItem(name=str(item.get("name", "")), time=str(item.get("time", "")))
            for item in f["schedule"] if isinstance(item, dict) and (item.get("name") or item.get("time"))
        ]

    payload = req.model_dump(exclude={"recaptchaToken", "humanToken"})
    for event in payload["schedule"]:
        if event["imageUrl"].startswith("/api/uploads/"):
            event["imageUrl"] = f'{INTERNAL_BASE_URL}{event["imageUrl"]}'
    payload["tags"] = list(dict.fromkeys(tag.strip() for tag in req.tags if tag.strip()))[:12]
    payload["resolved"] = resolve_render_copy(req.template, req.category, req.fields)
    payload["settings"] = template_settings
    payload["theme"] = await resolve_template_theme(template_doc)
    payload["templateVersion"] = int((template_doc or {}).get("assetSetVersion", 1))
    payload["qualityProfile"] = {
        **((extra_payload or {}).get("qualityProfile") or {}),
        **((template_doc or {}).get("qualityProfile") or {}),
    }

    effective_music_id = req.musicId
    if not effective_music_id:
        if template_doc and "defaultMusicId" in template_doc:
            effective_music_id = template_doc.get("defaultMusicId")
        else:
            effective_music_id = "tere-sang"
        payload["musicId"] = effective_music_id

    music_source = "bundled"
    if effective_music_id == MY_MUSIC_TRACK_ID:
        # User-supplied link -> template's admin-set fallback -> bundled default.
        custom_resolution = await resolve_music_url(template_settings, effective_music_id, req.customMusicUrl)
        if custom_resolution["url"]:
            payload["musicUrl"] = custom_resolution["url"]
            music_source = custom_resolution["source"]
        else:
            music_source = "bundled_default"
            effective_music_id = (template_doc or {}).get("defaultMusicId") or "tere-sang"

    if music_source != "custom" and music_source != "template_fallback":
        track = await find_music_track(effective_music_id)
        if not track:
            raise HTTPException(status_code=400, detail=f"Unknown musicId: {effective_music_id}")
        payload["musicUrl"] = f"{INTERNAL_BASE_URL}/api/music/{track['id']}"

    payload['photos'] = [
        f"{INTERNAL_BASE_URL}{p}" if p.startswith('/api/uploads/') else p
        for p in payload['photos']
    ]
    payload["musicId"] = effective_music_id

    render_id = uuid.uuid4().hex

    # Credit gate: reserved here, last, after every other validation that can
    # raise has already run — so a rejected/failed request never leaves a
    # dangling hold. Settled (captured or released) by _run_render_job once
    # the job finishes.
    credit_cost = pricing.cost_in_credits(template_settings, req.durationInSeconds)
    if credit_override is not None:
        credit_cost = max(0, int(credit_override))
    # Mobile app renders are free for now: the native app has no top-up flow, so
    # never charge (or credit-gate) a native client, whatever the template price.
    # This also gives them the free-tier frame rate below, like every free render.
    if _is_native_client(user):
        credit_cost = 0
    # API partners aren't credit-gated (see the rate/concurrency checks above
    # instead) but still get the full-quality frame rate, unlike free web/guest
    # renders — they're a paying integration, just billed outside the wallet.
    if _is_api_client(user):
        credit_cost = 0
    # Free videos render at a lower fps (fewer frames = faster/cheaper render);
    # paid videos get the full frame rate. The render service reads this and
    # recomputes durationInFrames so the real-time length is unchanged.
    # Out of credits: a few free previews a day, watermarked and locked until
    # unlocked with credits (POST /renders/{id}/unlock).
    preview_unlock_credits = 0
    if req.preview and credit_cost > 0 and is_website_user:
        balance = int((await wallet.get_wallet(db, user.sub)).get("balance", 0))
        if balance >= credit_cost:
            raise HTTPException(status_code=400, detail="You have enough credits for this video, so it's made without a watermark.")
        if await _free_previews_today(user.sub) >= pricing.FREE_PREVIEWS_PER_DAY:
            raise HTTPException(status_code=429, detail={
                "message": f"You've used today's free watermarked video. Top up credits to keep creating, or come back tomorrow.",
                "required": credit_cost, "balance": balance,
            })
        preview_unlock_credits, credit_cost = credit_cost, 0
        payload["watermark"] = True
    render_fps = PAID_VIDEO_FPS if (credit_cost > 0 or _is_api_client(user)) else FREE_VIDEO_FPS
    payload["fps"] = render_fps
    payload["closingBrand"] = "invitavideos"
    if extra_payload:
        payload.update({key: value for key, value in extra_payload.items() if key != "qualityProfile"})
    if credit_cost > 0:
        try:
            await wallet.reserve(db, user.sub, credit_cost, render_id)
        except wallet.InsufficientCreditsError as exc:
            raise HTTPException(
                status_code=402,
                detail={
                    "message": f"This {req.durationInSeconds}s video costs {credit_cost} credits; you have {exc.balance}.",
                    "required": credit_cost,
                    "balance": exc.balance,
                },
            )

    doc = {
        "_id": render_id,
        "userId": user.sub,
        "userEmail": user.email,
        "template": req.template,
        "category": req.category,
        "couple": req.couple.model_dump(),
        "fields": req.fields,
        "eventDate": req.eventDate,
        "venue": req.venue.model_dump(),
        "displayMessage": req.displayMessage,
        "durationInSeconds": req.durationInSeconds,
        "fps": render_fps,
        "closingBrand": payload["closingBrand"],
        "templateVersion": payload["templateVersion"],
        "themeAssetIds": payload["theme"].get("assetIds", []),
        "tags": payload["tags"],
        "musicId": effective_music_id,
        "musicSource": music_source,
        "status": "queued",
        "progress": 0.0,
        "creditCost": credit_cost,
        "paid": credit_cost > 0,
        # Free renders are public by default; paid ("premium") renders default
        # private — an admin can flip either independently in Video Renders.
        "isPremium": credit_cost > 0,
        "isPublic": credit_cost == 0 and not preview_unlock_credits,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    if preview_unlock_credits:
        doc["preview"] = {"locked": True, "unlockCredits": preview_unlock_credits, "request": submitted_request}
        doc["freePreview"] = True
    if recaptcha_result is not None:
        doc["recaptcha"] = {
            "score": recaptcha_result.get("score"),
            "action": recaptcha_result.get("action"),
            "hostname": recaptcha_result.get("hostname"),
        }
    if extra_doc:
        doc.update(extra_doc)
    await db.renders.insert_one(doc)

    background.add_task(_run_render_job, render_id, payload, user.sub, credit_cost)

    return {
        "jobId": render_id,
        "status": "queued",
        "poll_url": f"/api/renders/{render_id}",
        "video_url": f"/api/renders/{render_id}/video.mp4",
        "creditCost": credit_cost,
        "locked": bool(preview_unlock_credits),
        "unlockCredits": preview_unlock_credits or None,
    }


@api_router.get(
    "/integrations/dreamwedds/templates",
    tags=["Renders"],
    summary="List DreamWedds culture-specific video templates",
)
async def list_dreamwedds_templates(user: GoogleUser = Depends(require_render_user)):
    if not _is_api_client(user):
        raise HTTPException(status_code=403, detail="A partner API key is required")
    return available_dreamwedds_templates()


@api_router.post(
    "/integrations/dreamwedds/renders",
    tags=["Renders"],
    summary="Queue a video from a DreamWedds wedding-details payload",
)
async def create_dreamwedds_render(
    payload: Dict[str, Any],
    background: BackgroundTasks,
    request: Request,
    user: GoogleUser = Depends(require_render_user),
):
    """Normalize DreamWedds data, then use the established render lifecycle."""
    if not _is_api_client(user):
        raise HTTPException(status_code=403, detail="A partner API key is required")
    try:
        render_request = RenderRequest(**normalize_dreamwedds_request(payload))
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return await _create_render(render_request, background, request, user, extra_payload={"closingBrand": "dreamwedds"})


def _render_video_url(d: dict) -> str:
    """The render's playable URL — an admin-set override (see PATCH
    /admin/renders/{id}) if present, otherwise our own streaming endpoint."""
    override = (d.get("videoUrlOverride") or "").strip()
    return override or f"/api/renders/{d['_id']}/video.mp4"


@api_router.get("/renders")
async def list_renders():
    docs = await db.renders.find().sort("created_at", -1).to_list(50)
    return [
        {
            "id": d["_id"],
            "userId": d.get("userId"),
            "userEmail": d.get("userEmail"),
            "template": d.get("template"),
            "couple": d.get("couple"),
            "eventDate": d.get("eventDate"),
            "displayMessage": d.get("displayMessage"),
            "tags": d.get("tags", []),
            "status": d.get("status", "done"),
            "progress": d.get("progress", 0.0),
            "created_at": d.get("created_at"),
            "finished_at": d.get("finished_at"),
            "video_url": _render_video_url(d),
        }
        for d in docs
    ]


@api_router.get("/renders/mine")
async def list_my_renders(user: GoogleUser = Depends(require_registered_user)):
    """Backs the "My Downloads" page. Registered before /renders/{render_id}
    so "mine" is never matched as a render id. Account-based (guests are
    excluded) — signing in is what unlocks My Videos, per product decision."""
    docs = await db.renders.find({"userId": user.sub}).sort("created_at", -1).to_list(200)
    return [
        {
            "id": d["_id"],
            "template": d.get("template"),
            "category": d.get("category"),
            "status": d.get("status", "done"),
            "progress": d.get("progress", 0.0),
            "durationInSeconds": d.get("durationInSeconds"),
            "creditCost": d.get("creditCost", 0),
            "created_at": d.get("created_at"),
            "finished_at": d.get("finished_at"),
            "expiresAt": d.get("expiresAt"),
            "expired": bool(d.get("fileRemoved")) and not (d.get("saved") or {}).get("url"),
            "video_url": _render_video_url(d),
            "aiMode": (d.get("ai") or {}).get("mode"),
            "locked": _is_locked_preview(d),
            "unlockCredits": _lock_info(d).get("unlockCredits"),
            "unlockedRenderId": _lock_info(d).get("unlockedRenderId"),
            "savedUrl": (d.get("saved") or {}).get("url"),
            "canSave": _can_save(d),
        }
        for d in docs
    ]


def _can_save(d: Dict[str, Any]) -> bool:
    """Offer "Save" for paid, unsaved videos when cloud saving is available."""
    from storage import cloudinary_store
    return cloudinary_store.video_saving_available() and _render_is_paid(d) and not (d.get("saved") or {}).get("url")


def _render_is_paid(d: dict) -> bool:
    """Paid videos (credits captured, or an unlocked/full AI video) may be saved
    to permanent storage; free and locked ones may not."""
    ai_meta = d.get("ai") or {}
    if _is_locked_preview(d):
        return False
    return bool(d.get("paid") and d.get("creditCost", 0) > 0) or ai_meta.get("mode") == "full" or bool(ai_meta.get("unlockOf"))


@api_router.delete("/account")
async def delete_account(user: GoogleUser = Depends(require_registered_user)):
    """Apple Guideline 5.1.1(v): account deletion must be reachable in-app and
    must actually erase data, not just deactivate. Removes the user's render
    files, render records, wallet, and profile."""
    docs = await db.renders.find({"userId": user.sub}).to_list(10000)
    for doc in docs:
        (RENDERS_DIR / f"{doc['_id']}.mp4").unlink(missing_ok=True)
    await db.renders.delete_many({"userId": user.sub})
    await db.wallets.delete_one({"_id": user.sub})
    await db.wallet_transactions.delete_many({"userId": user.sub})
    await db.users.delete_one({"_id": user.sub})
    return {"deleted": True}


@api_router.post("/renders/{render_id}/unlock", tags=["Renders"], summary="Unlock a watermarked preview: pay and re-render it clean")
async def unlock_preview(render_id: str, background: BackgroundTasks, request: Request, user: GoogleUser = Depends(require_registered_user)):
    doc = await db.renders.find_one({"_id": render_id})
    if not doc or doc.get("userId") != user.sub:
        raise HTTPException(status_code=404, detail="Video not found")
    preview = doc.get("preview") or {}
    if not preview.get("locked") or not preview.get("request"):
        raise HTTPException(status_code=400, detail="This video doesn't need unlocking")
    if doc.get("status") != "done":
        raise HTTPException(status_code=409, detail="Wait for the preview to finish first")
    previous = preview.get("unlockedRenderId")
    if previous:
        prior = await db.renders.find_one({"_id": previous}) or {}
        if prior.get("status") in ("queued", "rendering", "done"):
            return {"jobId": previous, "status": prior.get("status"), "poll_url": f"/api/renders/{previous}", "video_url": f"/api/renders/{previous}/video.mp4", "creditCost": prior.get("creditCost", 0), "unlockedFrom": render_id}
    job = await _create_render(
        RenderRequest(**{**preview["request"], "preview": False}), background, request, user,
        skip_human_check=True, extra_doc={"unlockOf": render_id},
    )
    await db.renders.update_one({"_id": render_id}, {"$set": {"preview": {**preview, "unlockedRenderId": job["jobId"]}}})
    return {**job, "unlockedFrom": render_id}


@api_router.get("/renders/{render_id}")
async def get_render(render_id: str):
    d = await db.renders.find_one({"_id": render_id})
    if not d:
        raise HTTPException(status_code=404, detail="Render not found")
    return {
        "id": d["_id"],
        "userId": d.get("userId"),
        "userEmail": d.get("userEmail"),
        "template": d.get("template"),
        "category": d.get("category"),
        "couple": d.get("couple"),
        "fields": d.get("fields"),
        "eventDate": d.get("eventDate"),
        "venue": d.get("venue"),
        "displayMessage": d.get("displayMessage"),
        "tags": d.get("tags", []),
        "status": d.get("status", "done"),
        "progress": d.get("progress", 0.0),
        "error": d.get("error"),
        "created_at": d.get("created_at"),
        "finished_at": d.get("finished_at"),
        "isPublic": bool(d.get("isPublic", False)),
        "isPremium": bool(d.get("isPremium", False)),
        # Lets clients (e.g. the mobile app's on-device guest library) show the
        # same "expired" state /renders/mine does, without needing an account.
        "expired": bool(d.get("fileRemoved")) and not (d.get("saved") or {}).get("url"),
        "video_url": _render_video_url(d),
        # AI quick previews are watermarked and locked until unlocked with credits.
        "aiMode": (d.get("ai") or {}).get("mode"),
        "locked": _is_locked_preview(d),
        "unlockCredits": _lock_info(d).get("unlockCredits"),
        "unlockedRenderId": _lock_info(d).get("unlockedRenderId"),
        "savedUrl": (d.get("saved") or {}).get("url"),
        "canSave": _can_save(d),
    }


def _stream_file_range(path: Path, start: int, end: int, chunk_size: int = 1024 * 256):
    with path.open("rb") as source:
        source.seek(start)
        remaining = end - start + 1
        while remaining > 0:
            chunk = source.read(min(chunk_size, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk


@api_router.get("/renders/{render_id}/video")
async def get_render_video(render_id: str, request: Request, download: bool = False):
    path = RENDERS_DIR / f"{Path(render_id).name}.mp4"
    meta = await db.renders.find_one({"_id": Path(render_id).name}) or {}
    # Watermarked previews (AI quick videos, website "try it" videos) can be
    # watched, but downloading needs credits (POST .../unlock).
    if download and _is_locked_preview(meta):
        raise HTTPException(status_code=402, detail={"message": "Unlock this video to download or share it.", "unlockCredits": _lock_info(meta).get("unlockCredits")})
    saved_url = (meta.get("saved") or {}).get("url")
    if not path.exists() and saved_url:
        return RedirectResponse(saved_url, status_code=302)
    if not path.exists():
        doc = meta
        if doc and doc.get("fileRemoved"):
            await log_error(
                "download", "Requested video has expired", severity="warning", status_code=410,
                path="/renders/{render_id}/video", context={"renderId": render_id},
            )
            raise HTTPException(status_code=410, detail="This video has expired and is no longer available for download")
        await log_error(
            "download", "Requested video not found", severity="warning", status_code=404,
            path="/renders/{render_id}/video", context={"renderId": render_id},
        )
        raise HTTPException(status_code=404, detail="Video not found")
    size = path.stat().st_size
    disposition = "attachment" if download else "inline"
    common_headers = {
        "Accept-Ranges": "bytes",
        "Content-Disposition": f'{disposition}; filename="invitavideos-{render_id[:8]}.mp4"',
    }
    range_header = request.headers.get("range", "")
    match = re.fullmatch(r"bytes=(\d*)-(\d*)", range_header.strip()) if range_header else None
    if match:
        start_text, end_text = match.groups()
        if not start_text and not end_text:
            return Response(status_code=416, headers={"Content-Range": f"bytes */{size}"})
        if start_text:
            start = int(start_text)
            end = min(int(end_text), size - 1) if end_text else size - 1
        else:
            suffix_length = min(int(end_text), size)
            start = size - suffix_length
            end = size - 1
        if start >= size or start > end:
            return Response(status_code=416, headers={"Content-Range": f"bytes */{size}"})
        headers = {
            **common_headers,
            "Content-Range": f"bytes {start}-{end}/{size}",
            "Content-Length": str(end - start + 1),
        }
        return StreamingResponse(
            _stream_file_range(path, start, end),
            status_code=206,
            media_type="video/mp4",
            headers=headers,
        )
    return FileResponse(
        path,
        media_type="video/mp4",
        headers=common_headers,
        content_disposition_type=disposition,
    )


@api_router.get("/renders/{render_id}/video.mp4")
async def get_render_video_mp4(render_id: str, request: Request, download: bool = False):
    return await get_render_video(render_id, request, download)


app.include_router(api_router)

# Imported here (not at module top) because billing.routes needs
# require_google_user/require_admin_user, which are defined above in this
# file — importing earlier would hit them before they exist.
from billing.routes import router as billing_router  # noqa: E402
import billing.db as billing_db  # noqa: E402

app.include_router(billing_router)

# AI videos (quick / full, DreamWedds AI renders, admin logs and governance).
# Imported late for the same reason as billing: it needs names defined above.
from ai.routes import router as ai_router  # noqa: E402

app.include_router(ai_router)

# New Year AI video (website; off until its API keys are set).
from ai.new_year import router as new_year_router  # noqa: E402

app.include_router(new_year_router)

# Admin dashboard analytics (same late-import reason as billing).
from admin_analytics import router as analytics_router  # noqa: E402

app.include_router(analytics_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.exception_handler(Exception)
async def log_unhandled_exception(request: Request, exc: Exception):
    """Turn every unhandled error into a logged traceback plus a reference id.

    Without this an unhandled exception is a bare 500 with nothing in the logs,
    which is exactly how a sign-in failure reported from a TestFlight device ends
    up undiagnosable. HTTPException still takes FastAPI's normal path, so only
    genuine bugs land here. The id goes to both the log and the client so a user's
    screenshot can be matched to the traceback."""
    error_id = uuid.uuid4().hex[:12]
    logger.exception("Unhandled error %s on %s %s", error_id, request.method, request.url.path)
    await log_error(
        "unhandled",
        f"{type(exc).__name__}: {exc}",
        detail=traceback.format_exc(),
        status_code=500,
        path=request.url.path,
        error_id=error_id,
        source="backend",
        context={"method": request.method, "stack": "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))[:16000]},
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "Something went wrong. Please try again.", "errorId": error_id},
    )


@app.on_event("startup")
async def initialize_storage():
    global client, db
    if storage_backend == 'memory':
        db = _InMemoryDB()
        billing_db.set_db(db)
        await migrate_heartfelt_rename()
        await seed_default_templates()
        await seed_bundled_template_assets()
        await migrate_royal_blush_asset_library()
        await seed_default_categories()
        await migrate_category_types()
        await migrate_message_maxlength_120()
        await migrate_heartfelt_drop_opening_closing()
        await migrate_render_visibility_defaults()
        await catalog.seed_default_packs(db)
        asyncio.create_task(_expiry_cleanup_loop())
        logger.info("Using in-memory storage")
        return

    try:
        client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=1000)
        await client.admin.command("ping")
        db = client[db_name]
        billing_db.set_db(db)
        await _ensure_user_auth_indexes()
        await _ensure_error_log_indexes()
        await db.renders.create_index("userId")
        await db.renders.create_index("created_at")
        await db.templates.create_index("category")
        await db.templates.create_index("sortOrder")
        await db.templates.create_index("primaryCategoryId")
        await db.templates.create_index("facets.occasions")
        await db.templates.create_index("facets.ceremonies")
        await db.templates.create_index("facets.cultures")
        await db.templates.create_index("facets.styles")
        await db.templates.create_index("facets.themes")
        await db.media_assets.create_index("status")
        await db.media_assets.create_index("tags")
        await db.template_asset_placements.create_index("templateId")
        await db.template_asset_placements.create_index("assetId")
        await db.music.create_index("id", unique=True)
        # --- billing --- (_id is already unique by default; no index needed for it)
        await db.wallet_transactions.create_index("idempotencyKey", unique=True)
        await db.wallet_transactions.create_index("userId")
        await db.payments.create_index("razorpayOrderId", unique=True, sparse=True)
        await db.payments.create_index("userId")
        await db.coupons.create_index("code", unique=True)
        await db.coupon_redemptions.create_index([("couponId", 1), ("userId", 1)], unique=True)
        await db.pack_discounts.create_index("packId")
        await db.api_clients.create_index("hashedKey", unique=True)
        await db.ai_logs.create_index([("monthKey", 1), ("created_at", -1)])
        await db.ai_logs.create_index([("userId", 1), ("dayKey", 1)])
        await migrate_heartfelt_rename()
        await seed_default_templates()
        await seed_bundled_template_assets()
        await migrate_royal_blush_asset_library()
        await seed_default_categories()
        await migrate_category_types()
        await migrate_message_maxlength_120()
        await migrate_heartfelt_drop_opening_closing()
        await migrate_render_visibility_defaults()
        await catalog.seed_default_packs(db)
        asyncio.create_task(_expiry_cleanup_loop())
        logger.info("Connected to MongoDB at %s", mongo_url)
    except Exception as exc:  # noqa: BLE001
        if client is not None:
            client.close()
            client = None
        raise RuntimeError(f"STORAGE_BACKEND=mongodb but MongoDB is unavailable: {exc}") from exc


@app.on_event("shutdown")
async def shutdown_db_client():
    if client is not None:
        client.close()
