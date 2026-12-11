"""Public pricing overview: what the home page section and /pricing show."""
import unittest
from unittest.mock import patch

import server
from billing import catalog, routes as billing_routes
from billing import db as billing_db


class PricingOverviewTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = server._InMemoryDB()
        p = patch.object(server, "db", self.db)
        p.start()
        self.addCleanup(p.stop)
        billing_db.set_db(self.db)
        await catalog.seed_default_packs(self.db)

    async def test_overview_matches_the_credit_model(self):
        with patch.object(billing_routes.payments, "enabled_currencies", return_value={"INR", "USD"}):
            data = await billing_routes.pricing_overview()
        self.assertEqual(data["welcomeCredits"], 100)
        self.assertEqual(data["freeVideosPerDay"], 1)
        self.assertEqual([(v["seconds"], v["credits"]) for v in data["templateVideos"]], [(10, 20), (20, 40), (30, 60)])
        self.assertEqual((data["aiVideos"]["quick"], data["aiVideos"]["full"]), (60, 100))
        self.assertEqual(data["currencies"], ["INR", "USD"])
        self.assertEqual([(p["id"], p["credits"] + p["bonusCredits"], p["prices"]["INR"]) for p in data["packs"]],
                         [("starter", 10, 10000), ("value", 55, 50000), ("pro", 120, 100000)])
        self.assertEqual(data["downloadDays"], server.RENDER_FILE_RETENTION_DAYS)

    async def test_switched_off_currency_is_not_offered(self):
        with patch.object(billing_routes.payments, "enabled_currencies", return_value={"INR"}):
            data = await billing_routes.pricing_overview()
        self.assertEqual(data["currencies"], ["INR"])
        self.assertTrue(all(set(p["prices"]) == {"INR"} for p in data["packs"]))


if __name__ == "__main__":
    unittest.main()
