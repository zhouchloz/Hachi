# GitHub and Vercel hand-off

Neither was done from the build environment: GitHub was not connected, and there is no Vercel access.
Nothing has been pushed or deployed.

## GitHub: put this on a `hachi-v2` branch of your existing repository

    # in a clone of your existing private repository
    git checkout -b hachi-v2
    # keep the old app for reference, then bring in the new project
    mkdir -p legacy && git mv -k $(git ls-files | grep -v '^legacy/' | cut -d/ -f1 | sort -u) legacy/ 2>/dev/null
    unzip /path/to/Hachi-v2-source.zip -d /tmp/hachi-v2 && cp -R /tmp/hachi-v2/hachi/. .
    npm install
    npx playwright install chromium
    npm run test:all            # type-check, lint, unit, build, bundle check, end-to-end
    git add -A && git commit -m "Hachi v2: account-free flow, server-side libraries, mock payments"
    git push -u origin hachi-v2
    # open a pull request from hachi-v2 into your main branch; do not merge yet

If you would rather keep the old Expo app untouched, skip the `legacy/` step and put this project in a
subfolder, then set that folder as the Root Directory in Vercel.

Or hand the ZIP to Claude Code in the repository and ask it to run the steps above.

Before pushing, the checks to repeat: `npm run test:all` passes; `git status` shows no `.env*` files
(`.gitignore` excludes them); `.env.example` has names only.

## Supabase

1. Create a project (or pick one). SQL editor → run `supabase/migrations/0001_init.sql`.
2. Project Settings → API: copy the project URL and the **service_role** key into Vercel env vars
   `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Never put the service-role key in a `VITE_` variable.

## Vercel preview

1. Vercel → your existing Hachi project → Settings → Git: confirm the repository is connected. Pushing
   `hachi-v2` then creates a **Preview Deployment** automatically; production is untouched until you merge
   or promote.
2. Settings → General: Framework Preset **Vite**, Build Command `npm run build`, Output Directory `dist`
   (already in `vercel.json`). Node.js 20.
3. Settings → Environment Variables, **Preview** scope: see `.env.example`. Minimum for a mock-payment
   preview: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RECOVERY_CODE_SECRET`, `MOCK_WEBHOOK_SECRET`.
   For Stripe test mode add the three Stripe variables (`docs/PAYMENTS.md`).
4. Open the preview address. Check `/api/health` returns `{"ok":true,...}`, then walk the flow.

Things to verify on the first preview, because they could not be tested here:

- `/api/*` reaches `server/vercel-entry.ts (bundled to api/index.js)` through the rewrite, and `__path` carries the route.
- The function bundle includes `server/content/**` (set with `includeFiles` in `vercel.json`).
- The raw request body reaches the webhook handler unmodified (signature check passes).
- Supabase upserts and the unique-violation path for `webhook_events` behave as the in-memory store does.

## Production

Only after you approve the preview: set the same variables in the Production scope, keep
`PAYMENT_PROVIDER=stripe` with a test key until policies and tests are signed off, then merge.
