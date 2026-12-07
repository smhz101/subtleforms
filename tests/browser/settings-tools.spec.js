/**
 * Settings > Tools: Transfer and Migrate in cards, the export request, the
 * plugin RadioCards by keyboard, and the export file drop zone. Every request
 * that would write is routed, so no forms or entries are created.
 */
const { test, expect } = require('@playwright/test');
const { loginPage } = require('./helpers');

const TOOLS = '/wp-admin/admin.php?page=subtleforms-settings#tab=tools';
// The admin screen scrolls inside its own frame, so a tall viewport shows the whole tab.
const shot = async (page, name) => {
  if (!process.env.SF_SHOTS) return;
  const size = page.viewportSize();
  await page.setViewportSize({ width: size.width, height: size.width > 800 ? 1800 : 2600 });
  await page.screenshot({ path: `${process.env.SF_SHOTS}/${name}.png` });
  await page.setViewportSize(size);
};
const json = (route, data, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });

const SOURCES = [
  { id: 'cf7', label: 'Contact Form 7', count: 2, active: true },
  { id: 'gravityforms', label: 'Gravity Forms', count: 1, active: false },
  { id: 'fluentform', label: 'Fluent Forms', count: 0, active: false },
];
const FORMS = {
  cf7: [
    { id: '1', title: 'CF7 contact', fields: 4, entries: 0, imported: [] },
    { id: '2', title: 'CF7 quote', fields: 6, entries: 0, imported: [] },
  ],
  gravityforms: [{ id: '9', title: 'GF newsletter', fields: 2, entries: 0, imported: [] }],
};

async function routeSources(page) {
  await page.route(/tools\/migrate\/sources(\?|$)/, (route) => json(route, SOURCES));
  await page.route(/tools\/migrate\/sources\/(\w+)\/forms/, (route) => {
    const id = route.request().url().match(/sources\/(\w+)\/forms/)[1];
    return json(route, FORMS[id] || []);
  });
}

async function open(page, section) {
  await page.goto(TOOLS);
  await page.reload();
  const tabs = page.getByRole('tablist', { name: 'Tools sections' });
  await expect(tabs).toBeVisible({ timeout: 30000 });
  if (section) await tabs.getByRole('tab', { name: section }).click();
}

const FORMS_60 = Array.from({ length: 60 }, (_, i) => ({
  id: 1000 + i,
  title: `Fixture form ${i + 1}`,
  status: i % 5 ? 'draft' : 'published',
}));
// Gives the Tools forms list 60 forms without creating any.
async function routeForms(page) {
  await page.route(/\/subtleforms\/v1\/forms\?/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: FORMS_60 }) })
  );
}

async function dropFile(page, selector, name, type, body = '{}') {
  await page.evaluate(
    ([sel, fileName, fileType, content]) => {
      const dt = new DataTransfer();
      dt.items.add(new File([content], fileName, { type: fileType }));
      document.querySelector(sel).dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    },
    [selector, name, type, body]
  );
}

test.describe('Settings Tools', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    if (!process.env.SF_NO_LOGIN) await loginPage(page);
  });

  test('Transfer shows the Forms and Submissions cards and no Save button', async ({ page }) => {
    await open(page, 'Transfer');
    await expect(page.locator('.sf-card .sf-card__title', { hasText: 'Forms' })).toBeVisible();
    await expect(page.locator('.sf-card .sf-card__title', { hasText: 'Submissions' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeVisible();
    await shot(page, 'transfer-1440');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, 'transfer-390');
  });

  test('the tab row has no vertical scrollbar, and the section param opens a tab', async ({ page }) => {
    await page.goto(`${TOOLS}&section=migrate`);
    await page.reload();
    const tabs = page.getByRole('tablist', { name: 'Tools sections' });
    await expect(tabs).toBeVisible({ timeout: 30000 });
    await expect(tabs.getByRole('tab', { name: 'Migrate' })).toHaveAttribute('aria-selected', 'true');
    const box = await tabs.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, oy: getComputedStyle(el).overflowY }));
    expect(box.sh).toBeLessThanOrEqual(box.ch);
    expect(['hidden', 'clip']).toContain(box.oy);
    await tabs.getByRole('tab', { name: 'Transfer' }).focus();
    await shot(page, 'tab-focus');
  });

  test('with 60 forms the list scrolls inside the card, search plus Select all shown ticks only the shown ones, and the ticked ids are exported', async ({ page }) => {
    await routeForms(page);
    await open(page, 'Transfer');
    const list = page.locator('.sf-tools__list');
    await expect(list.getByText(/^Fixture form 1 \(/)).toBeVisible();
    const m = await list.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
    expect(m.sh).toBeGreaterThan(m.ch);
    expect(m.ch).toBeLessThanOrEqual(300);
    const h1 = await page.evaluate(() => document.documentElement.scrollHeight);
    await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(h1);
    await list.evaluate((el) => (el.scrollTop = 0));
    await shot(page, 'transfer-1440-many');
    await expect(page.getByText('None ticked: every form is exported')).toBeVisible();
    await page.getByPlaceholder('Find a form').fill('form 5');
    await expect(page.getByText('Select all shown (11)')).toBeVisible();
    await shot(page, 'transfer-search');
    await page.getByLabel('Select all shown (11)').check();
    await expect(page.getByText('11 of 60 ticked')).toBeVisible();
    await page.getByPlaceholder('Find a form').fill('zzzz');
    await expect(page.getByText('No forms match.')).toBeVisible();
    await page.getByPlaceholder('Find a form').fill('');
    const seen = [];
    await page.route(/tools\/forms\/export/, (route) => {
      seen.push(route.request().url());
      return json(route, { forms: [] });
    });
    await page.getByRole('button', { name: 'Export forms' }).click();
    await expect(page.locator('.sf-inline-notice--success')).toContainText('Forms exported.');
    const ids = new URL(seen[0]).searchParams.get('ids').split(',').map(Number).sort();
    expect(ids).toEqual([1004, ...Array.from({ length: 10 }, (_, i) => 1049 + i)]);
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, 'transfer-390-many');
  });

  test('Export forms asks for the export, and the notice can be dismissed', async ({ page }) => {
    await open(page, 'Transfer');
    const seen = [];
    await page.route(/tools\/forms\/export/, (route) => {
      seen.push(route.request().url());
      return json(route, { forms: [] });
    });
    await page.getByRole('button', { name: 'Export forms' }).click();
    const notice = page.locator('.sf-inline-notice--success');
    await expect(notice).toContainText('Forms exported.');
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatch(/tools\/forms\/export/);
    await shot(page, 'result-notice');
    await notice.getByRole('button', { name: 'Dismiss' }).click();
    await expect(notice).toHaveCount(0);
  });

  test('Migrate: arrow keys move the plugin choice and the forms list follows', async ({ page }) => {
    await routeSources(page);
    await open(page, 'Migrate');
    const cards = page.locator('.sf-radio-cards input[type="radio"]');
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(2)).toBeDisabled();
    await expect(page.getByText('CF7 contact')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import', exact: true })).toBeDisabled();
    await page.getByText('CF7 contact').click();
    await expect(page.getByRole('button', { name: 'Import 1 form' })).toBeEnabled();
    await page.getByText('CF7 contact').click();
    await cards.nth(0).focus();
    await page.keyboard.press('Shift');
    await page.keyboard.press('ArrowRight');
    await expect(cards.nth(1)).toBeChecked();
    await expect(page.getByText('GF newsletter')).toBeVisible();
    await expect(page.getByText('CF7 contact')).toHaveCount(0);
    await shot(page, 'radio-focus');
    await shot(page, 'migrate-1440');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, 'migrate-390');
  });

  test('Migrate: a long forms list scrolls inside its own area', async ({ page }) => {
    await page.route(/tools\/migrate\/sources(\?|$)/, (route) => json(route, SOURCES));
    await page.route(/tools\/migrate\/sources\/(\w+)\/forms/, (route) =>
      json(route, Array.from({ length: 32 }, (_, i) => ({ id: String(i + 1), title: `CF7 form ${i + 1}`, fields: 3 + (i % 9), entries: 0, imported: i < 3 ? [{ id: 1 }] : [] })))
    );
    await open(page, 'Migrate');
    const list = page.locator('.sf-import__list');
    await expect(list.getByText('CF7 form 1', { exact: true })).toBeVisible();
    const m = await list.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
    expect(m.sh).toBeGreaterThan(m.ch);
    expect(m.ch).toBeLessThanOrEqual(300);
    await page.getByText('Select all', { exact: true }).click();
    await expect(page.getByText('32 of 32 ticked')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import 32 forms' })).toBeEnabled();
    await list.evaluate((el) => (el.scrollTop = 200));
    await shot(page, 'migrate-1440-cf7-scrolled');
  });

  test('Migrate: a dropped export file shows the preview, a .txt shows the error', async ({ page }) => {
    await routeSources(page);
    await open(page, 'Migrate');
    await page.route(/tools\/migrate\/preview/, (route) =>
      json(route, { source: 'gravityforms', forms: [{ title: 'Fixture form', fields: 3, notes: ['Entries are not imported.'] }] })
    );
    const zone = page.locator('.sf-dropzone');
    await zone.scrollIntoViewIfNeeded();
    await zone.dispatchEvent('dragover');
    await expect(zone).toHaveClass(/is-over/);
    await shot(page, 'dropzone-dragover');
    await dropFile(page, '.sf-dropzone', 'forms.json', 'application/json', JSON.stringify({ 0: { title: 'Fixture form', fields: [] } }));
    await expect(page.locator('.sf-tools__preview')).toContainText('Fixture form');
    await expect(page.getByRole('button', { name: 'Create draft forms' })).toBeVisible();
    await shot(page, 'preview');
    await dropFile(page, '.sf-dropzone', 'notes.txt', 'text/plain', 'hello');
    await expect(page.locator('.sf-dropzone__error')).toHaveText('That file type is not supported.');
    await shot(page, 'dropzone-error');
  });

  test('Migrate: the progress bar shows while a form is imported', async ({ page }) => {
    await routeSources(page);
    await open(page, 'Migrate');
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    await page.route(/tools\/migrate\/sources\/cf7\/import/, async (route) => {
      await gate;
      return json(route, [{ source_id: '1', title: 'CF7 contact', status: 'imported', form_id: 5, fields: 4, notes: [], edit_url: '#' }]);
    });
    await page.getByText('CF7 contact').click();
    await page.getByRole('button', { name: 'Import 1 form' }).click();
    await expect(page.locator('.sf-progress [role="status"]')).toHaveText('Importing 1 of 1');
    await expect(page.locator('.sf-progress progress')).toHaveAttribute('max', '1');
    await shot(page, 'progress');
    release();
    await expect(page.getByRole('heading', { name: 'Import results' })).toBeVisible();
  });

  test('RTL layout', async ({ page }) => {
    await routeSources(page);
    await open(page, 'Migrate');
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl';
      document.body.classList.add('rtl');
    });
    await expect(page.locator('.sf-radio-cards')).toBeVisible();
    await shot(page, 'rtl');
  });
});
