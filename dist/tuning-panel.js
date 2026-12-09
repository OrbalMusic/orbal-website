import {mountFlightEditor} from './flight-editor.js?v=41';
import {readFlight} from './flight-timeline.js?v=36';
import { authoredValues, draftKey, exportSettings, parameters, previewURL, validValue } from './tuning-values.js?v=37';

export async function mountTuningPanel({settings, authored, tuning, applyTuning, open}) {
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = new URL('./tuning-panel.css?v=38-system', import.meta.url).href;
  const ready = new Promise(resolve => { sheet.onload = () => resolve(true); sheet.onerror = () => resolve(false); });
  document.head.append(sheet);
  if (!await ready) return;

  const host = document.createElement('div');
  host.className = 'home-tuner';
  host.innerHTML = `
    <button class="tuner-launch" type="button" aria-expanded="false" aria-controls="tuning-panel">Motion settings</button>
    <aside id="tuning-panel" class="parameterizer-panel" aria-labelledby="tuning-title" hidden>
      <header class="parameterizer-header">
        <div><a class="tuner-home" href="https://www.beck.fyi/orbal-studio/editors/design-studio/">Design Studio home</a><h2 id="tuning-title">Motion settings</h2></div>
        <button type="button" class="tuner-hide" aria-label="Hide motion settings">Hide</button>
      </header>
      <nav class="tuner-tabs" aria-label="Settings groups">
        <button type="button" data-group="flight" aria-pressed="false">Flight</button>
        <button type="button" data-group="scroll" aria-pressed="true">Scroll</button>
        <button type="button" data-group="atmosphere" aria-pressed="false">Atmosphere</button>
        <button type="button" data-group="finish" aria-pressed="false">Finish</button>
      </nav>
      <div class="parameterizer-scroll">
        <fieldset data-section="flight"></fieldset>
        <fieldset data-section="scroll"><legend>Scroll triggers</legend>
          <p class="tuner-hint">Measured from the top of the viewport.</p>
          <label class="tuner-guide-switch"><input type="checkbox" checked> Show trigger line</label>
        </fieldset>
        <fieldset data-section="opening"><legend>Hero through How it works</legend></fieldset>
        <fieldset data-section="atmosphere"><legend>Atmosphere</legend></fieldset>
        <fieldset data-section="finish"><legend>Finish</legend></fieldset>
      </div>
      <footer class="parameterizer-actions">
        <button class="tuner-copy" type="button">Copy preview link</button>
        <div class="tuner-files">
          <button type="button" data-action="export">Export JSON</button>
          <button type="button" data-action="import">Import JSON</button>
          <button type="button" data-action="reset">Reset</button>
        </div>
        <input type="file" accept=".json,application/json" hidden>
        <input class="tuner-link-field" type="url" aria-label="Preview link" readonly hidden>
        <p class="tuner-status" role="status">Edits apply to this browser.</p>
      </footer>
    </aside>
    <div class="tuner-guide" aria-hidden="true" hidden><span></span></div>`;

  const find = selector => host.querySelector(selector);
  if (new URLSearchParams(location.search).get('from') === 'local-studio') {
    find('.tuner-home').href = 'http://127.0.0.1:4200/';
  }
  const panel = find('.parameterizer-panel');
  const launcher = find('.tuner-launch');
  const close = find('.tuner-hide');
  const guide = find('.tuner-guide');
  const guideSwitch = find('.tuner-guide-switch input');
  const status = find('.tuner-status');
  const linkField = find('.tuner-link-field');
  const fileInput = find('input[type=file]');
  const content = find('.parameterizer-scroll');
  content.addEventListener('focusin', event => {
    // WebKit can focus a field inside the dock without scrolling it into view.
    const field = (event.target.closest('.parameterizer-row') ?? event.target).getBoundingClientRect();
    const viewport = content.getBoundingClientRect();
    if (field.bottom > viewport.bottom - 4) content.scrollTop += field.bottom - viewport.bottom + 4;
    else if (field.top < viewport.top + 4) content.scrollTop += field.top - viewport.top - 4;
  });
  const rows = new Map();
  let activeGuide = parameters.find(field => field.key === 'textTrigger');
  const flight = mountFlightEditor(find('[data-section="flight"]'),tuning,points=>{
    linkField.hidden = true;
    applyTuning({...tuning,flight:points});
    persist();
  });
  const tabs = [...host.querySelectorAll('.tuner-tabs [data-group]')];
  function selectGroup(group) {
    panel.dataset.group = group;
    for (const button of tabs) button.setAttribute('aria-pressed', String(button.dataset.group===group));
    content.scrollTop=0;
    flight.setActive(group==='flight' && !panel.hidden);
    drawGuide();
  }
  for (const tab of tabs) tab.addEventListener('click',()=>selectGroup(tab.dataset.group));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function describeTriggers() {
    find('.tuner-hint').textContent = reduced.matches || new URLSearchParams(location.search).get('still') === '1'
      ? 'Text stays settled in this view.' : 'Measured from the top of the viewport.';
  }
  reduced.addEventListener('change', describeTriggers);
  describeTriggers();

  function drawGuide() {
    guide.hidden = panel.dataset.group !== 'scroll' || panel.hidden || !guideSwitch.checked || !activeGuide;
    if (!activeGuide) return;
    guide.style.top = tuning[activeGuide.key] + '%';
    guide.dataset.height = tuning[activeGuide.key] + ' vh';
    guide.firstElementChild.textContent = activeGuide.label + ' · ' + tuning[activeGuide.key] + ' vh';
  }

  function setOpen(visible, focus = true) {
    launcher.hidden = visible;
    launcher.setAttribute('aria-expanded', String(visible));
    panel.hidden = !visible;
    flight.setActive(visible && panel.dataset.group==='flight');
    drawGuide();
    if (focus) (visible ? close : launcher).focus({preventScroll: true});
  }
  launcher.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false));
  guideSwitch.addEventListener('change', drawGuide);
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      setOpen(false);
    }
  });

  function persist(message = 'Saved in this browser.') {
    try {
      localStorage.setItem(draftKey, JSON.stringify(tuning));
      status.textContent = message;
    } catch {
      status.textContent = 'Browser storage is unavailable. Export to keep these settings.';
    }
  }

  function display(field) {
    const {range, exact} = rows.get(field.key);
    const value = tuning[field.key];
    range.value = exact.value = value;
    range.style.setProperty('--fill', ((value - field.min) / (field.max - field.min) * 100) + '%');
    range.setAttribute('aria-valuetext', value + ' ' + field.unit);
  }

  function update(field, value) {
    if (tuning[field.key] !== value) {
      linkField.hidden = true;
      applyTuning({...tuning, [field.key]: value});
    }
    display(field);
    drawGuide();
  }

  for (const field of parameters) {
    const row = document.createElement('div');
    row.className = 'parameterizer-row';
    const id = 'tune-' + field.key;
    row.innerHTML = `<label for="${id}">${field.label}</label>
      <input type="range" id="${id}">
      <span class="tuner-number"><input type="number" aria-label="${field.label}, exact value in ${field.unit}"><span>${field.unit}</span></span>`;
    const range = row.querySelector('[type=range]');
    const exact = row.querySelector('[type=number]');
    for (const input of [range, exact]) {
      input.min = field.min;
      input.max = field.max;
      input.step = field.step;
      if (field.section === 'opening') input.addEventListener('focus', () => { activeGuide = null; drawGuide(); });
      if (field.section === 'scroll') input.addEventListener('focus', () => { activeGuide = field; drawGuide(); });
    }
    range.addEventListener('input', () => {
      if (field.section === 'scroll') activeGuide = field;
      update(field, validValue(range.value, field, tuning[field.key]));
    });
    range.addEventListener('change', () => persist());
    exact.addEventListener('blur', () => {
      const value = validValue(exact.value, field, tuning[field.key]);
      const changed = tuning[field.key] !== value;
      update(field, value);
      if (changed) persist();
    });
    exact.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      if (event.key === 'Escape') exact.value = tuning[field.key];
      range.focus({preventScroll: true}); // Blur commits valid input and restores an unfinished draft.
    });
    rows.set(field.key, {range, exact});
    const group = find('[data-section="' + field.section + '"]');
    group.insertBefore(row, group.querySelector('.tuner-guide-switch'));
    display(field);
  }

  function replace(values, message) {
    linkField.hidden = true;
    applyTuning(values);
    parameters.forEach(display);
    flight.refresh();
    drawGuide();
    persist(message);
  }
  find('[data-action=reset]').addEventListener('click', () => replace(authored, 'Restored the published settings.'));
  find('.tuner-copy').addEventListener('click', async () => {
    const link = previewURL(location, tuning);
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = 'Preview link copied with these settings.';
    } catch {
      linkField.hidden = false;
      linkField.value = link;
      linkField.focus();
      linkField.select();
      status.textContent = 'Select and copy this preview link.';
    }
  });
  find('[data-action=export]').addEventListener('click', () => {
    const json = JSON.stringify(exportSettings(settings, tuning), null, 2) + '\n';
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([json], {type: 'application/json'}));
    link.download = 'orbal-home-settings.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    status.textContent = 'Exported Home settings.';
  });
  find('[data-action=import]').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try {
      if (file.size > 1024 * 1024) throw Error();
      const parsed = JSON.parse(await file.text());
      if (parsed?.version !== 1 || !parsed.effects || !parsed.shared || !parsed.finish || !parsed.scroll) throw Error();
      if ('flight' in parsed && !readFlight(parsed.flight)) throw Error();
      replace(authoredValues(parsed), 'Imported Home settings and flight milestones.');
    } catch { status.textContent = 'Choose an ORBAL Home or Landing Motion settings JSON file.'; }
    fileInput.value = '';
  });
  document.body.append(host);
  selectGroup(new URLSearchParams(location.search).get('tab')==='flight'?'flight':'scroll');
  setOpen(open, false);
}
