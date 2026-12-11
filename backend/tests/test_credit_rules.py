"""Credit rules: every website video is paid (2 credits a second unless the
admin set a price), new accounts get welcome credits once, and a user who
can't afford a video gets one free watermarked preview a day, unlockable with
credits."""
import unittest
from unittest.mock import AsyncMock, patch

from fastapi import BackgroundTasks, HTTPException, Request

import server
from billing import pricing, wallet


def _request():
    return Request({"type": "http", "method": "POST", "path": "/api/renders", "headers": []})


class CreditRuleTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = server._InMemoryDB()
        for t in server.DEFAULT_TEMPLATE_DOCUMENTS:
            if t["_id"] in {"marigold", "royal-scroll"}:
                await self.db.templates.insert_one(dict(t))
        for c in server.DEFAULT_CATEGORY_DOCUMENTS:
            await self.db.categories.insert_one(dict(c))
        self.user = server.GoogleUser(sub="web-user", email="web@example.test")
        patches = [patch.object(server, "db", self.db), patch.object(server, "find_music_track", AsyncMock(return_value={"id": "test"}))]
        for p in patches:
            p.start()
            self.addCleanup(p.stop)

    async def give(self, amount, key):
        await wallet.grant(self.db, "web-user", amount, "topup", key, key)

    async def render(self, **kwargs):
        background = BackgroundTasks()
        body = dict(template="marigold", couple={"partnerOne": "Richa", "partnerTwo": "Neeraj"}, eventDate="June 1, 2027")
        body.update(kwargs)
        result = await server._create_render(server.RenderRequest(**body), background, _request(), self.user, skip_human_check=True)
        return result, background.tasks[0].args[1] if background.tasks else None

    def test_price_rule(self):
        unpriced = {"pricing": {"default": 0, "byDuration": {}}}
        self.assertEqual([pricing.cost_in_credits(unpriced, s) for s in (10, 20, 30)], [20, 40, 60])
        priced = {"pricing": {"default": 0, "byDuration": {"10": 15, "20": 0}}}
        self.assertEqual([pricing.cost_in_credits(priced, s) for s in (10, 20, 30)], [15, 40, 60])

    async def test_new_account_gets_welcome_credits_once(self):
        await server._save_google_user(self.user)
        await server._save_google_user(self.user)  # returning sign-in
        self.assertEqual((await wallet.get_wallet(self.db, "web-user"))["balance"], 100)

    async def test_paid_with_credits_is_clean_and_charged_with_details(self):
        await self.give(100, "t1")
        result, payload = await self.render(durationInSeconds=10, photos=["/api/uploads/a.jpg"], message="my own words", venue={"name": "Hall", "city": "Austin"})
        self.assertEqual(result["creditCost"], 20)
        self.assertFalse(result["locked"])
        self.assertFalse(payload.get("watermark"))
        self.assertEqual(len(payload["photos"]), 1)
        self.assertEqual(payload["message"], "my own words")
        self.assertEqual(payload["venue"]["city"], "Austin")

    async def test_without_credits_one_free_preview_a_day(self):
        with self.assertRaises(HTTPException) as error:
            await self.render(durationInSeconds=20)
        self.assertEqual(error.exception.status_code, 402)
        self.assertEqual(error.exception.detail["required"], 40)

        result, payload = await self.render(durationInSeconds=30, preview=True, photos=["/api/uploads/a.jpg"])
        self.assertEqual(result["creditCost"], 0)
        self.assertTrue(result["locked"])
        self.assertEqual(result["unlockCredits"], 60)
        self.assertTrue(payload["watermark"])
        self.assertEqual(len(payload["photos"]), 1)
        doc = await self.db.renders.find_one({"_id": result["jobId"]})
        self.assertFalse(doc["isPublic"])
        self.assertFalse(server._render_is_paid(doc))

        with self.assertRaises(HTTPException) as error:
            await self.render(durationInSeconds=10, preview=True)
        self.assertEqual(error.exception.status_code, 429)

    async def test_no_free_preview_when_credits_cover_it(self):
        await self.give(40, "t1")
        with self.assertRaises(HTTPException) as error:
            await self.render(durationInSeconds=20, preview=True)
        self.assertEqual(error.exception.status_code, 400)
        result, _ = await self.render(durationInSeconds=30, preview=True)  # 60 > 40: preview allowed
        self.assertTrue(result["locked"])

    async def test_unlock_rerenders_clean_from_the_original_request(self):
        result, _ = await self.render(durationInSeconds=30, preview=True, photos=["/api/uploads/a.jpg"], message="my own words")
        await self.db.renders.update_one({"_id": result["jobId"]}, {"$set": {"status": "done"}})
        background = BackgroundTasks()
        with self.assertRaises(HTTPException) as error:
            await server.unlock_preview(result["jobId"], background, _request(), self.user)
        self.assertEqual(error.exception.status_code, 402)

        await self.give(60, "t2")
        unlocked = await server.unlock_preview(result["jobId"], background, _request(), self.user)
        self.assertEqual(unlocked["creditCost"], 60)
        payload = background.tasks[0].args[1]
        self.assertFalse(payload.get("watermark"))
        self.assertEqual(payload["message"], "my own words")
        self.assertEqual(len(payload["photos"]), 1)
        again = await server.unlock_preview(result["jobId"], BackgroundTasks(), _request(), self.user)
        self.assertEqual(again["jobId"], unlocked["jobId"])  # no double charge

    async def test_native_app_is_unchanged(self):
        self.user = server.GoogleUser(sub="app-user", email="", provider="apple")
        result, payload = await self.render(durationInSeconds=30, photos=["/api/uploads/a.jpg"])
        self.assertEqual(result["creditCost"], 0)
        self.assertEqual(len(payload["photos"]), 1)

    async def test_manifest_prices_match_the_rule(self):
        template = await self.db.templates.find_one({"_id": "marigold"})
        manifest = server.resolve_template_form(template, await self.db.categories.find_one({"name": template["category"]}))
        self.assertEqual(manifest["steps"]["details"]["pricing"]["byDuration"], {"10": 20, "20": 40, "30": 60})


if __name__ == "__main__":
    unittest.main()


class AIPricingTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        import billing.db as billing_db
        from ai import routes as ai_routes
        self.ai = ai_routes
        self.db = server._InMemoryDB()
        billing_db.set_db(self.db)
        self.user = server.GoogleUser(sub="web-user", email="web@example.test")
        self.plan = AsyncMock(return_value={"jobId": "j"})
        for p in (patch.object(server, "db", self.db), patch.object(ai_routes, "_plan_and_render", self.plan),
                  patch.object(ai_routes, "_require_wedding_slides", AsyncMock())):
            p.start()
            self.addCleanup(p.stop)

    async def create(self, mode="quick", **kwargs):
        body = dict(mode=mode, partnerOne="Richa", partnerTwo="Neeraj")
        if mode == "full":
            body["events"] = [{"name": "Wedding", "isMain": True}]
        body.update(kwargs)
        return await self.ai.create_ai_video(self.ai.AIVideoRequest(**body), BackgroundTasks(), _request(), self.user)

    async def test_old_saved_prices_are_replaced_by_new_defaults(self):
        from ai.config import load_settings, save_settings
        await self.db.app_config.insert_one({"_id": "ai_settings", "settings": {"fullCredits": 15, "monthlyBudgetUsd": 20.0}})
        settings = await load_settings(self.db)
        self.assertEqual((settings["quickCredits"], settings["fullCredits"], settings["monthlyBudgetUsd"]), (60, 100, 20.0))
        await save_settings(self.db, {**settings, "fullCredits": 90}, "admin@example.test")
        self.assertEqual((await load_settings(self.db))["fullCredits"], 90)  # saved under the new version: kept

    async def test_quick_and_full_are_charged_up_front(self):
        await wallet.grant(self.db, "web-user", 200, "topup", "t1", "t1")
        await self.create("quick")
        self.assertEqual((self.plan.await_args.kwargs["credit_cost"], self.plan.await_args.kwargs["free_preview"]), (60, False))
        await self.create("full")
        self.assertEqual(self.plan.await_args.kwargs["credit_cost"], 100)

    async def test_quick_without_credits_uses_the_daily_free_preview(self):
        with self.assertRaises(HTTPException) as error:
            await self.create("quick")
        self.assertEqual(error.exception.status_code, 402)
        await self.create("quick", preview=True)
        self.assertEqual((self.plan.await_args.kwargs["credit_cost"], self.plan.await_args.kwargs["free_preview"]), (0, True))
        with self.assertRaises(HTTPException) as error:
            await self.create("full", preview=True)
        self.assertEqual(error.exception.status_code, 400)

        await self.db.renders.insert_one({"_id": "p", "userId": "web-user", "freePreview": True, "created_at": server.datetime.now(server.timezone.utc).isoformat()})
        with self.assertRaises(HTTPException) as error:
            await self.create("quick", preview=True)
        self.assertEqual(error.exception.status_code, 429)
