"""Admin dashboard analytics: GET /api/admin/analytics.

One read-only endpoint behind the dashboard: today's KPIs vs yesterday, a
per-day (or per-hour, for a single day) series, purchases in INR and USD,
users by country, errors, and how the credit model is working.

Days are counted in the admin's time zone (`tz`, default Asia/Kolkata). The
`country` filter narrows users, videos, purchases and credits to users from
that country; error logs carry no usable user id, so they stay site-wide.
"""
from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException

from billing.db import get_db
from server import GoogleUser, require_admin_user

try:
    from zoneinfo import ZoneInfo
except ImportError:  # pragma: no cover
    ZoneInfo = None

router = APIRouter(prefix="/api")

LIMIT = 200_000
UNKNOWN = "ZZ"  # country code for users whose country isn't known


def _tz(name: str):
    try:
        return ZoneInfo(name) if ZoneInfo else timezone.utc
    except Exception:  # noqa: BLE001 — unknown zone: fall back rather than fail
        return ZoneInfo("Asia/Kolkata") if ZoneInfo else timezone.utc


def _when(value) -> Optional[datetime]:
    """Stored timestamps are ISO strings (most collections) or datetimes
    (error logs; naive when Mongo returns them). Both become aware UTC."""
    if not value:
        return None
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value)
        except ValueError:
            return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _kind(render: dict) -> str:
    if render.get("ai"):
        return "ai"
    return "paid" if render.get("creditCost", 0) > 0 else "free"


def _is_free_preview(render: dict) -> bool:
    return bool(render.get("freePreview") or (render.get("ai") or {}).get("locked") or (render.get("preview") or {}).get("locked"))


def _was_unlocked(render: dict) -> bool:
    return bool((render.get("preview") or {}).get("unlockedRenderId") or (render.get("ai") or {}).get("unlockedRenderId"))


def _major(payment: dict) -> float:
    return int(payment.get("amount") or 0) / 100


def _pct(part: float, whole: float) -> Optional[float]:
    return round(part / whole * 100, 1) if whole else None


async def _all(collection, query=None) -> List[dict]:
    return await collection.find(query or {}).to_list(LIMIT)


@router.get("/admin/analytics", tags=["Admin"], summary="Dashboard analytics")
async def admin_analytics(
    days: int = 30,
    start: Optional[str] = None,
    end: Optional[str] = None,
    tz: str = "Asia/Kolkata",
    country: Optional[str] = None,
    _: GoogleUser = Depends(require_admin_user),
) -> Dict[str, Any]:
    db = get_db()
    zone = _tz(tz)
    today = datetime.now(zone).date()
    try:
        first = date.fromisoformat(start) if start else today - timedelta(days=max(1, min(days, 366)) - 1)
        last = date.fromisoformat(end) if end else today
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="start and end must be YYYY-MM-DD") from exc
    if last < first or (last - first).days > 366:
        raise HTTPException(status_code=400, detail="Pick a range of up to one year, with start before end")
    span = (last - first).days + 1
    hourly = span == 1

    def day_start(d: date) -> datetime:
        return datetime(d.year, d.month, d.day, tzinfo=zone).astimezone(timezone.utc)

    # Everything the page needs: the range, the same-length period before it
    # (for comparisons), and the last 14 days (KPI sparklines).
    fetch_from = min(day_start(first - timedelta(days=span)), day_start(today - timedelta(days=13)))
    since = fetch_from.isoformat()

    users = await _all(db.users)
    user_country = {u["_id"]: (u.get("country") or UNKNOWN).upper() for u in users}
    wanted = (country or "").upper() or None

    def in_scope(user_id) -> bool:
        return wanted is None or user_country.get(user_id, UNKNOWN) == wanted

    renders = [r for r in await _all(db.renders, {"created_at": {"$gte": since}}) if in_scope(r.get("userId"))]
    payments = [p for p in await _all(db.payments, {"status": "paid"}) if in_scope(p.get("userId"))]
    ledger = [t for t in await _all(db.wallet_transactions, {"created_at": {"$gte": since}}) if in_scope(t.get("userId"))]
    errors = await _all(db.error_logs, {"created_at": {"$gte": fetch_from}})
    packs = {p["_id"]: p.get("name") or p["_id"] for p in await _all(db.credit_packs)}
    scoped_users = [u for u in users if in_scope(u["_id"])]

    def local(ts) -> Optional[datetime]:
        when = _when(ts)
        return when.astimezone(zone) if when else None

    def between(ts, a: date, b: date) -> bool:
        when = local(ts)
        return bool(when) and a <= when.date() <= b

    # ---- KPIs: today vs yesterday, with 14-day sparklines ----
    yesterday = today - timedelta(days=1)
    spark_days = [today - timedelta(days=13 - i) for i in range(14)]

    def per_day(items, ts_key, value=lambda item: 1, keep=lambda item: True):
        out = defaultdict(float)
        for item in items:
            when = local(item.get(ts_key))
            if when and keep(item):
                out[when.date()] += value(item)
        return out

    created = lambda r: r.get("status") != "failed"  # noqa: E731
    videos_by_day = per_day(renders, "created_at", keep=created)
    users_by_day = per_day(scoped_users, "created_at")
    inr_by_day = per_day(payments, "paid_at", _major, lambda p: p.get("currency") == "INR")
    usd_by_day = per_day(payments, "paid_at", _major, lambda p: p.get("currency") == "USD")
    orders_by_day = per_day(payments, "paid_at")
    errors_by_day = per_day(errors, "created_at")
    now_utc = datetime.now(timezone.utc)
    errors_24h = sum(1 for e in errors if _when(e.get("created_at")) and _when(e["created_at"]) >= now_utc - timedelta(hours=24))
    errors_prev = sum(1 for e in errors if _when(e.get("created_at")) and now_utc - timedelta(hours=48) <= _when(e["created_at"]) < now_utc - timedelta(hours=24))

    kpis = {
        "videos": {"today": int(videos_by_day[today]), "yesterday": int(videos_by_day[yesterday]), "spark": [int(videos_by_day[d]) for d in spark_days]},
        "users": {"today": int(users_by_day[today]), "yesterday": int(users_by_day[yesterday]), "spark": [int(users_by_day[d]) for d in spark_days]},
        "purchased": {
            "today": {"INR": inr_by_day[today], "USD": usd_by_day[today], "orders": int(orders_by_day[today])},
            "yesterday": {"INR": inr_by_day[yesterday], "USD": usd_by_day[yesterday], "orders": int(orders_by_day[yesterday])},
            "spark": [inr_by_day[d] for d in spark_days],
        },
        "errors": {"last24h": errors_24h, "previous24h": errors_prev, "spark": [int(errors_by_day[d]) for d in spark_days]},
    }

    # ---- series over the selected range ----
    def bucket(ts) -> Optional[str]:
        when = local(ts)
        if not when or not (first <= when.date() <= last):
            return None
        return f"{when.hour:02d}:00" if hourly else when.date().isoformat()

    labels = [f"{h:02d}:00" for h in range(24)] if hourly else [(first + timedelta(days=i)).isoformat() for i in range(span)]
    series = {label: {"label": label, "paid": 0, "free": 0, "ai": 0, "users": 0, "inr": 0.0, "usd": 0.0, "errors": 0} for label in labels}
    for r in renders:
        key = bucket(r.get("created_at"))
        if key and created(r):
            series[key][_kind(r)] += 1
    for u in scoped_users:
        key = bucket(u.get("created_at"))
        if key:
            series[key]["users"] += 1
    for p in payments:
        key = bucket(p.get("paid_at"))
        if key:
            series[key]["inr" if p.get("currency") == "INR" else "usd"] += _major(p)
    for e in errors:
        key = bucket(e.get("created_at"))
        if key:
            series[key]["errors"] += 1

    # ---- purchases in the range (and the period before, for change) ----
    prev_first, prev_last = first - timedelta(days=span), first - timedelta(days=1)
    in_range = [p for p in payments if between(p.get("paid_at"), first, last)]
    before = [p for p in payments if between(p.get("paid_at"), prev_first, prev_last)]

    def totals(items):
        return {"INR": sum(_major(p) for p in items if p.get("currency") == "INR"), "USD": sum(_major(p) for p in items if p.get("currency") == "USD"), "orders": len(items)}

    by_pack: Dict[str, Dict[str, Any]] = {}
    for p in in_range:
        row = by_pack.setdefault(p.get("packId") or "other", {"packId": p.get("packId") or "other", "name": packs.get(p.get("packId"), p.get("packId") or "Other"), "INR": 0.0, "USD": 0.0, "orders": 0})
        row[p.get("currency") or "INR"] = row.get(p.get("currency") or "INR", 0) + _major(p)
        row["orders"] += 1
    new_users = [u for u in scoped_users if between(u.get("created_at"), first, last)]
    paid_at_by_user: Dict[str, datetime] = {}
    for p in payments:
        when = _when(p.get("paid_at"))
        if when and (p["userId"] not in paid_at_by_user or when < paid_at_by_user[p["userId"]]):
            paid_at_by_user[p["userId"]] = when
    bought_7d = sum(1 for u in new_users if u["_id"] in paid_at_by_user and _when(u.get("created_at")) and paid_at_by_user[u["_id"]] - _when(u["created_at"]) <= timedelta(days=7))
    range_totals = totals(in_range)
    purchases = {
        **range_totals,
        "previous": totals(before),
        "byPack": sorted(by_pack.values(), key=lambda r: -(r["INR"] + r["USD"] * 85)),
        "avgOrderINR": round(range_totals["INR"] / max(1, sum(1 for p in in_range if p.get("currency") == "INR")), 2),
        "newUsersBuyingWithin7dPct": _pct(bought_7d, len(new_users)),
    }

    # ---- countries (all-time users; videos and purchases in the range) ----
    rows: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"users": 0, "newUsers": 0, "videos": 0, "INR": 0.0, "USD": 0.0})
    for u in scoped_users:
        code = user_country[u["_id"]]
        rows[code]["users"] += 1
        if between(u.get("created_at"), first, last):
            rows[code]["newUsers"] += 1
    for r in renders:
        if created(r) and between(r.get("created_at"), first, last):
            rows[user_country.get(r.get("userId"), UNKNOWN)]["videos"] += 1
    for p in in_range:
        rows[user_country.get(p.get("userId"), UNKNOWN)][p.get("currency") or "INR"] += _major(p)
    countries = sorted(({"code": code, **row} for code, row in rows.items()), key=lambda r: (r["code"] == UNKNOWN, -r["users"], -r["videos"]))

    # ---- errors ----
    week = [today - timedelta(days=6 - i) for i in range(7)]
    recent_errors = [e for e in errors if _when(e.get("created_at")) and _when(e["created_at"]) >= now_utc - timedelta(hours=24)]
    by_category = []
    for category in sorted({e.get("category") or "unhandled" for e in errors} | {"rendering", "login", "payment", "download"}):
        mine = [e for e in errors if (e.get("category") or "unhandled") == category]
        daily = per_day(mine, "created_at")
        by_category.append({"category": category, "last24h": sum(1 for e in recent_errors if (e.get("category") or "unhandled") == category), "trend": [int(daily[d]) for d in week]})
    by_category.sort(key=lambda c: (-c["last24h"], c["category"]))
    causes = Counter(((e.get("category") or "unhandled"), e.get("message") or "", ((e.get("context") or {}).get("template") or "")) for e in recent_errors)
    top_cause = None
    if causes:
        (category, message, template), count = causes.most_common(1)[0]
        top_cause = {"category": category, "message": message, "template": template or None, "count": count, "ofCategory": sum(1 for e in recent_errors if (e.get("category") or "unhandled") == category)}
    finished_24h = [r for r in renders if r.get("status") in ("done", "failed") and _when(r.get("created_at")) and _when(r["created_at"]) >= now_utc - timedelta(hours=24)]

    # ---- credits & free videos (in the range) ----
    in_ledger = [t for t in ledger if between(t.get("created_at"), first, last)]
    free_videos = [r for r in renders if _is_free_preview(r) and between(r.get("created_at"), first, last)]
    credits = {
        "welcomeGiven": sum(int(t.get("amount") or 0) for t in in_ledger if t.get("type") == "welcome"),
        "welcomeUsers": sum(1 for t in in_ledger if t.get("type") == "welcome"),
        "bought": sum(int(t.get("amount") or 0) for t in in_ledger if t.get("type") == "topup"),
        "spent": sum(-int(t.get("amount") or 0) for t in in_ledger if t.get("type") == "hold" and t.get("status") == "committed"),
        "freeVideos": len(free_videos),
        "freeUnlocked": sum(1 for r in free_videos if _was_unlocked(r)),
        "freeUnlockedPct": _pct(sum(1 for r in free_videos if _was_unlocked(r)), len(free_videos)),
        "newUsersWhoBoughtPct": _pct(sum(1 for u in new_users if u["_id"] in paid_at_by_user), len(new_users)),
    }

    return {
        "range": {"start": first.isoformat(), "end": last.isoformat(), "days": span, "bucket": "hour" if hourly else "day", "tz": tz, "country": wanted},
        "kpis": kpis,
        "series": [series[label] for label in labels],
        "videosInRange": sum(row["paid"] + row["free"] + row["ai"] for row in series.values()),
        "newUsersInRange": len(new_users),
        "purchases": purchases,
        "countries": countries,
        "totalUsers": len(scoped_users),
        "countryCount": len({c["code"] for c in countries if c["code"] != UNKNOWN}),
        "errors": {
            "byCategory": by_category,
            "topCause": top_cause,
            "renderSuccessPct": _pct(sum(1 for r in finished_24h if r.get("status") == "done"), len(finished_24h)),
        },
        "credits": credits,
    }
