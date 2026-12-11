import { test, expect, type Page, type Download } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

interface PetOpts { name?: string; species?: string; date: string; time?: string; place?: string }
async function fillPet(page: Page, o: PetOpts) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start Reading' }).click();
  await expect(page.getByRole('heading', { name: 'Your Pet' })).toBeVisible();
  if (o.name) await page.getByLabel('Pet name').fill(o.name);
  if (o.species) await page.getByRole('button', { name: o.species, exact: true }).click();
  await page.getByLabel('Pet birthday').fill(o.date);
  if (o.time) await setTime(page, 'Pet birth time (optional)', o.time);
  if (o.place) { await page.getByLabel('Birth location (optional)').fill(o.place); await page.getByRole('option').first().click(); }
}
/** Opens the scrolling 24-hour picker and chooses HH:MM. */
async function setTime(page: Page, label: string, hhmm: string) {
  const [h, m] = hhmm.split(':');
  await page.getByLabel(label).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('listbox', { name: 'Hour' }).getByRole('option', { name: h, exact: true }).click();
  await dialog.getByRole('listbox', { name: 'Minute' }).getByRole('option', { name: m, exact: true }).click();
  await dialog.getByRole('button', { name: 'Set time' }).click();
  await expect(page.getByLabel(label)).toHaveText(hhmm);
}
const toReading = async (page: Page) => {
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: /Four Pillars/ })).toBeVisible({ timeout: 12000 });
};
const pillars = (page: Page) => page.getByRole('group', { name: /Four Pillars/ }).getByRole('button');
const luna = (page: Page) => fillPet(page, { name: 'Luna', date: '2022-03-15', time: '14:00', place: 'Chengdu' });
async function addOwner(page: Page) {
  await page.getByRole('button', { name: 'Compatibility Reading' }).click();
  await page.getByLabel('Your name').fill('Alex');
  await page.getByLabel('Your birthday').fill('1990-07-20');
  await page.getByLabel('Your birth location (optional)').fill('San Francisco');
  await page.getByRole('option').first().click();
  await page.getByRole('button', { name: 'Reveal Our Bond' }).click();
  await expect(page.getByTestId('bond-title')).toBeVisible();
}
const pngSize = async (d: Download) => { const b = readFileSync((await d.path())!); expect(b.subarray(1, 4).toString()).toBe('PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('whole journey is free: no account, real chart, all four pillars and the full compatibility reading, nothing locked', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/api/')) sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`); });
  await luna(page);
  await expect(page.getByText(/Time zone: Asia\/Chongqing/)).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Preparing Your Reading' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Four Pillars/ })).toBeVisible({ timeout: 12000 });

  await expect(page.getByRole('heading', { name: 'Luna' })).toBeVisible();
  await expect(page.locator('.petname .sub')).toHaveText('Dog');                // species only; no zodiac animal
  await expect(page.getByTestId('archetype')).toHaveText('Soft Social Introvert');
  await expect(page.locator('img.portrait')).toHaveAttribute('src', /cavalier-king-charles-spaniel\.webp$/);
  await expect(pillars(page).nth(0)).toHaveAccessibleName('Year Pillar, 壬寅');
  await expect(pillars(page).nth(1)).toHaveAccessibleName('Month Pillar, 癸卯');
  await expect(pillars(page).nth(2)).toHaveAccessibleName('Day Pillar, 丁卯');
  await expect(pillars(page).nth(3)).toHaveAccessibleName('Hour Pillar, 丁未');
  await expect(page.getByText('Read as 14:00 local time in Chengdu')).toBeVisible();
  const panel = page.locator('#pillar-panel');
  await expect(panel).toContainText('丁 is the Yin Fire Day Master');
  await expect(panel).toContainText('Attachment');
  await pillars(page).nth(0).click();
  await expect(panel).toContainText('Childhood and family roots');
  await expect(panel).toContainText('壬 is Yang Water');
  await pillars(page).nth(1).click(); await expect(panel).toContainText('癸 is Yin Water');
  await pillars(page).nth(3).click(); await expect(panel).toContainText('丁 is Yin Fire');
  await expect(page.getByTestId('locked-panel')).toHaveCount(0);
  for (const gone of [/Unlock/, 'Restore Purchase']) await expect(page.getByRole('button', { name: gone })).toHaveCount(0);
  await expect(page.getByText('$2.88')).toHaveCount(0); await expect(page.getByTestId('recovery-code')).toHaveCount(0);
  await page.reload(); await expect(pillars(page).nth(0)).toHaveAccessibleName('Year Pillar, 壬寅');   // survives a refresh

  await addOwner(page);
  await expect(page.getByRole('heading', { name: 'Alex & Luna' })).toBeVisible();
  await expect(page.getByTestId('bond-title')).not.toBeEmpty();
  for (const k of ['howPetSeesYou', 'whereYouMayClash', 'relationshipAdvice']) { await expect(page.getByTestId(`bond-${k}`).locator('.frost')).toHaveCount(0); await expect(page.getByTestId(`bond-${k}`).locator('p').first()).not.toBeEmpty(); }
  await expect(page.getByRole('button', { name: /Unlock/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'How Luna Sees You' })).toBeVisible();
  const body = await page.locator('main').innerText();
  await expect(page.getByTestId('bond-percent')).toBeVisible();
  expect(body).toMatch(/\d{1,3}\s*%/);
  expect(body).not.toContain('庚午');            // owner's chart is not displayed

  // only pillars, species and names were sent; never birth dates, times or places
  const api = sent.join('\n');
  expect(api).toContain('丁卯');
  for (const secret of ['2022-03-15', '1990-07-20', '14:00', '2:00', 'Chengdu', 'San Francisco', 'Asia/', 'America/']) expect(api, secret).not.toContain(secret);
});







test('returning visitor: the reading comes back after closing the tab, without birth details', async ({ page, context }) => {
  await luna(page); await toReading(page);
  const p2 = await context.newPage();                   // same browser, new tab: sessionStorage is empty
  await p2.goto('/reading');
  await expect(p2.getByRole('heading', { name: 'Luna' })).toBeVisible();
  await expect(p2.getByTestId('archetype')).toHaveText('Soft Social Introvert');
  await p2.getByRole('button', { name: 'Back to pet details' }).click();
  await expect(p2.getByLabel('Pet birthday')).toHaveValue('');
});

test('pet details persist when navigating back and across a refresh', async ({ page }) => {
  await fillPet(page, { name: 'Mochi', species: 'Cat', date: '2021-11-08', time: '07:30', place: 'New York' });
  await toReading(page);
  await page.getByRole('button', { name: 'Back to pet details' }).click();
  await expect(page.getByLabel('Pet name')).toHaveValue('Mochi');
  await expect(page.getByRole('button', { name: 'Cat', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Pet birthday')).toHaveValue('2021-11-08');
  await expect(page.getByLabel('Pet birth time (optional)')).toHaveText('07:30');
  await expect(page.getByLabel('Birth location (optional)')).toHaveValue(/New York/);
  await page.reload();
  await expect(page.getByLabel('Pet name')).toHaveValue('Mochi');
  await expect(page.getByText(/Time zone: America\/New York/)).toBeVisible();
});

test('birthplace changes the chart: the same clock time on 立春 2024 in Auckland and in London', async ({ page }) => {
  await fillPet(page, { date: '2024-02-04', time: '12:00', place: 'Auckland' }); await toReading(page);
  await expect(pillars(page).nth(0)).toHaveAccessibleName(/Year Pillar, 癸卯/);
  await page.getByRole('button', { name: 'Back to pet details' }).click();
  await page.getByLabel('Birth location (optional)').fill('London, United Kingdom'); await page.getByRole('option').first().click();
  await toReading(page);
  await expect(pillars(page).nth(0)).toHaveAccessibleName(/Year Pillar, 甲辰/);
  // with no birthplace the app does not pick one: the year is shown as one of two
  await page.getByRole('button', { name: 'Back to pet details' }).click();
  await page.getByLabel('Birth location (optional)').fill('');
  await toReading(page);
  await expect(pillars(page).nth(0)).toHaveAccessibleName(/Year Pillar, one of two/);
  await expect(pillars(page).nth(0)).toContainText('癸卯'); await expect(pillars(page).nth(0)).toContainText('甲辰');
  await expect(page.getByText(/local clock time, no time zone assumed./)).toBeVisible();
});
test('an unknown place is flagged and not guessed', async ({ page }) => {
  await page.goto('/pet');
  await page.getByLabel('Birth location (optional)').fill('Atlantis');
  await page.getByLabel('Pet name').click();
  await expect(page.getByText('We don’t know that place yet.')).toBeVisible();
});

test('no birth time: 12:00 noon is used for the Hour Pillar, and the page says so', async ({ page }) => {
  await fillPet(page, { name: 'Bean', date: '2022-03-15' }); await toReading(page);
  await expect(pillars(page).nth(2)).toHaveAccessibleName('Day Pillar, 丁卯');
  await expect(pillars(page).nth(3)).toHaveAccessibleName(/^Hour Pillar, 丙午/);   // noon is the 午 hour; on a 丁 day its stem is 丙
  await expect(page.getByText('No birth time given, so 12:00 noon is used.')).toBeVisible();
  await page.getByRole('button', { name: /Back/ }).first().click();
  await expect(page.getByLabel('Pet birth time (optional)')).toHaveText('Birth time (optional)'); // the form still shows it as blank
  await expect(page.getByText("Leave blank if you don't know it. 12:00 noon will be used.")).toBeVisible();
});

test('cat, dog and Other portraits: square, sharp, paws on the card; Other has none', async ({ page }) => {
  await fillPet(page, { name: 'Miso', species: 'Cat', date: '2022-03-15', time: '14:00' }); await toReading(page);
  await expect(page.locator('img.portrait')).toHaveAttribute('src', /cats\/ragdoll\.webp$/);
  await page.getByRole('button', { name: 'Back to pet details' }).click();
  await page.getByLabel('Pet birthday').fill('1949-10-01'); await toReading(page);            // 甲子 day: Russian Blue
  await expect(pillars(page).nth(2)).toHaveAccessibleName('Day Pillar, 甲子');
  await expect(page.locator('img.portrait')).toHaveAttribute('src', /cats\/russian-blue\.webp$/);
  const shape = await page.locator('img.portrait').evaluate(async (el: HTMLImageElement) => { await el.decode(); const r = el.getBoundingClientRect(), card = document.querySelector('.peek-card')!.getBoundingClientRect(); const cs = getComputedStyle(el);
    return { nw: el.naturalWidth, nh: el.naturalHeight, w: r.width, h: r.height, overlap: r.bottom - card.top, filter: cs.filter, rendering: cs.imageRendering }; });
  expect([shape.nw, shape.nh]).toEqual([1024, 1024]); expect(Math.abs(shape.w - shape.h)).toBeLessThan(1);   // square, not stretched
  expect(shape.nw / shape.w).toBeGreaterThan(3);                                                              // enough pixels for a 3x display
  expect(shape.overlap).toBeGreaterThan(12); expect(shape.filter).toBe('none');                               // paws rest over the card edge; no blur
  await expect(page.getByTestId('portrait-missing')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to pet details' }).click();
  await page.getByRole('button', { name: 'Dog', exact: true }).click(); await toReading(page);
  await expect(page.locator('img.portrait')).toHaveAttribute('src', /dogs\/shiba-inu\.webp$/);
  await page.getByRole('button', { name: 'Back to pet details' }).click();
  await page.getByRole('button', { name: 'Other', exact: true }).click(); await toReading(page);
  await expect(page.getByTestId('portrait-missing')).toContainText('No portrait for other species yet');
});

test('form validation: missing date, future date, bad time', async ({ page }) => {
  await page.goto('/pet');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert')).toContainText('Add a birth date');
  await expect(page.getByLabel('Pet birthday')).toBeFocused();
  await page.getByLabel('Pet birthday').fill('2999-01-01');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert')).toContainText('future');
  await page.getByLabel('Pet birthday').fill('2022-03-15');
  // the time picker only offers valid 24-hour times, and can be cleared again
  await setTime(page, 'Pet birth time (optional)', '23:59');
  await page.getByLabel('Pet birth time (optional)').click();
  await page.getByRole('button', { name: "I don't know the time" }).click();
  await expect(page.getByLabel('Pet birth time (optional)')).toHaveText('Birth time (optional)');
  await expect(page).toHaveURL(/\/pet$/);
});

test('calculation or server failure shows the retry state, not an endless loader', async ({ page }) => {
  await luna(page);
  await page.route('**/api/reading', (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 500, body: '{}' }) : r.continue()));
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert')).toContainText("The reading didn't finish");
  await page.unroute('**/api/reading');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: /Four Pillars/ })).toBeVisible({ timeout: 12000 });
});
test('the waiting scene is brief: under five seconds from Continue to the reading', async ({ page }) => {
  await luna(page);
  const t = Date.now(); await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: /Four Pillars/ })).toBeVisible({ timeout: 12000 });
  expect(Date.now() - t).toBeLessThan(5000);
});

test('deep links without data fall back safely', async ({ page }) => {
  for (const path of ['/reading', '/bond/result', '/nowhere']) { await page.goto(path); await expect(page.getByRole('button', { name: 'Start Reading' })).toBeVisible(); }
});

test('keyboard only: reading flow, combobox, share dialog focus trap', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start Reading' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Start Reading' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByLabel('Pet name').focus(); await page.keyboard.type('Kiko');
  await page.getByLabel('Pet birthday').fill('2022-03-15');
  await page.getByLabel('Birth location (optional)').focus(); await page.keyboard.type('Chengd');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await expect(page.getByLabel('Birth location (optional)')).toHaveValue(/Chengdu/);
  await page.getByLabel('Pet birth time (optional)').focus(); await page.keyboard.press('Enter');
  await page.getByRole('listbox', { name: 'Hour' }).focus();
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); // 12 -> 14
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); // minutes stay 00, Set time
  await expect(page.getByLabel('Pet birth time (optional)')).toHaveText('14:00');
  await page.getByRole('button', { name: 'Continue' }).focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /Four Pillars/ })).toBeVisible({ timeout: 12000 });
  const year = page.getByRole('button', { name: /Year Pillar/ });
  await year.focus(); await page.keyboard.press('Enter');
  await expect(year).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#pillar-panel')).toContainText('壬 is Yang Water');
  await page.getByRole('button', { name: 'Share', exact: true }).focus(); await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog'); await expect(dialog).toBeVisible();
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true); }
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0);
});

test('reduced motion: the loader still completes, without animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await luna(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('img', { name: '木 Wood' })).toBeVisible();
  expect(await page.locator('.orbs').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  await expect(page.getByRole('heading', { name: /Four Pillars/ })).toBeVisible({ timeout: 12000 });
  await expect(pillars(page).nth(0)).toHaveAccessibleName('Year Pillar, 壬寅');
});

test('desktop: a phone-width column, illustrations not stretched, modal centred', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await luna(page); await toReading(page);
  expect((await page.locator('main.frame').boundingBox())!.width).toBeLessThanOrEqual(430);
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const b = (await page.getByRole('dialog').boundingBox())!;
  expect(b.width).toBeLessThanOrEqual(430); expect(b.y).toBeGreaterThan(20); expect(Math.abs(b.x + b.width / 2 - 720)).toBeLessThan(4);
});
test('small phone (320 px): no sideways scrolling on any screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const noOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && (document.querySelector('main.frame') as HTMLElement).scrollWidth <= window.innerWidth)).toBe(true);
  await page.goto('/'); await noOverflow();
  await luna(page); await noOverflow(); await toReading(page); await noOverflow();
  await page.getByRole('button', { name: 'Share', exact: true }).click(); await noOverflow(); await page.keyboard.press('Escape');
  await addOwner(page); await noOverflow();
});

test('share: personality card as a 1080 x 1350 PNG, long names, no private details, no PDF or app-specific buttons', async ({ page }) => {
  await fillPet(page, { name: 'Sir Reginald Fluffington the Third Esq', date: '2022-03-15', time: '14:00', place: 'Chengdu' }); await toReading(page);
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const preview = dialog.getByTestId('share-preview');
  await expect(preview).toBeVisible({ timeout: 15000 });
  const [d] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Save Image' }).click()]);
  expect(await pngSize(d)).toEqual([1080, 1350]);
  expect(d.suggestedFilename()).toMatch(/^hachi-.*-personality\.png$/);
  for (const gone of ['Instagram', 'WeChat', 'More Apps', 'Save Full Report']) await expect(dialog.getByRole('button', { name: gone })).toHaveCount(0);
  await expect(dialog.getByText(/pdf/i)).toHaveCount(0);
  await dialog.getByLabel('Hide pet name').check();
  await expect(preview).toBeVisible({ timeout: 15000 });
  const [d2] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Save Image' }).click()]);
  expect(d2.suggestedFilename()).not.toMatch(/reginald/i);
  await expect(dialog.getByRole('status')).not.toContainText(/posted|published/i);
  await expect(dialog.getByRole('button', { name: 'Compatibility' })).toBeDisabled();   // no owner details yet
});

test('share: compatibility card with percentage and chosen paw, Full Reading as PNG, default noon hour', async ({ page }) => {
  await fillPet(page, { name: 'Luna', date: '2022-03-15', place: 'Chengdu' }); await toReading(page);     // no birth time
  await addOwner(page);
  await expect(page.getByTestId('bond-percent')).toHaveAttribute('aria-label', /^Compatibility \d{1,3} percent/);
  // the paw is chosen automatically from the breed match (Cavalier -> dog golden); there is no manual picker
  await expect(page.getByTestId('bond-paw')).toHaveAttribute('data-paw', 'dog-golden');
  await expect(page.getByRole('button', { name: /Customize Paw|Change paw/ })).toHaveCount(0);
  await expect(page.getByText(/symbolic Hachi index/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Share Results' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Compatibility' })).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.getByTestId('share-preview')).toBeVisible({ timeout: 15000 });
  const [png] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Save Image' }).click()]);
  expect(await pngSize(png)).toEqual([1080, 1350]);
  expect(png.suggestedFilename()).toMatch(/compatibility\.png$/);
  const [full] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), dialog.getByRole('button', { name: 'Save Full Reading' }).click()]);
  const [fw, fh] = await pngSize(full);
  expect(fw).toBe(1080); expect(fh).toBeGreaterThan(2500); expect(fh).toBeLessThanOrEqual(10000);
  expect(full.suggestedFilename()).toMatch(/full-reading.*\.png$/);
  await expect(dialog.getByRole('status')).toContainText(/Full reading saved/);
});

test('accessibility scan on every screen and dialog (axe, WCAG A/AA; colour contrast over artwork excluded)', async ({ page }) => {
  const scan = async (name: string) => {
    const r = await new AxeBuilder({ page: page as any }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).disableRules(['color-contrast']).analyze();
    expect(r.violations.map((v) => `${name}: ${v.id} (${v.nodes.length})`)).toEqual([]);
  };
  await page.goto('/'); await expect(page.getByRole('button', { name: 'Start Reading' })).toBeVisible(); await scan('welcome');
  await page.getByRole('button', { name: 'Start Reading' }).click(); await scan('pet');
  await page.getByLabel('Pet name').fill('Luna'); await page.getByLabel('Pet birthday').fill('2022-03-15');
  await expect(page.getByRole('button', { name: /sample/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('img', { name: '木 Wood' })).toBeVisible(); await scan('preparing');
  await expect(page.getByRole('heading', { name: /Four Pillars/ })).toBeVisible({ timeout: 12000 });
  await page.waitForTimeout(700); await scan('reading');
  await pillars(page).nth(0).click(); await scan('year pillar');
  await page.getByRole('button', { name: 'Share', exact: true }).click(); await expect(page.getByTestId('share-preview')).toBeVisible({ timeout: 15000 }); await scan('share dialog'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Compatibility Reading' }).click(); await scan('owner form');
  await page.getByLabel('Your name').fill('Alex'); await page.getByLabel('Your birthday').fill('1990-07-20');
  await expect(page.getByRole('button', { name: /sample/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Reveal Our Bond' }).click();
  await expect(page.getByTestId('bond-title')).toBeVisible(); await scan('compatibility result');
});

test('all ten relationship archetypes render: title, tagline, three sections with the pet name, no placeholders', async ({ page }) => {
  test.setTimeout(240000);
  const lib = JSON.parse(readFileSync(new URL('../../server/content/compatibility.json', import.meta.url), 'utf8'));
  const pairs = JSON.parse(readFileSync(new URL('../fixtures/archetype-pairs.json', import.meta.url), 'utf8'));
  expect(pairs).toHaveLength(10);
  for (const f of pairs) {
    const e = lib.archetypes.find((a: any) => a.id === f.id);
    await page.goto('/'); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await page.goto('/');
    await fillPet(page, { name: 'Mochi', species: 'Cat', date: f.petDate }); await toReading(page);
    await page.getByRole('button', { name: 'Compatibility Reading' }).click();
    await page.getByLabel('Your name').fill('Sam'); await page.getByLabel('Your birthday').fill(f.ownerDate);
    await page.getByRole('button', { name: 'Reveal Our Bond' }).click();
    await expect(page.getByTestId('bond-title'), f.id).toHaveText(e.title);
    await expect(page.getByTestId('bond-tagline')).toHaveText(e.tagline);
    await expect(page.getByRole('heading', { name: 'How Mochi Sees You' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Where You May Clash' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Relationship Advice' })).toBeVisible();
    for (const [id, key] of [['howPetSeesYou', 'how_pet_sees_you'], ['whereYouMayClash', 'where_you_may_clash'], ['relationshipAdvice', 'relationship_advice']]) await expect(page.getByTestId(`bond-${id}`).locator('p').first()).toHaveText(e[key].replaceAll('{pet}', 'Mochi'));
    await expect(page.getByText('Care note')).toHaveCount(0);
    const text = await page.locator('.screen.bond').innerText();
    expect(text, f.id).not.toMatch(/[{}]|PENDING|undefined|\[object/);
  }
});

test('birth time picker: 24-hour columns, scrolling selects, same picker for pet and owner', async ({ page }) => {
  await fillPet(page, { name: 'Luna', date: '2022-03-15' });
  await page.getByLabel('Pet birth time (optional)').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('listbox', { name: 'Hour' }).getByRole('option')).toHaveCount(24);
  await expect(dialog.getByRole('listbox', { name: 'Minute' }).getByRole('option')).toHaveCount(60);
  await expect(dialog.getByText(/am|pm/i)).toHaveCount(0);
  await expect(dialog.getByRole('option', { name: '23', exact: true }).first()).toBeAttached();
  // scroll the hour column down by three rows: 12 -> 15
  await dialog.getByRole('listbox', { name: 'Hour' }).evaluate((el) => { el.scrollTop += 44 * 3; });
  await expect(dialog.getByRole('listbox', { name: 'Hour' }).getByRole('option', { name: '15', exact: true })).toHaveAttribute('aria-selected', 'true');
  await dialog.getByRole('button', { name: 'Set time' }).click();
  await expect(page.getByLabel('Pet birth time (optional)')).toHaveText('15:00');
  await toReading(page);
  await expect(pillars(page).nth(3)).toContainText('戊申'); // 15:00 is the 申 hour on a 丁 day
  await page.getByRole('button', { name: 'Compatibility Reading' }).click();
  await setTime(page, 'Your birth time (optional)', '06:45');
});

test('portraits load on demand: none on the homepage or the form, exactly one on a reading', async ({ page }) => {
  const portraits: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/assets/breeds/')) portraits.push(r.url()); });
  await page.goto('/'); await expect(page.getByRole('button', { name: 'Start Reading' })).toBeVisible(); await page.waitForLoadState('networkidle');
  expect(portraits).toEqual([]);
  await luna(page); expect(portraits).toEqual([]);
  await toReading(page); await page.waitForLoadState('networkidle');
  expect(portraits.map((u) => u.split('/').pop())).toEqual(['cavalier-king-charles-spaniel.webp']);
});
