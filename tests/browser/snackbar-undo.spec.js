/**
 * #343: the snackbar and its Undo button sit inside the window at desktop and
 * phone widths, and a real click on Undo restores the entry. A saved
 * delete_behavior changes nothing: "Delete permanently" is offered in the
 * Trash only, and asks first.
 */
const { test, expect } = require('@playwright/test');
const { entryMenuItem, adminApi, publishForm, cleanup, entries, loginPage, BASE, spamToken } = require('./helpers');

let client;
let form;
let originalBehavior;

/** Save the delete behaviour; wait when the settings route asks to slow down. */
async function setBehavior(value) {
  let saved;
  for (let attempt = 0; attempt < 3; attempt++) {
    saved = await client.call('PUT', '/settings', { delete_behavior: value });
    if (saved.status !== 429) break;
    const seconds = Number(saved.body?.error?.meta?.retry_after) || 30;
    await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
  }
  expect(saved.status, JSON.stringify(saved.body)).toBeLessThan(300);
}

test.beforeAll(async ({ playwright }) => {
  client = await adminApi();
  const current = await client.call('GET', '/settings');
  // The raw answer is { data: { success, data: settings } }.
  originalBehavior = current.body.data.data.delete_behavior;
  expect(['soft', 'hard']).toContain(originalBehavior);
  await setBehavior('soft');

  form = await publishForm(client, { title: `Snackbar undo ${Date.now()}`, fields: [{ id: 'n', key: 'name', type: 'text', label: 'Name' }] });
  const anon = await playwright.request.newContext({ baseURL: BASE });
  const sent = await anon.post('/wp-json/subtleforms/v1/submit', {
    data: { form_id: form.id, data: { name: 'Ada', form_rendered_at: await spamToken(anon, form.id) } },
  });
  expect(sent.status()).toBe(200);
});

test.afterAll(async () => {
  if (originalBehavior) await setBehavior(originalBehavior);
  if (form) await cleanup(client, form);
});

const listUrl = () => `/wp-admin/admin.php?page=subtleforms-submissions&form_id=${form.id}`;
const rows = (page) => page.locator('.sf-data-table__table tbody tr, .sf-data-table__compact-list > li');

/** Open the entry row's "More actions" menu and return the item. The WordPress toolbar has menu items too, so look in the popover. */
async function rowMenuItem(page, name) {
  await rows(page).first().getByRole('button', { name: /^More actions for entry #/ }).click();
  return page.locator('.components-popover').getByRole('menuitem', { name, exact: true });
}

/** The whole element is in the window, once the slide-in has finished. */
async function expectInside(locator, viewport) {
  await expect(async () => {
    const box = await locator.boundingBox();
    expect(box).not.toBeNull();
    expect(box.width).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(0);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  }).toPass({ timeout: 3000 });
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`the snackbar and Undo are on screen at ${viewport.width}px, and Undo restores the entry`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await loginPage(page);
    await page.goto(listUrl());
    await expect(rows(page)).toHaveCount(1, { timeout: 30000 });

    await (await rowMenuItem(page, 'Move to Trash')).click();
    const snackbar = page.locator('.components-snackbar').filter({ hasText: 'moved to the Trash' });
    await expect(snackbar).toBeVisible();
    await expect(rows(page)).toHaveCount(0);

    await expectInside(snackbar, viewport);
    const undo = snackbar.getByRole('button', { name: 'Undo' });
    await expectInside(undo, viewport);

    // A real click: no force, so anything over the button would fail it.
    await undo.click();
    await expect(rows(page)).toHaveCount(1, { timeout: 30000 });
    await expect.poll(async () => (await entries(client, form.id)).length).toBe(1);
  });
}

test('in the Trash, Delete permanently asks first and Cancel keeps the entry', async ({ page }) => {
  await setBehavior('hard');
  const [first] = await entries(client, form.id);
  await client.call('DELETE', `/submissions/${first.id}`);
  const trashUrl = `${listUrl()}&tab=trash`;
  const inTrash = async () => (await client.call('GET', `/submissions?status=trash&form_id=${form.id}`)).body.data;
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginPage(page);
    await page.goto(listUrl());
    await page.getByRole('tab', { name: /^Trash/ }).click();
    await expect(rows(page)).toHaveCount(1, { timeout: 30000 });
    const dialog = page.getByRole('dialog');

    // The row menu.
    await expect(await rowMenuItem(page, 'Move to Trash')).toHaveCount(0);
    await page.locator('.components-popover').getByRole('menuitem', { name: 'Delete permanently', exact: true }).click();
    await expect(dialog).toContainText('cannot be undone');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(rows(page)).toHaveCount(1);

    // The reading pane.
    await page.goto(`${trashUrl}&submission_id=${first.id}`);
    const pane = page.locator('.sf-inbox-entry');
    await expect(pane.getByRole('button', { name: 'More actions' })).toBeVisible({ timeout: 30000 });
    const erase = await entryMenuItem(page, 'Delete permanently');
    await expect(erase).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Move to Trash', exact: true })).toHaveCount(0);
    await erase.click();
    await expect(dialog).toContainText('cannot be undone');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    expect(await inTrash()).toHaveLength(1);

    // The bulk button.
    await page.goto(listUrl());
    await page.getByRole('tab', { name: /^Trash/ }).click();
    await expect(rows(page)).toHaveCount(1, { timeout: 30000 });
    await page.getByRole('checkbox', { name: /^Select row/ }).first().check();
    await page.locator('.sf-data-table__bulk-actions').getByRole('button', { name: 'Delete permanently' }).click();
    await expect(dialog).toContainText('cannot be undone');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);

    await expect(rows(page)).toHaveCount(1);
    expect(await inTrash()).toHaveLength(1);
  } finally {
    await client.call('POST', `/submissions/${first.id}/restore`);
    await setBehavior('soft');
  }
});

test.describe('Forms list delete behaviour (#343)', () => {
  const formsUrl = '/wp-admin/admin.php?page=subtleforms-forms';
  const fields = [{ id: 'n', key: 'name', type: 'text', label: 'Name' }];

  async function openRowMenu(page, title) {
    await page.goto(formsUrl, { waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: /^All/ }).waitFor({ timeout: 30000 });
    const row = page.locator('tr', { hasText: title });
    await row.getByTitle('More actions').click();
  }

  async function withBehavior(behavior, run) {
    await setBehavior(behavior);
    try {
      await run();
    } finally {
      await setBehavior(originalBehavior);
    }
  }

  for (const saved of ['soft', 'hard']) {
  test(`saved ${saved}: the row menu moves the form to the Trash after a plain confirm`, async ({ page }) => {
    const title = `Trash ${saved} ${Date.now()}`;
    const made = await publishForm(client, { title, fields });
    try {
      await withBehavior(saved, async () => {
        await loginPage(page);
        await openRowMenu(page, title);
        await expect(page.getByRole('menuitem', { name: 'Delete permanently' })).toHaveCount(0);
        await page.getByRole('menuitem', { name: 'Move to Trash' }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        await expect(dialog).not.toContainText('cannot be undone');
        await dialog.getByRole('button', { name: 'Move to Trash' }).click();
        await expect(page.locator('tr', { hasText: title })).toHaveCount(0);
        await expect.poll(async () => {
          const body = (await client.call('GET', '/forms?status=trash&per_page=100')).body.data;
          const list = Array.isArray(body) ? body : body.items || [];
          return list.find((f) => Number(f.id) === Number(made.id))?.status;
        }).toBe('trash');
      });
    } finally {
      await cleanup(client, made);
    }
  });
  }

  test('in the Trash, the row menu asks first, Cancel keeps the form, confirming deletes it for good', async ({ page }) => {
    const title = `Delete for good ${Date.now()}`;
    const made = await publishForm(client, { title, fields });
    try {
      await client.call('DELETE', `/forms/${made.id}`);
      await loginPage(page);
      await page.goto(formsUrl, { waitUntil: 'domcontentloaded' });
      await page.getByRole('tab', { name: /^Trash/ }).click();
      const row = page.locator('tr', { hasText: title });
      await row.getByTitle('More actions').click();
      await expect(page.getByRole('menuitem', { name: 'Move to Trash' })).toHaveCount(0);
      await page.getByRole('menuitem', { name: 'Delete permanently' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText('cannot be undone');
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await expect(dialog).toHaveCount(0);
      expect((await client.call('GET', `/forms/${made.id}`)).status).toBe(200);

      await row.getByTitle('More actions').click();
      await page.getByRole('menuitem', { name: 'Delete permanently' }).click();
      await expect(dialog).toContainText('cannot be undone');
      await dialog.getByRole('button', { name: 'Delete permanently' }).click();
      await expect(row).toHaveCount(0);
      await expect.poll(async () => (await client.call('GET', `/forms/${made.id}`)).status).toBe(404);
    } finally {
      await cleanup(client, made);
    }
  });
});
