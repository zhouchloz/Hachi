# Hachi integration: validation report

Date: 2026-12-10. Status: engine, libraries, breed mapping and compatibility module are built and tested
as independent modules. Nothing has been wired into the frontend yet; that waits for approval of this report.

Test run: 47 tests, 47 pass (`npm test`).

## 1. Calculation engine

Source: `scripts/pai_pan.py`, github.com/jinchenma94/bazi-skill, commit 112a5d8, MIT, (c) 2025 jinchenma94.
The unmodified script, its tests and LICENSE are in `vendor/bazi-skill/`. Its own 11 tests pass as shipped.

Ported to TypeScript (`src/bazi.ts`, no dependencies, runs in the browser or on Vercel without a Python endpoint):
ΔT, solar longitude, solar-term search, Julian day, day index, the four pillar rules.
Not ported: lunar calendar, ten gods, hidden stems, 神煞, 大运, 流年, sex input, report text, and everything in
SKILL.md / references (the reading system).
Retained beyond the eight characters: stem and branch elements, Day Master, zodiac animal of the year branch
(the current app shows "Dog · Tiger" and "Day Master · Fire").

### Conventions, as verified

| Convention | Original script | Hachi port | How it was checked |
|---|---|---|---|
| Gregorian input | Yes (also lunar input) | Gregorian only, 1900–2100, real dates only | validation tests |
| Year boundary | Exact 立春 instant (315°) | Same | either side of 立春 2024; Jan and pre-立春 Feb dates; 101-year sweep |
| Month boundary | Exact instant of the twelve 节 | Same | dates around 惊蛰 and 小寒; 2,424-case sweep 30 min either side of every 节 1950–2050 |
| Day pillar | (JDN + 49) mod 60 | Same | anchors 1949-10-01 甲子, 2000-01-01 戊午, 1990-05-15 庚辰; continuity over all 73,414 days 1900–2100 |
| Two-hour periods | 子 = 23:00–00:59, clock time | Same | edge minutes of several periods; 五鼠遁 for all ten day stems |
| Zi-hour rollover | Day pillar changes at 23:00 | Same by default; `ziConvention: 'midnight'` available | 22:59 / 23:00 / 23:30; Dec 31, Feb 28/29; midnight mode checked against lunar-javascript sect 2 |
| Time zone | None. Every time is read as Beijing Time (UTC+8) | Optional IANA zone or fixed offset; Beijing Time when none is given, with a stated warning | New York / Los Angeles / Beijing on 立春 2024 |
| Historical DST | None (China's 1986–1991 DST is ignored) | Applied through the runtime tz database when a zone is given | Shanghai 1988, Los Angeles, London 1970; a 1988 birth that DST moves across 立秋 |
| True solar time | Not supported (only a warning near a period edge) | Not supported. `trueSolarTime: false` is stated in every result | n/a |
| Unknown time | Hour "未知"; year and month silently computed for 12:00 | Hour unavailable; year/month tested at both ends of the day and reported as uncertain with both candidates when they differ | whole-year scan: exactly 12 flagged dates in 2023 |
| Sex | Required by the CLI (for 大运) | Not an input | test |

### Cross-validation

- Port vs the unmodified Python script: 3,000 random charts, identical.
- Port vs lunar-javascript 1.6.12 (independent implementation): 20,000 random charts; 2 differ, both within
  20 minutes of a solar term. Day and hour pillars never differ.
- Solar-term instants vs lunar-javascript, all 2,412 节 from 1900 to 2100: largest difference 14.1 minutes (立夏 2013).

### Limitations

1. Solar-term times are accurate to about a quarter of an hour (the original's simplified solar formula).
   A birth within that window of a 节 can receive the neighbouring month pillar (or year pillar at 立春).
   The engine attaches a warning to any birth within 20 minutes of a term.
2. The app's free-text location ("City, country") cannot be turned into a time zone by the engine. Until a city
   list or geocoder exists, every chart is Beijing Time, which is what the current app does.
3. No true solar time. Births near a two-hour period edge carry a warning.
4. With no birth time: no Hour Pillar; a birth between 23:00 and midnight would have the next day's Day Pillar
   (disclosed on every time-less chart); on 12 dates a year the month is one of two, and on 立春 the year is too.
5. Years outside 1900–2100 are rejected.
6. The current app's own Zi-hour convention was not checked; if it differs from 23:00, some existing users'
   Day Pillars would change.

## 2. Interpretation libraries

| Library | Entries | Unique valid keys | Missing | Duplicates | Text/keys mismatches | Words |
|---|---|---|---|---|---|---|
| year.json | 60 | 60 | 0 | 0 | 0 | 4,747 |
| month.json | 60 | 60 | 0 | 0 | 0 | 5,001 (60 distinct archetype titles) |
| day.json | 60 | 60 | 0 | 0 | 0 | 6,254 |
| hour.json | 60 | 60 | 0 | 0 | 0 | 5,386 |

- Keys are the exact 干支, in sexagenary order. Each source file's SHA-256 is recorded in its JSON.
- Text is stored verbatim, one paragraph per entry as in the documents. Each document's title and
  introduction are kept in the file header.
- Wrong-combination check: every entry's own opening names its stem and branch ("丁 is ... while 卯 represents ...");
  all 240 name the same pair as their heading, with the correct polarity and element for the stem and the correct
  element for the branch. No body text appears twice anywhere.
- Day library: Summary, interpretation, cat match, dog match, Mischief, Attachment are separate fields. For all 60,
  the fields reassemble to the source paragraph character for character, and the full paragraph is also kept as
  `sourceText`. Ratings are all 1–5. Each entry's stated hidden stem and ten-god agree with its key.
- Observations (not changed): "Savannah Cat" appears twice and "Savannah cat" once; "Poodle" once and
  "Standard Poodle" twice. The mapping treats each pair as one breed.

## 3. Chart to library connection

`src/readings.ts`: each pillar is looked up only in its own library, and the lookup throws if handed the wrong one.
Tested, including a chart whose year and day share a combination, a chart with no hour, and an uncertain pillar
(both candidate readings returned separately). The Summary card data comes from the Day Pillar's Summary field.
No generative API is involved anywhere.

Archetype titles: the current app has no archetype title system (no such strings in its bundle; it shows
"Profile Essence"). "The Little Empath" in the design reference is in neither the app nor the libraries.
The Day library has summaries but no titles; only the Month library has titles. No titles were invented.

## 4. Breed portraits

Mapping: `src/breeds.ts`. Audit: `reports/breed-audit.json`.

- Dog: 29 labels, 28 breeds after aliases. 15 have art; 13 do not. 38 of 60 entries resolve to a portrait.
- Cat: 16 labels, 15 breeds after aliases. 4 have confirmed art; 11 do not. 24 of 60 entries resolve.
- Both species covered: 11 of 60 entries.

Missing dog art (13): Afghan Hound, Basset Hound, Belgian Malinois, Belgian Tervuren, Bernese Mountain Dog,
Great Pyrenees, Italian Greyhound, Newfoundland, Rhodesian Ridgeback, Saint Bernard, Saluki, Vizsla, Whippet.

Missing or unconfirmed cat art (11): Abyssinian, Bengal, Birman, Norwegian Forest Cat, Oriental Shorthair, Persian,
Russian Blue, Savannah, Scottish Fold, Siberian, Turkish Angora.

The supplied sheet had no labels, so cat identities are readings of the art. Four unlabelled cats might be intended
as library breeds (solid grey: Russian Blue or British Shorthair; cream longhair: Persian; white longhair: Turkish
Angora; brown tabby longhair: Maine Coon, Norwegian Forest Cat or Siberian). They are not mapped until confirmed.

Art not used by any entry: 13 dogs (Corgi, Bichon Frise, Miniature Schnauzer, French Bulldog, Pug, Boxer, Dalmatian,
Beagle, Dachshund, Pomeranian, Chihuahua, Maltese, Yorkshire Terrier) and 10 of the 14 cats.

A label with no art resolves to null. Nothing is substituted.

## 5. Compatibility

The current app's source was not provided, but its compatibility module is readable in the deployed bundle.
`src/compatibility.ts` reconstructs it exactly: base score by element relationship (same 88, generating 85,
generated 83, neutral 74, controlling 67, controlled 65), adjustments for the secondary element (+3 to −2), year
element (+2 to −1) and zodiac (+4 same, +3 trine, −4 opposite), clamped to 52–97, two labels per relationship chosen
by a hash, and the three result paragraphs verbatim. 40 results captured from the live app are reproduced exactly,
and the live Luna + Alex sample gives 90%, "Familiar soul bond", as on screen.

Finding: this algorithm does not use a BaZi chart. Its inputs are the Gregorian month (main element), day of month
modulo 5 (secondary element), clock-hour bucket (bonding style), and calendar year (year element and zodiac, with no
立春 boundary). "Use the same engine for the owner's chart" and "preserve the existing calculation and scoring"
cannot both hold as written. The module is preserved unchanged and kept separate from the chart engine pending a
decision. One visible effect if left as is: for a January or early-February birth the chart's zodiac (立春-based) and
the compatibility zodiac (calendar-year) can be different animals.

The reconstruction comes from minified code; the original source would confirm naming and any dead branches.

## 6. Architecture

    src/bazi.ts            calculation engine (no content, no UI)
    libraries/*.json       the four interpretation libraries
    src/readings.ts        chart -> library lookup
    src/breeds.ts          breed label -> portrait asset
    src/compatibility.ts   compatibility engine (preserved from the current app)
    vendor/bazi-skill/     original script, tests, MIT LICENSE
    tests/                 47 tests and oracle fixtures

UI and animation components stay in the frontend and import these.
