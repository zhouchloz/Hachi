> Superseded on 2026-12-10 by `docs/ASSET_INVENTORY.md`, which is generated from the files. Kept for history.

# Missing illustration assets

Nothing below was generated or substituted. The mapping is `src/breeds/manifest.ts`: to add a portrait, drop
`<id>.webp` into `public/assets/breeds/dogs/` or `cats/` and set that breed's value from `null` to the id.
`tests/unit/assets.test.ts` then checks the file exists.

Target spec for new portraits: transparent background, 240 × 192 canvas ratio (5:4), paws resting on a line
8/192 from the bottom, paw pair centred. Supply at 3x (720 × 576) or larger.

## A. Breed portraits named by the Day Pillar library with no art (24)

Dogs (13), with the Day Pillars that use them:

| Breed | Day Pillars |
|---|---|
| Afghan Hound | 辛巳 |
| Basset Hound | 乙丑 |
| Belgian Malinois | 庚辰, 庚寅 |
| Belgian Tervuren | 丁巳 |
| Bernese Mountain Dog | 戊辰, 乙未, 己未 |
| Great Pyrenees | 乙亥, 己亥, 癸亥 |
| Italian Greyhound | 癸酉, 丁酉 |
| Newfoundland | 己丑, 癸丑 |
| Rhodesian Ridgeback | 戊寅 |
| Saint Bernard | 丁丑 |
| Saluki | 乙酉, 辛酉 |
| Vizsla | 甲寅 |
| Whippet | 辛未, 己酉 |

Cats (11):

| Breed | Day Pillars |
|---|---|
| Abyssinian | 庚午, 壬午, 庚寅, 甲午, 丙午, 甲寅 |
| Bengal | 丙寅, 庚辰, 甲申, 丙申, 戊申, 戊午, 庚申 |
| Birman | 癸酉, 己卯, 辛卯, 己亥, 辛亥 |
| Norwegian Forest Cat | 甲戌, 壬辰, 甲辰, 壬戌 |
| Oriental Shorthair | 丙子 |
| Persian | 辛未, 乙酉, 己酉, 辛酉 |
| Russian Blue | 甲子, 庚子 |
| Savannah | 壬申, 壬寅, 壬子 |
| Scottish Fold | 癸未, 癸卯 |
| Siberian | 戊子 |
| Turkish Angora | 乙卯 |

Effect today: 22 of 60 dog readings and 36 of 60 cat readings show "Portrait coming soon" with the breed name.

## B. Existing portraits to redraw in the mascot style (19 in use)

You asked for the softer, rounder storybook style of the homepage mascot. The current sheet is more
realistic. In use today: Akita, Australian Shepherd, Border Collie, Cavalier King Charles Spaniel, Cocker
Spaniel, Doberman, German Shepherd, Golden Retriever, Labrador Retriever, Poodle (also used for Standard
Poodle), Rottweiler, Samoyed, Shetland Sheepdog, Shiba Inu, Siberian Husky; Ragdoll, Siamese, British
Shorthair, Maine Coon. Current files are about 200 px wide and soft on phone screens.

That makes 43 portraits for full coverage in one style: 28 dogs and 15 cats.

## C. Portraits on file that no reading uses

Dogs (13): Corgi, Bichon Frise, Miniature Schnauzer, French Bulldog, Pug, Boxer, Dalmatian, Beagle,
Dachshund, Pomeranian, Chihuahua, Maltese, Yorkshire Terrier.
Cats (10, unlabelled on the sheet): grey tabby, orange tabby, grey-and-white, calico, tuxedo, silver tabby
(American Shorthair), cream longhair, white longhair, orange-and-white, black.
Four of these might be intended as library breeds (solid grey → Russian Blue; cream longhair → Persian;
white longhair → Turkish Angora; brown tabby longhair → Norwegian Forest Cat or Siberian). Confirm and they
can be mapped in one line each.

## D. Scene and interface art

All currently cut from the flattened 1536 × 1024 mock-up, so low-resolution and with sky baked in.

| Asset | Needed |
|---|---|
| Hachi gazing at the moon (homepage) | Transparent mascot, no collar, separate from moon and cloud, 3x |
| Sleeping Hachi on cloud (waiting screen, purchase sheet) | Transparent, 3x |
| Human hand and pet paw (compatibility screens and card) | Transparent or full-bleed, 3x |
| Five element orbs 木 火 土 金 水 | Transparent, 3x |
| Sky background | Text-free plate at phone resolution |
| Moon, mountains and water, clouds | Separate layers |
| Cherry blossom branch | Clean; currently omitted because a panel edge crosses it |
| Petals, stars, gold sparkles | Sprites; currently drawn in code |
| "Hachi" wordmark | Vector or transparent PNG, or the font name; currently keyed from the mock-up |
| Small gold lock | Currently an SVG drawn in code |
| Line icons (calendar, clock, pin, person, back, close) | Currently redrawn in code |
| Portrait or emblem for species "Other" | None exists |
| Share-card and report backgrounds | Currently painted in code with the low-resolution mountain crop |

## E. Content still to supply

| Item | State |
|---|---|
| 10-entry compatibility library | **Received and integrated** (`server/content/compatibility.json`, version 1.0.0, verbatim). |
| 60 Day Pillar personality titles | Provisional: the Summary's opening phrase, in `server/content/day-titles.json`. 45 of 60 are distinct |
