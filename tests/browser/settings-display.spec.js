/**
 * Settings > Display (Settings layout kit): no dirty state on load, the
 * submission limit toggle, save and persistence, and a failed save.
 * The redirect URL has no URL validation today (only a 500 character limit),
 * so there is no invalid-URL case.
 */
const { test, expect } = require('@playwright/test');
const { loginPage } = require('./helpers');

const DISPLAY = '/wp-admin/admin.php?page=subtleforms-settings#tab=frontend';
const shot = (page, name) =>
  process.env.SF_SHOTS ? page.screenshot({ path: `${process.env.SF_SHOTS}/${name}.png`, fullPage: true }) : null;

async function open(page) {
  await page.goto(DISPLAY);
  await page.reload();
  await expect(page.locator('.sf-settings__panel .sf-card').first()).toBeVisible({ timeout: 30000 });
}
const save = (page) => page.getByRole('button', { name: 'Save', exact: true });
const success = (page) => page.getByLabel('Success Message');
const limitToggle = (page) => page.getByRole('checkbox', { name: /Enable Submission Limit/ });
const max = (page) => page.getByLabel('Maximum Submissions');

test.describe('Settings Display', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    if (!process.env.SF_NO_LOGIN) await loginPage(page);
  });

  test('Save is disabled after load and while idle', async ({ page }) => {
    await open(page);
    await expect(save(page)).toBeDisabled();
    await page.waitForTimeout(3000);
    await expect(save(page)).toBeDisabled();
    await shot(page, 'display-1440');
  });

  test('narrow and right-to-left layouts', async ({ page }) => {
    await open(page);
    await page.setViewportSize({ width: 390, height: 900 });
    await shot(page, 'display-390');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    await shot(page, 'display-rtl-1440');
  });

  test('Maximum Submissions hides when the limit is off and returns with its value', async ({ page }) => {
    await open(page);
    if (!(await limitToggle(page).isChecked())) await limitToggle(page).click();
    const value = await max(page).inputValue();
    await limitToggle(page).click();
    await expect(max(page)).toHaveCount(0);
    await shot(page, 'limit-off-1440');
    await limitToggle(page).click();
    await expect(max(page)).toHaveValue(value);
  });

  test('a changed Success Message saves and persists', async ({ page }) => {
    await open(page);
    const before = await success(page).inputValue();
    const next = `${before}.`.slice(-120);
    try {
      await success(page).fill(next);
      await save(page).click();
      await expect(page.locator('#sf-main').getByText(/Settings (updated|saved)/)).toBeVisible();
      await open(page);
      await expect(success(page)).toHaveValue(next);
    } finally {
      await open(page);
      await success(page).fill(before);
      if (await save(page).isEnabled()) await save(page).click();
      await expect(save(page)).toBeDisabled();
    }
  });

  test('a failed save shows the error and keeps the edit', async ({ page }) => {
    await open(page);
    await page.route(/subtleforms\/v1\/settings/, (route) =>
      route.request().method() === 'GET'
        ? route.continue()
        : route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'x', message: 'Server broke.' }) })
    );
    const edited = `${await success(page).inputValue()} edited`;
    await success(page).fill(edited);
    await save(page).click();
    await expect(page.locator('#sf-main').getByText('Server broke.')).toBeVisible();
    await expect(success(page)).toHaveValue(edited);
    await shot(page, 'save-error-1440');
  });
});
