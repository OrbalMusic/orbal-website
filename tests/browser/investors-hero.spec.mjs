import { expect, test } from '@playwright/test';

test('the Investors hero shows one photograph with Home’s feathered edge', async ({ page }) => {
  await page.goto('/investors/');
  const hero = page.locator('section.opening');
  const photo = hero.locator('img');
  await expect(photo).toHaveCount(1);
  await expect.poll(() => photo.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(hero.locator('.hero-photo')).toHaveCSS('mask-image', /radial-gradient/);

  const photoBackdrops = await hero.evaluate(section => {
    const layers = [section, ...section.querySelectorAll('*')];
    return layers.filter(layer => [null, '::before', '::after'].some(pseudo =>
      getComputedStyle(layer, pseudo).backgroundImage.includes('url(')
    )).map(layer => layer.className);
  });
  expect(photoBackdrops).toEqual([]);
});

test('the feather fades fully before the bottom of the hero on a tall desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1749, height: 1276 });
  await page.goto('/investors/');
  const hero = page.locator('section.opening');
  const photo = hero.locator('.hero-photo');
  await hero.locator('img').evaluate(img => img.decode());
  await page.evaluate(() => document.fonts.ready);
  const [bounds, frame] = await Promise.all([hero.boundingBox(), photo.boundingBox()]);
  const bottomRow = {
    x: Math.round(frame.x + frame.width / 4),
    y: Math.floor(bounds.y + bounds.height) - 1,
    width: Math.floor(frame.width / 2),
    height: 1
  };
  const withPhoto = await page.screenshot({ clip: bottomRow, scale: 'css' });
  await photo.evaluate(el => { el.style.visibility = 'hidden'; });
  const background = await page.screenshot({ clip: bottomRow, scale: 'css' });
  expect(withPhoto.equals(background)).toBe(true);
});
