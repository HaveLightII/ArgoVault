// Fill/save logic is shared with the popup (actions.js, on top of the
// scored form recognition in fill.js) so the right-click fill and save
// entries can run here without opening a popup window, under exactly
// the same checks the popup enforced.
if (typeof importScripts === "function") importScripts("fill.js", "actions.js");

// Credentials exist only in the worker until claimed by the extension's confirmation window.
const pending = new Map();
const confirmUrl = chrome.runtime.getURL("confirm.html");
const popupUrl = chrome.runtime.getURL("popup.html");
function forget(id) {
  const request = pending.get(id);
  if (request) { clearTimeout(request.timer); pending.delete(id); }
}

// Fallback notices for right-click fill/save: when the action cannot
// finish silently (site or frame not enabled, form not recognised, app
// unreachable), the popup opens carrying the outcome so the user sees
// the reason and can act. The payload is claimed once by that popup,
// like the confirmation login, and expires quickly; if the worker
// restarted in between, the popup shows a generic retry message instead
// of failing silently.
const notices = new Map();
// Final outcomes of direct actions whose waiting popup is already open,
// keyed by that popup's notice id; the popup polls and replaces its
// waiting text with the real result.
const directResults = new Map();
function forgetNotice(id) {
  const notice = notices.get(id);
  if (notice) { clearTimeout(notice.timer); notices.delete(id); }
}

// Popup/confirm windows close when they lose focus, so repeated opens
// do not pile up. Detection lives here, not in the window: the earlier
// blur/document.hasFocus() version did not fire reliably under Chrome
// on GNOME Wayland. Every window this worker creates is tracked by
// windowId from creation, and each window also registers itself over a
// port and reports busy/hold state (busy: fill/save/generate/structure
// in flight or a permission prompt; hold: a generated password awaiting
// its save retry). chrome.windows.onFocusChanged moving focus to
// another window or to WINDOW_ID_NONE closes tracked windows that are
// idle; busy/hold windows stay, and close when they report idle while
// focus is still elsewhere. Focus returning cancels the close. A window
// is only ever closed after focus was actually observed on it and then
// lost: under GNOME Wayland focus-stealing prevention a popup created
// with focused:true may never receive focus at all (the 1.2.9 field
// failure: the site-settings popup closed itself untouched, because
// onFocusChanged reported the browser window and windows.get reported
// focused:false for a window that had never been focused). Such a
// never-focused window stays until the user clicks it (then focus loss
// closes it) or a newer popup replaces it. A short
// grace period after creation absorbs focus churn. If the worker
// restarts, tracking is empty until each open window reconnects its
// port and re-registers with its current state and focus, so idle
// windows are adopted and still close on the next focus change; a
// window whose page died without reconnecting is treated as idle so a
// stuck busy flag can never keep it open forever.
const tracked = new Map();
const FOCUS_GRACE_MS = 500;
function maybeCloseWindow(windowId) {
  const entry = tracked.get(windowId);
  if (!entry || !entry.everFocused || entry.focused || entry.busy || entry.hold) return;
  const wait = FOCUS_GRACE_MS - (Date.now() - entry.openedAt);
  if (wait > 0) {
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => maybeCloseWindow(windowId), wait);
    return;
  }
  tracked.delete(windowId);
  chrome.windows.remove(windowId).catch(() => {});
}
function trackWindow(windowId, kind) {
  if (!Number.isInteger(windowId) || tracked.has(windowId)) return;
  tracked.set(windowId, { kind, busy: false, hold: false, focused: false,
    everFocused: false, openedAt: Date.now(), port: null, timer: null,
    reported: false });
}
chrome.windows.onFocusChanged.addListener(windowId => {
  for (const [id, entry] of tracked) {
    entry.focused = id === windowId;
    if (entry.focused) { entry.everFocused = true; clearTimeout(entry.timer); }
    else maybeCloseWindow(id);
  }
});
chrome.windows.onRemoved.addListener(windowId => {
  const entry = tracked.get(windowId);
  if (entry) clearTimeout(entry.timer);
  tracked.delete(windowId);
});
chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "argovault-window") return;
  const senderUrl = port.sender?.url || "";
  const kind = senderUrl.startsWith(confirmUrl) ? "confirm"
    : senderUrl.startsWith(popupUrl) ? "popup" : null;
  if (!kind || port.sender.id !== chrome.runtime.id) return;
  let windowId;
  port.onMessage.addListener(async data => {
    if (data?.type !== "window-state" || !Number.isInteger(data.windowId)) return;
    windowId = data.windowId;
    if (!tracked.has(windowId)) {
      // Re-registration after a worker restart (or a window this worker
      // did not create): adopt it with its real focus state; the grace
      // period has long passed for an already-open window.
      const current = await chrome.windows.get(windowId).catch(() => null);
      if (!current) return;
      tracked.set(windowId, { kind, busy: false, hold: false,
        focused: !!current.focused, everFocused: !!current.focused,
        openedAt: Date.now() - FOCUS_GRACE_MS,
        port: null, timer: null, reported: true });
    }
    const entry = tracked.get(windowId);
    if (!entry.reported) {
      // First report from a window this worker created: confirm the
      // assumed focus, in case focus already moved before tracking.
      entry.reported = true;
      const current = await chrome.windows.get(windowId).catch(() => null);
      if (current?.focused) { entry.focused = true; entry.everFocused = true; }
    }
    // The window's own focus report is only trusted as a positive
    // signal: document.hasFocus() proved unreliable in this environment,
    // so a false report never marks a focused window as unfocused.
    if (data.focused) { entry.focused = true; entry.everFocused = true; }
    entry.kind = kind;
    entry.port = port;
    entry.busy = !!data.busy;
    entry.hold = !!data.hold;
    maybeCloseWindow(windowId);
  });
  port.onDisconnect.addListener(() => {
    const entry = Number.isInteger(windowId) && tracked.get(windowId);
    if (!entry || entry.port !== port) return;
    entry.port = null;
    // The page normally reconnects at once after a worker restart and
    // re-reports; if it does not, its busy/hold state can no longer be
    // trusted, so treat the window as idle rather than unclosable.
    setTimeout(() => {
      const current = tracked.get(windowId);
      if (current && !current.port) {
        current.busy = false;
        current.hold = false;
        maybeCloseWindow(windowId);
      }
    }, 2000);
  });
});

async function message(data, sender) {
  if (data?.type === "claim") {
    if (sender.url !== confirmUrl + "#" + data.id) return null;
    const item = pending.get(data.id);
    forget(data.id);
    return item && Date.now() < item.expires ? item.login : null;
  }
  if (data?.type === "notice") {
    if (!sender.url?.startsWith(popupUrl + "?")) return null;
    const item = notices.get(data.id);
    forgetNotice(data.id);
    return item && Date.now() < item.expires ? item.payload : null;
  }
  if (data?.type === "direct-result") {
    if (!sender.url?.startsWith(popupUrl + "?")) return null;
    const item = directResults.get(data.id);
    if (item && Date.now() < item.expires) {
      directResults.delete(data.id);
      return item.payload;
    }
    return null;
  }
  if (data?.type !== "submit" || !sender.tab || sender.id !== chrome.runtime.id) return;
  const url = new URL(sender.url);
  if (url.protocol !== "https:" || sender.origin !== url.origin) return;
  // The form may be in an embedded frame: its origin is the one saved
  // against, and the top site must be enabled as well. The top URL is
  // only visible with host permission for it, so an unreadable top site
  // is refused rather than trusted.
  let top;
  try { top = new URL(sender.tab.url); } catch { return; }
  if (top.protocol !== "https:") return;
  if (typeof data.user !== "string" || typeof data.password !== "string" ||
      !data.password.length || data.user.length > 4096 || data.password.length > 8192) return;
  const siteEnabled = async site =>
    (await chrome.storage.local.get(site.origin))[site.origin] &&
    await chrome.permissions.contains({origins:["https://" + site.hostname + "/*"]});
  if (!await siteEnabled(url) || !await siteEnabled(top)) return;
  // A page may send more than one submit event for the same navigation.
  if (pending.size >= 8 || [...pending.values()].some(item => item.tab === sender.tab.id)) return;
  const id = crypto.randomUUID();
  const expires = Date.now() + 90000;
  pending.set(id, {tab:sender.tab.id, expires, timer:setTimeout(() => forget(id), 90000),
    login:{url:url.origin, ...(top.origin !== url.origin ? {topUrl:top.origin} : {}), user:data.user, password:data.password, expires}});
  try {
    const created = await chrome.windows.create({url:confirmUrl + "#" + id, type:"popup", width:420, height:310, focused:true});
    trackWindow(created?.id, "confirm");
  } catch { forget(id); }
}

chrome.runtime.onMessage.addListener((data, sender, reply) => {
  message(data, sender).then(reply, () => reply(null));
  return true;
});


// A regular extension window stays alive while Chrome or Edge displays its site-permission dialog.
// Clicking the icon starts filling right away when the site is enabled (the
// window only reports progress); the right-click menu opens the same window
// without auto-filling, so enabling/disabling a site stays reachable. The
// page right-click submenu offers the same actions in the page itself.
// Fill and save run directly in this worker with no popup window (the
// app dialog is the only UI); the popup opens only as a fallback when
// the user must enable a site or frame, hear why a form was refused, or
// learn the app could not be reached. Generated passwords (save-retry
// state), structure export (clipboard) and site settings keep their
// popup. The frame that was right-clicked is passed along so it is
// handled first, under the same enablement and scoring checks.
async function openMenu(tab, mode, frameId, noticeId) {
  if (!Number.isInteger(tab?.id)) return;
  // A new popup replaces idle ones instead of accumulating behind them;
  // busy/hold windows and confirmation windows are left alone.
  for (const [id, entry] of tracked)
    if (entry.kind === "popup" && !entry.busy && !entry.hold) {
      tracked.delete(id);
      chrome.windows.remove(id).catch(() => {});
    }
  const options = {
    url:popupUrl + "?tab=" + tab.id +
      (mode ? "&" + mode + "=1" : "") +
      (Number.isInteger(frameId) && frameId >= 0 ? "&frame=" + frameId : "") +
      (noticeId ? "&notice=" + noticeId : ""),
    type:"popup", width:420, height:350, focused:true
  };
  // A failed create must not turn a fallback notice into silence:
  // retry once before giving up.
  const created = await chrome.windows.create(options).catch(() => null) ||
    await chrome.windows.create(options).catch(() => null);
  trackWindow(created?.id, "popup");
  if (Number.isInteger(created?.id))
    chrome.windows.update(created.id, { focused:true }).catch(() => {});
}

// One direct fill/save per tab at a time: a repeated right-click while
// the app dialog is already open must not queue a second request.
const directRunning = new Set();
async function directAction(action, tab, frameId) {
  if (!Number.isInteger(tab?.id)) return;
  if (directRunning.has(tab.id)) {
    // A second right-click while the app dialog is already open used to
    // return silently, which reads as "nothing happened" (the 1.2.9
    // save report). Explain instead of swallowing the click.
    const id = crypto.randomUUID();
    notices.set(id, { expires: Date.now() + 60000,
      timer: setTimeout(() => forgetNotice(id), 60000),
      payload: { action, outcome: "busy" } });
    await openMenu(tab, "menu", frameId, id);
    return;
  }
  directRunning.add(tab.id);
  try {
    // If the app has not answered within a few seconds (its dialog may
    // be behind the browser under GNOME focus-stealing prevention),
    // open the popup with a waiting notice telling the user to bring
    // ArgoVault forward; the action keeps running and the popup polls
    // for the final outcome. This is the visibility the 1.2.10 direct
    // fill/save lacked: fill only surfaced after failing, save never.
    let waitingId = null;
    const onWaiting = () => {
      if (waitingId) return;
      waitingId = crypto.randomUUID();
      notices.set(waitingId, { expires: Date.now() + 60000,
        timer: setTimeout(() => forgetNotice(waitingId), 60000),
        payload: { action, outcome: "waiting" } });
      openMenu(tab, "menu", frameId, waitingId);
    };
    // Watchdog beyond the native-request timeouts, so a hung inspection
    // or injection still ends in a fallback popup, never in silence,
    // and the per-tab lock is always released.
    const run = action === "fill"
      ? ArgoVaultActions.fill(tab, frameId, { onWaiting })
      : ArgoVaultActions.save(tab, frameId, { onWaiting });
    const result = await Promise.race([run, new Promise(resolve =>
      setTimeout(() => resolve({ outcome: "error" }),
        action === "fill" ? 115000 : 45000))]);
    if (waitingId) {
      directResults.set(waitingId, { expires: Date.now() + 120000,
        payload: { action, ...result } });
      // Give the waiting popup a chance to claim the result; only if it
      // is gone and the outcome needs the user does a fresh fallback
      // open. Success with the popup gone stays silent, as before.
      await new Promise(resolve => setTimeout(resolve, 2500));
      if (!directResults.has(waitingId)) return;
      directResults.delete(waitingId);
      if (result.outcome === "filled" || result.outcome === "saved") return;
    } else if (result.outcome === "filled" || result.outcome === "saved") return;
    const id = crypto.randomUUID();
    notices.set(id, { expires: Date.now() + 60000,
      timer: setTimeout(() => forgetNotice(id), 60000),
      payload: { action, ...result } });
    await openMenu(tab, "menu", frameId, id);
  } catch {
    await openMenu(tab, "menu", frameId);
  } finally {
    directRunning.delete(tab.id);
  }
}
chrome.action.onClicked.addListener(tab => openMenu(tab, ""));
chrome.runtime.onInstalled.addListener(async () => {
  // Watchers registered before embedded-frame support only ran in the top
  // frame; widen them to every frame of their already-enabled origin.
  try {
    const scripts = await chrome.scripting.getRegisteredContentScripts();
    const stale = scripts.filter(script => !script.allFrames)
      .map(script => ({...script, allFrames:true}));
    if (stale.length) await chrome.scripting.updateContentScripts(stale);
  } catch {}
  const zh = chrome.i18n.getUILanguage().startsWith("zh");
  await chrome.contextMenus.removeAll().catch(() => {});
  chrome.contextMenus.create({
    id:"save-site", contexts:["action"],
    title:zh ? "儲存此網站密碼到ArgoVault" : "Save this site's password to ArgoVault"
  });
  chrome.contextMenus.create({
    id:"generate-password", contexts:["action"],
    title:zh ? "填入亂數密碼" : "Fill a generated password"
  });
  chrome.contextMenus.create({
    id:"site-settings", contexts:["action"],
    title:zh ? "ArgoVault 網站設定" : "ArgoVault site settings"
  });
  // Page submenu: HTTPS documents only, on the page, in a frame, or in an
  // editable field. Selection, link and image menus stay untouched, and no
  // new permission is needed beyond the declared contextMenus one.
  const pageContexts = ["page", "frame", "editable"];
  const pagePatterns = ["https://*/*"];
  chrome.contextMenus.create({
    id:"page-menu", title:"ArgoVault",
    contexts:pageContexts, documentUrlPatterns:pagePatterns
  });
  for (const [id, zhTitle, enTitle] of [
    ["page-fill", "從 ArgoVault 填入", "Fill from ArgoVault"],
    ["page-save", "儲存此網站密碼到ArgoVault", "Save this site's password to ArgoVault"],
    ["page-generate", "填入亂數密碼", "Fill a generated password"],
    ["page-structure", "複製表單結構（去識別化）", "Copy form structure (de-identified)"],
    ["page-settings", "ArgoVault 網站設定", "ArgoVault site settings"]
  ]) chrome.contextMenus.create({
    id, parentId:"page-menu", title:zh ? zhTitle : enTitle,
    contexts:pageContexts, documentUrlPatterns:pagePatterns
  });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  // Fill and save run directly in the worker (no popup unless a
  // fallback notice is needed); generated passwords, structure export
  // and site settings open the popup in the matching mode. Manual save
  // and generated passwords still read or fill only on this explicit
  // click, after the same enablement checks. Enabling or disabling a
  // site stays in the site-settings popup, whose state is per site.
  const frameId = info.menuItemId.startsWith("page-") ? info.frameId : undefined;
  if (info.menuItemId === "page-fill") directAction("fill", tab, frameId);
  else if (info.menuItemId === "page-save" || info.menuItemId === "save-site")
    directAction("save", tab, frameId);
  else {
    const modes = {
      "site-settings":"menu", "generate-password":"generate",
      "page-generate":"generate", "page-structure":"structure",
      "page-settings":"menu"
    };
    if (info.menuItemId in modes) openMenu(tab, modes[info.menuItemId], frameId);
  }
});
