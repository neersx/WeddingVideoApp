import unittest
from unittest.mock import patch

import server


class RoyalPalaceRedesignMigrationTests(unittest.IsolatedAsyncioTestCase):
    async def test_unedited_emerald_royal_palace_becomes_pink_city_hindu(self):
        db = server._InMemoryDB()
        await db.templates.insert_one({
            "_id": "royal-palace", "id": "royal-palace", "name": "Royal Palace", "category": "Wedding",
            "desc": "Carved emerald-and-gold palace doors open on the beat onto a palace at dusk: gold-foil names, photos in arched windows, one arch per event and fireworks.",
            "bg": "#0D3028", "text": "#FFF4D6", "font": "'Cormorant Garamond', serif",
            "swatch": ["#0D3028", "#741E35", "#D6B56D", "#FFF4D6"],
            "facets": {"cultures": ["indian", "muslim"], "occasions": ["wedding"]},
            "settings": {"maxImages": 3}, "screens": [{"id": "x"}], "primaryCategoryId": "wedding",
        })
        with patch.object(server, "db", db):
            await server.seed_default_templates()
        doc = await db.templates.find_one({"_id": "royal-palace"})
        self.assertEqual(doc["bg"], "#E39880")
        self.assertIn("Pink City", doc["desc"])
        self.assertEqual(doc["facets"]["cultures"], ["indian"])
        self.assertEqual(doc["facets"]["occasions"], ["wedding"])

    async def test_admin_edits_are_kept(self):
        db = server._InMemoryDB()
        await db.templates.insert_one({
            "_id": "royal-palace", "id": "royal-palace", "name": "Royal Palace", "category": "Wedding",
            "desc": "My own copy", "bg": "#123456", "facets": {"cultures": ["muslim"]},
            "settings": {"maxImages": 3}, "screens": [{"id": "x"}], "primaryCategoryId": "wedding",
        })
        with patch.object(server, "db", db):
            await server.seed_default_templates()
        doc = await db.templates.find_one({"_id": "royal-palace"})
        self.assertEqual((doc["desc"], doc["bg"], doc["facets"]["cultures"]), ("My own copy", "#123456", ["muslim"]))

    async def test_muslim_visitors_default_to_emerald_nikah(self):
        db = server._InMemoryDB()
        with patch.object(server, "db", db):
            defaults = await server.load_create_flow_defaults()
        self.assertEqual(defaults["wedding"]["muslim"], "dreamwedds-emerald-nikah")
        self.assertEqual(defaults["wedding"]["default"], "royal-palace")


if __name__ == "__main__":
    unittest.main()
