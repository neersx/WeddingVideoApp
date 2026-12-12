from pydantic import BaseModel, Field, field_validator
from typing import Dict, Optional


class WalletOut(BaseModel):
    userId: str
    balance: int
    currency: str = "CREDITS"
    updated_at: Optional[str] = None


class WalletTransactionOut(BaseModel):
    id: str
    type: str
    amount: int
    balanceAfter: int
    status: str
    refType: str
    refId: str
    created_at: str


class AdminWalletAdjustRequest(BaseModel):
    userId: str
    amount: int = Field(ge=-10000, le=10000)  # signed: positive to grant, negative to deduct
    reason: str = Field(min_length=3, max_length=200)

    @field_validator("amount")
    @classmethod
    def _not_zero(cls, value):
        if value == 0:
            raise ValueError("amount must not be zero")
        return value

    @field_validator("reason")
    @classmethod
    def _reason_has_text(cls, value):
        value = value.strip()
        if len(value) < 3:
            raise ValueError("reason must be at least 3 characters")
        return value


class TopupRequest(BaseModel):
    packId: str
    currency: str = "INR"


class VerifyPaymentRequest(BaseModel):
    paymentId: str
    razorpayPaymentId: str
    razorpayOrderId: str
    razorpaySignature: str


class AdminCreditPackRequest(BaseModel):
    name: str = Field(min_length=1)
    credits: int
    bonusCredits: int = 0
    prices: Dict[str, int]  # currency -> minor units, e.g. {"INR": 10000, "USD": 200}
    isActive: bool = True
    sortOrder: int = 100
