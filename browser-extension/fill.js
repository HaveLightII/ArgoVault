// Shared by the popup and tests. page is serialized into the top frame by
// chrome.scripting.executeScript, so it must not close over popup state and
// must stay a function expression: object method shorthand does not survive
// Function.prototype.toString serialization as a callable expression.
globalThis.ArgoVaultFill = {
  page: function (mode, origin, user, password) {
    if (window.top !== window || location.origin !== origin) return { ok: false, reason: "origin" };
    // A field counts as visible only when it is rendered with a real size
    // and is not hidden by CSS. Sites such as Scratch keep a second sign-in
    // form in the DOM (header dropdown plus a mobile modal) with one of
    // them hidden by display, visibility, opacity or off-screen placement;
    // getClientRects alone still reports a box for some of those.
    const rectOf = field => {
      const rects = field.getClientRects();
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
    // header sign-in form plus a modal sign-in form) does not count.
    const uncovered = field => {
      if (!inViewport(field)) return false;
      const rect = rectOf(field);
      if (!rect || rect.left === undefined || typeof document.elementFromPoint !== "function") return true;
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return !!hit && (hit === field || field.contains?.(hit));
    };
    const tokens = field => field.autocomplete.split(/\s+/);
    const fields = [...document.querySelectorAll("input")].filter(field =>
      field instanceof HTMLInputElement && visible(field));
    const setValue = (field, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      if (setter) setter.call(field, value); else field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const labelText = field => [field.getAttribute?.("aria-label"), field.placeholder,
      field.name, field.id, field.title,
      ...(field.labels ? [...field.labels].map(label => label.textContent) : [])]
      .filter(Boolean).join(" ");
    // A site search box (for example the forum header search behind a
    // sign-in modal) is never the username field, even when it is a plain
    // text input sitting before the password field in DOM order.
    const searchLike = field => field.type === "search" ||
      /search|搜尋|搜索/i.test(labelText(field));
    const userCandidates = scope => scope.filter(field =>
      ["email", "text", "tel"].includes(field.type) && !searchLike(field) &&
      !/cc-|search|one-time-code/.test(field.autocomplete));
    const findUser = (scope, anchor) => {
      const users = userCandidates(scope);
      const before = scope.slice(0, scope.indexOf(anchor)).reverse()
        .filter(field => users.includes(field));
      return users.find(field => tokens(field).includes("username"))
        || users.find(field => field.type === "email")
        // Prefer an account-labelled field (帳號或手機 and the like) over
        // whatever text field merely happens to precede the password.
        || before.find(field => /帳號|手機|信箱|username|account|user|login|e-?mail/i.test(labelText(field)))
        || before[0];
    };
    const scopeOf = field => field.form ? [...field.form.elements].filter(item =>
      item instanceof HTMLInputElement && visible(item)) : fields;
    const allPasswords = fields.filter(field => field.type === "password");

    // Pages can carry several sign-in forms at once (Facebook photo page:
    // header form plus modal form; Scratch: header dropdown plus mobile
    // modal). Group password fields by their form and pick exactly one
    // group: the group holding the focused field first, then the only
    // group whose fields are uncovered in the viewport. When several
    // groups are equally plausible the page is ambiguous and stays
    // refused; the user can click the intended field and retry. Only the
    // chosen group is ever filled or captured.
    const groupKey = field => field.form || null;
    const pickGroup = groups => {
      if (!groups.length) return null;
      if (groups.length === 1) return groups[0];
      const active = document.activeElement;
      const focused = groups.filter(group => group.scope.includes(active));
      if (focused.length === 1) return focused[0];
      const open = groups.filter(group => group.fields.every(uncovered));
      return open.length === 1 ? open[0] : null;
    };
    const passwordGroups = () => {
      const groups = [];
      for (const field of allPasswords) {
        let group = groups.find(item => item.key === groupKey(field));
        if (!group) {
          group = { key: groupKey(field), fields: [], scope: scopeOf(field) };
          groups.push(group);
        }
        group.fields.push(field);
      }
      return groups;
    };

    // Registration / change-password classification for generated passwords,
    // per form group so a header sign-in form elsewhere on the page does
    // not block a registration form. Targets are the new-password field
    // plus its confirmation field (which sites often leave unmarked), or
    // an unmarked pair of password fields. A current-password field is
    // never a target: a login form (current only) is refused, and on a
    // change-password form only the new and confirmation fields are
    // filled, leaving the current password for the user to type. A single
    // unmarked password field is ambiguous (login or registration) and is
    // refused, as are one-time-code fields and forms with more than two
    // target fields.
    // Some change-password forms (Meta Accounts Center) leave the fields
    // unmarked and only label them (目前的密碼 / 新密碼 / 再次輸入新密碼).
    // Label text is only a fallback for unmarked fields and only the
    // explicit current/new wording counts, so a registration form (new +
    // confirmation, no current wording) is never read as change-password.
    const currentLabel = field =>
      /目前|現有|舊密碼|原密碼|current|old[ _-]?password|existing/i.test(labelText(field));
    const newLabel = field =>
      /新密碼|再次輸入|確認密碼|new[ _-]?password|confirm|repeat/i.test(labelText(field));
    const classifyGenerateGroup = group => {
      const passwords = group.fields;
      if (!passwords.length || passwords.length > 3) return null;
      if (passwords.some(field => tokens(field).includes("one-time-code"))) return null;
      if (group.scope.some(field => tokens(field).includes("one-time-code"))) return null;
      const news = passwords.filter(field => tokens(field).includes("new-password"));
      const currents = passwords.filter(field => tokens(field).includes("current-password") ||
        (!tokens(field).includes("new-password") && currentLabel(field) && !newLabel(field)));
      const plains = passwords.filter(field => !news.includes(field) && !currents.includes(field));
      let targets;
      if (news.length) {
        if (currents.length > 1) return null;
        targets = passwords.filter(field => news.includes(field) || plains.includes(field));
      } else if (currents.length === 1 && plains.length &&
          passwords.indexOf(currents[0]) < passwords.indexOf(plains[0])) {
        // Change-password form whose new/confirmation fields are unmarked:
        // the marked or current-labelled first field anchors the reading.
        targets = plains;
      } else if (currents.length) {
        return { reason: "current", fields: passwords, scope: group.scope };
      } else if (plains.length === 2) {
        targets = plains;
      } else return null;
      if (!targets.length || targets.length > 2) return null;
      return { targets, currents, fields: targets, scope: group.scope,
        username: findUser(group.scope, targets[0]) };
    };
    const classifyGenerate = () => {
      const classified = passwordGroups().map(classifyGenerateGroup).filter(Boolean);
      const candidates = classified.filter(item => item.targets);
      if (candidates.length) return pickGroup(candidates);
      return classified.length && classified.every(item => item.reason === "current") ? classified[0] : null;
    };

    // Some sites embed the sign-in form in a frame from another origin
    // (for example a forum page whose member sign-in modal is the account
    // site's login page in an iframe). Filling never crosses origins: the
    // top frame holds no password field, so report the frame and its
    // origin explicitly instead of a generic form refusal, and let the
    // user open that origin's own login page. Only a large visible frame
    // counts, so small ad frames do not trigger this.
    const frameRefusal = () => {
      for (const frame of document.querySelectorAll("iframe")) {
        let url;
        try { url = new URL(frame.src); } catch { continue; }
        if (url.protocol !== "https:") continue;
        const rect = rectOf(frame);
        if (!rect || rect.width < 200 || rect.height < 200 || !visible(frame)) continue;
        const hint = /login|signin|sign-in|auth|登入/i.test(url.href + " " + (frame.title || ""));
        if (!hint && (rect.width < 320 || rect.height < 320)) continue;
        return { ok: false, reason: "frame", frameOrigin: url.origin };
      }
      return null;
    };

    if (mode === "inspectGenerate" || mode === "generate") {
      const found = classifyGenerate();
      if (!found?.targets) return { ok: false, reason: found?.reason || "form",
        ...(found ? {} : frameRefusal() || {}) };
      const info = { ok: true, kind: "generate", count: found.targets.length,
        hasCurrent: found.currents.length > 0,
        hasValue: found.targets.some(field => field.value),
        hasUser: !!found.username, user: found.username ? found.username.value : "" };
      if (mode === "inspectGenerate") return info;
      if (!password) return { ok: false, reason: "empty" };
      // Fill the password and confirmation fields with the same value.
      // The form is never submitted; the user checks and submits it.
      for (const field of found.targets) setValue(field, password);
      if (found.username && !found.username.value) found.username.focus();
      else found.targets[0].focus();
      return info;
    }

    // Login groups: one password field that is neither new-password nor
    // one-time-code, with no one-time-code field in the same form. A
    // change-password group (current field first, then new/confirmation
    // fields, marked or current-labelled as in Meta Accounts Center) also
    // counts for general fill, but only its current field is filled; the
    // new fields stay untouched for the generated-password action. A
    // stepped flow (Google: current password alone, then new fields on
    // the next page) is covered by the single-field case, and a lone
    // new-password pair stays refused here. Capture never uses a change
    // group, so the old password is not saved back by mistake.
    const loginGroups = () => passwordGroups().filter(group => {
      if (group.scope.some(field => tokens(field).includes("one-time-code"))) return false;
      if (group.fields.length === 1) {
        const pass = group.fields[0];
        if (tokens(pass).includes("new-password") || tokens(pass).includes("one-time-code")) return false;
        if (newLabel(pass) && !currentLabel(pass)) return false;
        group.pass = pass;
        group.change = false;
        group.username = findUser(group.scope, pass);
        return true;
      }
      const classified = classifyGenerateGroup(group);
      if (!classified?.targets || classified.currents.length !== 1) return false;
      if (group.fields[0] !== classified.currents[0]) return false;
      group.pass = classified.currents[0];
      group.change = true;
      group.username = findUser(group.scope, group.pass);
      return true;
    });

    if (mode === "capture") {
      // Prefer a chosen login group (Facebook / Scratch double sign-in
      // forms); fall back to a registration pair holding the same value.
      const login = pickGroup(loginGroups().filter(group => !group.change));
      if (login) {
        if (!login.pass.value) return { ok: false, reason: "empty",
          user: login.username ? login.username.value : "" };
        return { ok: true, kind: login.username ? "both" : "password",
          user: login.username ? login.username.value : "", password: login.pass.value };
      }
      const found = classifyGenerate();
      if (found?.targets && found.targets[0].value &&
          found.targets.every(field => field.value === found.targets[0].value)) {
        return { ok: true, kind: "generate",
          user: found.username ? found.username.value : "",
          password: found.targets[0].value };
      }
      if (found?.targets) return { ok: false, reason: "empty",
        user: found.username ? found.username.value : "" };
      const identifier = userCandidates(fields).filter(field =>
        tokens(field).includes("username") || tokens(field).includes("email"));
      if (identifier.length === 1) return { ok: false, reason: "empty", user: identifier[0].value };
      return frameRefusal() || { ok: false, reason: "form" };
    }

    const login = pickGroup(loginGroups());
    if (login) {
      const { pass, username } = login;
      // A password-only group is step two of a two-step sign-in (the
      // username was entered on the previous page), so no username field
      // is required.
      if (mode === "inspect") return { ok: true, kind: username ? "both" : "password",
        hasUser: !!username, change: !!login.change };
      if (username && user) setValue(username, user);
      setValue(pass, password);
      pass.focus();
      return { ok: true, kind: username ? "both" : "password",
        hasUser: !!username, change: !!login.change };
    }
    if (allPasswords.length) return { ok: false, reason: "form" };

    // Identifier-only page: step one of a two-step sign-in (for example
    // Google). Require a text-like field that explicitly declares itself
    // a username or email field, so search boxes and other lone inputs
    // stay rejected. Several such groups are picked like login groups.
    if (fields.some(field => tokens(field).includes("one-time-code") ||
        tokens(field).includes("new-password"))) {
      return { ok: false, reason: "form" };
    }
    const identifierGroups = [];
    for (const field of userCandidates(fields).filter(item =>
        tokens(item).includes("username") || tokens(item).includes("email"))) {
      let group = identifierGroups.find(item => item.key === groupKey(field));
      if (!group) {
        group = { key: groupKey(field), fields: [], scope: scopeOf(field) };
        identifierGroups.push(group);
      }
      group.fields.push(field);
    }
    const identifier = pickGroup(identifierGroups.filter(group =>
      group.fields.length === 1 && userCandidates(group.scope).length === 1 &&
      !group.scope.some(field => field.type === "password" ||
        tokens(field).includes("one-time-code"))));
    if (!identifier) return frameRefusal() || { ok: false, reason: "form" };
    const username = identifier.fields[0];
    if (mode === "inspect") return { ok: true, kind: "user", hasUser: true };
    if (!user) return { ok: false, reason: "user" };
    setValue(username, user);
    username.focus();
    return { ok: true, kind: "user", hasUser: true };
  }
};
