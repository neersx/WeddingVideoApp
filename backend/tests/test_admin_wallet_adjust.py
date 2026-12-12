"""Admin credit adjustments: the reason is stored, a debit can't take a balance
below zero, unknown users are rejected, and the users list shows balances."""
import unittest
from unittest.mock import patch

from fastapi import HTTPException

import server
from billing import routes, wallet
from billing.db import set_db
from billing.models import AdminWalletAdjustRequest


class AdminWalletAdjustTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = server._InMemoryDB()
        await self.db.users.insert_one({"_id": "u1", "email": "u1@example.test", "name": "U One"})
        set_db(self.db)
        p = patch.object(server, "db", self.db)
        p.start()
        self.addCleanup(p.stop)
        self.admin = server.GoogleUser(sub="admin-1", email="admin@example.test")

    async def adjust(self, amount, reason="Support goodwill", user="u1"):
        return await routes.admin_adjust_wallet(AdminWalletAdjustRequest(userId=user, amount=amount, reason=reason), self.admin)

    async def test_grant_stores_reason_and_admin(self):
        result = await self.adjust(50)
        self.assertEqual(result["balance"], 50)
        self.assertEqual(result["transaction"]["note"], "Support goodwill")
        txns = await wallet.list_transactions(self.db, "u1")
        self.assertEqual((txns[0]["type"], txns[0]["refId"], txns[0]["note"]), ("admin", "admin-1", "Support goodwill"))

    async def test_debit_cannot_go_below_zero(self):
        await self.adjust(30)
        with self.assertRaises(HTTPException) as ctx:
            await self.adjust(-40, "Refund reversal")
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertEqual((await wallet.get_wallet(self.db, "u1"))["balance"], 30)
        self.assertEqual((await self.adjust(-30, "Refund reversal"))["balance"], 0)

    async def test_unknown_user_is_404(self):
        with self.assertRaises(HTTPException) as ctx:
            await self.adjust(10, user="nobody")
        self.assertEqual(ctx.exception.status_code, 404)
        self.assertIsNone(await self.db.wallets.find_one({"_id": "nobody"}))

    def test_request_validation(self):
        for bad in ({"amount": 0}, {"amount": 10001}, {"amount": 5, "reason": " "}, {"amount": 5, "reason": "x"}):
            with self.assertRaises(ValueError):
                AdminWalletAdjustRequest(**{"userId": "u1", "reason": "Valid reason", **bad})

    async def test_users_list_has_balance_and_history(self):
        await self.adjust(25)
        users = await server.admin_users(self.admin)
        self.assertEqual(users[0]["balance"], 25)
        history = await routes.admin_wallet_transactions("u1", self.admin)
        self.assertEqual((history["balance"], history["transactions"][0]["note"]), (25, "Support goodwill"))


if __name__ == "__main__":
    unittest.main()
