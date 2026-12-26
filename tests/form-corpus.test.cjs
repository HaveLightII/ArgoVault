const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Regression corpus for scored form recognition. Each case is a synthetic
// DOM distilled from a real page that was once misrecognised (the actual
// DOM was not confirmed for several of them; those are marked 未確認).
// Every case states its expectation up front: which group is filled, which
// single field is filled, or that the page is refused and why. Run the
// whole corpus before changing scoring weights or adding a special case;
// a new rule that flips an old case fails here, not on a real device.

const source = file => readFileSync(path.join(__dirname, '..', file), 'utf8');
const origin = 'https://login.example.test';

class FakeInput {
  constructor(type, opts = {}) {
    this.type = type;
    this.autocomplete = opts.autocomplete || '';
    this.placeholder = opts.placeholder || '';
    this.name = opts.name || '';
    this.id = opts.id || '';
    this.title = opts.title || '';
    this.labels = opts.label ? [{ textContent: opts.label }] : [];
    this.ariaLabel = opts.ariaLabel || '';
    this.disabled = !!opts.disabled;
    this.readOnly = !!opts.readOnly;
    this.form = null;
    this.parentElement = null;
    this._value = opts.value || '';
    this.valueReads = 0;
    const rect = opts.rect || { left: 400, top: 300, width: 400, height: 44 };
    this.rect = { ...rect, right: rect.left + rect.width,
      bottom: rect.top + rect.height };
    this.style = { display: 'block', visibility: 'visible', opacity: '1',
      ...(opts.style || {}) };
  }
  get value() { this.valueReads++; return this._value; }
  set value(next) { this._value = next; }
  getClientRects() {
    return this.rect.width > 0 && this.rect.height > 0 ? [this.rect] : [];
  }
  contains() { return false; }
  dispatchEvent() {}
  focus() { this.focused = true; }
  getAttribute(name) { return name === 'aria-label' ? this.ariaLabel : null; }
}

class FakeFrame {
  constructor(src, rect = { left: 400, top: 200, width: 560, height: 680 }) {
    this.src = src;
    this.title = '';
    this.parentElement = null;
    this.rect = { ...rect, right: rect.left + rect.width,
      bottom: rect.top + rect.height };
    this.style = { display: 'block', visibility: 'visible', opacity: '1' };
  }
  getClientRects() { return [this.rect]; }
}

const at = top => ({ left: 400, top, width: 400, height: 44 });

// Build one synthetic page and return its serialized page function (the
// same serialization chrome.scripting performs) plus the fill helpers.
function runPage(inputs, opts = {}) {
  const pageOrigin = opts.origin || origin;
  if (opts.forms) {
    for (const group of opts.forms) {
      const form = { elements: group, textContent: opts.text || '',
        querySelectorAll: selector => selector.includes('button')
          ? (opts.buttons || []).map(label => ({ textContent: label }))
          : group };
      group.forEach(input => { input.form = form; });
    }
  } else if (opts.text || opts.buttons) {
    const card = { textContent: opts.text || '', parentElement: null,
      contains: () => true,
      querySelectorAll: selector => selector.includes('button')
        ? (opts.buttons || []).map(label => ({ textContent: label }))
        : inputs };
    inputs.forEach(input => {
      input.parentElement = { textContent: '', parentElement: card,
        style: { display: 'block', visibility: 'visible', opacity: '1' },
        contains: node => node === input,
        querySelectorAll: () => [input] };
    });
  }
  const covered = opts.covered || [];
  const context = {
    HTMLInputElement: FakeInput,
    Event: class { constructor(type) { this.type = type; } },
    URL,
    getComputedStyle: node => node.style ||
      { display: 'block', visibility: 'visible', opacity: '1' },
    document: {
      querySelectorAll: selector => selector === 'iframe'
        ? (opts.frames || []) : selector === 'input' ? inputs : [],
      activeElement: opts.active || null,
      elementFromPoint: (x, y) => inputs.find(input =>
        !covered.includes(input) &&
        x >= input.rect.left && x < input.rect.right &&
        y >= input.rect.top && y < input.rect.bottom) ||
        { contains: () => false, querySelector: () => null }
    },
    location: { origin: pageOrigin, protocol: 'https:',
      pathname: opts.pathname || '/login',
      href: pageOrigin + (opts.pathname || '/login') + (opts.search || '') },
    innerWidth: 1400, innerHeight: 900
  };
  context.window = context;
  context.top = opts.top === false ? { other: true } : context;
  vm.runInNewContext(source('browser-extension/fill.js'), context);
  const page = vm.runInNewContext(
    `(${context.ArgoVaultFill.page.toString()})`, context);
  return { page, fill: context.ArgoVaultFill, origin: pageOrigin };
}

const loginPair = (top, opts = {}) => [
  new FakeInput('email', { autocomplete: 'username', rect: at(top), ...opts }),
  new FakeInput('password',
    { autocomplete: 'current-password', rect: at(top + 60), ...opts })
];

// Case 1, Facebook photo page. Expectation: the modal group that is not
// covered by the overlay is filled; the covered header group is not.
test('corpus: FB double form picks the uncovered modal group', () => {
  const header = loginPair(10), modal = loginPair(300);
  const { page } = runPage([...header, ...modal],
    { forms: [header, modal], covered: header });
  assert.equal(page('inspect', origin).ok, true);
  assert.equal(page('fill', origin, 'alice@example.test', 'secret').ok, true);
  assert.deepEqual([modal[0]._value, modal[1]._value],
    ['alice@example.test', 'secret']);
  assert.deepEqual([header[0]._value, header[1]._value], ['', '']);
  const structure = page('structure', origin, '', '',
    { action: 'fill' }).structure;
  assert.equal(structure.decision.outcome, 'fill');
  assert.equal(structure.decision.bestKind, 'login');
  assert.ok(structure.fields[0].visibility.reasons.includes('covered'));
  assert.ok(!structure.fields[2].visibility.reasons.includes('covered'));
  assert.equal(structure.hypotheses.filter(item => item.kind === 'login')
    .length, 2);
});

// Case 2, Scratch. Expectation: the CSS-hidden group is excluded and the
// visible dropdown group is filled.
test('corpus: Scratch excludes the CSS-hidden group', () => {
  for (const style of [{ display: 'none' }, { visibility: 'hidden' },
      { opacity: '0' }]) {
    const dropdown = loginPair(10);
    const hidden = loginPair(300).map(input => {
      input.style = { ...input.style, ...style };
      return input;
    });
    const { page } = runPage([...dropdown, ...hidden],
      { forms: [dropdown, hidden] });
    assert.equal(page('fill', origin, 'carol', 'secret').ok, true);
    assert.deepEqual([dropdown[0]._value, dropdown[1]._value],
      ['carol', 'secret']);
    assert.deepEqual([hidden[0]._value, hidden[1]._value], ['', '']);
    const structure = page('structure', origin, '', '',
      { action: 'fill' }).structure;
    const hiddenField = structure.fields[2];
    assert.equal(hiddenField.visibility.eligible, false);
    assert.equal(hiddenField.roleScores, null);
    assert.ok(hiddenField.visibility.reasons.some(reason =>
      /display-none|visibility-hidden|opacity-zero/.test(reason)));
  }
});

// Case 3, Meta / Google change password. Expectation: general fill writes
// only the current field, generated fill writes only the new pair.
test('corpus: Meta and Google change-password fill only the current field', () => {
  const cur = new FakeInput('password',
    { placeholder: '目前的密碼', rect: at(300) });
  const next = new FakeInput('password',
    { placeholder: '新密碼', rect: at(360) });
  const confirm = new FakeInput('password',
    { placeholder: '再次輸入新密碼', rect: at(420) });
  const meta = runPage([cur, next, confirm], { forms: [[cur, next, confirm]] });
  const inspected = meta.page('inspect', origin);
  assert.deepEqual([inspected.ok, inspected.change], [true, true]);
  assert.equal(meta.page('fill', origin, 'alice', 'old-secret').ok, true);
  assert.deepEqual([cur._value, next._value, confirm._value],
    ['old-secret', '', '']);
  assert.equal(meta.page('generate', origin, '', 'Generated-7!').ok, true);
  assert.deepEqual([cur._value, next._value, confirm._value],
    ['old-secret', 'Generated-7!', 'Generated-7!']);
  const structure = meta.page('structure', origin, '', '',
    { action: 'generate' }).structure;
  assert.equal(structure.decision.outcome, 'generate');
  assert.ok(structure.bestByKind.change !== null);

  // Google stepped flow: verify-current page fills, new-pair page refuses
  // general fill and accepts generated fill.
  const googleCur = new FakeInput('password',
    { autocomplete: 'current-password', rect: at(300) });
  assert.equal(runPage([googleCur], { forms: [[googleCur]] })
    .page('fill', origin, '', 'old-secret').ok, true);
  assert.equal(googleCur._value, 'old-secret');
  const googleNew = [
    new FakeInput('password', { autocomplete: 'new-password', rect: at(300) }),
    new FakeInput('password', { autocomplete: 'new-password', rect: at(360) })
  ];
  const google = runPage(googleNew, { forms: [googleNew] });
  assert.deepEqual([google.page('inspect', origin).ok,
    google.page('inspect', origin).reason], [false, 'register']);
  assert.equal(google.page('inspectGenerate', origin).ok, true);
});

// Case 4, Bahamut embedded frame. Expectation: records match the frame
// origin, and a frame origin that is not enabled is asked about first;
// nothing is read from it before that.
test('corpus: Bahamut frame matches by frame origin and asks before enabling', () => {
  const topOrigin = 'https://forum.gamer.com.tw';
  const frameOrigin = 'https://user.gamer.com.tw';
  const search = new FakeInput('text',
    { placeholder: '搜尋此哈啦板', rect: at(10) });
  const frame = new FakeFrame(frameOrigin + '/login.php?token=secret-query');
  const top = runPage([search],
    { origin: topOrigin, frames: [frame], pathname: '/thread' });
  const refused = top.page('inspect', null);
  assert.deepEqual([refused.ok, [...refused.frames]],
    [false, [frameOrigin]]);
  const topMiss = { frameId: 0, result: refused };
  assert.deepEqual(
    [...top.fill.chooseFrame([topMiss], topOrigin, [topOrigin]).needEnable],
    [frameOrigin]);
  const frameEntry = { frameId: 4, result: { ok: true, kind: 'both',
    frameOrigin, frameWidth: 560, frameHeight: 680, focused: false,
    frames: [] } };
  assert.equal(top.fill.chooseFrame([topMiss, frameEntry], topOrigin,
    [topOrigin, frameOrigin]).chosen.origin, frameOrigin);
  // The structure export lists the embedded frame by origin only: no
  // path, no query, and not enabled until the user enables it.
  const structure = top.page('structure', null, '', '',
    { action: 'fill' }).structure;
  assert.equal(structure.embeddedFrames.length, 1);
  assert.equal(structure.embeddedFrames[0].origin, frameOrigin);
  assert.ok(!JSON.stringify(structure).includes('secret-query'));
  assert.ok(!JSON.stringify(structure).includes('login.php'));
  const exported = top.fill.buildStructureExport({
    origin: topOrigin, action: 'fill', extensionVersion: '1.2.6',
    knownUsernames: [],
    inspectedFrames: [{ frameId: 0, enabled: true, structure }],
    embeddedFrames: [{ ...structure.embeddedFrames[0],
      enabled: false, inspected: false }]
  });
  assert.deepEqual([exported.embeddedFrames[0].enabled,
    exported.embeddedFrames[0].inspected], [false, false]);
  // Inside the frame, filling is keyed by the frame origin; the top
  // origin is refused there.
  const account = new FakeInput('text',
    { placeholder: '帳號或手機', rect: at(300) });
  const password = new FakeInput('password',
    { placeholder: '密碼', rect: at(360) });
  const framed = runPage([account, password],
    { origin: frameOrigin, top: false, forms: [[account, password]] });
  assert.equal(framed.page('fill', topOrigin, 'mallory', 'x').reason,
    'origin');
  assert.deepEqual([account._value, password._value], ['', '']);
  assert.equal(framed.page('fill', frameOrigin, 'baha-user', 'secret').ok,
    true);
  assert.deepEqual([account._value, password._value],
    ['baha-user', 'secret']);
});

// Case 5, Hanlin sign-in (推測結構，實際 DOM 未確認). Expectation: the
// formless card reads as sign-in from captions and button wording and
// both fields are filled.
test('corpus: Hanlin sign-in card fills both fields (推測結構，未確認)', () => {
  const user = new FakeInput('text',
    { placeholder: '請輸入信箱', rect: at(300) });
  const pass = new FakeInput('password',
    { placeholder: '請輸入密碼', rect: at(360) });
  const { page } = runPage([user, pass], {
    text: '會員登入 帳號 密碼 忘記密碼了？ 登入 還沒有帳號嗎？立即註冊',
    buttons: ['登入'], pathname: '/app/member-center/login.html'
  });
  assert.equal(page('inspect', origin).kind, 'both');
  assert.equal(page('fill', origin, 'alice@example.test', 'secret').ok, true);
  assert.deepEqual([user._value, pass._value],
    ['alice@example.test', 'secret']);
  const structure = page('structure', origin, '', '',
    { action: 'fill' }).structure;
  assert.equal(structure.pageHints.loginPath, true);
  assert.deepEqual([...structure.fields.map(field => field.formIndex)],
    [null, null]);
  assert.equal(structure.decision.outcome, 'fill');
});

// Case 6, Board Game Arena set-a-new-password. Expectation: the focused
// new-password group wins for generated fill; the sign-in group beside it
// does not block it and is not written.
test('corpus: BGA focused new-password group wins', () => {
  const loginUser = new FakeInput('text',
    { placeholder: 'Username', name: 'username', rect: at(10) });
  const loginPass = new FakeInput('password',
    { placeholder: 'Password', name: 'password', rect: at(60) });
  const account = new FakeInput('text', { placeholder: 'Account',
    name: 'account', readOnly: true, value: 'player1', rect: at(300) });
  const newPass = new FakeInput('password', { placeholder: 'New password',
    name: 'new_password', rect: at(360) });
  const confirm = new FakeInput('password',
    { placeholder: 'Confirm new password', name: 'confirm_password',
      rect: at(420) });
  const inputs = [loginUser, loginPass, account, newPass, confirm];
  const { page } = runPage(inputs,
    { active: newPass, forms: [[loginUser, loginPass],
      [account, newPass, confirm]] });
  const info = page('inspectGenerate', origin);
  assert.deepEqual([info.ok, info.count, info.hasCurrent],
    [true, 2, false]);
  assert.equal(page('generate', origin, '', 'Generated-8!').ok, true);
  assert.deepEqual([newPass._value, confirm._value],
    ['Generated-8!', 'Generated-8!']);
  assert.deepEqual([loginPass._value, account._value], ['', 'player1']);
  const structure = page('structure', origin, '', '',
    { action: 'generate' }).structure;
  assert.equal(structure.decision.outcome, 'generate');
  assert.equal(structure.fields[3].focused, true);
  assert.ok(structure.fields[2].visibility.reasons.includes('read-only'));
});

// Case 7, e-invoice 驗證碼（密碼）. Expectation: the original/new/repeat
// fields read as a change-password group, general fill writes only the
// original field, generated fill only the new pair, and the graphic
// captcha beside it is never filled.
test('corpus: e-invoice 驗證碼（密碼） reads as change-password', () => {
  const cur = new FakeInput('password',
    { placeholder: '原驗證碼（密碼）', rect: at(300) });
  const next = new FakeInput('password',
    { placeholder: '新驗證碼（密碼）', rect: at(380) });
  const confirm = new FakeInput('password',
    { placeholder: '再次輸入驗證碼（密碼）', rect: at(460) });
  const newEmail = new FakeInput('text', { placeholder: '新電子信箱',
    rect: { left: 900, top: 300, width: 400, height: 44 } });
  const confirmEmail = new FakeInput('text',
    { placeholder: '再次輸入電子信箱',
      rect: { left: 900, top: 380, width: 400, height: 44 } });
  const captcha = new FakeInput('text', { placeholder: '圖形驗證碼',
    rect: { left: 900, top: 460, width: 200, height: 44 } });
  const inputs = [cur, next, confirm, newEmail, confirmEmail, captcha];
  const { page } = runPage(inputs, { active: cur, forms: [inputs],
    text: '變更驗證碼（密碼） 原驗證碼（密碼） 新驗證碼（密碼） ' +
      '再次輸入驗證碼（密碼） 變更電子信箱 新電子信箱 再次輸入電子信箱 圖形驗證碼',
    buttons: ['變更驗證碼（密碼）', '變更電子信箱'],
    pathname: '/portal/btc/mobile/main' });
  const inspected = page('inspect', origin);
  assert.deepEqual([inspected.ok, inspected.change, inspected.hasUser],
    [true, true, false]);
  assert.equal(page('fill', origin, 'alice', 'old-secret').ok, true);
  assert.deepEqual([cur._value, next._value, confirm._value, captcha._value],
    ['old-secret', '', '', '']);
  cur._value = '';
  assert.equal(page('generate', origin, '', 'New-3!').ok, true);
  assert.deepEqual([cur._value, next._value, confirm._value,
    newEmail._value, captcha._value], ['', 'New-3!', 'New-3!', '', '']);
  const structure = page('structure', origin, '', '',
    { action: 'fill' }).structure;
  assert.equal(structure.decision.bestKind, 'change');
  assert.ok(structure.fields[5].placeholderKeywords.includes('驗證碼'));
  assert.ok(structure.fields[5].roleScores.username < 35);
});

// Case 8, a lone verification-code field. Expectation: refused with the
// otp reason for both general and generated fill; a one-time code is
// never a fill target.
test('corpus: a lone verification-code field is refused', () => {
  const code = new FakeInput('text',
    { autocomplete: 'one-time-code', placeholder: '驗證碼', rect: at(300) });
  const first = runPage([code], { forms: [[code]] });
  assert.deepEqual([first.page('inspect', origin).ok,
    first.page('inspect', origin).reason], [false, 'otp']);
  assert.equal(first.page('inspectGenerate', origin).ok, false);
  assert.equal(code._value, '');
  const structure = first.page('structure', origin, '', '',
    { action: 'fill' }).structure;
  assert.deepEqual([structure.decision.outcome, structure.decision.reason],
    ['refuse', 'otp']);
  const bare = new FakeInput('password',
    { placeholder: '驗證碼', rect: at(300) });
  const second = runPage([bare], { forms: [[bare]] });
  assert.deepEqual([second.page('inspect', origin).ok,
    second.page('inspect', origin).reason], [false, 'otp']);
  assert.equal(second.page('inspectGenerate', origin).ok, false);
});

// De-identification: the structure export never reads candidate field
// values, and nothing account-shaped survives into the JSON.
test('structure export never reads or leaks field values', () => {
  const user = new FakeInput('text', { autocomplete: 'username weird-token',
    name: 'username_session_abcdef123456', id: 'user_token_xyz',
    label: 'alice@example.test 的帳號', placeholder: '0912345678',
    value: 'alice@example.test', rect: at(300) });
  const pass = new FakeInput('password',
    { autocomplete: 'current-password', name: 'password',
      label: '密碼', placeholder: '請輸入密碼',
      value: 'Sup3rSecret!', rect: at(360) });
  const { page, fill } = runPage([user, pass], {
    forms: [[user, pass]], pathname: '/login/reset/secret-token',
    search: '?code=654321#fragment' });
  const result = page('structure', origin, '', '',
    { action: 'fill', knownUsernames: ['alice@example.test'] });
  assert.deepEqual([user.valueReads, pass.valueReads], [0, 0]);
  const exported = fill.buildStructureExport({
    origin, action: 'fill', extensionVersion: '1.2.6',
    knownUsernames: ['alice@example.test'],
    inspectedFrames: [{ frameId: 0, enabled: true,
      structure: result.structure }],
    embeddedFrames: []
  });
  const json = JSON.stringify(exported);
  for (const leak of ['Sup3rSecret!', 'alice@example.test', '0912345678',
      'session', 'abcdef', 'token_xyz', 'secret-token', '654321',
      'fragment', 'weird-token'])
    assert.ok(!json.includes(leak), leak);
  const [userField, passField] = exported.frames[0].fields;
  assert.equal(userField.label, '[已遮蔽]');
  assert.equal(userField.placeholder, '[已遮蔽]');
  assert.deepEqual([...userField.autocomplete], ['username', 'other']);
  assert.ok(userField.nameKeywords.includes('username'));
  assert.ok(!userField.nameKeywords.includes('session'));
  assert.equal(passField.label, '密碼');
  assert.equal(exported.origin, origin);
  assert.equal(exported.extensionVersion, '1.2.6');
  assert.equal(exported.action, 'fill');
});

test('structure masking covers email, long digits and known usernames', () => {
  const { fill } = runPage([]);
  const mask = fill.maskStructureText;
  assert.equal(mask('帳號', []), '帳號');
  assert.equal(mask('聯絡 alice@example.test 登入', []), '[已遮蔽]');
  assert.equal(mask('手機 0912-345-678', []), '[已遮蔽]');
  assert.equal(mask('會員編號 123456', []), '[已遮蔽]');
  assert.equal(mask('player1 的帳號', ['player1']), '[已遮蔽]');
  assert.equal(mask('Player1 的帳號', ['player1']), '[已遮蔽]');
  assert.equal(mask('新密碼（至少 8 個字元）', []), '新密碼（至少 8 個字元）');
  const long = mask('這是一個非常長的標籤文字用來確認只保留前三十個字元不會多留任何一個字', []);
  assert.equal([...long].length, 30);
  assert.equal(mask('', []), '');
});

test('structure export whitelist drops injected data and fails closed', () => {
  const { fill } = runPage([]);
  const structure = {
    origin, top: true, value: 'Sup3rSecret!', cookie: 'session=abc',
    localStorage: { token: 'xyz' }, path: '/login/secret',
    pageHints: { loginPath: true, registerPath: false,
      changePasswordPath: false },
    anchorIndex: 1, fieldCount: 1, truncatedFieldCount: 0,
    fields: [{ index: 0, type: 'password', value: 'Sup3rSecret!',
      autocomplete: ['current-password', 'session-token'],
      namePresent: true, nameKeywords: ['password', 'session'],
      idPresent: false, idKeywords: [],
      label: 'alice@example.test', labelKeywords: ['密碼'],
      placeholder: '123456789', placeholderKeywords: [],
      focused: true, formIndex: 0, anchorDistance: 0,
      roleScores: { username: null, currentPassword: 120, newPassword: 40 },
      visibility: { eligible: true, rendered: true, inViewport: true,
        covered: false, width: 400, height: 44, display: 'block',
        visibility: 'visible', opacity: 1, disabled: false,
        readOnly: false, reasons: ['visible', 'session'] } }],
    hypotheses: [{ kind: 'login', score: 200, anchorIndex: 0,
      usernameIndex: null, targetIndices: [], marginToNext: 50,
      decisive: true, rejectionReason: null }],
    bestByKind: { login: 200, register: 100, change: null,
      'two-step': null },
    decision: { action: 'fill', outcome: 'fill', reason: null,
      bestKind: 'login', bestScore: 200, runnerUpScore: 150, margin: 50,
      decisive: true, valueDependent: false },
    embeddedFrames: []
  };
  const exported = fill.buildStructureExport({
    origin, action: 'fill', extensionVersion: '1.2.6',
    knownUsernames: [],
    inspectedFrames: [{ frameId: 0, enabled: true, structure }],
    embeddedFrames: []
  });
  const json = JSON.stringify(exported);
  for (const leak of ['Sup3rSecret!', 'session', 'alice@example.test',
      '123456789', '/login/secret', 'cookie', 'localStorage'])
    assert.ok(!json.includes(leak), leak);
  assert.equal(exported.frames[0].fields[0].label, '[已遮蔽]');
  assert.deepEqual([...exported.frames[0].fields[0].autocomplete],
    ['current-password', 'other']);
  assert.equal(exported.frames[0].decision.margin, 50);
  // A malformed origin or a missing frame aborts instead of exporting a
  // partial structure.
  assert.throws(() => fill.buildStructureExport({
    origin: origin + '/login?x=1', action: 'fill',
    extensionVersion: '1.2.6', knownUsernames: [],
    inspectedFrames: [{ frameId: 0, enabled: true, structure }],
    embeddedFrames: []
  }));
  assert.throws(() => fill.buildStructureExport({
    origin, action: 'fill', extensionVersion: '1.2.6',
    knownUsernames: [], inspectedFrames: [], embeddedFrames: []
  }));
});

test('popup copies structure to the clipboard without new permissions', () => {
  const popup = source('browser-extension/popup.js');
  const html = source('browser-extension/popup.html');
  const manifest = JSON.parse(source('browser-extension/manifest.json'));
  assert.ok(html.includes('id="structure"'));
  assert.ok(popup.includes('複製表單結構（去識別化）'));
  assert.ok(popup.includes('structureButton.onclick = startStructure;'));
  assert.ok(popup.includes('args: ["structure", null, "", "",'));
  assert.ok(popup.includes('knownUsernames: [...knownUsernames]'));
  assert.ok(popup.includes('ArgoVaultFill.buildStructureExport({'));
  assert.ok(popup.includes('navigator.clipboard.writeText(text)'));
  assert.ok(popup.includes('chrome.runtime.getManifest().version'));
  assert.ok(popup.includes('lastAction = "fill";'));
  assert.ok(popup.includes('lastAction = "generate";'));
  assert.ok(popup.includes('lastAction = "save";'));
  // Enabled sites only, and the export is never persisted or uploaded.
  assert.ok(popup.includes('structureButton.disabled = !enabled;'));
  assert.ok(!popup.includes('storage.local.set({ [origin]: exported'));
  assert.ok(!popup.includes('sendNativeMessage("com.havelight.argovault",\n        { kind: "structure"'));
  assert.deepEqual(manifest.permissions,
    ['activeTab', 'scripting', 'storage', 'nativeMessaging', 'contextMenus']);
  assert.equal(manifest.host_permissions, undefined);
  assert.deepEqual(manifest.optional_host_permissions, ['https://*/*']);
});
