![ORBAL wordmark over a dancer in blue and violet club light](dist/assets/site/share-home.jpg)

# ORBAL website

ORBAL is a music club built around the artists you love. This repository contains the website for fans and investors, from the first scroll through the Orb to the investor materials request.

The company maintains the website on the `main` branch of [OrbalMusic/orbal-website](https://github.com/OrbalMusic/orbal-website). [Guide for contributors](docs/working-on-the-site.md)

## Explore the site

| Page | What visitors can do | Where to edit |
| --- | --- | --- |
| Home · `/` | Travel through the Orb, explore Discover and Live, read about artists and venues, and try the waitlist. | [Home page](dist/index.html) |
| Investors · `/investors/` | Explore the opportunity, market evidence and product, then request access. | [Investor page](dist/investors/index.html) |
| Investor Access · `/investors/access/` | Choose an eligibility category and try the materials request with sample details. | [Access page](dist/investors/access/index.html) |

The waitlist and investor forms simulate the journey in the browser. Submissions stay on the page. The Access statements are placeholders for legal review.

## Run it locally

Use Node.js 24 and npm. The preview, build and checks use Node’s standard library and run directly from a fresh checkout.

```sh
npm run preview
```

Open [Home](http://127.0.0.1:4328/), [Investors](http://127.0.0.1:4328/investors/) or [Investor Access](http://127.0.0.1:4328/investors/access/). Edit files in `dist/` and refresh the browser. Despite its name, `dist/` is the editable website source.

## Check a change

```sh
npm run build
npm run check
npm test
```

The build regenerates the browser’s motion defaults from the saved preset. The checks cover page assets, scripts and navigation. The tests cover scroll timing, camera movement and lighting.

GitHub runs these checks on pull requests and pushes to `main`. When the checks pass on `main`, GitHub Pages publishes the files in `dist/`. The local preview uses the same directory. The site's custom domain is [orbal.live](https://orbal.live/).
