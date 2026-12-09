const endpoint = 'https://script.google.com/macros/s/AKfycbxpkj5vO9kgqKEnFgaAmoepJNeFe-ECYSwk0RaWQY6GY2Hwy_E2Fq_nUSlmSTWMn5eWtg/exec';

export async function saveSignup(url, audience, email, signal) {
  if (!url) throw new Error('Signup endpoint is unavailable');
  const response = await fetch(url, {
    method: 'POST',
    body: new URLSearchParams({ audience, email: email.trim() }),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal
  });
  if (!response.ok) throw new Error('Request failed');
  const result = await response.json();
  if (result?.status !== 'saved') throw new Error('Missing save receipt');
}

export function connectSignup(form, audience, { status, validate, onSaved }) {
  const button = form.querySelector('[type="submit"]');
  const email = form.querySelector('[type="email"]');
  let active;

  function reset() {
    active?.abort();
    active = undefined;
    button.disabled = false;
    email.readOnly = false;
    status.textContent = '';
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (active || !validate()) return;
    const controller = new AbortController();
    active = controller;
    button.disabled = true;
    email.readOnly = true;
    status.textContent = 'Saving your email…';
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      await saveSignup(endpoint, audience, email.value, controller.signal);
      if (active === controller) onSaved();
    } catch {
      if (active === controller) status.textContent = 'We couldn’t confirm your signup. Please try again.';
    } finally {
      clearTimeout(timeout);
      if (active === controller) {
        active = undefined;
        button.disabled = false;
        email.readOnly = false;
      }
    }
  });
  button.disabled = false;
  email.addEventListener('input', () => { if (!active) status.textContent = ''; });
  return reset;
}
