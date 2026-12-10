# Payments, entitlements and recovery

## What is real and what is mock

| Part | State |
|---|---|
| Server-side price, checkout creation, signed webhook handling, idempotency, entitlement rules, refunds, recovery codes | Real code, covered by tests |
| Payment provider used in tests and by default | **Mock.** A local test checkout page; no money moves |
| Stripe provider (`server/lib/payments.ts`, `StripeProvider`) | Written to Stripe's documented API. Signature check and event mapping are unit-tested offline. **Never run against a Stripe account** |
| Database used in tests and by default | **In-memory.** Lost on restart |
| Supabase store (`server/lib/store.ts`, `SupabaseStore`) | Written, **not run against a Supabase project** |

## Flow

1. Browser: `POST /api/checkout` with the anonymous session token. The server creates a `payments` row
   (`pending`, 288, usd) and a hosted checkout session, and returns its address. The browser sends no amount.
2. The user pays on the provider's page and is sent back to `/reading?checkout=success` (or `/bond/result`).
3. The redirect unlocks nothing. The page shows "Confirming your payment..." and polls `GET /api/reading`.
4. The provider calls `POST /api/webhooks/stripe`. The server verifies the signature over the raw body,
   claims the event id (duplicates stop here), marks the payment `paid` and writes the entitlement.
5. The next poll returns `premium: true` with the premium text, and the unlock animation plays.

| Event | Result |
|---|---|
| Paid | Payment `paid`, entitlement `active`, recovery code available |
| Paid, delivered twice | Second delivery answers `duplicate`; nothing changes |
| Delayed method (Stripe `async_payment_succeeded`) | Stays locked until the event arrives; page keeps checking for 45 s, then offers "Check again" |
| Cancelled / expired | Payment `expired`; reading stays free |
| Failed | Payment `failed`; user is told nothing was charged |
| Refunded (`charge.refunded`) | Payment `refunded`, entitlement `revoked`, premium text no longer served, recovery code stops working |

One purchase = one reading id = one pet chart + one owner chart. A paid reading allows three corrections of
the pet's chart and three of the owner's; after that the API answers `corrections_used` and access is kept.

## Recovery

After payment the reading shows a code such as `HACHI-7K2M-9QXD-4TRB-W6NE` (80 random-equivalent bits,
derived from `RECOVERY_CODE_SECRET` and the reading id; only its hash is stored). `POST /api/restore` with
the code issues a new session for the same reading on any device. Wrong codes are rate limited (8 per 10
minutes per address, per server instance). Email recovery is not implemented.

## Setting up Stripe (test mode first)

Do these yourself in the Stripe and Vercel dashboards. Do not paste keys into chat.

1. Stripe Dashboard, with **Test mode** on → Developers → API keys → copy the secret key (`sk_test_...`).
2. Vercel → Project → Settings → Environment Variables (Preview environment first):
   `PAYMENT_PROVIDER=stripe`, `STRIPE_SECRET_KEY=<sk_test_...>`.
3. Stripe → Developers → Webhooks → Add endpoint: `https://<your-preview-domain>/api/webhooks/stripe`.
   Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`.
   Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
4. Stripe → Settings → Payment methods: enable Cards and Apple Pay; enable Alipay if your account is
   eligible. The code does not list methods, so Checkout offers whatever is enabled.
5. Also set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RECOVERY_CODE_SECRET`, `APP_URL`. Redeploy.
6. Test with card `4242 4242 4242 4242`, a declined card `4000 0000 0000 0002`, a cancelled checkout, a
   refund from the dashboard, and "Resend" on a webhook event (must report `duplicate`).

Live payments: the server refuses an `sk_live_` key unless `STRIPE_LIVE_APPROVED=yes`. Leave it unset until
the policies in `public/legal.html` are final and the test list above passes on Stripe.

## Records kept (see `supabase/migrations/0001_init.sql`)

| Spec item | Where |
|---|---|
| Verified purchase identity | `entitlements.recovery_hash` (there are no user accounts) |
| Pet profile, calculated chart, reading report | `readings` (name, species, pillars, content versions) |
| Compatibility pairing | `readings.owner_chart`, `compat_archetype`, `method_version` |
| Cached narrative | Not needed: readings are fixed library entries selected by archetype id and version |
| Payment transactions | `payments`, `webhook_events` |
| Premium entitlements | `entitlements` |
