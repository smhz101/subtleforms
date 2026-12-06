/**
 * Settings > General (design system pilot): no dirty state on load, the
 * unsaved-changes guard, save and persistence, a failed save, and the Advanced
 * card by keyboard.
 */
const { test, expect } = require('@playwright/test');
const { loginPage } = require('./helpers');

const GENERAL = '/wp-admin/admin.php?page=subtleforms-settings#tab=general';
const shot = (page, name) =>
  process.env.SF_SHOTS ? page.screenshot({ path: `${process.env.SF_SHOTS}/${name}.png`, fullPage: true }) : null;

async function open(page) {
  await page.goto(GENERAL);
  await page.reload();
  await expect(page.locator('.sf-settings__panel--general .sf-card').first()).toBeVisible({ timeout: 30000 });
}
const save = (page) => page.getByRole('button', { name: 'Save', exact: true });
const interval = (page) => page.getByLabel('Autosave Interval (seconds)');

test.describe('Settings General', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    if (!process.env.SF_NO_LOGIN) await loginPage(page);
  });

  test('Save is disabled after load and while idle', async ({ page }) => {
    await open(page);
    await expect(save(page)).toBeDisabled();
    await page.waitForTimeout(3000);
    await expect(save(page)).toBeDisabled();
    await shot(page, 'general-1440');
  });

  test('the unsaved-changes guard keeps or discards the edit', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { document.documentElement.dir = 'ltr'; });
    const saved = await interval(page).inputValue();
    const edited = saved === '7' ? '8' : '7';
    await interval(page).fill(edited);
    await expect(save(page)).toBeEnabled();
    const nav = page.locator('.sf-settings__nav');
    await nav.getByText('Display', { exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Discard unsaved changes?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expect(dialog).toBeHidden();
    await expect(interval(page)).toHaveValue(edited);
    await nav.getByText('Display', { exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
    await nav.getByText('General', { exact: true }).click();
    await expect(interval(page)).toHaveValue(saved);
    await expect(save(page)).toBeDisabled();
  });

  test('a changed select saves and persists', async ({ page }) => {
    await open(page);
    const select = page.getByLabel('Delete Behavior');
    const before = await select.inputValue();
    const next = before === 'soft' ? 'hard' : 'soft';
    try {
      await select.selectOption(next);
      await save(page).click();
      await expect(page.locator('#sf-main').getByText(/Settings (updated|saved)/)).toBeVisible();
      await open(page);
      await expect(page.getByLabel('Delete Behavior')).toHaveValue(next);
    } finally {
      await open(page);
      await page.getByLabel('Delete Behavior').selectOption(before);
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
    const saved = await interval(page).inputValue();
    const edited = saved === '9' ? '10' : '9';
    await interval(page).fill(edited);
    await save(page).click();
    await expect(page.locator('#sf-main').getByText('Server broke.')).toBeVisible();
    await expect(interval(page)).toHaveValue(edited);
    await shot(page, 'save-error');
  });

  test('the Advanced card opens with the keyboard', async ({ page }) => {
    await open(page);
    const toggle = page.getByRole('button', { name: 'Advanced' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByLabel('Reading pane')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await shot(page, 'advanced-open');
  });
});
