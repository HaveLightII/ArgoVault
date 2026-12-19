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
  '\nreturn {recordUrls,setRecordUrls,loginUser,parseCsv,csvPlan,csvClassify};')(nodeCrypto.webcrypto);

test('recordUrls merges the legacy url and urls without duplicates', () => {
  assert.deepEqual(api.recordUrls({ url: 'https://a.example', urls: ['https://a.example/', 'https://b.example'] }),
    ['https://a.example', 'https://b.example']);
  const rec = {};
  api.setRecordUrls(rec, ['https://b.example', 'https://a.example', 'https://b.example/']);
  assert.deepEqual(rec.urls, ['https://b.example', 'https://a.example']);
  assert.equal(rec.url, 'https://b.example');
});

test('loginUser prefers username and falls back for older records', () => {
  assert.equal(api.loginUser({ username: 'new', linkedAccount: 'old', accountName: 'title' }, 'linkedAccount'), 'new');
  assert.equal(api.loginUser({ linkedAccount: 'old', accountName: 'title' }, 'linkedAccount'), 'old');
  assert.equal(api.loginUser({ accountName: 'title' }), 'title');
});

test('CSV formats map to username and urls; TOTP is not saved', () => {
  const chrome = api.csvPlan(api.parseCsv(
    'name,url,username,password,note\nExample,https://example.com,alice, secret ,hello\n'));
  assert.equal(chrome.format, 'chrome');
  assert.equal(chrome.items[0].rec.username, 'alice');
  assert.equal(chrome.items[0].rec.password, ' secret ');
  assert.deepEqual(chrome.items[0].rec.urls, ['https://example.com']);

  const bitwarden = api.csvPlan(api.parseCsv(
    'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n' +
    'Work,,login,Example,note,custom,,https://example.com,alice,secret,TOTPSECRET\n' +
    ',,card,Card,,,,,,,\n'));
  assert.equal(bitwarden.format, 'bitwarden');
  assert.equal(bitwarden.items[0].unsupported, true);
  assert.ok(!JSON.stringify(bitwarden.items[0].rec).includes('TOTPSECRET'));
  assert.equal(bitwarden.items[1].status, 'skip');

  const zh = api.csvPlan(api.parseCsv(
    '帳戶類型,帳號名稱,登入帳號,密碼,連結帳戶,姓名,備註,網址\n銀行,範例,alice,secret,,王小明,第一筆；第二筆,https://bank.example\n'));
  assert.equal(zh.format, 'zh');
  assert.equal(zh.items[0].rec.username, 'alice');
  assert.deepEqual(zh.items[0].rec.notes, ['第一筆', '第二筆']);
  assert.deepEqual(zh.items[0].rec.urls, ['https://bank.example']);

  const generic = api.csvPlan(api.parseCsv(
    'title,website,username,password,notes\nExample,https://example.com,alice,secret,hello\n'));
  assert.equal(generic.format, 'generic');
  assert.equal(generic.items[0].rec.accountName, 'Example');
});

test('CSV classification finds duplicates and password conflicts', () => {
  const plan = api.csvPlan(api.parseCsv(
    'name,url,username,password\nA,https://example.com,alice,same\nB,https://example.com,alice,same\nC,https://example.com,alice,other\nD,https://new.example,bob,new\n'));
  const counts = api.csvClassify(plan.items, [
    { accountName: 'Old', username: 'alice', password: 'same', urls: ['https://example.com'] }
  ]);
  assert.deepEqual(counts, { add: 1, duplicate: 2, conflict: 1, invalid: 0, skip: 0, unsupported: 0 });
});
