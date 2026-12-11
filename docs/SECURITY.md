# Security notes

- **Premium text never ships to unpaid clients.** The four libraries and the compatibility library live in
  `server/content/` and are imported only by server code. `npm run check:bundle` fails the build if any of
  300 library snippets, a secret-shaped string, or server code appears in `dist/`. The end-to-end suite also
  fetches the page's scripts and the API as a free user and searches them for premium text.
- **Entitlement is decided on the server on every request**, from the `entitlements` table. No request field,
  local storage value or return address can set it. Only a signed webhook writes it.
- **Session tokens** are 256 random bits, sent as a bearer header, stored only as SHA-256 hashes. Reading
  ids and payment ids are never sent to the browser, so there is nothing to enumerate.
- **Webhooks** are verified with HMAC-SHA256 over the raw body with a 5-minute timestamp tolerance and a
  constant-time comparison. Event ids are recorded so a repeat is a no-op.
- **Open redirects:** checkout return addresses are built by the server from a fixed list of two paths.
- **Names** are length-limited, stripped of control characters and `< > { }`, and only ever rendered as text.
- **Mock checkout** is refused when `VERCEL_ENV=production`, and whenever Stripe is the active provider.
- **Production refuses to start** without a database and `RECOVERY_CODE_SECRET`.
- Supabase tables have row level security on and no policies; only the service-role key (server only) works.

Known gaps:

1. The restore rate limit is held in memory per server instance. On serverless this is weak. The 80-bit
   code space is the real protection; add a shared limiter (Upstash, Vercel KV, or a table) before launch.
2. There is no rate limit on session creation or reading saves.
3. A session token in `localStorage` can be read by any script running on the page. The CSP allows scripts
   only from the site itself.
4. A free user can submit any pillars and read the free Day Pillar entry for each; the free tier of the Day
   library (60 entries) can therefore be collected one at a time. Paid libraries cannot.
5. Anyone holding a recovery code holds the reading. There is no way to rotate a code yet.
6. Not penetration-tested.
