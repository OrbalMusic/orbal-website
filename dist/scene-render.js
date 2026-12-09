import {columns, rows, depths, handoffTile, sampleFlight} from './flight-lattice.js?v=36';
import poses from './flight-poses.js?v=26';
import { plateFormats, poseCount } from './flight-layout.js?v=35';
import { ramp } from './scene-map.js?v=38';

function framePosition(progress) {
  const index = progress * poseCount;
  const first = Math.floor(index);
  return [first, Math.min(first + 1, poseCount), index - first];
}

function studioPose(progress, paletteMix = 0) {
  const [first, next, blend] = framePosition(progress);
  const [z, crossing] = poses[first].map((value, i) => value + (poses[next][i] - value) * blend);
  const inside = Math.max(0,(progress - .75) / .25) ** 2;
  return { x: .24 * inside, yOffset: .10 * inside, z: z - .76 * inside, crossing, paletteMix };
}

// The baked Studio take eases from rest. During the dissolve, sample the
// existing views by distance travelled and rejoin Studio timing on approach.
const outsideZ = poses[0][0];
const exteriorPace = (outsideZ - studioPose(.25).z) / .25;
function filmPosition(depth) {
  if (depth <= 0 || depth >= .32) return depth;
  const steadyZ = outsideZ - depth * exteriorPace;
  const nativeMix = ramp(depth, .12, .32);
  const z = steadyZ + nativeMix * (studioPose(depth).z - steadyZ);
  const next = poses.findIndex(pose => pose[0] <= z);
  if (next <= 0) return 0;
  const previousZ = poses[next - 1][0];
  return (next - 1 + (previousZ - z) / (previousZ - poses[next][0])) / poseCount;
}

export function cameraReceipt(depth, paletteMix = 0) {
  return studioPose(filmPosition(depth), paletteMix);
}

export function connectLoop(video, container) {
  let active = false;
  let source;
  let loading;
  let objectURL;
  const markBlocked = () => { if (active) container.dataset.videoBlocked = ''; };
  const playLoaded = () => {
    if (!active) return;
    video.muted = true;
    video.play().catch(() => { if (video.paused) markBlocked(); });
  };

  video.addEventListener('playing', () => {
    container.dataset.playing = '';
    delete container.dataset.videoBlocked;
  });
  video.addEventListener('error', markBlocked);
  const retryPlayback = () => {
    if (active && objectURL && video.paused) playLoaded();
  };
  document.addEventListener('pointerdown', retryPlayback, { passive: true });
  document.addEventListener('touchend', retryPlayback, { passive: true });

  return function play(shouldPlay, path = video.dataset.media) {
    if (!shouldPlay) {
      if (active) video.pause();
      active = false;
      return;
    }
    if (active && source === path) return;
    active = true;
    if (source !== path) {
      source = path;
      video.pause();
      delete container.dataset.playing;
      delete container.dataset.videoBlocked;
      if (objectURL) {
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(objectURL);
        objectURL = undefined;
      }
    }
    if (objectURL) {
      playLoaded();
      return;
    }
    if (loading === path) return;
    loading = path;

    // The review host serves whole MP4 files. A Blob lets WebKit seek in these short loops.
    fetch(path, { mode: 'same-origin' }).then(response => {
      if (!response.ok) throw new Error('The film could not be loaded.');
      return response.blob();
    }).then(blob => {
      if (source !== path) return;
      objectURL = URL.createObjectURL(blob);
      video.src = objectURL;
      playLoaded();
    }).catch(() => { if (source === path) markBlocked(); })
      .finally(() => { if (loading === path) loading = undefined; });
  };
}

export function createSceneRenderer({ atmosphere, cameraCanvas, air, orb, ruby, rubyField }, wake) {
  const context = cameraCanvas.getContext('2d', { alpha: false });
  if (context) document.documentElement.dataset.camera = 'canvas';
  const scene = atmosphere.querySelector('.flight-scene');
  const playAir = connectLoop(air, air.parentElement);
  const playOrb = connectLoop(orb, orb);
  const playRuby = connectLoop(ruby, rubyField);
  const rubyCanvas = rubyField.querySelector('canvas');
  const rubyContext = ruby.requestVideoFrameCallback && rubyCanvas.getContext('2d', { alpha: false });
  if (rubyContext) rubyField.dataset.canvas = '';
  let rubyCallback;
  const atlases = new Map();
  let view;
  let lastView;
  let lastRoomMix;
  let lastHandoff;
  let lastWeights;
  let lastProgress;
  let lastOrbTime;
  let blendStarted;
  let frameCallback;
  let drawPlayingFilm = false;
  function nextFilmFrame() {
    if (!drawPlayingFilm || frameCallback !== undefined) return;
    const present = () => {
      frameCallback = undefined;
      if (!drawPlayingFilm) return;
      wake();
      nextFilmFrame();
    };
    frameCallback = orb.requestVideoFrameCallback
      ? orb.requestVideoFrameCallback(present) : setTimeout(present, 1000 / 15);
  }

  // Chrome reduced scroll presentation to 30 Hz while both native videos
  // were visible in the Live overlap. Present the original Ruby frames once
  // per decoded frame. The air remains independent and scrolling keeps its clock.
  function drawRuby() {
    rubyCallback = undefined;
    if (ruby.paused || ruby.readyState < 2) return;
    rubyContext.drawImage(ruby, 0, 0, rubyCanvas.width, rubyCanvas.height);
    if (!rubyField.hasAttribute('data-frame')) rubyField.dataset.frame = '';
    rubyCallback = ruby.requestVideoFrameCallback(drawRuby);
  }

  function followRuby(active) {
    if (!rubyContext) return;
    if (active && rubyCallback === undefined) rubyCallback = ruby.requestVideoFrameCallback(drawRuby);
    if (!active && rubyCallback !== undefined) {
      ruby.cancelVideoFrameCallback(rubyCallback);
      rubyCallback = undefined;
    }
  }
  ruby.addEventListener('playing', () => followRuby(true));

  function prepare(next) {
    if (!context || view === next) return;
    if (view) delete document.documentElement.dataset.graphics;
    view = next;
    if (atlases.has(view)) return;
    const request = new Image();
    request.decoding = 'async';
    request.src = './assets/flight/' + view + '.webp?v=36';
    atlases.set(view, null);
    request.decode().then(() => {
      atlases.set(next, request);
      wake();
    }).catch(() => {});
  }

  function updateCamera(progress, roomMix, handoff, preferStill) {
    const still = atlases.get(view);
    const ready = !(preferStill && still) && orb.readyState >= 2 && orb.hasAttribute('data-playing') && orb.dataset.view === view;
    if (!still && !ready) return;
    const orbTime = ready ? orb.currentTime : undefined;
    const samePose = lastView === view && lastProgress === progress && lastRoomMix === roomMix && lastHandoff === handoff;
    if (samePose && lastOrbTime === orbTime && blendStarted === undefined) return;
    if (!samePose) {
      lastWeights = handoff === 1 ? new Map() : sampleFlight(progress, roomMix);
      if (handoff > 0) {
        for (const [tile,weight] of lastWeights) lastWeights.set(tile,weight*(1-handoff));
        lastWeights.set(handoffTile,handoff);
      }
    }
    if (lastView !== view) {
      cameraCanvas.width = plateFormats[view].width;
      cameraCanvas.height = plateFormats[view].height;
      blendStarted = undefined;
    }
    if (ready && still && lastView === view && lastOrbTime === undefined) blendStarted = performance.now();
    const filmMix = blendStarted === undefined ? 1 : ramp(performance.now() - blendStarted, 0, 180);
    if (filmMix === 1) blendStarted = undefined;
    // Accumulated weight produces the exact camera × light blend with normal
    // source-over drawing, including when the decoder joins a visible still.
    let accumulated = 0;
    const paint = (image, width, height, gain) => {
      const w = width/columns, h = height/rows;
      for (const [index,weight] of lastWeights) {
        accumulated += gain * weight;
        context.globalAlpha = gain * weight / accumulated;
        // Keep the nearer exterior edge sharp as the lens moves between samples.
        const exterior = 1 - ramp(progress, .45, .65);
        const scale = exterior && depths[index] < progress
          ? 1 + exterior*(studioPose(depths[index]).z/studioPose(progress).z-1) : 1;
        const sw = (w-2)/scale, sh = (h-2)/scale;
        context.drawImage(image,(index%columns)*w+(w-sw)/2,Math.floor(index/columns)*h+(h-sh)/2,
          sw,sh,0,0,cameraCanvas.width,cameraCanvas.height);
      }
    };
    if (still && (!ready || filmMix < 1)) paint(still,still.naturalWidth,still.naturalHeight,ready ? 1-filmMix : 1);
    if (ready && filmMix > 0) paint(orb,orb.videoWidth,orb.videoHeight,filmMix);
    if (lastView !== view || !document.documentElement.dataset.graphics) document.documentElement.dataset.graphics = 'plates';
    lastView = view;
    lastProgress = progress;
    lastRoomMix = roomMix;
    lastHandoff = handoff;
    lastOrbTime = orbTime;
  }

  return {
    paint(frame, narrow, preferStill) {
      scene.style.opacity = frame.firstLight;
      const blendOrb = frame.firstLight > 0 ? frame.orb / frame.firstLight : 0;
      if (!context) scene.style.setProperty('--orb-film', blendOrb);
      if (frame.green === 0) return;
      const desired = narrow ? 'phone' : 'wide';
      prepare(desired);
      if (!context || !atlases.get(view)) {
        scene.style.setProperty('--outside-scale', Math.min(1.65, poses[0][0] / Math.max(.18, cameraReceipt(frame.camera).z)));
        scene.style.setProperty('--poster-violet', ramp(frame.camera, .26, .64));
        scene.style.setProperty('--poster-interior', frame.interiorMix + (1-frame.interiorMix)*frame.guideHandoff);
        scene.style.setProperty('--poster-green', frame.roomMix + (1-frame.roomMix)*frame.guideHandoff);
      }
      if (context && frame.firstLight > 0) updateCamera(filmPosition(frame.camera), frame.roomMix, frame.guideHandoff, preferStill);
    },
    play(visible, narrow) {
      playAir(visible.air);
      const format = narrow ? 'phone' : 'wide';
      if (orb.dataset.view !== format) orb.dataset.view = format;
      playOrb(visible.orb, context ? './assets/flight/' + format + '.mp4?v=36' : orb.dataset[format]);
      playRuby(visible.ruby);
      followRuby(visible.ruby);
      drawPlayingFilm = Boolean(context && visible.orb && visible.drawing && !orb.paused && orb.hasAttribute('data-playing'));
      if (drawPlayingFilm) nextFilmFrame();
      else if (frameCallback !== undefined) {
        if (orb.cancelVideoFrameCallback) orb.cancelVideoFrameCallback(frameCallback);
        else clearTimeout(frameCallback);
        frameCallback = undefined;
      }
    },
  };
}
