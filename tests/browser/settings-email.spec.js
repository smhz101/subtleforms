/**
 * Settings > Email: no dirty state on load, the sender domain warning, a saved
 * toggle, the test email notices (routed, no real mail) and a failed save.
 */
const { test, expect } = require('@playwright/test');
const { loginPage } = require('./helpers');

const EMAIL = '/wp-admin/admin.php?page=subtleforms-settings#tab=email';
const shot = (page, name) =>
  process.env.SF_SHOTS ? page.screenshot({ path: `${process.env.SF_SHOTS}/${name}.png`, fullPage: true }) : null;

async function open(page) {
  await page.goto(EMAIL);
  await page.reload();
  await expect(page.locator('.sf-settings__panel .sf-card').first()).toBeVisible({ timeout: 30000 });
}
const save = (page) => page.getByRole('button', { name: 'Save', exact: true });
const senderEmail = (page) => page.getByLabel('Sender Email');
const warning = (page) => page.locator('.sf-inline-notice--warning');
const confirmation = (page) => page.getByLabel('User Confirmation Emails');

test.describe('Settings Email', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    if (!process.env.SF_NO_LOGIN) await loginPage(page);
  });

  test('Save is disabled after load and while idle', async ({ page }) => {
    await open(page);
    await expect(save(page)).toBeDisabled();
    await page.waitForTimeout(3000);
    await expect(save(page)).toBeDisabled();
    await shot(page, 'email-1440');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, 'email-390');
  });

  test('the sender domain warning shows and clears', async ({ page }) => {
    await open(page);
    await senderEmail(page).fill('someone@other-domain.example');
    await expect(warning(page)).toBeVisible();
    await expect(warning(page)).toContainText('other-domain.example');
    await shot(page, 'domain-warning-1440');
    await senderEmail(page).fill('');
    await expect(warning(page)).toHaveCount(0);
  });

  test('User Confirmation Emails saves and persists', async ({ page }) => {
    await open(page);
    const before = await confirmation(page).isChecked();
    try {
      await confirmation(page).setChecked(!before);
      await save(page).click();
      await expect(page.locator('#sf-main').getByText(/Settings (updated|saved)/)).toBeVisible();
      await open(page);
      expect(await confirmation(page).isChecked()).toBe(!before);
    } finally {
      await open(page);
      await confirmation(page).setChecked(before);
      if (await save(page).isEnabled()) await save(page).click();
      await expect(save(page)).toBeDisabled();
    }
  });

  test('the test email shows a success and a failure notice', async ({ page }) => {
    await open(page);
    const send = page.getByRole('button', { name: 'Send test email' });
    await page.route(/send-test-email/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) })
    );
    await send.click();
    await expect(page.locator('.sf-inline-notice--success')).toContainText('Test email sent to your admin email address.');
    await shot(page, 'test-sent-1440');
    await page.unroute(/send-test-email/);
    await page.route(/send-test-email/, (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'x', message: 'Mail broke.' }) })
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await send.click();
    await expect(page.locator('.sf-inline-notice--error')).toContainText('Mail broke.');
    await shot(page, 'test-failed-390');
  });

  test('a failed save shows the error and keeps the edit', async ({ page }) => {
    await open(page);
    await page.route(/subtleforms\/v1\/settings/, (route) =>
      route.request().method() === 'GET'
        ? route.continue()
        : route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'x', message: 'Server broke.' }) })
    );
    const name = page.getByLabel('Sender Name');
    await name.fill('Edited sender');
    await save(page).click();
    await expect(page.locator('#sf-main').getByText('Server broke.')).toBeVisible();
    await expect(name).toHaveValue('Edited sender');
    await shot(page, 'save-error-1440');
  });
});
