import assert from 'node:assert/strict';
import test from 'node:test';
import { makeScrollMap } from '../dist/scene-map.js';
import { openingCues } from '../dist/opening-sequence.js';
import settings from '../dist/settings-defaults.js';
import { cameraReceipt } from '../dist/scene-render.js';
import { entryPhase } from '../dist/text-entrances.js';

const geometry = {
  height: 900, storyTop: 0, cues: openingCues(900, {...settings.opening, ...settings.scroll}),
  discoverStage: { top: 7550, height: 1050 }, discoverBottom: 8618,
  rubyTop: 9576, liveStage: { top: 10000 }, closingTitle: 11000,
};
const map = makeScrollMap(geometry);

test('the Orb approaches on axis over the set distance and arrives inside', () => {
  assert.equal(map.frame(0).desk, 1);
  assert.equal(map.frame(0).firstLight, 0);
  assert.equal(map.frame(map.cue).firstLight, 1);
  assert.ok(map.frame(map.cue).orb > .7);
  assert.equal(map.crossingEnd - map.cue, 900 * settings.opening.approachTravel / 100);
  let before = Infinity;
  for (let y = 0; y <= map.crossingEnd; y += 2) {
    const { z } = cameraReceipt(map.frame(y).camera);
    assert.ok(z <= before + 1e-9);
    before = z;
  }
  const end = geometry.cues.guide + geometry.cues.guideSpan * .57;
  assert.ok(cameraReceipt(map.frame(end).camera).z < 0);
  assert.ok(map.frame(map.crossingEnd).camera < map.frame(end).camera);
});

test('the lens travels from the first scroll pixel through the portrait dissolve', () => {
  const {fadeEnd}=geometry.cues;
  const speeds=[];
  let previous=cameraReceipt(map.frame(0).camera).z;
  for (let i=1;i<=100;i++) {
    const frame=map.frame(fadeEnd*i/100);
    const z=cameraReceipt(frame.camera).z;
    assert.ok(z<previous);
    speeds.push(previous-z);
    assert.ok(Math.abs(frame.desk+frame.firstLight-1)<1e-10);
    previous=z;
  }
  assert.equal(map.frame(fadeEnd).desk,0);
  assert.equal(map.frame(fadeEnd).firstLight,1);
  assert.ok(Math.max(...speeds)/Math.min(...speeds)<1.20);
});

test('Ruby is lit before it enters view and releases as the invitation arrives', () => {
  assert.equal(map.invitation, 11000 - 900 * .85);
  assert.equal(map.frame(geometry.rubyTop - 900).ruby, 1);
  assert.equal(map.frame(geometry.rubyTop - 900).liveSleeve, 0);
  assert.equal(map.frame(10000 - 900 * 1.05).liveSleeve, 0);
  assert.equal(map.frame(map.invitation - 620).ruby, 1);
  assert.ok(map.frame(map.invitation).ruby > .75);
  assert.equal(map.frame(map.invitation).liveSleeve, 1);
  const overlap = map.frame(map.invitation + 900 * .42);
  assert.ok(overlap.liveSleeve > overlap.ruby && overlap.ruby > 0 && overlap.liveSleeve < 1);
  assert.equal(map.frame(map.invitation + 900 * .74).liveSleeve, 0);
  assert.equal(map.frame(map.invitation + 900 * .74).ruby, 0);
  assert.ok(Math.abs(map.frame(map.greenEnd).green - .24) < .001);
  assert.equal(map.frame(map.invitation).green, 0);
});

test('only a full exit below arms a replay, and only a downward marker crossing starts it', () => {
  const phase = (state, top, options) => entryPhase(state, top, 1000, options);
  assert.equal(phase('settled', 999, {}), 'settled');
  assert.equal(phase('settled', 1000, {}), 'armed');
  assert.equal(phase('armed', 851, {down:true}), 'armed');
  assert.equal(phase('armed', 850, {down:true}), 'playing');
  assert.equal(phase('playing', 900, {down:false}), 'playing');
  assert.equal(phase('playing', -2, {down:false}), 'playing');
  assert.equal(phase('armed', -2, {down:true}), 'settled');
  assert.equal(phase('armed', 600, {restore:true}), 'settled');
  assert.equal(phase('settled', -2, {down:false}), 'settled');
});
