(async () => {
  const button = el("action"), fillButton = el("fill"), saveButton = el("save"),
    generateButton = el("generate"), status = el("status");
  const params = new URLSearchParams(location.search);
  const tab = await chrome.tabs.get(Number(params.get("tab")));
  const url = tab?.url && new URL(tab.url);
  if (!url || url.protocol !== "https:") {
    button.hidden = true;
    fillButton.hidden = true;
    saveButton.hidden = true;
    generateButton.hidden = true;
    status.textContent = msg("請在 HTTPS 網站開啟此選單。", "Open this menu on an HTTPS site.");
    return;
  }
  const origin = url.origin, pattern = "https://" + url.hostname + "/*";
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(origin));
  const id = "site-" + [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2, "0")).join("");
  let enabled = (await chrome.storage.local.get(origin))[origin] === true &&
    await chrome.permissions.contains({ origins: [pattern] });
  // A generated password that was filled but whose save request could not
  // reach the app is kept only in this window's memory so saving can be
  // retried; it is never written to extension storage.
  let pendingGenerated = null;
  let overwriteArmed = false;
  el("source").textContent = origin;
  fillButton.textContent = msg("從 ArgoVault 填入", "Fill from ArgoVault");
  generateButton.textContent = msg("填入亂數密碼", "Fill a generated password");
  function render() {
    button.textContent = enabled ? msg("停用此網站", "Disable for this site")
      : msg("在此網站啟用儲存與填入", "Enable save and fill for this site");
    button.disabled = false;
    fillButton.hidden = !enabled;
    fillButton.disabled = !enabled;
    // Manual save stays available on sites that are not enabled: it then
    // reads nothing from the page and only opens the app's save dialog
    // with this origin, for the user to type the username and password.
    saveButton.hidden = false;
    saveButton.disabled = false;
    saveButton.textContent = pendingGenerated
      ? msg("重試儲存已填入的亂數密碼", "Retry saving the generated password")
      : msg("儲存此網站密碼到ArgoVault", "Save this site's password to ArgoVault");
    generateButton.hidden = !enabled;
    generateButton.disabled = !enabled;
  }
  render();
  if (!enabled) {
    status.textContent = msg("此網站未啟用儲存與填入。儲存只會開啟 App 對話框由你自行填入帳號與密碼，不會讀取頁面；啟用後可自動帶入、填入與生成亂數密碼。",
      "Save and fill are not enabled for this site. Saving only opens the app dialog for you to type the username and password; nothing is read from the page. Enable the site to capture, fill and generate passwords.");
  }

  function disableAll() {
    fillButton.disabled = true;
    saveButton.disabled = true;
    generateButton.disabled = true;
    button.disabled = true;
  }

  async function tabSameOrigin() {
    const current = await chrome.tabs.get(tab.id).catch(() => null);
    return !!current && new URL(current.url).origin === origin;
  }

  async function stillEnabled() {
    return await tabSameOrigin() &&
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
    disableAll();
    status.textContent = msg("正在確認登入表單…", "Checking the sign-in form…");
    try {
      if (!await stillEnabled()) throw new Error("disabled");
      const inspected = await pageCall("inspect");
      if (!inspected?.ok) {
        status.textContent = inspected?.reason === "frame" && inspected.frameOrigin
          ? msg("登入表單在嵌入頁框內（" + inspected.frameOrigin + "），與目前網站不同來源，ArgoVault 不跨來源填入。請直接開啟 " + inspected.frameOrigin + " 的登入頁，在該網站啟用儲存與填入後再填入。",
              "The sign-in form is inside an embedded frame (" + inspected.frameOrigin + ") from a different origin, and ArgoVault never fills across origins. Open the login page on " + inspected.frameOrigin + " directly, enable save and fill for that site, then fill there.")
          : msg("此頁不是標準登入表單，ArgoVault 不會填入。請確認是單一登入表單，或兩步驟登入的單一帳號／密碼欄，且表單不在嵌入頁框內；同頁有多組登入表單時，先點一下要填入的帳號或密碼欄再重試。",
              "This is not a standard sign-in form, so ArgoVault will not fill it. Make sure it is a single sign-in form, or a single username/password field of a two-step sign-in, and the form is not in an embedded frame. If the page has several sign-in forms, click the username or password field you want first, then retry.");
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
        ? filled.change
          ? msg("已填入目前密碼欄，新密碼欄未動。填好新密碼後自行送出。",
              "Filled the current-password field only; the new-password fields were left untouched.")
          : msg("已填入，請核對後自行送出。", "Filled. Check the fields, then submit yourself.")
        : filled?.reason === "user"
          ? msg("所選紀錄沒有帳號，未填入。", "The chosen record has no username, so nothing was filled.")
          : msg("表單已變更，未填入。", "The form changed, so nothing was filled.");
      if (filled?.ok) setTimeout(() => window.close(), filled.change ? 2500 : 700);
    } catch {
      status.textContent = msg("無法填入。請確認 ArgoVault 已連接瀏覽器，且此網站已啟用。",
        "Could not fill. Make sure ArgoVault is connected to the browser and this site is enabled.");
    } finally {
      render();
    }
  };
  fillButton.onclick = startFill;

  // Manual save: on an enabled site, read the current form only on this
  // explicit click and hand it to the app's save dialog (origin shown,
  // username and password editable, update confirmed there). When the page
  // has no capturable password field (for example a site's home page), or
  // the site is not enabled, nothing is read from the page and the same
  // dialog opens with the origin and blank fields for the user to type.
  // The password is never stored by the extension.
  const startSave = async () => {
    disableAll();
    try {
      if (pendingGenerated) {
        status.textContent = msg("正在把已填入的亂數密碼交給 ArgoVault…", "Sending the generated password to ArgoVault…");
        if (!await tabSameOrigin()) {
          status.textContent = msg("分頁已變更，未儲存。亂數密碼仍在原表單，請勿送出表單，先回到原分頁再重試儲存。",
            "The tab changed, so nothing was saved. The generated password is still in the original form; do not submit it, return to that tab and retry saving.");
          return;
        }
        const retry = await chrome.runtime.sendNativeMessage("com.havelight.argovault",
          { kind: "save", url: origin, user: pendingGenerated.user, password: pendingGenerated.password, generated: true });
        if (retry?.ok) {
          pendingGenerated = null;
          status.textContent = msg("已交給 ArgoVault，請在 App 核對網站與帳號後確認儲存，再自行送出表單。",
            "Sent to ArgoVault. Check the site and username in the app and confirm saving, then submit the form yourself.");
          setTimeout(() => window.close(), 700);
        } else {
          status.textContent = msg("仍無法交給 App，亂數密碼尚未儲存。請勿送出表單，完成目前的請求後再按重試儲存。",
            "Still could not reach the app; the generated password is not saved yet. Do not submit the form; finish the current request, then retry saving.");
        }
        return;
      }
      status.textContent = msg("正在開啟 ArgoVault 儲存對話框…", "Opening the ArgoVault save dialog…");
      let captured = null;
      if (enabled) {
        if (!await stillEnabled()) {
          status.textContent = msg("分頁或網站授權已變更，未儲存。", "The tab or site permission changed, so nothing was saved.");
          return;
        }
        captured = await pageCall("capture").catch(() => null);
        if (!await stillEnabled()) {
          status.textContent = msg("分頁或網站授權已變更，未儲存。", "The tab or site permission changed, so nothing was saved.");
          return;
        }
      } else if (!await tabSameOrigin()) {
        status.textContent = msg("分頁已變更，未儲存。", "The tab changed, so nothing was saved.");
        return;
      }
      const user = typeof captured?.user === "string" ? captured.user : "";
      const password = captured?.ok && typeof captured.password === "string" ? captured.password : "";
      if (user.length > 16384 || password.length > 32768) {
        status.textContent = msg("無法儲存此表單內容。", "This form cannot be saved.");
        return;
      }
      const result = await chrome.runtime.sendNativeMessage("com.havelight.argovault",
        { kind: "save", url: origin, user, password });
      if (!result?.ok) {
        status.textContent = msg("無法交給 App。請在 ArgoVault 設定中連接 Chrome／Edge，或完成目前的請求後重試。",
          "Could not reach the app. Connect Chrome / Edge in ArgoVault settings, or finish the current request and retry.");
        return;
      }
      status.textContent = password
        ? msg("已交給 ArgoVault，請在 App 核對網站與帳號後確認儲存。", "Sent to ArgoVault. Check the site and username in the app, then confirm saving.")
        : enabled
          ? msg("此頁沒有可帶入的密碼，已開啟 App 對話框，請自行填入帳號與密碼後確認儲存。",
              "No password could be read from this page. The app dialog is open; type the username and password there, then confirm saving.")
          : msg("此網站未啟用，未讀取頁面。已開啟 App 對話框，請自行填入帳號與密碼後確認儲存。",
              "This site is not enabled and nothing was read from the page. The app dialog is open; type the username and password there, then confirm saving.");
      setTimeout(() => window.close(), 700);
    } catch {
      status.textContent = msg("無法儲存。請確認 ArgoVault 已連接瀏覽器。",
        "Could not save. Make sure ArgoVault is connected to the browser.");
    } finally {
      render();
    }
  };
  saveButton.onclick = startSave;

  // Generated password for registration / change-password forms. The app
  // confirms the site and generates with its own generator settings
  // (length); the extension fills the new-password and confirmation fields
  // with the same value, never touches a current-password field, never
  // submits the form, and then opens the manual-save dialog so the new
  // password is stored before the user submits.
  const startGenerate = async () => {
    disableAll();
    status.textContent = msg("正在確認註冊／變更密碼表單…", "Checking the registration / change-password form…");
    try {
      if (!enabled || !await stillEnabled()) {
        status.textContent = msg("此網站未啟用儲存與填入，未填入亂數密碼。請先啟用此網站，再生成。",
          "Save and fill are not enabled for this site, so no generated password was filled. Enable this site first, then generate.");
        return;
      }
      const inspected = await pageCall("inspectGenerate");
      if (!inspected?.ok) {
        overwriteArmed = false;
        status.textContent = inspected?.reason === "frame" && inspected.frameOrigin
          ? msg("表單在嵌入頁框內（" + inspected.frameOrigin + "），與目前網站不同來源，ArgoVault 不跨來源填入。請直接開啟 " + inspected.frameOrigin + " 的頁面，在該網站啟用儲存與填入後再使用。",
              "The form is inside an embedded frame (" + inspected.frameOrigin + ") from a different origin, and ArgoVault never fills across origins. Open the page on " + inspected.frameOrigin + " directly, enable save and fill for that site, then use it there.")
          : inspected?.reason === "current"
          ? msg("這是一般登入表單（目前密碼欄），不會填入亂數密碼。請在註冊或變更密碼頁面使用；變更密碼時只填新密碼與確認欄，不會動目前密碼欄。",
              "This is a sign-in form (current-password field), so no generated password will be filled. Use this on a registration or change-password page; on a change-password form only the new and confirmation fields are filled, never the current password.")
          : msg("此頁不是可辨識的註冊／變更密碼表單，未填入。請確認有標示為新密碼的欄位（可加確認欄），或恰有兩個密碼欄，且表單不在嵌入頁框內。",
              "This is not a recognisable registration / change-password form, so nothing was filled. Make sure there is a field marked as a new password (with an optional confirmation field), or exactly two password fields, and the form is not in an embedded frame.");
        return;
      }
      if (inspected.hasValue && !overwriteArmed) {
        overwriteArmed = true;
        status.textContent = msg("新密碼欄已有內容。再按一次「填入亂數密碼」將覆寫新密碼與確認欄；目前密碼欄不會被更動。",
          "The new-password field already has content. Press “Fill a generated password” again to overwrite the new and confirmation fields; the current password field will not be changed.");
        return;
      }
      overwriteArmed = false;
      status.textContent = msg("請在 ArgoVault 核對網站並確認生成…", "Check the site in ArgoVault and confirm generating…");
      const started = Date.now();
      const result = await chrome.runtime.sendNativeMessage("com.havelight.argovault",
        { kind: "generate", url: origin });
      if (!result?.ok || result.url !== origin || typeof result.password !== "string" ||
          result.password.length < 12 || result.password.length > 64 ||
          Date.now() - started > 95000) {
        status.textContent = msg("未填入。請求可能已取消、逾時，或 ArgoVault 尚未連接；表單內容未更動。",
          "Nothing was filled. The request may have been cancelled or timed out, or ArgoVault may not be connected; the form was not changed.");
        return;
      }
      if (!await stillEnabled()) {
        status.textContent = msg("分頁或網站授權已變更，未填入，亂數密碼未儲存。", "The tab or site permission changed, so nothing was filled and the generated password was not saved.");
        return;
      }
      const filled = await pageCall("generate", "", result.password);
      if (!filled?.ok || filled.count !== inspected.count) {
        status.textContent = msg("表單已變更，未填入，亂數密碼未儲存。請重新生成。",
          "The form changed, so nothing was filled and the generated password was not saved. Generate again.");
        return;
      }
      pendingGenerated = { user: typeof filled.user === "string" ? filled.user : "", password: result.password };
      const saved = await chrome.runtime.sendNativeMessage("com.havelight.argovault",
        { kind: "save", url: origin, user: pendingGenerated.user, password: pendingGenerated.password, generated: true })
        .catch(() => null);
      if (saved?.ok) {
        pendingGenerated = null;
        status.textContent = inspected.hasCurrent
          ? msg("已填入新密碼與確認欄（同一值），未自動送出，目前密碼欄請自行輸入。請先在 ArgoVault 完成儲存，再自行送出表單。",
              "Filled the new and confirmation fields with the same value; nothing was submitted, and the current password is yours to type. Finish saving in ArgoVault first, then submit the form yourself.")
          : msg("已填入密碼與確認欄（同一值），未自動送出。請先在 ArgoVault 完成儲存，再自行送出表單。",
              "Filled the password and confirmation fields with the same value; nothing was submitted. Finish saving in ArgoVault first, then submit the form yourself.");
        setTimeout(() => window.close(), 1200);
      } else {
        status.textContent = msg("已填入亂數密碼，但尚未儲存。請勿送出表單；完成目前的請求後，按「重試儲存已填入的亂數密碼」。",
          "The generated password is filled but not saved yet. Do not submit the form; finish the current request, then press “Retry saving the generated password”.");
      }
    } catch {
      status.textContent = msg("無法填入亂數密碼。請確認 ArgoVault 已連接瀏覽器，且此網站已啟用；表單內容未更動。",
        "Could not fill a generated password. Make sure ArgoVault is connected to the browser and this site is enabled; the form was not changed.");
    } finally {
      render();
    }
  };
  generateButton.onclick = startGenerate;

  button.onclick = async () => {
    disableAll();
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
  // The right-click save menu (save=1) starts a manual save right away: on
  // an enabled site the form is captured when possible, otherwise (and on
  // sites that are not enabled) the app dialog opens blank with this
  // origin and nothing is read from the page. The right-click generate
  // menu (generate=1) starts generating on enabled sites only.
  if (params.get("save") === "1") startSave();
  else if (params.get("generate") === "1") {
    if (enabled) startGenerate();
    else status.textContent = msg("此網站未啟用儲存與填入，未填入亂數密碼。請先啟用此網站，再生成。",
      "Save and fill are not enabled for this site, so no generated password was filled. Enable this site first, then generate.");
  }
  else if (enabled && params.get("menu") !== "1") startFill();
})().catch(() => { el("status").textContent = msg("無法讀取目前分頁。", "Could not read this tab."); });
