# Third-party notices

## bazi-skill (calculation logic)

`src/engine/bazi.ts` is adapted from `scripts/pai_pan.py` in https://github.com/jinchenma94/bazi-skill
(commit 112a5d84cd1a001a0038cafca3be68d93e4c0cc9). The unmodified script and its tests are kept in
`vendor/bazi-skill/` as the regression reference. Only the calendar and Four Pillars logic is used;
none of the repository's reading, fortune or analysis material is included.

MIT License

Copyright (c) 2025 jinchenma94

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Runtime dependencies

- city-timezones 1.3.0 (data in `src/places/places.json`): MIT, Copyright (c) Kevin Roberts.
- jspdf: MIT, Copyright (c) James Hall and yWorks GmbH. Loaded only when a report is exported.
- react, react-dom: MIT, Copyright (c) Meta Platforms, Inc. and affiliates.
- react-router-dom: MIT, Copyright (c) Remix Software Inc.

## Fonts (loaded from Google Fonts)

- Lora, Nunito, Noto Serif SC: SIL Open Font License 1.1.

## Development-only tools

vite, vitest, typescript, @playwright/test, @axe-core/playwright (MPL-2.0), lunar-javascript (MIT, used
only as an independent reference in tests). None of these ship in the built app.
