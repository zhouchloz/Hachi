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
async function buy(page: Page, outcome = 'Pay (test)') {
  await page.getByRole('button', { name: /Unlock Full Reading/ }).first().click();
  await page.getByRole('button', { name: 'Unlock Everything' }).click();
  await expect(page.getByText('TEST MODE · MOCK PAYMENT PAGE')).toBeVisible();
  await expect(page.getByText('$2.88')).toBeVisible();
  await page.getByRole('button', { name: outcome }).click();
}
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

test('free journey: no account, real chart, Day Pillar free, other pillars and compatibility sections locked', async ({ page }) => {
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
  await expect(pillars(page).nth(0)).toHaveAccessibleName('Year Pillar, 壬寅, locked');
  await expect(pillars(page).nth(1)).toHaveAccessibleName('Month Pillar, 癸卯, locked');
  await expect(pillars(page).nth(2)).toHaveAccessibleName('Day Pillar, 丁卯');
  await expect(pillars(page).nth(3)).toHaveAccessibleName('Hour Pillar, 丁未, locked');
  await expect(page.getByText('Read as 14:00 local time in Chengdu')).toBeVisible();
  const panel = page.locator('#pillar-panel');
  await expect(panel).toContainText('丁 is the Yin Fire Day Master');
  await expect(panel).toContainText('Attachment');
  await pillars(page).nth(0).click();
  await expect(page.getByTestId('locked-panel')).toBeVisible();
  await expect(panel).toContainText('Childhood and family roots');
  await expect(panel).not.toContainText('壬 is Yang Water');
  await expect(panel.getByRole('button', { name: 'Unlock Full Reading' })).toBeVisible();

  await addOwner(page);
  await expect(page.getByRole('heading', { name: 'Alex & Luna' })).toBeVisible();
  await expect(page.getByTestId('bond-title')).not.toBeEmpty();
  for (const k of ['howPetSeesYou', 'whereYouMayClash', 'relationshipAdvice']) await expect(page.getByTestId(`bond-${k}`).locator('.frost')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How Luna Sees You' })).toBeVisible();
  const body = await page.locator('main').innerText();
  await expect(page.getByTestId('bond-percent')).toBeVisible();   // the percentage is free
  expect(body).toMatch(/\d{1,3}\s*%/);
  expect(body).not.toContain('庚午');            // owner's chart is not displayed

  // only pillars, species and names were sent; never birth dates, times or places
  const api = sent.join('\n');
  expect(api).toContain('丁卯');
  for (const secret of ['2022-03-15', '1990-07-20', '14:00', '2:00', 'Chengdu', 'San Francisco', 'Asia/', 'America/']) expect(api, secret).not.toContain(secret);
});

test('purchase: modal copy, mock checkout, verified unlock, recovery code, survives refresh', async ({ page }) => {
  await luna(page); await toReading(page);
  await page.getByRole('button', { name: /Unlock Full Reading/ }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Full Hachi Reading' })).toBeVisible();
  for (const t of ['Discover the whole story of Luna.', 'Complete personality reading.', 'Full compatibility reading.', 'Personalized relationship advice.', 'Illustrated reports to save and share.', '$2.88', 'One payment. No subscription.', 'Covers one pet and one owner and pet compatibility reading.']) await expect(dialog.getByText(t, { exact: false }).first()).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Restore Purchase' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);                                   // can close and keep exploring
  await expect(pillars(page).nth(0)).toHaveAccessibleName(/locked/);

  await buy(page);
  await expect(page).toHaveURL(/\/reading$/);
  await expect(page.getByText('Your full reading is unlocked.')).toBeVisible({ timeout: 10000 });
  await expect(pillars(page).nth(0)).toHaveAccessibleName('Year Pillar, 壬寅');
  await pillars(page).nth(0).click();
  await expect(page.locator('#pillar-panel')).toContainText('壬 is Yang Water');
  await pillars(page).nth(1).click();
  await expect(page.locator('#pillar-panel')).toContainText('癸 is Yin Water');
  await pillars(page).nth(3).click();
  await expect(page.locator('#pillar-panel')).toContainText('丁 is Yin Fire');
  await expect(page.getByTestId('recovery-code')).toHaveText(/^HACHI-[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
  await expect(page.getByRole('button', { name: /Unlock Full Reading/ })).toHaveCount(0);

  await page.reload();
  await expect(pillars(page).nth(0)).toHaveAccessibleName('Year Pillar, 壬寅');
  await expect(page.getByTestId('recovery-code')).toBeVisible();
  // the included compatibility reading needs no second payment
  await addOwner(page);
  for (const k of ['howPetSeesYou', 'whereYouMayClash', 'relationshipAdvice']) { await expect(page.getByTestId(`bond-${k}`).locator('.frost')).toHaveCount(0); await expect(page.getByTestId(`bond-${k}`).locator('p').first()).not.toBeEmpty(); }
  await expect(page.getByRole('button', { name: /Unlock Full Reading/ })).toHaveCount(0);
});

test('cancelled and failed checkout: nothing unlocks, the user is told, and can try again', async ({ page }) => {
  await luna(page); await toReading(page);
  await buy(page, 'Cancel and go back');
  await expect(page.getByText('Checkout was cancelled. Nothing was charged.')).toBeVisible();
  await expect(pillars(page).nth(0)).toHaveAccessibleName(/locked/);
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await buy(page, 'Simulate a failed payment');
  await expect(page.getByText('The payment did not go through. Nothing was charged.')).toBeVisible();
  await expect(pillars(page).nth(0)).toHaveAccessibleName(/locked/);
  await expect(page.getByRole('heading', { name: 'Luna' })).toBeVisible();   // reading preserved through checkout
});

test('delayed confirmation: stays locked while confirming, unlocks when the payment is verified', async ({ page }) => {
  await luna(page); await toReading(page);
  await buy(page, 'Pay, confirm after 4 seconds');
  await expect(page.getByText('Confirming your payment...')).toBeVisible();
  await expect(pillars(page).nth(0)).toHaveAccessibleName(/locked/);
  await expect(page.getByText('Your full reading is unlocked.')).toBeVisible({ timeout: 15000 });
  await expect(pillars(page).nth(0)).toHaveAccessibleName('Year Pillar, 壬寅');
});

test('purchase from the compatibility preview returns there and reveals the three sections', async ({ page }) => {
  await luna(page); await toReading(page); await addOwner(page);
  await buy(page);
  await expect(page).toHaveURL(/\/bond\/result$/);
  await expect(page.getByText('Your full reading is unlocked.')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('bond-relationshipAdvice').locator('.frost')).toHaveCount(0);
});

test('bypass attempts: local flags, forged success address and direct API calls reveal nothing', async ({ page }) => {
  await luna(page); await toReading(page);
  const year = readFileSync(new URL('../../server/content/libraries/year.json', import.meta.url), 'utf8');
  const secret = JSON.parse(year).entries['壬寅'].text.slice(0, 50);
  await page.evaluate(() => { localStorage.setItem('premium', 'true'); localStorage.setItem('hachi.premium', '1'); sessionStorage.setItem('unlock', 'celebrating'); });
  await page.goto('/reading?checkout=success');
  await expect(page.getByText('Confirming your payment...')).toBeVisible();
  await expect(pillars(page).nth(0)).toHaveAccessibleName(/locked/);
  const direct = await page.evaluate(async () => {
    const token = localStorage.getItem('hachi.token.v1');
    const h = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    const a = await (await fetch('/api/reading', { headers: h })).text();
    const b = await (await fetch('/api/reading', { method: 'PUT', headers: h, body: JSON.stringify({ species: 'dog', premium: true, chart: { year: { status: 'ok', ganzhi: '壬寅' }, month: { status: 'ok', ganzhi: '癸卯' }, day: { status: 'ok', ganzhi: '丁卯' }, hour: { status: 'ok', ganzhi: '丁未' } } }) })).text();
    const c = (await fetch('/api/webhooks/mock', { method: 'POST', body: JSON.stringify({ id: 'x', type: 'paid', session: 'cs_mock_guess' }) })).status;
    const libs = await Promise.all(['/server/content/libraries/year.json', '/content/libraries/year.json', '/assets/year.json', '/year.json'].map(async (u) => (await fetch(u)).headers.get('content-type') ?? ''));
    const scripts = await Promise.all([...document.querySelectorAll('script[src],link[rel=modulepreload]')].map(async (e) => (await fetch((e as any).src || (e as any).href)).text()));
    return { a, b, c, libs, js: scripts.join('\n') };
  });
  expect(direct.a).not.toContain(secret); expect(direct.b).not.toContain(secret); expect(direct.c).toBe(400);
  expect(direct.libs.every((t) => !t.includes('json'))).toBe(true);
  expect(direct.js).not.toContain(secret);
});

test('restore on another device with the recovery code', async ({ page, browser }) => {
  await luna(page); await toReading(page); await buy(page);
  await expect(page.getByTestId('recovery-code')).toBeVisible({ timeout: 10000 });
  const code = (await page.getByTestId('recovery-code').innerText()).trim();
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto('http://127.0.0.1:4173/');
  await p2.getByRole('button', { name: 'Restore Purchase' }).click();
  await p2.getByLabel('Recovery code').fill('HACHI-AAAA-BBBB-CCCC-DDDD');
  await p2.getByRole('button', { name: 'Restore my reading' }).click();
  await expect(p2.getByRole('alert')).toContainText('No active purchase matches that code.');
  await p2.getByLabel('Recovery code').fill(code.toLowerCase());
  await p2.getByRole('button', { name: 'Restore my reading' }).click();
  await expect(p2.getByRole('heading', { name: 'Luna' })).toBeVisible();
  await expect(p2.getByRole('group', { name: /Four Pillars/ }).getByRole('button').nth(0)).toHaveAccessibleName('Year Pillar, 壬寅');
  await p2.getByRole('group', { name: /Four Pillars/ }).getByRole('button').nth(0).click();
  await expect(p2.locator('#pillar-panel')).toContainText('壬 is Yang Water');
  await other.close();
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
  await expect(page.getByText('No birthplace was given, so no time zone is assumed.')).toBeVisible();
});
test('an unknown place is flagged and not guessed', async ({ page }) => {
  await page.goto('/pet');
  await page.getByLabel('Birth location (optional)').fill('Atlantis');
  await page.getByLabel('Pet name').click();
  await expect(page.getByText('We don’t know that place yet.')).toBeVisible();
});

test('no birth time: Hour Pillar is unavailable and nothing is invented', async ({ page }) => {
  await fillPet(page, { name: 'Bean', date: '2022-03-15' }); await toReading(page);
  await expect(pillars(page).nth(3)).toHaveAccessibleName('Hour Pillar, unavailable');
  await expect(pillars(page).nth(2)).toHaveAccessibleName('Day Pillar, 丁卯');
  await expect(page.getByText('No birth time given, so the Hour Pillar is left out.')).toBeVisible();
  await pillars(page).nth(3).click();
  const panel = page.locator('#pillar-panel');
  await expect(panel).toContainText('Birth time was not provided');
  await expect(panel.getByTestId('locked-panel')).toHaveCount(0);          // nothing to sell for a pillar that does not exist
  await pillars(page).nth(2).click();
  await expect(panel).toContainText('between 23:00 and midnight');
});

test('cat, dog and Other portraits; a breed without art shows no substitute', async ({ page }) => {
  await fillPet(page, { name: 'Miso', species: 'Cat', date: '2022-03-15', time: '14:00' }); await toReading(page);
  await expect(page.locator('img.portrait')).toHaveAttribute('src', /cats\/ragdoll\.webp$/);
  await page.getByRole('button', { name: 'Back to pet details' }).click();
  await page.getByLabel('Pet birthday').fill('1949-10-01'); await toReading(page);            // 甲子 day → Russian Blue, no confirmed art
  await expect(pillars(page).nth(2)).toHaveAccessibleName('Day Pillar, 甲子');
  await expect(page.locator('img.portrait')).toHaveCount(0);
  await expect(page.getByTestId('portrait-missing')).toContainText('Russian Blue');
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

test('keyboard only: reading flow, combobox, purchase dialog focus trap', async ({ page }) => {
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
  await page.getByTestId('locked-panel').getByRole('button', { name: 'Unlock Full Reading' }).focus(); await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog'); await expect(dialog).toBeVisible();
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true); }
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0);
});

test('reduced motion: loader and unlock still complete, without animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await luna(page);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('img', { name: '木 Wood' })).toBeVisible();
  expect(await page.locator('.orbs').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  await expect(page.getByRole('heading', { name: /Four Pillars/ })).toBeVisible({ timeout: 12000 });
  await buy(page);
  await expect(page.getByText('Your full reading is unlocked.')).toBeVisible({ timeout: 10000 });
  await expect(pillars(page).nth(0)).toHaveAccessibleName('Year Pillar, 壬寅');
});

test('desktop: a phone-width column, illustrations not stretched, modal centred', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await luna(page); await toReading(page);
  expect((await page.locator('main.frame').boundingBox())!.width).toBeLessThanOrEqual(430);
  await page.getByRole('button', { name: /Unlock Full Reading/ }).first().click();
  const b = (await page.getByRole('dialog').boundingBox())!;
  expect(b.width).toBeLessThanOrEqual(430); expect(b.y).toBeGreaterThan(20); expect(Math.abs(b.x + b.width / 2 - 720)).toBeLessThan(4);
});
test('small phone (320 px): no sideways scrolling on any screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const noOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && (document.querySelector('main.frame') as HTMLElement).scrollWidth <= window.innerWidth)).toBe(true);
  await page.goto('/'); await noOverflow();
  await luna(page); await noOverflow(); await toReading(page); await noOverflow();
  await page.getByRole('button', { name: /Unlock Full Reading/ }).first().click(); await noOverflow(); await page.keyboard.press('Escape');
  await addOwner(page); await noOverflow();
});

test('share: free personality card as a 1080 x 1350 PNG, long names, no private details, no PDF or app-specific buttons', async ({ page }) => {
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
  // premium items send a free user to the purchase modal, not to a second paywall
  await dialog.getByRole('button', { name: /Save Full Reading/ }).click();
  await expect(page.getByRole('button', { name: 'Unlock Everything' })).toBeVisible();
});

test('share (premium): compatibility card with percentage and chosen paw, Full Reading as PNG, missing Hour Pillar included', async ({ page }) => {
  await fillPet(page, { name: 'Luna', date: '2022-03-15', place: 'Chengdu' }); await toReading(page);     // no birth time
  await buy(page);
  await expect(page.getByText('Your full reading is unlocked.')).toBeVisible({ timeout: 10000 });
  await addOwner(page);
  await expect(page.getByTestId('bond-percent')).toHaveAttribute('aria-label', /^Compatibility \d{1,3} percent/);
  // paw: an illustrative default from the breed match (Cavalier -> dog golden); optional panel with the six dog paws
  await expect(page.getByTestId('bond-paw')).toHaveAttribute('data-paw', 'dog-golden');
  const percent = await page.getByTestId('bond-percent').getAttribute('aria-label'), title = await page.getByTestId('bond-title').textContent();
  await page.getByRole('button', { name: 'Customize Paw' }).click();
  const panel = page.getByRole('dialog');
  await expect(panel.getByRole('radio')).toHaveCount(6);
  await panel.getByRole('radio', { name: 'Black' }).click();
  for (const el of await page.getByTestId('bond-paw').all()) await expect(el).toHaveAttribute('data-paw', 'dog-black');   // the page scene and the panel preview both update at once
  await panel.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByTestId('bond-percent')).toHaveAttribute('aria-label', percent!); // the choice changes only the picture
  await expect(page.getByTestId('bond-title')).toHaveText(title!);
  await page.reload();
  await expect(page.getByTestId('bond-paw')).toHaveAttribute('data-paw', 'dog-black');   // remembered for this session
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
  await page.getByRole('button', { name: 'Restore Purchase' }).click(); await scan('restore dialog'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Start Reading' }).click(); await scan('pet');
  await page.getByRole('button', { name: 'Try sample pet (Luna)' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('img', { name: '木 Wood' })).toBeVisible(); await scan('preparing');
  await expect(page.getByRole('heading', { name: /Four Pillars/ })).toBeVisible({ timeout: 12000 });
  await page.waitForTimeout(700); await scan('reading');
  await pillars(page).nth(0).click(); await scan('locked pillar');
  await page.getByRole('button', { name: /Unlock Full Reading/ }).first().click(); await scan('purchase dialog'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Share', exact: true }).click(); await expect(page.getByTestId('share-preview')).toBeVisible({ timeout: 15000 }); await scan('share dialog'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Compatibility Reading' }).click(); await scan('owner form');
  await page.getByRole('button', { name: 'Try sample (Alex)' }).click();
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
    await expect(page.getByTestId('bond-howPetSeesYou').locator('.frost')).toHaveCount(1); // locked until paid
    await expect(page.getByText(e.where_you_may_clash.replaceAll('{pet}', 'Mochi'))).toHaveCount(0);
    await buy(page);
    await expect(page.getByText('Your full reading is unlocked.')).toBeVisible({ timeout: 15000 });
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
