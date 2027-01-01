// Credentials exist only in the worker until claimed by the extension's confirmation window.
const pending = new Map();
const confirmUrl = chrome.runtime.getURL("confirm.html");
function forget(id) {
  const request = pending.get(id);
  if (request) { clearTimeout(request.timer); pending.delete(id); }
}

async function message(data, sender) {
  if (data?.type === "claim") {
    if (sender.url !== confirmUrl + "#" + data.id) return null;
    const item = pending.get(data.id);
    forget(data.id);
    return item && Date.now() < item.expires ? item.login : null;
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
    await chrome.windows.create({url:confirmUrl + "#" + id, type:"popup", width:420, height:310, focused:true});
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
// page right-click submenu offers the same actions in the page itself; it
// only opens this window, so nothing is read from the page until the popup
// runs its usual enabled-site and form checks. The frame that was
// right-clicked is passed along so the popup handles that frame first.
function openMenu(tab, mode, frameId) {
  if (Number.isInteger(tab?.id)) chrome.windows.create({
    url:chrome.runtime.getURL("popup.html") + "?tab=" + tab.id +
      (mode ? "&" + mode + "=1" : "") +
      (Number.isInteger(frameId) && frameId >= 0 ? "&frame=" + frameId : ""),
    type:"popup", width:420, height:350, focused:true
  }).catch(() => {});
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
  // Every entry only opens the popup window in the matching mode; manual
  // save and generated passwords still read or fill only on this explicit
  // click, after the popup re-checks enablement. Enabling or disabling a
  // site stays in the site-settings popup, whose state is per site.
  const modes = {
    "site-settings":"menu", "save-site":"save", "generate-password":"generate",
    "page-fill":"", "page-save":"save", "page-generate":"generate",
    "page-structure":"structure", "page-settings":"menu"
  };
  if (info.menuItemId in modes)
    openMenu(tab, modes[info.menuItemId],
      info.menuItemId.startsWith("page-") ? info.frameId : undefined);
});
