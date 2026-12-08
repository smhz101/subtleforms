/**
 * Settings > Logs: the data kit. Log requests are routed with fixture rows so
 * the test does not depend on what the site has logged.
 */
const { test, expect } = require('@playwright/test');
const { loginPage } = require('./helpers');

const LOGS = '/wp-admin/admin.php?page=subtleforms-settings#tab=logs';
const shot = (page, name) =>
  process.env.SF_SHOTS ? page.screenshot({ path: `${process.env.SF_SHOTS}/${name}.png`, fullPage: true }) : null;

const LONG = 'The webhook endpoint answered slowly and then closed the connection before the body was complete, so the delivery was marked as failed and will not be retried automatically.';
const ROWS = [
  { id: 3, created_at: '2026-12-01 09:30:00', level: 'error', form_id: 3, form_title: 'Contact', message: LONG, method: 'POST', url: 'https://hooks.example/long/path', http_status: 500, duration_ms: 1200, error: 'cURL error 52: empty reply', response: '{"ok":false}' },
  { id: 2, created_at: '2026-12-01 09:20:00', level: 'warning', form_id: 3, form_title: 'Contact', message: 'Slow response' },
  { id: 1, created_at: '2026-12-01 09:10:00', level: 'info', form_id: 3, form_title: 'Contact', message: 'Entry sent' },
];
const API_ROWS = [{ id: 1, created_at: '2026-12-01 09:00:00', method: 'GET', route: '/forms', status: 200, user_id: 1, duration_ms: 12 }];

/** Route the log requests; `seen` collects the Activity and Webhooks request URLs. */
async function routeLogs(page, { rows = ROWS } = {}) {
  const seen = [];
  await page.route(
    (url) => /tools(\/|%2F)(api-)?logs/.test(url.href),
    (route) => {
      const url = route.request().url();
      const api = /api-logs/.test(url);
      if (!api) seen.push(url);
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ total: api ? API_ROWS.length : rows.length, rows: api ? API_ROWS : rows }),
      });
    }
  );
  return seen;
}

async function open(page) {
  await page.goto(LOGS);
  await page.reload();
  await expect(page.locator('.sf-logs-card')).toBeVisible({ timeout: 30000 });
}

test.describe('Settings Logs', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    if (!process.env.SF_NO_LOGIN) await loginPage(page);
  });

  test('Activity shows a table and no Save button', async ({ page }) => {
    await routeLogs(page);
    await open(page);
    await expect(page.locator('.sf-logs-card table')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
    await expect(page.locator('.sf-status-badge--danger').first()).toHaveText('Error');
    await shot(page, 'activity-1440');
  });

  test('empty Activity shows the empty state', async ({ page }) => {
    await routeLogs(page, { rows: [] });
    await open(page);
    await expect(page.locator('.sf-logs-card').getByText('Nothing here yet.')).toBeVisible();
    await shot(page, 'empty-1440');
  });

  test('the Level filter sends level in the request', async ({ page }) => {
    const seen = await routeLogs(page);
    await open(page);
    await page.getByLabel('Level').selectOption('error');
    await expect.poll(() => seen.some((url) => /level=error/.test(url))).toBe(true);
  });

  test('a row opens a detail with the keyboard and Escape returns focus to the row', async ({ page }) => {
    await routeLogs(page);
    await open(page);
    const row = page.locator('.sf-data-table-kit tbody tr').first();
    await row.focus();
    await shot(page, 'row-focus-1440');
    await page.keyboard.press('Enter');
    const modal = page.locator('.sf-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('cURL error 52');
    await expect(modal).toContainText('{"ok":false}');
    await shot(page, 'detail-1440');
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    await expect(row).toBeFocused();
  });

  test('switching to API and back updates the section in the address', async ({ page }) => {
    await routeLogs(page);
    await open(page);
    await page.getByRole('tab', { name: 'API' }).click();
    await expect(page).toHaveURL(/section=api/);
    await expect(page.locator('.sf-logs-card')).toContainText('/forms');
    await shot(page, 'api-1440');
    await page.getByRole('tab', { name: 'Activity' }).click();
    await expect(page).toHaveURL(/section=activity/);
  });

  test('an old section link opens that tab', async ({ page }) => {
    await routeLogs(page);
    await page.goto(LOGS + '&section=api');
    await page.reload();
    await expect(page.getByRole('tab', { name: 'API' })).toHaveAttribute('aria-selected', 'true', { timeout: 30000 });
    await expect(page.locator('.sf-logs-card')).toContainText('/forms');
  });

  test('the tab row has no vertical scrollbar and arrow keys move between tabs', async ({ page }) => {
    await routeLogs(page);
    await open(page);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const m = await page.getByRole('tablist').evaluate((el) => ({ h: el.scrollHeight, c: el.clientHeight }));
      expect(m.h).toBeLessThanOrEqual(m.c);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('tab', { name: 'Activity' }).focus();
    await shot(page, 'tab-focus-1440');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Webhooks' })).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/section=webhooks/);
  });

  test('at 390px the table scrolls inside its card and the page does not', async ({ page }) => {
    await routeLogs(page);
    await open(page);
    await page.setViewportSize({ width: 390, height: 844 });
    const scroll = page.locator('.sf-data-table-kit__scroll');
    await expect(scroll).toBeVisible();
    const metrics = await scroll.evaluate((el) => ({ inner: el.scrollWidth, outer: el.clientWidth }));
    expect(metrics.inner).toBeGreaterThan(metrics.outer);
    const page_ = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(page_).toBeLessThanOrEqual(0);
    await shot(page, 'activity-390');
    await page.locator('.sf-data-table-kit tbody tr').first().click();
    await shot(page, 'detail-390');
  });
});
