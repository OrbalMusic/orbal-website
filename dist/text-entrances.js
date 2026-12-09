import { readingMarker } from './scene-map.js?v=35';

// The top edge is the last part of a block to leave below the viewport.
export function entryPhase(phase, top, height, { down, restore, jumped, endOfPage, passed, marker = readingMarker, ready = true }) {
  if (top >= height) return 'armed';
  if (passed) return 'settled';
  if (jumped && ready) return 'settled';
  if (!phase || restore) return ready && (top <= height * marker || endOfPage) ? 'settled' : 'armed';
  if (phase !== 'armed' || !down || !ready) return phase;
  if (top < 0) return 'settled'; // The flick has already taken the first line past the top.
  return top <= height * marker || endOfPage ? 'playing' : 'armed';
}

// Only supporting copy staggers its naturally wrapped lines.
function measureInk(node, bounds) {
  const style = getComputedStyle(node);
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const lines = [];
  const contentTop = parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop);
  let firstRunTop;
  let line;
  while (walker.nextNode()) {
    const leaf = walker.currentNode;
    if (leaf.parentElement.closest('.entry-layer')) continue;
    for (const word of leaf.data.matchAll(/\S+/gu)) {
      range.setStart(leaf, word.index);
      range.setEnd(leaf, word.index + word[0].length);
      const box = range.getBoundingClientRect();
      if (!box.height) continue;
      firstRunTop ??= box.top;
      const top = contentTop + box.top - firstRunTop;
      if (!line || Math.abs(line.top - top) > 1) {
        line = { top, left: box.left - bounds.left, words: [] };
        lines.push(line);
      }
      line.words.push(word[0]);
    }
  }
  return lines;
}

function makeInkLayer(item) {
  const layer = document.createElement('span');
  layer.className = 'entry-layer';
  layer.setAttribute('aria-hidden', 'true');
  for (const { top, left, words } of item.ink) {
    const ink = document.createElement('span');
    ink.className = 'entry-ink';
    ink.style.top = top + 'px';
    ink.style.left = left + 'px';
    ink.textContent = words.join(' ');
    layer.append(ink);
  }
  item.node.append(layer);
  item.layer = layer;
  return [...layer.querySelectorAll('.entry-ink')];
}

export function createTextEntrances(settings, tuning, { enterHero = false } = {}) {
  const items = [...document.querySelectorAll('main [data-reveal], main [data-reveal-rows] > li, main [data-handset]')].filter(node => !node.closest('.guide-stage')).map(node => ({
    node, kind: node.hasAttribute('data-handset') ? 'handset' : node.dataset.reveal || 'group', hero: !!node.closest('.hero-copy'),
    liveLayout: !!node.closest('[data-reveal-live]'), fold: node.closest('[data-reveal-live] .fold'),
    animations: [], staggerIndex: 0,
  }));
  const byNode = new Map(items.map(item => [item.node, item]));
  for (const item of items) {
    if (item.node.hasAttribute('data-first') || (!item.node.dataset.after && item.kind === 'headline')) continue;
    const chapter = item.node.closest('.closing, section, article');
    const leads = item.node.dataset.after ? chapter.querySelectorAll(item.node.dataset.after)
      : [document.getElementById(chapter.getAttribute('aria-labelledby'))];
    item.after = Array.from(leads, node => byNode.get(node)).filter(Boolean);
    item.rowTitle = item.node.parentElement.hasAttribute('data-reveal-rows') && item.node.querySelector('h3');
    if (item.node.parentElement.matches('.steps')) item.previousStep = byNode.get(item.node.previousElementSibling);
  }
  const beatMs = settings.shared.seconds * 1000;
  const readingPause = beatMs * settings.effects.copy.stagger / 100;
  const stepStagger = beatMs * settings.effects.group.stagger / 200;
  // Exact cubic ease-out, y = 1 - (1 - t)^3, with linear Bezier time.
  const easing = { out: 'cubic-bezier(.333333,1,.666667,1)', smooth: 'cubic-bezier(.333333,0,.666667,1)', linear: 'linear' };
  let height, lastScroll, bottom, width, fontRevision = 0;
  let previousTextMarker = tuning.textTrigger / 100;
  let navigating = Boolean(location.hash || ['back_forward', 'reload'].includes(performance.getEntriesByType('navigation')[0]?.type));

  function phase(item, next) {
    if (item.phase === next) return;
    item.phase = next;
    item.node.dataset.entry = next;
  }

  function clear(item) {
    const old = item.animations;
    item.animations = [];
    for (const a of old) a.cancel();
    item.layer?.remove();
    item.layer = undefined;
  }

  function finish(item, next = 'settled', completed = false) {
    if (item.animations.length || item.layer) clear(item);
    item.startsAt = undefined;
    item.finishedAt = completed ? performance.now() : undefined;
    phase(item, next);
  }

  // Eligibility comes from the scroll marker. Actual playback follows the
  // preceding block's last line, even if the visitor has stopped scrolling.
  function releaseWaiting() {
    for (const item of items) {
      if (item.phase !== 'waiting') continue;
      const leads = item.after ?? [];
      if (leads.some(lead => lead.phase !== 'settled')) continue;
      const previous = item.previousStep;
      if (previous && previous.phase !== 'playing' && previous.phase !== 'settled') continue;
      const afterLead = Math.max(-Infinity, ...leads.map(lead => lead.finishedAt ?? -Infinity)) +
        readingPause * (item.hero || item.kind === 'handset' ? 1 : .5);
      const afterStep = (previous?.startsAt ?? -Infinity) + stepStagger;
      play(item, 0, Math.max(0, Math.max(afterLead, afterStep) - performance.now()));
    }
  }

  function animateParts(item, elapsed, delay) {
    const effect = settings.effects[item.kind];
    const isText = !item.hero && item.kind !== 'handset';
    const duration = beatMs * (effect.settle - effect.start) / 100 * (isText ? 2 / 3 : 1);
    const add = (part, frames, offset = 0, length = duration) => {
      const animation = part.animate(frames, {
        duration: length, delay: delay + offset, fill: 'both',
        easing: easing[settings.shared.easing] ?? easing.out,
      });
      item.animations.push(animation);
      if (elapsed) animation.currentTime = elapsed;
    };
    const rise = (part, distance, offset = 0) => add(part, [
      { translate: '0 ' + distance, opacity: 0 },
      { translate: '0 0', opacity: 1 },
    ], offset);
    if (item.kind === 'handset') {
      rise(item.node.querySelector('.handset-body'), effect.travel + 'px');
      return;
    }
    const stagger = beatMs * effect.stagger / 100 * (isText ? .5 : 1);
    const travel = effect.travel * (isText ? .6 : 1);
    if (item.kind === 'headline') {
      // Move the actual phrase. Its parent keeps the scroll position and outgoing emphasis.
      rise(item.node.querySelector('.entry-phrase'), 'calc(var(--reading-line) * ' + travel / 100 + ')');
    } else if (item.rowTitle) {
      const offset = item.previousStep ? 0 : item.staggerIndex * stagger;
      rise(item.node.firstElementChild, travel + 'px', offset);
      rise(item.rowTitle, travel + 'px', offset);
      rise(item.node.querySelector('p'), settings.effects.copy.travel * .006 + 'lh', offset + duration + readingPause * .5);
    } else if (item.node.hasAttribute('data-reveal-whole')) {
      rise(item.node, '6px', item.staggerIndex * stagger);
    } else {
      const group = item.kind === 'group';
      const parts = group ? [...item.node.children] : makeInkLayer(item);
      parts.forEach((part, index) => rise(part, travel + (group ? 'px' : '%'), index * stagger));
    }
  }

  function play(item, elapsed = 0, delay = 0) {
    const effect = settings.effects[item.kind];
    if (!effect || effect.scrollIn === false || !item.node.animate) return finish(item);
    clear(item);
    try {
      const animations = item.animations;
      phase(item, 'playing');
      animateParts(item, elapsed, delay);
      item.startsAt = performance.now() + delay;
      item.delay = delay;
      Promise.allSettled(animations.map(a => a.finished)).then(() => {
        if (item.animations !== animations) return;
        finish(item, 'settled', true);
        releaseWaiting();
      });
    } catch { finish(item); } // A failed animation must always expose the native text.
  }

  function measure(y, viewportHeight) {
    height = viewportHeight;
    bottom = document.documentElement.scrollHeight - innerHeight;
    const rows = new Map();
    const reshape = width !== document.documentElement.clientWidth;
    width = document.documentElement.clientWidth;
    for (const item of items) {
      const rect = item.node.getBoundingClientRect();
      item.top = rect.top + y;
      item.height = rect.height;
      if (item.node.parentElement.hasAttribute('data-reveal-rows')) {
        const key = item.node.parentElement;
        if (!rows.has(key)) rows.set(key, []);
        const siblings = rows.get(key);
        item.staggerIndex = siblings.filter(top => Math.abs(rect.top - top) < 1).length;
        siblings.push(rect.top);
      }
      if (item.kind !== 'copy') continue;
      if (!item.ink || reshape || item.width !== rect.width || item.fontRevision !== fontRevision || item.boxHeight !== rect.height) {
        const elapsed = item.animations[0]?.currentTime;
        item.ink = measureInk(item.node, rect);
        item.width = rect.width;
        item.boxHeight = rect.height;
        item.fontRevision = fontRevision;
        if (item.phase === 'playing') play(item, elapsed ?? 0, item.delay);
      }
    }
  }

  function update(y) {
    const textMarker = tuning.textTrigger / 100;
    const jumped = Number.isFinite(lastScroll) && Math.abs(y - lastScroll) > height * .65;
    const covered = document.documentElement.hasAttribute('data-arrival');
    // Take over the hero only before the curtain clears. A late module
    // lets the already-started CSS entrance run to its end.
    if (covered && !document.documentElement.hasAttribute('data-hero-player')) {
      document.documentElement.dataset.heroPlayer = '';
    }
    for (const item of items) {
      if (item.hero) {
        if (covered) {
          if (item.phase !== 'armed') finish(item, 'armed');
        } else if ((item.phase === 'armed' || (!item.phase && enterHero)) && y <= 1) {
          if (item.kind === 'headline' || item.node.hasAttribute('data-first')) play(item);
          else phase(item, 'waiting');
        } else if (!item.phase || item.phase === 'armed') finish(item);
        continue;
      }
      if (item.fold?.inert) {
        if (item.phase !== 'armed') finish(item, 'armed');
        item.wasClosed = true;
        continue;
      }
      // A pinned drawer changes position and height independently of document scroll.
      const bounds = item.liveLayout ? item.node.getBoundingClientRect() : null;
      const top = bounds ? bounds.top : item.top - y;
      const next = entryPhase(item.phase, top, height, {
        marker: textMarker,
        down: y > lastScroll || textMarker > previousTextMarker || item.wasClosed,
        endOfPage: y >= bottom - 1,
        restore: navigating,
        jumped: jumped && item.kind !== 'handset',
        passed: top + (bounds ? bounds.height : item.height) <= 0 || (item.phase === 'waiting' && top < 0),
      });
      item.wasClosed = false;
      if (next === item.phase) continue;
      if (next === 'playing') {
        phase(item, 'waiting');
      }
      else finish(item, next);
    }
    releaseWaiting();
    enterHero = false;
    lastScroll = y;
    previousTextMarker = textMarker;
  }

  function disable() {
    for (const item of items) {
      clear(item);
      delete item.node.dataset.entry;
      item.phase = undefined;
      item.finishedAt = undefined;
    }
    lastScroll = undefined;
  }

  document.addEventListener('focusin', event => {
    if (!document.documentElement.hasAttribute('data-motion')) return;
    for (const item of items) {
      if (item.node.contains(event.target)) finish(item);
    }
    releaseWaiting();
  });
  const restore = () => { navigating = true; };
  const resume = () => { navigating = false; };
  window.addEventListener('pageshow', e => { if (e.persisted) restore(); });
  window.addEventListener('popstate', restore);
  window.addEventListener('hashchange', restore);
  document.addEventListener('click', e => {
    if (e.target.closest('a[href^="#"]:not([data-waitlist])')) restore();
  });
  window.addEventListener('scrollend', resume);
  for (const event of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
    window.addEventListener(event, resume, {passive: true});
  }
  return { measure, update, disable, fontsChanged() { fontRevision++; } };
}
