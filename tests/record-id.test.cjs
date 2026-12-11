const { test } = require('node:test');
const assert = require('node:assert/strict');
const nodeCrypto = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const html = readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
const i = html.indexOf('/*CORE*/'), j = html.indexOf('/*COREEND*/', i);
assert.ok(i >= 0 && j > i, 'CORE section not found');
const core = html.slice(i + '/*CORE*/'.length, j);
const load = crypto => new Function('crypto', core + '\nreturn {newId};')(crypto).newId;

test('newId returns 16 lowercase hex characters and records the ID', () => {
  const newId = load(nodeCrypto.webcrypto);
  const taken = new Set();
  for (let n = 0; n < 200; n++) {
    const id = newId(taken);
    assert.match(id, /^[0-9a-f]{16}$/);
    assert.ok(taken.has(id));
  }
  assert.equal(taken.size, 200);
});

test('newId draws again when the ID is already taken', () => {
  const draws = [0x11, 0x11, 0x22, 0x33];
  let calls = 0;
  const fake = { getRandomValues: u => { u.fill(draws[calls++]); return u; } };
  const newId = load(fake);
  const taken = new Set(['1111111111111111']);
  assert.equal(newId(taken), '2222222222222222');
  assert.equal(calls, 3);
  assert.equal(newId(taken), '3333333333333333');
  assert.deepEqual([...taken].sort(), ['1111111111111111', '2222222222222222', '3333333333333333']);
});
