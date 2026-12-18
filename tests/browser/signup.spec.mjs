import { expect, test } from '@playwright/test';

const forms = [
  { audience: 'consumer', path: '/', form: '.waitlist-form', status: '.form-confirmation', saved: 'You’re on the waitlist.' },
  { audience: 'investor', path: '/investors/access/', form: '#req', status: '#done', saved: 'Thanks. The ORBAL team has received your request.' }
];

async function openForm(page, signup) {
  await page.goto(signup.path);
  if (signup.audience === 'consumer') {
    await page.locator('[data-waitlist]').first().click();
    return;
  }
  await page.getByLabel('Investment professional').check();
  await page.getByLabel('Full name').fill('ORBAL form test');
  await page.getByLabel('Date', { exact: true }).fill('2026-12-09');
  await page.getByLabel('I have read the statement above').check();
  await page.getByLabel('I have read and understood').check();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
}

for (const signup of forms) {
  test(`${signup.audience} signup validates, retries and waits for a save receipt`, async ({ page, context, baseURL }) => {
    const email = `orbal-test-${signup.audience}@example.com`;
    const submissions = [];
    const unexpected = [];
    const errors = [];
    const receipt = Promise.withResolvers();
    page.on('pageerror', error => errors.push(error.message));

    // Only the local preview may receive traffic. Intercept the configured Google
    // web app before it leaves the browser, including when the deployment ID changes.
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === baseURL && ['GET', 'HEAD'].includes(request.method())) return route.continue();
      if (request.method() !== 'POST' || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.href)) {
        unexpected.push(request.method() + ' ' + url.pathname);
        return route.abort();
      }
      submissions.push([...new URLSearchParams(request.postData())].sort());
      if (submissions.length === 1) return route.abort('internetdisconnected');
      if (submissions.length === 2) return route.fulfill({ json: { status: 'retry' } });
      await receipt.promise;
      await route.fulfill({ json: { status: 'saved' } });
    });

    await openForm(page, signup);
    const form = page.locator(signup.form);
    const input = form.locator('input[type=email]');
    const submit = form.getByRole('button');
    const status = page.locator(signup.status);
    await input.fill('invalid');
    await submit.click();
    await expect(input).toBeFocused();
    expect(await input.evaluate(field => field.validity.valid)).toBe(false);
    expect(submissions).toHaveLength(0);

    await input.fill(email);
    for (const attempt of [1, 2]) {
      await submit.click();
      await expect.poll(() => submissions.length).toBe(attempt);
      await expect(status).toContainText('Please try again');
      await expect(input).toHaveValue(email);
      await expect(submit).toBeEnabled();
    }

    try {
      await submit.click();
      await expect.poll(() => submissions.length).toBe(3);
      await expect(status).toHaveText('Saving your email…');
      await expect(submit).toBeDisabled();
    } finally {
      receipt.resolve();
    }
    await expect(status).toHaveText(signup.saved);
    const payload = [['audience', signup.audience], ['email', email]];
    expect(submissions).toEqual([payload, payload, payload]);
    expect(unexpected).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('unsubscribe page validates, reports missing email and confirms removal', async ({ page, context, baseURL }) => {
  await page.addInitScript(() => {
    window.ORBAL_UNSUBSCRIBE_ENDPOINT = 'https://script.google.com/macros/s/test-unsubscribe/exec';
  });

  const submissions = [];
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === baseURL && ['GET', 'HEAD'].includes(request.method())) return route.continue();
    if (request.method() !== 'POST') return route.abort();
    submissions.push(new URLSearchParams(request.postData()).get('email'));
    const email = submissions.at(-1);
    if (email === 'missing@example.com') {
      return route.fulfill({ json: { status: 'not_found', message: 'We couldn’t find that email address on our mailing list.' } });
    }
    return route.fulfill({ json: { status: 'saved', message: 'You have successfully unsubscribed.' } });
  });

  await page.goto('/unsubscribe/');
  const form = page.locator('#unsubscribe-form');
  const input = page.locator('#unsubscribe-email');
  const submit = form.getByRole('button');
  await expect(form).toBeVisible();
  await expect(page.locator('#unsubscribe-title')).toHaveText('Unsubscribe');

  await input.fill('invalid');
  await submit.click();
  await expect(page.locator('#unsubscribe-title')).toHaveText('Please try again');
  await expect(page.locator('#unsubscribe-message')).toHaveText('Enter a valid email address.');
  expect(submissions).toHaveLength(0);

  await input.fill('missing@example.com');
  await submit.click();
  await expect(page.locator('#unsubscribe-message')).toHaveText('We couldn’t find that email address on our mailing list.');
  await expect(input).toHaveValue('missing@example.com');

  await input.fill('member@example.com');
  await submit.click();
  await expect(page.locator('#unsubscribe-title')).toHaveText('You have successfully unsubscribed');
  await expect(form).toBeHidden();
  expect(submissions).toEqual(['missing@example.com', 'member@example.com']);
});
