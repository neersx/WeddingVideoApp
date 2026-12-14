import unittest
from unittest.mock import patch

import server


class ConfettiPopRedesignMigrationTests(unittest.IsolatedAsyncioTestCase):
    async def _seed(self, doc):
        db = server._InMemoryDB()
        await db.templates.insert_one({"_id": "confetti-pop", "id": "confetti-pop", "name": "Confetti Pop", "category": "Birthday",
                                       "screens": [{"id": "x"}], "primaryCategoryId": "birthday", "facets": {"cultures": ["universal"]}, **doc})
        with patch.object(server, "db", db):
            await server.seed_default_templates()
        return await db.templates.find_one({"_id": "confetti-pop"})

    async def test_old_template_becomes_single_optional_photo(self):
        doc = await self._seed({
            "desc": "Bright birthday invitation with balloons, falling confetti, bold party typography and a playful photo stack.",
            "font": "'Outfit', sans-serif",
            "settings": {"minImages": 1, "maxImages": 6, "maxSlides": 6, "durations": [10, 20, 30], "imagesPerDuration": {"30": 6},
                         "pricing": {"default": 0, "byDuration": {"30": 2}}},
        })
        self.assertIn("Balloon Pop", doc["desc"])
        self.assertEqual(doc["font"], "'Fredoka', sans-serif")
        settings = doc["settings"]
        self.assertEqual((settings["minImages"], settings["maxImages"], settings["maxSlides"]), (0, 1, 1))
        self.assertEqual(settings["imagesPerDuration"], {"30": 1})
        # Durations and prices an admin set are kept.
        self.assertEqual(settings["durations"], [10, 20, 30])
        self.assertEqual(settings["pricing"]["byDuration"], {"30": 2})

    async def test_edited_copy_is_kept(self):
        doc = await self._seed({"desc": "Ours", "font": "serif", "settings": {"minImages": 0, "maxImages": 1, "durations": [20]}})
        self.assertEqual((doc["desc"], doc["font"], doc["settings"]["durations"]), ("Ours", "serif", [20]))

    async def test_new_install_seeds_one_photo(self):
        db = server._InMemoryDB()
        with patch.object(server, "db", db):
            await server.seed_default_templates()
        doc = await db.templates.find_one({"_id": "confetti-pop"})
        self.assertEqual((doc["settings"]["minImages"], doc["settings"]["maxImages"]), (0, 1))

    async def test_existing_birthday_form_gains_age_for_confetti_pop_only(self):
        db = server._InMemoryDB()
        await db.categories.insert_one({"_id": "birthday", "name": "Birthday", "form": {"fields": [
            {"key": "firstName", "type": "text"}, {"key": "lastName", "type": "text"}, {"key": "city", "type": "text"}]}})
        with patch.object(server, "db", db):
            await server.seed_default_categories()
            await server.seed_default_categories()  # idempotent
            await server.seed_default_templates()
        category = await db.categories.find_one({"_id": "birthday"})
        self.assertEqual([f["key"] for f in category["form"]["fields"]], ["firstName", "lastName", "age", "city"])

        async def form_keys(template_id):
            manifest = server.resolve_template_form(await db.templates.find_one({"_id": template_id}), category)
            return [f["key"] for f in manifest["steps"]["details"]["fields"]]

        self.assertIn("age", await form_keys("confetti-pop"))
        self.assertNotIn("age", await form_keys("golden-hour"))


if __name__ == "__main__":
    unittest.main()
