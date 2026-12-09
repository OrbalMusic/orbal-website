const travel = document.querySelector('.travel');
const stage = travel.querySelector('.stage');
const folds = [...stage.querySelectorAll('.fold')];
const buttons = [...stage.querySelectorAll('.tab')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const film = document.querySelector('.film video');
let bodyHeight = 0;
let pinTop = 0;
let active = 0;
let pinned = false;
let frame = 0;
let distance = 0;
let previousPosition;
let layoutFrame = 0;
const compact = matchMedia('(max-width: 900px)');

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
  if (!pinned) return;
  const fraction = Math.max(0, Math.min(1, (pinTop - travel.getBoundingClientRect().top) / distance));
  // Hold each story long enough to read. A short portion of each interval exchanges the two heights.
  const phase = fraction * 2;
  const lower = Math.floor(phase);
  const t = Math.min(1, Math.max(0, (phase - lower - 0.32) / 0.36));
  paint(lower + t * t * (3 - 2 * t));
}

function schedule() {
  document.body.classList.toggle('scrolled', window.scrollY > 8);
  if (!frame && pinned) frame = requestAnimationFrame(sync);
}

function layout() {
  layoutFrame = 0;
  const viewport = window.visualViewport;
  const smallHeight = parseFloat(getComputedStyle(travel, '::before').height) || innerHeight;
  const available = Math.floor(Math.min(smallHeight, viewport?.height ?? innerHeight));
  const canPin = !motion.matches && (!viewport || viewport.scale === 1);
  pinTop = document.querySelector('.site-header').getBoundingClientRect().height;
  stage.removeAttribute('data-fitted');
  stage.style.removeProperty('--story-image-height');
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
  const stageHeight = bodyHeight + headers;
  pinned = canPin && stageHeight + pinTop <= available;
  travel.style.setProperty('--stage-height', stageHeight + 'px');
  travel.classList.toggle('pinned', pinned);
  previousPosition = undefined;
  paint(active);
  distance = pinned ? travel.offsetHeight - stage.offsetHeight : 0;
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
      return;
    }
    const start = window.scrollY + travel.getBoundingClientRect().top - pinTop;
    window.scrollTo({top: start + (travel.offsetHeight - stage.offsetHeight) * index / 2, behavior: 'smooth'});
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
document.fonts.ready.then(scheduleLayout);
layout();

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
  if (motion.matches || document.hidden || button.closest('[inert]')) return;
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
const connection = navigator.connection;
let visible = false;
let paused = false;
let failed = false;
let playbackAttempt = 0;

function updateFilm() {
  const current = ++playbackAttempt;
  const still = motion.matches || connection?.saveData;
  playback.hidden = Boolean(still || failed);
  playback.textContent = paused ? 'Play motion' : 'Pause motion';
  if (still || failed || paused || !visible || document.hidden) {
    film.pause();
    if ((still || failed) && film.hasAttribute('src')) {
      film.removeAttribute('src');
      film.load();
    }
    return;
  }
  if (!film.hasAttribute('src')) film.src = film.dataset.src;
  film.play().catch(error => {
    if (current !== playbackAttempt || error.name === 'AbortError') return;
    if (error.name === 'NotAllowedError') paused = true;
    else failed = true;
    updateFilm();
  });
}

film.addEventListener('error', () => {
  if (!film.hasAttribute('src')) return;
  failed = true;
  updateFilm();
});
playback.addEventListener('click', () => { paused = !paused; updateFilm(); });
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  updateFilm();
}).observe(film);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) counts.forEach(settle);
  updateFilm();
});
motion.addEventListener('change', () => { counts.forEach(settle); updateFilm(); });
connection?.addEventListener('change', updateFilm);
schedule();
