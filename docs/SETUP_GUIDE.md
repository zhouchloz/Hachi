# Setup guide: GitHub, Supabase, Stripe (test mode), Vercel preview

Do the parts in this order. Never paste a secret key into a chat, an issue or a file in the repository:
secrets go only into Vercel's Environment Variables screen.

## 1. GitHub (done)

`zhouchloz/hachi` was empty. It now has `main` (a placeholder README only) and `hachi-v2` (the application),
with a pull request from `hachi-v2` into `main`. Merging that pull request is the step that would later put
the new app on the production branch; leave it open until you approve the preview.

If Claude ever loses push access: GitHub → your profile picture → Settings → Applications → Installed GitHub
Apps → Claude → Configure → Repository access → Only select repositories → add `zhouchloz/hachi` → Save.

## 2. Supabase (schema applied on 2026-12-10)

Project: **zhouchloz's Project**, region us-east-2 (Ohio). The public schema was empty (no tables, no migrations), so
nothing was overwritten. `supabase/migrations/0001_init.sql` was applied as migration `hachi_v2_init`.

Verified in the database afterwards:

| Check | Result |
|---|---|
| Tables | `readings`, `reading_sessions`, `payments`, `webhook_events`, `entitlements` |
| Row Level Security | on for all five, with no policies, so the public key matches no rows |
| Privileges of the public roles (`anon`, `authenticated`) | none: select and insert are both denied on every table |
| Privileges of the server role (`service_role`) | select, insert, update on every table |
| A full write path (reading, session, payment, webhook event, entitlement) | inserted and then deleted again; the tables are empty |

Supabase's security advisor also lists a function `public.rls_auto_enable()` that was already in the project before this
migration. It is not part of Hachi and was left untouched.

What only you can do, because it involves a secret:

1. Project URL: Settings → Data API (or the Connect button) → `https://<project-ref>.supabase.co`.
2. Secret key: Settings → API Keys → Secret keys → copy the key that starts with `sb_secret_`. If the page only shows
   legacy keys, the `service_role` key works too. Do **not** use the publishable/anon key.
3. Put both into Vercel in part 4. Never paste them into a chat.

The app connects the database to anonymous sessions, payment verification and recovery codes by itself as soon as
those two variables exist: `/api/health` then reports `"store":"supabase"`.

## 3. Stripe (test only)

1. Sign in at dashboard.stripe.com. Use a **sandbox** (account picker, top left → Sandboxes → Create or open
   one). Older accounts show a "Test mode" switch instead; either is fine. Do not activate live payments.
2. **Product and price.** The server sets the name ("Full Hachi Reading") and the price ($2.88 USD, one time)
   itself on every checkout, so a customer can never change the amount and no catalog product is required.
   Creating a product in the dashboard is optional and would not be used by the app.
3. **Payment methods.** Settings → Payments → Payment methods (in the sandbox): turn on Cards, Apple Pay and
   Alipay. Apple Pay then appears on Stripe's hosted checkout page automatically in Safari on a device with
   a card in Wallet; hosted Checkout needs no domain registration. Alipay appears when Stripe considers the
   account and currency eligible.
4. **Secret key.** Developers → API keys → Secret key → it must start with `sk_test_`. The app refuses a
   `sk_live_` key unless `STRIPE_LIVE_APPROVED=yes` is set, which you should not set yet.
5. **Webhook** (after part 4 gives you the preview address). Developers → Workbench → Webhooks → Create an
   event destination → events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded` → destination type
   Webhook endpoint → URL `https://<your-preview-address>/api/webhooks/stripe` → Create. Open the new
   destination and reveal the **signing secret** (`whsec_...`).

### Stripe's own plan for Hachi (2026-12-10)

Stripe's implementation planner was run against the "Hachi sandbox" account with this business description. It
recommends what the app already does: a Stripe-hosted Checkout Session in `payment` mode, opened by redirect, with the
order fulfilled only from a verified `checkout.session.completed` webhook. Compared with its production checklist:

| Planner requirement | Hachi |
|---|---|
| Record the operation before calling Stripe; stable idempotency key | Yes: a `payments` row is written first and its id is the idempotency key |
| Verify webhooks on the raw body | Yes (HMAC check written by hand, not Stripe's SDK helper; switching to the SDK is a possible hardening) |
| Find the record by your own reference on the Stripe object | Yes: `metadata.payment_id` and the stored session id |
| Re-read the object from Stripe instead of trusting the event, and check the amount | **Added today:** the session is fetched and must be `paid`, ours, and $2.88 before anything unlocks |
| Duplicate, late and early webhooks | Yes: events are claimed once; a provider outage answers 502 so Stripe retries |
| Link, dynamic payment methods, Adaptive Pricing | Payment methods are not hard-coded, so the Dashboard settings decide; turn on Link and Adaptive Pricing there |
| Create a Product with a Price | Not used: the price is sent inline by the server. Equivalent for one product; a catalog Price only adds Dashboard reporting |

Open decision for the owner: **Managed Payments** (Stripe acts as merchant of record for digital goods and handles tax,
fraud and disputes for an extra 3.5% fee, subject to eligibility). The planner offered it; it was left off.

## 4. Vercel preview

1. vercel.com → your existing Hachi project → Settings → Git → Connect Git Repository → `zhouchloz/hachi`.
   Keep the Production Branch as `main`. Connecting does not redeploy production, and `main` holds only a
   README, so do not press "Redeploy" on `main`.
2. Settings → Environment Variables. Add each of these for the **Preview** environment only:

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | the project URL from 2.3 |
   | `SUPABASE_SECRET_KEY` | the `sb_secret_...` key from 2.3 |
   | `RECOVERY_CODE_SECRET` | a long random string (40+ characters). Never change it afterwards: recovery codes depend on it |
   | `PAYMENT_PROVIDER` | `stripe` |
   | `STRIPE_SECRET_KEY` | the `sk_test_...` key from 3.4 |
   | `STRIPE_WEBHOOK_SECRET` | the `whsec_...` secret from 3.5 (add after creating the webhook) |

   No variable starts with `VITE_` except the optional `VITE_SITE_LABEL`, so none of these reaches the browser.
3. Deployments → the latest `hachi-v2` deployment → Redeploy (so it picks up the variables). Its address,
   shown on that page, is the preview URL. Use the stable branch address (`...-git-hachi-v2-...vercel.app`)
   for the Stripe webhook so it survives new deployments.
4. **Deployment Protection.** Settings → Deployment Protection. If Vercel Authentication is on for previews,
   Stripe's webhook calls are turned away before they reach the app and payments will never confirm. For
   the test, either turn protection off for Preview, or add a Protection Bypass for Automation secret and
   append `?x-vercel-protection-bypass=<secret>` to the webhook URL.
5. Add `STRIPE_WEBHOOK_SECRET`, redeploy once more.

## 5. Tests to run on the preview

1. **Health.** Open `https://<preview>/api/health`. Expect `"payments":"stripe"` and `"store":"supabase"`.
2. **Anonymous session.** Make a reading with no sign-in. Supabase → Table Editor → `readings` has one new
   row with pillars but no birth date, time or place; `reading_sessions` has one row.
3. **Successful payment.** Unlock → card `4242 4242 4242 4242`, any future date, any CVC. You return to the
   reading, it says "Confirming your payment..." and then unlocks. `payments` shows `paid`, `entitlements`
   has one row, Stripe → Webhooks shows a 200 delivery.
4. **Declined payment.** Card `4000 0000 0000 0002`: Stripe shows the decline, nothing unlocks.
5. **Cancelled payment.** Press the back arrow on Stripe's page: the app says the payment was cancelled.
6. **Alipay.** Choose Alipay on the checkout page; Stripe's test page offers Authorize or Fail.
7. **Survives refresh and restart.** Reload the page; redeploy the preview; the reading is still unlocked.
8. **Recovery.** Copy the recovery code from the unlocked reading. Open the preview in a private window →
   Restore Purchase → enter the code → the reading opens unlocked, without birth details.
9. **No bypass.** In a fresh reading, open `https://<preview>/reading?checkout=success` without paying:
   it must stay locked.
10. **Refund.** Stripe → Payments → refund the test payment: the reading locks again.

Live payments: not until you say so. That step is a separate checklist in `docs/PAYMENTS.md`.
