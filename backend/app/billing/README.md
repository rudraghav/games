# Billing: fast Tarot readings

A one-time lifetime pass (`tarot_fast_lifetime`, ₹5,000 by default) that lets a
person's Tarot readings use a separate, billed Gemini project, for up to 10 readings
in any rolling 7 days. Plan, costs and owner decisions: `docs/TAROT_PAID_TIER_PLAN.md`.

**State, 29 November 2026: test mode only.** `razorpay.configured()` is true only
when `PAYMENTS_ENABLED=true` and the key id starts with `rzp_test_`; a live key keeps
checkout closed. Every payment row is stored with `mode="test"`. Live payments need a
reviewed change and the owner's approval.

## Layout

| File | Owns |
| --- | --- |
| `razorpay.py` | Pure signature checks and the two Razorpay HTTP calls (create order, fetch payment). |
| `repository.py` | SQL for `payments`, `payment_events`, `entitlements`, `tarot_fast_readings`. |
| `service.py` | `BillingService` (status, checkout, verify, webhook, one idempotent fulfilment) and `FastReadingSlots` (reserve, finish, release inside the Tarot reading's transaction). |
| `router.py` | `GET /v1/billing/tarot-fast`, `POST …/checkout`, `POST …/verify`, `POST /v1/billing/razorpay/webhook`. |

Migration `9d3f61b2c8a4` creates the four tables with RLS on and no grants, like every
Games table. Its downgrade drops them only while they are empty.

## Rules

- **Server-owned entitlement.** Granted only from a payment our server confirmed:
  the checkout signature (HMAC-SHA256 of *our stored* `order_id|payment_id` with the
  key secret) followed by fetching the payment from Razorpay, or a signed webhook
  (HMAC-SHA256 of the raw body with the webhook secret). The payment must be
  `captured`, for this order, for the stored amount in INR.
- **Google only.** Checkout requires `Identity.google_linked`: not anonymous and
  `google` in Supabase's server-owned `app_metadata.providers`.
- **Idempotent.** Webhook event ids (`x-razorpay-event-id`) are recorded in the same
  transaction that applies them. Fulfilment locks the profile and then the payment;
  a payment already `paid`, `duplicate` or `refunded` is left alone. A second paid
  checkout for someone who already holds the pass is kept as `duplicate` for the
  owner to refund.
- **Refunds.** The owner refunds in the Razorpay dashboard. A full `refund.processed`
  revokes the pass; a partial refund keeps it.
- **Rolling quota.** A slot counts while `used` within 7 days, or `reserved` within
  the 180-second reading lease. `reserve` locks the profile row, so two tabs cannot
  both take the last slot. A failed reading, or one the standard reader wrote after
  the paid routes failed, releases its slot. A retry of the same spread reuses it.
- **Spend guard.** Paid attempts reserve `tarot-provider-daily-budget:paid`
  (`TAROT_PAID_DAILY_LIMIT`, default 300 a UTC day); when it is spent the reading
  continues on the standard path.
- **Logs** carry event names and our payment ids only: never names, emails, card or
  UPI details, signatures or keys.

## Configuration (names only)

`GEMINI_PAID_API_KEY`, `TAROT_PAID_MODEL`, `TAROT_PAID_FALLBACK_MODEL`,
`TAROT_PAID_WEEKLY_LIMIT`, `TAROT_PAID_DAILY_LIMIT`, `PAYMENTS_ENABLED`,
`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`,
`TAROT_FAST_PRICE_PAISE`. Payment keys live in the ignored `.env.payments.local`;
the paid Gemini key in `.env.ai.local`. `scripts/cloud_preview.py configure` does not
push any of them, so no hosted environment can take payments from this change.

## Webhook ingress

Razorpay posts to the web app's `/api/razorpay-webhook`, which forwards the raw bytes
and the two Razorpay headers to the backend and nothing else; it is not behind the
player-session proxy. Razorpay test mode refuses localhost and tunnel URLs, so local
proof uses signed synthetic bodies (`tests/test_billing_rooms.py`).

## Tests

`tests/test_billing.py` (signatures, test-key gate, provider claims),
`tests/test_fast_reading_routes.py` (model routing with mock transports) and
`tests/test_billing_rooms.py` (entitlement, webhooks, refunds, rolling quota and the
two-tab race, against a disposable local database). No test reaches Razorpay or Gemini.
