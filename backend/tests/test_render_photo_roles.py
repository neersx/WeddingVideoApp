import unittest
from unittest.mock import AsyncMock, patch

from fastapi import BackgroundTasks, HTTPException, Request

import server


class RenderPhotoRoleTests(unittest.IsolatedAsyncioTestCase):
    async def test_marigold_accepts_couple_names_with_photo_tags(self):
        db = server._InMemoryDB()
        template = next(t for t in server.DEFAULT_TEMPLATE_DOCUMENTS if t["_id"] == "marigold")
        category = next(c for c in server.DEFAULT_CATEGORY_DOCUMENTS if c["_id"] == "wedding")
        await db.templates.insert_one(template)
        await db.categories.insert_one(category)
        user = server.GoogleUser(sub="test-user", email="render@example.test")
        request = Request({"type": "http", "method": "POST", "path": "/api/renders", "headers": []})
        photo = "/api/uploads/bride.jpg"

        with patch.object(server, "db", db), patch.object(server, "find_music_track", AsyncMock(return_value={"id": "test"})):
            background = BackgroundTasks()
            result = await server._create_render(
                server.RenderRequest(couple={"partnerOne": "Richa", "partnerTwo": "Neeraj"},
                                     photos=[photo], fields={"namedPhotos": [{"imageUrl": photo, "role": "bride"}]},
                                     preview=True),  # 30s is a paid length; a watermarked preview needs no credits
                background, request, user, skip_human_check=True,
            )
            self.assertEqual(result["status"], "queued")
            payload = background.tasks[0].args[1]
            self.assertEqual(payload["couple"]["partnerOne"], "Richa")
            self.assertEqual(payload["fields"]["partnerTwo"], "Neeraj")
            self.assertEqual(payload["fields"]["namedPhotos"], [
                {"imageUrl": payload["photos"][0], "role": "bride"},
            ])

            with self.assertRaises(HTTPException) as error:
                await server._create_render(
                    server.RenderRequest(couple={"partnerOne": "", "partnerTwo": "Neeraj"},
                                         photos=[photo], fields={"namedPhotos": [{"imageUrl": photo, "role": "bride"}]},
                                         preview=True),
                    BackgroundTasks(), request, user, skip_human_check=True,
                )
            self.assertEqual(error.exception.detail, "'Partner 1' is required")
