"""Country lookup from the visitor's IP address, done locally.

Reads a country-level MaxMind-format database (`.mmdb`; DB-IP "Country Lite" or
MaxMind GeoLite2-Country) from disk, so no visitor IP ever leaves the server.
If the file or the `maxminddb` package is missing, every lookup returns None and
the caller falls back to other signals - sign-in never depends on this.

Set GEOIP_DB_PATH to override the default location (backend/geoip/country.mmdb).
`deploy/update-geoip.sh` downloads and refreshes the file.
"""
from __future__ import annotations

import ipaddress
import logging
import os
import threading
from pathlib import Path
from typing import Any, Optional

logger = logging.getLogger(__name__)

DEFAULT_PATH = Path(__file__).parent / "geoip" / "country.mmdb"

_lock = threading.Lock()
_reader: Any = None
_opened_path: Optional[str] = None
_opened_mtime: float = 0.0
_warned = False


def _db_path() -> Path:
    return Path(os.environ.get("GEOIP_DB_PATH") or DEFAULT_PATH)


def _get_reader() -> Any:
    """Opens the database lazily and reopens it when the file is replaced."""
    global _reader, _opened_path, _opened_mtime, _warned
    path = _db_path()
    try:
        mtime = path.stat().st_mtime
    except OSError:
        if not _warned:
            logger.info("GeoIP: no database at %s; IP country lookup is off", path)
            _warned = True
        return None
    with _lock:
        if _reader is not None and _opened_path == str(path) and _opened_mtime == mtime:
            return _reader
        try:
            import maxminddb

            new_reader = maxminddb.open_database(str(path))
        except Exception:  # noqa: BLE001 - optional feature; never break sign-in
            logger.exception("GeoIP: could not open %s", path)
            return None
        old, _reader, _opened_path, _opened_mtime = _reader, new_reader, str(path), mtime
        if old is not None:
            try:
                old.close()
            except Exception:  # noqa: BLE001
                pass
        return _reader


def country_for_ip(ip: Optional[str]) -> Optional[str]:
    """Two-letter country code for a public IP, or None when unknown."""
    if not ip:
        return None
    try:
        addr = ipaddress.ip_address(ip.strip())
    except ValueError:
        return None
    if not addr.is_global:  # private, loopback, link-local: nothing to look up
        return None
    reader = _get_reader()
    if reader is None:
        return None
    try:
        record = reader.get(str(addr)) or {}
    except Exception:  # noqa: BLE001
        return None
    code = ((record.get("country") or {}).get("iso_code") or "").strip().upper()
    return code if len(code) == 2 and code.isalpha() else None


def client_ip(headers: Any, peer: Optional[str]) -> Optional[str]:
    """The visitor's address behind nginx.

    nginx sets X-Real-IP to the connecting address, replacing anything the client
    sent, and appends that same address to the end of X-Forwarded-For. The first
    X-Forwarded-For entries are client-supplied and are never trusted.
    """
    real = (headers.get("x-real-ip") or "").strip()
    if real:
        return real
    forwarded = (headers.get("x-forwarded-for") or "").split(",")[-1].strip()
    return forwarded or peer
