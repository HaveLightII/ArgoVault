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
const page = { id: extensionId, tab: { id: 3, url: origin + '/login' }, frameId: 0, origin, url: origin + '/login' };
const form = { type: 'submit', user: 'sample-user', password: 'example-password' };

function worker({ granted = true, enabled = true, enabledSites = null,
    tabUrl = origin + '/login', inspect = null, capture = null,
    fillResult = null, nativeReply = null, nativeHang = false,
    inspectAllFails = false, nativeDisconnectFirst = false,
    nativeWaiting = false, nativeDisconnectOnly = false,
    nativeLastError = '', 
    createFocused = true,
    existingWindows = [] } = {}) {
  let onMessage, onInstalled, onMenuClicked, onActionClicked,
    onFocusChanged, onRemoved, onConnect;
  const windows = [], menus = [], removed = [], nativeMessages = [],
    scriptCalls = [], liveWindows = new Map();
  let nextWindowId = 100, focusedWindowId = -1, now = 1000000;
  for (const win of existingWindows) {
    liveWindows.set(win.id, win);
    if (win.focused) focusedWindowId = win.id;
  }
  // Fake clock and timers: the focus grace period, notice expiry and
  // native-request timeouts are driven by advance(), never by waiting.
  const timers = [];
  let nextTimerId = 1;
  const schedule = (callback, ms, repeat) => {
    const timer = { id: nextTimerId++, callback, at: now + (ms || 0), repeat };
    timers.push(timer);
    return timer.id;
  };
  const cancel = id => {
    const index = timers.findIndex(timer => timer.id === id);
    if (index >= 0) timers.splice(index, 1);
  };
  const advance = ms => {
    now += ms;
    for (;;) {
      const due = timers.filter(timer => timer.at <= now)
        .sort((a, b) => a.at - b.at)[0];
      if (!due) return;
      if (due.repeat) due.at = now + due.repeat;
      else cancel(due.id);
      due.callback();
    }
  };
  class FakeDate extends Date { static now() { return now; } }
  const chrome = {
    runtime: { id: extensionId, getURL: file => extension + file,
      onMessage: { addListener: listener => { onMessage = listener; } },
      onInstalled: { addListener: listener => { onInstalled = listener; } },
      onConnect: { addListener: listener => { onConnect = listener; } },
      getPlatformInfo: callback => callback({}),
      connectNative: () => {
        const messageListeners = [], disconnectListeners = [];
        return {
          onMessage: { addListener: listener => messageListeners.push(listener) },
          onDisconnect: { addListener: listener => disconnectListeners.push(listener) },
          postMessage: message => {
            nativeMessages.push(message);
            if (nativeDisconnectFirst || nativeDisconnectOnly) {
              chrome.runtime.lastError = nativeLastError
                ? { message: nativeLastError } : undefined;
              for (const listener of disconnectListeners) listener();
              chrome.runtime.lastError = undefined;
            }
            if (nativeDisconnectOnly) return;
            if (!nativeHang) queueMicrotask(() => {
              if (nativeWaiting) {
                for (const listener of messageListeners)
                  listener({ ok: true, stage: 'waiting' });
                schedule(() => {
                  const reply = typeof nativeReply === 'function'
                    ? nativeReply(message) : nativeReply;
                  for (const listener of messageListeners) listener(reply);
                }, 9000, 0);
                return;
              }
              const reply = typeof nativeReply === 'function'
                ? nativeReply(message) : nativeReply;
              for (const listener of messageListeners) listener(reply);
            });
          },
          disconnect() {}
        };
      } },
    i18n: { getUILanguage: () => 'zh-TW' },
    contextMenus: { create: item => { menus.push(item); },
      removeAll: async () => { menus.length = 0; },
      onClicked: { addListener: listener => { onMenuClicked = listener; } } },
    action: { onClicked: { addListener: listener => { onActionClicked = listener; } } },
    windows: {
      create: async options => {
        const id = nextWindowId++;
        windows.push({ ...options, id });
        liveWindows.set(id, { id, focused: createFocused });
        if (createFocused) focusedWindowId = id;
        return { id };
      },
      remove: async id => {
        removed.push(id);
        liveWindows.delete(id);
        if (onRemoved) onRemoved(id);
      },
      get: async id => {
        if (!liveWindows.has(id)) throw new Error('no window');
        return { id, focused: focusedWindowId === id };
      },
      update: async (id, options) => {
        if (options.focused && createFocused) focusedWindowId = id;
        return { id };
      },
      onFocusChanged: { addListener: listener => { onFocusChanged = listener; } },
      onRemoved: { addListener: listener => { onRemoved = listener; } }
    },
    tabs: { get: async id => ({ id, url: tabUrl }) },
    scripting: {
      getRegisteredContentScripts: async () => [],
      executeScript: async options => {
        scriptCalls.push(options);
        if (inspectAllFails && options.target.allFrames)
          throw new Error('frame inaccessible');
        const mode = options.args[0];
        const pick = value => typeof value === 'function'
          ? value(options) : value;
        if (mode.startsWith('inspect'))
          return pick(inspect) || [{ frameId: 0, result: { ok: true,
            frameOrigin: origin, kind: 'both', score: 120, top: true,
            hasPassword: true } }];
        if (mode === 'capture')
          return [{ frameId: options.target.frameIds[0],
            result: pick(capture) || { ok: true, frameOrigin: origin,
              user: 'sample-user', password: 'example-password' } }];
        return [{ frameId: options.target.frameIds[0],
          result: pick(fillResult) || { ok: true, frameOrigin: origin,
            kind: 'both' } }];
      }
    },
    storage: { local: { get: async key => key === null ? {}
      : ({ [key]: enabled && (enabledSites ? enabledSites.includes(key) : key === origin) }) } },
    permissions: { contains: async () => granted }
  };
  const context = { chrome, URL, crypto: { randomUUID },
    setTimeout: (callback, ms) => schedule(callback, ms, 0),
    clearTimeout: cancel,
    setInterval: (callback, ms) => schedule(callback, ms, ms),
    clearInterval: cancel, Date: FakeDate };
  context.globalThis = context;
  vm.runInNewContext(source('browser-extension/fill.js'), context);
  vm.runInNewContext(source('browser-extension/actions.js'), context);
  vm.runInNewContext(source('browser-extension/background.js'), context);
  const settle = async () => {
    for (let i = 0; i < 10; i++)
      await new Promise(resolve => setImmediate(resolve));
  };
  return { windows, menus, removed, nativeMessages, scriptCalls, advance,
    settle, install: () => onInstalled(),
    clickMenu: (menuItemId, frameId, tab) =>
      onMenuClicked({ menuItemId, frameId }, tab || { id: 3, url: tabUrl }),
    clickAction: tab => onActionClicked(tab || { id: 3, url: tabUrl }),
    focusChanged: id => { focusedWindowId = id; onFocusChanged(id); },
    closeWindow: id => { liveWindows.delete(id); onRemoved(id); },
    connectWindow: (kind, windowId) => {
      let messageListener, disconnectListener;
      const port = { name: 'argovault-window',
        sender: { id: extensionId,
          url: extension + kind + '.html?tab=3' },
        onMessage: { addListener: listener => { messageListener = listener; } },
        onDisconnect: { addListener: listener => { disconnectListener = listener; } } };
      onConnect(port);
      return {
        report: async (busy, hold = false) => {
          await messageListener({ type: 'window-state', windowId, busy, hold });
          await settle();
        },
        disconnect: () => disconnectListener()
      };
    },
    send: (data, sender) => new Promise(resolve => onMessage(data, sender, resolve)) };
}

test('native host trusts the bundled extension ID', () => {
  assert.ok(source('src-tauri/src/browser/mod.rs').includes('"' + extension + '"'));
  assert.equal(manifest.version, '1.2.13');
  assert.deepEqual(manifest.optional_host_permissions, ['https://*/*']);
  assert.equal(manifest.host_permissions, undefined);
});

test('a save requires the enabled HTTPS origin and current site permission', async () => {
  for (const [sender, settings] of [
    // Embedded frame whose top site is not enabled, or whose top URL is
    // not visible (no host permission for it), is refused.
    [{ ...page, frameId: 1, tab: { id: 3, url: 'https://forum.example.test/thread' } },
      { enabledSites: [origin] }],
    [{ ...page, frameId: 1, tab: { id: 3 } }, {}],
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
      location: { origin, protocol: 'https:' }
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
  // A lone input without a username/email declaration stays rejected. An
  // explicitly declared identifier beside an unrelated text field is
  // accepted under scored recognition: the declared field outscores the
  // plain one by a wide margin, and only it is filled.
  assert.equal(run([new FakeInput('text')])('inspect', origin).ok, false);
  assert.equal(run([new FakeInput('search', 'username')])('inspect', origin).ok, false);
  const declared = new FakeInput('email', 'username'), unrelated = new FakeInput('text');
  const declaredPage = run([declared, unrelated]);
  assert.equal(declaredPage('inspect', origin).kind, 'user');
  assert.equal(declaredPage('fill', origin, 'alice@example.test', 'secret').ok, true);
  assert.deepEqual([declared.value, unrelated.value], ['alice@example.test', '']);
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
  const emptyCapture = run([captureUser, new FakeInput('password', 'current-password')])('capture', origin);
  assert.equal(emptyCapture.reason, 'empty');
  assert.equal(emptyCapture.user, 'alice@example.test');
  const identifierCapture = new FakeInput('email', 'username'); identifierCapture.value = 'alice@example.test';
  assert.equal(run([identifierCapture])('capture', origin).ok, false);
  const newPassCapture = new FakeInput('password', 'new-password'); newPassCapture.value = 'secret';
  const newCaptured = run([newPassCapture])('capture', origin);
  assert.deepEqual([newCaptured.ok, newCaptured.password], [true, 'secret']);

  const twoPasswords = run([new FakeInput('password'), new FakeInput('password')]);
  assert.equal(twoPasswords('inspect', origin).ok, false);
  const otp = run([new FakeInput('password', 'one-time-code')]);
  assert.equal(otp('inspect', origin).ok, false);
  const newPassword = run([new FakeInput('password', 'new-password')]);
  assert.equal(newPassword('inspect', origin).ok, false);
});

test('two-step fill remembers the chosen record without storing the password', () => {
  const actions = source('browser-extension/actions.js');
  assert.ok(actions.includes('step: inspected.kind'));
  const html = source('src/index.html');
  // Only origin, profile, record id and username are remembered, in memory
  // for three minutes; the password is never part of the remembered choice.
  assert.ok(html.includes('lastFillChoice={origin:req.url,profile,recId:rec.id,user,until:Date.now()+180000}'));
  assert.ok(html.includes('req.step==="password"&&lastFillChoice&&lastFillChoice.origin===req.url'));
  assert.ok(html.includes('matches.length===1'));
});

test('fill and generate close the dialog before completing', () => {
  const html = source('src/index.html');
  // Rust returns the app to the background as soon as it receives the
  // completion; closing the dialog after that would repaint while hidden
  // (frozen by webview occlusion) and can leave a black screen on return.
  const fill = html.indexOf('closeBrowserFill("",false,offerLink);\n try{\n  await tauriApi.core.invoke("browser_fill_complete"');
  assert.ok(fill >= 0, 'fill dialog must close before browser_fill_complete');
  const generate = html.indexOf('closeBrowserGenerate("",false);\n try{\n  await tauriApi.core.invoke("browser_generate_complete"');
  assert.ok(generate >= 0, 'generate dialog must close before browser_generate_complete');
});

test('presented dialogs survive hidden and manual summon until cancel or TTL', () => {
  const html = source('src/index.html');
  // 1.2.11 macOS field failure: the save dialog ended when the user
  // clicked the app icon to bring the window forward, because a
  // visibilitychange to hidden after having been visible cancelled it.
  assert.ok(!html.includes('seenVisible'));
  for (const close of ['closeSiteSave', 'closeBrowserFill', 'closeBrowserGenerate']) {
    assert.ok(!new RegExp('visibilitychange[\\s\\S]{0,200}' + close).test(html), close);
  }
  // The 90-second ticket TTL still ends each dialog as expired.
  assert.ok(html.includes('closeSiteSave("儲存請求已失效，請重新提交網站表單。","expired")'));
  assert.ok(html.includes('closeBrowserFill("填入請求已失效，請重新提出。",true,false,"expired")'));
  assert.ok(html.includes('closeBrowserGenerate("生成請求已失效，請重新提出。",true,"expired")'));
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
  assert.ok(background.includes('"site-settings":"menu"'));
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
  assert.ok(html.includes(':t("警告：目前網站是 {url}'));
  assert.ok(html.includes('if(yes)completeBrowserFill(req,rec,true);'));
  // After an other-account fill, the app offers to link the current
  // website onto the record; only consent writes, and returning to the
  // browser is deferred until the question is answered.
  assert.ok(html.includes('keepOpen:offerLink'));
  assert.ok(html.includes('browser_return'));
  assert.ok(html.includes('setRecordUrls(rec,[...recordUrls(rec),req.url])'));
  // Two-step remembered choice may be an other-account record confirmed on
  // step one, so step two searches every record.
  assert.ok(html.includes('const matches=allRecs.filter(r=>r.id===req.autoRec.recId'));
});

test('manual save is an explicit right-click and menu action', () => {
  const background = source('browser-extension/background.js');
  assert.ok(background.includes('id:"save-site"'));
  assert.ok(background.includes('儲存此網站密碼到ArgoVault'));
  assert.ok(background.includes('info.menuItemId === "save-site"'));
  assert.ok(background.includes('directAction("save", tab, frameId)'));
  // Icon click still fills directly; manual save does not replace it.
  assert.ok(background.includes('chrome.action.onClicked.addListener(tab => openMenu(tab, ""));'));
  const popup = source('browser-extension/popup.js');
  assert.ok(popup.includes('saveButton.onclick = startSave;'));
  assert.ok(source('browser-extension/actions.js')
    .includes('pageCall(tab.id, "capture", picked.chosen)'));
  // A disabled site reads nothing from the page; the dialog opens blank
  // with only the origin (covered by the blank-dialog test below).
  assert.ok(popup.includes('未讀取頁面'));
  // The extension never persists the captured password.
  assert.ok(!popup.includes('storage.local.set({ [origin]: captured'));
});

test('generated password fills new and confirmation fields, never current-password', () => {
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
      location: { origin, protocol: 'https:' }
    };
    context.window = context;
    context.top = context;
    vm.runInNewContext(source('browser-extension/fill.js'), context);
    return vm.runInNewContext(`(${context.ArgoVaultFill.page.toString()})`, context);
  };
  // Registration: username + new + unmarked confirmation, same value both.
  const regUser = new FakeInput('email', 'username'); regUser.value = 'alice@example.test';
  const regNew = new FakeInput('password', 'new-password');
  const regConfirm = new FakeInput('password');
  const reg = run([regUser, regNew, regConfirm]);
  const regInfo = reg('inspectGenerate', origin);
  assert.deepEqual([regInfo.ok, regInfo.count, regInfo.hasCurrent, regInfo.user],
    [true, 2, false, undefined]);
  const regFilled = reg('generate', origin, '', 'Generated-1!');
  assert.deepEqual([regFilled.ok, regFilled.user], [true, 'alice@example.test']);
  assert.equal(regNew.value, 'Generated-1!');
  assert.equal(regConfirm.value, 'Generated-1!');
  // Change password: current field is left exactly as typed.
  const cur = new FakeInput('password', 'current-password'); cur.value = 'old-secret';
  const next = new FakeInput('password', 'new-password');
  const nextConfirm = new FakeInput('password', 'new-password');
  const change = run([cur, next, nextConfirm]);
  const changeInfo = change('inspectGenerate', origin);
  assert.deepEqual([changeInfo.ok, changeInfo.count, changeInfo.hasCurrent], [true, 2, true]);
  assert.equal(change('generate', origin, '', 'Generated-2!').ok, true);
  assert.equal(cur.value, 'old-secret');
  assert.equal(next.value, 'Generated-2!');
  assert.equal(nextConfirm.value, 'Generated-2!');
  // Sign-in form (current only) is refused with its own reason.
  const login = run([new FakeInput('email', 'username'),
    new FakeInput('password', 'current-password')]);
  const loginInfo = login('inspectGenerate', origin);
  assert.deepEqual([loginInfo.ok, loginInfo.reason], [false, 'current']);
  // Unmarked pair is a registration form; a single unmarked field and
  // one-time-code / three-target forms stay refused.
  const pairA = new FakeInput('password'), pairB = new FakeInput('password');
  assert.equal(run([pairA, pairB])('generate', origin, '', 'Generated-3!').ok, true);
  assert.equal(pairA.value, pairB.value);
  assert.equal(run([new FakeInput('password')])('inspectGenerate', origin).ok, false);
  assert.equal(run([new FakeInput('password', 'new-password'),
    new FakeInput('password', 'one-time-code')])('inspectGenerate', origin).ok, false);
  assert.equal(run([new FakeInput('password', 'new-password'),
    new FakeInput('password', 'new-password'),
    new FakeInput('password', 'new-password')])('inspectGenerate', origin).ok, false);
  // Existing content is reported so the popup can ask before overwriting.
  const filledNew = new FakeInput('password', 'new-password'); filledNew.value = 'typed';
  assert.equal(run([filledNew])('inspectGenerate', origin).hasValue, true);
  // Manual save captures a registration pair only when both fields match.
  const capA = new FakeInput('password', 'new-password'); capA.value = 'same-1!';
  const capB = new FakeInput('password'); capB.value = 'same-1!';
  assert.equal(run([capA, capB])('capture', origin).password, 'same-1!');
  capB.value = 'different';
  assert.equal(run([capA, capB])('capture', origin).ok, false);
});

test('generate menu, app confirmation and save prompt are wired end to end', () => {
  const background = source('browser-extension/background.js');
  assert.ok(background.includes('id:"generate-password"'));
  assert.ok(background.includes('填入亂數密碼'));
  assert.ok(background.includes('"generate-password":"generate"'));
  const popup = source('browser-extension/popup.js');
  assert.ok(popup.includes('chooseInspected("inspectGenerate")'));
  assert.ok(popup.includes('{ kind: "generate", url: chosen.origin, ...topUrlFor(chosen), ackStage: true }'));
  assert.ok(popup.includes('pageCall("generate", chosen, "", result.password)'));
  // After filling, the manual-save dialog is opened with the generated
  // password; a failed save keeps it in memory for an explicit retry.
  assert.ok(popup.includes('pendingGenerated = { user:'));
  assert.ok(popup.includes('重試儲存已填入的亂數密碼'));
  // Both the immediate save and the retry mark the generated password, so
  // the app dialog offers updating an existing account instead of
  // auto-saving a possible duplicate after biometric unlock.
  assert.equal(popup.split('generated: true').length - 1, 2);
  assert.ok(!popup.includes('storage.local.set({ [origin]: pendingGenerated'));
  // The app confirms the site and generates with its own length setting;
  // generation does not unlock the vault, saving does.
  const html = source('src/index.html');
  assert.ok(html.includes('presentBrowserGenerate(req)'));
  assert.ok(html.includes('browser_generate_complete'));
  assert.ok(html.includes('generatePassword(cfg.len)'));
  const rust = source('src-tauri/src/browser/mod.rs');
  assert.ok(rust.includes('Some("generate")'));
  assert.ok(rust.includes('browser_generate_complete'));
});

test('manual save without a form opens a blank dialog, even on disabled sites', () => {
  const popup = source('browser-extension/popup.js');
  // Capture failure and disabled sites fall back to origin-only: the save
  // request carries empty credentials and nothing is read from the page.
  const actions = source('browser-extension/actions.js');
  assert.ok(actions.includes('const password = captured?.ok'));
  assert.ok(actions.includes('{ kind: "save", url: saveSite, ...saveTop, user, password, ackStage: true }'));
  assert.ok(popup.includes('此網站未啟用，未讀取頁面'));
  assert.ok(popup.includes('saveButton.hidden = false;'));
  assert.ok(popup.includes('if (params.get("save") === "1") startSave();'));
  // The app dialog has an editable, show/hide password field and refuses
  // to save while it is empty; biometric auto-save needs a password too.
  const html = source('src/index.html');
  assert.ok(html.includes('id="sitePassword"'));
  assert.ok(html.includes('id="sitePwEye"'));
  assert.ok(html.includes('密碼不可為空，請自行填入要儲存的密碼'));
  assert.ok(html.includes('$("#sitePassword").value&&bioHas'));
});

test('save dialog confirms updates and prefills the remembered two-step username', () => {
  const html = source('src/index.html');
  // Same site + username: identical password is skipped, a changed password
  // is only written after the update confirmation, cancelling saves nothing.
  assert.ok(html.includes('if(matches.some(r=>r.password===loginPassword)){closeSiteSave("此帳號與密碼已儲存");return}'));
  assert.ok(html.includes('要更新「{profile}」內 {url} 的帳號「{user}」密碼嗎？'));
  assert.ok(html.includes('if(!yes){closeSiteSave();return}'));
  // Password-only manual save prefills the username remembered from step
  // one of the same origin; it stays editable in the dialog.
  assert.ok(html.includes('lastFillChoice.origin===req.url&&Date.now()<lastFillChoice.until?lastFillChoice.user:""'));
});

test('double sign-in forms pick the focused or uncovered group only', () => {
  class FakeInput {
    constructor(type, autocomplete = '', rect = { left: 10, top: 10, width: 200, height: 40 }) {
      this.type = type; this.autocomplete = autocomplete; this.value = '';
      this.disabled = false; this.readOnly = false; this.form = null; this.events = [];
      this.rect = { ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height };
      this.style = { display: 'block', visibility: 'visible', opacity: '1' };
      this.parentElement = null;
    }
    getClientRects() { return this.rect.width > 0 ? [this.rect] : []; }
    contains() { return false; }
    dispatchEvent(event) { this.events.push(event.type); }
    focus() { this.focused = true; }
  }
  const run = (forms, { active = null, covered = [] } = {}) => {
    const inputs = forms.flat();
    forms.forEach(group => {
      const form = { elements: group };
      group.forEach(input => { input.form = form; });
    });
    const context = {
      HTMLInputElement: FakeInput,
      Event: class { constructor(type) { this.type = type; } },
      getComputedStyle: node => node.style,
      document: {
        querySelectorAll: () => inputs,
        activeElement: active,
        elementFromPoint: (x, y) => inputs.find(input => !covered.includes(input) &&
          x >= input.rect.left && x < input.rect.right &&
          y >= input.rect.top && y < input.rect.bottom) || { overlay: true }
      },
      location: { origin, protocol: 'https:' },
      innerWidth: 1200, innerHeight: 800
    };
    context.window = context;
    context.top = context;
    vm.runInNewContext(source('browser-extension/fill.js'), context);
    return vm.runInNewContext(`(${context.ArgoVaultFill.page.toString()})`, context);
  };
  const loginForm = (top) => [
    new FakeInput('email', 'username', { left: 10, top, width: 200, height: 40 }),
    new FakeInput('password', 'current-password', { left: 10, top: top + 50, width: 200, height: 40 })
  ];

  // Facebook photo page: header form covered by the modal overlay, modal
  // form uncovered. Only the modal group is filled.
  const header = loginForm(10), modal = loginForm(300);
  const fb = run([header, modal], { covered: header });
  assert.equal(fb('inspect', origin).ok, true);
  assert.equal(fb('fill', origin, 'alice@example.test', 'secret').ok, true);
  assert.deepEqual([modal[0].value, modal[1].value], ['alice@example.test', 'secret']);
  assert.deepEqual([header[0].value, header[1].value], ['', '']);

  // Focus wins over coverage: clicking the header field fills that group.
  const header2 = loginForm(10), modal2 = loginForm(300);
  const focused = run([header2, modal2], { active: header2[0], covered: header2 });
  assert.equal(focused('fill', origin, 'bob@example.test', 'secret2').ok, true);
  assert.deepEqual([header2[0].value, header2[1].value], ['bob@example.test', 'secret2']);
  assert.deepEqual([modal2[0].value, modal2[1].value], ['', '']);

  // Scratch: header dropdown form plus a hidden mobile modal form. The
  // hidden group (display none / zero size / transparent / off-screen) is
  // excluded, leaving the visible dropdown as the only group.
  for (const hide of [
    input => { input.style.display = 'none'; },
    input => { input.style.visibility = 'hidden'; },
    input => { input.style.opacity = '0'; },
    input => { input.rect = { left: -500, top: 10, width: 200, height: 40, right: -300, bottom: 50 }; }
  ]) {
    const dropdown = loginForm(10), hidden = loginForm(300);
    hidden.forEach(hide);
    const scratch = run([dropdown, hidden]);
    assert.equal(scratch('fill', origin, 'carol', 'secret3').ok, true);
    assert.deepEqual([dropdown[0].value, dropdown[1].value], ['carol', 'secret3']);
    assert.deepEqual([hidden[0].value, hidden[1].value], ['', '']);
  }

  // Two equally visible groups with no focus are ambiguous: refused for
  // fill and capture alike, nothing is written.
  const a = loginForm(10), b = loginForm(300);
  a[1].value = 'typed-a'; b[1].value = 'typed-b';
  const ambiguous = run([a, b]);
  assert.equal(ambiguous('inspect', origin).ok, false);
  assert.equal(ambiguous('fill', origin, 'dave', 'secret4').ok, false);
  assert.equal(ambiguous('capture', origin).ok, false);
  assert.deepEqual([a[0].value, b[0].value], ['', '']);

  // Capture reads only the chosen (uncovered) group.
  const capHeader = loginForm(10), capModal = loginForm(300);
  capHeader[0].value = 'header-user'; capHeader[1].value = 'header-pass';
  capModal[0].value = 'modal-user'; capModal[1].value = 'modal-pass';
  const captured = run([capHeader, capModal], { covered: capHeader })('capture', origin);
  assert.deepEqual([captured.ok, captured.user, captured.password],
    [true, 'modal-user', 'modal-pass']);

  // A registration form beside a header sign-in form still generates into
  // the registration group only; the sign-in password is untouched.
  const signIn = loginForm(10);
  const register = [
    new FakeInput('text', 'username', { left: 10, top: 300, width: 200, height: 40 }),
    new FakeInput('password', 'new-password', { left: 10, top: 350, width: 200, height: 40 }),
    new FakeInput('password', '', { left: 10, top: 400, width: 200, height: 40 })
  ];
  const generate = run([signIn, register]);
  assert.equal(generate('inspectGenerate', origin).ok, true);
  assert.equal(generate('generate', origin, '', 'Generated-9!').ok, true);
  assert.deepEqual([register[1].value, register[2].value], ['Generated-9!', 'Generated-9!']);
  assert.equal(signIn[1].value, '');
});


test('focused set-a-new-password group wins beside a sign-in form or frame', () => {
  class FakeInput {
    constructor(type, opts = {}) {
      this.type = type; this.autocomplete = opts.autocomplete || '';
      this.placeholder = opts.placeholder || ''; this.name = opts.name || '';
      this.id = ''; this.title = ''; this.value = opts.value || '';
      this.disabled = false; this.readOnly = !!opts.readOnly; this.form = null;
      this.rect = { ...opts.rect, right: opts.rect.left + opts.rect.width,
        bottom: opts.rect.top + opts.rect.height };
      this.style = { display: 'block', visibility: 'visible', opacity: '1' };
      this.parentElement = null; this.labels = [];
    }
    getClientRects() { return [this.rect]; }
    contains() { return false; }
    dispatchEvent() {}
    focus() { this.focused = true; }
    getAttribute() { return null; }
  }
  const at = top => ({ left: 400, top, width: 400, height: 44 });
  const run = (inputs, { active = null, forms = null } = {}) => {
    if (forms) forms.forEach(group => {
      const form = { elements: group, querySelectorAll: () => [], textContent: '' };
      group.forEach(input => { input.form = form; });
    });
    const context = {
      HTMLInputElement: FakeInput,
      Event: class { constructor(type) { this.type = type; } },
      URL,
      getComputedStyle: node => node.style ||
        { display: 'block', visibility: 'visible', opacity: '1' },
      document: {
        querySelectorAll: selector => selector === 'iframe' ? [] : inputs,
        activeElement: active,
        elementFromPoint: (x, y) => inputs.find(input =>
          x >= input.rect.left && x < input.rect.right &&
          y >= input.rect.top && y < input.rect.bottom) || { overlay: true }
      },
      location: { origin, protocol: 'https:', pathname: '/account' },
      innerWidth: 1400, innerHeight: 900
    };
    context.window = context;
    context.top = context;
    vm.runInNewContext(source('browser-extension/fill.js'), context);
    return vm.runInNewContext(`(${context.ArgoVaultFill.page.toString()})`, context);
  };
  // Set-a-new-password page beside a header sign-in form: the account is
  // shown read-only, then new + confirmation fields, with no
  // autocomplete tokens. The sign-in password plus the pair also reads
  // as a change-password form, which used to tie with the register
  // reading and refuse as ambiguous even after clicking the new field.
  const bga = () => {
    const loginUser = new FakeInput('text', { placeholder: 'Username', name: 'username', rect: at(10) });
    const loginPass = new FakeInput('password', { placeholder: 'Password', name: 'password', rect: at(60) });
    const account = new FakeInput('text', { placeholder: 'Account', name: 'account',
      readOnly: true, value: 'player1', rect: at(300) });
    const newPass = new FakeInput('password', { placeholder: 'New password', name: 'new_password', rect: at(360) });
    const confirm = new FakeInput('password', { placeholder: 'Confirm new password', name: 'confirm_password', rect: at(420) });
    return { login: [loginUser, loginPass], set: [account, newPass, confirm],
      inputs: [loginUser, loginPass, account, newPass, confirm], newPass, confirm, loginPass, account };
  };
  for (const layout of ['same-form', 'formless', 'separate-forms']) {
    const page = bga();
    const forms = layout === 'same-form' ? [page.inputs]
      : layout === 'separate-forms' ? [page.login, page.set] : null;
    const fn = run(page.inputs, { active: page.newPass, forms });
    const info = fn('inspectGenerate', origin);
    assert.deepEqual([info.ok, info.count, info.hasCurrent, info.focused],
      [true, 2, false, true], layout);
    assert.equal(fn('generate', origin, '', 'Generated-8!').ok, true, layout);
    assert.deepEqual([page.newPass.value, page.confirm.value],
      ['Generated-8!', 'Generated-8!'], layout);
    assert.deepEqual([page.loginPass.value, page.account.value], ['', 'player1'], layout);
  }
  // Without focus, several equally plausible groups are still refused:
  // two identical register groups, and an unlabelled sign-in pair beside
  // an unlabelled pair in one form.
  const pair = top => [
    new FakeInput('text', { placeholder: 'Username', rect: at(top) }),
    new FakeInput('password', { placeholder: 'New password', rect: at(top + 60) }),
    new FakeInput('password', { placeholder: 'Confirm new password', rect: at(top + 120) })];
  const first = pair(10), second = pair(300);
  const twoGroups = run([...first, ...second], { forms: [first, second] });
  assert.deepEqual([twoGroups('inspectGenerate', origin).ok,
    twoGroups('inspectGenerate', origin).reason], [false, 'ambiguous']);
  assert.equal(twoGroups('generate', origin, '', 'Generated-8!').ok, false);
  // Clicking into the second group makes that group the target.
  const focusedSecond = run([...first, ...second],
    { active: second[1], forms: [first, second] });
  assert.equal(focusedSecond('generate', origin, '', 'Generated-8!').ok, true);
  assert.deepEqual([second[1].value, second[2].value, first[1].value, first[2].value],
    ['Generated-8!', 'Generated-8!', '', '']);
  const plain = [
    new FakeInput('text', { rect: at(10) }),
    new FakeInput('password', { rect: at(60) }),
    new FakeInput('text', { readOnly: true, value: 'player1', rect: at(300) }),
    new FakeInput('password', { rect: at(360) }),
    new FakeInput('password', { rect: at(420) })];
  assert.equal(run(plain, { forms: [plain] })('inspectGenerate', origin).reason,
    'ambiguous');
  // Embedded frames: a stale focused field in another frame (each
  // document keeps its own activeElement) does not make the focused
  // top frame ambiguous, and a clearly higher-scoring focused frame
  // still wins; equally plausible focused frames stay ambiguous.
  const context = { URL };
  vm.runInNewContext(source('browser-extension/fill.js'), context);
  const choose = context.ArgoVaultFill.chooseFrame;
  const frameOrigin = 'https://frame.example.test';
  const entry = (frameId, frameSite, score) => ({ frameId,
    result: { ok: true, kind: 'generate', frameOrigin: frameSite, score,
      frameWidth: 560, frameHeight: 680, focused: true, frames: [] } });
  assert.equal(choose([entry(0, origin, 359), entry(4, frameOrigin, 300)],
    origin, [origin, frameOrigin]).chosen.frameId, 0);
  assert.equal(choose([entry(0, origin, 300), entry(4, frameOrigin, 359)],
    origin, [origin, frameOrigin]).chosen.frameId, 4);
  assert.equal(choose([entry(4, frameOrigin, 359),
    entry(5, 'https://other.example.test', 359)],
    origin, [origin, frameOrigin, 'https://other.example.test']).ambiguous, true);
  // The generated fill keeps the app in the foreground for the save
  // dialog: completion defers returning to the browser, and the dialog
  // timeout is 90 seconds in both the frontend and the Rust ticket.
  const html = source('src/index.html');
  assert.ok(html.includes(
    'invoke("browser_generate_complete",{id:req.id,password,keepOpen:true})'));
  assert.ok(html.includes('closeSiteSave("儲存請求已失效，請重新提交網站表單。","expired")}},90000)'));
  const rust = source('src-tauri/src/browser/mod.rs');
  assert.ok(rust.includes('FinishReturn::HideLaterGenerate'));
  assert.ok(rust.includes('const GENERATE_HANDOFF: Duration = Duration::from_secs(30);'));
  assert.ok(rust.includes('const TTL: Duration = Duration::from_secs(90);'));
});

test('sign-in modal beside a search box fills; embedded frame is reported as a candidate', () => {
  class FakeInput {
    constructor(type, autocomplete = '', placeholder = '', rect = { left: 10, top: 10, width: 200, height: 40 }) {
      this.type = type; this.autocomplete = autocomplete; this.placeholder = placeholder;
      this.value = ''; this.disabled = false; this.readOnly = false; this.form = null;
      this.rect = { ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height };
      this.style = { display: 'block', visibility: 'visible', opacity: '1' };
      this.parentElement = null;
    }
    getClientRects() { return [this.rect]; }
    contains() { return false; }
    dispatchEvent() {}
    focus() { this.focused = true; }
  }
  class FakeFrame {
    constructor(src, rect) {
      this.src = src; this.title = '';
      this.rect = { ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height };
      this.style = { display: 'block', visibility: 'visible', opacity: '1' };
      this.parentElement = null;
    }
    getClientRects() { return [this.rect]; }
  }
  const run = (inputs, frames = []) => {
    const context = {
      HTMLInputElement: FakeInput,
      Event: class { constructor(type) { this.type = type; } },
      URL,
      getComputedStyle: node => node.style,
      document: {
        querySelectorAll: selector => selector === 'iframe' ? frames : inputs,
        activeElement: null,
        elementFromPoint: (x, y) => inputs.find(input =>
          x >= input.rect.left && x < input.rect.right &&
          y >= input.rect.top && y < input.rect.bottom) || { overlay: true }
      },
      location: { origin, protocol: 'https:' },
      innerWidth: 1400, innerHeight: 900
    };
    context.window = context;
    context.top = context;
    vm.runInNewContext(source('browser-extension/fill.js'), context);
    return vm.runInNewContext(`(${context.ArgoVaultFill.page.toString()})`, context);
  };
  const at = top => ({ left: 400, top, width: 400, height: 44 });

  // Forum page with a header search box behind a member sign-in modal
  // (account-or-phone field, password, two checkboxes), fields not wrapped
  // in a form: the search box must not be taken as the username and the
  // checkboxes must not disturb classification.
  const search = new FakeInput('text', '', '搜尋此哈啦板', { left: 400, top: 10, width: 500, height: 36 });
  const account = new FakeInput('text', '', '帳號或手機', at(300));
  const password = new FakeInput('password', '', '密碼', at(360));
  const remember = new FakeInput('checkbox', '', '', { left: 400, top: 420, width: 18, height: 18 });
  const keep = new FakeInput('checkbox', '', '', { left: 520, top: 420, width: 18, height: 18 });
  const modal = run([search, account, password, remember, keep]);
  assert.equal(modal('inspect', origin).ok, true);
  assert.equal(modal('fill', origin, 'baha-user', 'secret').ok, true);
  assert.deepEqual([account.value, password.value, search.value], ['baha-user', 'secret', '']);

  // The same modal embedded as a cross-origin frame (account site login
  // page inside the forum page): the top frame holds no password field
  // and reports the large embedded frame as a candidate for enabling;
  // nothing is filled from the top frame.
  const frameSearch = new FakeInput('text', '', '搜尋此哈啦板', { left: 400, top: 10, width: 500, height: 36 });
  const loginFrame = new FakeFrame('https://user.gamer.com.tw/login.php',
    { left: 400, top: 200, width: 560, height: 680 });
  const framed = run([frameSearch], [loginFrame]);
  const refused = framed('inspect', null);
  assert.deepEqual([refused.ok, refused.reason, [...refused.frames]],
    [false, 'form', ['https://user.gamer.com.tw']]);
  assert.equal(framed('fill', origin, 'baha-user', 'secret').ok, false);
  assert.equal(frameSearch.value, '');

  // A small ad frame alone is not reported as an embedded sign-in form.
  const ad = new FakeFrame('https://ads.example.test/banner',
    { left: 10, top: 10, width: 300, height: 250 });
  assert.deepEqual([...run([frameSearch], [ad])('inspect', null).frames], []);
});

test('change-password forms fill only the current field', () => {
  class FakeInput {
    constructor(type, autocomplete = '', placeholder = '') {
      this.type = type; this.autocomplete = autocomplete; this.value = '';
      this.placeholder = placeholder;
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
      location: { origin, protocol: 'https:' }
    };
    context.window = context;
    context.top = context;
    vm.runInNewContext(source('browser-extension/fill.js'), context);
    return vm.runInNewContext(`(${context.ArgoVaultFill.page.toString()})`, context);
  };
  // Meta Accounts Center: unmarked current / new / confirm, labelled only.
  const metaCur = new FakeInput('password', '', '目前的密碼（2025年10月6日更新）');
  const metaNew = new FakeInput('password', '', '新密碼');
  const metaConfirm = new FakeInput('password', '', '再次輸入新密碼');
  const meta = run([metaCur, metaNew, metaConfirm]);
  const metaInfo = meta('inspect', origin);
  assert.deepEqual([metaInfo.ok, metaInfo.change], [true, true]);
  assert.equal(meta('fill', origin, 'alice@example.test', 'old-secret').ok, true);
  assert.deepEqual([metaCur.value, metaNew.value, metaConfirm.value], ['old-secret', '', '']);
  // Generated fill on the same form still targets new + confirm only.
  assert.equal(meta('generate', origin, '', 'Generated-7!').ok, true);
  assert.deepEqual([metaCur.value, metaNew.value, metaConfirm.value],
    ['old-secret', 'Generated-7!', 'Generated-7!']);
  // Capture reads the new pair, never the current field alone.
  assert.equal(meta('capture', origin).password, 'Generated-7!');
  metaNew.value = ''; metaConfirm.value = '';
  assert.equal(meta('capture', origin).ok, false);
  // Marked change form with a username field fills both, new untouched.
  const user = new FakeInput('email', 'username');
  const cur = new FakeInput('password', 'current-password');
  const next = new FakeInput('password', 'new-password');
  const marked = run([user, cur, next]);
  assert.equal(marked('fill', origin, 'alice@example.test', 'old-secret').ok, true);
  assert.deepEqual([user.value, cur.value, next.value], ['alice@example.test', 'old-secret', '']);
  // Google stepped flow: verify-current single field fills; the new pair
  // on the next page refuses general fill and is for generated fill.
  const googleCur = new FakeInput('password', 'current-password');
  assert.equal(run([googleCur])('fill', origin, '', 'old-secret').ok, true);
  assert.equal(googleCur.value, 'old-secret');
  const googleNew = [new FakeInput('password', 'new-password'),
    new FakeInput('password', 'new-password')];
  assert.equal(run(googleNew)('inspect', origin).ok, false);
  assert.equal(run(googleNew)('inspectGenerate', origin).ok, true);
  // Registration is never read as change-password: new + confirm refuses
  // general fill, and an unlabelled triple stays refused both ways.
  const reg = [new FakeInput('email', 'username'),
    new FakeInput('password', 'new-password'), new FakeInput('password')];
  assert.equal(run(reg)('inspect', origin).ok, false);
  const triple = [new FakeInput('password'), new FakeInput('password'), new FakeInput('password')];
  assert.equal(run(triple)('inspect', origin).ok, false);
  assert.equal(run(triple)('inspectGenerate', origin).ok, false);
  // One-time-code mixed into a change form refuses general fill.
  const otpMixed = [new FakeInput('password', 'current-password'),
    new FakeInput('password', 'new-password'), new FakeInput('password', 'one-time-code')];
  assert.equal(run(otpMixed)('inspect', origin).ok, false);
});

test('embedded frame fills in its own origin and refuses a mismatched one', () => {
  class FakeInput {
    constructor(type, autocomplete = '', placeholder = '') {
      this.type = type; this.autocomplete = autocomplete; this.placeholder = placeholder;
      this.value = ''; this.disabled = false; this.readOnly = false; this.form = null;
    }
    getClientRects() { return [{ left: 10, top: 10, width: 300, height: 44 }]; }
    dispatchEvent() {}
    focus() { this.focused = true; }
  }
  const frameOrigin = 'https://user.gamer.com.tw';
  const account = new FakeInput('text', '', '帳號或手機');
  const password = new FakeInput('password', '', '密碼');
  const form = { elements: [account, password] };
  account.form = form; password.form = form;
  const context = {
    HTMLInputElement: FakeInput,
    Event: class { constructor(type) { this.type = type; } },
    URL,
    document: { querySelectorAll: selector => selector === 'iframe' ? [] : [account, password],
      activeElement: account },
    location: { origin: frameOrigin, protocol: 'https:' },
    innerWidth: 560, innerHeight: 680
  };
  context.window = context;
  context.top = { other: true };
  vm.runInNewContext(source('browser-extension/fill.js'), context);
  const pageFn = vm.runInNewContext(`(${context.ArgoVaultFill.page.toString()})`, context);
  const inspected = pageFn('inspect', null);
  assert.deepEqual([inspected.ok, inspected.kind, inspected.frameOrigin, inspected.top,
    inspected.focused], [true, 'both', frameOrigin, false, true]);
  // Filling is keyed by the frame origin; the top site origin is refused
  // inside the frame, so credentials cannot cross into another origin.
  assert.equal(pageFn('fill', 'https://forum.gamer.com.tw', 'mallory', 'x').reason, 'origin');
  assert.deepEqual([account.value, password.value], ['', '']);
  assert.equal(pageFn('fill', frameOrigin, 'baha-user', 'secret').ok, true);
  assert.deepEqual([account.value, password.value], ['baha-user', 'secret']);
  // Capture inspection reports shape only, never the password value.
  const shape = pageFn('inspectCapture', null);
  assert.deepEqual([shape.ok, shape.kind, shape.hasPassword, shape.password],
    [true, 'both', true, undefined]);
  assert.equal(pageFn('capture', frameOrigin).password, 'secret');
});

test('chooseFrame picks one enabled frame and asks before enabling others', () => {
  const context = { URL };
  vm.runInNewContext(source('browser-extension/fill.js'), context);
  const choose = context.ArgoVaultFill.chooseFrame;
  const top = 'https://forum.example.test';
  const frame = 'https://user.example.test';
  const entry = (frameId, frameOrigin, extra = {}) => ({ frameId,
    result: { ok: true, kind: 'both', frameOrigin, frameWidth: 560, frameHeight: 680,
      focused: false, frames: [], ...extra } });
  const topMiss = { frameId: 0, result: { ok: false, reason: 'form', frameOrigin: top,
    focused: false, frames: [frame] } };

  // Cross-origin frame, both origins enabled: the frame is chosen and
  // records are matched against the frame origin.
  assert.equal(choose([topMiss, entry(4, frame)], top, [top, frame]).chosen.origin, frame);
  // Same-origin embedded frame (account site embedding its own login).
  assert.equal(choose([topMiss, entry(4, top)], top, [top]).chosen.frameId, 4);
  // Frame origin not enabled yet: ask to enable it, choose nothing.
  assert.deepEqual([...choose([topMiss], top, [top]).needEnable], [frame]);
  assert.deepEqual([...choose([topMiss, entry(4, frame)], top, [top]).needEnable], [frame]);
  // Top form wins over an embedded form; a focused embedded field wins
  // over the top form; a password form wins over an identifier-only top.
  assert.equal(choose([entry(0, top), entry(4, frame)], top, [top, frame]).chosen.frameId, 0);
  assert.equal(choose([entry(0, top), entry(4, frame, { focused: true })],
    top, [top, frame]).chosen.frameId, 4);
  assert.equal(choose([entry(0, top, { kind: 'user' }), entry(4, frame)],
    top, [top, frame]).chosen.frameId, 4);
  // Two equally plausible embedded frames are ambiguous until focused.
  const other = 'https://other.example.test';
  assert.equal(choose([topMiss, entry(4, frame), entry(5, other)],
    top, [top, frame, other]).ambiguous, true);
  assert.equal(choose([topMiss, entry(4, frame), entry(5, other, { focused: true })],
    top, [top, frame, other]).chosen.frameId, 5);
  // A tiny ad-sized frame never counts unless its field is focused.
  const ad = entry(6, 'https://ads.example.test', { frameWidth: 300, frameHeight: 90 });
  assert.equal(choose([topMiss, ad], top, [top, 'https://ads.example.test']).chosen, undefined);
  assert.equal(choose([topMiss, entry(6, 'https://ads.example.test',
    { frameWidth: 300, frameHeight: 90, focused: true })],
    top, [top, 'https://ads.example.test']).chosen.frameId, 6);
  // Capture prefers a frame holding a password over an empty top form.
  const emptyTop = entry(0, top, { kind: 'empty', hasPassword: false });
  const filledFrame = entry(4, frame, { hasPassword: true });
  assert.equal(choose([emptyTop, filledFrame], top, [top, frame], true).chosen.frameId, 4);
});

test('submit capture from an embedded frame requires both origins enabled', async () => {
  const frameOrigin = 'https://user.example.test';
  const topOrigin = 'https://forum.example.test';
  const sender = { id: extensionId, frameId: 4, origin: frameOrigin,
    url: frameOrigin + '/login', tab: { id: 3, url: topOrigin + '/thread' } };
  const instance = worker({ enabledSites: [frameOrigin, topOrigin] });
  await instance.send(form, sender);
  assert.equal(instance.windows.length, 1);
  const url = new URL(instance.windows[0].url);
  const received = await instance.send({ type: 'claim', id: url.hash.slice(1) },
    { url: url.href });
  assert.deepEqual([received.url, received.topUrl], [frameOrigin, topOrigin]);
  for (const enabledSites of [[frameOrigin], [topOrigin], []]) {
    const refused = worker({ enabledSites });
    await refused.send(form, sender);
    assert.equal(refused.windows.length, 0);
  }
});

test('popup inspects all frames, fills the chosen frame and prompts to enable', () => {
  const popup = source('browser-extension/popup.js');
  const actions = source('browser-extension/actions.js');
  assert.ok(actions.includes('target: { tabId, allFrames: true }'));
  assert.ok(actions.includes('target: { tabId, frameIds: [chosen.frameId] }'));
  assert.ok(actions.includes('args: [mode, chosen.origin, user, password]'));
  assert.ok(popup.includes('showFramePrompt(result.sites, startFill)'));
  assert.ok(popup.includes('showFramePrompt(result.sites, startSave)'));
  assert.ok(popup.includes('showFramePrompt(picked.needEnable, startGenerate)'));
  assert.ok(popup.includes('啟用頁框網站'));
  assert.ok(actions.includes('step: inspected.kind, ackStage: true'));
  assert.ok(actions.includes('chooseInspected(tab, origin, "inspectCapture", true, preferredFrameId)'));
  // Enabling requests only that host's optional permission and watches
  // every frame of the origin; no standing all-sites permission.
  assert.ok(popup.includes('chrome.permissions.request({ origins: [patternFor(site)] })'));
  assert.ok(popup.includes('runAt: "document_start", allFrames: true'));
  assert.equal(manifest.host_permissions, undefined);
  assert.deepEqual(manifest.optional_host_permissions, ['https://*/*']);
  const background = source('browser-extension/background.js');
  assert.ok(background.includes('allFrames:true'));
  assert.ok(!background.includes('sender.frameId !== 0'));
  const content = source('browser-extension/content.js');
  assert.ok(!content.includes('window.top !== window'));
  // The app shows frame and top origins and matches records by frame.
  const html = source('src/index.html');
  assert.ok(html.includes('網站：{url}（嵌入於 {topUrl}）'));
  assert.ok(html.includes('登入表單在 {url} 的嵌入頁框內，頂層網站是 {topUrl}'));
  const rust = source('src-tauri/src/browser/mod.rs');
  assert.ok(rust.includes('valid_top_url'));
  assert.ok(rust.includes('rename = "topUrl"'));
});

test('scored recognition fills formless and mislabelled sign-in pages', () => {
  class FakeInput {
    constructor(type, autocomplete = '', placeholder = '',
        rect = { left: 400, top: 300, width: 400, height: 44 }) {
      this.type = type; this.autocomplete = autocomplete; this.placeholder = placeholder;
      this.value = ''; this.disabled = false; this.readOnly = false; this.form = null;
      this.rect = { ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height };
      this.style = { display: 'block', visibility: 'visible', opacity: '1' };
      this.parentElement = null;
    }
    getClientRects() { return [this.rect]; }
    contains() { return false; }
    dispatchEvent() {}
    focus() { this.focused = true; }
    getAttribute() { return null; }
  }
  const at = top => ({ left: 400, top, width: 400, height: 44 });
  // Formless card like the Hanlin member sign-in: captions and button
  // wording carry the reading, no <form>, no autocomplete tokens.
  const runCard = (inputs, { text = '', buttons = [], pathname = '/login.html',
      active = null } = {}) => {
    const card = { textContent: text, parentElement: null, contains: () => true,
      querySelectorAll: selector => selector.includes('button')
        ? buttons.map(label => ({ textContent: label })) : inputs };
    inputs.forEach(input => { input.parentElement = {
      textContent: '', parentElement: card, contains: () => true,
      querySelectorAll: () => [input] }; });
    const context = {
      HTMLInputElement: FakeInput,
      Event: class { constructor(type) { this.type = type; } },
      URL,
      getComputedStyle: node => node.style ||
        { display: 'block', visibility: 'visible', opacity: '1' },
      document: { querySelectorAll: selector => selector === 'iframe' ? [] : inputs,
        activeElement: active,
        elementFromPoint: (x, y) => inputs.find(input =>
          x >= input.rect.left && x < input.rect.right &&
          y >= input.rect.top && y < input.rect.bottom) || { overlay: true } },
      location: { origin, protocol: 'https:', pathname },
      innerWidth: 1400, innerHeight: 900
    };
    context.window = context;
    context.top = context;
    vm.runInNewContext(source('browser-extension/fill.js'), context);
    return vm.runInNewContext(`(${context.ArgoVaultFill.page.toString()})`, context);
  };
  const hanlinText = '會員登入 帳號 密碼 忘記密碼了？ 登入 還沒有帳號嗎？立即註冊';
  const user = new FakeInput('text', '', '請輸入信箱', at(300));
  const pass = new FakeInput('password', '', '請輸入密碼', at(360));
  const hanlin = runCard([user, pass], { text: hanlinText, buttons: ['登入'],
    pathname: '/app/member-center/login.html' });
  assert.equal(hanlin('inspect', origin).kind, 'both');
  assert.equal(hanlin('fill', origin, 'alice@example.test', 'secret').ok, true);
  assert.deepEqual([user.value, pass.value], ['alice@example.test', 'secret']);
  // The same page with the password field mislabelled new-password (a
  // common autofill deterrent) still reads as sign-in from the button and
  // heading, and is not offered for generated passwords.
  const trickUser = new FakeInput('text', 'off', '請輸入信箱', at(300));
  const trickPass = new FakeInput('password', 'new-password', '請輸入密碼', at(360));
  const trick = runCard([trickUser, trickPass], { text: hanlinText, buttons: ['登入'],
    pathname: '/app/member-center/login.html' });
  assert.equal(trick('fill', origin, 'alice@example.test', 'secret').ok, true);
  assert.equal(trickPass.value, 'secret');
  assert.equal(trick('inspectGenerate', origin).ok, false);
  // A registration card with the same field shapes reads as registration:
  // saved-password fill refuses with its own reason, generation accepts.
  const regUser = new FakeInput('email', 'username', '信箱', at(300));
  const regPass = new FakeInput('password', 'new-password', '設定密碼', at(360));
  const register = runCard([regUser, regPass],
    { text: '會員註冊 立即註冊', buttons: ['註冊'], pathname: '/register' });
  assert.deepEqual([register('inspect', origin).ok, register('inspect', origin).reason],
    [false, 'register']);
  assert.equal(register('inspectGenerate', origin).ok, true);
  // An off-screen registration block elsewhere on the page does not poison
  // the visible sign-in card, and is not filled.
  const offUser = new FakeInput('text', '', '請輸入信箱', { left: -900, top: 300, width: 400, height: 44 });
  const offPass = new FakeInput('password', 'new-password', '設定密碼', { left: -900, top: 360, width: 400, height: 44 });
  const offConfirm = new FakeInput('password', 'new-password', '確認密碼', { left: -900, top: 420, width: 400, height: 44 });
  const mixedUser = new FakeInput('text', '', '請輸入信箱', at(300));
  const mixedPass = new FakeInput('password', '', '請輸入密碼', at(360));
  const mixed = runCard([mixedUser, mixedPass, offUser, offPass, offConfirm],
    { text: hanlinText, buttons: ['登入'], pathname: '/app/member-center/login.html' });
  assert.equal(mixed('fill', origin, 'alice@example.test', 'secret').ok, true);
  assert.deepEqual([mixedPass.value, offPass.value, offConfirm.value], ['secret', '', '']);
  // Search, newsletter and captcha fields beside the sign-in pair are
  // never taken as the username and never written.
  const search = new FakeInput('search', '', '搜尋課程', at(60));
  const account = new FakeInput('email', '', '帳號信箱', at(300));
  const password = new FakeInput('password', '', '密碼', at(360));
  const captcha = new FakeInput('text', '', '圖形驗證碼', at(420));
  const newsletter = new FakeInput('email', 'email', '訂閱電子報', at(700));
  const noisy = runCard([search, account, password, captcha, newsletter],
    { text: hanlinText, buttons: ['登入'] });
  assert.equal(noisy('fill', origin, 'alice@example.test', 'secret').ok, true);
  assert.deepEqual([account.value, search.value, captcha.value, newsletter.value],
    ['alice@example.test', '', '', '']);
  // A one-time-code field beside the sign-in pair is left untouched; a
  // code-only page refuses with the otp reason.
  const otpUser = new FakeInput('text', 'username', '帳號', at(300));
  const otpPass = new FakeInput('password', 'current-password', '密碼', at(360));
  const otp = new FakeInput('text', 'one-time-code', '驗證碼', at(420));
  const withOtp = runCard([otpUser, otpPass, otp], { text: hanlinText, buttons: ['登入'] });
  assert.equal(withOtp('fill', origin, 'alice', 'secret').ok, true);
  assert.equal(otp.value, '');
  const otpOnly = runCard([new FakeInput('text', 'one-time-code', '驗證碼', at(300))]);
  assert.deepEqual([otpOnly('inspect', origin).ok, otpOnly('inspect', origin).reason],
    [false, 'otp']);
  // E-invoice style change page: the password itself is labelled
  // 驗證碼（密碼） with 原/新/再次輸入 roles, beside an email-change panel
  // holding a graphic captcha. The focused current field fills with the
  // saved password, generation fills only the new pair, and the email
  // and captcha fields are never taken as the username or written.
  const codeCurrent = new FakeInput('password', '', '原驗證碼（密碼）', at(300));
  const codeNew = new FakeInput('password', '', '新驗證碼（密碼）', at(380));
  const codeConfirm = new FakeInput('password', '', '再次輸入驗證碼（密碼）', at(460));
  const newEmail = new FakeInput('text', '', '新電子信箱',
    { left: 900, top: 300, width: 400, height: 44 });
  const confirmEmail = new FakeInput('text', '', '再次輸入電子信箱',
    { left: 900, top: 380, width: 400, height: 44 });
  const graphicCaptcha = new FakeInput('text', '', '圖形驗證碼',
    { left: 900, top: 460, width: 200, height: 44 });
  const codePage = runCard(
    [codeCurrent, codeNew, codeConfirm, newEmail, confirmEmail, graphicCaptcha],
    { text: '變更驗證碼（密碼） 原驗證碼（密碼） 新驗證碼（密碼） ' +
        '再次輸入驗證碼（密碼） 變更電子信箱 新電子信箱 再次輸入電子信箱 圖形驗證碼',
      buttons: ['變更驗證碼（密碼）', '變更電子信箱'],
      pathname: '/portal/btc/mobile/main', active: codeCurrent });
  const codeInspected = codePage('inspect', origin);
  assert.deepEqual([codeInspected.ok, codeInspected.kind, codeInspected.hasUser,
    codeInspected.change], [true, 'password', false, true]);
  assert.equal(codePage('fill', origin, 'alice@example.test', 'old-secret').ok, true);
  assert.deepEqual([codeCurrent.value, codeNew.value, codeConfirm.value,
    newEmail.value, confirmEmail.value, graphicCaptcha.value],
    ['old-secret', '', '', '', '', '']);
  codeCurrent.value = '';
  const codeGenerate = codePage('inspectGenerate', origin);
  assert.deepEqual([codeGenerate.ok, codeGenerate.count, codeGenerate.hasCurrent,
    codeGenerate.hasUser], [true, 2, true, false]);
  assert.equal(codePage('generate', origin, '', 'New-3!').ok, true);
  assert.deepEqual([codeCurrent.value, codeNew.value, codeConfirm.value,
    newEmail.value, graphicCaptcha.value], ['', 'New-3!', 'New-3!', '', '']);
  const codeCaptured = codePage('capture', origin);
  assert.deepEqual([codeCaptured.ok, codeCaptured.user, codeCaptured.password],
    [true, '', 'New-3!']);
  // A bare 驗證碼 password field without the （密碼） pairing and role
  // structure keeps the one-time-code refusal.
  const bareCode = runCard([new FakeInput('password', '', '驗證碼', at(300))]);
  assert.deepEqual([bareCode('inspect', origin).ok, bareCode('inspect', origin).reason],
    [false, 'otp']);
  assert.equal(bareCode('inspectGenerate', origin).ok, false);
  // Fields inside an open shadow root are found and filled.
  const shadowUser = new FakeInput('text', 'username', '帳號', at(300));
  const shadowPass = new FakeInput('password', 'current-password', '密碼', at(360));
  const shadowRoot = { querySelectorAll: selector =>
    selector === 'input' ? [shadowUser, shadowPass] : [] };
  const host = { shadowRoot };
  const shadowContext = {
    HTMLInputElement: FakeInput,
    Event: class { constructor(type) { this.type = type; } },
    URL,
    document: { querySelectorAll: selector =>
        selector === 'input' ? [] : selector === '*' ? [host] : [],
      activeElement: null },
    location: { origin, protocol: 'https:', pathname: '/login' },
    innerWidth: 1400, innerHeight: 900
  };
  shadowContext.window = shadowContext;
  shadowContext.top = shadowContext;
  vm.runInNewContext(source('browser-extension/fill.js'), shadowContext);
  const shadowPage = vm.runInNewContext(
    `(${shadowContext.ArgoVaultFill.page.toString()})`, shadowContext);
  assert.equal(shadowPage('fill', origin, 'alice', 'secret').ok, true);
  assert.deepEqual([shadowUser.value, shadowPass.value], ['alice', 'secret']);
  // The popup explains each refusal reason instead of one generic message.
  const popup = source('browser-extension/popup.js');
  for (const text of ['驗證碼（一次性密碼）欄位', '註冊或設定新密碼的表單',
      '信心不足，未填入', '找不到可辨識的登入欄位', '只有一個未標示的密碼欄'])
    assert.ok(popup.includes(text), text);
});

test('search fields wait for IME composition to end before filtering', () => {
  const html = source('src/index.html');
  // The other-accounts and existing-account searches rebuild their search
  // input on every render, so filtering during Zhuyin composition would
  // remove the composing input and break the composition apart.
  assert.ok(html.includes('$("#browserFillList").addEventListener("input",e=>{if(!e.isComposing)browserFillSearch(e)});'));
  assert.ok(html.includes('$("#browserFillList").addEventListener("compositionend",browserFillSearch);'));
  assert.ok(html.includes('$("#siteExistingList").addEventListener("input",e=>{if(!e.isComposing)siteExistingSearch(e)});'));
  assert.ok(html.includes('$("#siteExistingList").addEventListener("compositionend",siteExistingSearch);'));
  // Static search inputs only redraw their lists, but still wait for the
  // composition to finish instead of filtering on partial Zhuyin.
  assert.ok(html.includes('$("#afQ").addEventListener("compositionend"'));
  assert.ok(html.includes('$("#q").addEventListener("compositionend",renderList);'));
});

test('submit capture scores the username and captures register/change pairs', async () => {
  class FakeInput {
    constructor(type, autocomplete = '', placeholder = '') {
      this.type = type; this.autocomplete = autocomplete; this.placeholder = placeholder;
      this.value = ''; this.disabled = false;
    }
    getClientRects() { return [{}]; }
    getAttribute() { return null; }
  }
  class FakeForm {
    constructor(inputs) { this.inputs = inputs; }
    querySelectorAll(selector) { return selector === 'input' ? this.inputs : []; }
  }
  const run = inputs => {
    const handlers = {};
    const sent = [];
    const context = {
      HTMLInputElement: FakeInput, HTMLFormElement: FakeForm,
      document: { addEventListener: (type, handler) => { handlers[type] = handler; } },
      location: { origin },
      chrome: {
        storage: { local: { get: async () => ({ [origin]: true }) },
          onChanged: { addListener() {} } },
        runtime: { sendMessage: async message => { sent.push(message); } }
      }
    };
    context.globalThis = context;
    vm.runInNewContext(source('browser-extension/content.js'), context);
    return { handlers, sent, form: new FakeForm(inputs) };
  };
  const submit = async (instance, editedFields) => {
    await new Promise(resolve => setImmediate(resolve));
    for (const field of editedFields)
      instance.handlers.input({ isTrusted: true, target: field,
        composedPath: () => [field] });
    instance.handlers.submit({ isTrusted: true, target: instance.form,
      composedPath: () => [instance.form] });
    await new Promise(resolve => setImmediate(resolve));
    return JSON.parse(JSON.stringify(instance.sent));
  };
  // Sign-in with a header search box in the same form: the account field
  // wins, the search box is never captured as the username.
  const search = new FakeInput('text', '', '搜尋此哈啦板'); search.value = 'query';
  const account = new FakeInput('text', '', '帳號或手機'); account.value = 'baha-user';
  const password = new FakeInput('password', '', '密碼'); password.value = 'secret';
  const signIn = run([search, account, password]);
  assert.deepEqual(await submit(signIn, [password]),
    [{ type: 'submit', user: 'baha-user', password: 'secret' }]);
  // Registration pair with equal values captures the new password.
  const regUser = new FakeInput('email', 'username'); regUser.value = 'alice@example.test';
  const regNew = new FakeInput('password', 'new-password'); regNew.value = 'New-1!';
  const regConfirm = new FakeInput('password', 'new-password'); regConfirm.value = 'New-1!';
  const register = run([regUser, regNew, regConfirm]);
  assert.deepEqual(await submit(register, [regNew, regConfirm]),
    [{ type: 'submit', user: 'alice@example.test', password: 'New-1!' }]);
  // Change-password triple captures the new pair, never the current field.
  const cur = new FakeInput('password', 'current-password'); cur.value = 'old-secret';
  const next = new FakeInput('password', 'new-password'); next.value = 'New-2!';
  const nextConfirm = new FakeInput('password', 'new-password'); nextConfirm.value = 'New-2!';
  const change = run([cur, next, nextConfirm]);
  assert.deepEqual(await submit(change, [cur, next, nextConfirm]),
    [{ type: 'submit', user: '', password: 'New-2!' }]);
  // E-invoice style change submit captures the new pair; the email-change
  // fields and graphic captcha in the same form are not the username.
  const codeCur = new FakeInput('password', '', '原驗證碼（密碼）');
  codeCur.value = 'old-secret';
  const codeNext = new FakeInput('password', '', '新驗證碼（密碼）');
  codeNext.value = 'New-4!';
  const codeNextConfirm = new FakeInput('password', '', '再次輸入驗證碼（密碼）');
  codeNextConfirm.value = 'New-4!';
  const codeEmail = new FakeInput('text', '', '新電子信箱');
  codeEmail.value = 'new@example.test';
  const codeCaptcha = new FakeInput('text', '', '圖形驗證碼');
  codeCaptcha.value = '12345';
  const codeChange = run([codeCur, codeNext, codeNextConfirm, codeEmail, codeCaptcha]);
  assert.deepEqual(await submit(codeChange, [codeNext, codeNextConfirm]),
    [{ type: 'submit', user: '', password: 'New-4!' }]);
  // A one-time-code submit captures nothing.
  const otp = new FakeInput('password', 'one-time-code'); otp.value = '123456';
  const otpPage = run([otp]);
  assert.deepEqual(await submit(otpPage, [otp]), []);
});

test('page right-click submenu mirrors the popup actions on HTTPS only', async () => {
  const instance = worker();
  await instance.install();
  const byId = Object.fromEntries(instance.menus.map(item => [item.id, item]));
  // Toolbar icon menu keeps its three entries.
  for (const id of ['save-site', 'generate-password', 'site-settings'])
    assert.deepEqual([...byId[id].contexts], ['action'], id);
  // Page submenu: one parent, five children, HTTPS page/frame/editable only.
  assert.equal(byId['page-menu'].title, 'ArgoVault');
  const children = instance.menus.filter(item => item.parentId === 'page-menu');
  assert.deepEqual(children.map(item => item.id),
    ['page-fill', 'page-save', 'page-generate', 'page-structure', 'page-settings']);
  assert.deepEqual(children.map(item => item.title), [
    '從 ArgoVault 填入', '儲存此網站密碼到ArgoVault', '填入亂數密碼',
    '複製表單結構（去識別化）', 'ArgoVault 網站設定']);
  for (const item of [byId['page-menu'], ...children]) {
    assert.deepEqual([...item.contexts], ['page', 'frame', 'editable'], item.id);
    assert.deepEqual([...item.documentUrlPatterns], ['https://*/*'], item.id);
  }
  assert.ok(!instance.menus.some(item => item.contexts.some(context =>
    ['selection', 'link', 'image'].includes(context))));
  assert.deepEqual(manifest.permissions,
    ['activeTab', 'scripting', 'storage', 'nativeMessaging', 'contextMenus']);
  // Generate, structure and settings open the popup in the matching
  // mode, carrying the clicked frame. Fill and save run directly in
  // the worker with no popup (covered by the direct-action tests), and
  // the toolbar save entry does the same.
  const expected = {
    'page-generate': '?tab=3&generate=1&frame=7',
    'page-structure': '?tab=3&structure=1&frame=7',
    'page-settings': '?tab=3&menu=1&frame=7'
  };
  for (const [id, query] of Object.entries(expected)) {
    instance.clickMenu(id, 7);
    await instance.settle();
    assert.equal(new URL(instance.windows.at(-1).url).search, query, id);
  }
  const background = source('browser-extension/background.js');
  assert.ok(background.includes('directAction("fill", tab, frameId)'));
  assert.ok(background.includes('directAction("save", tab, frameId)'));
  // Structure mode refuses before reading anything on a site not enabled.
  const popup = source('browser-extension/popup.js');
  assert.ok(popup.includes('params.get("structure") === "1"'));
  assert.ok(popup.includes('if (enabled) startStructure();'));
  assert.ok(popup.includes('未讀取頁面，也未複製任何內容'));
  assert.ok(popup.includes('preferredFrameId'));
});

test('right-clicked frame wins frame choice without bypassing checks', () => {
  const context = { URL };
  context.window = context;
  vm.runInNewContext(source('browser-extension/fill.js'), context);
  const choose = context.ArgoVaultFill.chooseFrame;
  const top = 'https://top.example.test', frame = 'https://frame.example.test';
  const entry = (frameId, frameOrigin, extra = {}) => ({ frameId,
    result: { ok: true, frameOrigin, kind: 'both', score: 120, ...extra } });
  const entries = [entry(0, top, { focused: true }), entry(5, frame)];
  // Explicit right-click beats the focused top frame.
  assert.equal(choose(entries, top, [top, frame], false, 5).chosen.frameId, 5);
  assert.equal(choose(entries, top, [top, frame], false).chosen.frameId, 0);
  // Unenabled right-clicked frame prompts to enable it, never fills the top.
  assert.deepEqual([...choose(entries, top, [top], false, 5).needEnable], [frame]);
  // A frame that did not classify refuses instead of falling back.
  const refused = [entry(0, top), entry(5, frame, { ok: false, reason: 'low' })];
  assert.deepEqual(Object.keys(choose(refused, top, [top, frame], false, 5)), []);
  // A frame Chrome skipped (cross-origin, not enabled) prompts from the
  // parent report instead of acting on the top frame.
  const skipped = [{ frameId: 0, result: { ok: true, frameOrigin: top,
    kind: 'both', score: 120, frames: [frame] } }];
  assert.deepEqual([...choose(skipped, top, [top], false, 9).needEnable], [frame]);
});

test('window popups report busy/hold and keep blur only as an auxiliary', () => {
  const listeners = {}, timers = [], posted = [];
  let closed = 0, focused = true, disconnectListener;
  const context = {
    chrome: { i18n: { getUILanguage: () => 'zh-TW' },
      windows: { getCurrent: async () => ({ id: 42 }) },
      runtime: { connect: () => ({
        postMessage: message => posted.push(message),
        onDisconnect: { addListener: listener => { disconnectListener = listener; } }
      }) } },
    document: { documentElement: {}, hasFocus: () => focused,
      getElementById: () => null },
    window: { close: () => { closed++; } },
    addEventListener: (type, listener) => { listeners[type] = listener; },
    setTimeout: callback => { timers.push(callback); }
  };
  vm.runInNewContext(source('browser-extension/ui.js'), context);
  let state = { busy: true, hold: false };
  const check = context.autoCloseOnBlur(() => state);
  return (async () => {
    // Registration reports the window id and initial busy state to the
    // worker, whose onFocusChanged is the primary close detector.
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual({ ...posted.at(-1) },
      { type: 'window-state', windowId: 42, busy: true, hold: false,
        focused: true });
    // Auxiliary blur path: idle blur closes, busy/hold blur does not,
    // finishing while still unfocused closes, focus returning cancels.
    const blur = () => { focused = false; listeners.blur(); timers.splice(0).forEach(cb => cb()); };
    state = { busy: false, hold: false };
    blur();
    assert.equal(closed, 1);
    assert.deepEqual({ ...posted.at(-1) },
      { type: 'window-state', windowId: 42, busy: false, hold: false,
        focused: false });
    state = { busy: true, hold: false };
    blur();
    assert.equal(closed, 1);
    state = { busy: false, hold: true };
    check();
    assert.equal(closed, 1);
    state = { busy: false, hold: false };
    check();
    assert.equal(closed, 2);
    state = { busy: true, hold: false };
    blur();
    focused = true;
    listeners.focus();
    state = { busy: false, hold: false };
    check();
    assert.equal(closed, 2);
    // Worker restart: the port disconnects, the window reconnects and
    // re-registers its state without user action.
    const before = posted.length;
    disconnectListener();
    timers.splice(0).forEach(cb => cb());
    assert.ok(posted.length > before);
    assert.equal(posted.at(-1).windowId, 42);

    const popup = source('browser-extension/popup.js');
    assert.ok(popup.includes(
      'autoCloseOnBlur(() => ({ busy: blurGuard.busy > 0, hold: blurGuard.hold }))'));
    // The hold mirrors pendingGenerated so its password cannot be lost.
    assert.ok(popup.includes('blurGuard.hold = !!pendingGenerated'));
    for (const fn of ['startFill', 'startSave', 'startGenerate', 'startStructure'])
      assert.ok(popup.includes('const ' + fn + ' = async () => {\n    begin();'), fn);
    // Permission prompts (site enable, frame enable) count as busy, and
    // begin() reports the new state to the worker at once.
    assert.equal(popup.split('begin();').length - 1, 6);
    assert.ok(popup.includes('const begin = () => { blurGuard.busy++; checkBlur(); };'));
    assert.ok(popup.includes('blurGuard.busy = 0;'));

    // Confirm window: focus loss closes as cancel; the claimed login is
    // cleared on pagehide and the worker already dropped the pending
    // capture at claim time, so nothing is saved and nothing pops up
    // again. The save handoff itself is busy-guarded and reported.
    const confirm = source('browser-extension/confirm.js');
    assert.ok(confirm.includes(
      'autoCloseOnBlur(() => ({ busy: blurGuard.busy > 0, hold: false }))'));
    assert.ok(confirm.includes('addEventListener("pagehide", clear, {once:true})'));
    assert.ok(confirm.indexOf('blurGuard.busy++;') <
      confirm.indexOf('sendNativeMessage'));
    assert.ok(confirm.includes('} finally {\n      blurGuard.busy--;'));
  })();
});

test('worker closes idle popup and confirm windows on focus change', async () => {
  const instance = worker();
  await instance.install();
  // Site-settings popup (menu=1, no automatic action): idle after init,
  // so clicking the page or another app closes it. This is the reported
  // failure the blur-only version missed under GNOME Wayland.
  instance.clickMenu('page-settings', 0);
  await instance.settle();
  const settings = instance.windows.at(-1);
  const settingsPort = instance.connectWindow('popup', settings.id);
  instance.focusChanged(settings.id);
  await settingsPort.report(true);
  await settingsPort.report(false);
  instance.advance(600);
  instance.focusChanged(999);
  assert.deepEqual(instance.removed, [settings.id]);

  // Busy window (waiting on the app): focus loss does not close it;
  // finishing while focus is still elsewhere does.
  instance.clickMenu('page-generate', 0);
  await instance.settle();
  const generate = instance.windows.at(-1);
  const generatePort = instance.connectWindow('popup', generate.id);
  instance.focusChanged(generate.id);
  await generatePort.report(true);
  instance.advance(600);
  instance.focusChanged(-1);
  assert.ok(!instance.removed.includes(generate.id));
  await generatePort.report(false);
  assert.ok(instance.removed.includes(generate.id));

  // Hold (generated password awaiting save retry) also protects, and
  // focus returning before the hold clears cancels the close.
  instance.clickMenu('page-generate', 0);
  await instance.settle();
  const held = instance.windows.at(-1);
  const heldPort = instance.connectWindow('popup', held.id);
  instance.focusChanged(held.id);
  await heldPort.report(false, true);
  instance.advance(600);
  instance.focusChanged(999);
  assert.ok(!instance.removed.includes(held.id));
  instance.focusChanged(held.id);
  await heldPort.report(false, false);
  assert.ok(!instance.removed.includes(held.id));
  // Losing focus again while idle closes it (WINDOW_ID_NONE included).
  instance.focusChanged(-1);
  assert.ok(instance.removed.includes(held.id));

  // Opening grace: a focus change inside 500 ms is rechecked at the end
  // of the grace period, not dropped and not immediate.
  instance.clickMenu('page-settings', 0);
  await instance.settle();
  const fresh = instance.windows.at(-1);
  instance.focusChanged(fresh.id);
  instance.focusChanged(999);
  assert.ok(!instance.removed.includes(fresh.id));
  instance.advance(600);
  assert.ok(instance.removed.includes(fresh.id));
});

test('focus tracking adopts windows after worker restart and cleans up', async () => {
  // Worker restarted while a popup and a confirm window were open:
  // tracking starts empty, each window reconnects and re-registers.
  const instance = worker({ existingWindows: [
    { id: 55, focused: false }, { id: 56, focused: true }] });
  const popupPort = instance.connectWindow('popup', 55);
  await popupPort.report(false);
  // Adopted while unfocused: never observed focused, so it is not
  // closed on adoption (it may simply never have received focus);
  // once focus is observed and then lost, it closes.
  assert.deepEqual(instance.removed, []);
  instance.focusChanged(55);
  instance.focusChanged(999);
  assert.deepEqual(instance.removed, [55]);
  const confirmPort = instance.connectWindow('confirm', 56);
  await confirmPort.report(false);
  assert.ok(!instance.removed.includes(56));
  // Confirm losing focus (after focus was observed on it) closes it
  // as cancel.
  instance.focusChanged(56);
  instance.focusChanged(999);
  assert.ok(instance.removed.includes(56));

  // A window closed by the user is forgotten: later focus changes do
  // not try to remove it again.
  const second = worker();
  await second.install();
  second.clickMenu('page-settings', 0);
  await second.settle();
  const win = second.windows.at(-1);
  second.advance(600);
  second.closeWindow(win.id);
  second.focusChanged(999);
  assert.deepEqual(second.removed, []);

  // Several popups do not accumulate: opening a new one closes idle
  // predecessors but leaves busy ones and confirmation windows alone.
  const third = worker();
  await third.install();
  third.clickMenu('page-settings', 0);
  await third.settle();
  const first = third.windows.at(-1);
  third.clickMenu('page-settings', 0);
  await third.settle();
  const replacement = third.windows.at(-1);
  assert.ok(third.removed.includes(first.id));
  assert.ok(!third.removed.includes(replacement.id));
  const busyPort = third.connectWindow('popup', replacement.id);
  await busyPort.report(true);
  third.clickMenu('page-structure', 0);
  await third.settle();
  assert.ok(!third.removed.includes(replacement.id));

  // A page that dies while busy never reconnects: after the reconnect
  // window its state is treated as idle, so focus loss still closes it
  // instead of a stuck busy flag keeping it open forever.
  const fourth = worker();
  await fourth.install();
  fourth.clickMenu('page-generate', 0);
  await fourth.settle();
  const stuck = fourth.windows.at(-1);
  const stuckPort = fourth.connectWindow('popup', stuck.id);
  fourth.focusChanged(stuck.id);
  await stuckPort.report(true);
  fourth.advance(600);
  stuckPort.disconnect();
  fourth.focusChanged(999);
  assert.ok(!fourth.removed.includes(stuck.id));
  fourth.advance(2100);
  assert.ok(fourth.removed.includes(stuck.id));
});

test('right-click fill and save run in the worker without a popup', async () => {
  const credential = { ok: true, url: origin, user: 'sample-user',
    password: 'example-password' };
  const instance = worker({ nativeReply: message =>
    message.kind === 'fill' ? credential : { ok: true } });
  await instance.install();
  // Fill: inspect, ask the app over the native port, targeted fill --
  // and no window is created at any point.
  instance.clickMenu('page-fill', 0);
  await instance.settle();
  assert.equal(instance.windows.length, 0);
  assert.deepEqual(instance.nativeMessages.map(message => message.kind), ['fill']);
  assert.equal(instance.nativeMessages[0].url, origin);
  const fillCall = instance.scriptCalls.find(call => call.args[0] === 'fill');
  assert.deepEqual([...fillCall.target.frameIds], [0]);
  assert.deepEqual([...fillCall.args.slice(2)],
    ['sample-user', 'example-password']);
  // The native request uses a long-lived port (connectNative), which
  // keeps the worker alive through the record choice; the source must
  // not fall back to one-shot sendNativeMessage in the shared logic.
  const actions = source('browser-extension/actions.js');
  assert.ok(actions.includes('chrome.runtime.connectNative("com.havelight.argovault")'));
  assert.ok(!actions.includes('sendNativeMessage'));
  assert.ok(actions.includes('getPlatformInfo'));

  // Save on an enabled site: capture then hand to the app, no popup.
  instance.clickMenu('page-save', 0);
  await instance.settle();
  assert.equal(instance.windows.length, 0);
  const saveMessage = instance.nativeMessages.at(-1);
  assert.equal(saveMessage.kind, 'save');
  assert.equal(saveMessage.user, 'sample-user');
  assert.equal(saveMessage.password, 'example-password');

  // Toolbar save entry behaves the same.
  instance.clickMenu('save-site', undefined);
  await instance.settle();
  assert.equal(instance.windows.length, 0);
  assert.equal(instance.nativeMessages.at(-1).kind, 'save');
});

test('right-click fill falls back to a popup notice instead of failing silently', async () => {
  const noticeOf = async instance => {
    await instance.settle();
    assert.equal(instance.windows.length, 1);
    const url = new URL(instance.windows[0].url);
    assert.equal(url.pathname.split('/').at(-1), 'popup.html');
    const id = url.searchParams.get('notice');
    assert.ok(id);
    return instance.send({ type: 'notice', id }, { url: url.href });
  };

  // Site not enabled: nothing is read, no app request, popup explains
  // and offers enabling.
  const disabled = worker({ enabled: false });
  await disabled.install();
  disabled.clickMenu('page-fill', 0);
  const disabledNotice = await noticeOf(disabled);
  assert.equal(disabledNotice.action, 'fill');
  assert.equal(disabledNotice.outcome, 'disabled');
  assert.equal(disabled.scriptCalls.length, 0);
  assert.equal(disabled.nativeMessages.length, 0);

  // Form refused (one-time-code step in the right-clicked frame): the
  // popup carries the refusal reason; the app is never asked.
  const refused = worker({ inspect: [{ frameId: 0, result: { ok: false,
    frameOrigin: origin, kind: 'otp', reason: 'otp', score: 40, top: true } }] });
  await refused.install();
  refused.clickMenu('page-fill', 0);
  const refusedNotice = await noticeOf(refused);
  assert.equal(refusedNotice.outcome, 'form');
  assert.equal(refusedNotice.reason, 'otp');
  assert.equal(refused.nativeMessages.length, 0);

  // Embedded frame not enabled: popup asks to enable that frame site.
  const frameOrigin = 'https://frame.example.test';
  const framed = worker({ inspect: [
    { frameId: 0, result: { ok: false, frameOrigin: origin, top: true,
      frames: [frameOrigin] } },
    { frameId: 5, result: { ok: true, frameOrigin, kind: 'both', score: 120 } }
  ] });
  await framed.install();
  framed.clickMenu('page-fill', 5);
  const framedNotice = await noticeOf(framed);
  assert.equal(framedNotice.outcome, 'needEnable');
  assert.deepEqual([...framedNotice.sites], [frameOrigin]);
  assert.equal(framed.nativeMessages.length, 0);

  // App unreachable or request cancelled: popup says so.
  const cancelled = worker({ nativeReply: { ok: false } });
  await cancelled.install();
  cancelled.clickMenu('page-fill', 0);
  const cancelledNotice = await noticeOf(cancelled);
  assert.equal(cancelledNotice.outcome, 'cancelled');
  assert.equal(cancelled.scriptCalls
    .filter(call => call.args[0] === 'fill').length, 0);

  // Notice is one-time and only claimable from the popup page.
  const again = await cancelled.send(
    { type: 'notice', id: 'x' }, { url: extension + 'popup.html?tab=3' });
  assert.equal(again, null);
});

test('right-click save on a disabled site opens only the blank app dialog', async () => {
  const instance = worker({ enabled: false, nativeReply: { ok: true } });
  await instance.install();
  instance.clickMenu('page-save', 0);
  await instance.settle();
  // No popup, and the page is never read: the app dialog opens blank
  // with only the origin for the user to type into.
  assert.equal(instance.windows.length, 0);
  assert.equal(instance.scriptCalls.length, 0);
  assert.deepEqual({ ...instance.nativeMessages[0] },
    { kind: 'save', url: origin, user: '', password: '', ackStage: true });

  // If the app cannot be reached, a fallback popup explains instead of
  // the click doing nothing.
  const unreachable = worker({ enabled: false, nativeReply: { ok: false } });
  await unreachable.install();
  unreachable.clickMenu('page-save', 0);
  await unreachable.settle();
  assert.equal(unreachable.windows.length, 1);
  const url = new URL(unreachable.windows[0].url);
  const notice = await unreachable.send(
    { type: 'notice', id: url.searchParams.get('notice') }, { url: url.href });
  assert.equal(notice.action, 'save');
  assert.equal(notice.outcome, 'cancelled');

  // A native request that never answers times out into the same
  // fallback rather than hanging the worker forever.
  const hanging = worker({ enabled: false, nativeHang: true });
  await hanging.install();
  hanging.clickMenu('page-save', 0);
  await hanging.settle();
  assert.equal(hanging.windows.length, 0);
  hanging.advance(31000);
  await hanging.settle();
  assert.equal(hanging.windows.length, 1);
});

test('a popup that never received focus does not close itself', async () => {
  // 1.2.9 field failure: under GNOME Wayland focus-stealing prevention
  // the site-settings popup was created focused:true but never actually
  // focused; onFocusChanged reported the browser window and the popup
  // closed itself untouched after the grace period.
  const instance = worker({ createFocused: false });
  await instance.install();
  instance.clickMenu('page-settings', 0);
  await instance.settle();
  const settings = instance.windows.at(-1);
  const port = instance.connectWindow('popup', settings.id);
  await port.report(true);
  await port.report(false);
  instance.focusChanged(999);
  instance.advance(5000);
  await instance.settle();
  assert.deepEqual(instance.removed, []);
  // Once the user clicks it (focus observed) and then clicks away, the
  // focus-loss close works as intended.
  instance.focusChanged(settings.id);
  instance.focusChanged(-1);
  assert.deepEqual(instance.removed, [settings.id]);

  // Same for the auxiliary blur path in the window itself.
  const listeners = {}, timers = [];
  let closed = 0;
  const context = {
    chrome: { i18n: { getUILanguage: () => 'zh-TW' },
      windows: { getCurrent: async () => ({ id: 7 }) },
      runtime: { connect: () => ({
        postMessage: () => {},
        onDisconnect: { addListener: () => {} }
      }) } },
    document: { documentElement: {}, hasFocus: () => false,
      getElementById: () => null },
    window: { close: () => { closed++; } },
    addEventListener: (type, listener) => { listeners[type] = listener; },
    setTimeout: callback => { timers.push(callback); }
  };
  vm.runInNewContext(source('browser-extension/ui.js'), context);
  const check = context.autoCloseOnBlur(() => ({ busy: false, hold: false }));
  await new Promise(resolve => setImmediate(resolve));
  listeners.blur();
  timers.splice(0).forEach(cb => cb());
  check();
  assert.equal(closed, 0);
  listeners.focus();
  listeners.blur();
  timers.splice(0).forEach(cb => cb());
  assert.equal(closed, 1);
});

test('direct fill/save survive missing tab URL, frame inspection failure and native disconnect race', async () => {
  const credential = { ok: true, url: origin, user: 'sample-user',
    password: 'example-password' };
  // Context-menu tab without a URL: resolved through tabs.get.
  const noUrl = worker({ nativeReply: message =>
    message.kind === 'fill' ? credential : { ok: true } });
  await noUrl.install();
  noUrl.clickMenu('page-fill', 0, { id: 3 });
  await noUrl.settle();
  assert.equal(noUrl.windows.length, 0);
  assert.deepEqual(noUrl.nativeMessages.map(message => message.kind), ['fill']);

  // allFrames inspection rejecting (one inaccessible frame) falls back
  // to targeted frame inspection instead of a form refusal.
  const framed = worker({ inspectAllFails: true,
    nativeReply: message => message.kind === 'fill' ? credential : { ok: true } });
  await framed.install();
  framed.clickMenu('page-fill', 0);
  await framed.settle();
  assert.equal(framed.windows.length, 0);
  assert.deepEqual(framed.nativeMessages.map(message => message.kind), ['fill']);

  // Native host disconnect delivered before its one reply must not turn
  // a successful save into a failure.
  const race = worker({ nativeDisconnectFirst: true,
    nativeReply: { ok: true } });
  await race.install();
  race.clickMenu('page-save', 0);
  await race.settle();
  race.advance(1000);
  await race.settle();
  assert.equal(race.windows.length, 0);
  assert.deepEqual(race.nativeMessages.map(message => message.kind), ['save']);
});

test('a second direct action while one is running explains instead of staying silent', async () => {
  const instance = worker({ nativeHang: true });
  await instance.install();
  instance.clickMenu('page-fill', 0);
  await instance.settle();
  assert.equal(instance.windows.length, 0);
  // Save clicked while the fill request is still waiting on the app:
  // a fallback popup carries the busy outcome (and, never having been
  // focused, does not immediately close itself).
  instance.clickMenu('page-save', 0);
  await instance.settle();
  assert.equal(instance.windows.length, 1);
  const url = new URL(instance.windows[0].url);
  const notice = await instance.send(
    { type: 'notice', id: url.searchParams.get('notice') }, { url: url.href });
  assert.equal(notice.action, 'save');
  assert.equal(notice.outcome, 'busy');
  instance.focusChanged(999);
  instance.advance(5000);
  await instance.settle();
  assert.deepEqual(instance.removed, []);
});

test('direct fill/save distinguish native failure reasons and surface waiting', async () => {
  const noticeOf = async instance => {
    await instance.settle();
    assert.equal(instance.windows.length, 1);
    const url = new URL(instance.windows[0].url);
    const id = url.searchParams.get('notice');
    assert.ok(id);
    return { id, url, notice: await instance.send(
      { type: 'notice', id }, { url: url.href }) };
  };
  // Denied reasons from the app reach the fallback popup unchanged:
  // busy, notPresented and notConnected are not merged into cancelled.
  for (const reason of ['busy', 'notPresented', 'notConnected', 'expired']) {
    const instance = worker({ nativeReply: { ok: false, reason } });
    await instance.install();
    instance.clickMenu('page-save', 0);
    const { notice } = await noticeOf(instance);
    assert.equal(notice.action, 'save');
    assert.equal(notice.outcome, reason);
  }
  // Host not found (disconnect with lastError) is notConnected; a plain
  // disconnect is disconnected. Both open the fallback popup.
  const missing = worker({ nativeDisconnectOnly: true,
    nativeLastError: 'Specified native messaging host not found.' });
  await missing.install();
  missing.clickMenu('page-fill', 0);
  await missing.settle();
  missing.advance(1000);
  assert.equal((await noticeOf(missing)).notice.outcome, 'notConnected');
  const dropped = worker({ nativeDisconnectOnly: true });
  await dropped.install();
  dropped.clickMenu('page-save', 0);
  await dropped.settle();
  dropped.advance(1000);
  assert.equal((await noticeOf(dropped)).notice.outcome, 'disconnected');
  // A presented save dialog in an unfocused window is reported, not
  // silent success.
  const unfocused = worker({ nativeReply: { ok: true, focused: false } });
  await unfocused.install();
  unfocused.clickMenu('page-save', 0);
  assert.equal((await noticeOf(unfocused)).notice.outcome, 'savedNotFocused');
  // Interim waiting frame: popup opens with the waiting notice while the
  // action keeps running; the final outcome is claimable by that popup
  // and no second popup opens for a success.
  const credential = { ok: true, url: origin, user: 'sample-user',
    password: 'example-password' };
  const waiting = worker({ nativeWaiting: true, nativeReply: credential });
  await waiting.install();
  waiting.clickMenu('page-fill', 0);
  const opened = await noticeOf(waiting);
  assert.equal(opened.notice.outcome, 'waiting');
  waiting.advance(9500);
  await waiting.settle();
  const final = await waiting.send(
    { type: 'direct-result', id: opened.id }, { url: opened.url.href });
  assert.equal(final.action, 'fill');
  assert.equal(final.outcome, 'filled');
  waiting.advance(3000);
  await waiting.settle();
  assert.equal(waiting.windows.length, 1);
  // Waiting then failure: the popup claims the specific failure.
  const waitingFail = worker({ nativeWaiting: true,
    nativeReply: { ok: false, reason: 'notPresented' } });
  await waitingFail.install();
  waitingFail.clickMenu('page-save', 0);
  const openedFail = await noticeOf(waitingFail);
  assert.equal(openedFail.notice.outcome, 'waiting');
  waitingFail.advance(9500);
  await waitingFail.settle();
  const finalFail = await waitingFail.send(
    { type: 'direct-result', id: openedFail.id }, { url: openedFail.url.href });
  assert.equal(finalFail.outcome, 'notPresented');
  // Popup text tells the reasons apart and no longer merges them.
  const popup = source('browser-extension/popup.js');
  assert.ok(!popup.includes('請求可能已取消、逾時，或 ArgoVault 尚未連接'));
  for (const key of ['cancelled', 'busy', 'expired', 'notPresented',
      'timeout', 'notConnected', 'disconnected', 'invalidReply', 'waiting',
      'savedNotFocused'])
    assert.ok(popup.includes(key), key);
  // Frontend: desktop claim/present no longer refuse on document.hidden,
  // and presentation is reported back for the save acknowledgement.
  const app = source('src/index.html');
  assert.ok(app.includes('browser_presented'));
  assert.ok(!app.includes('if(document.hidden)return;\n    const req=await'));
});
