# Hachi

Pet personality and owner and pet compatibility readings based on the Four Pillars (BaZi, 八字).
Account-free. No generative AI anywhere: every reading is a curated, prewritten text chosen by calculation.

**Status: development build.** The whole journey works against a mock payment provider and an in-memory
database. Stripe, Supabase, GitHub and Vercel are prepared but unverified. See `docs/LIMITATIONS.md`.

- Frontend: React 18, TypeScript, Vite.
- Backend: one framework-free handler (`server/lib/app.ts`), run as a Vercel function (`server/vercel-entry.ts (bundled to api/index.js)`) and
  as Vite middleware locally. Storage and payments sit behind interfaces with mock and real implementations.

## Requirements

Node.js 20+, npm 10+.

## Local development

    npm install
    cp .env.example .env.local      # optional; defaults are mock payments + in-memory storage
    npm run dev                     # app and API at http://localhost:5173

    npm run build && npm run preview    # production build at http://127.0.0.1:4173

The mock checkout page stands in for Stripe: Pay, pay with delayed confirmation, fail, or cancel.

## Tests

    npm run test:all    # typecheck, lint, unit, build, bundle check, end-to-end

| Command | Covers |
|---|---|
| `npm test` | 4 pillar libraries (240 entries), engine regression and time zones, compatibility method and all ten ranges, API: sessions, locks, payments, webhooks, refunds, recovery, corrections; asset mapping; name substitution |
| `npm run check:bundle` | No library text, secrets or server code in `dist/` |
| `npm run test:e2e` | Whole journey in a browser: free flow, purchase, cancel, fail, delay, bypass attempts, restore on another device, share images (PNG), keyboard, reduced motion, small and large screens, axe |

End-to-end tests need a browser: `npx playwright install chromium` (or set `CHROMIUM_PATH`).

## Layout

    server/vercel-entry.ts (bundled to api/index.js)               Vercel function entry
    server/
      lib/app.ts               routes, access rules, payment events
      lib/store.ts             MemoryStore (dev/test) and SupabaseStore
      lib/payments.ts          price, MockProvider, StripeProvider
      lib/env.ts               environment wiring and production guards
      content/libraries/       year, month, day, hour: 60 entries each (server only)
      content/compatibility.json   ten relationship archetypes (owner's text, verbatim)
      content/day-titles.json  personality titles, replaceable without code changes
    src/
      pages/                   Welcome, PetDetails, Preparing, Reading, Compatibility, CompatibilityResult
      components/              UI, PlaceField, PillarPanel, Premium (lock, purchase, restore, unlock)
      animation/               CelestialLoader
      engine/bazi.ts           Four Pillars calculation
      compatibility/analysis.ts    chart-to-chart interactions (八字合盘)
      compatibility/archetypes.ts  interaction-based archetype selection
      places/                  bundled city → time zone list
      breeds/manifest.ts       breed → portrait mapping
      share/                   image export templates (cards, Full Reading), share sheet
      state/session.tsx        inputs, reading, purchase state
      preview/                 in-page API for the artifact preview build only
    public/assets/             scenes, element orbs, breed portraits
    public/legal.html          DRAFT privacy, terms, refunds
    supabase/migrations/       database schema
    tests/unit, tests/e2e, tests/fixtures
    docs/                      method, conventions, payments, security, deployment, limitations, missing assets
    vendor/bazi-skill/         original calculation script, tests, MIT licence

## What leaves the device

Birth dates, times and places are used in the browser to calculate the chart and are never sent. The server
receives the calculated pillars, the species and the display names. See `public/legal.html`.

## Environment variables

See `.env.example`. Nothing secret is ever given a `VITE_` name.

## Documents

- `docs/COMPATIBILITY_METHOD.md`: scoring weights, assumptions, limits
- `docs/CONVENTIONS.md`: time zone, solar time, solar terms, day rollover, unknown times
- `docs/PAYMENTS.md`: flow, Stripe setup, data model
- `docs/SECURITY.md`, `docs/DEPLOYMENT.md`, `docs/MISSING_ASSETS.md`, `docs/LIMITATIONS.md`
- `docs/VALIDATION_REPORT.md`, `docs/REFERENCE_COMPARISON.md`: earlier phase, kept for reference

## Licences

See `THIRD_PARTY_NOTICES.md`. Calculation logic adapted from
[jinchenma94/bazi-skill](https://github.com/jinchenma94/bazi-skill) (MIT). City list from
[city-timezones](https://github.com/kevinroberts/city-timezones) (MIT). Interpretation libraries,
illustrations and design are proprietary Hachi content.

## Setting up the real services

See `docs/SETUP_GUIDE.md` (GitHub, Supabase, Stripe test mode, Vercel preview) and `docs/ASSET_INVENTORY.md` (artwork).
