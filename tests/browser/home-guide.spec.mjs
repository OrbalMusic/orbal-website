import { expect, test } from '@playwright/test';

test('the phone Discover handset and steps arrive at their Sites v7 scroll positions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?qa=1');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => window.orbalReview?.().cues?.guideSpan > 0 &&
    !document.documentElement.hasAttribute('data-arrival'));
  await page.evaluate(() => {
    const { guide, guideSpan } = window.orbalReview().cues;
    scrollTo({ top: Math.round(guide + .8 * guideSpan), behavior: 'instant' });
  });
  for (const [selector, expected] of [['#discover-screen', 313.35], ['.guide-stage .steps', 727.94]]) {
    await expect.poll(() => page.locator(selector).evaluate(el => el.getBoundingClientRect().top)
      .then(y => Math.abs(y - expected))).toBeLessThan(2);
  }
});
