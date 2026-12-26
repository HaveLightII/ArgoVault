// Shared by the popup and tests. page is serialized into every frame the
// extension may access by chrome.scripting.executeScript, so it must not
// close over popup state and must stay a function expression: object method
// shorthand does not survive Function.prototype.toString serialization as a
// callable expression. Inspection passes origin=null and each frame reports
// its own origin; filling, capture and generation pass the chosen frame's
// origin and run only in that frame (frameIds), where the origin is checked
// again before anything is read or written.
//
// Form recognition is scored, not a checklist (the approach mainstream
// password managers document: autocomplete tokens are the strongest signal,
// then field type, name/id, labels, placeholders, form structure and field
// order; 1Password's compatible-website-design guide lists the same cues,
// and Bitwarden's open-source qualification service combines type,
// autocomplete, keyword lists and page context, excluding search, captcha
// and one-time-code fields). Every visible field earns points for each role
// (username, current password, new password, one-time code) from those
// cues plus visibility, coverage, focus and proximity to the password
// anchor. Competing readings of the page (sign-in, registration,
// change-password, identifier-only step, one-time-code step) are scored as
// hypotheses; the best one is used only when it clears a threshold and
// leads the runner-up by a margin, otherwise nothing is filled and a
// specific reason is reported. Hard boundaries stay hard: the origin must
// match and be enabled (checked by the popup and again here), a
// one-time-code or captcha field is never a fill target, a new-password
// field is never filled with the saved password outside the
// change-password reading (which fills only the current field), and
// search boxes are never taken as the username.
globalThis.ArgoVaultFill = {
  // Pick exactly one frame from inspection entries ({frameId, result}) of
  // every accessible frame. Only frames whose origin the user enabled (and
  // still permits) are usable; the record lookup is keyed by that frame
  // origin, never by the top site. A frame holding the focused field wins,
  // then a password form over an identifier-only step, then a clearly
  // higher-scoring form, then the top frame over embedded frames. Several
  // equally plausible embedded frames are ambiguous and refused until the
  // user clicks the intended field. A tiny embedded frame (tracking pixel,
  // hidden widget) never counts unless its field is focused, so ad frames
  // are not filled by accident. When no usable frame exists, needEnable
  // lists embedded origins that look like a sign-in frame (seen from the
  // parent, or inspected but not enabled) for the popup to ask the user to
  // enable first.
  chooseFrame: function (entries, topOrigin, enabledOrigins, preferPassword) {
    const enabled = new Set(enabledOrigins || []);
    const validOrigin = value => {
      try { const url = new URL(value); return url.protocol === "https:" && url.origin === value; }
      catch { return false; }
    };
    const inspected = (entries || [])
      .filter(entry => entry && entry.result && validOrigin(entry.result.frameOrigin))
      .map(entry => ({ frameId: entry.frameId, origin: entry.result.frameOrigin,
        top: entry.frameId === 0, inspected: entry.result }));
    const usable = inspected.filter(item => item.inspected.ok && enabled.has(item.origin) &&
      (item.top || item.inspected.focused ||
        !(item.inspected.frameWidth && item.inspected.frameHeight) ||
        (item.inspected.frameWidth >= 200 && item.inspected.frameHeight >= 200)));
    const focused = usable.filter(item => item.inspected.focused);
    if (focused.length === 1) return { chosen: focused[0] };
    if (focused.length > 1) {
      // Every document keeps its own activeElement, so a field clicked
      // earlier in another frame still reports focused after the user
      // clicks into this one (document.hasFocus is gone once the popup
      // opens, so it cannot tell the stale one apart). The focused top
      // frame wins when its form scores at least as well as the other
      // focused frames; otherwise a clearly higher score wins, and
      // equally plausible focused frames stay ambiguous.
      const scoreOf = item => typeof item.inspected.score === "number"
        ? item.inspected.score : 0;
      const ranked = [...focused].sort((a, b) => scoreOf(b) - scoreOf(a));
      const topFocused = focused.find(item => item.top);
      if (topFocused && scoreOf(topFocused) >= scoreOf(ranked[0]))
        return { chosen: topFocused };
      if (scoreOf(ranked[0]) - scoreOf(ranked[1]) >= 25)
        return { chosen: ranked[0] };
      return { ambiguous: true };
    }
    let pool = usable;
    if (preferPassword && pool.some(item => item.inspected.hasPassword))
      pool = pool.filter(item => item.inspected.hasPassword);
    const strong = pool.filter(item => item.inspected.kind !== "user" &&
      item.inspected.kind !== "empty");
    if (strong.length) pool = strong;
    if (pool.length > 1 && pool.every(item => typeof item.inspected.score === "number")) {
      const ranked = [...pool].sort((a, b) => b.inspected.score - a.inspected.score);
      if (ranked[0].inspected.score - ranked[1].inspected.score >= 25)
        return { chosen: ranked[0] };
    }
    const top = pool.filter(item => item.top);
    if (top.length === 1) return { chosen: top[0] };
    if (pool.length === 1) return { chosen: pool[0] };
    if (pool.length > 1) return { ambiguous: true };
    const needEnable = new Set();
    for (const item of inspected)
      if (item.inspected.ok && !enabled.has(item.origin)) needEnable.add(item.origin);
    for (const entry of entries || [])
      for (const frameOrigin of entry?.result?.frames || [])
        if (validOrigin(frameOrigin) && frameOrigin !== topOrigin && !enabled.has(frameOrigin))
          needEnable.add(frameOrigin);
    return { needEnable: [...needEnable].slice(0, 4) };
  },
  page: function (mode, origin, user, password) {
    if (location.protocol !== "https:" || (origin && location.origin !== origin))
      return { ok: false, reason: "origin", frameOrigin: location.origin };
    // A field counts as visible only when it is rendered with a real size
    // and is not hidden by CSS. Sites such as Scratch keep a second sign-in
    // form in the DOM (header dropdown plus a mobile modal) with one of
    // them hidden by display, visibility, opacity or off-screen placement;
    // getClientRects alone still reports a box for some of those. Hidden
    // fields are excluded outright; off-screen or covered fields stay in
    // the running with a heavy score penalty instead of disqualifying the
    // whole page.
    const rectOf = field => {
      const rects = field.getClientRects ? field.getClientRects() : [];
      for (const rect of rects) {
        if ((rect.width === undefined || rect.width > 0) &&
            (rect.height === undefined || rect.height > 0)) return rect;
      }
      return null;
    };
    const visible = field => {
      if (field.disabled || field.readOnly || !rectOf(field)) return false;
      if (typeof getComputedStyle === "function") {
        for (let node = field; node; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (!style) break;
          if (style.display === "none" || style.visibility === "hidden" ||
              style.visibility === "collapse" || Number(style.opacity) === 0) return false;
        }
      }
      return true;
    };
    const inViewport = field => {
      const rect = rectOf(field);
      if (!rect || rect.left === undefined) return true;
      const width = window.innerWidth || 0, height = window.innerHeight || 0;
      if (!width || !height) return true;
      return rect.right > 0 && rect.bottom > 0 && rect.left < width && rect.top < height;
    };
    // Uncovered means the field itself is the topmost element at its
    // centre, so a form dimmed under a modal overlay (Facebook photo page:
    // header sign-in form plus a modal sign-in form) scores far below the
    // modal form. A label or icon inside the field's own row, or the shadow
    // host of a field inside a shadow root, still counts as uncovered.
    const uncovered = field => {
      if (!inViewport(field)) return false;
      const rect = rectOf(field);
      if (!rect || rect.left === undefined || typeof document.elementFromPoint !== "function") return true;
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      if (!hit) return false;
      if (hit === field || field.contains?.(hit) || hit.contains?.(field)) return true;
      if (hit.shadowRoot && hit.shadowRoot.contains?.(field)) return true;
      const row = field.parentElement;
      return !!row && row.contains?.(hit) && !hit.querySelector?.("input");
    };
    // Inputs may live in open shadow roots (web-component sign-in widgets);
    // walk them recursively. Closed shadow roots stay unreachable, as they
    // are for every password manager.
    const collectInputs = () => {
      const found = [], seen = new Set();
      const walk = root => {
        for (const field of root.querySelectorAll?.("input") || []) {
          if (!seen.has(field)) { seen.add(field); found.push(field); }
        }
        for (const node of root.querySelectorAll?.("*") || [])
          if (node.shadowRoot) walk(node.shadowRoot);
      };
      walk(document);
      return found;
    };
    const deepActive = () => {
      let node = document.activeElement;
      while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
      return node;
    };
    const active = deepActive();
    const fields = collectInputs().filter(field =>
      field instanceof HTMLInputElement && visible(field));
    const indexOf = field => fields.indexOf(field);
    const tokens = field => String(field.autocomplete || "").toLowerCase().split(/\s+/).filter(Boolean);
    const setValue = (field, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      if (setter) setter.call(field, value); else field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      field.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    };
    // Everything the page says about a field: ARIA, placeholder, name/id,
    // title, associated labels, and the text of a row container holding
    // only this field (the 帳號 / 密碼 captions beside the inputs on many
    // Taiwanese sites are plain text, not <label> elements).
    const attr = (field, name) => field.getAttribute?.(name) || "";
    const textCache = new WeakMap();
    const textOf = field => {
      if (textCache.has(field)) return textCache.get(field);
      const parts = [attr(field, "aria-label"), field.placeholder, field.name,
        field.id, field.title, attr(field, "data-testid"), attr(field, "aria-placeholder")];
      for (const id of attr(field, "aria-labelledby").split(/\s+/).filter(Boolean))
        parts.push(document.getElementById?.(id)?.textContent);
      if (field.labels) for (const label of field.labels) parts.push(label.textContent);
      for (let node = field.parentElement, depth = 0; node && depth < 3;
           node = node.parentElement, depth++) {
        const inputs = node.querySelectorAll?.("input");
        if (inputs && inputs.length === 1 && node.textContent &&
            node.textContent.length <= 120) { parts.push(node.textContent); break; }
        if (inputs && inputs.length > 1) break;
      }
      const text = parts.filter(Boolean).join(" ");
      textCache.set(field, text);
      return text;
    };
    const userKw = /user[ _-]?name|account|login|logon|sign[ _-]?in|member|e-?mail|phone|mobile|帳號|帳戶|會員|信箱|電子郵件|手機|電話|使用者|用戶/i;
    const emailKw = /e-?mail|信箱|電子郵件/i;
    const passKw = /password|passwd|pwd|pass[ _-]?word|密碼/i;
    const currentKw = /current|old[ _-]?password|existing|目前|現有|舊密碼|原密碼/i;
    const newKw = /new[ _-]?password|create[ _-]?password|set[ _-]?password|新密碼|設定密碼|建立密碼/i;
    const confirmKw = /confirm|repeat|again|確認密碼|再次輸入|重複輸入/i;
    const otpKw = /one[ _-]?time|otp|totp|2fa|mfa|verification[ _-]?code|authenticator|驗證碼|認證碼|動態密碼|一次性/i;
    const captchaKw = /captcha|圖形驗證|驗證碼/i;
    const searchKw = /search|query|keyword|搜尋|搜索|查詢|關鍵字/i;
    // Some Taiwanese sites (the e-invoice platform) call the account
    // password itself 驗證碼（密碼）: 原驗證碼（密碼）/新驗證碼（密碼）/
    // 再次輸入驗證碼（密碼）. Only a password-typed field whose label pairs
    // the two words behind a current/new/confirmation role is normalized
    // to 密碼 for role scoring; a bare 驗證碼 field, a text-typed graphic
    // captcha and an autocomplete one-time-code keep the near-veto.
    const codePasswordKw = /(?:原|目前|現有|舊|新|再次輸入|確認|重複輸入)\s*(?:驗證碼\s*[（(]\s*密碼\s*[）)]|密碼\s*[（(]\s*驗證碼\s*[）)])/;
    const roleText = field => {
      const text = textOf(field);
      return field.type === "password" && codePasswordKw.test(text)
        ? text.replace(/驗證碼\s*[（(]\s*密碼\s*[）)]|密碼\s*[（(]\s*驗證碼\s*[）)]/g, "密碼")
        : text;
    };
    const junkKw = /newsletter|subscribe|coupon|promo|discount|gift[ _-]?card|訂閱|電子報|優惠|折扣/i;
    const placementCache = new WeakMap();
    const placement = field => {
      if (placementCache.has(field)) return placementCache.get(field);
      let score = 0;
      if (field === active) score += 25;
      if (!inViewport(field)) score -= 30;
      else if (uncovered(field)) score += 12;
      else score -= 22;
      const rect = rectOf(field);
      if (rect && rect.width !== undefined && (rect.width < 40 || rect.height < 12)) score -= 15;
      placementCache.set(field, score);
      return score;
    };
    const isOtpField = field => tokens(field).includes("one-time-code") ||
      (otpKw.test(roleText(field)) &&
        !passKw.test(roleText(field).replace(otpKw, "")));
    const isSearchField = field => field.type === "search" || searchKw.test(textOf(field));

    // Role scores. Autocomplete tokens dominate, then type, then wording;
    // search/captcha/one-time-code wording is a near-veto for every role.
    const userScore = (field, anchor) => {
      if (!["email", "text", "tel", "number"].includes(field.type)) return -999;
      const text = textOf(field), tokenList = tokens(field);
      let score = { email: 25, tel: 12, text: 8, number: 4 }[field.type];
      if (tokenList.includes("username")) score += 55;
      else if (tokenList.includes("email")) score += 45;
      else if (tokenList.includes("tel")) score += 20;
      if (tokenList.includes("off")) score -= 5;
      if (tokenList.some(token => /one-time-code|current-password|new-password|^cc-/.test(token)))
        score -= 120;
      if (userKw.test(text)) score += 35;
      if (emailKw.test(text)) score += 10;
      if (passKw.test(text) && !userKw.test(text)) score -= 40;
      if (isSearchField(field)) score -= 110;
      if (captchaKw.test(text) || otpKw.test(text)) score -= 110;
      if (/(?:新|再次輸入|確認|變更).{0,4}(?:電子信箱|信箱|e-?mail)/i.test(text))
        score -= 80;
      if (junkKw.test(text)) score -= 60;
      score += placement(field);
      if (anchor) {
        if (field.form && anchor.form) score += field.form === anchor.form ? 18 : -70;
        else if (!field.form && !anchor.form) score += 6;
        const distance = indexOf(anchor) - indexOf(field);
        if (distance > 0) score += Math.max(0, 18 - distance * 4);
        else score -= 18;
      }
      return score;
    };
    const passwordScore = (field, role) => {
      const text = roleText(field), tokenList = tokens(field);
      let score = 0;
      if (field.type === "password") score += 50;
      else if (["text", "tel", "number"].includes(field.type) &&
          tokenList.some(token => token === "current-password" || token === "new-password"))
        score += 38;
      else if (field.type === "text" && passKw.test(text)) score += 14;
      else return -999;
      if (tokenList.includes("current-password")) score += role === "current" ? 55 : -55;
      if (tokenList.includes("new-password")) score += role === "new" ? 42 : -20;
      if (tokenList.includes("one-time-code")) score -= 200;
      if (tokenList.includes("off")) score -= 5;
      if (passKw.test(text)) score += 25;
      if (currentKw.test(text)) score += role === "current" ? 35 : -25;
      if (newKw.test(text)) score += role === "new" ? 35 : -25;
      if (confirmKw.test(text)) score += role === "new" ? 30 : -30;
      if (otpKw.test(text) || captchaKw.test(text)) score -= 120;
      if (isSearchField(field)) score -= 110;
      if (junkKw.test(text)) score -= 60;
      score += placement(field);
      return score;
    };
    const bestUser = anchor => {
      let best = null, bestScore = -999, secondScore = -999;
      for (const field of fields) {
        if (field === anchor) continue;
        const score = userScore(field, anchor);
        if (score > bestScore) { secondScore = bestScore; bestScore = score; best = field; }
        else if (score > secondScore) secondScore = score;
      }
      return { field: bestScore >= 35 ? best : null, score: bestScore, secondScore };
    };
    // Page context around an anchor: the submit button's wording is the
    // strongest cue (登入 vs 註冊), container text and the URL path are
    // weak cues. Links count for less than buttons, so a 登入 card with a
    // 立即註冊 link still reads as sign-in.
    const contextScore = (anchor, kind) => {
      let container = anchor.form || null;
      if (!container) {
        for (let node = anchor.parentElement, depth = 0; node && depth < 6;
             node = node.parentElement, depth++) {
          const inputs = node.querySelectorAll?.("input");
          if (inputs && inputs.length > 8) break;
          container = node;
          if (inputs && inputs.length >= 2) break;
        }
      }
      let login = 0, register = 0, change = 0;
      const buttons = container?.querySelectorAll?.("button, input[type=submit], [role=button]") || [];
      for (const button of buttons) {
        const text = button.textContent || button.value || "";
        if (/登入|login|log[ _-]?in|sign[ _-]?in/i.test(text)) login += 40;
        if (/註冊|register|sign[ _-]?up|create[ _-]?account|建立帳號/i.test(text)) register += 40;
        if (/變更密碼|修改密碼|變更驗證碼\s*[（(]\s*密碼\s*[）)]|change[ _-]?password|update[ _-]?password/i.test(text)) change += 30;
      }
      const text = (container?.textContent || "").slice(0, 2000);
      if (/會員登入|登入|sign[ _-]?in|log[ _-]?in/i.test(text)) login += 12;
      if (/會員註冊|註冊|sign[ _-]?up|register/i.test(text)) register += 8;
      if (/變更密碼|修改密碼|變更驗證碼\s*[（(]\s*密碼\s*[）)]|change[ _-]?password/i.test(text)) change += 15;
      const path = location.pathname || "";
      if (/login|signin|sign-in/i.test(path)) login += 12;
      if (/register|signup|sign-up|join/i.test(path)) register += 12;
      if (/change[ _-]?password|password[ _-]?change/i.test(path)) change += 12;
      return kind === "login" ? login - register
        : kind === "register" ? register - login : change;
    };
    // Password fields that belong to the same cluster as the anchor: same
    // form, or (formless pages) nearby in DOM order. A distant hidden
    // registration block elsewhere on the page does not poison the sign-in
    // cluster, and vice versa.
    const clusterPasswords = anchor => fields.filter(field => {
      if (field === anchor || passwordScore(field, "current") <= -900 &&
          passwordScore(field, "new") <= -900) return false;
      if (field.type !== "password" && !tokens(field).some(token =>
          token === "current-password" || token === "new-password")) return false;
      if (anchor.form || field.form) return field.form === anchor.form;
      return Math.abs(indexOf(field) - indexOf(anchor)) <= 4;
    });
    const otpInCluster = anchor => fields.some(field => field !== anchor &&
      isOtpField(field) && (anchor.form || field.form
        ? field.form === anchor.form
        : Math.abs(indexOf(field) - indexOf(anchor)) <= 4));

    // Hypotheses. Each carries the fields it would fill for the saved
    // password (login/change) and for a generated password
    // (register/change), so every mode judges the same readings.
    const hypotheses = [];
    const passAnchors = fields.filter(field =>
      Math.max(passwordScore(field, "current"), passwordScore(field, "new")) > -900);
    for (const anchor of passAnchors) {
      const current = passwordScore(anchor, "current");
      const fresh = passwordScore(anchor, "new");
      const user = bestUser(anchor);
      const userPart = user.field ? user.score : 0;
      const changeUser = user.field && indexOf(user.field) < indexOf(anchor)
        ? user : { field: null, score: 0 };
      const others = clusterPasswords(anchor);
      const after = others.filter(field => indexOf(field) > indexOf(anchor));
      // Focus only counts for a reading that explains the focused field
      // (its anchor, username or fill targets). A competing reading that
      // merely shares a cluster with the focused field -- a header
      // sign-in merged with a set-a-new-password pair in one form or in
      // formless markup -- must not borrow the focus bonus, or the group
      // the user actually clicked into cannot win.
      const focusedPart = explained =>
        active && [anchor, user.field, ...explained].includes(active) ? 60 : 0;
      // Unexplained password fields sink a reading, but an off-screen or
      // covered block (a hidden registration panel) counts for far less
      // than a visible confirmation field beside the anchor.
      // A password-typed one-time-code field inside the cluster keeps the
      // old hard boundary: the whole cluster is refused rather than
      // guessing which field is safe. A text-typed code field beside a
      // sign-in pair is simply left untouched.
      const otpPenalty = otpInCluster(anchor) && fields.some(field =>
        isOtpField(field) && field.type === "password") ? 150 : 0;
      const unexplained = explained => others.filter(field => !explained.includes(field))
        .reduce((sum, field) => sum + (!inViewport(field) ? 10
          : uncovered(field) ? 60 : 25), 0);
      const canonical = passAnchors.length === 1 ? 30 : 0;
      // Sign-in: this anchor is the current password. Extra password
      // fields in the cluster must be explained by the change reading;
      // unexplained ones (a confirmation field, a second form merged into
      // one cluster) sink the sign-in reading.
      hypotheses.push({ kind: "login", anchor, username: user.field,
        score: current + userPart + (user.field ? 0 : 25) + canonical + focusedPart([]) +
          contextScore(anchor, "login") - unexplained([]) - otpPenalty });
      // Change-password: current anchor first, then one or two new fields
      // with new-password evidence (token or wording on either side).
      const newFields = after.filter(field => passwordScore(field, "new") >= 45 &&
        (inViewport(field) || field === active)).slice(0, 2);
      const changeEvidence = tokens(anchor).includes("current-password") ||
        currentKw.test(roleText(anchor)) ||
        newFields.some(field => tokens(field).includes("new-password") ||
          newKw.test(roleText(field)) || confirmKw.test(roleText(field)));
      if (newFields.length && changeEvidence &&
          current >= 45) {
        hypotheses.push({ kind: "change", anchor, username: changeUser.field,
          targets: newFields,
          score: current + changeUser.score * 0.6 +
            newFields.reduce((sum, field) => sum + passwordScore(field, "new"), 0) /
              newFields.length +
            canonical + focusedPart(newFields) + contextScore(anchor, "change") + 20 -
            unexplained(newFields) - otpPenalty });
      }
      // Registration: anchor is a new password, optionally with a
      // confirmation field after it. A lone new field needs register
      // context to beat the sign-in reading, because some sign-in pages
      // mark their only password field new-password to deter autofill.
      const confirm = after.find(field => passwordScore(field, "new") >= 40 &&
        (inViewport(field) || field === active));
      hypotheses.push({ kind: "register", anchor, username: user.field,
        targets: confirm ? [anchor, confirm] : [anchor],
        score: fresh + (confirm ? passwordScore(confirm, "new") * 0.8 + 30
          : tokens(anchor).includes("new-password") ? -5 : -30) +
          userPart * 0.8 + canonical + focusedPart(confirm ? [confirm] : []) +
          contextScore(anchor, "register") -
          unexplained(confirm ? [confirm] : []) - otpPenalty });
    }
    // Identifier-only step of a two-step sign-in: no usable password field,
    // one clearly declared username/email field leading the rest.
    if (!passAnchors.some(field => Math.max(passwordScore(field, "current"),
        passwordScore(field, "new")) >= 45)) {
      const user = bestUser(null);
      if (user.field && user.score >= 60 && user.score - user.secondScore >= 20 &&
          !fields.some(isOtpField)) {
        hypotheses.push({ kind: "user", anchor: user.field, username: user.field,
          score: user.score + (user.field === active ? 60 : 0) });
      }
    }
    hypotheses.sort((a, b) => b.score - a.score);
    const best = hypotheses[0] || null;
    const runnerUp = hypotheses.find(item => item !== best &&
      (item.anchor !== best?.anchor || item.kind !== best?.kind)) || null;
    const margin = best && runnerUp ? best.score - runnerUp.score : 999;
    const decisive = best && best.score >= 90 && margin >= 15;

    // Some sites embed the sign-in form in a frame, possibly from another
    // origin (for example a forum page whose member sign-in modal is the
    // account site's login page in an iframe, or the account site itself
    // embedding its own login frame). The popup inspects every frame it
    // may access; a frame whose origin is not enabled yet cannot be
    // inspected (activeTab does not reach cross-origin subframes), so each
    // frame also reports the large visible embedded frames it can see.
    // Only a large visible frame counts, so small ad frames do not trigger
    // an enable prompt. The popup asks the user to enable that origin,
    // then inspects and fills inside the frame itself, keyed by the frame
    // origin; credentials never cross into a frame of another origin.
    const frameCandidates = () => {
      if (typeof URL !== "function") return [];
      const origins = [];
      for (const frame of document.querySelectorAll("iframe")) {
        let url;
        try { url = new URL(frame.src); } catch { continue; }
        if (url.protocol !== "https:") continue;
        const rect = rectOf(frame);
        if (!rect || rect.width < 200 || rect.height < 200 || !visible(frame)) continue;
        const hint = /login|signin|sign-in|auth|登入/i.test(url.href + " " + (frame.title || ""));
        if (!hint && (rect.width < 320 || rect.height < 320)) continue;
        if (!origins.includes(url.origin)) origins.push(url.origin);
      }
      return origins.slice(0, 8);
    };
    // Every result carries this frame's own origin and shape so the popup
    // can pick exactly one frame. focused means the focused element is a
    // visible input in this frame (the popup window takes window focus, so
    // document.hasFocus is not reliable here; activeElement survives).
    const done = result => ({ ...result, frameOrigin: location.origin,
      top: window.top === window,
      focused: active instanceof HTMLInputElement && visible(active),
      frameWidth: window.innerWidth || 0, frameHeight: window.innerHeight || 0,
      frames: frameCandidates() });
    const refuseReason = () => {
      if (fields.some(isOtpField) && !passAnchors.some(field =>
          passwordScore(field, "current") >= 45)) return "otp";
      if (!fields.length || fields.every(isSearchField)) return "form";
      if (best && margin < 15 && best.score >= 90) return "ambiguous";
      if (best?.kind === "register") return "register";
      if (best?.kind === "login" || best?.kind === "change") return "low";
      return "form";
    };

    if (mode === "inspectGenerate" || mode === "generate") {
      const rankedGenerate = hypotheses.find(item =>
        item.kind === "register" || item.kind === "change");
      // The group holding the focused new-password field wins for a
      // generated password, even when another sign-in form (or a
      // change-password reading of that sign-in password plus this pair,
      // as on a set-a-new-password page beside a header sign-in) scores
      // as well: the user clicked into this pair and explicitly asked
      // for a generated password. Competing readings that fill the same
      // targets do not block it, and neither do readings of other
      // groups that do not explain the focused field. Without focus the
      // usual threshold-and-margin rule applies unchanged, so several
      // equally plausible groups are still refused. A lone field needs
      // new-password evidence, and a password-typed one-time-code field
      // in the cluster keeps its hard refusal.
      const focusedCandidates = hypotheses.filter(item =>
        (item.kind === "register" || item.kind === "change") &&
        // A register reading anchored on the current field of a change
        // group (the user clicked 原密碼, then asked for a generated
        // password) would fill current + new; the change reading of the
        // same anchor owns that group and fills only the new pair.
        !(item.kind === "register" &&
          (tokens(item.anchor).includes("current-password") ||
            currentKw.test(roleText(item.anchor))) &&
          hypotheses.some(other =>
            other.kind === "change" && other.anchor === item.anchor)) &&
        item.targets.includes(active) && item.score >= 90 &&
        (item.targets.length === 2 ||
          tokens(item.anchor).includes("new-password") ||
          newKw.test(roleText(item.anchor)) || confirmKw.test(roleText(item.anchor))) &&
        !(otpInCluster(item.anchor) && fields.some(field =>
          isOtpField(field) && field.type === "password")));
      let focusedBest = focusedCandidates[0] || null;
      if (focusedBest) {
        const anchorFocused = focusedCandidates.find(item =>
          item.kind === "register" && item.anchor === active);
        if (anchorFocused && anchorFocused.score >= focusedBest.score - 15 &&
            anchorFocused.targets.length === focusedBest.targets.length &&
            anchorFocused.targets.every(field => focusedBest.targets.includes(field)))
          focusedBest = anchorFocused;
        // A competing grouping that also starts at the focused field,
        // or scores clearly higher with different targets, still
        // blocks; one that merely takes the focused field as its
        // confirmation field does not, because clicking the first field
        // of the pair is the user's indication of where the pair starts.
        const blocked = focusedCandidates.some(item => item !== focusedBest &&
          item.score > focusedBest.score - 15 &&
          (item.anchor === active || item.score > focusedBest.score + 15) &&
          !(item.targets.length === focusedBest.targets.length &&
            item.targets.every(field => focusedBest.targets.includes(field))));
        if (blocked) focusedBest = null;
      }
      const generateBest = focusedBest ||
        (rankedGenerate && rankedGenerate === best && decisive ? rankedGenerate : null);
      if (!generateBest) {
        const singlePlain = best?.kind === "login" && !best.username &&
          !tokens(best.anchor).includes("current-password") &&
          !currentKw.test(roleText(best.anchor));
        return done({ ok: false, score: best ? Math.round(best.score) : 0,
          reason: best?.kind === "login" && decisive
            ? (singlePlain ? "single" : "current") : refuseReason() });
      }
      const targets = generateBest.targets;
      // Inspection runs in every accessible frame, so it must not carry
      // field values; the username is read back only by the targeted
      // generate call in the chosen, enabled frame.
      const info = { ok: true, kind: "generate", count: targets.length,
        score: Math.round(generateBest.score),
        hasCurrent: generateBest.kind === "change",
        hasPassword: true,
        hasValue: targets.some(field => field.value),
        hasUser: !!generateBest.username };
      if (mode === "inspectGenerate") return done(info);
      if (!password) return done({ ok: false, reason: "empty" });
      // Fill the password and confirmation fields with the same value.
      // The form is never submitted; the user checks and submits it.
      for (const field of targets) setValue(field, password);
      if (generateBest.username && !generateBest.username.value) generateBest.username.focus();
      else targets[0].focus();
      return done({ ...info, user: generateBest.username ? generateBest.username.value : "" });
    }

    if (mode === "capture" || mode === "inspectCapture") {
      // Prefer a decisive sign-in reading; fall back to a registration or
      // change pair holding the same value. inspectCapture reports only
      // the shape (no values) so the popup can pick one frame before
      // reading any password from it.
      const finishCapture = result => mode === "capture" ? done(result)
        : done(result.ok ? { ok: true, kind: result.kind, hasPassword: true,
              score: result.score }
          : result.reason === "empty" ? { ok: true, kind: "empty",
              hasPassword: false, score: result.score }
          : result);
      const filled = item => item.kind === "login" ? !!item.anchor.value
        : item.targets?.length && item.targets[0].value &&
          item.targets.every(field => field.value === item.targets[0].value);
      // A filled pair the user just typed beats an empty sign-in form
      // elsewhere on the page; otherwise the best reading decides.
      const captureBest = decisive ? best
        : hypotheses.find(item => filled(item) && item.score >= 90 &&
            item.score >= (best?.score || 0) - 40) || best;
      if (captureBest && captureBest.score >= 90 &&
          (decisive || captureBest !== best || margin >= 15)) {
        if (captureBest.kind === "login") {
          if (!captureBest.anchor.value)
            return finishCapture({ ok: false, reason: "empty",
              score: Math.round(captureBest.score),
              user: captureBest.username ? captureBest.username.value : "" });
          return finishCapture({ ok: true,
            kind: captureBest.username ? "both" : "password",
            score: Math.round(captureBest.score),
            user: captureBest.username ? captureBest.username.value : "",
            password: captureBest.anchor.value });
        }
        if (captureBest.kind === "register" || captureBest.kind === "change") {
          const targets = captureBest.targets;
          if (targets[0].value && targets.every(field => field.value === targets[0].value))
            return finishCapture({ ok: true, kind: "generate",
              score: Math.round(captureBest.score),
              user: captureBest.username ? captureBest.username.value : "",
              password: targets[0].value });
          return finishCapture({ ok: false, reason: "empty",
            score: Math.round(captureBest.score),
            user: captureBest.username ? captureBest.username.value : "" });
        }
        if (captureBest.kind === "user")
          return finishCapture({ ok: false, reason: "empty",
            score: Math.round(captureBest.score), user: captureBest.username.value });
      }
      return finishCapture({ ok: false, reason: refuseReason(),
        score: best ? Math.round(best.score) : 0 });
    }

    // General fill / inspect: sign-in fills username + password (a
    // password-only reading is step two of a two-step sign-in),
    // change-password fills only the current field, identifier-only fills
    // only the username. Registration and one-time-code readings refuse
    // with their own reason so the popup can say what to do instead.
    if (best && decisive && (best.kind === "login" || best.kind === "change")) {
      const info = { ok: true, kind: best.username ? "both" : "password",
        score: Math.round(best.score), hasUser: !!best.username,
        hasPassword: true, change: best.kind === "change" };
      if (mode === "inspect") return done(info);
      if (best.username && user) setValue(best.username, user);
      setValue(best.anchor, password);
      best.anchor.focus();
      return done(info);
    }
    if (best && decisive && best.kind === "user") {
      const info = { ok: true, kind: "user", score: Math.round(best.score),
        hasUser: true, hasPassword: false };
      if (mode === "inspect") return done(info);
      if (!user) return done({ ok: false, reason: "user" });
      setValue(best.username, user);
      best.username.focus();
      return done(info);
    }
    return done({ ok: false, reason: refuseReason(),
      score: best ? Math.round(best.score) : 0 });
  }
};
