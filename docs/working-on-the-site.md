# Working on the ORBAL website

The visual reference is version 7 of **Orbal Landing Prototype Review**, deployed 8 December from `8ed3cab7b34f566d73b02145a837174820043a61`. Open it with the original review invitation. Use the same viewport and motion setting when comparing a Figma change with the local website. [ChatGPT Sites review](https://orbal-landing-prototype-review.alexbeck.chatgpt.site/review/)

## Find the right file

| Change | Start here |
| --- | --- |
| Home copy, section order, handset frames or footer attribution | [Home HTML](../dist/index.html) |
| Home layout, breakpoints or typography | [Home page styles](../dist/home.css), [Home design rules](../dist/home-system.css) and [shared site styles](../dist/site-system.css) |
| Home menu, waitlist validation, dialog or keyboard behaviour | [Home controls](../dist/controls.js) |
| Opening sequence, Orb flight or scroll timing | [Home motion](../dist/home-motion.js) coordinates the [opening cues](../dist/opening-sequence.js), [scroll map](../dist/scene-map.js) and [scene renderer](../dist/scene-render.js). |
| Investor copy, figures, expanding sections or counters | [Investor HTML](../dist/investors/index.html), [styles](../dist/investors/investors.css) and [interactions](../dist/investors/investors.js) |
| Eligibility categories, sample statements or materials request | [Access form](../dist/investors/access/index.html) and [form behaviour](../dist/investors/access/gate.js) |
| Photography, video, fonts, icons or link previews | [Home and shared media](../dist/assets/), [Investor media](../dist/investors/assets/) and [sharing artwork](../dist/assets/site/) |

## Change the Investors hero photo

1. In Figma, select the photograph inside **Feathered portrait** on the Investors hero. Edit the local fill style **Photography / Investors hero**, replace its image and keep the fill mode on **Fit**. Both layouts share the style. Check the subject and feather on the [desktop hero](https://www.figma.com/design/rVIjq7qH7TKWbyX7zcDS3l?node-id=439-1259) and [phone hero](https://www.figma.com/design/rVIjq7qH7TKWbyX7zcDS3l?node-id=439-1295).
2. Export the original photograph as WebP at 800 and 1600 pixels wide, keeping its aspect ratio. Put both files in `dist/investors/assets/`. In `dist/investors/index.html`, update the hero’s `src`, both `srcset` filenames and the larger export’s `width` and `height`. If the subject moves, set `--focus-x` and `--focus-y` on `.opening .hero-photo` in `investors.css`. The current DJ sits at 66% across and 38% down.
3. From the company website checkout, run `npm run preview`. Check the full photograph at rest and at the end of the 20-second zoom on desktop and phone. Check **Pause**, reduced motion, the headline and the **Investor access** link. The local preview reads the website files. [Local Investors preview](http://127.0.0.1:4328/investors/)
4. Run the [project checks](../README.md#check-a-change) locally. After design approval, push the change on a branch and open a pull request. Merge it into `main` when its checks pass. GitHub Actions checks the merged version and publishes `dist/` to GitHub Pages.

## Change the motion preset

1. Start the preview and open the [motion editor](http://127.0.0.1:4328/?tune=1).
2. Adjust the motion and choose **Export JSON**. To make those settings the opening preset, save the export as [settings.json](../dist/settings.json).
3. Run `npm run build` to regenerate [settings-defaults.js](../dist/settings-defaults.js). Include both files in the change.
4. Reload Home without `?tune=1`. Check the opening, scroll into Discover, then scroll back. Try the same sequence at phone width and with reduced motion enabled.

## Review a change

Run the checks in the [README](../README.md#check-a-change). For a visual change, include the affected route, viewport and a short before-and-after capture in the pull request. Manual submissions from the local preview use the live receiver. Use a reserved `@example.com` address and remove only the rows you verified belong to your test.

- **Home** — Open the waitlist, tab through it, close it with Escape and check that focus returns to the opener. Check both handset loops and the media attribution in the footer.
- **Investors** — Move forwards and backwards through the opportunity section. Follow **Request access** to the Access page.
- **Investor Access** — Use sample details. Change the selected category, check that agreement resets, then complete the request with a test email. Confirm the entry in the Investors tab.

## Connect the signup forms

The private team spreadsheet has two tabs, `Consumers` and `Investors`. Keep `Received (UTC)` and `Email address` in cells A1 and B1 on each tab.

1. Open **ORBAL website signup receiver** in the owner's Apps Script dashboard. Its source is [Code.gs](../google-apps-script/Code.gs).
2. In **Project Settings → Script Properties**, `SIGNUP_SHEET_ID` identifies the private spreadsheet. To change destinations, enter the new spreadsheet ID and check the tab names and headers.
3. After a script change, choose **Deploy → Manage deployments**, edit the existing web app and select a new version. Keep **Execute as me** and **Anyone** so visitors can submit without signing in. The spreadsheet keeps its own access permissions.
4. The public `/exec` URL in [signup.js](../dist/signup.js) stays the same when you update that deployment. Change it only if you replace the deployment.
5. From the website, submit a reserved test email through both forms. Check for one timestamped row in each tab. Submit a duplicate, check that the row counts stay the same, then remove the test entries. With the network disconnected, both forms should keep the email available for retry.

## Roll back a release

GitHub Pages serves the website. Google Apps Script runs the signup receiver. Each has a separate release history. The first verified pair is website commit [`7a1d5c1`](https://github.com/OrbalMusic/orbal-website/commit/7a1d5c1345f98cebdb67e93f8a4ce9aa0a689b05) and Apps Script **version 1** on 9 December 2026. Earlier website commit `8433aa7` only simulated signup success. For each receiver release, record the tested website commit, Apps Script version and test result in its pull request. Keep the current `/exec` deployment URL.

### Restore the website

1. Find the change that caused the problem in GitHub. For a merged pull request, choose **Revert** on its page and open the resulting rollback pull request. For a squash or single commit, the equivalent commands below start from the current shared version. Replace `COMMIT_TO_REVERT` with that commit's SHA. A merge commit requires checking its first parent and using `git revert -m 1` with its SHA.
2. Review the rollback diff, preview the affected route and run the [release checks](../README.md#check-a-change). Merge the rollback pull request after `check` passes. Existing signups stay in the Sheet.
3. Verify that both **check** and **deploy** succeeded on the rollback commit. Open the published page in a signed-out browser. If the change involved signup, complete the live check below. [Pages runs](https://github.com/OrbalMusic/orbal-website/actions/workflows/pages.yml)

```sh
git fetch origin
git switch -c restore/website-change origin/main
git revert COMMIT_TO_REVERT
git push -u origin HEAD
```

### Restore the Google signup receiver

1. In the owner's Apps Script dashboard, open **ORBAL website signup receiver**. Under **Deploy → Manage deployments**, select the active web app whose `/exec` URL matches [signup.js](../dist/signup.js). Record its current version so you can return to it.
2. Edit that same deployment. Select the previously verified numbered **Version** and choose **Deploy**. Keeping the same deployment preserves the URL used by both forms. Check the active version, execution identity and public submission access. The `SIGNUP_SHEET_ID` script property and the spreadsheet are separate from the version. If the destination changed, verify that property against the intended private Sheet.
3. Complete the live check below. If the repository's [Code.gs](../google-apps-script/Code.gs) or the Apps Script editor still contains the faulty change, restore the verified source in the editor and reconcile the repository through a pull request before the next release. Record the version actually serving traffic. [Google deployment guide](https://developers.google.com/apps-script/concepts/deployments)

### Verify live signup after a rollback

From a signed-out browser, open the published Home page and submit a unique reserved test email. Follow **Request access** from Investors, complete the sample eligibility steps and submit a second test email. Check the confirmation on each page and the UTC timestamp and address in its **Consumers** or **Investors** tab. Submit each again and confirm there is one row per address in each intended tab. Remove only those two verified test rows. If a request fails, the address should remain available for retry. Once DNS is connected, do this on `https://orbal.live` and check the `www` redirect as well.

## Media and publishing

Keep the font licence with the bundled typeface. The Home footer names both performance clips, credits their recorders and links to the source licence. Keep that attribution with the excerpts. Public use of the footage and final investor wording still need clearance. [Font licence](../dist/assets/schibstedgrotesk-OFL.txt) · [Home attribution](../dist/index.html)

The shipped images, films and masks play from this checkout. The design team renders new Orb films and handset artwork in ORBAL Studio. For a handset update, keep the film, its mask and the CSS placement together.

The eligibility step stays local. Only the email and time of a deck request go into the Investors tab. The team handles follow-up and access to materials separately.
