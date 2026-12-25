const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = file => readFileSync(path.join(__dirname, '..', file), 'utf8');
const manifest = JSON.parse(source('browser-extension/manifest.json'));
const extensionId = [...createHash('sha256').update(Buffer.from(manifest.key, 'base64'))
  .digest('hex').slice(0, 32)].map(n => String.fromCharCode(97 + parseInt(n, 16))).join('');
const extension = 'chrome-extension://' + extensionId + '/';
const origin = 'https://login.example.test:8443';
const page = { id: extensionId, tab: { id: 3 }, frameId: 0, origin, url: origin + '/login' };
const form = { type: 'submit', user: 'sample-user', password: 'example-password' };

function worker({ granted = true, enabled = true } = {}) {
  let onMessage;
  const windows = [];
  const chrome = {
    runtime: { id: extensionId, getURL: file => extension + file,
      onMessage: { addListener: listener => { onMessage = listener; } },
      onInstalled: { addListener() {} } },
    i18n: { getUILanguage: () => 'zh-TW' },
    contextMenus: { create() {}, onClicked: { addListener() {} } },
    action: { onClicked: { addListener() {} } },
    windows: { create: async window => { windows.push(window); } },
    storage: { local: { get: async () => ({ [origin]: enabled }) } },
    permissions: { contains: async () => granted }
  };
  vm.runInNewContext(source('browser-extension/background.js'), {
    chrome, URL, crypto: { randomUUID }, setTimeout: () => 1, clearTimeout() {}
  });
  return { windows, send: (data, sender) => new Promise(resolve => onMessage(data, sender, resolve)) };
}

test('native host trusts the bundled extension ID', () => {
  assert.ok(source('src-tauri/src/browser/mod.rs').includes('"' + extension + '"'));
  assert.equal(manifest.version, '1.1.6');
  assert.deepEqual(manifest.optional_host_permissions, ['https://*/*']);
  assert.equal(manifest.host_permissions, undefined);
});

test('a save requires the enabled top-level HTTPS origin and current site permission', async () => {
  for (const [sender, settings] of [
    [{ ...page, frameId: 1 }, {}],
    [{ ...page, id: 'other' }, {}],
    [{ ...page, origin: 'https://different.example.test' }, {}],
    [{ ...page, url: 'http://login.example.test', origin: 'http://login.example.test' }, {}],
    [{ ...page, url: 'https://login.example.test', origin: 'https://login.example.test' }, {}],
    [page, { granted: false }],
    [page, { enabled: false }]
  ]) {
    const instance = worker(settings);
    await instance.send(form, sender);
    assert.equal(instance.windows.length, 0);
  }
});

test('only the matching confirmation page can claim a submitted password, once', async () => {
  const instance = worker();
  await instance.send(form, page);
  await instance.send(form, page);
  assert.equal(instance.windows.length, 1);
  const url = new URL(instance.windows[0].url);
  assert.equal(url.href.split('#')[0], extension + 'confirm.html');
  assert.ok(!url.href.includes(form.password));
  const claim = { type: 'claim', id: url.hash.slice(1) };
  assert.equal(await instance.send(claim, page), null);
  assert.equal(await instance.send(claim, { url: extension + 'confirm.html#wrong' }), null);
  const received = await instance.send(claim, { url: url.href });
  assert.equal(received.url, origin);
  assert.equal(received.user, form.user);
  assert.equal(received.password, form.password);
  assert.equal(await instance.send(claim, { url: url.href }), null);
});

test('fill page helper accepts one standard password field and rejects ambiguous forms', () => {
  class FakeInput {
    constructor(type, autocomplete = '') {
      this.type = type; this.autocomplete = autocomplete; this.value = '';
      this.disabled = false; this.readOnly = false; this.form = null; this.events = [];
    }
    getClientRects() { return [{}]; }
    dispatchEvent(event) { this.events.push(event.type); }
    focus() { this.focused = true; }
  }
  const run = inputs => {
    const form = { elements: inputs };
    inputs.forEach(input => { input.form = form; });
    const context = {
      HTMLInputElement: FakeInput,
      Event: class { constructor(type) { this.type = type; } },
      document: { querySelectorAll: () => inputs },
      location: { origin }
    };
    context.window = context;
    context.top = context;
    vm.runInNewContext(source('browser-extension/fill.js'), context);
    // chrome.scripting.executeScript serializes func via toString and calls
    // the result as an expression; reproduce that here so method shorthand
    // (which is not a callable expression) fails this test.
    return vm.runInNewContext(`(${context.ArgoVaultFill.page.toString()})`, context);
  };
  const user = new FakeInput('email', 'username');
  const pass = new FakeInput('password', 'current-password');
  const pageFn = run([user, pass]);
  const inspected = pageFn('inspect', origin); assert.equal(inspected.ok, true); assert.equal(inspected.hasUser, true);
  assert.equal(pageFn('fill', origin, 'alice', 'secret').ok, true);
  assert.equal(user.value, 'alice');
  assert.equal(pass.value, 'secret');
  assert.equal(pageFn('fill', 'https://other.example.test', 'mallory', 'x').ok, false);

  // Two-step sign-in: identifier-only first page, password-only second page.
  const identifier = new FakeInput('email', 'username');
  const identifierPage = run([identifier]);
  assert.equal(identifierPage('inspect', origin).kind, 'user');
  assert.equal(identifierPage('fill', origin, 'alice@example.test', 'secret').ok, true);
  assert.equal(identifier.value, 'alice@example.test');
  assert.equal(identifierPage('fill', origin, '', 'secret').ok, false);
  const passwordOnly = new FakeInput('password', 'current-password');
  const passwordPage = run([passwordOnly]);
  assert.equal(passwordPage('inspect', origin).kind, 'password');
  assert.equal(passwordPage('fill', origin, 'alice', 'secret').ok, true);
  assert.equal(passwordOnly.value, 'secret');
  // A lone input without a username/email declaration stays rejected, as
  // does an identifier page with an extra text field.
  assert.equal(run([new FakeInput('text')])('inspect', origin).ok, false);
  assert.equal(run([new FakeInput('search', 'username')])('inspect', origin).ok, false);
  assert.equal(run([new FakeInput('email', 'username'), new FakeInput('text')])('inspect', origin).ok, false);
  assert.equal(run([new FakeInput('email', 'username'), new FakeInput('email', 'email')])('inspect', origin).ok, false);

  // Manual save capture: standard form returns both fields, a password-only
  // step returns an empty username for the app dialog to confirm, and an
  // empty password or identifier-only page is rejected.
  const captureUser = new FakeInput('email', 'username'); captureUser.value = 'alice@example.test';
  const capturePass = new FakeInput('password', 'current-password'); capturePass.value = 'secret';
  const captured = run([captureUser, capturePass])('capture', origin);
  assert.deepEqual([captured.ok, captured.kind, captured.user, captured.password],
    [true, 'both', 'alice@example.test', 'secret']);
  const stepTwoPass = new FakeInput('password', 'current-password'); stepTwoPass.value = 'secret';
  const stepTwo = run([stepTwoPass])('capture', origin);
  assert.deepEqual([stepTwo.ok, stepTwo.kind, stepTwo.user], [true, 'password', '']);
  assert.equal(run([new FakeInput('password', 'current-password')])('capture', origin).reason, 'empty');
  const identifierCapture = new FakeInput('email', 'username'); identifierCapture.value = 'alice@example.test';
  assert.equal(run([identifierCapture])('capture', origin).ok, false);
  const newPassCapture = new FakeInput('password', 'new-password'); newPassCapture.value = 'secret';
  assert.equal(run([newPassCapture])('capture', origin).ok, false);

  const twoPasswords = run([new FakeInput('password'), new FakeInput('password')]);
  assert.equal(twoPasswords('inspect', origin).ok, false);
  const otp = run([new FakeInput('password', 'one-time-code')]);
  assert.equal(otp('inspect', origin).ok, false);
  const newPassword = run([new FakeInput('password', 'new-password')]);
  assert.equal(newPassword('inspect', origin).ok, false);
});

test('two-step fill remembers the chosen record without storing the password', () => {
  const popup = source('browser-extension/popup.js');
  assert.ok(popup.includes('step: inspected.kind'));
  const html = source('src/index.html');
  // Only origin, profile, record id and username are remembered, in memory
  // for three minutes; the password is never part of the remembered choice.
  assert.ok(html.includes('lastFillChoice={origin:req.url,profile:$("#browserFillProfile").value,recId:rec.id,user:loginUser(rec,cfg.afUser),until:Date.now()+180000}'));
  assert.ok(html.includes('req.step==="password"&&lastFillChoice&&lastFillChoice.origin===req.url'));
  assert.ok(html.includes('matches.length===1'));
});

test('biometrics are the default unlock on desktop as on Android', () => {
  const html = source('src/index.html');
  assert.ok(html.includes('const bioFirst=()=>!!bioApi&&bioStatus()==="ok";'));
  assert.ok(!html.includes('!bioApi.desktop&&bioStatus()'));
  // The browser fill dialog triggers biometrics on open when enabled.
  assert.ok(html.includes('if(bioFirst()&&bioHas($("#browserFillProfile").value)){$("#browserFillBio").focus();unlockBrowserFill(true)}'));
});

test('icon click fills directly on enabled sites, site settings stay reachable', () => {
  const popup = source('browser-extension/popup.js');
  // Enabled sites start filling without a second click; the right-click
  // site-settings menu (menu=1) and disabled sites wait for the user.
  assert.ok(popup.includes('if (enabled && params.get("menu") !== "1") startFill();'));
  assert.ok(popup.includes('fillButton.onclick = startFill;'));
  const background = source('browser-extension/background.js');
  assert.ok(background.includes('chrome.action.onClicked.addListener(tab => openMenu(tab, ""));'));
  assert.ok(background.includes('contexts:["action"]'));
  assert.ok(background.includes('openMenu(tab, "menu")'));
  assert.ok(manifest.permissions.includes('contextMenus'));
});

test('fill list offers other accounts behind a mismatch warning', () => {
  const html = source('src/index.html');
  // Matching records first, other accounts behind an explicit toggle + search.
  assert.ok(html.includes('req.others=allRecs.filter(r=>!matchesSite(r));'));
  assert.ok(html.includes('data-browser-fill-others'));
  assert.ok(html.includes('data-browser-fill-search'));
  assert.ok(html.includes('data-browser-fill-other'));
  // A record set for another website is only filled after the warning is
  // confirmed; cancelling fills nothing.
  assert.ok(html.includes('const yes=await askYesNo(t("警告：目前網站是 {url}'));
  assert.ok(html.includes('if(yes)completeBrowserFill(req,rec);'));
  // Two-step remembered choice may be an other-account record confirmed on
  // step one, so step two searches every record.
  assert.ok(html.includes('const matches=allRecs.filter(r=>r.id===req.autoRec.recId'));
});

test('manual save is an explicit right-click and menu action, never on disabled sites', () => {
  const background = source('browser-extension/background.js');
  assert.ok(background.includes('id:"save-site"'));
  assert.ok(background.includes('儲存此網站密碼到ArgoVault'));
  assert.ok(background.includes('openMenu(tab, "save")'));
  // Icon click still fills directly; manual save does not replace it.
  assert.ok(background.includes('chrome.action.onClicked.addListener(tab => openMenu(tab, ""));'));
  const popup = source('browser-extension/popup.js');
  assert.ok(popup.includes('saveButton.onclick = startSave;'));
  assert.ok(popup.includes('pageCall("capture")'));
  assert.ok(popup.includes('{ kind: "save", url: origin, user: captured.user, password: captured.password }'));
  // A disabled site reads nothing: both the auto-start and the button are
  // gated on the site being enabled, with an explicit message.
  assert.ok(popup.includes('if (params.get("save") === "1")'));
  assert.ok(popup.includes('未啟用儲存與填入，未擷取密碼'));
  assert.ok(popup.includes('saveButton.hidden = !enabled;'));
  // The extension never persists the captured password.
  assert.ok(!popup.includes('storage.local.set({ [origin]: captured'));
});

test('save dialog confirms updates and prefills the remembered two-step username', () => {
  const html = source('src/index.html');
  // Same site + username: identical password is skipped, a changed password
  // is only written after the update confirmation, cancelling saves nothing.
  assert.ok(html.includes('if(matches.some(r=>r.password===req.password)){closeSiteSave("此帳號與密碼已儲存");return}'));
  assert.ok(html.includes('要更新「{profile}」內 {url} 的帳號「{user}」密碼嗎？'));
  assert.ok(html.includes('if(!yes){closeSiteSave();return}'));
  // Password-only manual save prefills the username remembered from step
  // one of the same origin; it stays editable in the dialog.
  assert.ok(html.includes('lastFillChoice.origin===req.url&&Date.now()<lastFillChoice.until?lastFillChoice.user:""'));
});
