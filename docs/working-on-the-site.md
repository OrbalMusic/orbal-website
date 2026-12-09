# Working on the ORBAL website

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

## Change the motion preset

1. Start the preview and open the [motion editor](http://127.0.0.1:4328/?tune=1).
2. Adjust the motion and choose **Export JSON**. To make those settings the opening preset, save the export as [settings.json](../dist/settings.json).
3. Run `npm run build` to regenerate [settings-defaults.js](../dist/settings-defaults.js). Include both files in the change.
4. Reload Home without `?tune=1`. Check the opening, scroll into Discover, then scroll back. Try the same sequence at phone width and with reduced motion enabled.

## Review a change

Run the three checks in the [README](../README.md#check-a-change). For a visual change, include the affected route, viewport and a short before-and-after capture in the pull request.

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

## Media and publishing

Keep the font licence with the bundled typeface. The Home footer names both performance clips, credits their recorders and links to the source licence. Keep that attribution with the excerpts. Public use of the footage and final investor wording still need clearance. [Font licence](../dist/assets/schibstedgrotesk-OFL.txt) · [Home attribution](../dist/index.html)

The shipped images, films and masks play from this checkout. The design team renders new Orb films and handset artwork in ORBAL Studio. For a handset update, keep the film, its mask and the CSS placement together.

The eligibility step stays local. Only the email and time of a deck request go into the Investors tab. The team handles follow-up and access to materials separately.
