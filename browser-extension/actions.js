// Fill and manual-save logic shared by the background service worker and
// the popup window, so the right-click entries can run without a popup
// while the toolbar icon and the popup buttons keep the exact same
// checks. Nothing here touches the DOM of an extension page: outcomes are
// reported as codes and the caller decides what to show. The popup maps
// them to status text; the worker opens the popup as a fallback carrying
// the outcome whenever the user has to see or decide something (site or
// frame not enabled, form not recognised, app unreachable), so a
// right-click action never fails silently.
//
// Security invariants are the ones the popup always enforced: the top
// site (and the frame site, for an embedded form) must be enabled per
// site before anything is read, the right-clicked frame is only a
// preference inside the scored frame choice, the chosen frame is filled
// or captured through a targeted injection that re-checks its origin,
// the app's one-time reply must name the chosen origin and arrive inside
// its window, the tab and enablement are re-checked after the app
// replies, and nothing is ever submitted. A site that is not enabled is
// never read: manual save then opens the app dialog blank with only the
// origin, exactly as before.
globalThis.ArgoVaultActions = (() => {
  const patternFor = site => "https://" + new URL(site).hostname + "/*";
  const isEnabled = async site =>
    (await chrome.storage.local.get(site))[site] === true &&
    await chrome.permissions.contains({ origins: [patternFor(site)] });

  // One request to the app over a long-lived native-messaging port. The
  // host reads one frame, replies once and exits, so the port stays open
  // exactly while the worker is waiting -- including the up-to-90-second
  // record choice -- which keeps the service worker alive for the whole
  // wait; a periodic cheap API call also resets the worker idle timer as
  // a second line of defence. The reply is one-time: the first message
  // settles the request and the port is disconnected, and a disconnect
  // or timeout before any reply is a failure the caller must surface.
  // Map a native failure or a denied reply to a specific outcome, so
  // the user is told exactly which of cancelled / busy / expired /
  // not presented / timed out / not connected happened. The merged
  // "may have been cancelled or timed out, or may not be connected"
  // message (1.2.10 field report) hid which layer failed.
  const nativeOutcome = (error, result) => {
    if (error) {
      if (error.message === "native-timeout") return "timeout";
      if (error.message === "native-not-found") return "notConnected";
      return "disconnected";
    }
    const reason = result?.reason;
    if (["busy", "cancelled", "expired", "notPresented", "notConnected"].includes(reason))
      return reason;
    return "cancelled";
  };

  function nativeRequest(message, timeoutMs, onWaiting) {
    return new Promise((resolve, reject) => {
      let settled = false;
      let port;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearInterval(keepAlive);
        try { port?.disconnect(); } catch {}
        fn(value);
      };
      const timer = setTimeout(() => finish(reject, new Error("native-timeout")), timeoutMs);
      const keepAlive = setInterval(() => {
        try { chrome.runtime.getPlatformInfo(() => {}); } catch {}
      }, 20000);
      try {
        port = chrome.runtime.connectNative("com.havelight.argovault");
      } catch (error) {
        finish(reject, error);
        return;
      }
      port.onMessage.addListener(reply => {
        // Interim frame from the host: the app has not answered yet
        // (dialog behind the browser, or the user has not chosen).
        // Surface it without settling; the final reply still decides.
        if (reply?.stage === "waiting") { onWaiting?.(); return; }
        finish(resolve, reply);
      });
      // The host writes its one reply and exits at once; if the
      // disconnect is delivered before that reply, rejecting here would
      // turn a successful save/fill into a spurious failure. Give a
      // queued reply a brief chance to arrive first.
      port.onDisconnect.addListener(() => {
        const detail = chrome.runtime.lastError?.message || "";
        const code = /not found|no such native/i.test(detail)
          ? "native-not-found" : "native-disconnected";
        setTimeout(() => finish(reject, new Error(code)), 300);
      });
      try {
        port.postMessage(message);
      } catch (error) {
        finish(reject, error);
      }
    });
  }

  const tabOrigin = tab => {
    try {
      const url = new URL(tab?.url);
      return url.protocol === "https:" ? url.origin : null;
    } catch { return null; }
  };

  // The tab object handed to a context-menu click may carry no URL
  // (no tabs permission; host permission is per enabled site). Resolve
  // it through tabs.get, where the enabled site's host permission (or
  // the activeTab grant from the click) exposes the URL, instead of
  // misreporting an enabled HTTPS page as notHttps.
  async function resolveTab(tab) {
    if (tabOrigin(tab) || !Number.isInteger(tab?.id)) return tab;
    return await chrome.tabs.get(tab.id).catch(() => tab);
  }

  async function tabSameOrigin(tab, origin) {
    const current = await chrome.tabs.get(tab.id).catch(() => null);
    return !!current && tabOrigin(current) === origin;
  }

  async function stillEnabled(tab, origin, site = origin) {
    return await tabSameOrigin(tab, origin) && await isEnabled(origin) &&
      (site === origin || await isEnabled(site));
  }

  // Inspect every frame the extension may access. Frames of origins that
  // are not enabled are skipped by Chrome (activeTab does not reach
  // cross-origin subframes); the parent frame reports large embedded
  // frames so the user can be asked to enable that origin first.
  // Inspection carries no field values.
  async function inspectAll(tabId, mode, preferredFrameId) {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        func: ArgoVaultFill.page,
        args: [mode, null, "", ""]
      });
      return (results || []).filter(entry => entry && entry.result);
    } catch {
      // One inaccessible frame must not fail the whole inspection in
      // the worker: retry the right-clicked frame and the top frame
      // individually and keep whatever answered. Enablement and
      // scoring checks downstream are unchanged.
      const frameIds = [...new Set(
        [preferredFrameId, 0].filter(id => Number.isInteger(id) && id >= 0))];
      const entries = [];
      for (const frameId of frameIds) {
        const results = await chrome.scripting.executeScript({
          target: { tabId, frameIds: [frameId] },
          func: ArgoVaultFill.page,
          args: [mode, null, "", ""]
        }).catch(() => null);
        for (const entry of results || [])
          if (entry && entry.result) entries.push(entry);
      }
      if (!entries.length) throw new Error("inspect-failed");
      return entries;
    }
  }

  async function chooseInspected(tab, origin, mode, preferPassword = false, preferredFrameId) {
    const entries = await inspectAll(tab.id, mode, preferredFrameId);
    const sites = new Set([origin]);
    for (const entry of entries) {
      if (entry.result.frameOrigin) sites.add(entry.result.frameOrigin);
      for (const frameOrigin of entry.result.frames || []) sites.add(frameOrigin);
    }
    const enabledSites = [];
    for (const site of sites) if (await isEnabled(site)) enabledSites.push(site);
    return { ...ArgoVaultFill.chooseFrame(entries, origin, enabledSites, preferPassword, preferredFrameId), entries };
  }

  // Fill / capture / generate run only in the chosen frame, with its
  // origin checked again inside the frame.
  async function pageCall(tabId, mode, chosen, user = "", password = "") {
    const results = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [chosen.frameId] },
      func: ArgoVaultFill.page,
      args: [mode, chosen.origin, user, password]
    });
    const result = results?.[0]?.result;
    return result && result.frameOrigin === chosen.origin ? result : null;
  }

  const topUrlFor = (origin, chosen) =>
    chosen.origin === origin ? {} : { topUrl: origin };

  // Why recognition refused, taken from the top frame or the
  // highest-scoring frame, for the caller to explain.
  const refusalReason = entries => {
    const results = (entries || []).map(entry => entry.result).filter(Boolean);
    return (results.find(result => result.top) ||
      [...results].sort((a, b) => (b.score || 0) - (a.score || 0))[0])?.reason;
  };

  // Fill from the app. hooks.onStage("checking" | "waiting", info) lets
  // the popup show progress; the worker passes no hooks and only acts on
  // the outcome. hooks.onUsername(user) remembers the filled username in
  // the popup session for the structure export masking.
  async function fill(tab, preferredFrameId, hooks = {}) {
    tab = await resolveTab(tab);
    const origin = tabOrigin(tab);
    if (!origin) return { outcome: "notHttps" };
    try {
      if (!await stillEnabled(tab, origin)) return { outcome: "disabled", origin };
      hooks.onStage?.("checking", { origin });
      const picked = await chooseInspected(tab, origin, "inspect", false, preferredFrameId);
      if (picked.needEnable?.length)
        return { outcome: "needEnable", origin, sites: picked.needEnable };
      if (picked.ambiguous) return { outcome: "ambiguous", origin };
      const chosen = picked.chosen;
      if (!chosen)
        return { outcome: "form", origin, reason: refusalReason(picked.entries) };
      const inspected = chosen.inspected;
      hooks.onStage?.("waiting", { origin, frameOrigin: chosen.origin });
      const started = Date.now();
      let nativeError = null;
      const result = await nativeRequest(
        { kind: "fill", url: chosen.origin, ...topUrlFor(origin, chosen),
          step: inspected.kind, ackStage: true },
        100000, hooks.onWaiting).catch(error => { nativeError = error; return null; });
      if (!result?.ok)
        return { outcome: nativeOutcome(nativeError, result),
          origin, frameOrigin: chosen.origin };
      if (result.url !== chosen.origin || typeof result.user !== "string" ||
          typeof result.password !== "string" || !result.password ||
          result.user.length > 16384 || result.password.length > 32768 ||
          Date.now() - started > 95000)
        return { outcome: "invalidReply", origin, frameOrigin: chosen.origin };
      if (!await stillEnabled(tab, origin, chosen.origin))
        return { outcome: "changed", origin, frameOrigin: chosen.origin };
      hooks.onUsername?.(result.user);
      const filled = await pageCall(tab.id, "fill", chosen, result.user, result.password);
      if (filled?.ok && filled.kind === inspected.kind)
        return { outcome: "filled", origin, frameOrigin: chosen.origin,
          change: !!filled.change };
      return { outcome: filled?.reason === "user" ? "noUsername" : "formChanged",
        origin, frameOrigin: chosen.origin };
    } catch {
      return { outcome: "error", origin };
    }
  }

  // Manual save. On an enabled site the current form is captured only on
  // this explicit action and handed to the app's save dialog; when no
  // password field can be captured, or the site is not enabled, nothing
  // is read from the page and the same dialog opens with the top origin
  // and blank fields. The password is never stored by the extension.
  async function save(tab, preferredFrameId, hooks = {}) {
    tab = await resolveTab(tab);
    const origin = tabOrigin(tab);
    if (!origin) return { outcome: "notHttps" };
    try {
      const enabled = await isEnabled(origin);
      hooks.onStage?.("opening", { origin, enabled });
      let captured = null, saveSite = origin, saveTop = {};
      if (enabled) {
        if (!await stillEnabled(tab, origin)) return { outcome: "changed", origin };
        const picked = await chooseInspected(tab, origin, "inspectCapture", true, preferredFrameId)
          .catch(() => null);
        if (picked?.needEnable?.length)
          return { outcome: "needEnable", origin, sites: picked.needEnable };
        if (picked?.ambiguous) return { outcome: "ambiguous", origin };
        if (picked?.chosen) {
          captured = await pageCall(tab.id, "capture", picked.chosen).catch(() => null);
          if (!captured || (captured.reason && captured.reason !== "empty"))
            return { outcome: "formChanged", origin, frameOrigin: picked.chosen.origin };
          saveSite = picked.chosen.origin;
          saveTop = topUrlFor(origin, picked.chosen);
        }
        if (!await stillEnabled(tab, origin, saveSite))
          return { outcome: "changed", origin, frameOrigin: saveSite };
      } else if (!await tabSameOrigin(tab, origin)) {
        return { outcome: "changed", origin };
      }
      hooks.onUsername?.(captured?.user);
      const user = typeof captured?.user === "string" ? captured.user : "";
      const password = captured?.ok && typeof captured.password === "string" ? captured.password : "";
      if (user.length > 16384 || password.length > 32768)
        return { outcome: "tooLarge", origin, frameOrigin: saveSite };
      let nativeError = null;
      const result = await nativeRequest(
        { kind: "save", url: saveSite, ...saveTop, user, password, ackStage: true },
        30000, hooks.onWaiting).catch(error => { nativeError = error; return null; });
      if (!result?.ok)
        return { outcome: nativeOutcome(nativeError, result),
          origin, frameOrigin: saveSite, enabled };
      // The dialog is presented but the window never got focus (GNOME
      // focus-stealing prevention): say so instead of silent success.
      if (result.focused === false)
        return { outcome: "savedNotFocused", origin, frameOrigin: saveSite,
          enabled, hasPassword: !!password };
      return { outcome: "saved", origin, frameOrigin: saveSite, enabled,
        hasPassword: !!password };
    } catch {
      return { outcome: "error", origin };
    }
  }

  return { patternFor, isEnabled, nativeRequest, nativeOutcome, tabOrigin, tabSameOrigin,
    stillEnabled, inspectAll, chooseInspected, pageCall, topUrlFor,
    refusalReason, fill, save };
})();
