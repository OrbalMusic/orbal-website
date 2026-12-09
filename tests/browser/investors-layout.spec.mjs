import { expect, test } from '@playwright/test';

test('the opening, opportunity heading and chapter spacing follow the responsive design', async ({ page }) => {
  await page.goto('/investors/');
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height, gap] of [[1749, 1276, 468], [1440, 900, 468], [390, 760, 360], [320, 568, 360], [760, 390, null]]) {
    await page.setViewportSize({ width, height });
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const title = document.querySelector('.opportunity h2');
      const sentenceLines = [...title.querySelectorAll('.sentence')].map(span => {
        const range = document.createRange();
        range.selectNodeContents(span);
        return range.getClientRects().length;
      });
      return {
        hero: box('.opening').height,
        viewport: visualViewport.height,
        overflow: document.documentElement.scrollWidth - innerWidth,
        gap: box('.market .section-lead').top - box('.model').bottom,
        sentenceLines
      };
    });
    expect(Math.abs(layout.hero - layout.viewport)).toBeLessThanOrEqual(1);
    expect(layout.overflow).toBe(0);
    if (gap) expect(Math.abs(layout.gap - gap)).toBeLessThanOrEqual(1);
    if (width >= 1440) expect(layout.sentenceLines).toEqual([1, 1]);
  }
  await expect(page.locator('.stage')).toHaveCSS('border-bottom-width', '1px');
  await expect(page.locator('.solution-intro')).toHaveCSS('border-top-width', '0px');
});

test('chapters use Home’s entrance cue and Pause keeps new content readable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/investors/');
  await expect(page.locator('#headline')).toHaveAttribute('data-entry', 'settled');
  const title = page.locator('#opportunity-title');
  await expect(title).toHaveAttribute('data-entry', 'armed');
  await title.evaluate(async el => {
    scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight * 1.1, behavior: 'instant' });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await expect(title).toHaveAttribute('data-entry', 'armed');
  // Record the short playing phase even if it falls between two Playwright polls.
  const phases = await title.evaluate(el => new Promise(resolve => {
    const changes = [];
    const observer = new MutationObserver(records => {
      changes.push(...records.map(record => record.oldValue));
      if (el.dataset.entry === 'settled') {
        observer.disconnect();
        resolve(changes);
      }
    });
    observer.observe(el, { attributes: true, attributeFilter: ['data-entry'], attributeOldValue: true });
    scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight * .89, behavior: 'instant' });
  }));
  expect(phases).toContain('playing');
  await page.getByRole('button', { name: 'Pause page motion' }).click();
  await expect(page.locator('main [data-entry="armed"], main [data-entry="waiting"]')).toHaveCount(0);
  const request = page.getByRole('link', { name: 'Request access', exact: true });
  await request.focus();
  await expect(request).toHaveCSS('opacity', '1');
  await expect(request).toBeFocused();
});

test('the green and Ruby backgrounds play in view and fall back to fitted posters', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/investors/');
  const green = page.locator('.market video');
  const ruby = page.locator('.invitation video');
  await expect(green).not.toHaveAttribute('src');
  await expect(ruby).not.toHaveAttribute('src');
  await green.scrollIntoViewIfNeeded();
  await expect.poll(() => green.evaluate(v => !v.paused && v.currentTime > .1)).toBe(true);
  const compact = await page.evaluate(() => matchMedia('(max-width: 900px)').matches);
  await expect(green).toHaveAttribute('src', compact ? /green-phone\.mp4$/ : /green-wide\.mp4$/);
  await page.locator('.invitation-body').scrollIntoViewIfNeeded();
  await expect(ruby).toHaveAttribute('src', /ruby\.mp4$/);
  await expect(ruby).toHaveAttribute('data-ready', '');
  await expect.poll(() => ruby.evaluate(v => !v.paused && v.currentTime > .1)).toBe(true);
  await expect.poll(() => green.evaluate(v => v.paused)).toBe(true);
  await page.getByRole('button', { name: 'Pause page motion' }).click();
  await expect.poll(() => ruby.evaluate(v => v.paused)).toBe(true);
  const time = await ruby.evaluate(v => v.currentTime);
  await page.waitForTimeout(200);
  expect(await ruby.evaluate(v => v.currentTime)).toBeCloseTo(time, 2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(ruby).not.toHaveAttribute('src');
  await expect(green).not.toHaveAttribute('src');
  await expect(page.locator('.invitation .light-frame img')).toHaveCSS('object-fit', 'contain');
  await expect(page.locator('.invitation .light-frame img')).toBeVisible();
});
