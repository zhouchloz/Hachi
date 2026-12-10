# Hachi compatibility method, version 2.0.0

For review. Code: `src/compatibility/analysis.ts`. Tests: `tests/unit/compatibility-analysis.test.ts`.

This is Hachi's own symbolic classification. It is not a standard BaZi score (none exists), not a
measurement of a real relationship, and not validated against animal behaviour. Its only job is to pick one
of ten prewritten readings consistently. Every weight below is a design choice and can be changed; changing
any of them changes which reading some pairings receive, so the method is versioned.

## Inputs

The settled pillars of both charts. A pillar that is unavailable (no birth time) or uncertain (solar-term
boundary) is left out; nothing is assumed in its place.

## Step 1: a strength profile for each chart

- Each visible stem counts 1 toward its element.
- Each branch contributes its hidden stems (藏干): main 0.6, middle 0.3, residual 0.1 (two-stem branches 0.7 / 0.3; single-stem 1.0).
- The month branch counts double (月令).
- Every contribution is multiplied by its element's seasonal state in the birth month:
  旺 1.30, 相 1.15, 休 1.00, 囚 0.85, 死 0.70. 辰未戌丑 months are treated as Earth seasons.
- "Support" = share of the Day Master's element + share of the element that generates it.
  Strong if support ≥ 0.50, weak if < 0.36, otherwise balanced. With no month pillar: balanced.
- A weak Day Master "wants" its own and its resource element. A strong one wants its output, wealth and
  officer elements. An element with under 8% share is "lacking".

## Step 2: five components

| Component | What it reads | Points |
|---|---|---|
| A. Day Masters | 天干五合 between the two Day Masters | +10 (attraction only; no 合化 is assumed) |
| | 同气, same element | +7 opposite polarity, +5 same polarity |
| | 相生, owner nurtures pet | +10 / +8 / +4 when the pet is weak / balanced / strong |
| | 相生, pet nurtures owner | +8 / +6 / +3 when the owner is weak / balanced / strong |
| | 相克, owner regulates pet | +5 / −1 / −7 when the pet is strong / balanced / weak |
| | 相克, pet regulates owner | +3 / −3 / −8 when the owner is strong / balanced / weak |
| | 相克 between opposite polarities | +2 added |
| B. Day Branches | 六合 +9, 半三合 +5.85, same branch +4.05, 半三会 +3.6, 自刑 +0.9, 相破 −2.7, 相害 −4.05, 相刑 −4.95, 六冲 −9 | summed, capped at ±12 |
| C. Rest of both charts | every other stem pair (五合 +0.5) and branch pair (same values as B on a ±1 scale), each pair capped at ±1.5, **averaged over the pairs that exist**, × 20, capped at ±10 | −10 to +10 |
| | a full 三合 or 三会 completed only by the two charts together | +4 |
| D. Elements | 五行互补: an element one chart lacks and the other holds at 12% or more | up to +8 in total |
| | the other chart's dominant element is one this Day Master wants / does not want | +3 / −2, each direction |
| E. Yin and Yang | Day Masters of opposite polarity | +2 |

Design points:

- 相生 is not automatically good: support for an already strong Day Master is worth less.
- 相克 is not automatically bad: regulating a strong Day Master scores positive; pressing a weak one scores negative.
- A combination is recorded as a detected combination. No element is ever changed by it.
- A branch pair can hold several relations at once (巳申 is 六合, 相刑 and 相破); all are counted.
- Interactions inside one chart are not scored; only chart-to-chart interactions are. A 三合 that one chart
  completes alone is not treated as shared.
- Direction matters: owner→pet support is weighted above pet→owner support, and owner→pet regulation is
  treated more gently than pet→owner regulation. Swapping the two charts therefore changes the findings'
  direction and can change the score.

## Step 3: choosing the archetype (version 2.0.0)

The ten archetypes are **not a ranking**. Each describes a kind of relationship with its own strengths
and frictions. Since 2.0.0 the internal number from Step 2 is no longer used to choose; it stays in the
code only as a diagnostic and is neither stored nor returned.

`src/compatibility/archetypes.ts` gives every archetype points for the interactions that Step 2 actually
found, following the `selection_guidance` line of each library entry. The highest total wins; a tie goes
to the earlier entry in the library order. No randomness, no AI. An interaction that was not calculated
gives no points, so the app never presents an archetype on the strength of something it did not find.

Day Masters (one of these always applies):

| Found | Points |
|---|---|
| 天干五合 between Day Masters | Quiet Soulmates 5, Dynamic Duo 4 |
| 同气 (same element) | Partners in Crime 3, Quiet Soulmates 3, Two Stubborn Souls 3; identical stems: Stubborn +2; both strong: Stubborn +3; Wood or Fire: Partners +2, otherwise Quiet +2; both Yang: Partners +1; both Yin: Quiet +1 |
| 相生, owner nourishes pet | Royalty & Loyal Servant 4, Protector & Dreamer 4, Dynamic Duo 2, Anchor & Explorer 2; pet strong: Royalty +3; pet weak: Protector +3; pet balanced: Duo +1; Yin pet: Protector +1, Yang pet: Royalty +1 |
| 相生, pet nourishes owner | Dynamic Duo 3, Anchor & Explorer 3, Protector 2, Partners 2; same polarity: Duo +1, opposite: Anchor +1.5; owner weak: Protector +2; both Wood/Fire: Partners +3 |
| 相克, owner regulates pet | Guardian & Free Spirit 5, Teacher & Troublemaker 4, Anchor 1; pet strong: Teacher +2, otherwise Guardian +1; same polarity: Teacher +1, opposite: Guardian +1 |
| 相克, pet regulates owner | Royalty & Loyal Servant 5, Unexpected Best Friends 2, Teacher 1 |

Day Branches: 六合 Quiet 3, Duo 3 · 半三合 Partners 2, Duo 2 · 半三会 Partners 2 · same branch Quiet 1,
Stubborn 1 · 六冲 Teacher 4, Unexpected 4 · 相刑 (and 自刑) Stubborn 5 · 相害 Unexpected 4 · 相破 Unexpected 3.

Other pillars (year, month, hour, counted lightly and capped at 1 so the Day Pillars decide): 六合 and
天干五合 Duo, Quiet · half 三合/三会 Partners · a 三合 or 三会 completed only by both charts Partners 1
(三合 also Duo 1) · 六冲 Teacher, Unexpected · 相刑 Stubborn · 相害/相破 Unexpected. Supportive and
conflicting interactions together: Unexpected +2.

五行互补: Anchor 2, Duo 1, Protector 1; with opposite polarity and different elements: Anchor +1.

### How pairings spread

20,000 real birth-date pairs (owners 1960–2007, pets 2008–2025), with both birth times / with neither:

| Archetype | With times | Without |
|---|---|---|
| The Anchor & The Explorer | 7.7% | 10.2% |
| Partners in Crime | 11.5% | 9.7% |
| The Guardian & The Free Spirit | 8.5% | 9.0% |
| The Quiet Soulmates | 11.2% | 13.9% |
| The Teacher & The Troublemaker | 6.0% | 6.4% |
| The Dynamic Duo | 15.1% | 10.6% |
| The Royalty & The Loyal Servant | 16.1% | 19.1% |
| The Two Stubborn Souls | 6.3% | 6.8% |
| The Protector & The Dreamer | 7.7% | 8.3% |
| The Unexpected Best Friends | 9.8% | 6.1% |

### The ten archetypes and their BaZi foundations

| Archetype | Traditional basis it is selected on | Main rules (points) |
|---|---|---|
| The Anchor & The Explorer | 五行互补 with a directional 相生 or 相克 and different rhythms (阴阳 opposite) | pet 生 owner 3 (+1.5 opposite polarity); owner 生 pet 2; owner 克 pet 1; 五行互补 2 (+1 opposite polarity) |
| Partners in Crime | 同气, or Wood and Fire feeding each other; 三合 / 三会 | 同气 3 (+2 Wood/Fire, +1 both Yang); pet 生 owner 2 (+3 both Wood/Fire); 半三合 2; 半三会 2 |
| The Guardian & The Free Spirit | Directional 相克: the owner's element regulates the pet's | owner 克 pet 5 (+1 pet not strong, +1 opposite polarity) |
| The Quiet Soulmates | 天干五合, 六合, or 同气 in a quieter element | 天干五合 5; 同气 3 (+2 Earth/Metal/Water, +1 both Yin); 六合 3; same branch 1 |
| The Teacher & The Troublemaker | 相克 with 六冲, or a strong pet under regulation | owner 克 pet 4 (+2 pet strong, +1 same polarity); 六冲 4; pet 克 owner 1 |
| The Dynamic Duo | Directional 相生, 六合, 三合 and 五行互补 | 天干五合 4; pet 生 owner 3 (+1 same polarity); owner 生 pet 2 (+1 pet balanced); 六合 3; 半三合 2; 五行互补 1 |
| The Royalty & The Loyal Servant | 相生 toward a pet that is already strong, or the pet's element regulating the owner's | pet 克 owner 5; owner 生 pet 4 (+3 pet strong, +1 Yang pet) |
| The Two Stubborn Souls | 同气 with both Day Masters strong (比劫 rigidity), or 相刑 / 自刑 | 相刑 5; 同气 3 (+3 both strong, +2 identical stems); same branch 1 |
| The Protector & The Dreamer | 相生 toward the weaker chart (nourishment that is needed) | owner 生 pet 4 (+3 pet weak, +1 Yin pet); pet 生 owner 2 (+2 owner weak); 五行互补 1 |
| The Unexpected Best Friends | 六冲, 相害, 相破, or supportive and conflicting interactions together | 六冲 4; 相害 4; 相破 3; mixed 2; pet 克 owner 2 |

Seasonal strength (旺相休囚死) and hidden stems (藏干) enter through the strength profile of Step 1, which
decides "strong", "balanced" and "weak" in the rules above.

## Step 4: the compatibility percentage

The percentage is Hachi's own symbolic index. It is not a standard BaZi figure and not a measurement of a
real relationship. It is calculated from the same findings as the archetype, never assigned per archetype
and never random:

    raw   = A (Day Masters) + B (Day Branches) + C (rest of both charts) + D (elements) + E (Yin and Yang)
    index = round(50 + (raw − 6) × 1.75), limited to 0–100

A to E and all weights are the table in Step 2. 相生 and 相克 are valued by direction and by the strength
of the side receiving them, so neither is automatically good or bad. Component C is an average over the
pillar pairs that exist, so a missing birth time removes pairs from the average instead of lowering the
result (mean over 4,000 random pairings: 65.5 with both hours, 64.7 with neither). The same pair of charts
always gives the same percentage under the same method version; `method_version` is stored with each reading.

Archetype and percentage come from the same findings, so they agree in tendency without one fixing the
other. Mean index by archetype over 20,000 simulated pairings: Dynamic Duo 76, Protector & Dreamer 74,
Quiet Soulmates 73, Partners in Crime 72, Anchor & Explorer 67, Teacher & Troublemaker 63, Royalty &
Loyal Servant 61, Two Stubborn Souls 56, Guardian & Free Spirit 54, Unexpected Best Friends 52. Every
archetype spans a wide range of values.

The full range 0–100 is reachable; about one pairing in ten falls below 40. The app shows the figure in
gold with the line "A symbolic Hachi index, not a measurement", uses no warning colours, and says nothing
that ties a low figure to whether someone should have their pet. If low figures feel too harsh in practice,
the offset and scale above are the two numbers to change.

### What is shown

Free: the percentage, archetype title and tagline. Paid: the three paragraphs. `selection_guidance`, the
archetype points and the owner's chart never leave the server. The library text is shown verbatim with
`{pet}` replaced by the pet's name as plain text. Each archetype has one set of paragraphs, so the chart
decides *which* archetype is shown; paragraphs are not mixed between archetypes or rewritten.

## Missing birth times

Components A, B and E never use the Hour Pillar. C is an average over the pairs that exist. D uses shares
that are normalised per chart. Mean score with both hours 65.5, with no pet hour 64.9, with neither 64.7.

## Limits of the strength model

1. It is a weighted tally, not a full 旺衰 judgement: no 通根 / 透干 rules beyond the hidden-stem weights,
   no 得令 / 得地 / 得势 breakdown, no special structures (从格, 化格), no 调候.
2. Thresholds 0.50 and 0.36 are fixed cut-offs chosen by judgement, not derived from a classical rule.
3. 合化 is never applied, including where a classical reading would apply it.
4. Combinations and clashes inside one chart do not modify that chart's strength.
5. Earth months use one seasonal rule; the 18-day 土旺 periods are not modelled.
6. Distance between pillars (adjacent vs far apart) is ignored in component C.
