import { connectSignup } from '../../signup.js';

const statements = {
  hnw: '[Prescribed statement for certified high net worth individuals (Article 48), exact wording to be supplied by Jeremy.]',
  soph: '[Prescribed statement for self-certified sophisticated investors (Article 50A), exact wording to be supplied by Jeremy.]',
  pro: '[Confirmation for investment professionals (Article 19), exact wording to be supplied by Jeremy.]'
};
const gate = document.querySelector('#gate');
const request = document.querySelector('#req');
const error = document.querySelector('#err');
gate.addEventListener('change', event => {
  if (event.target.name === 'cat') {
    document.querySelector('#stmt').textContent = statements[event.target.value];
    document.querySelector('#g-agree').checked = false;
  }
});
gate.addEventListener('submit', event => {
  event.preventDefault();
  const name = document.querySelector('#g-name');
  name.value = name.value.trim();
  if (!gate.checkValidity()) {
    error.hidden = false;
    gate.reportValidity();
    return;
  }
  error.hidden = true;
  gate.hidden = true;
  document.querySelector('#area').hidden = false;
  document.querySelector('#h-area').focus({preventScroll: true});
  document.querySelector('#area').scrollIntoView({block: 'start'});
});
gate.querySelector('[type="submit"]').disabled = false;
const confirmation = document.querySelector('#done');
connectSignup(request, 'investor', {
  status: confirmation,
  validate: () => request.reportValidity(),
  onSaved() {
    request.hidden = true;
    confirmation.textContent = 'Thanks. The ORBAL team has received your request.';
    confirmation.focus();
  }
});
