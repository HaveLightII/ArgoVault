// Busy/hold state for focus-loss auto-close lives outside the async
// body so the failure path below can release it too. It is reported to
// the background worker, whose windows.onFocusChanged is the primary
// detector; hold mirrors pendingGenerated (synced in end()) so a
// generated password awaiting its save retry is never lost to a
// focus-loss close.
const blurGuard = { busy: 1, hold: false };
const checkBlur = autoCloseOnBlur(() => ({ busy: blurGuard.busy > 0, hold: blurGuard.hold }));
(async () => {
  const button = el("action"), fillButton = el("fill"), saveButton = el("save"),
    generateButton = el("generate"), structureButton = el("structure"),
    status = el("status"), frameBox = el("frames");
  const params = new URLSearchParams(location.search);
  // Frame the user right-clicked in the page submenu, if any. It only
  // orders frame choice; enablement and form scoring still decide.
  const preferredFrameId = /^\d+$/.test(params.get("frame") || "")
    ? Number(params.get("frame")) : undefined;
  let pendingGenerated = null;
  // Window-type popup: close on focus loss so opens do not pile up, but
  // never mid-operation (focus moves to the app or a permission dialog
  // while waiting) and never while a generated password still needs its
  // save retried, since it exists only in this window's memory. Starts
  // busy until initialisation has dispatched any automatic action.
  const begin = () => { blurGuard.busy++; checkBlur(); };
  const end = () => { blurGuard.hold = !!pendingGenerated; blurGuard.busy--; checkBlur(); };
  const tab = await chrome.tabs.get(Number(params.get("tab")));
  const url = tab?.url && new URL(tab.url);
  if (!url || url.protocol !== "https:") {
    button.hidden = true;
    fillButton.hidden = true;
    saveButton.hidden = true;
    generateButton.hidden = true;
    structureButton.hidden = true;
    status.textContent = msg("請在 HTTPS 網站開啟此選單。", "Open this menu on an HTTPS site.");
    end();
    return;
  }
  // origin is the top site. A sign-in form may live in an embedded frame
  // of another origin; that frame origin is enabled separately and is the
  // origin records are matched and saved against, with the top site sent
  // alongside (topUrl) so the app can show both. Both origins must be
  // enabled before anything is read from or filled into the frame.
  const origin = url.origin, pattern = "https://" + url.hostname + "/*";
  // Fill/save and their checks are shared with the background worker
  // (actions.js) so right-click fill/save without a popup and this
  // window's buttons cannot drift apart.
  const { patternFor, isEnabled, nativeRequest } = ArgoVaultActions;
  const siteId = async site => {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(site));
    return "site-" + [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2, "0")).join("");
  };
  const id = await siteId(origin);
  let enabled = await isEnabled(origin);
  // A generated password that was filled but whose save request could not
  // reach the app is kept only in this window's memory so saving can be
  // retried; it is never written to extension storage.
  let overwriteArmed = "";
  let framePrompt = false;
  // The structure export records which action the user last attempted in
  // this popup, and masks labels matching a username handled here. The
  // extension never holds the record list, so no other usernames are
  // known; both live only in this window's memory.
  let lastAction = "inspect";
  const knownUsernames = new Set();
  const rememberUsername = user => {
    if (typeof user === "string" && user) knownUsernames.add(user);
  };
  el("source").textContent = origin;
  fillButton.textContent = msg("從 ArgoVault 填入", "Fill from ArgoVault");
  generateButton.textContent = msg("填入亂數密碼", "Fill a generated password");
  structureButton.textContent = msg("複製表單結構（去識別化）",
    "Copy form structure (de-identified)");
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
    // Structure export reads the page shape, so it follows the same
    // per-site enablement as filling; a site that is not enabled is
    // never read for it either.
    structureButton.hidden = false;
    structureButton.disabled = !enabled;
    if (!framePrompt) frameBox.replaceChildren();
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
    structureButton.disabled = true;
    button.disabled = true;
    for (const frameButton of frameBox.querySelectorAll("button")) frameButton.disabled = true;
  }

  const tabSameOrigin = () => ArgoVaultActions.tabSameOrigin(tab, origin);
  const stillEnabled = site => ArgoVaultActions.stillEnabled(tab, origin, site);
  const chooseInspected = (mode, preferPassword) =>
    ArgoVaultActions.chooseInspected(tab, origin, mode, preferPassword, preferredFrameId);
  const pageCall = (mode, chosen, user, password) =>
    ArgoVaultActions.pageCall(tab.id, mode, chosen, user, password);
  const topUrlFor = chosen => ArgoVaultActions.topUrlFor(origin, chosen);

  // Enable one origin (top site or embedded frame site): request only that
  // host's optional permission, register the submit watcher for every
  // frame of that origin, and remember the choice. No standing all-sites
  // permission is ever requested.
  async function enableOrigin(site) {
    if (!await chrome.permissions.request({ origins: [patternFor(site)] })) return false;
    const scriptId = await siteId(site);
    const script = { id: scriptId, matches: [patternFor(site)], js: ["content.js"],
      runAt: "document_start", allFrames: true };
    const scripts = await chrome.scripting.getRegisteredContentScripts({ ids: [scriptId] });
    if (scripts.length) await chrome.scripting.updateContentScripts([script]);
    else await chrome.scripting.registerContentScripts([script]);
    await chrome.storage.local.set({ [site]: true });
    await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true },
      files: ["content.js"] }).catch(() => {});
    return true;
  }

  // The form is in an embedded frame whose origin is not enabled yet: name
  // both origins and let the user enable the frame origin, then retry the
  // same action. Nothing is read from the frame before that.
  function showFramePrompt(sites, retry) {
    framePrompt = true;
    status.textContent = msg("登入表單在嵌入頁框內，頁框網站與目前網站（" + origin + "）不同。請先啟用頁框網站的儲存與填入，再繼續；紀錄會以頁框網站比對。",
      "The sign-in form is inside an embedded frame from a different site than the current site (" + origin + "). Enable save and fill for the frame site first, then continue; records are matched against the frame site.");
    frameBox.replaceChildren(...sites.map(site => {
      const frameButton = document.createElement("button");
      frameButton.textContent = msg("啟用頁框網站 " + site + " 並繼續",
        "Enable frame site " + site + " and continue");
      frameButton.onclick = async () => {
        begin();
        disableAll();
        try {
          if (!await tabSameOrigin() || !await enableOrigin(site)) {
            status.textContent = msg("尚未授權頁框網站 " + site + "，未讀取或填入任何內容。",
              "The frame site " + site + " was not granted; nothing was read or filled.");
            return;
          }
          framePrompt = false;
          frameBox.replaceChildren();
          await retry();
        } catch {
          status.textContent = msg("無法啟用頁框網站，請重新載入網站後再試。",
            "Could not enable the frame site. Reload the site and try again.");
        } finally { render(); end(); }
      };
      return frameButton;
    }));
  }

  const ambiguousMessage = () => msg("頁面中有多個可能的登入表單或嵌入頁框，無法判定要填哪一個，未填入。請先點一下要填入的帳號或密碼欄，再重新開啟此選單。",
    "The page has several possible sign-in forms or embedded frames, so ArgoVault cannot tell which one to fill and filled nothing. Click the username or password field you want first, then reopen this menu.");

  // Recognition is scored in fill.js; when no reading is decisive the
  // frame reports why, and the popup says what was found and what to do
  // instead of one generic refusal.
  const formMessage = reason => {
    if (reason === "ambiguous") return ambiguousMessage();
    if (reason === "otp") return msg("此頁是驗證碼（一次性密碼）欄位，ArgoVault 不會把密碼填入驗證碼欄。請完成這一步，或在帳號／密碼欄開啟選單。",
      "This page asks for a one-time code, and ArgoVault will not fill your password into a code field. Finish this step, or open the menu on the username/password step.");
    if (reason === "register") return msg("此頁看起來是註冊或設定新密碼的表單，不會填入已儲存的密碼。需要亂數密碼請用右鍵選單的「填入亂數密碼」；若其實是登入頁，請先點一下帳號或密碼欄再重試。",
      "This looks like a registration or set-a-new-password form, so the saved password will not be filled. Use “Fill a generated password” from the right-click menu for a new password; if this is really a sign-in page, click the username or password field first, then retry.");
    if (reason === "low") return msg("找到可能的登入欄位，但標示不清或被其他內容遮住，信心不足，未填入。請先點一下要填入的帳號或密碼欄，再重新開啟此選單。",
      "Possible sign-in fields were found, but they are poorly labelled or covered, so confidence is too low and nothing was filled. Click the username or password field you want first, then reopen this menu.");
    return msg("此頁找不到可辨識的登入欄位，未填入。表單可能在未啟用的嵌入頁框內、封閉的 shadow DOM 中，或此頁不是登入頁；若表單就在眼前，請先點一下帳號或密碼欄再重試。",
      "No recognisable sign-in fields were found on this page, so nothing was filled. The form may be in a frame that is not enabled yet, inside a closed shadow DOM, or this may not be a sign-in page. If the form is in front of you, click the username or password field first, then retry.");
  };

  // Fill itself lives in actions.js, shared with the right-click entry
  // that runs it in the worker without a popup; this window only shows
  // progress and maps the outcome to status text. The same mapping
  // renders a fallback notice when a right-click fill could not finish
  // silently and opened this window instead.
  // Specific native-failure text: cancelled, busy, expired, dialog not
  // presented, timed out, app not connected and disconnected are told
  // apart instead of one merged guess (1.2.10 field report).
  const nativeFailureText = outcome => ({
    cancelled: msg("未完成：已在 ArgoVault 取消此請求。",
      "Not completed: the request was cancelled in ArgoVault."),
    busy: msg("未完成：上一個 ArgoVault 請求仍在進行，請先在 App 完成或取消它，再重試。",
      "Not completed: a previous ArgoVault request is still in progress. Finish or cancel it in the app first, then retry."),
    expired: msg("未完成：請求已逾時失效，請重新操作。",
      "Not completed: the request expired. Please try again."),
    notPresented: msg("未完成：ArgoVault 對話框未能呈現。請點 ArgoVault 圖示把視窗叫到前景（對話框可能已在等待），或重新操作。",
      "Not completed: the ArgoVault dialog could not be presented. Click the ArgoVault icon to bring its window forward (the dialog may already be waiting), or try again."),
    timeout: msg("未完成：等待 ArgoVault 回覆逾時。請確認 App 正在執行，再重新操作。",
      "Not completed: waiting for ArgoVault timed out. Make sure the app is running, then try again."),
    notConnected: msg("未完成：找不到 ArgoVault 連接。請在 ArgoVault 設定中連接 Chrome／Edge 後重新操作。",
      "Not completed: no ArgoVault connection was found. Connect Chrome / Edge in ArgoVault settings, then try again."),
    disconnected: msg("未完成：與 ArgoVault 的連接中斷。請確認 App 正在執行，再重新操作。",
      "Not completed: the connection to ArgoVault was interrupted. Make sure the app is running, then try again."),
    invalidReply: msg("未完成：ArgoVault 回覆內容不符預期，未使用。請更新 App 與擴充功能至相同版本後重新操作。",
      "Not completed: ArgoVault replied with unexpected content, which was not used. Update the app and extension to matching versions, then try again.")
  })[outcome];
  const showFillOutcome = result => {
    if (result.outcome === "needEnable") { showFramePrompt(result.sites, startFill); return; }
    if (result.outcome === "ambiguous") { status.textContent = ambiguousMessage(); return; }
    if (result.outcome === "form") { status.textContent = formMessage(result.reason); return; }
    if (result.outcome === "disabled") {
      status.textContent = msg("此網站未啟用儲存與填入，未填入。請先在此網站啟用，再從 ArgoVault 填入。",
        "Save and fill are not enabled for this site, so nothing was filled. Enable this site first, then fill from ArgoVault.");
      return;
    }
    if (result.outcome === "waiting") {
      status.textContent = msg("正在等待 ArgoVault…若看不到 App 對話框，它可能在瀏覽器後面：請點 ArgoVault 圖示把視窗叫到前景，再解鎖並選擇紀錄。",
        "Waiting for ArgoVault… If you cannot see the app dialog, it may be behind the browser: click the ArgoVault icon to bring its window forward, then unlock and choose a record.");
      return;
    }
    const failure = nativeFailureText(result.outcome);
    if (failure) { status.textContent = failure; return; }
    if (result.outcome === "changed") {
      status.textContent = msg("分頁或網站授權已變更，未填入。", "The tab or site permission changed, so nothing was filled.");
      return;
    }
    if (result.outcome === "filled") {
      status.textContent = result.change
        ? msg("已填入目前密碼欄，新密碼欄未動。填好新密碼後自行送出。",
            "Filled the current-password field only; the new-password fields were left untouched.")
        : msg("已填入，請核對後自行送出。", "Filled. Check the fields, then submit yourself.");
      setTimeout(() => window.close(), result.change ? 2500 : 700);
      return;
    }
    if (result.outcome === "noUsername") {
      status.textContent = msg("所選紀錄沒有帳號，未填入。", "The chosen record has no username, so nothing was filled.");
      return;
    }
    if (result.outcome === "formChanged") {
      status.textContent = msg("表單已變更，未填入。", "The form changed, so nothing was filled.");
      return;
    }
    status.textContent = msg("無法填入。請確認 ArgoVault 已連接瀏覽器，且此網站已啟用。",
      "Could not fill. Make sure ArgoVault is connected to the browser and this site is enabled.");
  };
  const startFill = async () => {
    begin();
    lastAction = "fill";
    framePrompt = false;
    disableAll();
    status.textContent = msg("正在確認登入表單…", "Checking the sign-in form…");
    try {
      const result = await ArgoVaultActions.fill(tab, preferredFrameId, {
        onStage: (stage, info) => {
          if (stage !== "waiting") return;
          status.textContent = info.frameOrigin === origin
            ? msg("請在 ArgoVault 解鎖並選擇紀錄…", "Unlock ArgoVault and choose a record…")
            : msg("登入表單在 " + info.frameOrigin + " 的嵌入頁框內（目前網站 " + origin + "）。請在 ArgoVault 解鎖並選擇紀錄，紀錄以頁框網站比對…",
                "The sign-in form is in an embedded frame from " + info.frameOrigin + " (current site " + origin + "). Unlock ArgoVault and choose a record; records are matched against the frame site…");
        },
        onUsername: rememberUsername
      });
      showFillOutcome(result);
    } catch {
      status.textContent = msg("無法填入。請確認 ArgoVault 已連接瀏覽器，且此網站已啟用。",
        "Could not fill. Make sure ArgoVault is connected to the browser and this site is enabled.");
    } finally {
      render();
      end();
    }
  };
  fillButton.onclick = startFill;

  // Manual save itself lives in actions.js, shared with the right-click
  // entry that runs it in the worker without a popup: on an enabled
  // site the current form is captured only on this explicit action and
  // handed to the app's save dialog; when the page has no capturable
  // password field, or the site is not enabled, nothing is read from
  // the page and the same dialog opens with the top origin and blank
  // fields. The generated-password retry stays here, since that
  // password exists only in this window's memory. The outcome mapping
  // also renders a fallback notice from a right-click save.
  const showSaveOutcome = result => {
    if (result.outcome === "needEnable") { showFramePrompt(result.sites, startSave); return; }
    if (result.outcome === "ambiguous") { status.textContent = ambiguousMessage(); return; }
    if (result.outcome === "changed") {
      status.textContent = msg("分頁或網站授權已變更，未儲存。", "The tab or site permission changed, so nothing was saved.");
      return;
    }
    if (result.outcome === "formChanged") {
      status.textContent = msg("表單已變更，未儲存。請重新開啟此選單再試。",
        "The form changed, so nothing was saved. Reopen this menu and try again.");
      return;
    }
    if (result.outcome === "tooLarge") {
      status.textContent = msg("無法儲存此表單內容。", "This form cannot be saved.");
      return;
    }
    if (result.outcome === "waiting") {
      status.textContent = msg("正在等待 ArgoVault…若看不到儲存對話框，它可能在瀏覽器後面：請點 ArgoVault 圖示把視窗叫到前景，再確認儲存。",
        "Waiting for ArgoVault… If you cannot see the save dialog, it may be behind the browser: click the ArgoVault icon to bring its window forward, then confirm saving.");
      return;
    }
    if (result.outcome === "savedNotFocused") {
      status.textContent = msg("儲存對話框已在 ArgoVault 開啟，但視窗未取得焦點、可能在瀏覽器後面。請點 ArgoVault 圖示把視窗叫到前景，核對網站與帳號後確認儲存。",
        "The save dialog is open in ArgoVault, but its window did not get focus and may be behind the browser. Click the ArgoVault icon to bring it forward, check the site and username, then confirm saving.");
      return;
    }
    const failure = nativeFailureText(result.outcome);
    if (failure) { status.textContent = failure; return; }
    if (result.outcome === "saved") {
      status.textContent = result.hasPassword
        ? msg("已交給 ArgoVault，請在 App 核對網站與帳號後確認儲存。", "Sent to ArgoVault. Check the site and username in the app, then confirm saving.")
        : result.enabled
          ? msg("此頁沒有可帶入的密碼，已開啟 App 對話框，請自行填入帳號與密碼後確認儲存。",
              "No password could be read from this page. The app dialog is open; type the username and password there, then confirm saving.")
          : msg("此網站未啟用，未讀取頁面。已開啟 App 對話框，請自行填入帳號與密碼後確認儲存。",
              "This site is not enabled and nothing was read from the page. The app dialog is open; type the username and password there, then confirm saving.");
      setTimeout(() => window.close(), 700);
      return;
    }
    status.textContent = msg("無法儲存。請確認 ArgoVault 已連接瀏覽器。",
      "Could not save. Make sure ArgoVault is connected to the browser.");
  };
  const startSave = async () => {
    begin();
    lastAction = "save";
    framePrompt = false;
    disableAll();
    try {
      if (pendingGenerated) {
        status.textContent = msg("正在把已填入的亂數密碼交給 ArgoVault…", "Sending the generated password to ArgoVault…");
        if (!await tabSameOrigin()) {
          status.textContent = msg("分頁已變更，未儲存。亂數密碼仍在原表單，請勿送出表單，先回到原分頁再重試儲存。",
            "The tab changed, so nothing was saved. The generated password is still in the original form; do not submit it, return to that tab and retry saving.");
          return;
        }
        const retry = await nativeRequest(
          { kind: "save", url: pendingGenerated.url,
            ...(pendingGenerated.topUrl ? { topUrl: pendingGenerated.topUrl } : {}),
            user: pendingGenerated.user, password: pendingGenerated.password, generated: true },
          30000).catch(() => null);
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
      const result = await ArgoVaultActions.save(tab, preferredFrameId,
        { onUsername: rememberUsername });
      showSaveOutcome(result);
    } catch {
      status.textContent = msg("無法儲存。請確認 ArgoVault 已連接瀏覽器。",
        "Could not save. Make sure ArgoVault is connected to the browser.");
    } finally {
      render();
      end();
    }
  };
  saveButton.onclick = startSave;

  // Generated password for registration / change-password forms, in the
  // top frame or an enabled embedded frame. The app confirms both sites
  // and generates with its own generator settings (length); the extension
  // fills the new-password and confirmation fields with the same value,
  // never touches a current-password field, never submits the form, and
  // then opens the manual-save dialog so the new password is stored
  // before the user submits.
  const startGenerate = async () => {
    begin();
    lastAction = "generate";
    framePrompt = false;
    disableAll();
    status.textContent = msg("正在確認註冊／變更密碼表單…", "Checking the registration / change-password form…");
    try {
      if (!enabled || !await stillEnabled()) {
        status.textContent = msg("此網站未啟用儲存與填入，未填入亂數密碼。請先啟用此網站，再生成。",
          "Save and fill are not enabled for this site, so no generated password was filled. Enable this site first, then generate.");
        return;
      }
      const picked = await chooseInspected("inspectGenerate");
      if (picked.needEnable?.length) { showFramePrompt(picked.needEnable, startGenerate); return; }
      if (picked.ambiguous) { overwriteArmed = ""; status.textContent = ambiguousMessage(); return; }
      const chosen = picked.chosen;
      if (!chosen) {
        overwriteArmed = "";
        status.textContent = picked.entries.some(entry => entry.result.reason === "current")
          ? msg("這是一般登入表單（目前密碼欄），不會填入亂數密碼。請在註冊或變更密碼頁面使用；變更密碼時只填新密碼與確認欄，不會動目前密碼欄。",
              "This is a sign-in form (current-password field), so no generated password will be filled. Use this on a registration or change-password page; on a change-password form only the new and confirmation fields are filled, never the current password.")
          : picked.entries.some(entry => entry.result.reason === "single")
          ? msg("只有一個未標示的密碼欄，無法判定是登入還是註冊，未填入亂數密碼。請在註冊或變更密碼頁面使用；若確定是新密碼欄，先點一下該欄再重試。",
              "There is a single unmarked password field, so ArgoVault cannot tell sign-in from registration and filled nothing. Use this on a registration or change-password page; if this is certainly a new-password field, click it first, then retry.")
          : picked.entries.some(entry => entry.result.reason === "ambiguous")
          ? ambiguousMessage()
          : msg("此頁不是可辨識的註冊／變更密碼表單，未填入。請確認有標示為新密碼的欄位（可加確認欄），或恰有兩個密碼欄；表單在嵌入頁框內時，先點一下新密碼欄再重試。",
              "This is not a recognisable registration / change-password form, so nothing was filled. Make sure there is a field marked as a new password (with an optional confirmation field), or exactly two password fields. If the form is in an embedded frame, click the new-password field first, then retry.");
        return;
      }
      const inspected = chosen.inspected;
      const armedKey = chosen.frameId + " " + chosen.origin + " " + inspected.count;
      if (inspected.hasValue && overwriteArmed !== armedKey) {
        overwriteArmed = armedKey;
        status.textContent = msg("新密碼欄已有內容。再按一次「填入亂數密碼」將覆寫新密碼與確認欄；目前密碼欄不會被更動。",
          "The new-password field already has content. Press “Fill a generated password” again to overwrite the new and confirmation fields; the current password field will not be changed.");
        return;
      }
      overwriteArmed = "";
      status.textContent = chosen.origin === origin
        ? msg("請在 ArgoVault 核對網站並確認生成…", "Check the site in ArgoVault and confirm generating…")
        : msg("表單在 " + chosen.origin + " 的嵌入頁框內（目前網站 " + origin + "）。請在 ArgoVault 核對兩個網站並確認生成…",
            "The form is in an embedded frame from " + chosen.origin + " (current site " + origin + "). Check both sites in ArgoVault and confirm generating…");
      const started = Date.now();
      let nativeError = null;
      const result = await nativeRequest(
        { kind: "generate", url: chosen.origin, ...topUrlFor(chosen), ackStage: true },
        100000, () => {
          status.textContent = msg("正在等待 ArgoVault…若看不到 App 對話框，它可能在瀏覽器後面：請點 ArgoVault 圖示把視窗叫到前景，再核對網站並確認生成。",
            "Waiting for ArgoVault… If you cannot see the app dialog, it may be behind the browser: click the ArgoVault icon to bring its window forward, then check the site and confirm generating.");
        }).catch(error => { nativeError = error; return null; });
      if (!result?.ok) {
        status.textContent = nativeFailureText(
          ArgoVaultActions.nativeOutcome(nativeError, result)) +
          msg("表單內容未更動。", " The form was not changed.");
        return;
      }
      if (result.url !== chosen.origin || typeof result.password !== "string" ||
          result.password.length < 12 || result.password.length > 64 ||
          Date.now() - started > 95000) {
        status.textContent = nativeFailureText("invalidReply") +
          msg("表單內容未更動。", " The form was not changed.");
        return;
      }
      if (!await stillEnabled(chosen.origin)) {
        status.textContent = msg("分頁或網站授權已變更，未填入，亂數密碼未儲存。", "The tab or site permission changed, so nothing was filled and the generated password was not saved.");
        return;
      }
      const filled = await pageCall("generate", chosen, "", result.password);
      if (!filled?.ok || filled.count !== inspected.count) {
        status.textContent = msg("表單已變更，未填入，亂數密碼未儲存。請重新生成。",
          "The form changed, so nothing was filled and the generated password was not saved. Generate again.");
        return;
      }
      rememberUsername(filled.user);
      pendingGenerated = { user: typeof filled.user === "string" ? filled.user : "",
        password: result.password, url: chosen.origin,
        topUrl: chosen.origin === origin ? "" : origin };
      const saved = await nativeRequest(
        { kind: "save", url: pendingGenerated.url,
          ...(pendingGenerated.topUrl ? { topUrl: pendingGenerated.topUrl } : {}),
          user: pendingGenerated.user, password: pendingGenerated.password, generated: true },
        30000).catch(() => null);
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
      end();
    }
  };
  generateButton.onclick = startGenerate;


  // Copy a de-identified description of the form structure and scoring
  // to the clipboard, for pasting into a bug report when recognition
  // fails. Only frames of enabled origins are inspected; an embedded
  // frame that is not enabled is listed by origin with enabled=false
  // and its contents are never read. The export is whitelist-rebuilt
  // and re-masked in buildStructureExport, contains no field values,
  // path, query or fragment, and goes nowhere but the clipboard: no
  // upload, no vault write, no new permission. Any failure copies
  // nothing rather than a partial export.
  const startStructure = async () => {
    begin();
    framePrompt = false;
    disableAll();
    status.textContent = msg("正在整理表單結構…", "Collecting the form structure…");
    try {
      if (!enabled || !await stillEnabled()) {
        status.textContent = msg("此網站未啟用儲存與填入，未讀取頁面，也未複製任何內容。請先啟用此網站，再複製表單結構。",
          "Save and fill are not enabled for this site, so nothing was read or copied. Enable this site first, then copy the form structure.");
        return;
      }
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        func: ArgoVaultFill.page,
        args: ["structure", null, "", "",
          { action: lastAction, knownUsernames: [...knownUsernames] }]
      });
      if (!await stillEnabled()) {
        status.textContent = msg("分頁或網站授權已變更，未複製任何內容。",
          "The tab or site permission changed, so nothing was copied.");
        return;
      }
      const inspectedFrames = [];
      const embeddedByOrigin = new Map();
      for (const entry of results || []) {
        const structure = entry?.result?.structure;
        if (!structure || entry.result.frameOrigin !== structure.origin) continue;
        if (!await isEnabled(structure.origin)) continue;
        inspectedFrames.push({ frameId: entry.frameId, enabled: true, structure });
      }
      if (!inspectedFrames.some(frame => frame.structure.origin === origin))
        throw new Error("top-frame");
      for (const frame of inspectedFrames) {
        for (const embedded of frame.structure.embeddedFrames || []) {
          if (embeddedByOrigin.has(embedded.origin)) continue;
          embeddedByOrigin.set(embedded.origin, {
            ...embedded,
            enabled: await isEnabled(embedded.origin),
            inspected: inspectedFrames
              .some(item => item.structure.origin === embedded.origin)
          });
        }
      }
      const exported = ArgoVaultFill.buildStructureExport({
        origin, action: lastAction,
        extensionVersion: chrome.runtime.getManifest().version,
        knownUsernames: [...knownUsernames],
        inspectedFrames,
        embeddedFrames: [...embeddedByOrigin.values()]
      });
      const text = JSON.stringify(exported, null, 2);
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const area = document.createElement("textarea");
        area.value = text;
        document.body.append(area);
        area.select();
        const copied = document.execCommand("copy");
        area.remove();
        if (!copied) throw new Error("clipboard");
      }
      status.textContent = msg("已複製去識別化表單結構（不含欄位值、路徑與查詢字串）。貼出前請再看一次內容；未啟用的嵌入頁框只列來源，未讀取其內容。",
        "Copied the de-identified form structure (no field values, path or query). Review it before pasting; embedded frames that are not enabled are listed by origin only and were not read.");
    } catch {
      status.textContent = msg("無法複製表單結構，未複製任何內容。請重新載入網站後再試。",
        "Could not copy the form structure; nothing was copied. Reload the site and try again.");
    } finally {
      render();
      end();
    }
  };
  structureButton.onclick = startStructure;

  button.onclick = async () => {
    begin();
    framePrompt = false;
    disableAll();
    try {
      if (enabled) {
        await chrome.storage.local.remove(origin);
        await chrome.scripting.unregisterContentScripts({ ids: [id] }).catch(() => {});
        const others = Object.keys(await chrome.storage.local.get(null));
        if (!others.some(key => new URL(key).hostname === url.hostname)) await chrome.permissions.remove({ origins: [pattern] });
        enabled = false;
      } else {
        if (!await enableOrigin(origin)) {
          status.textContent = msg("尚未授權此網站。", "Site permission was not granted.");
          return;
        }
        enabled = true;
      }
      status.textContent = enabled ? msg("可在此網站儲存與填入登入資料。", "You can now save and fill logins on this site.") : "";
    } catch {
      status.textContent = msg("請重新載入網站，再開啟此選單確認設定。", "Reload the site and reopen this menu to check the setting.");
    } finally { render(); end(); }
  };

  // Icon click goes straight to filling on enabled sites; the right-click
  // site-settings menu (menu=1) and not-yet-enabled sites wait for a click.
  // Right-click fill and save run in the worker without this window; it
  // opens only as a fallback carrying a one-time notice (notice=...) with
  // the outcome to explain -- enable prompt, refusal reason, or app
  // error -- and never re-runs the action on its own. If the notice is
  // gone (worker restarted), say so and leave the buttons available
  // rather than failing silently. The save menu mode (save=1) starts a
  // manual save right away. The right-click generate menu (generate=1)
  // starts generating on enabled sites only. The page submenu structure
  // entry (structure=1) copies the de-identified form structure on
  // enabled sites only; elsewhere it reads nothing.
  if (params.get("notice")) {
    lastAction = "fill";
    const notice = await chrome.runtime.sendMessage(
      { type: "notice", id: params.get("notice") }).catch(() => null);
    if (notice?.action === "save") { lastAction = "save"; showSaveOutcome(notice); }
    else if (notice?.action === "fill") showFillOutcome(notice);
    if (notice?.outcome === "waiting") {
      // The direct action is still running in the worker; poll for its
      // final outcome and replace the waiting text with the real result
      // (success closes this window via the outcome mapping).
      const poll = setInterval(async () => {
        const final = await chrome.runtime.sendMessage(
          { type: "direct-result", id: params.get("notice") }).catch(() => null);
        if (!final) return;
        clearInterval(poll);
        if (final.action === "save") showSaveOutcome(final);
        else showFillOutcome(final);
      }, 1000);
      setTimeout(() => clearInterval(poll), 120000);
    }
    else status.textContent = msg("剛才的操作未完成，請確認 ArgoVault 已連接瀏覽器後，再按一次填入或儲存。",
      "The previous action did not finish. Make sure ArgoVault is connected to the browser, then press fill or save again.");
    render();
  }
  else if (params.get("save") === "1") startSave();
  else if (params.get("structure") === "1") {
    if (enabled) startStructure();
    else status.textContent = msg("此網站未啟用儲存與填入，未讀取頁面，也未複製任何內容。請先啟用此網站，再複製表單結構。",
      "Save and fill are not enabled for this site, so nothing was read or copied. Enable this site first, then copy the form structure.");
  }
  else if (params.get("generate") === "1") {
    if (enabled) startGenerate();
    else status.textContent = msg("此網站未啟用儲存與填入，未填入亂數密碼。請先啟用此網站，再生成。",
      "Save and fill are not enabled for this site, so no generated password was filled. Enable this site first, then generate.");
  }
  else if (enabled && params.get("menu") !== "1") startFill();
  end();
})().catch(() => {
  el("status").textContent = msg("無法讀取目前分頁。", "Could not read this tab.");
  blurGuard.busy = 0;
  checkBlur();
});
