"""Admin dashboard analytics: daily counts, purchases, countries, errors and
credits, plus where a user's country comes from at sign-in."""
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from fastapi import Request

import server
import admin_analytics
from billing import db as billing_db


def _iso(dt):
    return dt.isoformat()


class AnalyticsTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = server._InMemoryDB()
        p = patch.object(server, "db", self.db)
        p.start()
        self.addCleanup(p.stop)
        billing_db.set_db(self.db)
        now = datetime.now(timezone.utc)
        self.now = now
        old = now - timedelta(days=3)
        for uid, country, when in (("u1", "IN", now), ("u2", "IN", old), ("u3", "US", now), ("u4", None, now)):
            doc = {"_id": uid, "email": f"{uid}@x.test", "created_at": _iso(when)}
            if country:
                doc["country"] = country
            await self.db.users.insert_one(doc)
        await self.db.renders.insert_one({"_id": "r1", "userId": "u1", "creditCost": 40, "status": "done", "created_at": _iso(now)})
        await self.db.renders.insert_one({"_id": "r2", "userId": "u3", "creditCost": 0, "freePreview": True, "preview": {"locked": True, "unlockedRenderId": "r4"}, "status": "done", "created_at": _iso(now)})
        await self.db.renders.insert_one({"_id": "r3", "userId": "u1", "creditCost": 100, "ai": {"mode": "full"}, "status": "done", "created_at": _iso(now)})
        await self.db.renders.insert_one({"_id": "r5", "userId": "u1", "creditCost": 40, "status": "failed", "created_at": _iso(now)})
        await self.db.payments.insert_one({"_id": "p1", "userId": "u1", "packId": "pro", "credits": 100, "amount": 100000, "currency": "INR", "status": "paid", "paid_at": _iso(now)})
        await self.db.payments.insert_one({"_id": "p2", "userId": "u3", "packId": "starter", "credits": 10, "amount": 200, "currency": "USD", "status": "paid", "paid_at": _iso(now)})
        await self.db.payments.insert_one({"_id": "p3", "userId": "u3", "packId": "pro", "amount": 2000, "currency": "USD", "status": "created", "created_at": _iso(now)})
        await self.db.wallet_transactions.insert_one({"_id": "w1", "userId": "u1", "type": "welcome", "amount": 100, "created_at": _iso(now)})
        await self.db.wallet_transactions.insert_one({"_id": "w2", "userId": "u1", "type": "hold", "status": "committed", "amount": -40, "created_at": _iso(now)})
        await self.db.error_logs.insert_one({"_id": "e1", "category": "rendering", "message": "Render timed out", "created_at": now - timedelta(hours=1)})
        await self.db.error_logs.insert_one({"_id": "e2", "category": "rendering", "message": "Render timed out", "created_at": now - timedelta(hours=2)})

    async def fetch(self, **kwargs):
        args = dict(days=7, start=None, end=None, tz="UTC", country=None, _=None)
        args.update(kwargs)
        return await admin_analytics.admin_analytics(**args)

    async def test_totals(self):
        data = await self.fetch()
        self.assertEqual(data["kpis"]["videos"]["today"], 3)  # failed render excluded
        self.assertEqual(data["kpis"]["users"]["today"], 3)
        self.assertEqual(data["kpis"]["purchased"]["today"], {"INR": 1000.0, "USD": 2.0, "orders": 2})
        self.assertEqual(data["kpis"]["errors"]["last24h"], 2)
        self.assertEqual(len(data["series"]), 7)
        last = data["series"][-1]
        self.assertEqual((last["paid"], last["free"], last["ai"], last["users"]), (1, 1, 1, 3))
        self.assertEqual(data["newUsersInRange"], 4)
        codes = [c["code"] for c in data["countries"]]
        self.assertEqual(codes, ["IN", "US", "ZZ"])
        self.assertEqual(data["countryCount"], 2)
        self.assertEqual(data["errors"]["topCause"]["count"], 2)
        self.assertEqual(data["credits"]["welcomeGiven"], 100)
        self.assertEqual(data["credits"]["spent"], 40)
        self.assertEqual(data["credits"]["freeUnlockedPct"], 100.0)

    async def test_country_filter_and_single_day_is_hourly(self):
        data = await self.fetch(country="us", days=1)
        self.assertEqual(data["range"]["bucket"], "hour")
        self.assertEqual(len(data["series"]), 24)
        self.assertEqual(data["totalUsers"], 1)
        self.assertEqual(data["videosInRange"], 1)
        self.assertEqual(data["purchases"]["INR"], 0)
        self.assertEqual(data["purchases"]["USD"], 2.0)

    def test_login_country(self):
        def req(headers):
            return Request({"type": "http", "method": "POST", "path": "/", "headers": [(k.encode(), v.encode()) for k, v in headers.items()]})
        self.assertEqual(server._login_country(req({"cf-ipcountry": "gb"}), "IN"), "GB")
        self.assertEqual(server._login_country(req({"cf-ipcountry": "XX"}), "in"), "IN")
        self.assertIsNone(server._login_country(req({}), "India"))

    async def test_first_country_is_kept(self):
        await server._remember_country("u4", "AE")
        await server._remember_country("u4", "FR")
        await server._remember_country("u1", "FR")
        self.assertEqual((await self.db.users.find_one({"_id": "u4"}))["country"], "AE")
        self.assertEqual((await self.db.users.find_one({"_id": "u1"}))["country"], "IN")


if __name__ == "__main__":
    unittest.main()
