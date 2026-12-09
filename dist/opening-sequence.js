// All positions are document pixels measured from the top of the opening.
// The moving text and camera read the same scroll position, including after a jump.
import { progress, ramp } from './scene-map.js?v=38';

export function openingCues(height, tuning) {
  const vh = height / 100;
  const fadeEnd = tuning.heroFade * vh;
  const exterior = fadeEnd + 36 * vh;
  const approach = tuning.approachTravel * vh;
  const beat = tuning.promiseTravel * vh;
  const music = exterior + approach * .47;
  const live = music + beat;
  const friends = live + beat;
  const exit = Math.max(friends + beat, exterior + approach + 6 * vh);
  const pocket = exit + 4.8 * vh;
  const guide = pocket + 104 * vh;
  const guideSpan = tuning.guideTravel * vh;
  return { height, fadeEnd, exterior, music, live, friends, beat, exit, pocket, guide, guideSpan,
    fly: 0, crossingEnd: exterior + approach,
    guideTitle: guide + (.90 - tuning.guideTrigger / 100) * guideSpan * .22 };
}

export function createOpeningSequence(story, discover, photoTravel) {
  const hero = [...document.querySelectorAll('.hero-copy [data-opening-exit]')];
  const beats = Object.fromEntries([...story.querySelectorAll('[data-beat]')].map(n => [n.dataset.beat, n]));
  const promises = [beats.music, beats.live, beats.friends];
  const title = discover.querySelector('h2');
  const handset = discover.querySelector('.discover-stage');
  const steps = [...discover.querySelectorAll('.steps li')];
  const stage = discover.querySelector('.guide-stage');
  const targets = [...hero, ...Object.values(beats), title, ...steps];
  let rows, stageHeight, handsetTop, handsetHeight, lastY;
  function size(cues) {
    story.style.setProperty('--story-length', (cues.guide + cues.height) + 'px');
    discover.style.setProperty('--guide-runway', cues.guideSpan + 'px');
    // offsetTop follows the layout box even while a transform is active.
    const offsetInStage = node => {
      let offset = 0;
      for (let parent = node; parent && parent !== stage; parent = parent.offsetParent) offset += parent.offsetTop;
      return offset;
    };
    discover.style.setProperty('--guide-title-height', title.offsetHeight + 'px');
    stageHeight = stage.offsetHeight;
    handsetHeight = handset.offsetHeight;
    handsetTop = discover.getBoundingClientRect().top + scrollY + handset.offsetTop;
    lastY = undefined;
    rows = steps.map(node => ({ top: offsetInStage(node), height: node.offsetHeight }));
  }
  function setStyle(node, property, value) {
    if (node.style.getPropertyValue(property) !== value) node.style.setProperty(property, value);
  }
  function draw(node, ink, blur, dy) {
    const alpha = ink.toFixed(4);
    setStyle(node, '--beat-ink', alpha);
    // Invisible text has no blur surface. Restore its exact pose on the first visible frame.
    setStyle(node, '--beat-blur', ink > 0 && blur > .02 ? 'blur(' + blur.toFixed(2) + 'px)' : 'none');
    if (ink > 0) setStyle(node, '--beat-y', dy.toFixed(2) + 'px');
  }
  function paint(y, c, tuning, narrow, frame) {
    y = Math.min(y, c.guide + c.guideSpan + stageHeight);
    if (lastY === y) return;
    lastY = y;
    const h = c.height;
    for (const node of hero) draw(node, frame.desk, tuning.blurOut * frame.heroExit, 0);
    const enter = ramp(y, c.fadeEnd * .95, c.exterior);
    // The exterior frame samples this ascent. Only the final grid rail is sticky.
    const meetTravel = progress(y, c.fadeEnd * .95, c.music);
    const meetOffset = .72 * h * (1 - meetTravel) ** 3;
    const leave = ramp(y, c.exit, c.exit + h * .70);
    const dim = 1 - leave;
    draw(beats.meet, enter * dim, tuning.blurIn * (1 - enter) + tuning.blurOut * leave,
      meetOffset - h * .65 * leave);

    const starts = [c.music, c.live, c.friends];
    promises.forEach((node, i) => {
      // The words come into focus while they are still rising to their rail.
      const focus = ramp(y, starts[i], starts[i] + c.beat * .50);
      const rise = ramp(y, starts[i], starts[i] + c.beat * .73);
      const next = i === 2 ? 0 : ramp(y, starts[i + 1], starts[i + 1] + c.beat * .67);
      draw(node, focus * (1 - .8 * next) * dim, tuning.blurIn * (1 - focus) + tuning.blurOut * leave,
        h * ((.54 - i * .10) * (1 - rise) - .72 * leave));
    });
    // Keep a constant speed in viewport coordinates on both sides of each
    // sticky boundary. The story releases exactly where the guide starts to pin.
    const storyRelease = Math.max(0, y - c.guide);
    const guideBeforePin = Math.max(0, c.guide - y);
    const pocketOffset = .30 * h - .58 * (y - c.pocket) + storyRelease;
    const pocketIn = ramp(y, c.pocket, c.pocket + .50 * h);
    const pocketOut = ramp(y, c.guide - .16 * h, c.guide + .47 * h);
    draw(beats.pocket, pocketIn * (1 - pocketOut),
      tuning.blurIn * (1 - pocketIn) + tuning.blurOut * pocketOut, pocketOffset);

    const released = Math.max(0, y - c.guide - c.guideSpan);
    setStyle(stage, '--guide-clip', released + 'px');
    const g = (y - c.guide) / c.guideSpan;
    const titleG = (y - c.guideTitle) / c.guideSpan;
    const titleIn = ramp(titleG, -.12, .14);
    const titleOffset = h * (.55 - .97 * titleG) - guideBeforePin;
    const titleOut = ramp(titleG, .60, .83);
    draw(title, titleIn * (1 - titleOut), tuning.blurIn * (1 - titleIn) + tuning.blurOut * titleOut,
      titleOffset);
    const photoPosition = ramp(y, handsetTop - h, handsetTop + handsetHeight) - .5;
    const drift = photoPosition * Math.min(h, handsetHeight) * photoTravel * .35;
    setStyle(handset, '--handset-drift', drift.toFixed(2) + 'px');
    handset.style.setProperty('--handset-screen-y', (handsetTop - y + drift).toFixed(2) + 'px');

    // The desktop reading rows drift together until the guide releases.
    const run = .73 * c.guideSpan;
    const distance = .16 * h;
    const travelled = run * progress(g, .27, 1);
    const release = progress(travelled, run - distance, run);
    // Integrate a constant speed, then a linear speed ramp over the last 16 vh.
    const driftSpeed = distance / (2 * run - distance);
    const lift = driftSpeed * travelled + (1 - driftSpeed) * distance * release ** 2 / 2;
    steps.forEach((node, i) => {
      // On a narrow screen the guide releases before the rows reach the viewport.
      const top = rows[i].top - released;
      const start = .49 + (i < 2 ? 0 : .14);
      const appear = narrow ? (1 - ramp(top / h, .70, .96)) * ramp(g, .54, .75) : ramp(g, start, start + .24);
      const departure = 1 - ramp((top + rows[i].height) / h, .10, .28);
      draw(node, appear * (1 - departure), tuning.blurIn * (1 - appear) + tuning.blurOut * departure, (1 - appear) * h * .10 - (narrow ? 0 : lift));
    });
  }
  function clear() {
    for (const n of targets) for (const key of ['--beat-ink','--beat-blur','--beat-y']) n.style.removeProperty(key);
  }
  return { size, paint, clear };
}
