import { createTextEntrances } from './text-entrances.js?v=44';
import settings from './settings-defaults.js?v=37';
import { authoredValues, visitValues } from './tuning-values.js?v=37';
import { openingCues, createOpeningSequence } from './opening-sequence.js?v=56';
import { makeScrollMap, ramp } from './scene-map.js?v=43';
import { cameraReceipt, connectLoop, createSceneRenderer } from './scene-render.js?v=38';
import { createWeightedScroll } from './weighted-scroll.js?v=19';

const query = new URLSearchParams(location.search);
const review = query.has('qa');
const editor = query.get('tune') === '1' || query.has('review');
const authored = authoredValues(settings);
const tuning = {};
const airFilm = document.querySelector('.atmosphere-loop');
let refreshTuning;

function applyTuning(next) {
  const updateOpening = next.flight !== tuning.flight || Object.keys(settings.opening).some(key => next[key] !== tuning[key]);
  const updateText = updateOpening || next.textTrigger !== tuning.textTrigger || next.guideTrigger !== tuning.guideTrigger;
  const updateScene = next.fogTravel !== tuning.fogTravel || next.studioLight !== tuning.studioLight ||
    (next.fogDensity === 0) !== (tuning.fogDensity === 0);
  if (next.grain !== tuning.grain) document.querySelector('.grain').style.setProperty('--grain-opacity', next.grain / 100);
  if (next.vignette !== tuning.vignette) document.querySelector('.vignette').style.setProperty('--vignette-opacity', next.vignette / 100);
  if (next.fogDensity !== tuning.fogDensity) airFilm.parentElement.style.setProperty('--fog-gain', next.fogDensity / 100);
  if (next.studioLight !== tuning.studioLight) {
    for (const layer of document.querySelectorAll('.opening-still, .ruby-field')) layer.style.setProperty('--studio-gain', next.studioLight / 100);
  }
  if (next.fogSpeed !== tuning.fogSpeed) {
    airFilm.defaultPlaybackRate = airFilm.playbackRate = next.fogSpeed;
    airFilm.style.setProperty('--fog-fallback-cycle', (8 / next.fogSpeed) + 's');
  }
  Object.assign(tuning, next);
  if (updateText || updateScene) refreshTuning?.(updateText, updateScene);
}

applyTuning(visitValues(authored, query, editor));
if (editor) {
  import('./tuning-panel.js?v=41').then(({ mountTuningPanel }) => {
    mountTuningPanel({ settings, authored, tuning, applyTuning, open: query.get('tune') === '1' });
  });
}
const progressBar = document.querySelector('.scroll-position');
const progressFill = progressBar.firstElementChild;
function showProgress(y, end) {
  const value = end > 0 ? Math.min(1, Math.max(0, y / end)) : 1;
  progressBar.hidden = false;
  progressFill.style.transform = 'scaleY(' + value.toFixed(5) + ')';
  const percent = String(Math.round(value * 100));
  if (progressBar.getAttribute('aria-valuenow') !== percent) progressBar.setAttribute('aria-valuenow', percent);
}
if (query.get('still') !== '1' && typeof Element.prototype.animate === 'function' &&
    typeof Element.prototype.getAnimations === 'function') startHomeMotion();
else {
  if (editor || query.get('look') === '1') document.documentElement.dataset.finish = '';
  const update = () => showProgress(scrollY, document.documentElement.scrollHeight - innerHeight);
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

function startHomeMotion() {
  const html = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-width: 900px)');
  const header = document.querySelector('.header');
  const hero = document.querySelector('.hero');
  const story = document.querySelector('.story');
  const desk = document.querySelector('.hero-photo');
  const deskPhoto = desk.querySelector('img');
  const discover = document.querySelector('.discover');
  const discoverStage = discover.querySelector('.discover-stage');
  const liveStage = document.querySelector('.live-stage');
  const benefits = document.querySelector('.benefits');
  const audiences = document.querySelector('.audiences');
  const closingTitle = document.querySelector('.closing h2');
  const closingMark = document.querySelector('.brand-closing .brand-mark');
  if ('IntersectionObserver' in window) {
    const closingBrand = closingMark.closest('.brand-closing');
    const speakerObserver = new IntersectionObserver(([entry], observer) => {
      if (entry.intersectionRatio < .5) return;
      closingBrand.dataset.speakerActive = '';
      observer.disconnect();
    }, { threshold: .5 });
    speakerObserver.observe(closingMark);
  }
  const atmosphere = document.querySelector('.opening-atmosphere');
  const siteAir = document.querySelector('.site-air');
  const air = siteAir.querySelector('video');
  const orb = atmosphere.querySelector('.orb-loop');
  const grade = atmosphere.querySelector('.reading-grade');
  const rubyField = document.querySelector('.ruby-field');
  const ruby = rubyField.querySelector('video');
  const pause = document.querySelector('.motion-control');
  const mobileMenu = document.querySelector('.menu nav');
  const dialog = document.querySelector('.waitlist-dialog');
  function placeMotionControl() {
    if (portrait.matches) mobileMenu.append(pause);
    else dialog.before(pause);
  }
  placeMotionControl();
  portrait.addEventListener('change', placeMotionControl);

  const photographs = [...document.querySelectorAll('.room-art, .audience figure')]
    .map(node => ({ node, image: node.querySelector('img'), room: node.classList.contains('room-art') }));
  const rails = [...document.querySelectorAll([
    '.hero-copy', '.benefits > :is(h2, .benefit-list)', '.room-copy',
    '.audience :is(h2, .audience-intro, .plans)', '.closing',
  ].join(', '))].map(node => ({ node, clipped: 0 }));
  const entrances = createTextEntrances(settings, tuning);
  const travel = settings.effects.photo.travel / 100;
  const sequence = createOpeningSequence(story, discover, travel);

  const graphics = createSceneRenderer({
    atmosphere, cameraCanvas: atmosphere.querySelector('canvas'), air, orb, ruby, rubyField,
  }, requestFrame);
  const wheel = createWeightedScroll(requestFrame, () => settings.scroll.smooth && !paused && !reduced.matches);
  const audienceTravel = travel * .82;
  html.style.setProperty('--audience-parallax-bleed', (audienceTravel * 50) + '%');
  let geometry;
  let fogOverhang;
  let fogStrength = 0;
  let pending = 0;
  let previousY;
  let paused = false;
  let mobileCameraMoving = false;
  let settleCamera;
  const films = new Map([...document.querySelectorAll('.handset-film')].map(video => [
    video.closest('.discover, .live-stage'), { video, visible: false, play: connectLoop(video, video) },
  ]));
  function syncFilms() {
    const still = reduced.matches || navigator.connection?.saveData || query.get('graphics') === 'off';
    for (const film of films.values()) {
      film.play(!still && !paused && !html.hasAttribute('data-waitlist-open') && !document.hidden && film.visible);
      if (still) delete film.video.dataset.playing;
    }
  }
  if ('IntersectionObserver' in window && CSS.supports('mask-image', 'linear-gradient(black, black)')) {
    const observers = [];
    function watchHandsets() {
      for (const observer of observers.splice(0)) observer.disconnect();
      for (const [section, film] of films) {
        const compact = portrait.matches;
        const rootMargin = !compact && section.matches('.live-stage') ? '0px 0px 600px 0px' : '0px';
        const observer = new IntersectionObserver(([entry]) => {
          film.visible = entry.isIntersecting;
          syncFilms();
        }, { rootMargin });
        observer.observe(compact ? film.video : section);
        observers.push(observer);
      }
    }
    watchHandsets();
    portrait.addEventListener('change', watchHandsets);
  }
  navigator.connection?.addEventListener('change', syncFilms);
  let dirty = true;
  let textChanged = false;
  let sceneChanged = false;
  let snapshot;


  function measure(y) {
    const bounds = node => {
      const box = node.getBoundingClientRect();
      return { top: box.top + y, bottom: box.bottom + y, height: box.height };
    };
    const height = innerHeight;
    const cues = openingCues(height, tuning);
    if (!reduced.matches) sequence.size(cues);
    const track = bounds(story);
    const scene = bounds(discover);
    const rubyBox = bounds(rubyField);
    const headerEdge = header.getBoundingClientRect().bottom;
    const scrollEnd = document.documentElement.scrollHeight - innerHeight;
    html.style.setProperty('--header-edge', headerEdge + 'px');
    return {
      height, cues, narrow: portrait.matches, hero: bounds(hero), ruby: rubyBox,
      headerEdge, scrollEnd, benefitsTop: bounds(benefits).top, audiences: bounds(audiences),
      rails: rails.map(rail => ({rail, box: bounds(rail.node)})),
      photos: photographs.map(photo => ({ ...photo, box: bounds(photo.node) })),
      map: makeScrollMap({
        height, cues, flight:tuning.flight, storyTop: track.top,
        discoverStage: { top: cues.guide + cues.guideSpan, height: discoverStage.offsetHeight },
        discoverBottom: scene.bottom, rubyTop: rubyBox.top, liveStage: bounds(liveStage), closingTitle: bounds(closingTitle).top, scrollEnd,
      }),
    };
  }

  function paintRails(y) {
    for (const {rail, box} of geometry.rails) {
      const cutoff = geometry.headerEdge + y - box.top;
      const clipped = box.bottom > y && cutoff > 0 ? Math.min(cutoff, box.height + 12) : 0;
      if (clipped === rail.clipped) continue;
      rail.clipped = clipped;
      if (clipped) rail.node.style.clipPath = 'inset(' + clipped + 'px -8px -12px)';
      else rail.node.style.removeProperty('clip-path');
    }
  }

  function paint(y, frame) {
    const { height, photos, map, benefitsTop, audiences } = geometry;
    desk.style.opacity = frame.desk;
    desk.style.filter = frame.desk > 0 && y > 0 ? 'blur(' + (7 * ramp(y, 0, geometry.cues.fadeEnd)).toFixed(1) + 'px)' : 'none';
    desk.style.visibility = frame.desk > 0 ? 'visible' : 'hidden';
    const portraitScale = 1.02 + frame.heroExit * travel * 1.25;
    deskPhoto.style.transform = 'scale(' + portraitScale.toFixed(5) + ')';
    atmosphere.style.opacity = frame.green * tuning.studioLight / 100;
    atmosphere.style.visibility = frame.green > 0 && (!geometry.narrow || y < benefitsTop) ? 'visible' : 'hidden';
    const closingFade = ramp(y, map.invitation, geometry.scrollEnd);
    const baseFog = .28 + .16 * frame.desk - .17 * frame.firstLight + .41 * ramp(y, map.greenRelease, map.greenEnd);
    const viewportBottom = y + height;
    // Keep a trace of foreground fog over the black ground. The audience edges
    // stay clear of fog so both photographs can meet the same black.
    const quietFog = ramp(viewportBottom, benefitsTop - height * .48, benefitsTop) *
      (1 - ramp(y, audiences.bottom + height * .20, audiences.bottom + height * .65));
    const audienceFade = ramp(viewportBottom, audiences.top - height * .35, audiences.top) *
      (1 - ramp(y, audiences.bottom + height * .06, audiences.bottom + height * .42));
    fogStrength = (baseFog + (.065 - baseFog) * quietFog) * (1 - audienceFade) * (1 - closingFade);
    siteAir.style.setProperty('--air-strength', fogStrength.toFixed(4));
    // Compact screens retain the drift within a shallow overscan instead of compositing a page-scaled movie.
    const travelRate = tuning.fogTravel / 100;
    const fullTravel = geometry.scrollEnd * travelRate;
    const overhang = Math.ceil(geometry.narrow ? Math.min(fullTravel, height * .18) : fullTravel);
    if (overhang !== fogOverhang) {
      air.style.setProperty('--fog-overhang', overhang + 'px');
      fogOverhang = overhang;
    }
    if (!paused) {
      const rate = geometry.narrow ? overhang / Math.max(1, geometry.scrollEnd) : travelRate;
      const offset = -Math.min(geometry.scrollEnd, Math.max(0, y)) * rate;
      air.style.translate = '0 ' + offset.toFixed(2) + 'px';
    }
    const greenMix = frame.roomMix + (1 - frame.roomMix) * frame.guideHandoff;
    const gradeDepth = frame.camera + (1 - frame.camera) * frame.guideHandoff;
    const pocketShade = ramp(y, geometry.cues.exit, geometry.cues.pocket + height * .55) * (1 - greenMix);
    atmosphere.style.filter = pocketShade > .001 ? 'brightness(' + (1 - .18 * pocketShade).toFixed(3) + ')' : 'none';
    const roomGrade = .50 + .50 * greenMix;
    grade.style.opacity = frame.firstLight * (.22 + (roomGrade - .22) * ramp(gradeDepth, .19, .83));
    rubyField.style.opacity = frame.ruby * tuning.studioLight / 100;
    liveStage.style.opacity = frame.liveSleeve;

    for (const { image, room, box } of photos) {
      if (!box.height || y + height < box.top || y > box.bottom) continue;
      const position = ramp(y, box.top - height, box.bottom) - .5;
      if (room) {
        image.style.transform = 'translateY(' + (position * travel * 100).toFixed(2) + '%) scale(' + (1 + travel + .042) + ')';
      } else {
        // Translate within the extra height of the image, leaving its feather stationary.
        const shift = position * audienceTravel / (1 + audienceTravel);
        image.style.transform = 'translateY(' + (shift * 100).toFixed(3) + '%)';
      }
    }
  }

  function requestFrame() {
    if (!pending && !document.hidden) pending = requestAnimationFrame(tick);
  }

  function tick(time) {
    pending = 0;
    const drifting = wheel.advance(time);
    const y = scrollY;
    const layout = dirty;
    if (layout) {
      geometry = measure(y);
      if (!reduced.matches) entrances.measure(y, innerHeight);
      dirty = false;
    }
    if (layout || y !== previousY) {
      paintRails(y);
      showProgress(y, geometry.scrollEnd);
    }
    if (reduced.matches) {
      previousY = y;
      return;
    }
    const { map, height, ruby: rubyBox, narrow } = geometry;
    const frame = map.frame(y);
    if (layout || y !== previousY || textChanged) {
      entrances.update(y);
      sequence.paint(y, geometry.cues, tuning, narrow, frame);
    }
    if (layout || y !== previousY || sceneChanged) paint(y, frame);
    textChanged = sceneChanged = false;
    previousY = y;

    const rubyVisible = frame.ruby > 0 && rubyBox.top < y + height && rubyBox.bottom > y;
    pause.hidden = false;
    const play = !paused && !html.hasAttribute('data-waitlist-open') && query.get('graphics') !== 'off';
    // Hold the current idle zoom while scroll takes over the lens.
    desk.toggleAttribute('data-drift', play && y === 0);
    const lit = tuning.studioLight > 0;
    const cameraVisible = !narrow || y < geometry.benefitsTop;
    if (lit && cameraVisible) graphics.paint(frame, narrow, mobileCameraMoving);
    graphics.play({
      air: play && tuning.fogDensity > 0 && fogStrength > .002 && y < geometry.scrollEnd,
      orb: play && lit && cameraVisible && (!narrow || (frame.firstLight > .002 && !mobileCameraMoving)) && frame.green > 0 && y < map.greenEnd + height * .2,
      drawing: frame.firstLight > 0,
      ruby: play && lit && rubyBox.top < y + height * 1.35 && rubyBox.bottom > y && (y < map.invitation || frame.ruby > .002),
    }, narrow);
    if (review) snapshot = { ...frame, ...map, cues: geometry.cues, y, height, rubyVisible };
    if (drifting) requestFrame();
  }

  function invalidate() {
    dirty = true;
    requestFrame();
  }

  function preferences() {
    syncFilms();
    html.toggleAttribute('data-motion', !reduced.matches);
    html.toggleAttribute('data-smooth', settings.scroll.smooth && !paused && !reduced.matches);
    html.toggleAttribute('data-bounce', !settings.scroll.preventBounce);
    html.toggleAttribute('data-selectable', settings.scroll.selectableText);
    pause.hidden = reduced.matches;
    if (reduced.matches) {
      air.style.removeProperty('translate');
      desk.removeAttribute('data-drift');
      entrances.disable();
      sequence.clear();
      wheel.cancel();
      graphics.play({ air: false, orb: false, ruby: false }, portrait.matches);
      for (const image of [deskPhoto, ...photographs.map(photo => photo.image)]) image.style.removeProperty('transform');
      for (const node of [desk, atmosphere, liveStage, rubyField]) {
        node.style.removeProperty('opacity');
        node.style.removeProperty('visibility');
        node.style.removeProperty('filter');
      }
    }
    invalidate();
  }

  function onScroll() {
    if (portrait.matches && !reduced.matches && geometry && scrollY < geometry.benefitsTop) {
      // Follow the authored camera from its matched still atlas while the phone is moving.
      // Restore independent film motion with the renderer’s existing dissolve at a reading hold.
      mobileCameraMoving = true;
      clearTimeout(settleCamera);
      settleCamera = setTimeout(() => { mobileCameraMoving = false; requestFrame(); }, 150);
    }
    requestFrame();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('orbal:waitlist-change', () => {
    syncFilms();
    requestFrame();
  });
  window.addEventListener('resize', invalidate, { passive: true });
  // The opening sets its scroll distance on the first layout pass. Resolve
  // direct review links against that layout on a fresh navigation.
  function openReviewFragment() {
    if (reduced.matches) return;
    if (location.hash === '#discover-screen') {
      const {guide, guideSpan} = openingCues(innerHeight, tuning);
      scrollTo({top: guide + guideSpan * .90, behavior: 'instant'});
    } else if (['#benefits', '#artists', '#venues'].includes(location.hash)) {
      document.getElementById(location.hash.slice(1)).scrollIntoView({block: 'start', behavior: 'instant'});
    }
  }
  window.addEventListener('pageshow', event => {
    invalidate();
    if (!event.persisted && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
      requestAnimationFrame(openReviewFragment);
    }
  });
  window.addEventListener('popstate', invalidate);
  orb.addEventListener('playing', invalidate);
  const cover = document.querySelector('.arrival-shade');
  cover.addEventListener('animationend', event => {
    if (event.animationName !== 'visit-unveil') return;
    html.removeAttribute('data-arrival');
    previousY = undefined;
    requestFrame();
  });
  if (getComputedStyle(cover).visibility === 'hidden') html.removeAttribute('data-arrival');
  pause.addEventListener('blur', requestFrame);
  document.addEventListener('visibilitychange', () => {
    syncFilms();
    if (document.hidden) {
      desk.removeAttribute('data-drift');
      wheel.cancel();
      graphics.play({ air: false, orb: false, ruby: false }, portrait.matches);
    } else requestFrame();
  });
  const observer = new ResizeObserver(invalidate);
  observer.observe(document.body);
  document.fonts.ready.then(() => { entrances.fontsChanged(); invalidate(); });
  reduced.addEventListener('change', preferences);
  pause.addEventListener('click', () => {
    paused = !paused;
    syncFilms();
    if (paused) wheel.cancel();
    sceneChanged = true;
    html.toggleAttribute('data-paused', paused);
    html.toggleAttribute('data-smooth', settings.scroll.smooth && !paused);
    pause.textContent = paused ? 'Resume motion' : 'Pause motion';
    requestFrame();
  });

  html.dataset.finish = '';
  html.style.setProperty('--vignette-clear', settings.finish.vignetteClear + '%');
  refreshTuning = (text, scene) => {
    if (text) dirty = true;
    textChanged ||= text;
    sceneChanged ||= scene;
    requestFrame();
  };
  preferences();

  if (review) window.orbalReview = () => ({
    ...snapshot, ...cameraReceipt(snapshot?.camera ?? 0, snapshot?.roomMix),
    renderer: html.dataset.graphics ?? 'posters',
    airTime: air.currentTime, orbTime: orb.currentTime, rubyTime: ruby.currentTime,
    paused, wheelActive: wheel.active,
  });
}
