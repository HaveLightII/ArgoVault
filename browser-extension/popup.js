(async () => {
  const button = el("action"), fillButton = el("fill"), saveButton = el("save"), status = el("status");
  const params = new URLSearchParams(location.search);
  const tab = await chrome.tabs.get(Number(params.get("tab")));
  const url = tab?.url && new URL(tab.url);
  if (!url || url.protocol !== "https:") {
    button.hidden = true;
    fillButton.hidden = true;
    saveButton.hidden = true;
    status.textContent = msg("請在 HTTPS 登入頁開啟此選單。", "Open this menu on an HTTPS login page.");
    return;
  }
  const origin = url.origin, pattern = "https://" + url.hostname + "/*";
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(origin));
  const id = "site-" + [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2, "0")).join("");
  let enabled = (await chrome.storage.local.get(origin))[origin] === true &&
    await chrome.permissions.contains({ origins: [pattern] });
  el("source").textContent = origin;
  fillButton.textContent = msg("從 ArgoVault 填入", "Fill from ArgoVault");
  saveButton.textContent = msg("儲存此網站密碼到ArgoVault", "Save this site's password to ArgoVault");
  function render() {
    button.textContent = enabled ? msg("停用此網站", "Disable for this site")
      : msg("在此網站啟用儲存與填入", "Enable save and fill for this site");
    button.disabled = false;
    fillButton.hidden = !enabled;
    fillButton.disabled = !enabled;
    saveButton.hidden = !enabled;
    saveButton.disabled = !enabled;
  }
  render();

  async function stillEnabled() {
    const current = await chrome.tabs.get(tab.id).catch(() => null);
    return current && new URL(current.url).origin === origin &&
      (await chrome.storage.local.get(origin))[origin] === true &&
      await chrome.permissions.contains({ origins: [pattern] });
  }

  async function pageCall(mode, user = "", password = "") {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [0] },
      func: ArgoVaultFill.page,
      args: [mode, origin, user, password]
    });
    return results?.[0]?.result;
  }

  const startFill = async () => {
    fillButton.disabled = true;
    saveButton.disabled = true;
    button.disabled = true;
    status.textContent = msg("正在確認登入表單…", "Checking the sign-in form…");
    try {
      if (!await stillEnabled()) throw new Error("disabled");
      const inspected = await pageCall("inspect");
      if (!inspected?.ok) {
        status.textContent = msg("此頁不是標準登入表單，ArgoVault 不會填入。請確認只有一個密碼欄，或兩步驟登入的單一帳號／密碼欄，且表單不在嵌入頁框內。",
          "This is not a standard sign-in form, so ArgoVault will not fill it. Make sure there is one password field, or a single username/password field of a two-step sign-in, and the form is not in an embedded frame.");
        return;
      }
      status.textContent = msg("請在 ArgoVault 解鎖並選擇紀錄…", "Unlock ArgoVault and choose a record…");
      const started = Date.now();
      const result = await chrome.runtime.sendNativeMessage("com.havelight.argovault",
        { kind: "fill", url: origin, step: inspected.kind });
      if (!result?.ok || result.url !== origin || typeof result.user !== "string" ||
          typeof result.password !== "string" || !result.password ||
          result.user.length > 16384 || result.password.length > 32768 ||
          Date.now() - started > 95000) {
        status.textContent = msg("未填入。請求可能已取消、逾時，或 ArgoVault 尚未連接。",
          "Nothing was filled. The request may have been cancelled or timed out, or ArgoVault may not be connected.");
        return;
      }
      if (!await stillEnabled()) {
        status.textContent = msg("分頁或網站授權已變更，未填入。", "The tab or site permission changed, so nothing was filled.");
        return;
      }
      const filled = await pageCall("fill", result.user, result.password);
      status.textContent = filled?.ok
        ? msg("已填入，請核對後自行送出。", "Filled. Check the fields, then submit yourself.")
        : filled?.reason === "user"
          ? msg("所選紀錄沒有帳號，未填入。", "The chosen record has no username, so nothing was filled.")
          : msg("表單已變更，未填入。", "The form changed, so nothing was filled.");
      if (filled?.ok) setTimeout(() => window.close(), 700);
    } catch {
      status.textContent = msg("無法填入。請確認 ArgoVault 已連接瀏覽器，且此網站已啟用。",
        "Could not fill. Make sure ArgoVault is connected to the browser and this site is enabled.");
    } finally {
      render();
    }
  };
  fillButton.onclick = startFill;

  // Manual save: read the current form only on this explicit click, then
  // hand it to the app's save dialog (origin shown, username editable,
  // update confirmed there). The password is never stored by the extension.
  const startSave = async () => {
    fillButton.disabled = true;
    saveButton.disabled = true;
    button.disabled = true;
    status.textContent = msg("正在讀取登入表單…", "Reading the sign-in form…");
    try {
      if (!await stillEnabled()) {
        status.textContent = msg("此網站未啟用儲存與填入，未擷取密碼。請先啟用此網站，再儲存。",
          "Save and fill are not enabled for this site, so no password was read. Enable this site first, then save.");
        return;
      }
      const captured = await pageCall("capture");
      if (!captured?.ok) {
        status.textContent = captured?.reason === "empty"
          ? msg("密碼欄是空的。請先輸入密碼，再儲存。", "The password field is empty. Enter the password first, then save.")
          : msg("此頁沒有可儲存的密碼欄，或不是標準登入表單，未儲存。請確認只有一個密碼欄，且表單不在嵌入頁框內。",
              "This page has no password field to save, or is not a standard sign-in form, so nothing was saved. Make sure there is one password field and the form is not in an embedded frame.");
        return;
      }
      if (typeof captured.user !== "string" || typeof captured.password !== "string" ||
          !captured.password || captured.user.length > 16384 || captured.password.length > 32768) {
        status.textContent = msg("無法儲存此表單內容。", "This form cannot be saved.");
        return;
      }
      if (!await stillEnabled()) {
        status.textContent = msg("分頁或網站授權已變更，未儲存。", "The tab or site permission changed, so nothing was saved.");
        return;
      }
      const result = await chrome.runtime.sendNativeMessage("com.havelight.argovault",
        { kind: "save", url: origin, user: captured.user, password: captured.password });
      status.textContent = result?.ok
        ? msg("已交給 ArgoVault，請在 App 核對網站與帳號後確認儲存。", "Sent to ArgoVault. Check the site and username in the app, then confirm saving.")
        : msg("無法交給 App。請在 ArgoVault 設定中連接 Chrome／Edge，或完成目前的請求後重試。",
            "Could not reach the app. Connect Chrome / Edge in ArgoVault settings, or finish the current request and retry.");
      if (result?.ok) setTimeout(() => window.close(), 700);
    } catch {
      status.textContent = msg("無法儲存。請確認 ArgoVault 已連接瀏覽器，且此網站已啟用。",
        "Could not save. Make sure ArgoVault is connected to the browser and this site is enabled.");
    } finally {
      render();
    }
  };
  saveButton.onclick = startSave;

  button.onclick = async () => {
    button.disabled = true;
    fillButton.disabled = true;
    saveButton.disabled = true;
    try {
      if (enabled) {
        await chrome.storage.local.remove(origin);
        await chrome.scripting.unregisterContentScripts({ ids: [id] }).catch(() => {});
        const others = Object.keys(await chrome.storage.local.get(null));
        if (!others.some(key => new URL(key).hostname === url.hostname)) await chrome.permissions.remove({ origins: [pattern] });
        enabled = false;
      } else {
        if (!await chrome.permissions.request({ origins: [pattern] })) {
          status.textContent = msg("尚未授權此網站。", "Site permission was not granted.");
          return;
        }
        const scripts = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
        if (!scripts.length) await chrome.scripting.registerContentScripts([{ id, matches: [pattern], js: ["content.js"], runAt: "document_start" }]);
        await chrome.storage.local.set({ [origin]: true });
        enabled = true;
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
      }
      status.textContent = enabled ? msg("可在此網站儲存與填入登入資料。", "You can now save and fill logins on this site.") : "";
    } catch {
      status.textContent = msg("請重新載入網站，再開啟此選單確認設定。", "Reload the site and reopen this menu to check the setting.");
    } finally { render(); }
  };

  // Icon click goes straight to filling on enabled sites; the right-click
  // site-settings menu (menu=1) and not-yet-enabled sites wait for a click.
  // The right-click save menu (save=1) starts a manual save right away on
  // enabled sites; on a disabled site nothing is read until it is enabled.
  if (params.get("save") === "1") {
    if (enabled) startSave();
    else status.textContent = msg("此網站未啟用儲存與填入，未擷取密碼。請先啟用此網站，再儲存。",
      "Save and fill are not enabled for this site, so no password was read. Enable this site first, then save.");
  } else if (enabled && params.get("menu") !== "1") startFill();
})().catch(() => { el("status").textContent = msg("無法讀取目前分頁。", "Could not read this tab."); });
