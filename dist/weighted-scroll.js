export function createWeightedScroll(wake, enabled) {
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  let target;
  let lastTime;
  let position;
  let lastWritten;
  let direction;

  function cancel() {
    target = undefined;
    lastTime = undefined;
  }

  function onWheel(event) {
    if (!enabled() || !finePointer.matches || !event.cancelable || event.defaultPrevented ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY) || event.target.closest?.('.parameterizer-panel') ||
        document.querySelector('dialog[open], .menu[open]')) {
      cancel();
      return;
    }

    const mode = event.deltaMode;
    const delta = event.deltaY * (mode === 1 ? 18 : mode === 2 ? innerHeight : 1);
    const nextDirection = Math.sign(delta);
    const actual = scrollY;
    const boundary = document.documentElement.scrollHeight - innerHeight;
    if ((actual <= 0 && delta < 0) || (actual >= boundary - 1 && delta > 0)) {
      cancel();
      return;
    }
    event.preventDefault();

    // Reversal drops the old destination. A new gesture never has to catch up to it.
    if (target === undefined || direction !== nextDirection || Math.abs(actual - lastWritten) > 2) {
      position = target = lastWritten = actual;
      lastTime = undefined;
    }
    direction = nextDirection;
    const lead = innerHeight * .93;
    const destination = Math.max(actual - lead, Math.min(actual + lead, target + delta));
    target = Math.max(0, Math.min(boundary, destination));
    wake();
  }

  function syncInput() {
    window.removeEventListener('wheel', onWheel);
    cancel();
    if (finePointer.matches) window.addEventListener('wheel', onWheel, { passive: false });
  }
  finePointer.addEventListener('change', syncInput);
  syncInput();

  window.addEventListener('pointerdown', cancel, { passive: true });
  window.addEventListener('touchstart', cancel, { passive: true });
  window.addEventListener('keydown', cancel);
  window.addEventListener('popstate', cancel);
  document.addEventListener('orbal:waitlist-change', cancel);

  return {
    cancel,
    advance(time) {
      if (target === undefined) return false;
      if (document.hidden || !enabled() || Math.abs(scrollY - lastWritten) > 2) {
        cancel();
        return false;
      }
      const elapsed = lastTime === undefined ? 16 : Math.min(50, time - lastTime);
      lastTime = time;
      position += (target - position) * (1 - Math.exp(-elapsed / 118));
      const settled = Math.abs(target - position) < .8;
      window.scrollTo({ top: settled ? target : position, behavior: 'instant' });
      lastWritten = scrollY;
      if (settled) cancel();
      return !settled;
    },
    get active() { return target !== undefined; },
  };
}
