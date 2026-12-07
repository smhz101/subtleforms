/**
 * Settings > Security and privacy: no dirty state and no password input on
 * load, the provider switch, a secret saved and shown only as Saved, Replace
 * and Cancel leaving the form clean, the reset confirm, and a failed save.
 */
const { test, expect } = require('@playwright/test');
const { loginPage } = require('./helpers');

const TAB = '/wp-admin/admin.php?page=subtleforms-settings#tab=advanced';
const shot = (page, name) =>
  process.env.SF_SHOTS ? page.screenshot({ path: `${process.env.SF_SHOTS}/${name}.png`, fullPage: true }) : null;

async function open(page) {
  if (!page.url().includes('#tab=advanced')) await page.goto(TAB);
  await page.reload();
  await expect(page.locator('.sf-settings__panel .sf-card').first()).toBeVisible({ timeout: 30000 });
}
const save = (page) => page.getByRole('button', { name: 'Save', exact: true });
const enableCaptcha = (page) => page.getByLabel('Enable CAPTCHA');
const provider = (page, name) => page.getByRole('radio', { name });

test.use({ actionTimeout: 15000 });

test.describe('Settings Security and privacy', () => {
  test.beforeEach(async ({ page }) => {
    // The unsaved-changes guard asks before a reload; the cleanup of a failed test must get past it.
    page.on('dialog', (dialog) => dialog.accept());
    await page.setViewportSize({ width: 1440, height: 900 });
    if (!process.env.SF_NO_LOGIN) await loginPage(page);
  });

  test('Save is disabled on load and idle, and no password input exists', async ({ page }) => {
    await open(page);
    await expect(save(page)).toBeDisabled();
    await page.waitForTimeout(3000);
    await expect(save(page)).toBeDisabled();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await shot(page, 'security-1440');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, 'security-390');
  });

  test('the provider switch shows one provider and the arrows change it', async ({ page }) => {
    await open(page);
    try {
      await enableCaptcha(page).setChecked(true);
      await provider(page, 'Google reCAPTCHA').click();
      await expect(page.getByLabel('Enable reCAPTCHA')).toBeVisible();
      await expect(page.getByLabel('Enable hCaptcha')).toHaveCount(0);
      await provider(page, 'Google reCAPTCHA').press('ArrowRight');
      await expect(provider(page, 'hCaptcha')).toHaveAttribute('aria-checked', 'true');
      await expect(page.getByLabel('Enable hCaptcha')).toBeVisible();
      await expect(page.getByLabel('Enable reCAPTCHA')).toHaveCount(0);
      await shot(page, 'provider-hcaptcha');
      await provider(page, 'hCaptcha').press('End');
      await expect(page.getByLabel('Enable Turnstile')).toBeVisible();
    } finally {
      await page.reload();
    }
  });

  test('a secret is added, saved and never sent back', async ({ page }) => {
    await open(page);
    const typed = ['sf', 'test', 'secret', String(Date.now())].join('-');
    const was = { captcha: await enableCaptcha(page).isChecked() };
    try {
      await enableCaptcha(page).setChecked(true);
      await provider(page, 'Google reCAPTCHA').click();
      await page.getByLabel('Enable reCAPTCHA').setChecked(true);
      await page.getByRole('button', { name: 'Add secret key' }).click();
      const input = page.locator('input[type="password"]');
      await expect(input).toBeFocused();
      await expect(input).toHaveAttribute('autocomplete', 'new-password');
      await input.fill(typed);
      await shot(page, 'secret-open');
      const saved = page.waitForResponse((res) => /subtleforms(\/|%2F)v1(\/|%2F)settings/.test(res.url()) && res.request().method() !== 'GET');
      await save(page).click();
      const saveBody = await (await saved).text();
      await expect(page.locator('#sf-main').getByText(/Settings (updated|saved)/)).toBeVisible();

      await open(page);
      // What the server sends back (the save response and the page data) holds the mask only.
      const body = saveBody + (await (await page.request.get('/wp-admin/admin.php?page=subtleforms-settings')).text());
      await expect(page.getByText('Saved', { exact: true })).toBeVisible();
      await expect(page.locator('input[type="password"]')).toHaveCount(0);
      expect(body).toContain('********');
      expect(body).not.toContain(typed);
      await expect(save(page)).toBeDisabled();
      await shot(page, 'secret-saved');

      // Replace then Cancel: the form stays clean.
      await page.getByRole('button', { name: 'Replace' }).click();
      await expect(page.locator('input[type="password"]')).toBeFocused();
      await page.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.locator('input[type="password"]')).toHaveCount(0);
      await expect(save(page)).toBeDisabled();
    } finally {
      // Put the settings back: remove the key and the switches.
      await open(page);
      const remove = page.getByRole('button', { name: 'Remove' });
      if (await remove.count()) {
        await remove.click();
        await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
      }
      await page.getByLabel('Enable reCAPTCHA').setChecked(false);
      await enableCaptcha(page).setChecked(was.captcha);
      if (await save(page).isEnabled()) {
        await save(page).click();
        await expect(page.locator('#sf-main').getByText(/Settings (updated|saved)/)).toBeVisible();
      }
    }
  });

  test('Reset All Settings asks first and Cancel keeps everything', async ({ page }) => {
    await open(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Reset All Settings' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await shot(page, 'danger-confirm-390');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(save(page)).toBeDisabled();
  });

  test('a failed save shows the error and keeps the edit', async ({ page }) => {
    await open(page);
    await page.route(/subtleforms\/v1\/settings/, (route) =>
      route.request().method() === 'GET'
        ? route.continue()
        : route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'x', message: 'Server broke.' }) })
    );
    const field = page.getByLabel('Too-fast check (seconds)');
    const original = await field.inputValue();
    await field.fill(original === '7' ? '8' : '7');
    await save(page).click();
    await expect(page.locator('#sf-main').getByText('Server broke.')).toBeVisible();
    await expect(field).toHaveValue(original === '7' ? '8' : '7');
    await shot(page, 'save-error-1440');
  });
});
