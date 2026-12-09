import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { saveSignup } from '../dist/signup.js';

const script = await readFile(new URL('../google-apps-script/Code.gs', import.meta.url), 'utf8');

test('only a successful save receipt confirms a signup', async t => {
  const url = 'https://signup.example.invalid/exec';
  const send = () => saveSignup(url, 'investor', ' sample@example.com ');
  const fetch = t.mock.method(globalThis, 'fetch', async (target, options) => {
    assert.equal(target, url);
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'omit');
    assert.deepEqual([...options.body], [['audience', 'investor'], ['email', 'sample@example.com']]);
    return Response.json({status: 'saved'});
  });
  await send();
  for (const response of [Response.json({status: 'retry'}), new Response('Sign in'),
    new Response(null, {status: 503}), Response.json({})]) {
    fetch.mock.mockImplementation(async () => response);
    await assert.rejects(send);
  }
  fetch.mock.mockImplementation(async () => { throw new TypeError('Network unavailable'); });
  await assert.rejects(send);
  await assert.rejects(() => saveSignup('', 'consumer', 'sample@example.com'));
});

function scriptFixture() {
  const rows = {Consumers: [], Investors: []};
  const flags = {busy: false, writeError: false, held: false};
  const lock = {
    tryLock: () => (flags.held = !flags.busy),
    hasLock: () => flags.held,
    releaseLock: () => { flags.held = false; }
  };
  function getSheetByName(title) {
    const saved = rows[title];
    return {
      getLastRow: () => saved.length + 1,
      getMaxRows: () => 1000,
      getRange: (row, column) => ({
        getDisplayValues: () => [['Received (UTC)', 'Email address']],
        createTextFinder: email => ({
          useRegularExpression() { return this; },
          matchCase() { return this; },
          matchEntireCell() { return this; },
          findNext: () => saved.some(([, value]) => value.toLowerCase() === email.toLowerCase())
        }),
        setRichTextValues: ([pair]) => {
          assert.equal(row, saved.length + 2);
          assert.equal(column, 1);
          assert.ok(flags.held);
          if (flags.writeError) throw new Error('Unavailable');
          saved.push([...pair]);
        }
      })
    };
  }
  const context = vm.createContext({
    ContentService: {MimeType: {JSON: 'json'}, createTextOutput: text => ({setMimeType: () => JSON.parse(text)})},
    LockService: {getScriptLock: () => lock},
    PropertiesService: {getScriptProperties: () => ({getProperty: () => 'test-sheet'})},
    SpreadsheetApp: {
      openById: () => ({getSheetByName}), flush() {},
      newRichTextValue: () => ({setText: text => ({build: () => text})})
    }
  });
  vm.runInContext(script, context);
  const post = (audience, email) => context.doPost({parameter: {audience, email}, contentLength: 80}).status;
  return {post, rows, flags};
}

test('one timestamped entry per address and audience, including retries', () => {
  const {post, rows} = scriptFixture();
  assert.equal(post('consumer', ' Sample+qa@example.com '), 'saved');
  assert.equal(post('consumer', 'sample+qa@example.com'), 'saved');
  assert.equal(post('investor', 'sample+qa@example.com'), 'saved');
  assert.equal(rows.Consumers.length, 1);
  assert.equal(rows.Investors.length, 1);
  assert.equal(rows.Consumers[0][1], 'Sample+qa@example.com');
  assert.equal(rows.Investors[0][1], 'sample+qa@example.com');
  assert.match(rows.Consumers[0][0], /^\d{4}-\d{2}-\d{2}T.*Z$/);
});

test('invalid submissions, busy locks and storage failures never receive a save receipt', () => {
  const {post, rows, flags} = scriptFixture();
  assert.equal(post('other', 'sample@example.com'), 'invalid');
  assert.equal(post('consumer', 'sample'), 'invalid');
  flags.busy = true;
  assert.equal(post('investor', 'sample@example.com'), 'retry');
  flags.busy = false;
  flags.writeError = true;
  assert.equal(post('investor', 'sample@example.com'), 'retry');
  assert.equal(flags.held, false);
  assert.deepEqual(rows, {Consumers: [], Investors: []});
});
