import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException, UploadFile

import server


def _upload(name, data=b"x" * 64):
    return UploadFile(filename=name, file=io.BytesIO(data))


class TemplateDemoTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = server._InMemoryDB()
        await self.db.templates.insert_one({"_id": "t1", "id": "t1", "name": "T1", "isActive": True})
        await self.db.templates.insert_one({"_id": "t2", "id": "t2", "name": "T2", "isActive": False})
        self.patches = [
            patch.object(server, "db", self.db),
            patch.object(server, "TEMPLATE_DEMOS_DIR", Path(self.tmp.name)),
            patch.object(server, "_extract_demo_poster", self._no_poster),
        ]
        for p in self.patches:
            p.start()

    async def _no_poster(self, *_):
        return False

    async def asyncTearDown(self):
        for p in self.patches:
            p.stop()
        self.tmp.cleanup()

    async def test_upload_serves_and_clears(self):
        out = await server.admin_set_template_demo("t1", file=_upload("a.webm"), poster=_upload("p.webp"), videoUrl="", posterUrl="", _=None)
        demo = out["demo"]
        self.assertTrue(demo["video"].startswith("/api/template-demos/t1."))
        self.assertTrue(demo["poster"].endswith(".webp"))
        self.assertEqual(len(list(Path(self.tmp.name).iterdir())), 2)
        self.assertEqual(set((await server.list_template_demos()).keys()), {"t1"})
        await server.get_template_demo_file(Path(demo["video"]).name)

        out = await server.admin_clear_template_demo("t1", _=None)
        self.assertIsNone(out["demo"])
        self.assertEqual(list(Path(self.tmp.name).iterdir()), [])
        self.assertEqual(await server.list_template_demos(), {})

    async def test_url_demo_and_validation(self):
        out = await server.admin_set_template_demo("t1", file=None, poster=None, videoUrl="https://cdn.example/v.mp4", posterUrl="", _=None)
        self.assertEqual(out["demo"]["video"], "https://cdn.example/v.mp4")
        for kwargs in (
            dict(file=None, videoUrl=""),
            dict(file=_upload("a.webm"), videoUrl="https://x/y.mp4"),
            dict(file=_upload("a.mov"), videoUrl=""),
            dict(file=None, videoUrl="http://insecure/v.mp4"),
        ):
            with self.assertRaises(HTTPException) as ctx:
                await server.admin_set_template_demo("t1", poster=None, posterUrl="", _=None, **kwargs)
            self.assertEqual(ctx.exception.status_code, 400)
        with self.assertRaises(HTTPException) as ctx:
            await server.admin_set_template_demo("nope", file=None, poster=None, videoUrl="https://x/v.mp4", posterUrl="", _=None)
        self.assertEqual(ctx.exception.status_code, 404)

    async def test_replacing_upload_removes_old_files(self):
        await server.admin_set_template_demo("t1", file=_upload("a.webm", b"one"), poster=None, videoUrl="", posterUrl="", _=None)
        await server.admin_set_template_demo("t1", file=_upload("a.webm", b"two"), poster=None, videoUrl="", posterUrl="", _=None)
        self.assertEqual(len(list(Path(self.tmp.name).iterdir())), 1)
        # Re-uploading identical bytes must not delete its own file.
        await server.admin_set_template_demo("t1", file=_upload("a.webm", b"two"), poster=None, videoUrl="", posterUrl="", _=None)
        self.assertEqual(len(list(Path(self.tmp.name).iterdir())), 1)


if __name__ == "__main__":
    unittest.main()
