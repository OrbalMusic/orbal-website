import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { filmColumns, filmRows, filmGreenTile, filmPoses, plateFormats, poseCount } from '../dist/flight-layout.js';
import poses from '../dist/flight-poses.js';

const dist = new URL('../dist/', import.meta.url);
const entry = await readFile(new URL('index.html', dist), 'utf8');
const sheet = await readFile(new URL('home.css', dist), 'utf8');
const references = new Set([...entry.matchAll(/(?:src|href|poster|data-media|data-wide|data-phone)="(\.\/[^"]+)"/g), ...sheet.matchAll(/url\("(\.\/[^"]+)"\)/g)].map(match => match[1]));
for (const [, candidates] of entry.matchAll(/srcset="([^"]+)"/g)) {
  for (const candidate of candidates.split(',')) {
    const [path] = candidate.trim().split(/\s+/);
    if (path.startsWith('./')) references.add(path);
  }
}
for (const view of Object.keys(plateFormats)) {
  for (const ext of ['webp', 'mp4']) references.add(`./assets/flight/${view}.${ext}`);
  references.add(`./assets/entry/${view}-interior.webp`);
}
for (const path of references) {
  const url = new URL(path, dist);
  assert.ok((await stat(url)).size > 0, path + ' must be present and non-empty');
}
for (const name of await readdir(dist)) {
  if (!name.endsWith('.js')) continue;
  assert.equal(spawnSync(process.execPath, ['--check', fileURLToPath(new URL(name, dist))]).status, 0, name);
}
assert.equal(poses.length, poseCount + 1);
assert.ok(poses.every((pose, n) => n === 0 || pose[0] <= poses[n - 1][0]), 'Camera depth only travels forward');
assert.equal(poses.at(-1)[1], 1, 'The lens reaches the authored inside camera');
assert.equal(filmPoses.at(-1), 1, 'The moving violet film reaches the same inside camera');
assert.equal(filmGreenTile + 1, filmColumns * filmRows, 'The synchronized green tile completes the film atlas');
const crossingPoses = filmPoses.filter(pose => .57 <= pose && pose <= .81);
assert.ok(crossingPoses.length >= 10);
assert.ok(crossingPoses.every((pose, i) => i === 0 || pose - crossingPoses[i - 1] <= .031));
assert.ok(!(await readdir(dist)).includes('effects'), 'Keep the offline renderer out of the web payload.');
assert.equal(entry.match(/data-waitlist\b/g)?.length, 2);
assert.equal(entry.match(/sf-checkmark\.svg/g)?.length, 8);
// Original Primary-lockup-symbol paths from the Route A Welcome lockup.
const symbols = await readFile(new URL('assets/speaker.svg', dist), 'utf8');
const paths = [...symbols.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map(match => match[1]);
assert.equal(createHash('sha256').update(paths.join('\n')).digest('hex'), '63360ee7bca2d48da4efd2d5c2556ec84ac44e958a1111e41fe230501e7a45e0');
for (const ring of ['rim', 'outer', 'middle', 'centre']) {
  assert.equal(entry.split('assets/speaker.svg#speaker-' + ring + '"').length - 1, 4, 'Home uses the original artwork in all four placements');
}
assert.ok(!/how it works/i.test(entry.split('</header>')[0]));
assert.ok(!/amber|figma\.com\/api\/mcp\/asset/i.test(entry));
// Check each nested page from its own directory, as mounted on a review host.
const investorPages = ['investors/index.html', 'investors/access/index.html'];
for (const pagePath of investorPages) {
  const pageURL = new URL(pagePath, dist);
  const html = await readFile(pageURL, 'utf8');
  for (const ring of ['rim', 'outer', 'middle', 'centre']) {
    assert.equal(html.split('assets/speaker.svg#speaker-' + ring + '"').length - 1, 2, pagePath + ' header and footer use the Home artwork');
  }
  const resources = [...html.matchAll(/(?:href|src|data-src|data-compact|poster)="([^"#][^"]*)"/g)];
  for (const [, reference] of resources) {
    const resource = new URL(reference, pageURL);
    const target = resource.pathname.endsWith('/') ? new URL('index.html', resource) : resource;
    assert.ok((await stat(target)).isFile(), pagePath + ' references ' + reference);
  }
}
const unsubscribePage = 'unsubscribe/index.html';
const unsubscribeURL = new URL(unsubscribePage, dist);
const unsubscribe = await readFile(unsubscribeURL, 'utf8');
for (const [, reference] of unsubscribe.matchAll(/(?:href|src)="([^"#][^"]*)"/g)) {
  const resource = new URL(reference, unsubscribeURL);
  const target = resource.pathname.endsWith('/') ? new URL('index.html', resource) : resource;
  assert.ok((await stat(target)).isFile(), unsubscribePage + ' references ' + reference);
}
for (const path of ['site-system.css', 'investors/investors.css', 'unsubscribe/unsubscribe.css']) {
  const cssURL = new URL(path, dist);
  const css = await readFile(cssURL, 'utf8');
  for (const [, reference] of css.matchAll(/url\("([^"]+)"\)/g)) {
    assert.ok((await stat(new URL(reference, cssURL))).isFile(), path + ' references ' + reference);
  }
}
for (const path of ['investors/investors.js', 'investors/access/gate.js', 'unsubscribe/unsubscribe.js']) {
  assert.equal(spawnSync(process.execPath, ['--check', fileURLToPath(new URL(path, dist))]).status, 0, path);
}
const investors = await readFile(new URL(investorPages[0], dist), 'utf8');
const gate = await readFile(new URL(investorPages[1], dist), 'utf8');
assert.equal(entry.split('href="./investors/"').length - 1, 3);
assert.equal(investors.match(/class="count"/g)?.length, 7);
assert.equal(investors.match(/<section /g)?.length, 6);
assert.equal(gate.match(/type="submit" disabled/g)?.length, 2);
assert.ok(gate.includes("form-action 'none'"));
console.log(`Verified ${references.size} local references, ${poses.length} Studio camera samples, and the Home entry points.`);
