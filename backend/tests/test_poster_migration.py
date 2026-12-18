import unittest
from unittest.mock import patch

import server

BAUHAUS = {
    "_id": "poster", "id": "poster", "name": "Poster", "category": "Wedding",
    "desc": "Bauhaus-modern. Bold monogram, geometric mosaic, red/yellow accents, editorial punch.",
    "bg": "#F2EEE5", "text": "#0A0A0A", "font": "'Archivo Black', sans-serif",
    "swatch": ["#E63946", "#F4C542", "#264653", "#F2EEE5"],
    "settings": {"maxImages": 6}, "screens": [{"id": "x"}], "primaryCategoryId": "wedding",
}


class PosterRedesignMigrationTests(unittest.IsolatedAsyncioTestCase):
    async def seeded(self, **changes):
        db = server._InMemoryDB()
        await db.templates.insert_one({**BAUHAUS, **changes})
        with patch.object(server, "db", db):
            await server.seed_default_templates()
        return await db.templates.find_one({"_id": "poster"})

    async def test_unedited_bauhaus_poster_becomes_film_poster(self):
        doc = await self.seeded()
        self.assertIn("film poster", doc["desc"])
        self.assertEqual((doc["bg"], doc["text"]), ("#B3202A", "#F6EBD8"))
        self.assertEqual(doc["font"], "'Instrument Serif', serif")
        self.assertNotIn("#F4C542", doc["swatch"])

    async def test_admin_edits_are_kept(self):
        doc = await self.seeded(desc="My own copy", bg="#123456")
        self.assertEqual((doc["desc"], doc["bg"]), ("My own copy", "#123456"))


if __name__ == "__main__":
    unittest.main()
