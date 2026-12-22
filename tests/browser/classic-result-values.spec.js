/**
 * Issue 330: a form posted without AJAX that comes back with a server error
 * shows the plain answers again, but not the password, and the page holds no
 * password value. A successful post still fills the confirmation's merge tags
 * and the page holds no password value either.
 */
const { test, expect } = require('@playwright/test');
const { adminApi, publishForm, cleanup, waitForForm, BASE } = require('./helpers');

let client;
let form;
let blockPageId;
let thanksForm;
let thanksPageId;

test.beforeAll(async () => {
  client = await adminApi();
  form = await publishForm(client, {
    title: `Classic result ${Date.now()}`,
    fields: [
      { id: 'n', key: 'name', type: 'text', label: 'Name' },
      { id: 'e', key: 'email', type: 'email', label: 'Email' },
      { id: 'p', key: 'secret', type: 'password', label: 'Secret' },
      { id: 'c', key: 'code', type: 'text', label: 'Code', required: true },
    ],
  });
  const page = await client.call('POST', '/wp/v2/pages', {
    title: 'Classic result block page',
    status: 'publish',
    content: `<!-- wp:subtleforms/form {"formId":${form.id},"ajax":false} /-->`,
  });
  blockPageId = page.body?.id;

  thanksForm = await publishForm(client, {
    title: `Classic thanks ${Date.now()}`,
    metadata: { confirmation: { type: 'message', message: 'Thanks {name}' } },
    fields: [
      { id: 'n', key: 'name', type: 'text', label: 'Name' },
      { id: 'p', key: 'secret', type: 'password', label: 'Secret' },
    ],
  });
  const thanksPage = await client.call('POST', '/wp/v2/pages', {
    title: 'Classic thanks block page',
    status: 'publish',
    content: `<!-- wp:subtleforms/form {"formId":${thanksForm.id},"ajax":false} /-->`,
  });
  thanksPageId = thanksPage.body?.id;
});

test.afterAll(async () => {
  if (blockPageId) await client.call('DELETE', `/wp/v2/pages/${blockPageId}?force=true`);
  if (thanksPageId) await client.call('DELETE', `/wp/v2/pages/${thanksPageId}?force=true`);
  await cleanup(client, form);
  await cleanup(client, thanksForm);
});

test('a classic post with a server error refills plain answers and leaves the password out', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await page.goto(`/?page_id=${blockPageId}`);
  await waitForForm(page);
  await page.getByLabel('Name').fill('Ada Classic');
  await page.getByLabel('Email').fill('ada.classic@example.com');
  await page.getByLabel('Secret').fill('Zq9-never-in-page');
  await page.getByLabel('Code').fill('abc');
  // Past the time trap.
  await page.waitForTimeout(3200);

  // Drop the required answer on the way out so the server answers with an error.
  await page.route('**/*', async (route) => {
    const request = route.request();
    if (request.method() !== 'POST' || !request.isNavigationRequest()) return route.continue();
    const body = new URLSearchParams(request.postData() || '');
    body.delete('data[code]');
    return route.continue({ postData: body.toString() });
  });
  await page.getByRole('button', { name: /send|submit/i }).first().click();

  await expect(page.locator('.subtleforms-error[role="alert"], .subtleforms-field-error').first()).toBeVisible({ timeout: 20000 });
  await expect(page.getByLabel('Name')).toHaveValue('Ada Classic');
  await expect(page.getByLabel('Email')).toHaveValue('ada.classic@example.com');
  await expect(page.getByLabel('Secret')).toHaveValue('');
  expect(await page.content()).not.toContain('Zq9-never-in-page');
  await context.close();
});

test('a successful classic post fills the confirmation merge tag and leaves the password out', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await page.goto(`/?page_id=${thanksPageId}`);
  await waitForForm(page);
  await page.getByLabel('Name').fill('Ada');
  await page.getByLabel('Secret').fill('Zq9-thanks-never-in-page');
  // Past the time trap.
  await page.waitForTimeout(3200);

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'load' }),
    page.getByRole('button', { name: /send|submit/i }).first().click(),
  ]);

  await expect(page.getByText('Thanks Ada')).toBeVisible({ timeout: 20000 });
  expect(await page.content()).not.toContain('Zq9-thanks-never-in-page');
  await context.close();
});
