// Walks every screen at 18 iPhone and Android screen sizes and lists layout problems. Run with the preview server on 127.0.0.1:4173:
//   npm run build && npm run preview -- --host 127.0.0.1 &   then   CHROMIUM_PATH=... node scripts/check-devices.mjs
import { chromium } from 'playwright';
const sizes = { 'iPhone SE 1st (320x568)':[320,568], 'iPhone SE 2/3 (375x667)':[375,667], 'iPhone 12/13 mini (375x812)':[375,812], 'iPhone 12-15 (390x844)':[390,844], 'iPhone 14-16 Pro (393x852)':[393,852], 'iPhone 16 Pro (402x874)':[402,874], 'iPhone Plus (428x926)':[428,926], 'iPhone Pro Max (430x932)':[430,932], 'iPhone 16 Pro Max (440x956)':[440,956],
  'Android small (320x640)':[320,640], 'Android 360x640':[360,640], 'Galaxy S (360x800)':[360,800], 'Galaxy A (384x854)':[384,854], 'Pixel (412x915)':[412,915], 'Galaxy Ultra (480x1040)':[480,1040], 'Fold cover (344x882)':[344,882], 'landscape 844x390':[844,390], 'landscape 667x375':[667,375] };
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const problems = [];
const check = async (p, dev, screen) => {
  const r = await p.evaluate(() => {
    const f = document.querySelector('main.frame'); const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1 || f.scrollWidth > f.clientWidth + 1) out.push('sideways overflow');
    const scope = document.querySelector('[role=dialog]') || f;
    for (const el of scope.querySelectorAll('button, a, input, [role=option]')) {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden') continue;
      const name = (el.getAttribute('aria-label') || el.textContent || el.id || el.tagName).trim().slice(0, 28);
      if (r.left < -1 || r.right > innerWidth + 1) out.push(`off-screen sideways: ${name}`);
      if (el.matches('button, a') && !el.closest('.wheel') && (r.height < 40 || r.width < 40) && !el.classList.contains('textlink')) out.push(`small tap target ${Math.round(r.width)}x${Math.round(r.height)}: ${name}`);
      if (el.matches('button') && el.scrollWidth > el.clientWidth + 2) out.push(`clipped label: ${name}`);
    }
    for (const el of scope.querySelectorAll('h1,h2,h3,p')) { const r = el.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1)) out.push(`text off-screen: ${el.textContent.trim().slice(0, 24)}`); }
    return out;
  });
  for (const x of new Set(r)) problems.push(`${dev} | ${screen} | ${x}`);
};
for (const [dev, [w, h]] of Object.entries(sizes)) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:4173/'); await p.getByRole('button', { name: 'Start Reading' }).waitFor(); await p.waitForTimeout(500);
  const home = await p.evaluate(() => { const f = document.querySelector('main.frame'), b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('Start Reading')).getBoundingClientRect(), i = document.querySelector('.hero img').getBoundingClientRect(); return { over: f.scrollHeight - f.clientHeight, btnBottom: b.bottom, img: Math.round(i.height) }; });
  if (home.over > 0 || home.btnBottom > h) problems.push(`${dev} | home | Start Reading needs scrolling (overflow ${home.over})`);
  if (home.img < 120) problems.push(`${dev} | home | illustration only ${home.img}px tall`);
  await check(p, dev, 'home'); if (dev.includes('SE 1st') || dev.includes('landscape 844')) await p.screenshot({ path: `/tmp/hachi-device-home-${w}.png` });
  await p.getByRole('button', { name: 'Start Reading' }).click(); await p.getByLabel('Pet name').fill('Sir Reginald Fluffington III'); await p.getByLabel('Pet birthday').fill('2022-03-15'); await check(p, dev, 'pet form');
  await p.getByLabel('Pet birth time (optional)').click(); await p.getByRole("dialog").waitFor(); await p.waitForTimeout(900); await check(p, dev, "time picker");
  const sheet = await p.evaluate(() => { const s = document.querySelector('.sheet').getBoundingClientRect(), b = [...document.querySelectorAll('.sheet button')].find(x => x.textContent.includes('Set time')).getBoundingClientRect(); return { top: s.top, setBottom: b.bottom }; });
  if (sheet.top < 0 || sheet.setBottom > h + 1) problems.push(`${dev} | time picker | sheet does not fit (top ${Math.round(sheet.top)}, Set time bottom ${Math.round(sheet.setBottom)} of ${h})`);
  await p.getByRole('button', { name: 'Set time' }).click();
  await p.getByRole('button', { name: 'Continue' }).click(); await p.getByRole('heading', { name: /Four Pillars/ }).waitFor({ timeout: 15000 }); await p.waitForTimeout(700); await check(p, dev, 'reading');
  if (dev.includes('SE 1st') || dev.includes('Fold') || dev.includes('landscape 844')) await p.screenshot({ path: `/tmp/hachi-device-read-${w}.png` });
  await p.getByRole('button', { name: 'Share', exact: true }).click(); await p.getByTestId('share-preview').waitFor({ timeout: 20000 }); await check(p, dev, 'share sheet');
  const sh = await p.evaluate(() => { const s = document.querySelector('.sheet'); const r = s.getBoundingClientRect(); return { top: r.top, scrolls: s.scrollHeight > s.clientHeight + 1, close: document.querySelector('.sheet-close').getBoundingClientRect().top }; });
  if (sh.top < 0 || sh.close < 0) problems.push(`${dev} | share sheet | close button off the top`);
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Compatibility Reading' }).click(); await p.getByLabel('Your name').fill('Alexandria-Josephine'); await p.getByLabel('Your birthday').fill('1990-07-20'); await check(p, dev, 'owner form');
  await p.getByRole('button', { name: 'Reveal Our Bond' }).click(); await p.getByTestId('bond-title').waitFor({ timeout: 15000 }); await p.waitForTimeout(600); await check(p, dev, 'compatibility');
  if (dev.includes('SE 1st')) await p.screenshot({ path: `/tmp/hachi-device-bond-${w}.png` });
  await ctx.close();
}
await b.close();
console.log(Object.keys(sizes).length, 'sizes checked;', problems.length, 'problems'); for (const x of problems) console.log(' -', x);
