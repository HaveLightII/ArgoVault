const chinese = chrome.i18n.getUILanguage().startsWith("zh");
document.documentElement.lang = chinese ? "zh-Hant" : "en";
const msg = (zh, en) => chinese ? zh : en;
const el = id => document.getElementById(id);
// These pages run in windows.create popup windows, which Chrome does not
// close on focus loss the way it closes the toolbar action popup, so
// repeated opens would pile up in the background. Close on blur instead,
// but never while an operation is in flight (focus legitimately moves to
// the app or a permission dialog then): the caller reports busy state,
// and the returned check runs when an operation finishes, closing the
// window then if focus never came back. A short grace period after
// opening absorbs the focus churn of window creation; a blur inside it
// is rechecked when the grace ends rather than dropped.
function autoCloseOnBlur(isBusy) {
  const opened = Date.now();
  let blurred = false;
  const check = () => {
    if (blurred && !isBusy() && !document.hasFocus()) window.close();
  };
  addEventListener("blur", () => {
    blurred = true;
    setTimeout(check, Math.max(0, 500 - (Date.now() - opened)));
  });
  addEventListener("focus", () => { blurred = false; });
  return check;
}
