// Window-type popup: losing focus closes it (the worker tracks focus
// via windows.onFocusChanged; see ui.js), which is the same as
// cancelling -- the claimed login is cleared on pagehide and nothing is
// saved. The pending capture was already removed from the worker when
// claimed, so closing cannot make it pop up again. While the save
// handoff is in flight the window stays, then closes if focus is gone.
const blurGuard = { busy: 1 };
const checkBlur = autoCloseOnBlur(() => ({ busy: blurGuard.busy > 0, hold: false }));
(async () => {
  el("title").textContent = msg("儲存到 ArgoVault？","Save to ArgoVault?");
  const button = el("action"), status = el("status");
  button.textContent = msg("開啟 ArgoVault","Open ArgoVault");
  el("cancel").textContent = msg("取消","Cancel");
  el("cancel").onclick = () => window.close();
  let login = await chrome.runtime.sendMessage({type:"claim",id:location.hash.slice(1)});
  function clear() { login = null; button.disabled = true; }
  function expired() { clear(); status.textContent = msg("請求已過期，請重新提交登入表單。","Request expired. Submit the login form again."); checkBlur(); }
  if (!login || Date.now() >= login.expires) { expired(); blurGuard.busy = 0; checkBlur(); return; }
  const deadline = login.expires;
  setTimeout(expired, deadline - Date.now());
  addEventListener("pagehide", clear, {once:true});
  el("source").textContent = login.topUrl
    ? msg(login.url + "（嵌入於 " + login.topUrl + "）", login.url + " (embedded in " + login.topUrl + ")")
    : login.url;
  el("user").textContent = login.user;
  button.disabled = false;
  blurGuard.busy = 0;
  checkBlur();
  button.onclick = async () => {
    blurGuard.busy++;
    checkBlur();
    if (!login || Date.now() >= deadline) { expired(); blurGuard.busy--; checkBlur(); return; }
    button.disabled = true;
    try {
      const {url,user,password,topUrl} = login;
      const siteEnabled = async site =>
        (await chrome.storage.local.get(site))[site] &&
        await chrome.permissions.contains({origins:["https://"+new URL(site).hostname+"/*"]});
      if (!await siteEnabled(url) || (login.topUrl && !await siteEnabled(login.topUrl))) return expired();
      if (!login || Date.now() >= deadline) return expired();
      const result = await chrome.runtime.sendNativeMessage("com.havelight.argovault", {kind:"save",url,...(topUrl?{topUrl}:{}),user,password});
      if (!result?.ok) {
        // The app now says why: busy, dialog not presented, or no
        // connection. A presented-but-unfocused dialog still counts as
        // handed over; the user brings ArgoVault forward to confirm.
        const reason = result?.reason;
        status.textContent = reason === "busy"
          ? msg("上一個 ArgoVault 請求仍在進行，請先在 App 完成或取消它，再重試。","A previous ArgoVault request is still in progress. Finish or cancel it in the app first, then retry.")
          : reason === "notPresented"
          ? msg("ArgoVault 對話框未能呈現。請點 ArgoVault 圖示把視窗叫到前景（對話框可能已在等待），或重新提交表單。","The ArgoVault dialog could not be presented. Click the ArgoVault icon to bring its window forward (the dialog may already be waiting), or submit the form again.")
          : msg("無法交給 App。請在 ArgoVault 設定中連接 Chrome／Edge 後重試。","Could not reach the app. Connect Chrome / Edge in ArgoVault settings, then retry.");
        button.disabled = false;
        return;
      }
      clear(); window.close();
    } catch {
      if (!login) return;
      status.textContent = msg("無法交給 App。請在 ArgoVault 設定中連接 Chrome／Edge 後重試。","Could not reach the app. Connect Chrome / Edge in ArgoVault settings, then retry.");
      button.disabled = false;
    } finally {
      blurGuard.busy--;
      checkBlur();
    }
  };
})().catch(() => {
  el("status").textContent = msg("請重新提交登入表單。","Submit the login form again.");
  blurGuard.busy = 0;
  checkBlur();
});
