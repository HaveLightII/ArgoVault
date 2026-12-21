const { test } = require('node:test');
const assert = require('node:assert/strict');
const nodeCrypto = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const html = readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
const i = html.indexOf('/*CORE*/'), j = html.indexOf('/*COREEND*/', i);
assert.ok(i >= 0 && j > i, 'CORE section not found');
const core = html.slice(i + '/*CORE*/'.length, j);
const api = new Function('crypto', core +
  '\nreturn {recordSearchText,afGroups,pickProfile};')(nodeCrypto.webcrypto);

const recs = [
  { accountName: 'GitHub', username: 'alice@example.com', url: 'https://github.com' },
  { accountName: '銀行', accountType: '金融', username: 'bob', urls: ['https://bank.example'] },
  { accountName: 'Alpha', linkedAccount: 'carol', apps: [{ pkg: 'com.alpha.app', label: 'Alpha App' }] },
];
const isMatch = r => (r.url || '').includes('github.com');

test('afGroups splits matched and unlinked records, sorted by name', () => {
  const { matched, others } = api.afGroups(recs, isMatch, '');
  assert.deepEqual(matched.map(r => r.accountName), ['GitHub']);
  assert.deepEqual(others.map(r => r.accountName), ['銀行', 'Alpha']);
});

test('afGroups search matches name, username, URL and app, all tokens required', () => {
  assert.deepEqual(api.afGroups(recs, isMatch, 'alice').matched.map(r => r.accountName), ['GitHub']);
  assert.deepEqual(api.afGroups(recs, isMatch, 'bank.example').others.map(r => r.accountName), ['銀行']);
  assert.deepEqual(api.afGroups(recs, isMatch, '金融 bob').others.map(r => r.accountName), ['銀行']);
  assert.deepEqual(api.afGroups(recs, isMatch, 'com.alpha').others.map(r => r.accountName), ['Alpha']);
  const none = api.afGroups(recs, isMatch, 'alice bank');
  assert.deepEqual(none.matched, []);
  assert.deepEqual(none.others, []);
});

test('recordSearchText is case-insensitive and skips empty fields', () => {
  assert.ok(api.recordSearchText(recs[0]).includes('github'));
  assert.equal(api.recordSearchText({}), '');
});

test('pickProfile preselects the last chosen vault', () => {
  assert.equal(api.pickProfile(['afother', 'uitest'], 'uitest'), 'uitest');
  assert.equal(api.pickProfile(['afother', 'uitest'], 'afother', 'uitest'), 'afother');
});

test('pickProfile falls back when the last vault is gone or unrecorded', () => {
  assert.equal(api.pickProfile(['afother', 'uitest'], 'deleted', 'uitest'), 'uitest');
  assert.equal(api.pickProfile(['afother', 'uitest'], ''), 'afother');
  assert.equal(api.pickProfile([], 'uitest'), '');
  assert.equal(api.pickProfile(null, 'uitest'), '');
});
