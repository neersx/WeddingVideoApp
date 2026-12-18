import unittest
from unittest.mock import patch

import server


class PaperSuiteTemplateTests(unittest.IsolatedAsyncioTestCase):
    async def test_seeded_for_us_weddings_without_replacing_anything(self):
        db = server._InMemoryDB()
        with patch.object(server, "db", db):
            await server.seed_default_templates()
            defaults = await server.load_create_flow_defaults()
        suite = server._serialize_template(await db.templates.find_one({"_id": "paper-suite"}))
        self.assertEqual((suite["name"], suite["category"], suite["isActive"]), ("Paper Suite", "Wedding", True))
        self.assertEqual(suite["facets"]["cultures"], ["us"])
        self.assertEqual((suite["settings"]["minImages"], suite["settings"]["maxImages"]), (0, 5))
        self.assertEqual((await db.templates.find_one({"_id": "showcase"}))["name"], "Showcase")
        self.assertEqual(defaults["wedding"]["us"], "circle-the-date")


if __name__ == "__main__":
    unittest.main()
