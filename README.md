![ORBAL wordmark over a dancer in blue and violet club light](dist/assets/site/share-home.jpg)

# ORBAL website

ORBAL is a music club built around the artists you love. This repository contains the website for fans and investors, from the first scroll through the Orb to the investor materials request.

The company maintains the website on the `main` branch of [OrbalMusic/orbal-website](https://github.com/OrbalMusic/orbal-website). [Guide for contributors](docs/working-on-the-site.md)

## Explore the site

| Page | What visitors can do | Where to edit |
| --- | --- | --- |
| Home · `/` | Travel through the Orb, explore Discover and Live, read about artists and venues, and join the waitlist. | [Home page](dist/index.html) |
| Investors · `/investors/` | Explore the opportunity, market evidence and product, then request access. | [Investor page](dist/investors/index.html) |
| Investor Access · `/investors/access/` | Preview the eligibility check and leave an email for the team to follow up on a deck request. | [Access page](dist/investors/access/index.html) |
| Unsubscribe · `/unsubscribe/` | Remove an email from the Consumers or Investors mailing list. | [Unsubscribe page](dist/unsubscribe/index.html) |

The waitlist and deck request use one Google Apps Script receiver. Each form sends an email address and its audience. The receiver records the time and saves to the corresponding tab in the team's Google Sheet. A form shows success only after the receiver confirms the save. See [signup configuration](docs/working-on-the-site.md#connect-the-signup-forms) for deployment. The eligibility check stays in the browser and its statements are still under legal review.

## Run it locally

Use Node.js 24 and npm. The preview and build run directly from a fresh checkout.

```sh
npm run preview
```

Open [Home](http://127.0.0.1:4328/), [Investors](http://127.0.0.1:4328/investors/) or [Investor Access](http://127.0.0.1:4328/investors/access/). Edit files in `dist/` and refresh the browser. Despite its name, `dist/` is the editable website source.

## Check a change

Install the test dependencies and browsers once after cloning, and again when the lockfile changes.

```sh
npm ci
npx --no-install playwright install chromium webkit
```

```sh
npm run build
npm run check
npm test
npm run test:browser
```

The build regenerates the motion defaults from the saved preset. The checks cover assets, scripts and navigation. Unit tests cover motion and signup handling. Browser tests exercise the fan waitlist and investor request in desktop Chromium and phone-size WebKit. They simulate Google responses, including a failed save and a retry.

Open a pull request to change `main`. GitHub requires its `check` job to pass against the current base before merge. The same checks run again on `main` before GitHub Pages publishes `dist/`. [Release and rollback instructions](docs/working-on-the-site.md#roll-back-a-release)
