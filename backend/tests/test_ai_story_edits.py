"""AI Story edit before render: the couple's changes and the /ai-designs flow.

The render service's materializeScript is tested in
render-service/src/templates/dreamwedds/ai/story.test.ts.
"""
import base64
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from ai.story_edits import EditError, apply_line_edits, apply_photo_changes, design_scenes, is_editable

SCRIPT = {
    "version": 1, "concept": {"title": "Winter garden", "rationale": "Roses for February."},
    "scenes": [
        {"kind": "opening", "texts": [{"text": "You are invited", "role": "label"}, {"text": "{{couple}}", "role": "script"}]},
        {"kind": "couple", "texts": [{"text": "{{bride}}", "role": "display"}, {"text": "&", "role": "script"}, {"text": "{{groom}}", "role": "display"}]},
        {"kind": "event", "eventIndex": 0, "texts": [{"text": "Join us", "role": "label"}, {"text": "{{event.date}}", "role": "heading"}]},
    ],
}
FRAMES = [
    {"index": 0, "image": "eA==", "texts": [{"text": "You are invited"}, {"text": "Chloe & Arvin"}]},
    {"index": 1, "image": "eA==", "texts": [{"text": "Chloe Sarah"}, {"text": "&"}, {"text": "Arvin David"}]},
    {"index": 2, "image": "", "texts": [{"text": "Join us"}, {"text": "Friday, 12 February 2027"}]},
]
PHOTOS = {"couple": {"url": "https://img.test/couple.jpg"}, "bride": {"url": "https://img.test/bride.jpg"}}


class LineEditTests(unittest.TestCase):
    def test_lines_with_wedding_details_are_read_only(self):
        self.assertTrue(is_editable("You are invited"))
        self.assertFalse(is_editable("Dinner at {{ event.venue }}"))

    def test_scenes_show_filled_details_and_the_ai_s_own_words(self):
        scenes = design_scenes(SCRIPT, FRAMES, lambda i: f"/still/{i}")
        self.assertEqual(scenes[0]["lines"], [
            {"text": "You are invited", "role": "label", "editable": True},
            {"text": "Chloe & Arvin", "role": "script", "editable": False},
        ])
        self.assertEqual((scenes[0]["image"], scenes[2]["image"]), ("/still/0", None))
        self.assertEqual((scenes[2]["kind"], scenes[2]["eventIndex"]), ("event", 0))

    def test_an_edit_changes_only_its_line_and_keeps_the_original(self):
        script, changes = apply_line_edits(SCRIPT, [{"scene": 2, "line": 0, "text": "  Dance   with us "}, {"scene": 0, "line": 0, "text": "You are invited"}])
        self.assertEqual(changes, 1)
        self.assertEqual(script["scenes"][2]["texts"][0]["text"], "Dance with us")
        self.assertEqual(SCRIPT["scenes"][2]["texts"][0]["text"], "Join us")

    def test_an_empty_line_is_removed_but_a_scene_keeps_one(self):
        script, _ = apply_line_edits(SCRIPT, [{"scene": 1, "line": 1, "text": ""}])
        self.assertEqual([t["text"] for t in script["scenes"][1]["texts"]], ["{{bride}}", "{{groom}}"])
        one_line = {"scenes": [{"kind": "closing", "texts": [{"text": "See you there", "role": "heading"}]}]}
        with self.assertRaisesRegex(EditError, "at least one line"):
            apply_line_edits(one_line, [{"scene": 0, "line": 0, "text": " "}])

    def test_refused_edits(self):
        cases = [
            ([{"scene": 0, "line": 1, "text": "Us"}], "wedding details"),
            ([{"scene": 0, "line": 0, "text": "x" * 71}], "70 characters"),
            ([{"scene": 0, "line": 0, "text": "Hi {{bride}}"}], "braces"),
            ([{"scene": 0, "line": 0, "text": "See www.example.com"}], "links"),
            ([{"scene": 0, "line": 0, "text": "<b>Hi</b>"}], "angle brackets"),
            ([{"scene": 9, "line": 0, "text": "Hi"}], "reload"),
            ([{"scene": "0", "line": 0, "text": "Hi"}], "could not be read"),
            ("nope", "could not be read"),
        ]
        for edits, message in cases:
            with self.assertRaisesRegex(EditError, message, msg=str(edits)):
                apply_line_edits(SCRIPT, edits)


class PhotoChangeTests(unittest.TestCase):
    def test_swap_and_remove(self):
        photos, removed = apply_photo_changes(PHOTOS, {"bride": "https://img.test/bride-2.jpg"})
        self.assertEqual((photos["bride"]["url"], removed), ("https://img.test/bride-2.jpg", False))
        photos, removed = apply_photo_changes(PHOTOS, {"bride": None})
        self.assertEqual((sorted(photos), removed), (["couple"], True))
        self.assertEqual(apply_photo_changes(PHOTOS, None), (PHOTOS, False))

    def test_refused_photo_changes(self):
        for changes, message in [
            ({"groom": "https://img.test/groom.jpg"}, "no groom photo"),
            ({"bride": "http://img.test/b.jpg"}, "https"),
            ({"bride": "https://img.test/couple.jpg"}, "used once"),
            ({"aunt": "https://img.test/a.jpg"}, "could not be read"),
        ]:
            with self.assertRaisesRegex(EditError, message, msg=str(changes)):
                apply_photo_changes(PHOTOS, changes)
        # Removing a photo the design never had is simply nothing to do.
        self.assertEqual(apply_photo_changes(PHOTOS, {"groom": None})[1], False)


class DesignFlowTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        from fastapi import BackgroundTasks, Request

        import server
        from ai import routes
        from billing import db as billing_db

        self.server, self.routes = server, routes
        self.db = server._InMemoryDB()
        await self.db.templates.insert_one(next(t for t in server.DEFAULT_TEMPLATE_DOCUMENTS if t["_id"] == "dreamwedds-ai-story"))
        billing_db.set_db(self.db)
        self.user = server.GoogleUser(sub="partner-1", email="partner@example.test", name="DreamWedds", provider=server.API_CLIENT_PROVIDER, api_client_id="dreamwedds")
        self.request = Request({"type": "http", "method": "POST", "path": "/api/integrations/dreamwedds/ai-renders", "headers": []})
        self.tmp = tempfile.TemporaryDirectory()
        self.stills = AsyncMock(side_effect=lambda facts, script, user, design_id: (
            [{"index": i, "image": base64.b64encode(b"jpeg").decode(), "texts": [{"text": t["text"].replace("{{event.date}}", "12 Feb")} for t in s["texts"]]}
             for i, s in enumerate(script["scenes"])], 24.4 if len(facts["photos"]) > 1 else 21.0))
        self.materialize = AsyncMock(side_effect=lambda facts, script: script)
        self.patches = [
            patch.object(server, "db", self.db),
            patch.object(server, "find_music_track", AsyncMock(return_value={"id": "romantic"})),
            patch.object(routes, "_music", AsyncMock(return_value=[{"id": "romantic"}])),
            patch.object(routes, "create_story", AsyncMock(return_value=self.designed())),
            patch.object(routes, "materialize_story", self.materialize),
            patch.object(routes, "_design_stills", self.stills),
            patch.object(routes, "DESIGNS_DIR", Path(self.tmp.name)),
        ]
        for p in self.patches:
            p.start()
        self.background = BackgroundTasks()

    async def asyncTearDown(self):
        for p in self.patches:
            p.stop()
        self.tmp.cleanup()

    @staticmethod
    def designed():
        return {
            "script": {"version": 1, "concept": {"title": "Winter garden"}, "scenes": []}, "musicId": "romantic",
            "story": {"concept": {"title": "Winter garden", "rationale": "Roses for February."}, "scenes": [{"kind": "opening", "seconds": 3}]},
            "issues": [], "plan": {"totalSeconds": 24.4},
            "usage": {"model": "claude-sonnet-5-5", "servedBy": "claude-sonnet-5-5", "inputTokens": 1, "outputTokens": 2, "cacheReadTokens": 0, "cacheWriteTokens": 0, "costUsd": 0.1, "latencyMs": 5},
            "status": "ai", "fallbackReason": None, "exampleId": None, "review": None,
        }

    async def design(self):
        from tests.test_ai_story import wedding
        self.materialize.side_effect = lambda facts, script: SCRIPT
        payload = {"wedding": wedding(), "mode": "story", "render": False,
                   "storyPhotos": {"couple": "https://img.test/couple.jpg", "bride": "https://img.test/bride.jpg", "groom": "https://img.test/groom.jpg"}}
        result = await self.routes._story_and_render(db=self.db, payload=payload, user=self.user, background=self.background, request=self.request)
        self.materialize.side_effect = lambda facts, script: script
        return result

    def changes(self, version, edits=None, photos=None):
        return self.routes.StoryDesignChanges(version=version, edits=edits, photos=photos)

    async def test_design_waits_for_review_without_rendering(self):
        result = await self.design()
        self.assertEqual(self.background.tasks, [])
        design = result["design"]
        self.assertEqual((design["version"], len(design["scenes"]), design["totalSeconds"]), (1, 3, 24.4))
        self.assertEqual(result["plan"]["concept"]["title"], "Winter garden")
        self.assertEqual(design["scenes"][2]["lines"][1], {"text": "12 Feb", "role": "heading", "editable": False})
        self.assertEqual(design["photos"]["bride"], "https://img.test/bride.jpg")
        still = design["scenes"][0]["image"]
        self.assertRegex(still, r"^/api/ai-designs/[0-9a-f]{32}/stills/v1-0\.jpg$")
        log = await self.db.ai_logs.find_one({"_id": design["id"]})
        self.assertEqual((log["status"], log["storyScript"], log["designVersion"]), ("designed", SCRIPT, 1))
        response = await self.routes.ai_design_still(design["id"], "v1-0.jpg")
        self.assertEqual(Path(response.path).read_bytes(), b"jpeg")

    async def test_preview_saves_changes_and_returns_fresh_stills(self):
        design = (await self.design())["design"]
        result = await self.routes.preview_dreamwedds_ai_design(design["id"], self.changes(1, [{"scene": 2, "line": 0, "text": "Dance with us"}]), user=self.user)
        self.assertEqual(result["design"]["version"], 2)
        self.assertEqual(result["design"]["scenes"][2]["lines"][0]["text"], "Dance with us")
        self.assertTrue(result["design"]["scenes"][0]["image"].endswith("/stills/v2-0.jpg"))
        self.assertEqual(sorted(p.name for p in (Path(self.tmp.name) / design["id"]).iterdir())[:1], ["v2-0.jpg"])
        log = await self.db.ai_logs.find_one({"_id": design["id"]})
        self.assertEqual(log["designEdits"][0]["lines"], 1)
        # The old version is stale now.
        with self.assertRaises(Exception) as stale:
            await self.routes.preview_dreamwedds_ai_design(design["id"], self.changes(1), user=self.user)
        self.assertEqual(stale.exception.status_code, 409)

    async def test_refused_changes_return_the_reason(self):
        design = (await self.design())["design"]
        with self.assertRaises(Exception) as refused:
            await self.routes.preview_dreamwedds_ai_design(design["id"], self.changes(1, [{"scene": 1, "line": 0, "text": "Chloe"}]), user=self.user)
        self.assertEqual(refused.exception.status_code, 400)
        self.assertIn("wedding details", refused.exception.detail)
        other = self.server.GoogleUser(sub="partner-2", email="other@example.test", name="Other", provider=self.server.API_CLIENT_PROVIDER, api_client_id="other")
        with self.assertRaises(Exception) as missing:
            await self.routes.preview_dreamwedds_ai_design(design["id"], self.changes(1), user=other)
        self.assertEqual(missing.exception.status_code, 404)

    async def test_removing_a_photo_rebuilds_the_scenes(self):
        design = (await self.design())["design"]
        result = await self.routes.preview_dreamwedds_ai_design(design["id"], self.changes(1, photos={"bride": None, "groom": None}), user=self.user)
        self.assertEqual(self.materialize.await_count, 2)
        self.assertEqual(sorted(result["design"]["photos"]), ["couple"])
        self.assertEqual(result["design"]["totalSeconds"], 21.0)

    async def test_render_uses_the_edited_script_and_only_once(self):
        design = (await self.design())["design"]
        with patch.object(self.routes, "RENDER_SERVICE_URL", "http://render.test"), \
                patch("httpx.AsyncClient.post", AsyncMock(return_value=_Response({"plan": {"totalSeconds": 24.4}}))):
            job = await self.routes.render_dreamwedds_ai_design(
                design["id"], self.changes(1, [{"scene": 0, "line": 0, "text": "Save the date"}]),
                background=self.background, request=self.request, user=self.user)
        self.assertEqual(job["status"], "queued")
        payload = self.background.tasks[0].args[1]
        self.assertEqual(payload["aiStory"]["script"]["scenes"][0]["texts"][0]["text"], "Save the date")
        self.assertEqual(payload["durationInSeconds"], 25)
        again = await self.routes.render_dreamwedds_ai_design(design["id"], self.changes(1), background=self.background, request=self.request, user=self.user)
        self.assertEqual(again["jobId"], job["jobId"])
        self.assertEqual(len(self.background.tasks), 1)
        with self.assertRaises(Exception) as done:
            await self.routes.preview_dreamwedds_ai_design(design["id"], self.changes(1), user=self.user)
        self.assertEqual(done.exception.status_code, 409)

    async def test_stills_need_a_well_formed_address(self):
        for design_id, name in [("../etc", "v1-0.jpg"), ("a" * 32, "../../x.jpg"), ("a" * 32, "v1-0.jpg")]:
            with self.assertRaises(Exception) as missing:
                await self.routes.ai_design_still(design_id, name)
            self.assertEqual(missing.exception.status_code, 404)


class _Response:
    def __init__(self, body):
        self._body = body

    def raise_for_status(self):
        return None

    def json(self):
        return self._body


if __name__ == "__main__":
    unittest.main()
