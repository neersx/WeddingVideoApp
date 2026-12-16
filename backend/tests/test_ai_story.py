"""AI Story: DreamWedds facts, the structured-output schema and the wire format.

The render service's own checks (normalizeStory) are tested in
render-service/src/templates/dreamwedds/ai/story.test.ts.
"""
import unittest

from ai.story_director import fallback_example, pick_examples, script_from_wire, script_to_wire, story_schema
from dreamwedds import dreamwedds_story_facts

SPEC = {
    "paletteKeys": ["background", "surface", "ink", "accent", "highlight", "muted"],
    "sceneKinds": ["opening", "couple", "bride", "groom", "event", "schedule", "closing"],
    "textRoles": ["display", "script", "heading", "body", "label"],
    "textAnimations": ["rise", "blur", "letters", "pop", "fade"],
    "photoFrames": ["arch", "circle"], "photoMotions": ["slow-zoom", "none"],
    "artAnchors": ["top-left", "center", "full"], "artMotions": ["draw", "none"],
    "artTags": ["g", "path", "circle"], "artAttributes": ["d", "cx", "cy", "r", "fill", "stroke", "strokeWidth", "transform"],
    "particles": ["none", "petals"], "transitions": ["fade", "zoom"], "layouts": ["center", "upper", "lower"],
    "backgroundTypes": ["solid", "linear", "radial", "image"], "radialPositions": ["center", "top", "bottom"],
    "fonts": {"display": ["Cinzel"], "script": ["Great Vibes"], "body": ["Lato"]},
}


def wedding(**overrides):
    base = {
        "id": 7, "title": "Chloe & Arvin", "weddingDate": "2027-02-12T00:00:00Z", "country": "United Kingdom",
        "weddingCulture": "English", "weddingTradition": "Christian",
        "backgroundImage": "https://img.test/couple.webp",
        "brideAndMaids": [{"firstName": "Chloe", "lastName": "Sarah", "isBride": True, "imageUrl": "https://img.test/bride.webp"}],
        "groomAndMen": [{"firstName": "Arvin", "lastName": "David", "isGroom": True, "imageUrl": "https://img.test/groom.webp"}],
        "weddingEvents": [
            {"title": "Evening Dinner", "eventDate": "2027-02-12T00:00:00", "startTime": "2027-02-12T19:30:00", "isActive": True, "venue": {"name": "Marriott Hotel", "city": "London West"}},
            {"title": "Wedding Ceremony", "eventDate": "2027-02-12T00:00:00", "startTime": "2027-02-12T10:30:00", "isPrimary": True, "isActive": True, "venue": {"name": "Marriott Hotel", "city": "London West"}},
            {"title": "Hidden", "eventDate": "2027-02-13T00:00:00", "isActive": False},
        ],
    }
    base.update(overrides)
    return base


def walk(schema):
    yield schema
    for value in schema.get("properties", {}).values():
        yield from walk(value)
    if isinstance(schema.get("items"), dict):
        yield from walk(schema["items"])


class StoryFactsTests(unittest.TestCase):
    def test_events_in_order_with_display_dates_and_times(self):
        built = dreamwedds_story_facts({"wedding": wedding(), "websiteUrl": "https://dreamwedds.com/chloe-arvin/"})
        facts = built["facts"]
        self.assertEqual((facts["bride"], facts["groom"]), ("Chloe Sarah", "Arvin David"))
        self.assertEqual([e["name"] for e in facts["events"]], ["Wedding Ceremony", "Evening Dinner"])
        self.assertEqual(facts["events"][0], {"name": "Wedding Ceremony", "date": "Friday, 12 February 2027", "time": "10:30 AM", "venue": "Marriott Hotel", "city": "London West", "isMain": True})
        self.assertEqual(facts["events"][1]["time"], "7:30 PM")
        self.assertNotIn("isMain", facts["events"][1])
        self.assertEqual(facts["websiteUrl"], "dreamwedds.com/chloe-arvin")
        self.assertEqual(built["context"]["month"], "February")
        self.assertEqual(built["context"]["spelling"], "UK")

    def test_us_dates(self):
        facts = dreamwedds_story_facts({"wedding": wedding(), "country": "USA"})["facts"]
        self.assertEqual(facts["events"][0]["date"], "Friday, February 12, 2027")

    def test_photos_https_only_no_duplicates_and_explicit_choice_wins(self):
        facts = dreamwedds_story_facts({"wedding": wedding()})["facts"]
        self.assertEqual({role: p["url"] for role, p in facts["photos"].items()},
                         {"couple": "https://img.test/couple.webp", "bride": "https://img.test/bride.webp", "groom": "https://img.test/groom.webp"})
        chosen = dreamwedds_story_facts({"wedding": wedding(), "storyPhotos": {
            "couple": {"url": "https://img.test/pick.webp", "focusX": 60, "focusY": 30, "zoom": 1.4},
            "bride": "http://img.test/insecure.webp", "groom": "https://img.test/pick.webp",
        }})["facts"]["photos"]
        self.assertEqual(chosen, {"couple": {"url": "https://img.test/pick.webp", "focusX": 60, "focusY": 30, "zoom": 1.4}})

    def test_wedding_without_events_still_has_the_main_ceremony(self):
        facts = dreamwedds_story_facts({"wedding": wedding(weddingEvents=[])})["facts"]
        self.assertEqual(len(facts["events"]), 1)
        self.assertTrue(facts["events"][0]["isMain"])


class StorySchemaTests(unittest.TestCase):
    def test_every_object_is_closed_and_fully_required(self):
        schema = story_schema(SPEC, ["romantic"])
        objects = [node for node in walk(schema) if node.get("type") == "object"]
        self.assertGreater(len(objects), 10)
        for node in objects:
            self.assertIs(node["additionalProperties"], False)
            self.assertEqual(sorted(node["required"]), sorted(node["properties"]))

    def test_art_is_flat_shapes(self):
        shape = story_schema(SPEC, ["romantic"])["properties"]["art"]["items"]["properties"]["nodes"]["items"]
        self.assertEqual(sorted(shape["properties"]), ["attrs", "tag"])
        self.assertNotIn("g", shape["properties"]["tag"]["enum"])

    def test_image_backgrounds_and_unknown_music_are_not_offered(self):
        schema = story_schema(SPEC, ["romantic", "tere-sang"])
        scene = schema["properties"]["scenes"]["items"]
        self.assertNotIn("image", scene["properties"]["background"]["properties"]["type"]["enum"])
        self.assertEqual(schema["properties"]["music"]["properties"]["track_id"]["enum"], ["romantic", "tere-sang"])


class WireFormatTests(unittest.TestCase):
    script = {
        "version": 1,
        "concept": {"title": "Winter garden", "mood": "calm", "rationale": "Roses for February."},
        "palette": {"background": "#102A22", "surface": "#173A2F", "ink": "#F7F1E6", "accent": "#D9B26F", "highlight": "#E6A3A0", "muted": "#7FA08A"},
        "fonts": {"display": "Cinzel", "script": "Great Vibes", "body": "Lato"},
        "art": {"rose": {"viewBox": "0 0 100 100", "nodes": [
            {"tag": "circle", "attrs": {"cx": 50, "cy": 50, "r": 20, "fill": "highlight"}},
            {"tag": "g", "attrs": {"transform": "rotate(10 50 50)"}, "children": [
                {"tag": "path", "attrs": {"d": "M0 0 L10 10", "stroke": "accent", "strokeWidth": 2.5}},
                {"tag": "g", "attrs": {"fill": "muted", "transform": "translate(5 5)"}, "children": [{"tag": "circle", "attrs": {"cx": 1, "cy": 2, "r": 3}}]},
            ]},
        ]}},
        "scenes": [
            {"kind": "opening", "background": {"type": "solid", "color": "background"}, "layout": "center",
             "texts": [{"text": "You are invited", "role": "label", "animation": "fade", "color": "accent"}],
             "art": [{"art": "rose", "anchor": "top-left", "size": 0.4, "opacity": 1, "flipX": False, "flipY": False, "rotate": 0, "motion": "draw", "front": False}],
             "particles": "petals", "transition": "fade"},
            {"kind": "event", "eventIndex": 1, "background": {"type": "radial", "colors": ["surface", "background"], "at": "center"}, "layout": "upper",
             "photo": {"frame": "circle", "motion": "none"}, "texts": [{"text": "{{event.name}}", "role": "heading", "animation": "rise"}],
             "art": [], "particles": "none", "transition": "zoom"},
        ],
        "music": {"mood": "gentle piano"},
    }

    def test_round_trip_keeps_the_design(self):
        wire = script_to_wire(self.script, "romantic")
        self.assertEqual(wire["scenes"][0]["eventIndex"], -1)
        self.assertEqual(wire["scenes"][0]["background"]["colors"], ["background"])
        self.assertEqual(wire["scenes"][0]["texts"][0]["color"], "accent")
        self.assertEqual(wire["scenes"][1]["texts"][0]["color"], "")
        back, track = script_from_wire(wire)
        self.assertEqual(track, "romantic")
        self.assertEqual(back["scenes"][0]["background"], {"type": "solid", "color": "background"})
        self.assertNotIn("eventIndex", back["scenes"][0])
        self.assertEqual(back["scenes"][1]["eventIndex"], 1)
        self.assertNotIn("color", back["scenes"][1]["texts"][0])
        self.assertEqual(back["music"], {"mood": "gentle piano"})
        rose = back["art"]["rose"]["nodes"]
        self.assertEqual(rose[0], {"tag": "circle", "attrs": {"cx": 50, "cy": 50, "r": 20, "fill": "highlight"}})
        # Groups are flattened: their attributes carried down, transforms composed.
        self.assertEqual(rose[1], {"tag": "path", "attrs": {"d": "M0 0 L10 10", "stroke": "accent", "strokeWidth": 2.5, "transform": "rotate(10 50 50)"}})
        self.assertEqual(rose[2], {"tag": "circle", "attrs": {"fill": "muted", "cx": 1, "cy": 2, "r": 3, "transform": "rotate(10 50 50) translate(5 5)"}})
        self.assertEqual(len(rose), 3)

    def test_from_wire_tolerates_junk(self):
        back, track = script_from_wire({"art": [None, {"id": 3}], "scenes": [None, {"kind": "closing"}], "music": None})
        self.assertEqual(back["art"], {})
        self.assertEqual(len(back["scenes"]), 1)
        self.assertEqual(track, "")


class FallbackTests(unittest.TestCase):
    examples = [{"id": i, "label": i, "script": {}} for i in ("uk-winter-garden", "hindu-udaipur", "nikah-hyderabad", "sikh-southall", "nigerian-igbo")]

    def test_picks_the_closest_sample(self):
        pick = lambda **context: fallback_example(context, self.examples)["id"]  # noqa: E731
        self.assertEqual(pick(tradition="Sikh", country="United Kingdom"), "sikh-southall")
        self.assertEqual(pick(culture="Muslim", country="India"), "nikah-hyderabad")
        self.assertEqual(pick(tradition="Hindu"), "hindu-udaipur")
        self.assertEqual(pick(country="Nigeria", tradition="Igbo"), "nigerian-igbo")
        self.assertEqual(pick(country="United States", tradition="Jewish"), "uk-winter-garden")

    def test_two_examples_closest_first(self):
        ids = lambda **context: [e["id"] for e in pick_examples(context, self.examples)]  # noqa: E731
        self.assertEqual(ids(tradition="Sikh"), ["sikh-southall", "uk-winter-garden"])
        self.assertEqual(ids(tradition="Christian", country="United Kingdom"), ["uk-winter-garden", "nikah-hyderabad"])


if __name__ == "__main__":
    unittest.main()


class StoryRouteTests(unittest.IsolatedAsyncioTestCase):
    async def test_story_mode_renders_the_designed_script_with_the_facts(self):
        from unittest.mock import AsyncMock, patch

        from fastapi import BackgroundTasks, Request

        import server
        from ai import routes
        from billing import db as billing_db

        db = server._InMemoryDB()
        await db.templates.insert_one(next(t for t in server.DEFAULT_TEMPLATE_DOCUMENTS if t["_id"] == "dreamwedds-ai-story"))
        designed = {
            "script": {"version": 1, "concept": {"title": "Winter garden"}}, "musicId": "romantic",
            "story": {"concept": {"title": "Winter garden", "rationale": "Roses for February."}, "scenes": [{"kind": "opening", "seconds": 3}]},
            "issues": ["scene 2: changed a colour"], "plan": {"totalSeconds": 24.4},
            "usage": {"model": "claude-sonnet-5-5", "servedBy": "claude-sonnet-5-5", "inputTokens": 1, "outputTokens": 2, "cacheReadTokens": 0, "cacheWriteTokens": 0, "costUsd": 0.1, "latencyMs": 5},
            "status": "ai", "fallbackReason": None, "exampleId": None,
            "review": {"verdict": "revise", "summary": "Fixed a hard-to-read time.", "problems": [{"scene": 5, "category": "unreadable text", "severity": "high", "detail": "Use the heading role."}],
                       "fixed": True, "error": None, "skippedReason": None},
        }
        user = server.GoogleUser(sub="partner-1", email="partner@example.test", name="DreamWedds")
        request = Request({"type": "http", "method": "POST", "path": "/api/integrations/dreamwedds/ai-renders", "headers": []})
        background = BackgroundTasks()
        billing_db.set_db(db)
        with patch.object(server, "db", db), patch.object(server, "find_music_track", AsyncMock(return_value={"id": "romantic"})), \
                patch.object(routes, "_music", AsyncMock(return_value=[{"id": "romantic"}])), \
                patch.object(routes, "create_story", AsyncMock(return_value=designed)) as design:
            result = await routes._story_and_render(db=db, payload={"wedding": wedding(), "mode": "story"}, user=user, background=background, request=request)

        facts = design.call_args.args[0]
        self.assertEqual(facts["bride"], "Chloe Sarah")
        self.assertEqual(result["status"], "queued")
        self.assertEqual(result["plan"]["duration_seconds"], 24.4)
        self.assertEqual(result["plan"]["repairs"], 1)
        payload = background.tasks[0].args[1]
        self.assertEqual(payload["template"], "dreamwedds-ai-story")
        self.assertEqual(payload["durationInSeconds"], 25)
        self.assertEqual(payload["aiStory"], {"facts": facts, "script": designed["script"]})
        self.assertEqual(payload["closingBrand"], "dreamwedds")
        self.assertFalse(payload["watermark"])
        log = (await db.ai_logs.find({}).to_list(10))[0]
        self.assertEqual((log["mode"], log["plannedBy"], log["status"], log["costUsd"]), ("story", "ai", "queued", 0.1))
        self.assertEqual(log["storyIssues"], ["scene 2: changed a colour"])
        self.assertEqual(result["plan"]["review"], {"verdict": "revise", "summary": "Fixed a hard-to-read time.", "fixed": True})
        shown = routes._serialize_log(log)
        self.assertEqual((shown["review"]["verdict"], shown["review"]["problems"][0]["scene"], shown["storyRepairs"], shown["concept"]), ("revise", 5, 1, "Winter garden"))


class ReviewFlowTests(unittest.IsolatedAsyncioTestCase):
    """create_story: design, review the stills, fix once; nothing in the review blocks the video."""

    settings = {"storyModel": "claude-sonnet-5-5", "storyEffort": "medium", "storyMaxOutputTokens": 32000, "storyReview": True}

    def usage(self, cost):
        return {"model": "claude-sonnet-5-5", "servedBy": "claude-sonnet-5-5", "inputTokens": 10, "outputTokens": 20, "cacheReadTokens": 0, "cacheWriteTokens": 0, "latencyMs": 5, "costUsd": cost}

    def design(self, status="ai"):
        return {"script": {"v": "first"}, "musicId": "romantic", "story": {}, "issues": ["a"], "plan": {"totalSeconds": 24.4},
                "usage": self.usage(0.08), "status": status, "fallbackReason": None, "exampleId": None, "conversation": {"model": "m"}}

    async def run_flow(self, review=None, fix=None, stills=None, status="ai", settings=None):
        from unittest.mock import AsyncMock, patch

        import httpx

        from ai import story_director as sd
        stills_mock = AsyncMock(side_effect=stills) if isinstance(stills, Exception) else AsyncMock(return_value=stills or [{"index": 0, "kind": "opening", "image": "x"}])
        with patch.object(sd, "design_story", AsyncMock(return_value=self.design(status))), \
                patch.object(sd, "render_stills", stills_mock), \
                patch.object(sd, "review_story", AsyncMock(return_value=review or {"verdict": "approve", "summary": "Looks good.", "problems": [], "usage": self.usage(0.03), "error": None})), \
                patch.object(sd, "revise_story", AsyncMock(return_value=fix or {})) as revise:
            result = await sd.create_story({}, {}, [], settings or self.settings, "guidance", use_ai=True)
        self.assertNotIn("conversation", result)
        return result, revise, httpx

    def test_stills_tell_the_reviewer_each_line_font_type(self):
        from ai.story_director import _stills_content
        content = _stills_content([{"index": 0, "kind": "opening", "image": "x", "texts": [
            {"text": "Madison & Ethan", "role": "display"}, {"text": "Madison", "role": "script"}]}])
        label = content[0]["text"]
        self.assertIn('"Madison & Ethan" (large serif or display)', label)
        self.assertIn('"Madison" (calligraphy)', label)
        self.assertEqual(content[1]["type"], "image")

    async def test_approved_design_is_kept_and_costs_add_up(self):
        result, revise, _ = await self.run_flow()
        self.assertEqual(result["script"], {"v": "first"})
        self.assertEqual((result["review"]["verdict"], result["review"]["fixed"]), ("approve", False))
        self.assertEqual(result["usage"]["costUsd"], 0.11)
        self.assertEqual(result["designUsage"]["costUsd"], 0.08)
        revise.assert_not_called()

    async def test_revise_replaces_the_design_once(self):
        problems = [{"scene": 2, "category": "covers a face", "severity": "high", "detail": "Move the art."}]
        fix = {"script": {"v": "fixed"}, "musicId": "romantic", "story": {"s": 1}, "issues": [], "plan": {"totalSeconds": 24.4}, "usage": self.usage(0.07), "error": None}
        result, revise, _ = await self.run_flow(review={"verdict": "revise", "summary": "", "problems": problems, "usage": self.usage(0.03), "error": None}, fix=fix)
        revise.assert_called_once()
        self.assertEqual(result["script"], {"v": "fixed"})
        self.assertEqual((result["review"]["fixed"], result["review"]["issuesBeforeFix"], result["issues"]), (True, ["a"], []))
        self.assertEqual(result["usage"]["costUsd"], 0.18)
        self.assertEqual(result["usage"]["outputTokens"], 60)

    async def test_failed_fix_keeps_the_original_design(self):
        result, _, _ = await self.run_flow(
            review={"verdict": "revise", "summary": "", "problems": [{"severity": "high"}], "usage": self.usage(0.03), "error": None},
            fix={"usage": self.usage(0.02), "error": "The answer was cut off (max tokens)"})
        self.assertEqual(result["script"], {"v": "first"})
        self.assertFalse(result["review"]["fixed"])
        self.assertIn("cut off", result["review"]["error"])
        self.assertEqual(result["usage"]["costUsd"], 0.13)

    async def test_stills_failure_skips_the_review(self):
        import httpx
        result, revise, _ = await self.run_flow(stills=httpx.ConnectError("down"))
        self.assertEqual((result["review"]["verdict"], result["review"]["skippedReason"]), ("skipped", "Could not render the review frames"))
        self.assertEqual(result["script"], {"v": "first"})
        revise.assert_not_called()

    async def test_no_review_for_sample_designs_or_when_switched_off(self):
        result, _, _ = await self.run_flow(status="fallback")
        self.assertIsNone(result["review"])
        result, _, _ = await self.run_flow(settings={**self.settings, "storyReview": False})
        self.assertIsNone(result["review"])

    async def test_review_verdict_follows_the_problems_severity(self):
        from unittest.mock import AsyncMock, patch

        from ai import story_director as sd
        answer = {"verdict": "revise", "summary": "Fine overall.", "problems": [{"scene": 1, "category": "other", "severity": "low", "detail": "x"}]}
        with patch.object(sd, "_call_claude", AsyncMock(return_value=(answer, None, self.usage(0.03), None))) as call:
            review = await sd.review_story({"bride": "A", "groom": "B", "events": []}, {}, [{"index": 0, "kind": "opening", "eventIndex": None, "image": "eA=="}], self.settings)
        self.assertEqual(review["verdict"], "approve")
        content = call.call_args.kwargs["messages"][0]["content"]
        self.assertEqual([c["type"] for c in content], ["text", "text", "image"])
        self.assertEqual(content[1]["text"], "Scene 1: opening")


class StoryTestSetTests(unittest.TestCase):
    def test_twenty_cases_build_through_the_real_facts_builder(self):
        from ai.story_test_set import STORY_TEST_CASES, test_case_inputs
        self.assertEqual(len(STORY_TEST_CASES), 20)
        self.assertEqual(len({c["id"] for c in STORY_TEST_CASES}), 20)
        event_counts = set()
        for case in STORY_TEST_CASES:
            built = test_case_inputs(case)
            facts = built["facts"]
            self.assertTrue(facts["bride"] and facts["groom"], case["id"])
            self.assertEqual(sum(1 for e in facts["events"] if e.get("isMain")), 1, case["id"])
            self.assertTrue(all(e.get("date") and e.get("time") for e in facts["events"]), case["id"])
            # Only the bundled UK/US sample photos, never a link of their own.
            self.assertTrue(all(p["url"].startswith("static:ai-story-samples/") for p in facts["photos"].values()), case["id"])
            event_counts.add(len(facts["events"]))
        self.assertTrue({1, 2, 3, 4, 6} <= event_counts)


class StoryTestRunTests(unittest.IsolatedAsyncioTestCase):
    async def test_run_records_each_case_and_survives_a_failure(self):
        from unittest.mock import AsyncMock, patch

        import server
        from ai import routes
        from ai.story_test_set import STORY_TEST_CASES

        db = server._InMemoryDB()
        admin = server.GoogleUser(sub="admin-1", email="admin@example.test")
        cases = STORY_TEST_CASES[:3]
        await db.ai_story_test_runs.insert_one({"_id": "run1", "created_at": "2026-12-16", "status": "running"})
        for case in cases:
            await db.ai_story_test_results.insert_one({"_id": f"run1:{case['id']}", "runId": "run1", "caseId": case["id"], "label": case["label"], "status": "queued"})

        calls = []

        async def fake_render(*, db, built, user, background, request, source, partner, extra_log):
            calls.append((source, extra_log["testCaseId"]))
            if extra_log["testCaseId"] == cases[1]["id"]:
                raise RuntimeError("designer exploded")
            job_id = f"job-{len(calls)}"

            async def finish():
                await db.renders.insert_one({"_id": job_id, "status": "done"})
            background.add_task(finish)
            await db.ai_logs.insert_one({"_id": f"log-{len(calls)}", "costUsd": 0.12, "latencyMs": 50000, "storyIssues": [],
                                         "review": {"verdict": "revise", "fixed": True, "problems": [], "summary": "Moved the art."}})
            return {"aiLogId": f"log-{len(calls)}", "jobId": job_id, "plannedBy": "ai",
                    "plan": {"concept": {"title": "T"}, "scenes": [], "duration_seconds": 22.5, "repairs": 0, "music_id": "romantic"}}

        with patch.object(routes, "_render_story", side_effect=fake_render):
            await routes._run_story_tests(db, "run1", cases, admin)

        self.assertEqual(sorted(c[1] for c in calls), sorted(c["id"] for c in cases))
        self.assertTrue(all(c[0] == "admin-test" for c in calls))
        run = await routes._serialize_story_run(db, await db.ai_story_test_runs.find_one({"_id": "run1"}), with_results=True)
        self.assertEqual(run["status"], "done")
        self.assertEqual(run["counts"]["done"], 2)
        self.assertEqual(run["counts"]["failed"], 1)
        self.assertEqual((run["costUsd"], run["fixed"], run["reviews"]["revise"]), (0.24, 2, 2))
        results = {r["caseId"]: r for r in run["results"]}
        self.assertIn("designer exploded", results[cases[1]["id"]]["error"])
        self.assertTrue(results[cases[0]["id"]]["videoUrl"].endswith(".mp4"))
        self.assertEqual([r["caseId"] for r in run["results"]], [c["id"] for c in cases])
