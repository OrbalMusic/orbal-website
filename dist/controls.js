import { connectSignup } from './signup.js';

const menu = document.querySelector('.menu');
const menuButton = menu.querySelector('summary');
menu.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !menu.open) return;
  menu.open = false;
  menuButton.focus();
});
// menu.querySelector('nav').addEventListener('click', event => {
//   if (event.target.closest('a')) menu.open = false;
// });
document.addEventListener('pointerdown', event => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
});
window.addEventListener('pageshow', () => { menu.open = false; });

// Record the departure point before native fragment navigation starts.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]:not([data-waitlist])');
  if (!link || event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  history.replaceState({ ...history.state, orbalScroll: scrollY }, '');
});
window.addEventListener('popstate', event => {
  if (dialog.open) {
    dialog.close();
    releaseDialog(false);
  }
  if (typeof event.state?.orbalScroll !== 'number') return;
  requestAnimationFrame(() => {
    if (!dialog.open) scrollTo({ top: event.state.orbalScroll, behavior: 'instant' });
  });
});

const dialog = document.querySelector('.waitlist-dialog');
const form = dialog.querySelector('form');
const email = form.elements.email;
const error = dialog.querySelector('#email-error');
const status = dialog.querySelector('.form-confirmation');
const intro = dialog.querySelector('.dialog-intro');
const title = dialog.querySelector('#waitlist-title');
const dismiss = dialog.querySelector('.dialog-close');
let returnFocus;
let pagePosition;
let confirmationTimer;
let phaseTimer;
let phaseRevision = 0;
let submitted = false;
let pressedBackdrop = false;

function showError(invalid) {
  error.hidden = !invalid;
  if (invalid) email.setAttribute('aria-invalid', 'true');
  else email.removeAttribute('aria-invalid');
}

// Wait for the CSS choreography, including the staggered contents. An old
// completion must never close a newly opened dialog.
function runPhase(phase, complete) {
  clearTimeout(phaseTimer);
  const revision = ++phaseRevision;
  if (dialog.dataset.phase === 'opening' || dialog.dataset.phase === 'closing') {
    const current = getComputedStyle(dialog);
    const transform = current.transform;
    const scrimOpacity = getComputedStyle(dialog, '::backdrop').opacity;
    dialog.style.setProperty('--waitlist-from-opacity', current.opacity);
    dialog.style.setProperty('--waitlist-from-transform', transform);
    dialog.style.setProperty('--waitlist-from-scrim', scrimOpacity);
  } else {
    dialog.style.removeProperty('--waitlist-from-opacity');
    dialog.style.removeProperty('--waitlist-from-transform');
    dialog.style.removeProperty('--waitlist-from-scrim');
  }
  dialog.dataset.phase = phase;
  const animations = (dialog.getAnimations?.({ subtree: phase === 'opening' }) ?? [])
    .filter(animation => Number.isFinite(animation.effect?.getComputedTiming().endTime));
  const finish = () => {
    if (phaseRevision !== revision) return;
    ++phaseRevision;
    clearTimeout(phaseTimer);
    complete();
  };
  if (!animations.length || matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.hasAttribute('data-paused')) {
    finish();
    return;
  }
  const end = Math.max(...animations.map(animation => animation.effect.getComputedTiming().endTime));
  phaseTimer = setTimeout(finish, Math.min(1000, end + 80));
  Promise.allSettled(animations.map(animation => animation.finished)).then(finish);
}

function resetConfirmation() {
  clearTimeout(confirmationTimer);
  resetSignup();
  if (!submitted) return;
  submitted = false;
  form.reset();
  showError(false);
  status.textContent = '';
  intro.hidden = false;
  form.hidden = false;
}

function releaseDialog(restorePosition = true) {
  if (dialog.open || !pagePosition) return;
  ++phaseRevision;
  clearTimeout(phaseTimer);
  resetConfirmation();
  delete dialog.dataset.phase;
  delete document.documentElement.dataset.waitlistOpen;
  document.dispatchEvent(new Event('orbal:waitlist-change'));
  if (restorePosition) {
    returnFocus?.focus({ preventScroll: true });
    if (scrollY !== pagePosition.top || scrollX !== pagePosition.left) {
      scrollTo({ ...pagePosition, behavior: 'instant' });
    }
  }
  pagePosition = undefined;
  returnFocus = undefined;
}

function closeDialog() {
  if (!dialog.open || dialog.dataset.phase === 'closing') return;
  clearTimeout(confirmationTimer);
  if (!submitted) resetSignup();
  runPhase('closing', () => {
    dialog.close();
    releaseDialog();
  });
}

for (const trigger of document.querySelectorAll('[data-waitlist]')) {
  trigger.addEventListener('click', event => {
    if (typeof dialog.showModal !== 'function') return;
    event.preventDefault();
    if (dialog.open && dialog.dataset.phase !== 'closing') return;
    if (!dialog.open) {
      releaseDialog();
      pagePosition = { top: scrollY, left: scrollX };
      // Stop any native smooth scroll before locking the page at its current offset.
      scrollTo({ ...pagePosition, behavior: 'instant' });
      document.documentElement.dataset.waitlistOpen = '';
      document.dispatchEvent(new Event('orbal:waitlist-change'));
      dialog.showModal();
    } else resetConfirmation();
    returnFocus = trigger;
    dialog.scrollTop = 0;
    (matchMedia('(pointer: coarse)').matches ? title : email).focus({ preventScroll: true });
    runPhase('opening', () => { dialog.dataset.phase = 'open'; });
  });
}

dismiss.addEventListener('click', closeDialog);
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeDialog();
});
function hitsBackdrop(event) {
  if (event.target !== dialog) return false;
  const { left, top, right, bottom } = dialog.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
}
dialog.addEventListener('pointerdown', event => { pressedBackdrop = hitsBackdrop(event); });
dialog.addEventListener('click', event => {
  if (pressedBackdrop && hitsBackdrop(event)) closeDialog();
  pressedBackdrop = false;
});
dialog.addEventListener('close', () => releaseDialog());
dialog.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const controls = [...dialog.querySelectorAll('button, input')].filter(item => !item.disabled && item.getClientRects().length);
  const first = controls[0];
  const last = controls.at(-1);
  const active = document.activeElement;
  const next = event.shiftKey && (active === first || active === title) ? last
    : !event.shiftKey && active === last ? first : null;
  if (next) {
    event.preventDefault();
    next.focus();
  }
});
email.addEventListener('input', () => { if (email.validity.valid) showError(false); });
const resetSignup = connectSignup(form, 'consumer', {
  status,
  validate() {
    if (submitted || dialog.dataset.phase === 'closing') return false;
    showError(!email.validity.valid);
    if (!email.validity.valid) email.focus();
    return email.validity.valid;
  },
  onSaved() {
    submitted = true;
    status.textContent = 'You’re on the waitlist.';
    form.hidden = true;
    intro.hidden = true;
    dismiss.focus({ preventScroll: true });
    dialog.scrollTop = 0;
    confirmationTimer = setTimeout(closeDialog, 2500);
  }
});
