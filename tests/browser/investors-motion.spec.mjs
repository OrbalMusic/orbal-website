import { expect, test } from '@playwright/test';

test('the header speaker plays two beats, then holds the Home lockup', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    window.completedKicks = [];
    document.addEventListener('animationend', event => {
      if (event.animationName !== 'speaker-kick' || !event.target.closest('.site-header')) return;
      const style = getComputedStyle(event.target);
      window.completedKicks.push({
        ring: [...event.target.classList].find(name => name.startsWith('cone-')),
        iterations: Number(style.animationIterationCount),
        elapsedBeats: event.elapsedTime / parseFloat(style.animationDuration)
      });
    });
  });
  await page.goto('/investors/');
  await expect.poll(() => page.evaluate(() => window.completedKicks.length)).toBe(4);
  const rings = ['cone-centre', 'cone-middle', 'cone-outer', 'cone-surround'];
  const kicks = await page.evaluate(() => window.completedKicks);
  expect(kicks.map(kick => kick.ring).sort()).toEqual(rings);
  for (const kick of kicks) {
    expect(kick.iterations).toBe(2);
    expect(kick.elapsedBeats).toBeCloseTo(2, 2);
  }
  const mark = page.locator('header .brand-mark');
  // Compare the speaker itself against a fixed ground while the fog moves behind the header.
  const captureMark = () => mark.screenshot({ style: 'header.site-header { background: #101012 !important; }' });
  const held = await captureMark();
  await page.waitForTimeout(600);
  expect((await captureMark()).equals(held)).toBe(true);
  await expect(page.locator('header .brand-word')).toHaveCSS('transform', 'none');
  await expect(mark.locator('use')).toHaveCount(4);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(mark.locator('svg').first()).toHaveCSS('animation-name', 'none');
  await page.locator('header .brand-word').evaluate(img => img.decode());
  expect((await captureMark()).equals(held)).toBe(true);
});

test('the Investors portrait and foreground fog play, pause and respect reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/investors/');
  const picture = page.locator('.hero-photo picture');
  const air = page.locator('.site-air');
  const fog = air.locator('video');
  const ruby = page.locator('.film video');
  await expect(picture).toHaveCSS('animation-name', 'hero-portrait');
  await expect(picture).toHaveCSS('animation-duration', '20s');
  await expect(picture).toHaveCSS('animation-play-state', 'running');
  await expect(air).toHaveCSS('pointer-events', 'none');
  await expect(air).toHaveCSS('mix-blend-mode', 'screen');
  await expect.poll(() => fog.evaluate(v => !v.paused && v.currentTime > 0)).toBe(true);
  await picture.evaluate(n => { n.getAnimations()[0].currentTime = 10000; });
  await page.getByRole('button', { name: 'Pause page motion' }).click();
  await expect(picture).toHaveCSS('animation-play-state', 'paused');
  await expect.poll(() => fog.evaluate(v => v.paused)).toBe(true);
  const held = await picture.evaluate(async n => {
    const animation = n.getAnimations()[0];
    await animation.ready;
    return animation.currentTime;
  });
  await page.waitForTimeout(130);
  const elapsed = await picture.evaluate(n => n.getAnimations()[0].currentTime);
  expect(Math.abs(elapsed - held)).toBeLessThan(2);

  const framing = await picture.evaluate(async element => {
    const image = element.querySelector('img');
    await image.decode();
    element.getAnimations()[0].currentTime = 20000;
    const frame = element.parentElement.getBoundingClientRect();
    const photo = image.getBoundingClientRect();
    const sourceRatio = Number(image.getAttribute('width')) / Number(image.getAttribute('height'));
    return {
      overhang: Math.max(frame.left - photo.left, photo.right - frame.right, frame.top - photo.top, photo.bottom - frame.bottom),
      ratioError: Math.abs(photo.width / photo.height - sourceRatio)
    };
  });
  expect(framing.overhang).toBeLessThan(1);
  expect(framing.ratioError).toBeLessThan(.001);

  await page.getByRole('button', { name: 'Play page motion' }).click();
  await ruby.scrollIntoViewIfNeeded();
  await expect(picture).toHaveCSS('animation-play-state', 'paused');
  await expect.poll(() => ruby.evaluate(v => !v.paused && v.currentTime > 0)).toBe(true);
  await page.getByRole('button', { name: 'Pause motion', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play page motion' })).toBeVisible();
  await expect.poll(() => page.locator('video').evaluateAll(videos => videos.every(v => v.paused))).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(picture).toHaveCSS('transform', 'none');
  await expect(fog).not.toHaveAttribute('src');
  await expect(fog).toHaveAttribute('poster', /air-poster\.webp/);
  await expect(ruby).not.toHaveAttribute('src');
  await expect(air).toHaveCSS('position', 'fixed');
});

test('a failed fog movie uses the still and leaves the Solution film playable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/investors/');
  const fog = page.locator('.site-air video');
  const missing = '/investors/missing-fog.mp4';
  expect((await page.request.get(missing)).status()).toBe(404);
  await expect(page.locator('#story-community')).toHaveAttribute('aria-hidden', 'false');
  await fog.evaluate((video, url) => {
    video.dataset.src = url;
    // The player can reject play() before it dispatches a media error. Observe the failed source being released.
    const observer = new MutationObserver(records => {
      if (records.some(record => record.oldValue === url) && !video.hasAttribute('src')) {
        window.missingFogReleased = true;
        observer.disconnect();
      }
    });
    observer.observe(video, { attributes: true, attributeFilter: ['src'], attributeOldValue: true });
  }, missing);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => page.evaluate(() => Boolean(window.missingFogReleased))).toBe(true);
  await expect(fog).not.toHaveAttribute('src');
  await expect(fog).toHaveAttribute('poster', /air-poster\.webp/);
  const ruby = page.locator('.film video');
  await ruby.scrollIntoViewIfNeeded();
  await expect.poll(() => ruby.evaluate(v => !v.paused && v.currentTime > 0)).toBe(true);
});

test('all three stories fill the viewport below the header throughout the scroll', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/investors/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.travel')).toHaveClass(/pinned/);
  for (const fraction of [0, .25, .5, .75, 1, .5, 0]) {
    await page.evaluate(fraction => {
      const travel = document.querySelector('.travel');
      const header = document.querySelector('header').getBoundingClientRect().height;
      const distance = travel.offsetHeight - document.querySelector('.stage').offsetHeight;
      scrollTo({ top: scrollY + travel.getBoundingClientRect().top - header + distance * fraction, behavior: 'instant' });
    }, fraction);
    const actual = await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const stage = document.querySelector('.stage').getBoundingClientRect();
      const header = document.querySelector('header').getBoundingClientRect();
      const bodies = [...document.querySelectorAll('.fold')].map(fold => fold.getBoundingClientRect().height);
      return { topGap: stage.top - header.bottom, bottomGap: visualViewport.height - stage.bottom, bodies };
    });
    expect(Math.abs(actual.topGap)).toBeLessThanOrEqual(1);
    expect(Math.abs(actual.bottomGap)).toBeLessThanOrEqual(1);
    const expanded = page.locator('.tab[aria-expanded="true"]');
    await expect(expanded).toHaveCount(1);
    if (Number.isInteger(2 * fraction)) {
      await expect(expanded).toHaveAttribute('id', ['tab-community', 'tab-connection', 'tab-money'][2 * fraction]);
    } else {
      const open = actual.bodies.filter(height => height > 0);
      expect(open).toHaveLength(2);
      // A browser can round the requested scroll offset to a whole CSS pixel.
      expect(Math.abs(open[0] / (open[0] + open[1]) - .5)).toBeLessThan(.01);
    }
  }
});

test('short and reduced-motion views can open each complete story with the keyboard', async ({ page }) => {
  await page.goto('/investors/');
  for (const [width, height, reducedMotion] of [[390, 760, 'reduce'], [760, 390, 'no-preference']]) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion });
    await expect(page.locator('.travel')).not.toHaveClass(/pinned/);
    for (const story of ['connection', 'money', 'community']) {
      const tab = page.locator('#tab-' + story);
      await tab.focus();
      await page.keyboard.press('Enter');
      await expect(tab).toHaveAttribute('aria-expanded', 'true');
      const fold = page.locator('#story-' + story);
      await expect(fold).toHaveAttribute('aria-hidden', 'false');
      expect(await fold.evaluate(el => el.clientHeight >= el.scrollHeight - 1)).toBe(true);
      await expect(tab).toBeFocused();
    }
  }
});
