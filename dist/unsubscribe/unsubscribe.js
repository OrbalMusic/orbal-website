const title = document.querySelector('#unsubscribe-title');
const message = document.querySelector('#unsubscribe-message');
const form = document.querySelector('#unsubscribe-form');
const email = document.querySelector('#unsubscribe-email');
const submit = form.querySelector('[type="submit"]');
const endpoint = window.ORBAL_UNSUBSCRIBE_ENDPOINT
  || document.querySelector('meta[name="unsubscribe-endpoint"]')?.content?.trim();

let active;

function showForm() {
  form.hidden = false;
  submit.disabled = false;
  email.setAttribute('aria-invalid', 'false');
}

function showSuccess() {
  form.hidden = true;
  title.textContent = 'You have successfully unsubscribed';
  message.textContent = '';
  title.focus({ preventScroll: true });
}

function showError(text) {
  title.textContent = 'Please try again';
  message.textContent = text;
  showForm();
  email.focus({ preventScroll: true });
}

async function unsubscribe(address) {
  if (active) active.abort();
  if (!endpoint) {
    showError('Unsubscribe is unavailable. Please try again.');
    return;
  }

  const controller = new AbortController();
  active = controller;
  submit.disabled = true;
  email.readOnly = true;
  message.textContent = 'Unsubscribing…';

  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      body: new URLSearchParams({ email: address.trim() }),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal
    });
    if (!response.ok) throw new Error('Request failed');

    const result = await response.json();
    if (result?.status === 'saved') {
      showSuccess();
    } else if (result?.status === 'not_found') {
      showError(result.message || 'We couldn’t find that email address on our mailing list.');
    } else if (result?.status === 'invalid') {
      showError(result.message || 'Enter a valid email address.');
    } else {
      showError(result?.message || 'We couldn’t unsubscribe this email. Please try again.');
    }
  } catch {
    if (active === controller) {
      showError('We couldn’t unsubscribe this email. Please try again.');
    }
  } finally {
    clearTimeout(timeout);
    if (active === controller) {
      active = undefined;
      submit.disabled = false;
      email.readOnly = false;
    }
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  email.setAttribute('aria-invalid', String(!email.validity.valid));
  if (!email.validity.valid) {
    showError('Enter a valid email address.');
    return;
  }
  unsubscribe(email.value);
});

email.addEventListener('input', () => {
  email.setAttribute('aria-invalid', 'false');
  if (!active) message.textContent = '';
});

submit.disabled = false;
const address = new URLSearchParams(location.search).get('email')?.trim();
if (address) {
  email.value = address;
  unsubscribe(address);
} else {
  title.textContent = 'Unsubscribe';
  showForm();
  message.textContent = 'Enter your email address to unsubscribe.';
}
