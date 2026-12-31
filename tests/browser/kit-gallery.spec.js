/**
 * Screenshot baselines of the kit gallery page (admin.php?page=subtleforms-kit)
 * at 1440 and 390 px: one image per section, and one per modal state. A change
 * to a shared admin component shows up here as a diff. Baselines are made in
 * CI (Linux); see "Gallery and baselines" in docs/dev/design-system.md.
 */
const { test, expect } = require('@playwright/test');
const { loginPage } = require('./helpers');

test.use({ reducedMotion: 'reduce', timezoneId: 'UTC', locale: 'en-US' });

// Tighter than the global 0.2% ratio and 0.2 per-pixel threshold, which let a
// text colour change from #eff0f2 to #ffffff pass (#315).
// Soft, so one differing section does not hide the rest.
const SHOT = { threshold: 0.05, maxDiffPixels: 100, maxDiffPixelRatio: undefined };

for (const width of [1440, 390]) {
  test(`kit gallery sections at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await loginPage(page);
    // A fixed date, so the date picker and "x hours ago" never move.
    await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
    await page.goto('/wp-admin/admin.php?page=subtleforms-kit');
    await page.locator('.sf-gallery__section').first().waitFor();
    await page.addStyleTag({ content: '* { caret-color: transparent !important; }' });

    const names = await page.locator('[data-section]').evaluateAll((els) => els.map((el) => el.dataset.section));
    expect(names.length).toBeGreaterThan(30);

    for (const name of names) {
      const section = page.locator(`#gallery-${name}`);
      // On a desktop the page scrolls inside the app frame, which would cut off
      // a section taller than the window: make the window fit it.
      const { height } = await section.boundingBox();
      const tall = width === 1440 && height > 740;
      if (tall) await page.setViewportSize({ width, height: Math.ceil(height) + 300 });
      await section.scrollIntoViewIfNeeded();

      // The focus state: keyboard focus on its first control.
      const focusState = section.locator('[data-state="focus"]');
      if (await focusState.count()) {
        await page.keyboard.press('Shift');
        await focusState.locator('button, input, textarea, select, [tabindex]').first().focus();
      }
      await expect.soft(section).toHaveScreenshot(`${name}-${width}.png`, SHOT);
      await page.evaluate(() => document.activeElement && document.activeElement.blur());

      // Modals and confirm dialogs: open each in turn. "Open the log" shows a
      // card on the entry screen, not a dialog.
      const openers = section.getByRole('button', { name: /^Open (?!the log|full page)/ });
      for (let i = 0; i < (await openers.count()); i++) {
        await openers.nth(i).click();
        const dialog = page.locator('.components-modal__frame');
        await expect(dialog).toBeVisible();
        await expect.soft(dialog).toHaveScreenshot(`${name}-dialog-${i + 1}-${width}.png`, SHOT);
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
      }
      if (tall) await page.setViewportSize({ width, height: 900 });
    }
  });
}
