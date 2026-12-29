"""New Year AI video: pictures first, credits held only for the animation, and
always given back when the video can't be finished. No real provider is called."""
import io
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import BackgroundTasks, HTTPException, Request
from PIL import Image
from pydantic import ValidationError

import server
from ai import new_year
from billing import catalog, wallet

REQUEST = Request({"type": "http", "method": "POST", "path": "/", "headers": []})


def picture(size=(300, 500)):
    out = io.BytesIO()
    Image.new("RGB", size, "navy").save(out, "JPEG")
    return out.getvalue()


class NewYearTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = server._InMemoryDB()
        self.user = server.GoogleUser(sub="u1", email="u1@example.test")
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.uploads = Path(folder.name)
        (self.uploads / "photo.jpg").write_bytes(picture())
        self.render_status = "done"

        async def render_job(render_id, payload, *_):
            self.payload = payload
            await self.db.renders.update_one({"_id": render_id}, {"$set": {"status": self.render_status}})

        self.pictures = AsyncMock(return_value=picture((1080, 1920)))
        self.clip = AsyncMock(return_value=b"mp4")
        self.limits = AsyncMock(return_value={})
        for p in (
            patch.object(server, "db", self.db), patch.object(new_year, "get_db", lambda: self.db),
            patch.object(new_year, "UPLOADS_DIR", self.uploads), patch.object(new_year, "log_error", AsyncMock()),
            patch.object(new_year, "_verify_human_pass", lambda token: {} if token == "ok" else None),
            patch.object(new_year, "generate_picture", self.pictures), patch.object(new_year, "animate_pictures", self.clip),
            patch.object(server, "_run_render_job", render_job), patch.object(new_year, "runway_limits", self.limits),
            patch.object(server, "find_music_track", AsyncMock(return_value={"id": "romantic-adventure"})),
            patch.dict("os.environ", {"RUNWAYML_API_SECRET": "r", "NEW_YEAR_MONTHLY_BUDGET_USD": "100"}),
        ):
            p.start()
            self.addCleanup(p.stop)
        await wallet.grant(self.db, "u1", 100, "topup", "t", "t")

    async def balance(self):
        return (await wallet.get_wallet(self.db, "u1"))["balance"]

    async def start(self, run=True, **values):
        jobs = BackgroundTasks()
        body = {"photoUrl": "/api/uploads/photo.jpg", "consent": True, "humanToken": "ok", "name": "Emma", **values}
        result = await new_year.create(new_year.NewYearRequest(**body), jobs, self.user)
        if run:
            await jobs()
        return await new_year.get_video(result["id"], self.user)

    async def animate(self, video_id):
        jobs = BackgroundTasks()
        await new_year.animate(video_id, jobs, REQUEST, self.user)
        held = await self.balance()
        await jobs()
        return held, await new_year.get_video(video_id, self.user)

    async def assertStatus(self, code, awaitable):
        with self.assertRaises(HTTPException) as caught:
            await awaitable
        self.assertEqual(caught.exception.status_code, code)

    async def test_happy_path_charges_once_and_stays_private(self):
        video = await self.start()
        self.assertEqual((video["status"], await self.balance()), ("ready", 100))
        held, video = await self.animate(video["id"])
        self.assertEqual((held, video["status"], await self.balance()), (93, "done", 93))
        self.assertEqual(self.clip.await_args.args[:4], (picture((1080, 1920)), picture((1080, 1920)), "standard", None))
        render = await self.db.renders.find_one({"_id": video["renderId"]})
        self.assertTrue(render["paid"] and not render["isPublic"])
        self.assertEqual((self.payload["fps"], self.payload["durationInSeconds"]), (server.PAID_VIDEO_FPS, 7))
        self.assertAlmostEqual(self.payload["qualityProfile"]["scale"], 0.45)
        self.assertTrue(self.payload["fields"]["clipUrl"].endswith(".mp4"))
        self.assertFalse(self.payload.get("watermark"))
        doc = await self.db.new_year_videos.find_one({"_id": video["id"]})
        self.assertAlmostEqual(doc["costUsd"], 2 * 0.04 + 0.25)
        await self.assertStatus(409, new_year.animate(video["id"], BackgroundTasks(), REQUEST, self.user))

    async def test_premium(self):
        video = await self.start(tier="premium")
        _, video = await self.animate(video["id"])
        self.assertEqual((video["credits"], await self.balance()), (20, 80))
        self.assertEqual(self.payload["durationInSeconds"], 16)
        self.assertAlmostEqual(self.payload["qualityProfile"]["scale"], 2 / 3)

    def test_only_premium_puts_on_sunglasses(self):
        for tier in new_year.TIERS:
            prompts = new_year._prompts(tier)
            self.assertEqual(["black sunglasses" in prompts[k] for k in ("start", "end", "motion")], [tier == "premium"] * 3)
            self.assertIn("clothes", prompts["start"].format(outfit=new_year.OUTFITS["keep"]))
            self.assertNotIn("mid stride" if tier == "premium" else "stands still", prompts["end"])

    def test_video_sizes_are_even(self):
        for tier in new_year.TIERS.values():
            for side in (1080, 1920):
                self.assertAlmostEqual(side * tier["renderScale"] / 2 % 1, 0)

    async def test_admin_costs(self):
        await self.db.users.insert_one({"_id": "u1", "email": "u1@example.test"})
        self.limits.return_value = {"creditBalance": 1470}
        first = await self.start(tier="premium")
        await self.animate(first["id"])
        await self.start()  # pictures only, never approved
        await self.db.new_year_videos.insert_one({"_id": "old", "userId": "gone", "tier": "standard", "status": "animating", "pictureTries": 1, "costUsd": 0.5, "created_at": "2026-01-31T23:59:00+00:00", "updated_at": "2026-01-31T23:59:00+00:00"})
        costs = await new_year.admin_costs("", 25, 0, self.user)
        self.assertEqual((costs["started"], costs["finished"], costs["credits"], costs["runwayBalanceUsd"]), (2, 1, 20, 14.7))
        self.assertAlmostEqual(costs["spendUsd"], 1.20 + 0.08)
        self.assertAlmostEqual(costs["unfinishedUsd"], 0.08)
        self.assertEqual([t["avgCostUsd"] for t in costs["tiers"]], [None, 1.2])
        self.assertEqual({(i["user"], i["credits"]) for i in costs["items"]}, {("u1@example.test", 20), ("u1@example.test", 0)})
        self.assertEqual(len((await new_year.admin_costs("", 1, 1, self.user))["items"]), 1)
        old = await new_year.admin_costs("2026-01", 25, 0, self.user)
        self.assertEqual((old["spendUsd"], old["items"][0]["status"], old["items"][0]["user"]), (0.5, "interrupted", "gone"))
        route = next(r for r in new_year.router.routes if r.path.endswith("/admin/costs"))
        self.assertIn(server.require_admin_user, [d.call for d in route.dependant.dependencies])

    async def test_welcome_credits_cannot_pay(self):
        self.user = server.GoogleUser(sub="u2", email="u2@example.test")
        await wallet.grant(self.db, "u2", 100, "welcome", "u2", "w")
        await self.assertStatus(402, self.start())
        await wallet.grant(self.db, "u2", 7, "payment", "p", "p")
        first, second = await self.start(), await self.start()
        await self.animate(first["id"])
        # 100 credits remain, but the seven bought ones are used.
        await self.assertStatus(402, new_year.animate(second["id"], BackgroundTasks(), REQUEST, self.user))
        # The same when both approvals pass the first check together.
        with patch.object(new_year, "_require_credits", AsyncMock()):
            await self.assertStatus(402, new_year.animate(second["id"], BackgroundTasks(), REQUEST, self.user))
        self.assertEqual((await wallet.get_wallet(self.db, "u2"))["balance"], 100)

    async def test_new_year_packs_are_listed_only_for_the_offer(self):
        await catalog.seed_default_packs(self.db)
        self.assertEqual([p["_id"] for p in await catalog.list_active_packs(self.db)], ["starter", "value", "pro"])
        packs = {p["_id"]: p for p in await catalog.list_active_packs(self.db, "new-year")}
        self.assertEqual((packs["new-year"]["credits"], packs["new-year"]["prices"]), (7, {"INR": 7000, "USD": 140}))

    async def test_old_packs_get_the_new_price_unless_an_admin_changed_them(self):
        await catalog.seed_default_packs(self.db)
        for pack_id, before, after in (
            ("new-year", (5, 5000, 100), (7, 7000, 140)), ("new-year", (5, 4000, 100), (5, 4000, 100)),
            ("new-year-premium", (15, 15000, 300), (20, 20000, 400)), ("new-year-premium", (15, 12000, 300), (15, 12000, 300)),
        ):
            await self.db.credit_packs.update_one({"_id": pack_id}, {"$set": {"credits": before[0], "prices": {"INR": before[1], "USD": before[2]}}})
            await catalog.seed_default_packs(self.db)
            pack = await catalog.get_pack(self.db, pack_id)
            self.assertEqual((pack["credits"], pack["prices"]["INR"], pack["prices"]["USD"]), after)

    async def test_animation_failure_refunds_and_a_retry_is_charged(self):
        video = await self.start()
        self.clip.side_effect = new_year.ProviderError("bad", "Try again")
        _, video = await self.animate(video["id"])
        self.assertEqual((video["status"], video["error"], await self.balance()), ("ready", "Try again", 100))
        self.clip.side_effect = None
        _, video = await self.animate(video["id"])
        self.assertEqual((video["status"], await self.balance()), ("done", 93))

    async def test_retryable_failure_is_tried_twice(self):
        video = await self.start()
        self.clip.side_effect = [new_year.ProviderError("x", retryable=True), b"mp4"]
        _, video = await self.animate(video["id"])
        self.assertEqual((video["status"], self.clip.await_count), ("done", 2))

    async def test_failed_final_render_refunds_and_reuses_the_clip(self):
        video = await self.start()
        self.render_status = "failed"
        _, video = await self.animate(video["id"])
        self.assertEqual((video["status"], await self.balance()), ("ready", 100))
        self.render_status = "done"
        _, video = await self.animate(video["id"])
        self.assertEqual((video["status"], self.clip.await_count), ("done", 1))

    async def test_requests_that_must_not_spend_money(self):
        await self.assertStatus(400, self.start(consent=False))
        await self.assertStatus(403, self.start(humanToken="bad"))
        await self.assertStatus(400, self.start(photoUrl="/api/uploads/missing.jpg"))
        with self.assertRaises(ValidationError):
            await self.start(photoUrl="/api/uploads/../../.env")
        with patch.dict("os.environ", {"NEW_YEAR_MONTHLY_BUDGET_USD": "0.05"}):
            await self.assertStatus(503, self.start())
        with patch.dict("os.environ", {"RUNWAYML_API_SECRET": ""}):
            await self.assertStatus(503, self.start())
        await wallet.grant(self.db, "u1", -96, "admin", "a", "a")
        await self.assertStatus(402, self.start())
        self.pictures.assert_not_awaited()

    async def test_picture_and_daily_limits(self):
        video = await self.start()
        for _ in range(2):
            jobs = BackgroundTasks()
            await new_year.retry_pictures(video["id"], jobs, self.user)
            await jobs()
        await self.assertStatus(429, new_year.retry_pictures(video["id"], BackgroundTasks(), self.user))
        await self.start()
        await self.start()
        await self.assertStatus(429, self.start())

    async def test_other_users_cannot_see_it(self):
        video = await self.start()
        await self.assertStatus(404, new_year.get_video(video["id"], server.GoogleUser(sub="u2", email="u2@example.test")))

    def runway(self, credits=5000, parallel=1, used=0):
        models = {t["videoModel"]: {"maxConcurrentGenerations": parallel, "maxDailyGenerations": 50} for t in new_year.TIERS.values()}
        self.limits.return_value = {"creditBalance": credits, "tier": {"models": models}, "usage": {"models": {m: {"dailyGenerations": used} for m in models}}}

    async def waiting(self, count, tier="premium"):
        now = new_year._now()
        for i in range(count):
            await self.db.new_year_videos.insert_one({"_id": f"w{i}", "userId": "x", "tier": tier, "status": "animating", "approvedAt": now, "updated_at": now, "created_at": now})

    async def test_line_position_and_wait(self):
        self.runway()
        video = await self.start(tier="premium")
        self.assertEqual((video["ahead"], video["waitMinutes"]), (0, 3))
        await self.waiting(4, "standard")  # both use the same Runway model, so one line
        await new_year.animate(video["id"], BackgroundTasks(), REQUEST, self.user)
        video = await new_year.get_video(video["id"], self.user)
        self.assertEqual((video["ahead"], video["waitMinutes"]), (4, 11))
        self.runway(parallel=3)
        video = await new_year.get_video(video["id"], self.user)
        self.assertEqual((video["ahead"], video["waitMinutes"]), (2, 5))

    async def test_refused_before_charging_when_it_cannot_be_finished(self):
        self.runway()
        video = await self.start(tier="premium")
        for case in ({"credits": 50}, {"used": 50}):
            self.runway(**case)
            await self.assertStatus(503, new_year.animate(video["id"], BackgroundTasks(), REQUEST, self.user))
        self.runway()
        await self.waiting(40)
        await self.assertStatus(503, new_year.animate(video["id"], BackgroundTasks(), REQUEST, self.user))
        self.assertEqual(await self.balance(), 100)
        await self.assertStatus(503, self.start())  # Standard waits in the same line

    async def test_restart_picks_up_the_paid_runway_task(self):
        video = await self.start()
        await self.db.new_year_videos.update_one({"_id": video["id"]}, {"$set": {"taskId": "task-1"}})
        self.runway(credits=0)  # nothing more to pay
        _, video = await self.animate(video["id"])
        self.assertEqual((video["status"], self.clip.await_args.args[3]), ("done", "task-1"))

    async def test_waiting_in_line_does_not_use_up_the_time_limit(self):
        now = [0.0]
        states = ["THROTTLED"] * 100 + ["RUNNING"] * 5 + ["SUCCEEDED"]
        deleted = []

        async def sleep(_):
            now[0] += 60

        def handler(request):
            if request.method == "POST":
                return httpx.Response(200, json={"id": "t"})
            if request.method == "DELETE":
                deleted.append(1)
                return httpx.Response(204)
            if request.url.host == "files.test":
                self.assertNotIn("authorization", request.headers)
                return httpx.Response(200, content=b"video")
            return httpx.Response(200, json={"status": states.pop(0), "output": ["https://files.test/v.mp4"]})

        real = httpx.AsyncClient
        clock = type("Clock", (), {"time": staticmethod(lambda: now[0])})
        with patch.object(new_year.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw)), \
                patch.object(new_year, "asyncio", type("A", (), {"sleep": staticmethod(sleep), "get_running_loop": staticmethod(lambda: clock)})):
            self.assertEqual(await new_year._runway("image_to_video", {}), b"video")
            states[:] = ["RUNNING"] * 50
            with self.assertRaises(new_year.ProviderError):
                await new_year._runway("image_to_video", {})
        self.assertEqual(deleted, [1])

    def test_prices_stay_above_what_the_ai_costs(self):
        # Worst case: credits from the pack with the biggest bonus, every picture try used, ₹95 to the dollar.
        def cheapest(currency):
            return min(p["prices"][currency] / 100 / (p["credits"] + p["bonusCredits"]) for p in catalog.DEFAULT_CREDIT_PACKS)
        for tier in new_year.TIERS.values():
            cost = 2 * tier["imageCostUsd"] * new_year.MAX_PICTURE_TRIES + tier["videoCostUsd"]
            self.assertGreater(tier["credits"] * cheapest("USD"), cost)
            self.assertGreater(tier["credits"] * cheapest("INR"), cost * 95)

    async def test_interrupted_job_gives_credits_back(self):
        video = await self.start()
        await new_year.animate(video["id"], BackgroundTasks(), REQUEST, self.user)  # the job never runs
        self.assertEqual(await self.balance(), 93)
        old = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
        await self.db.new_year_videos.update_one({"_id": video["id"]}, {"$set": {"updated_at": old}})
        self.assertEqual((await new_year.get_video(video["id"], self.user))["status"], "ready")
        self.assertEqual(await self.balance(), 100)
