import settings from '../settings-defaults.js';
import { createTextEntrances } from '../text-entrances.js?v=44';

const travel = document.querySelector('.travel');
const stage = travel.querySelector('.stage');
const folds = [...stage.querySelectorAll('.fold')];
const buttons = [...stage.querySelectorAll('.tab')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const film = document.querySelector('.film video');
const opening = document.querySelector('.opening');
const portrait = opening.querySelector('.hero-photo');
const air = document.querySelector('.site-air');
const fog = air.querySelector('video');
const compact = matchMedia('(max-width: 900px)');
const connection = navigator.connection;
const entrances = createTextEntrances(settings, settings.scroll, { enterHero: !location.hash });
let entrancesEnabled = false;
let paused = false;
let fogTravel = 0;
let scrollEnd = 0;
let openingHeight = 0;
let bodyHeight = 0;
let pinTop = 0;
let active = 0;
let pinned = false;
let frame = 0;
let distance = 0;
let previousPosition;
let layoutFrame = 0;

function paintFog() {
  const y = Math.max(0, window.scrollY);
  // Home's opening strength gives way to its quiet reading level as the portrait leaves.
  const progress = Math.min(1, y / Math.max(1, openingHeight));
  air.style.setProperty('--air-strength', (.44 + (.065 - .44) * progress).toFixed(4));
  if (motion.matches || connection?.saveData || paused) return;
  fog.style.translate = '0 ' + (-fogTravel * Math.min(1, y / Math.max(1, scrollEnd))).toFixed(2) + 'px';
}

function paint(position) {
  if (previousPosition === position) return;
  const changed = previousPosition === undefined || Math.round(previousPosition) !== Math.round(position);
  previousPosition = position;
  const next = Math.round(position);
  folds.forEach((fold, i) => {
    const share = Math.max(0, 1 - Math.abs(i - position));
    fold.style.height = pinned ? (share * bodyHeight) + 'px' : i === next ? 'auto' : '0px';
    if (!changed) return;
    if (i !== next && fold.contains(document.activeElement)) buttons[next].focus({preventScroll: true});
    fold.inert = i !== next;
    fold.setAttribute('aria-hidden', String(i !== next));
    buttons[i].setAttribute('aria-expanded', String(i === next));
  });
  active = next;
}

function sync() {
  frame = 0;
  paintFog();
  if (pinned) {
    const fraction = Math.max(0, Math.min(1, (pinTop - travel.getBoundingClientRect().top) / distance));
    // Hold each story long enough to read. A short portion of each interval exchanges the two heights.
    const phase = fraction * 2;
    const lower = Math.floor(phase);
    const t = Math.min(1, Math.max(0, (phase - lower - 0.32) / 0.36));
    paint(lower + t * t * (3 - 2 * t));
  }
  if (entrancesEnabled) entrances.update(scrollY);
}

function schedule() {
  document.body.classList.toggle('scrolled', window.scrollY > 8);
  if (!frame) frame = requestAnimationFrame(sync);
}

function layout() {
  layoutFrame = 0;
  const viewport = window.visualViewport;
  const available = viewport?.height ?? document.documentElement.clientHeight;
  const canPin = !motion.matches && (!viewport || viewport.scale === 1);
  pinTop = document.querySelector('.site-header').getBoundingClientRect().height;
  stage.removeAttribute('data-fitted');
  stage.style.removeProperty('--story-image-height');
  stage.style.removeProperty('--story-body-height');
  const measureBodies = () => Math.max(...folds.map(fold => fold.firstElementChild.getBoundingClientRect().height));
  const measureHeaders = () => buttons.reduce((sum, button) => sum + button.getBoundingClientRect().height + 1, 1);
  bodyHeight = Math.ceil(measureBodies());
  let headers = measureHeaders();
  if (canPin && compact.matches && bodyHeight + headers + pinTop > available) {
    // Preserve the copy and 44 px targets. Give only the spare height to the photograph.
    stage.dataset.fitted = '';
    headers = measureHeaders();
    const picture = stage.querySelector('figure');
    const natural = picture.getBoundingClientRect().height;
    const spare = Math.floor(available - pinTop - headers - (measureBodies() - natural) - 1);
    if (spare >= Math.min(120, picture.clientWidth * .32)) {
      stage.style.setProperty('--story-image-height', Math.min(natural, spare) + 'px');
    } else {
      stage.removeAttribute('data-fitted');
      headers = measureHeaders();
    }
    bodyHeight = Math.ceil(measureBodies());
  }
  const room = available - pinTop - headers;
  const fits = bodyHeight <= room && (!viewport || viewport.scale === 1);
  if (fits) {
    bodyHeight = room;
    stage.style.setProperty('--story-body-height', bodyHeight + 'px');
  }
  pinned = canPin && fits;
  travel.style.setProperty('--stage-height', (bodyHeight + headers) + 'px');
  travel.classList.toggle('pinned', pinned);
  previousPosition = undefined;
  paint(active);
  distance = pinned ? travel.getBoundingClientRect().height - stage.getBoundingClientRect().height : 0;
  openingHeight = opening.getBoundingClientRect().height;
  scrollEnd = Math.max(0, document.documentElement.scrollHeight - available);
  const travelPixels = scrollEnd * settings.atmosphere.fogTravel / 100;
  fogTravel = Math.ceil(compact.matches ? Math.min(travelPixels, available * .18) : travelPixels);
  air.style.setProperty('--fog-overhang', fogTravel + 'px');
  if (entrancesEnabled) entrances.measure(scrollY, innerHeight);
  sync();
}

function scheduleLayout() {
  if (!layoutFrame) layoutFrame = requestAnimationFrame(layout);
}

buttons.forEach((button, index) => {
  button.addEventListener('click', () => {
    if (!pinned) {
      paint(index);
      button.scrollIntoView({block: 'nearest', behavior: 'instant'});
      scheduleLayout();
      return;
    }
    const start = window.scrollY + travel.getBoundingClientRect().top - pinTop;
    window.scrollTo({top: start + distance * index / 2, behavior: paused ? 'instant' : 'smooth'});
  });
});
addEventListener('scroll', schedule, {passive: true});
addEventListener('resize', scheduleLayout);
window.visualViewport?.addEventListener('resize', scheduleLayout);
motion.addEventListener('change', scheduleLayout);
const sizeObserver = new ResizeObserver(scheduleLayout);
for (const box of [...stage.querySelectorAll('.facts'), ...buttons, document.querySelector('.site-header')]) {
  sizeObserver.observe(box);
}
document.fonts.ready.then(() => { entrances.fontsChanged(); scheduleLayout(); });

const counts = Array.from(document.querySelectorAll('.count'));
const timers = new Map();
const seen = new WeakSet();

function settle(button) {
  clearInterval(timers.get(button));
  timers.delete(button);
  button.firstElementChild.textContent = button.dataset.frames.split('|').at(-1);
}

function playCount(button) {
  settle(button);
  if (motion.matches || connection?.saveData || paused || document.hidden || button.closest('[inert]')) return;
  seen.add(button);
  const values = button.dataset.frames.split('|');
  let index = 0;
  button.firstElementChild.textContent = values[index];
  timers.set(button, setInterval(() => {
    button.firstElementChild.textContent = values[++index];
    if (index === values.length - 1) settle(button);
  }, 130));
}

const countObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting || seen.has(entry.target) || entry.target.closest('[inert]')) continue;
    seen.add(entry.target);
    playCount(entry.target);
  }
}, {threshold: .65});
for (const button of counts) {
  countObserver.observe(button);
  button.addEventListener('click', () => playCount(button));
}

const playback = document.querySelector('.playback');
const pagePlayback = document.querySelector('.page-playback');
const movies = [...document.querySelectorAll('video[data-src]')];
const failed = new Set();
const visibleMovies = new Set();
let portraitVisible = false;
let playbackAttempt = 0;

function updatePlayback() {
  const current = ++playbackAttempt;
  const still = Boolean(motion.matches || connection?.saveData);
  const playing = !still && !paused && !document.hidden;
  const html = document.documentElement;
  html.toggleAttribute('data-motion', !still);
  html.toggleAttribute('data-paused', paused);
  if (!playing) html.removeAttribute('data-investor-arrival');
  if (entrancesEnabled !== playing) {
    entrancesEnabled = playing;
    if (playing) {
      entrances.measure(scrollY, innerHeight);
      entrances.update(scrollY);
    } else {
      entrances.disable();
      counts.forEach(settle);
    }
  }
  portrait.toggleAttribute('data-drift', portraitVisible && playing);
  pagePlayback.hidden = still;
  pagePlayback.textContent = paused ? 'Play' : 'Pause';
  pagePlayback.setAttribute('aria-label', pagePlayback.textContent + ' page motion');
  pagePlayback.title = pagePlayback.getAttribute('aria-label');
  playback.hidden = still || failed.has(film);
  playback.textContent = paused ? 'Play motion' : 'Pause motion';
  if (still) fog.style.removeProperty('translate');
  paintFog();
  for (const video of movies) {
    const usePoster = still || failed.has(video) || (video === fog && settings.atmosphere.fogDensity === 0);
    if (usePoster || !playing || (video !== fog && !visibleMovies.has(video))) {
      video.pause();
      if (usePoster && video.hasAttribute('src')) {
        video.removeAttribute('data-ready');
        video.removeAttribute('src');
        video.load();
      }
      continue;
    }
    const src = compact.matches && video.dataset.compact ? video.dataset.compact : video.dataset.src;
    if (video.getAttribute('src') !== src) {
      video.removeAttribute('data-ready');
      video.src = src;
    }
    video.play().catch(error => {
      if (current !== playbackAttempt || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') paused = true;
      else failed.add(video);
      updatePlayback();
    });
  }
}

air.style.setProperty('--fog-gain', settings.atmosphere.fogDensity / 100);
fog.defaultPlaybackRate = fog.playbackRate = settings.atmosphere.fogSpeed;
for (const video of movies) {
  video.addEventListener('playing', () => video.toggleAttribute('data-ready', true));
  video.addEventListener('error', () => {
    if (!video.hasAttribute('src')) return;
    failed.add(video);
    updatePlayback();
  });
}
for (const button of [pagePlayback, playback]) {
  button.addEventListener('click', () => { paused = !paused; updatePlayback(); });
}
const mediaObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.target === portrait) portraitVisible = entry.isIntersecting;
    else if (entry.isIntersecting) visibleMovies.add(entry.target);
    else visibleMovies.delete(entry.target);
  }
  updatePlayback();
});
for (const video of movies) if (video !== fog) mediaObserver.observe(video);
mediaObserver.observe(portrait);
compact.addEventListener('change', updatePlayback);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) counts.forEach(settle);
  updatePlayback();
});
motion.addEventListener('change', () => { counts.forEach(settle); updatePlayback(); });
connection?.addEventListener('change', updatePlayback);
document.documentElement.toggleAttribute('data-investor-arrival', !location.hash && scrollY <= 1 && !motion.matches && !connection?.saveData);
layout();
updatePlayback();
schedule();
