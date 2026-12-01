/**
 * Visitor side of the upload fields (#234): drop zone, checks before upload,
 * progress with cancel and retry, previews, remove and keyboard use.
 *
 * Uploads go out as soon as a file is picked (POST /uploads). The free field
 * takes one file, so a drop of several keeps the first and says so.
 *
 *   SF_BASE_URL=https://sftest.test SF_ADMIN_USER=... SF_ADMIN_PASS=... \
 *     npx playwright test -c playwright.browser.config.js upload-visitor
 *
 * Screenshots go to test-results/shots/upload-visitor at 1440 and 390 px.
 */
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { adminApi, publishForm, cleanup, waitForForm, useBundleOverride } = require('./helpers');

const SHOTS = path.join(process.cwd(), 'test-results', 'shots', 'upload-visitor');
const WIDTHS = [1440, 390];
// 1x1 transparent PNG.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

let client;
let form;

test.beforeAll(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  client = await adminApi();
  form = await publishForm(client, {
    title: 'Upload visitor',
    fields: [
      { id: 'u1', key: 'docs', type: 'file_upload', label: 'Documents', allowedExtensions: 'pdf, png, txt', maxSize: 1048576 },
    ],
  });
});

test.afterAll(async () => {
  if (form) await cleanup(client, form);
});

test.beforeEach(async ({ page }) => {
  await useBundleOverride(page);
});

/** Drop in-page files on the zone. Each file: { name, type, base64 | size }. */
async function dropFiles(page, files) {
  await page.locator('.subtleforms-upload__zone').evaluate((zone, list) => {
    const dt = new DataTransfer();
    list.forEach((f) => {
      const bytes = f.base64
        ? Uint8Array.from(atob(f.base64), (c) => c.charCodeAt(0))
        : new Uint8Array(f.size || 10);
      dt.items.add(new File([bytes], f.name, { type: f.type || '' }));
    });
    ['dragenter', 'dragover', 'drop'].forEach((type) =>
      zone.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }))
    );
  }, files);
}

/** A stored-file answer, so the specs do not depend on the server's file checks. */
const stored = (route) => {
  const name = /filename="([^"]+)"/.exec(route.request().postData() || '')?.[1] || 'file.txt';
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: { id: `up-${Date.now()}`, name, size: 5, type: 'text/plain' } }),
  });
};

const open = async (page, width) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(form.url);
  await waitForForm(page);
};

for (const width of WIDTHS) {
  test(`drop several files keeps the first and shows a preview at ${width}px`, async ({ page }) => {
    await open(page, width);
    await page.route(/uploads/, stored);
    const zone = page.locator('.subtleforms-upload__zone');
    await expect(zone).toHaveAttribute('role', 'button');
    await dropFiles(page, [
      { name: 'pic.png', type: 'image/png', base64: PNG },
      { name: 'second.txt', type: 'text/plain' },
    ]);
    await expect(page.locator('.subtleforms-upload__item')).toHaveCount(1);
    await expect(page.locator('.subtleforms-upload__errors')).toContainText('Only one file can be added here.');
    await expect(page.locator('img.subtleforms-upload__thumb')).toBeVisible();
    await expect(page.locator('.subtleforms-upload [role="status"]')).toContainText(/pic\.png (added|uploaded)\./);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: path.join(SHOTS, `preview-${width}.png`), fullPage: true });
  });

  test(`too big and wrong type files are refused at ${width}px`, async ({ page }) => {
    await open(page, width);
    let sent = 0;
    await page.route(/uploads/, (route) => {
      sent += 1;
      route.continue();
    });
    await dropFiles(page, [{ name: 'huge.pdf', type: 'application/pdf', size: 2 * 1024 * 1024 }]);
    await expect(page.locator('.subtleforms-upload__errors')).toContainText('huge.pdf is too big. The limit is 1.0 MB.');
    await expect(page.locator('.subtleforms-upload__zone')).toHaveClass(/is-refused/);
    await page.locator('.subtleforms-upload__dismiss').click();
    await dropFiles(page, [{ name: 'run.exe', type: 'application/octet-stream' }]);
    await expect(page.locator('.subtleforms-upload__errors')).toContainText('run.exe is not an allowed file type. Allowed: pdf, png, txt.');
    await expect(page.locator('.subtleforms-upload__zone')).not.toHaveClass(/is-refused/, { timeout: 4000 });
    await page.screenshot({ path: path.join(SHOTS, `refused-${width}.png`), fullPage: true });
    expect(sent).toBe(0);
  });
}

test('a file type icon shows for a document', async ({ page }) => {
  await open(page, 1440);
  await dropFiles(page, [{ name: 'notes.txt', type: 'text/plain' }]);
  await expect(page.locator('.subtleforms-upload__icon svg')).toBeVisible();
});

test('cancel stops an upload and removes the row', async ({ page }) => {
  await open(page, 1440);
  await page.route(/uploads/, () => {}); // never answers
  await dropFiles(page, [{ name: 'slow.txt', type: 'text/plain' }]);
  await expect(page.locator('.subtleforms-upload').getByRole('progressbar')).toBeVisible();
  await expect(page.locator('.subtleforms-upload__percent')).toBeVisible();
  await page.locator('.subtleforms-upload').getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.locator('.subtleforms-upload__item')).toHaveCount(0);
  await expect(page.locator('.subtleforms-upload [role="status"]')).toContainText('slow.txt removed.');
  await expect(page.locator('.subtleforms-upload__zone')).toBeVisible();
});

test('a failed upload can be retried', async ({ page }) => {
  await open(page, 1440);
  let calls = 0;
  await page.route(/uploads/, (route) => {
    calls += 1;
    return calls === 1 ? route.abort('failed') : stored(route);
  });
  await dropFiles(page, [{ name: 'retry.txt', type: 'text/plain' }]);
  await expect(page.locator('.subtleforms-upload__failed')).toHaveText('retry.txt could not be uploaded.');
  await page.screenshot({ path: path.join(SHOTS, 'failed-1440.png'), fullPage: true });
  await page.locator('.subtleforms-upload').getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.locator('.subtleforms-upload__failed')).toHaveCount(0);
  await expect(page.locator('.subtleforms-upload [role="status"]')).toContainText('retry.txt uploaded.');
  expect(calls).toBe(2);
});

test('submit waits while a file is uploading', async ({ page }) => {
  await open(page, 1440);
  await page.route(/uploads/, () => {}); // never answers
  await dropFiles(page, [{ name: 'slow.txt', type: 'text/plain' }]);
  await expect(page.locator('.subtleforms-upload').getByRole('progressbar')).toBeVisible();
  await page.locator('button[type="submit"]').click();
  await expect(page.getByText('Wait for your files to finish uploading.')).toBeVisible();
});

test('a file can be removed', async ({ page }) => {
  await open(page, 1440);
  await page.route(/uploads/, stored);
  await dropFiles(page, [{ name: 'gone.txt', type: 'text/plain' }]);
  await expect(page.locator('.subtleforms-upload [role="status"]')).toContainText('gone.txt uploaded.');
  await page.getByRole('button', { name: 'Remove gone.txt' }).click();
  await expect(page.locator('.subtleforms-upload__item')).toHaveCount(0);
  await expect(page.locator('.subtleforms-upload [role="status"]')).toContainText('gone.txt removed.');
});

test('the zone works with the keyboard', async ({ page }) => {
  await open(page, 1440);
  await page.route(/uploads/, stored);
  const zone = page.locator('.subtleforms-upload__zone');
  for (const key of ['Enter', 'Space']) {
    await zone.focus();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press(key)]);
    await chooser.setFiles({ name: `${key}.txt`, mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(page.locator('.subtleforms-upload [role="status"]')).toContainText(`${key}.txt uploaded.`);
    await page.getByRole('button', { name: `Remove ${key}.txt` }).click();
  }
});
