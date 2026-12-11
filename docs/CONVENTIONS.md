# Calculation conventions

Engine: `src/engine/bazi.ts`, adapted from `scripts/pai_pan.py` (jinchenma94/bazi-skill, MIT).

| Topic | Original script | Hachi v2 | Why |
|---|---|---|---|
| Local birth time | Every time is Beijing Time (UTC+8) | The clock time at the birthplace. The birthplace picks an IANA time zone from a bundled list of about 7,300 cities; the zone's historical rules, including daylight saving, convert the time to an instant | An international product cannot assume Beijing |
| No birthplace given | Beijing Time | **No zone is assumed.** Day and Hour pillars come from the clock time as entered. Year and Month pillars are computed for the earliest (UTC+14) and latest (UTC−12) places that could show that date and time; if they differ, both candidates are shown | Honest about what is unknown; affects births within about a day of a solar term |
| Solar time | Clock time; a warning near a period edge | Clock time (mean zone time). **True solar time is not applied.** A warning is attached within 15 minutes of a two-hour period edge | Matches the source and the previous app; true solar time needs longitude and the equation of time |
| Solar-term boundaries | Instant of each of the twelve 节, by solar longitude | Same | |
| 立春 | Year changes at the exact instant of 立春 (315°) | Same | Not Jan 1, not Lunar New Year |
| Day rollover | 23:00 (late 子 hour belongs to the next day) | Same, as the default. `ziConvention: 'midnight'` exists in the engine but is not exposed in the app | Keeps the source's convention; changing it would change Day Pillars for 23:00–23:59 births |
| Unknown birth time | Hour "未知"; year and month silently taken at 12:00 | Hour unavailable; year and month tested at both ends of the day and shown as one of two when they differ; the Day Pillar note says a 23:00–midnight birth would be the next day's pillar | Never invents a time |
| Range | 1900–2100 | Same; other years are rejected | |
| Accuracy | Solar terms within about a quarter of an hour | Same (worst case measured against lunar-javascript: 14.1 min). A warning is attached within 20 minutes of a term | Simplified solar formula in the source |

Changes from v1 of this app: the Beijing default is gone; a birthplace is now used.

Regression tests: `tests/unit/engine.test.ts` (source-script oracle, lunar-javascript cross-check, boundaries,
DST) and `tests/unit/time.test.ts` (city lookup for China, the United States and other regions; DST in
Chicago 2023 and China 1988; all-zone bracketing).

## Missing birth time (owner decision, 2026-12-11)

When no birth time is entered, the chart is calculated for 12:00 noon and the reading page says "No birth time given, so 12:00 noon is used." This replaces the earlier behaviour of leaving the Hour Pillar out. The Hour Pillar shown in that case is the noon (午) hour of the day.
