import unittest
from unittest.mock import patch

import server


class CircleTheDateRedesignMigrationTests(unittest.IsolatedAsyncioTestCase):
    async def _seed(self, doc):
        db = server._InMemoryDB()
        await db.templates.insert_one({"_id": "circle-the-date", "id": "circle-the-date", "name": "Circle the Date", "category": "Wedding",
                                       "screens": [{"id": "x"}], "primaryCategoryId": "wedding", "facets": {"cultures": ["us"]}, **doc})
        with patch.object(server, "db", db):
            await server.seed_default_templates()
        return await db.templates.find_one({"_id": "circle-the-date"})

    async def test_unedited_template_gets_newspaper_look_and_optional_photos(self):
        doc = await self._seed({
            "desc": "Save-the-date: the wedding month builds in, the date is circled by hand, then bold editorial type lands on the beat.",
            "bg": "#FBF7F0", "text": "#2B2420", "style": "Editorial Save the Date", "swatch": ["#FBF7F0", "#E9C3C0", "#C8323C", "#2B2420"],
            "settings": {"minImages": 0, "maxImages": 1, "durations": [15, 20, 30], "usesPhotos": False, "pricing": {"default": 0, "byDuration": {}}},
        })
        self.assertIn("The Wedding Times", doc["desc"])
        self.assertEqual((doc["bg"], doc["style"]), ("#F2ECDF", "Newspaper Save the Date"))
        self.assertNotIn("usesPhotos", doc["settings"])
        self.assertEqual(doc["settings"]["maxImages"], 2)
        self.assertEqual(doc["settings"]["durations"], [15, 20, 30])

    async def test_admin_choices_are_kept(self):
        doc = await self._seed({"desc": "Ours", "bg": "#000000", "settings": {"maxImages": 1, "durations": [15]}})
        self.assertEqual((doc["desc"], doc["bg"], doc["settings"]["maxImages"]), ("Ours", "#000000", 1))


if __name__ == "__main__":
    unittest.main()
