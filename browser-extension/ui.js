const chinese = chrome.i18n.getUILanguage().startsWith("zh");
document.documentElement.lang = chinese ? "zh-Hant" : "en";
const msg = (zh, en) => chinese ? zh : en;
const el = id => document.getElementById(id);
// These pages run in windows.create popup windows, which Chrome does not
// close on focus loss the way it closes the toolbar action popup, so
// repeated opens would pile up in the background. The primary detector
// is the background worker's chrome.windows.onFocusChanged: this window
// registers itself over a port and reports its busy/hold state, and the
// worker closes the window when focus moves elsewhere while it is idle.
// (The earlier blur-only version did not fire reliably under Chrome on
// GNOME Wayland -- the window stayed open after clicking the page or
// another app -- so blur is kept only as an auxiliary path and nothing
// depends on it or on document.hasFocus().) Busy means an operation is
// in flight (waiting on the app or a permission dialog, when focus
// legitimately moves away); hold means a generated password still needs
// its save retried and exists only in this window's memory. The
// returned check reports the current state and runs the auxiliary blur
// check; callers invoke it whenever busy/hold changes, so finishing an
// operation after focus has gone closes the window then. A short grace
// period after opening absorbs the focus churn of window creation. If
// the worker restarts, the port disconnects and this window reconnects
// and re-registers, so tracking is rebuilt without user action.
function autoCloseOnBlur(state) {
  const opened = Date.now();
  let blurred = false;
  // Only a window that actually held focus can lose it. Under GNOME
  // Wayland focus-stealing prevention this popup may never be focused
  // on creation; an early blur (or hasFocus() staying false) must not
  // close a window the user has not even touched yet.
  let everFocused = document.hasFocus();
  let port = null;
  let windowId;
  const report = () => {
    if (!port || !Number.isInteger(windowId)) return;
    const { busy, hold } = state();
    try {
      port.postMessage({ type: "window-state", windowId,
        busy: !!busy, hold: !!hold, focused: document.hasFocus() });
    } catch {}
  };
  const connect = () => {
    try {
      port = chrome.runtime.connect({ name: "argovault-window" });
    } catch { port = null; return; }
    port.onDisconnect.addListener(() => {
      port = null;
      setTimeout(connect, 250);
    });
    report();
  };
  chrome.windows.getCurrent().then(current => {
    windowId = current?.id;
    connect();
  }).catch(() => {});
  const check = () => {
    report();
    if (everFocused && blurred && !state().busy && !state().hold &&
        !document.hasFocus())
      window.close();
  };
  addEventListener("blur", () => {
    blurred = true;
    setTimeout(check, Math.max(0, 500 - (Date.now() - opened)));
  });
  addEventListener("focus", () => { everFocused = true; blurred = false; });
  return check;
}
