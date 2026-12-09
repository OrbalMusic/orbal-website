import {defaultFlight, readFlight} from './flight-timeline.js?v=36';
// Defaults also let the Home build read earlier v1 Landing Motion exports.
export const parameters = [
  { key: 'textTrigger', section: 'scroll', label: 'Text entrance', unit: 'vh', min: 10, max: 100, step: 1, initial: 85 },
  { key: 'guideTrigger', section: 'scroll', label: 'How it works', unit: 'vh', min: 10, max: 100, step: 1, initial: 74 },
  { key: 'heroFade', section: 'opening', label: 'Hero fade', unit: 'vh', min: 10, max: 60, step: 1, initial: 28 },
  { key: 'approachTravel', section: 'opening', label: 'Orb approach', unit: 'vh', min: 60, max: 400, step: 1, initial: 144 },
  { key: 'promiseTravel', section: 'opening', label: 'Between promises', unit: 'vh', min: 27, max: 160, step: 1, initial: 51 },
  { key: 'guideTravel', section: 'opening', label: 'Guide travel', unit: 'vh', min: 90, max: 260, step: 1, initial: 155 },
  { key: 'blurIn', section: 'opening', label: 'Phrase blur in', unit: 'px', min: 0, max: 14, step: 1, initial: 5 },
  { key: 'blurOut', section: 'opening', label: 'Phrase blur out', unit: 'px', min: 0, max: 14, step: 1, initial: 6 },
  { key: 'studioLight', section: 'atmosphere', label: 'Scene light', unit: '%', min: 0, max: 100, step: 1, initial: 100 },
  { key: 'fogDensity', section: 'atmosphere', label: 'Fog density', unit: '%', min: 0, max: 200, step: 1, initial: 100 },
  { key: 'fogSpeed', section: 'atmosphere', label: 'Fog speed', unit: '×', min: .25, max: 2, step: .05, initial: 1 },
  { key: 'fogTravel', section: 'atmosphere', label: 'Fog rise per viewport', unit: 'vh', min: 0, max: 8, step: .5, initial: 6 },
  { key: 'grain', section: 'finish', label: 'Grain', unit: '%', min: 0, max: 12, step: .5, initial: 5 },
  { key: 'vignette', section: 'finish', label: 'Vignette', unit: '%', min: 0, max: 40, step: 1, initial: 9 },
];

export function validValue(value, field, fallback) {
  if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  const snapped = field.min + Math.round((number - field.min) / field.step) * field.step;
  return Number(Math.min(field.max, Math.max(field.min, snapped)).toFixed(2));
}

export function authoredValues(settings) {
  const values = Object.fromEntries(parameters.map(field => [
    field.key, validValue(settings[field.section]?.[field.key], field, field.initial),
  ]));
  return {...values,flight:readFlight(settings.flight) ?? structuredClone(defaultFlight)};
}

export function mergeValues(authored, overrides) {
  const values = Object.fromEntries(parameters.map(field => [
    field.key, validValue(overrides?.[field.key], field, authored[field.key]),
  ]));
  return {...values,flight:readFlight(overrides?.flight) ?? structuredClone(authored.flight)};
}

export function exportSettings(settings, values) {
  const file = structuredClone(settings);
  for (const {section, key} of parameters) {
    file[section] ??= {};
    file[section][key] = values[key];
  }
  file.flight = structuredClone(values.flight);
  return file;
}

export const draftKey = 'orbal.home.tuning.v2';

function readDraft() {
  const current = localStorage.getItem(draftKey);
  if (current !== null) return JSON.parse(current);
  const prior = JSON.parse(localStorage.getItem('orbal.home.tuning.v1'));
  // Older editors saved every field, including the two former defaults.
  // Retain authored overrides and let untouched fields inherit this release.
  if (prior?.approachTravel === 240) delete prior.approachTravel;
  if (prior?.promiseTravel === 85) delete prior.promiseTravel;
  return prior;
}

export function visitValues(authored, query, editor) {
  if (query.get('look') === '1') return mergeValues(authored, Object.fromEntries(query));
  if (editor) {
    try { return mergeValues(authored, readDraft()); }
    catch { /* Storage can be disabled. The editor still works for this visit. */ }
  }
  return { ...authored };
}

export function previewURL(location, values) {
  const link = new URL(location.pathname, location.origin);
  link.searchParams.set('look', '1');
  for (const {key} of parameters) link.searchParams.set(key, values[key]);
  link.searchParams.set('flight', JSON.stringify(values.flight));
  return link.href;
}
