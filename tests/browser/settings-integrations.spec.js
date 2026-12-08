/**
 * Settings > Integrations: the hub shows tiles, Webhooks opens from its tile and
 * from an old ?ext= link, Back returns to the hub, Webhooks loads clean, a changed retry count is
 * saved, the signing secret is never in the page (Replace opens an empty
 * password input, Cancel puts it back), a test request shows its result, and
 * Disconnect on a connected service asks first. Services and the test request
 * are answered by routes, so no real key is used and nothing real is disconnected.
 */
const { test, expect } = require('@playwright/test');
const { loginPage } = require('./helpers');

const WEBHOOKS = '/wp-admin/admin.php?page=subtleforms-settings#tab=extensions&ext=webhooks';
const HUB = '/wp-admin/admin.php?page=subtleforms-settings#tab=extensions';
const EMAIL = '/wp-admin/admin.php?page=subtleforms-settings#tab=extensions&ext=email_marketing';
const HUBSPOT = '/wp-admin/admin.php?page=subtleforms-settings#tab=extensions&ext=crm&service=hubspot';
const shot = (page, name) =>
  process.env.SF_SHOTS ? page.screenshot({ path: `${process.env.SF_SHOTS}/${name}.png`, fullPage: true }) : null;
const save = (page) => page.getByRole('button', { name: 'Save', exact: true });
const CONNECTED = {
  enabled: true,
  status: 'connected',
  has_key: true,
  last4: 'ab12',
  account_name: 'Route Test Co',
  account_email: 'owner@example.com',
  error: '',
  settings: {},
};

async function open(page, hash = WEBHOOKS) {
  await page.goto(hash);
  await page.reload();
  await expect(page.locator(hash === HUB ? '.sf-hub' : '.sf-ext-stack').first()).toBeVisible({ timeout: 30000 });
}

test.use({ actionTimeout: 15000 });

test.describe('Settings Integrations', () => {
  test.beforeEach(async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await page.setViewportSize({ width: 1440, height: 900 });
    if (!process.env.SF_NO_LOGIN) await loginPage(page);
  });

  test('the hub shows tiles, Webhooks opens from its tile and from an old link, and Back returns', async ({ page }) => {
    await open(page, HUB);
    await expect(page.getByRole('heading', { name: 'Connections' })).toBeVisible();
    await expect(page.locator('.sf-hub__tile[data-ext="webhooks"]')).toContainText('Send each entry as JSON to any URL.');
    await shot(page, 'hub-1440');
    await page.locator('.sf-hub__tile[data-ext="webhooks"]').focus();
    await shot(page, 'hub-tile-focus');
    await page.locator('.sf-hub__tile[data-ext="webhooks"]').click();
    await expect(page.getByRole('heading', { name: 'Delivery' })).toBeVisible();
    await expect(page).toHaveURL(/ext=webhooks/);
    await shot(page, 'webhooks-1440');
    await page.getByRole('link', { name: 'Integrations' }).click();
    await expect(page.locator('.sf-hub')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Delivery' })).toBeVisible();
    await open(page, WEBHOOKS);
    await expect(page.getByRole('heading', { name: 'Delivery' })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, HUB);
    await shot(page, 'hub-390');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.locator('.sf-hub__tile[data-ext="webhooks"]').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('the whole tile opens its screen, hover and focus show on the tile, and every listed screen has the shell', async ({ page }) => {
    await open(page, HUB);
    const tiles = page.locator('.sf-hub__tile');
    const slugs = await tiles.evaluateAll((els) => els.map((el) => el.getAttribute('data-ext')));
    await page.locator('.sf-hub__tile[data-ext="webhooks"] .sf-hub__description').hover();
    await shot(page, 'hub-tile-hover');
    // Clicking the description (not the name) opens it too.
    await page.locator('.sf-hub__tile[data-ext="webhooks"] .sf-hub__description').click();
    await expect(page.getByRole('heading', { name: 'Delivery' })).toBeVisible();
    for (const slug of slugs) {
      await open(page, HUB);
      await page.locator(`.sf-hub__tile[data-ext="${slug}"]`).click();
      await expect(page.getByRole('link', { name: /Integrations|Email marketing|CRM/ }).first()).toBeVisible();
      await page.waitForTimeout(2500);
      await expect(page.locator('.components-spinner')).toHaveCount(0);
      await shot(page, `screen-${slug}`);
    }
    // Service tiles: whole tile opens, the switch does not.
    await open(page, EMAIL.replace('&ext=email_marketing', ''));
    await page.locator('.sf-hub__tile[data-ext="email_marketing"]').click();
    const tile = page.locator('.sf-svc-tile[data-service="mailchimp"]');
    await tile.hover();
    await shot(page, 'service-tile-hover');
    // The name button's overlay covers the tile, so this click lands on it by design.
    await tile.locator('.sf-svc-tile__status').click({ force: true });
    await expect(page.locator('.sf-em-detail[data-service="mailchimp"]')).toBeVisible();
    await page.goBack();
    await expect(tile).toBeVisible();
    await page.keyboard.press('Tab');
    await tile.locator('.sf-svc-tile__open').focus();
    await shot(page, 'service-tile-focus');
    expect(await page.evaluate(() => document.activeElement.className)).toContain('sf-svc-tile__open');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement.type)).toBe('checkbox');
  });

  test('right to left: the hub and Webhooks mirror', async ({ page }) => {
    await open(page, HUB);
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
    await shot(page, 'hub-rtl-1440');
    await page.locator('.sf-hub__tile[data-ext="webhooks"]').click();
    await expect(page.getByRole('heading', { name: 'Delivery' })).toBeVisible();
    await shot(page, 'webhooks-rtl-1440');
  });

  test('HubSpot, not connected, has its steps open', async ({ page }) => {
    const none = { enabled: true, status: 'none', has_key: false, last4: '', account_name: '', error: '', settings: {} };
    await page.route(/integrations(\/|%2F)crm(\/|%2F)hubspot(\?|&|$)/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: none }) })
    );
    await open(page, HUBSPOT);
    await expect(page.getByRole('heading', { name: 'How to connect HubSpot' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hide steps' })).toHaveAttribute('aria-expanded', 'true');
    await shot(page, 'hubspot-not-connected');
    await page.getByRole('link', { name: 'CRM', exact: true }).click();
    await expect(page.locator('.sf-svc-grid')).toBeVisible();
    await shot(page, 'crm-1440');
  });

  test('Webhooks loads with Save disabled and a changed retry count persists', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('heading', { name: 'Delivery' })).toBeVisible();
    await expect(save(page)).toBeDisabled();
    const retries = page.getByLabel('Retry failed deliveries');
    const was = await retries.inputValue();
    const next = was === '2' ? '4' : '2';
    try {
      await retries.selectOption(next);
      await expect(save(page)).toBeEnabled();
      await save(page).click();
      const notice = page.locator('.sf-settings__notice');
      await expect(notice.getByText(/Settings (updated|saved)/)).toBeVisible();
      await expect(notice.getByRole('button', { name: 'Dismiss' })).toBeVisible();
      await shot(page, 'save-notice-visible');
      // It hides itself after five seconds.
      await expect(notice).toHaveCount(0, { timeout: 9000 });
      await shot(page, 'save-notice-hidden');
      await open(page);
      await expect(page.getByLabel('Retry failed deliveries')).toHaveValue(next);
    } finally {
      await open(page);
      const field = page.getByLabel('Retry failed deliveries');
      if ((await field.inputValue()) !== was) {
        await field.selectOption(was);
        await save(page).click();
        await expect(page.locator('#sf-main').getByText(/Settings (updated|saved)/)).toBeVisible();
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, 'webhooks-390');
  });

  test('the signing secret opens empty, Cancel restores it, and no value is in the page', async ({ page }) => {
    await open(page);
    // A site that has no secret yet gets a throwaway one for this test, removed at the end.
    const added = (await page.getByText('Saved', { exact: true }).count()) === 0;
    try {
      if (added) {
        await page.getByRole('button', { name: 'Add secret key' }).click();
        await page.locator('input[type="password"]').fill(['sf', 'test', String(Date.now())].join('-'));
        await save(page).click();
        await expect(page.locator('#sf-main').getByText(/Settings (updated|saved)/)).toBeVisible();
        await open(page);
      }
      await expect(page.getByText('Saved', { exact: true })).toBeVisible();
      await expect(page.locator('input[type="password"]')).toHaveCount(0);
      await page.getByRole('button', { name: 'Replace' }).focus();
      await shot(page, 'secret-focus');
      await shot(page, 'secret-saved');
      await page.getByRole('button', { name: 'Replace' }).click();
      const input = page.locator('input[type="password"]');
      await expect(input).toHaveValue('');
      for (const [attr, value] of [['autocomplete', 'new-password'], ['data-1p-ignore', 'true'], ['data-lpignore', 'true'], ['data-bwignore', 'true'], ['data-form-type', 'other']]) {
        await expect(input).toHaveAttribute(attr, value);
      }
      await shot(page, 'secret-open');
      await page.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.locator('input[type="password"]')).toHaveCount(0);
      await expect(page.getByText('Saved', { exact: true })).toBeVisible();
      await expect(save(page)).toBeDisabled();

      // Generate is not in the closed row. It lives in the open field and shows the new secret in plain text so it can be copied; it is never saved here.
      await expect(page.getByRole('button', { name: 'Generate' })).toHaveCount(0);
      await page.getByRole('button', { name: 'Replace' }).click();
      await shot(page, 'secret-replacing');
      await page.getByRole('button', { name: 'Generate' }).click();
      const shown = page.locator('.sf-secret-field__open input');
      await expect(shown).toHaveAttribute('type', 'text');
      await expect(shown).toHaveValue(/^[0-9a-f]{40}$/);
      for (const [attr, value] of [['autocomplete', 'new-password'], ['data-1p-ignore', 'true'], ['data-lpignore', 'true'], ['data-bwignore', 'true'], ['data-form-type', 'other']]) {
        await expect(shown).toHaveAttribute(attr, value);
      }
      await expect(page.getByText('Copy this secret now. After you save, it is not shown again.')).toBeVisible();
      await expect(save(page)).toBeEnabled();
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
      await page.locator('.sf-secret-field').getByRole('button', { name: 'Copy', exact: true }).click();
      await expect(page.locator('.sf-secret-field').getByRole('button', { name: 'Copied' })).toBeVisible();
      await shot(page, 'secret-generated-1440');
      await page.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.locator('.sf-secret-field__open')).toHaveCount(0);
      await expect(page.getByText('Saved', { exact: true })).toBeVisible();
      await expect(save(page)).toBeDisabled();
    } finally {
      if (added) {
        await open(page);
        const remove = page.getByRole('button', { name: 'Remove' });
        if (await remove.count()) {
          await remove.click();
          await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
          await save(page).click();
          await expect(page.locator('#sf-main').getByText(/Settings (updated|saved)/)).toBeVisible();
        }
      }
    }
  });

  test('Send test request shows the result in a notice', async ({ page }) => {
    await page.route(/webhooks(\/|%2F)test/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { ok: true, message: 'Delivered. The endpoint answered HTTP 200 in 5 ms.' } }) })
    );
    await open(page);
    await page.getByLabel('URL', { exact: true }).fill('https://example.com/hook');
    await page.getByRole('button', { name: 'Send test request' }).click();
    await expect(page.locator('.sf-inline-notice--success')).toContainText('Delivered.');
    await shot(page, 'test-result');
  });

  test('Disconnect asks first and Cancel keeps the connection', async ({ page }) => {
    const answer = async (route) => {
      if (route.request().method() !== 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { ...CONNECTED, status: 'none', has_key: false } }) });
      const url = route.request().url();
      if (/email-marketing(\/|%2F)brevo(\?|&|$)/.test(url)) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: CONNECTED }) });
      }
      const res = await route.fetch();
      const json = await res.json();
      const all = json.data ?? json;
      if (all.services?.brevo) all.services.brevo = { ...all.services.brevo, ...CONNECTED };
      return route.fulfill({ response: res, json });
    };
    await page.route(/integrations(\/|%2F)email-marketing(?!(\/|%2F)(banner|lists|fields))/, answer);
    // The page starts with the service state it was sent; moving the clock on makes it stale, so the screen asks again and gets the routed answer.
    await page.clock.install();
    await open(page, EMAIL);
    await page.clock.fastForward('02:00');
    await shot(page, 'email-grid');
    await expect(page.getByRole('heading', { name: 'Services' })).toBeVisible();
    await page.locator('.sf-svc-tile[data-service="brevo"] .sf-svc-tile__open').click();
    await expect(page.getByRole('heading', { name: 'Connection', exact: true })).toBeVisible();
    await shot(page, 'brevo-1440');
    await page.getByRole('button', { name: 'Disconnect' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Disconnect Brevo?');
    await expect(dialog).toContainText('The saved API key is removed from this site.');
    await shot(page, 'disconnect-confirm');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Change key' })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, 'brevo-390');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await page.evaluate(() => { const a = document.querySelector('.sf-ext-head__aside'); return !a || a.getBoundingClientRect().right <= window.innerWidth; })).toBe(true);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
});
