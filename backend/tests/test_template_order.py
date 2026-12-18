import unittest
from unittest.mock import patch

from fastapi import HTTPException

import server


class TemplateOrderTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = server._InMemoryDB()
        for i, order in (("a", 5), ("b", 50), ("c", 1), ("other", 7)):
            await self.db.templates.insert_one({"_id": i, "id": i, "name": i, "sortOrder": order})
        self.patcher = patch.object(server, "db", self.db)
        self.patcher.start()

    async def asyncTearDown(self):
        self.patcher.stop()

    async def order(self, i):
        return (await self.db.templates.find_one({"_id": i}))["sortOrder"]

    async def test_sets_sequence_and_leaves_others(self):
        out = await server.admin_set_template_order(server.TemplateOrderRequest(ids=["b", "c", "a", "b"]), _=None)
        self.assertEqual([row["id"] for row in out["order"]], ["b", "c", "a"])
        self.assertEqual([await self.order(i) for i in ("b", "c", "a")], [10, 20, 30])
        self.assertEqual(await self.order("other"), 7)

    async def test_rejects_empty_and_unknown(self):
        with self.assertRaises(HTTPException) as empty:
            await server.admin_set_template_order(server.TemplateOrderRequest(ids=[" "]), _=None)
        self.assertEqual(empty.exception.status_code, 400)
        with self.assertRaises(HTTPException) as unknown:
            await server.admin_set_template_order(server.TemplateOrderRequest(ids=["a", "nope"]), _=None)
        self.assertEqual(unknown.exception.status_code, 404)
        self.assertEqual(await self.order("a"), 5)


if __name__ == "__main__":
    unittest.main()
