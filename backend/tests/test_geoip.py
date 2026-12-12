import os
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import geoip  # noqa: E402


class ClientIpTests(unittest.TestCase):
    def test_prefers_x_real_ip(self):
        self.assertEqual(geoip.client_ip({"x-real-ip": "49.36.0.1", "x-forwarded-for": "1.1.1.1, 49.36.0.1"}, "127.0.0.1"), "49.36.0.1")

    def test_uses_last_forwarded_entry_not_the_spoofable_first(self):
        self.assertEqual(geoip.client_ip({"x-forwarded-for": "6.6.6.6, 49.36.0.1"}, "127.0.0.1"), "49.36.0.1")

    def test_falls_back_to_peer(self):
        self.assertEqual(geoip.client_ip({}, "8.8.8.8"), "8.8.8.8")


class LookupTests(unittest.TestCase):
    def test_missing_database_returns_none(self):
        with mock.patch.dict(os.environ, {"GEOIP_DB_PATH": "/nonexistent/country.mmdb"}):
            self.assertIsNone(geoip.country_for_ip("8.8.8.8"))

    def test_private_and_bad_addresses_skip_lookup(self):
        with mock.patch.object(geoip, "_get_reader", side_effect=AssertionError("must not open db")):
            for ip in ("127.0.0.1", "10.0.0.5", "192.168.1.1", "::1", "not-an-ip", "", None):
                self.assertIsNone(geoip.country_for_ip(ip))

    def test_reads_country_code_from_record(self):
        reader = SimpleNamespace(get=lambda ip: {"country": {"iso_code": "in"}})
        with mock.patch.object(geoip, "_get_reader", return_value=reader):
            self.assertEqual(geoip.country_for_ip("49.36.0.1"), "IN")

    def test_record_without_country_returns_none(self):
        reader = SimpleNamespace(get=lambda ip: {"continent": {"code": "AS"}})
        with mock.patch.object(geoip, "_get_reader", return_value=reader):
            self.assertIsNone(geoip.country_for_ip("49.36.0.1"))

    def test_corrupt_database_file_is_not_fatal(self):
        with tempfile.NamedTemporaryFile(suffix=".mmdb") as f:
            f.write(b"not a database")
            f.flush()
            with mock.patch.dict(os.environ, {"GEOIP_DB_PATH": f.name}):
                self.assertIsNone(geoip.country_for_ip("8.8.8.8"))


class LoginCountryOrderTests(unittest.TestCase):
    def setUp(self):
        os.environ.setdefault("APP_ENV", "development")
        os.environ.setdefault("STORAGE_BACKEND", "memory")
        import server
        self.server = server

    def _req(self, headers, host="127.0.0.1"):
        return SimpleNamespace(headers=headers, client=SimpleNamespace(host=host))

    def test_cdn_header_beats_ip_lookup(self):
        with mock.patch.object(self.server, "country_for_ip", return_value="IN"):
            self.assertEqual(self.server._login_country(self._req({"cf-ipcountry": "US", "x-real-ip": "49.36.0.1"}), "GB"), "US")

    def test_ip_lookup_beats_browser_claim(self):
        with mock.patch.object(self.server, "country_for_ip", return_value="IN"):
            self.assertEqual(self.server._login_country(self._req({"x-real-ip": "49.36.0.1"}), "GB"), "IN")

    def test_browser_claim_is_the_last_resort(self):
        with mock.patch.object(self.server, "country_for_ip", return_value=None):
            self.assertEqual(self.server._login_country(self._req({}), "gb"), "GB")


if __name__ == "__main__":
    unittest.main()
