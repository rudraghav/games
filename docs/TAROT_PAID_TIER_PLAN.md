# Paid Tarot tier: plan, costs and owner decisions

**Parked by the owner, 29 November 2026** ("we wont have paid tier right now").
Nothing went live and nothing was charged; the test-mode build below stays on this
branch only (commit 3d9fc08), unmerged and undeployed.

Status, 29 November 2026: **built in test mode on branch `tarot-paid-tier`, local
only.** No provider account, billing setting, real key or deployment has changed,
and checkout opens only on Razorpay `rzp_test_` keys. See section 10.

### Owner decisions (29 November 2026)

| Question | Answer |
| --- | --- |
| Quota window | **Rolling 7 days** (not the calendar week recommended in 5.2) |
| Paid reader | **Hydrogen Standard**, paid Flash-Lite fallback, then the standard reader |
| Who can buy | **Google-linked accounts only** |
| Google project | **New paid project**; free readings stay on `games-development-513310` |
| Everything else in section 8 | Open. The build uses the recommended defaults: free users unchanged, the standard reader at the cap, ₹5,000 from `TAROT_FAST_PRICE_PAISE`. Terms, refund policy, GST and "lifetime" wording are still the owner's to decide before any live payment. |

## 1. The request

A person pays **₹5,000 once** for lifetime access. Access unlocks **faster Gemini
models** for Tarot readings, capped at **10 readings per week per paying person**.
The owner also asked to "enable it on our Gemini account and load up some money".
That step is the owner's: the assistant must not enter payment details or buy
credit. Section 7 lists the exact console steps.

## 2. How readings work today (from the code)

| Part | Today | Where |
| --- | --- | --- |
| Providers | Gemini, Groq and Cloudflare. Order comes from `TAROT_PROVIDER_ORDER`. The code default is Groq → Gemini → Cloudflare; the 18 Nov release record says production ran Gemini → Cloudflare → Groq. The live production value was not re-read for this plan. | `backend/app/settings.py`, `reading.py` `configured_providers` |
| Gemini model | `TAROT_MODEL`. Code default `gemini-4-hydrogen`; the local `.env.ai.local` sets `gemini-3.5-flash-lite`, and `scripts/cloud_preview.py configure` copies that value to production. | `settings.py`, `cloud_preview.py` |
| Gemini call | `POST /v1beta/interactions`, structured schema, `thinking_level: low`, `max_output_tokens: 8192`, `store: false`, 90 s cap per attempt | `reading.py` `build_reading_request`, `generate_reading` |
| Keys (names only) | `GEMINI_API_KEY`, `GROQ_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` in the ignored `.env.ai.local` | `settings.py` |
| Gemini tier | **Free tier** on Google Cloud project `games-development-513310`; `TAROT_API_TIER=free` makes the question form show the free-tier notice. Google may use free-tier content to improve its products. | `docs/GOOGLE_SIGN_IN.md`, Tarot README |
| Limits | 10 reading starts per player per hour (`rate(actor:tarot-reading, 3600)`); 100 provider attempts per UTC day for the whole app (`TAROT_DAILY_LIMIT`). Failed attempts count. Up to 3 attempts per reading in 105 s. | `rooms/service.py` `reading` |
| Cost logging | `games.ai` logger. Gemini attempts log model, input, cached, output, thought and generated token counts, prompt version and attempt; other providers log their usage block. Questions and reading text are never logged. | `ai_logging.py`, `reading.py` `_log_usage` |
| Measured speed | `gemini-3.5-flash-lite`: 3.2–7.1 s without a chart, 5.7–13.0 s with one. Groq Qwen 2.0–3.9 s. Cloudflare 21–50 s. | `docs/evidence/tarot-contextual-2026-11-21/README.md` |
| Request size | 7,966–15,015 characters; hard ceiling 16,000 | same |
| Identity | Supabase JWT. `Identity.anonymous` comes from the `is_anonymous` claim. Guests are anonymous; Google or email accounts are not. | `backend/app/auth.py` |
| Profile | `games.profiles` holds name, avatar, username and `cosmetics` (written only by the rewards service). Rewards are recomputed from matches, never stored except redemptions. | `models.py`, `rooms/progress.py` |
| Schema head | Alembic `5b8e2d0c41f7` (member adult confirmation) | `backend/alembic/versions` |

## 3. Gemini models and prices (official, read 29 Nov 2026)

Source: Google AI Studio pricing and models pages
(`ai.google.dev/gemini-api/docs/pricing` and `/models`, which now redirect to
`aistudio.google.com/docs/…`). Prices are USD per million tokens, Standard paid
tier. Thinking tokens are billed as output.

| Model | Input | Output | Free tier | What Google says |
| --- | --- | --- | --- | --- |
| `gemini-3.5-flash-lite` (today) | $0.30 | $2.50 | yes | "Our fastest, most cost-effective 3.5 model" |
| `gemini-4-hydrogen` | $1.50 | $7.50 | yes | Gemini 4 with "speed and efficiency for everyday" work |
| `gemini-4-hydrogen`, Priority | $2.70 | $13.50 | no | Priority inference; default rate limits 0.3× standard |
| `gemini-3.8-flash` | $0.75 → **$1.50 from 1 Jan 2027** | $3.75 → **$7.50** | yes | previous-generation Flash |

Other facts that shape the design:

- **Paid tier content is not used to improve Google's products**; free tier content is.
- Google publishes **no latency numbers**. Flash-Lite is the model it calls fastest.
  "Faster" for paying readers therefore comes from three things: a paid key that
  is not shared with free traffic (no free-tier 429s or overload fallbacks to the
  slow Cloudflare path), optional Priority inference, and no fall-through to
  Groq or Cloudflare. Hydrogen is the quality upgrade. **Its speed in this app
  has never been measured** — section 5 starts with a bounded measurement.
- Billing is per Cloud project. Linking billing moves that **whole project** to the
  paid tier, so every reading on that key becomes billed.
- Tier 1 (billing linked) has a $250/month billing-account cap and a $10 per
  10-minute spend window. Prepaid credit: minimum $5, maximum $5,000, expires
  after 12 months, non-refundable. At $0 every key on the billing account
  returns HTTP 402. Google Cloud welcome credits cannot pay for Gemini API use.
- Failed requests (HTTP 4xx/5xx) are not billed. A reading that comes back but
  fails our validator **is** billed, and the next attempt is billed again.
- Not stated on the pages read: INR billing and GST on Google's invoice (see
  decision 10).

## 4. Cost per reading and per paying person

Assumptions, labelled because nothing in this app has measured Hydrogen yet:
about **4,500 input tokens** per attempt (8–15k characters of JSON), about **3,500
generated tokens** (visible reading plus low thinking), worst case **3 billed
attempts at the full 8,192-token cap**. **₹88 per US$** and **18% GST** on Google's
bill are assumptions for the owner to replace with the actual invoice.

| Paid reader | Typical reading | Worst-case reading | At cap all year (520) typical | At cap all year worst case |
| --- | --- | --- | --- | --- |
| Flash-Lite, paid key | $0.010 ≈ ₹1.05 | $0.066 ≈ ₹6.8 | ≈ ₹550 | ≈ ₹3,560 |
| **Hydrogen, Standard** | $0.033 ≈ ₹3.4 | $0.207 ≈ ₹21.5 | ≈ ₹1,780 | ≈ ₹11,160 |
| Hydrogen, Priority | $0.059 ≈ ₹6.2 | $0.372 ≈ ₹38.7 | ≈ ₹3,210 | ≈ ₹20,100 |

Against the price:

- Razorpay keeps 2% plus 18% GST on that fee: **₹118**. Net **₹4,882** per sale.
- If the owner is GST-registered and ₹5,000 includes 18% GST, GST is ₹763 and net
  is **≈ ₹4,119**.
- A person who uses all 10 Hydrogen readings every week costs about **₹1,780 a
  year**, so one sale covers about **2.3–2.7 years** of maximum use. A typical
  person reading twice a week costs about ₹360 a year. The worst case (every
  reading retried three times at the cap) is a ceiling, not an expectation;
  the logs already record every attempt's tokens, so real cost per reading can be
  read off after the first week.
- "Lifetime" has no end date, so the price buys roughly 2–3 years of a heavy user
  at today's prices and indefinitely for light users. That is why the meaning of
  lifetime and the right to change models are owner decisions (section 8).

## 5. Design

### 5.1 Entitlement (server-side, never trusted from the client)

One reviewed Alembic migration after `5b8e2d0c41f7` adds three private tables in
the `games` schema, added to `cloud_preview.py`'s reviewed RLS/grants list:

- `entitlements` — `profile_id` (FK profiles), `product` (`tarot_fast_lifetime`),
  `status` (`active` / `revoked`), `granted_at`, `revoked_at`, `payment_id`.
  Primary key `(profile_id, product)`. Written only by the billing service.
- `payments` — our `id`, `profile_id`, `provider` (`razorpay`), `mode`
  (`test` / `live`), unique `order_id`, unique nullable `provider_payment_id`,
  `amount_paise`, `currency`, `status` (`created` / `paid` / `failed` /
  `refunded`), timestamps.
- `payment_events` — `event_id` primary key (Razorpay's `x-razorpay-event-id`),
  `type`, `received_at`, SHA-256 of the body. No card or personal data stored.

The client only ever sees a derived view on `/me`: `fast_readings: {entitled,
used_this_week, limit, resets_at}`. Wire types come from OpenAPI as usual.

### 5.2 Weekly quota

- **Recommendation: calendar week in India time, resetting Monday 00:00 IST.**
  It gives a message people understand ("7 of 10 left · resets Monday"). A
  rolling 7 days is fairer against bursts at the week boundary (up to 20 in two
  days) but harder to explain; annual maximum is the same 520 either way.
- A ledger table `tarot_fast_readings` — `match_id` primary key, `profile_id`,
  `week_start`, `status` (`reserved` / `used` / `released`), `model`.
  The Tarot service reserves a slot inside the transaction that starts the
  reading, holding a row lock on the entitlement so two tabs cannot both take the
  10th slot. Success marks it `used`. Failure releases it. Retries inside one
  reading never take a second slot; a reading that already has a slot keeps it.
- **At the cap the reading still happens** on the standard reader (today's free
  path), with one line saying so. Nobody is blocked.
- **Free users: unchanged** (standard reader, 10 starts an hour, the 100-attempt
  daily app budget). Whether free users also get a daily cap is decision 5.
- A separate app-wide guard, `TAROT_PAID_DAILY_LIMIT`, reserves every paid
  attempt like `TAROT_DAILY_LIMIT` does today, so a bug cannot drain the credit.

### 5.3 Model routing

- The route is chosen **by the server** from the entitlement and the reserved slot,
  then passed into `generate_reading` as a reader tier. The paid key is never
  reachable from a request that holds no slot.
- New settings (names only): `GEMINI_PAID_API_KEY`, `TAROT_PAID_MODEL`,
  `TAROT_PAID_FALLBACK_MODEL`, `TAROT_PAID_SERVICE_TIER` (`standard` / `priority`),
  `TAROT_PAID_WEEKLY_LIMIT=10`, `TAROT_PAID_DAILY_LIMIT`.
- **Provisional choice:** `gemini-4-hydrogen` Standard first, paid
  `gemini-3.5-flash-lite` second, both on the paid key; no Groq or Cloudflare.
  If both paid attempts fail on quota, payment (402) or cap, the reading falls
  back to the standard reader and the slot is released.
- **First implementation step is a measurement**, not a choice from the docs:
  six fixed synthetic questions (ordinary, Fun, Western, Vedic, Both, blank) ×
  three readers (Flash-Lite paid, Hydrogen Standard, Hydrogen Priority), at
  most 30 requests, at most about $2. Pick the reader by median and slowest
  complete-reading time plus editorial review, as the free-provider evaluation
  did. The exact Priority request field must be confirmed in Google's docs
  before that run.
- The free-tier notice becomes per reading: `api_tier` is `paid` for a paid
  reading and keeps today's value otherwise. The Tarot README and the question
  form must say which reader wrote each reading.

### 5.4 Payment provider: Razorpay

| | Razorpay | Stripe India |
| --- | --- | --- |
| Fee | 2% on all domestic methods (cards, UPI, netbanking, wallets) + 18% GST on the fee; no setup, annual or refund fee | 2% Indian Visa/Mastercard; UPI not listed on the pricing page |
| Onboarding | Self-serve. Registered or unregistered (individual with PAN, Aadhaar/CKYC, bank account). Test keys need no website. | Pages show "Invitation only" / "Request an invite" for Indian payments |
| Fit | Built for INR and UPI | Uncertain availability |

**Recommendation: Razorpay**, Orders API + Standard Checkout.

1. **Checkout.** `POST /api/billing/tarot-fast/orders` (signed-in, non-guest,
   not already entitled) creates a Razorpay order of `500000` paise INR with our
   payment id as `receipt`, stores a `payments` row, and returns the order id and
   public key id. An open order for the same person is reused. The page opens
   `checkout.razorpay.com/v1/checkout.js` with that order.
2. **Client confirmation.** The checkout handler posts `payment_id` and
   `signature` to `/api/billing/tarot-fast/verify`. The server computes
   HMAC-SHA256 of `stored_order_id + "|" + payment_id` with the key secret,
   compares in constant time, then fetches the payment from Razorpay and checks it
   is captured, for this order, for ₹5,000 INR, in the configured mode.
3. **Webhook.** `POST /api/billing/razorpay/webhook` checks `X-Razorpay-Signature`
   = HMAC-SHA256 of the **raw body** with the webhook secret, records
   `x-razorpay-event-id` (delivery is at-least-once and unordered), handles
   `order.paid` / `payment.captured` (grant), `payment.failed` (mark), and the
   refund event (revoke; exact event name confirmed in the dashboard), and
   answers 2xx within 5 seconds. Razorpay retries for 24 hours.
4. **Idempotent fulfilment.** Both paths call one function: lock the `payments`
   row by order id; if already `paid`, return; otherwise mark paid and upsert the
   entitlement, in one transaction. Unique order and payment ids make a double
   grant impossible.
5. **Refunds.** The owner refunds from the Razorpay dashboard; the refund webhook
   revokes the entitlement and releases nothing else. Normal refunds take 5–7
   working days and are impossible after 6 months; Razorpay keeps its ₹118 fee.
6. **Auto-capture** on in the dashboard, so no payment is left uncaptured and
   auto-refunded.
7. **Hosting.** Only the Next frontend has public ingress and its proxy requires a
   player session. The webhook needs one narrow pass-through that forwards the raw
   body and the two Razorpay headers unchanged, with no player auth. Razorpay
   test mode rejects localhost and tunnel URLs, and Games previews sit behind
   Vercel Authentication, so local tests sign synthetic webhook bodies with a
   test secret; a real test-mode webhook needs a reachable preview (decision 12).
8. **Gate.** `PAYMENTS_ENABLED=false` and `PAYMENTS_MODE=test` by default. Live
   keys and production enablement wait for the owner's approval.

Code follows the house layout: `backend/app/billing/` with router, service,
repository, a pure `razorpay.py` (signatures, amount checks) and schemas;
`apps/web/src/features/billing/` for the UI, sharing `@games/ui` primitives.
Payment keys go in a new ignored `.env.payments.local` added to the settings
file list.

### 5.5 Guests

Buying requires a signed-in account, so access survives device changes. A
guest sees "Sign in with Google to buy", which uses the existing Continue with
Google flow; linking keeps the same player id, so nothing is lost. The server
refuses an order when `Identity.anonymous` is true. Whether email accounts may
also buy, or only Google, is decision 9 (Google-only means checking the
`app_metadata.providers` claim).

### 5.6 Where people see it

- **Profile → Account**: one "Fast readings" panel. Guest: price, what it does, and
  Sign in with Google. Signed in: "₹5,000 once" and Buy. Owner of it: "Lifetime
  fast readings · 7 of 10 left this week · resets Monday 1 Dec", plus the receipt
  date. After checkout it shows "Confirming payment…" until `/me` reports the
  entitlement.
- **Tarot question form**, beside the existing provider notice: one line for
  owners ("Fast reading · 7 of 10 left this week"). At the cap: "This week's fast
  readings are used, so this one uses the standard reader. Fast readings return
  Monday." Non-owners get no new chip; at most a quiet "Faster readings" link to
  the profile panel.
- **Saved reading**: which reader wrote it, so the paid/free privacy notice stays
  honest.

### 5.7 Tests (test mode only)

- Quota: 10th slot granted, 11th falls back; two parallel starts at 9 used grant
  one; failure releases the slot; retry within a reading reuses it; IST Monday
  boundary.
- Entitlement: guest refused; already-entitled refused; refund revokes; client
  fields never grant anything.
- Webhook: bad signature 400; body changed after signing 400; duplicate event id
  applied once; `payment.captured` before `order.paid` and the reverse grant once;
  verify-then-webhook and webhook-then-verify grant once; wrong amount, currency
  or mode rejected.
- Routing: paid key used only with a slot; free reading never sees the paid key;
  402/429 on the paid key falls back to the standard reader and releases the slot;
  `api_tier` reflects the reader actually used.
- One end-to-end test-mode checkout in the browser with Razorpay's test UPI
  `success@razorpay`, then a test refund.

## 6. Spend guards

1. Prepaid credit with no auto-reload at first: Google stops at the balance.
2. A project monthly spend cap in AI Studio and a Cloud Billing budget alert.
3. `TAROT_PAID_DAILY_LIMIT` in the app.
4. Paid failures fall back to the standard reader, so an empty balance degrades
   speed, not availability.
5. Read the `games.ai` token logs weekly for the first month and compare with
   section 4.

## 7. What only the owner can do

### 7.1 Google: paid Gemini key (recommended: a separate paid project)

Recommended: keep `games-development-513310` free for free readings and create a
second project only for paid readings, so free traffic is never billed. (Upgrading
the existing project instead would bill every reading, and would let all players
drop the free-tier notice; that is decision 7.)

Use the owner's personal Google account in the browser, not the Shikha account
that holds global gcloud.

1. Open https://console.cloud.google.com/projectcreate. Name it
   `Games Paid Readings`, organisation "No organisation", Create.
2. Open https://aistudio.google.com, go to **Projects**, choose **Import project**
   and pick `Games Paid Readings`.
3. On **API keys**, **Create API key** in `Games Paid Readings`. Paste it yourself
   into `/Users/rudraghav/games/.env.ai.local` as `GEMINI_PAID_API_KEY=…`. Never
   paste it into chat.
4. Back on **Projects**, in the Billing Tier column for `Games Paid Readings`,
   click **Set up billing**. Choose India, confirm contact details, add your
   payment method (or pick an existing billing account), and choose **Prepay**.
5. Buy credit on the **Billing** page (**Buy credits**). Suggested start: **$10–$20**
   (about 300–600 typical Hydrogen readings). Credit expires in 12 months and
   cannot be refunded. Leave auto-reload off for now; if you turn it on later,
   set its **Monthly Limit**.
6. On the **Spend** page, **Monthly spend cap → Edit spend cap**: suggested $15.
7. In https://console.cloud.google.com/billing, open the billing account,
   **Budgets & alerts → Create budget**, scope it to `Games Paid Readings`,
   amount $15, alerts at 50%, 90% and 100%.
8. If you have a GSTIN, check the billing account's tax settings so Google's
   invoice carries it.
9. Confirm the project shows **Tier 1**, then tell this session. The assistant then
   runs one key check and the bounded measurement in section 5.3.

### 7.2 Razorpay: account and test keys

1. Sign up at https://dashboard.razorpay.com with your own email and mobile.
   Choose registered or unregistered (decision 11).
2. Stay in **Test Mode**. **Account & Settings → API Keys → Generate Test Key.**
   Save the key id and secret yourself in a new ignored file
   `/Users/rudraghav/games/.env.payments.local` as `RAZORPAY_KEY_ID=…` and
   `RAZORPAY_KEY_SECRET=…`.
3. **Account & Settings → Payment capture**: automatic.
4. Later, when a reachable test URL exists: **Webhooks → Add New Webhook**, URL
   `<app>/api/billing/razorpay/webhook`, a secret you generate, saved as
   `RAZORPAY_WEBHOOK_SECRET=…` in the same file; events `order.paid`,
   `payment.captured`, `payment.failed` and the refund-processed event.
5. **Before any live payment (only after approval):** complete KYC (PAN,
   Aadhaar/CKYC or ID upload, bank account verified by a ₹1 deposit), add the
   website with About, Contact, Pricing, Terms, Privacy and Refund pages and a
   sample invoice, and wait for review (up to 3 working days). Only then generate
   live keys.

## 8. Decisions for the owner

1. **Price**: ₹5,000 confirmed? Does it include GST or is GST added?
2. **Meaning of "lifetime"**: suggested wording, "for as long as Games offers
   Tarot readings, on the same account, not transferable". It should also say what
   happens if the service closes.
3. **Model changes**: may the app move paid readers to a different Gemini model of
   similar or better speed when prices or models change? (Recommended: yes, in the
   terms.)
4. **Quota**: 10 per **calendar week, Monday IST** (recommended) or per rolling 7
   days? Unused readings do not roll over?
5. **Free users**: unchanged (recommended for now), or a daily cap?
6. **Paid reader**: Hydrogen Standard pending measurement (recommended), Hydrogen
   Priority (about twice the cost), or paid Flash-Lite (cheapest)?
7. **Google project**: separate paid project (recommended) or upgrade the
   existing one so every reading is paid-tier?
8. **Credit and caps**: first prepay amount, monthly spend cap, auto-reload on or
   off.
9. **Who can buy**: Google accounts only, or any signed-in account (Google or
   email)?
10. **GST**: are you registered? Services usually need registration above ₹20
    lakh a year (₹10 lakh in some states); confirm with a chartered accountant,
    together with invoices and whether Google's invoice charges GST.
11. **Razorpay account**: individual (unregistered) or registered business, and the
    name shown on statements.
12. **Refund policy**: suggested, full refund within 7 days if at most 3 fast
    readings were used, otherwise none except when the service fails. Also: 18+
    only (or guardian consent) in the terms.
13. **Test webhook URL**: may a Games preview get a narrow Vercel protection bypass
    for the webhook path during testing, or keep webhook proof to signed local
    tests until production?
14. **Terms and pages**: Terms, Privacy, Refund, Contact and Pricing pages are needed
    for Razorpay live mode. Should the assistant draft them for your review?

## 9. Order of work after the decisions

1. Owner: section 7.1 and 7.2 (test keys only).
2. Bounded model measurement (≤ 30 requests, ≤ about $2).
3. Migration, billing package, quota and routing, with the tests in 5.7.
4. UI panel and question-form line; desktop and phone checks per `docs/UI_CRAFT.md`.
5. Test-mode checkout, webhook and refund end to end.
6. Owner review. Live keys and production only with explicit approval.

## 10. What is built (test mode, 29 November 2026)

Branch `tarot-paid-tier` (worktree `.claude/worktrees/tarot-paid-tier`), not committed
or deployed.

- **Backend**: `app/billing` (see its README), migration `9d3f61b2c8a4`, paid routes in
  `generate_reading`, slot reservation in the room service, `Identity.google_linked`.
  Rolling 7-day window, as decided. Section 5.2's calendar-week text is superseded.
- **Web**: the profile's Fast Tarot readings section, the Tarot form's one line for pass
  holders, `/api/razorpay-webhook` pass-through, and client methods checked at the
  boundary (test keys only).
- **Tests**: `test_billing.py`, `test_fast_reading_routes.py`, `test_billing_rooms.py`,
  a migration downgrade-refusal test and `fast-readings.test.tsx`. No test reaches
  Razorpay or Gemini.
- **Console, 29 November 2026** (in the app's browser pane, as raghavmulpuru@gmail.com,
  with the owner's go-ahead): created Cloud project `Games Paid Readings`
  (ID `games-paid-readings`, no organisation), imported it into AI Studio and created
  the key "Games fast Tarot readings". The key value was not read or stored by the
  assistant. Billing is not linked yet: AI Studio requires prepay on
  "My Billing Account", which is the owner's step. Google's console warns that from
  1 October RBI rules block recurring card charges above ₹5,000 without an e-mandate,
  so manual top-ups are simpler than auto-reload.
- **Not done yet**: the measured model test (needs the paid key from 7.1); a real
  Razorpay test-mode checkout in the browser (needs the test keys from 7.2); a
  reachable webhook URL (decision 13); terms, refund and contact pages (decision 14).
