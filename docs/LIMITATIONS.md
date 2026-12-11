# Remaining limitations and actions needed

Status: the full account-free journey works end to end against a mock payment provider and an in-memory
database. It is not ready to launch. This is the complete list.

## Needs something from you

1. **Compatibility text is fixed per archetype.** The ten-archetype library is integrated verbatim. Each
   archetype has a single set of paragraphs, so the chart selects the archetype; text within an archetype
   does not vary. The library's request to filter advice by species, age and health is not implemented
   (owner's decision: no separate care notes); the general disclaimer applies.
2. **Compatibility scoring needs your review** (`docs/COMPATIBILITY_METHOD.md`), especially the spread:
   about 82% of pairings land in the top five readings and about 2.5% in the bottom three.
3. **Stripe**: no credentials yet. Follow `docs/PAYMENTS.md`. Real test-mode payments, Apple Pay and Alipay
   are untested. Alipay depends on your account's eligibility.
4. **Supabase**: schema is ready (`supabase/migrations/0001_init.sql`) but has not been applied anywhere.
5. **GitHub and Vercel**: nothing pushed or deployed (`docs/DEPLOYMENT.md`).
6. **Policies**: `public/legal.html` is a draft with bracketed gaps (business name, support email,
   jurisdiction, refund terms, retention period). Not legal advice.
7. **Art**: 24 missing breed portraits, restyling of the 19 in use, and all scene art (`docs/MISSING_ASSETS.md`).
8. **60 personality titles**: provisional titles are the Summary's opening phrase; 15 repeat across pillars.

## Mock or unverified integrations

9. Payments run on the mock provider. The Stripe provider has never called Stripe.
10. Storage runs in memory. The Supabase store has never called Supabase.
11. The Vercel function entry and rewrites are untested on Vercel.
12. Web fonts could not load in the test environment; cards, reports and screenshots there used fallback
    fonts. Font loading before export is coded but unverified with the real fonts.

## Not implemented

13. Email recovery (by your decision; recovery code only).
14. Deleting unpurchased readings after a retention period, and a self-service deletion request.
15. Shared rate limiting (see `docs/SECURITY.md`).
16. True solar time. Day rollover choice is fixed at 23:00.
17. Public sharing links. Sharing is by PNG image only, so there are no public URLs to protect.
18. Direct posting to any app (not possible from a web page). "Share" hands the PNG to the device's own share
   menu where the browser supports it; otherwise the image is saved.
19. A Xiaohongshu button (dropped per the final specification).
20. A separate "premium compatibility card" design: it is one template with optional names.

## Behaviour to be aware of

21. Birth dates, times and places never reach the server, so they are not restored on another device or a
    new tab; the reading itself is. Editing details there means re-entering them.
22. A paid reading allows three corrections each for pet and owner charts, then requires support.
23. Without a birthplace, births within about a day of a solar term show two candidate year or month
    pillars. With no birth time and no place this covers two to three days around each term.
24. A locked pillar that is "one of two" shows both candidate readings only after purchase.
25. Solar terms are accurate to about a quarter of an hour.
26. The city list has about 7,300 cities; small towns are missing and must be approximated by a nearby city.
    Chinese-language city names are not searchable.
27. Share images are painted on canvas. The horizon art and the breed portraits are still low resolution
   (see `docs/ASSET_INVENTORY.md`). Saving and sharing were tested in Chromium only; mobile Safari, Firefox and
   WeChat's in-app browser were not available in the build environment.
28. The artifact preview runs the API inside the page with test payments and therefore contains the
    libraries; it is a private preview only. The production build is checked to contain none.

## Testing gaps

29. Chromium only (phone emulation, 320 px, 1440 px). Firefox and WebKit were not installed in the build
    environment; Safari and real devices are untested.
30. The accessibility scan excludes colour contrast, which cannot be measured over gradients and artwork.
31. Share-card checks cover file type, pixel size, file names and that export completes with long names and
    a missing Hour Pillar. Text clipping was checked by eye on three exports, not by an automated test.
32. No load, penetration or cross-device payment testing.
