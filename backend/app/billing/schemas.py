from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.billing.razorpay import ORDER_ID, PAYMENT_ID, SIGNATURE


class FastReadingsView(BaseModel):
    """What one person can see about their fast readings. Derived on the server only."""

    # Buying is open: payments are enabled, configured and in test mode.
    on_sale: bool
    # Fast readings can be written right now (a paid Gemini key is configured).
    fast_reader: bool
    # Signed in with Google; guests and email-only accounts cannot buy.
    google_linked: bool
    entitled: bool
    price_paise: int
    currency: Literal["INR"] = "INR"
    # Fast readings in the last 7 days, including one being written.
    used: int = Field(ge=0)
    limit: int = Field(ge=1)
    window_days: int = 7
    # When the next fast reading frees up; only while every slot is taken.
    next_slot_at: float | None = None
    granted_at: float | None = None


class CheckoutView(BaseModel):
    """What Razorpay Checkout needs in the browser. key_id is the public key id."""

    order_id: str
    key_id: str
    amount_paise: int
    currency: Literal["INR"] = "INR"
    name: str
    description: str


class VerifyPayment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    order_id: str = Field(pattern=ORDER_ID.pattern)
    payment_id: str = Field(pattern=PAYMENT_ID.pattern)
    signature: str = Field(pattern=SIGNATURE.pattern)
