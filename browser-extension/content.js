// Installed only for hosts the user enabled, in every frame of that
// origin (allFrames), so a sign-in form embedded in another site is
// watched too. Match the exact origin as well (including the port); the
// background additionally requires the top site to be enabled.
//
// Submit capture uses the same cues as the scored recognition in fill.js,
// in miniature: a single edited password field is a sign-in (or a lone
// registration field); an edited pair holding the same value is a
// registration; current + new + confirmation with the new pair equal is a
// password change and captures the new password. One-time-code and
// captcha fields are never captured, and the username is the best-scoring
// account-like field before the password, never a search box. Fields
// inside open shadow roots are found through the event's composed path.
(() => {
  if (globalThis.argoVaultWatching) return;
  globalThis.argoVaultWatching = true;
  const origin = location.origin;
  let enabled = false;
  chrome.storage.local.get(origin).then(state => { enabled = state[origin] === true; });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[origin]) enabled = changes[origin].newValue === true;
  });

  const edited = new WeakSet();
  const realTarget = event => event.composedPath?.()[0] || event.target;
  document.addEventListener("input", event => {
    const target = realTarget(event);
    if (enabled && event.isTrusted && target instanceof HTMLInputElement && target.type === "password") {
      edited.add(target);
    }
  }, true);
  const textOf = field => [field.getAttribute?.("aria-label"), field.placeholder,
    field.name, field.id, field.title,
    ...(field.labels ? [...field.labels].map(label => label.textContent) : [])]
    .filter(Boolean).join(" ");
  const tokens = field => String(field.autocomplete || "").toLowerCase().split(/\s+/);
  // 驗證碼（密碼） role labels on password fields are the account password
  // (see fill.js); normalize them before the one-time-code check.
  const roleText = field => {
    const text = textOf(field);
    return field.type === "password" &&
      /(?:原|目前|現有|舊|新|再次輸入|確認|重複輸入)\s*(?:驗證碼\s*[（(]\s*密碼\s*[）)]|密碼\s*[（(]\s*驗證碼\s*[）)])/.test(text)
      ? text.replace(/驗證碼\s*[（(]\s*密碼\s*[）)]|密碼\s*[（(]\s*驗證碼\s*[）)]/g, "密碼")
      : text;
  };
  const isOtp = field => tokens(field).includes("one-time-code") ||
    /one[ _-]?time|otp|totp|2fa|驗證碼|認證碼|動態密碼|captcha/i.test(roleText(field));
  const collectInputs = form => {
    const found = [], seen = new Set();
    const walk = node => {
      for (const field of node.querySelectorAll?.("input") || []) {
        if (!seen.has(field)) { seen.add(field); found.push(field); }
      }
      for (const child of node.querySelectorAll?.("*") || [])
        if (child.shadowRoot) walk(child.shadowRoot);
    };
    walk(form);
    return found;
  };
  document.addEventListener("submit", event => {
    if (!enabled || !event.isTrusted) return;
    const form = event.composedPath?.().find(node => node instanceof HTMLFormElement) ||
      (event.target instanceof HTMLFormElement ? event.target : null);
    if (!form) return;
    const fields = collectInputs(form).filter(field =>
      field instanceof HTMLInputElement && !field.disabled && field.getClientRects().length);
    const passwords = fields.filter(field => field.type === "password" && !isOtp(field));
    const currentLike = field => tokens(field).includes("current-password") ||
      /目前|現有|舊密碼|原密碼|current|old[ _-]?password/i.test(roleText(field));
    const newLike = field => tokens(field).includes("new-password") ||
      /新密碼|確認密碼|再次輸入|new[ _-]?password|confirm/i.test(roleText(field));
    let target = null;
    if (passwords.length === 1) {
      target = passwords[0];
    } else if (passwords.length === 2 && passwords[0].value &&
        passwords[0].value === passwords[1].value &&
        !currentLike(passwords[0]) && !currentLike(passwords[1])) {
      target = passwords[0];
    } else if (passwords.length === 3 && passwords[1].value &&
        passwords[1].value === passwords[2].value &&
        (currentLike(passwords[0]) || newLike(passwords[1]) || newLike(passwords[2]))) {
      target = passwords[1];
    }
    if (!target || !edited.has(target) || !target.value) return;
    edited.delete(target);
    const userScore = field => {
      if (!["email", "text", "tel"].includes(field.type)) return -999;
      const text = textOf(field);
      let score = field.type === "email" ? 25 : 8;
      if (tokens(field).includes("username")) score += 55;
      else if (tokens(field).includes("email")) score += 45;
      if (/user[ _-]?name|account|login|member|e-?mail|phone|帳號|會員|信箱|手機/i.test(text)) score += 35;
      if (/search|query|keyword|搜尋|搜索|查詢|關鍵字|captcha|驗證碼|newsletter|subscribe|訂閱|電子報/i.test(text)) score -= 110;
      if (/(?:新|再次輸入|確認|變更).{0,4}(?:電子信箱|信箱|e-?mail)/i.test(text)) score -= 80;
      const distance = fields.indexOf(passwords[0]) - fields.indexOf(field);
      if (distance > 0) score += Math.max(0, 18 - distance * 4);
      else score -= 18;
      return score;
    };
    const username = fields.filter(field => userScore(field) >= 35)
      .sort((a, b) => userScore(b) - userScore(a))[0];
    chrome.runtime.sendMessage({type:"submit", user:username?.value || "", password:target.value}).catch(() => {});
  }, true);
})();
