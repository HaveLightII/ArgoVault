// Shared by the popup and tests. page is serialized into the top frame by
// chrome.scripting.executeScript, so it must not close over popup state and
// must stay a function expression: object method shorthand does not survive
// Function.prototype.toString serialization as a callable expression.
globalThis.ArgoVaultFill = {
  page: function (mode, origin, user, password) {
    if (window.top !== window || location.origin !== origin) return { ok: false, reason: "origin" };
    const visible = field => !field.disabled && !field.readOnly && field.getClientRects().length;
    const tokens = field => field.autocomplete.split(/\s+/);
    const fields = [...document.querySelectorAll("input")].filter(field =>
      field instanceof HTMLInputElement && visible(field));
    const setValue = (field, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      if (setter) setter.call(field, value); else field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const userCandidates = scope => scope.filter(field =>
      ["email", "text", "tel"].includes(field.type) &&
      !/cc-|search|one-time-code/.test(field.autocomplete));
    const findUser = (scope, anchor) => {
      const users = userCandidates(scope);
      return users.find(field => tokens(field).includes("username"))
        || users.find(field => field.type === "email")
        || scope.slice(0, scope.indexOf(anchor)).reverse().find(field => users.includes(field));
    };
    const allPasswords = fields.filter(field => field.type === "password");

    // Registration / change-password classification for generated passwords.
    // Targets are the new-password field plus its confirmation field (which
    // sites often leave unmarked), or an unmarked pair of password fields.
    // A current-password field is never a target: a login form (current
    // only) is refused, and on a change-password form only the new and
    // confirmation fields are filled, leaving the current password for the
    // user to type. A single unmarked password field is ambiguous (login or
    // registration) and is refused, as are one-time-code fields and forms
    // with more than two target fields.
    const classifyGenerate = () => {
      if (!allPasswords.length || allPasswords.length > 3) return null;
      if (allPasswords.some(field => tokens(field).includes("one-time-code"))) return null;
      const news = allPasswords.filter(field => tokens(field).includes("new-password"));
      const currents = allPasswords.filter(field => tokens(field).includes("current-password"));
      const plains = allPasswords.filter(field =>
        !tokens(field).includes("new-password") && !tokens(field).includes("current-password"));
      let targets;
      if (news.length) {
        if (currents.length > 1) return null;
        targets = allPasswords.filter(field => news.includes(field) || plains.includes(field));
      } else if (currents.length) {
        return { reason: "current" };
      } else if (plains.length === 2) {
        targets = plains;
      } else return null;
      if (!targets.length || targets.length > 2) return null;
      const form = targets[0].form;
      if (allPasswords.some(field => field.form !== form)) return null;
      const scope = form ? [...form.elements].filter(field =>
        field instanceof HTMLInputElement && visible(field)) : fields;
      if (scope.filter(field => field.type === "password").length !== allPasswords.length) return null;
      if (scope.some(field => tokens(field).includes("one-time-code"))) return null;
      return { targets, currents, scope, username: findUser(scope, targets[0]) };
    };

    if (mode === "inspectGenerate" || mode === "generate") {
      const found = classifyGenerate();
      if (!found?.targets) return { ok: false, reason: found?.reason || "form" };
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

    const passwords = allPasswords.filter(field => !tokens(field).includes("one-time-code"));
    if (passwords.length > 1) {
      // Manual save on a registration / change-password form: capture only
      // when the new and confirmation fields already hold the same value.
      if (mode === "capture") {
        const found = classifyGenerate();
        if (found?.targets && found.targets[0].value &&
            found.targets.every(field => field.value === found.targets[0].value)) {
          return { ok: true, kind: "generate",
            user: found.username ? found.username.value : "",
            password: found.targets[0].value };
        }
        if (found?.targets) return { ok: false, reason: "empty",
          user: found.username ? found.username.value : "" };
      }
      return { ok: false, reason: "form" };
    }

    if (passwords.length === 1) {
      const pass = passwords[0];
      if (tokens(pass).includes("new-password")) {
        if (mode === "capture" && pass.value) {
          const scope = pass.form ? [...pass.form.elements].filter(field =>
            field instanceof HTMLInputElement && visible(field)) : fields;
          const username = findUser(scope, pass);
          return { ok: true, kind: "generate",
            user: username ? username.value : "", password: pass.value };
        }
        return { ok: false, reason: mode === "capture" && !pass.value ? "empty" : "form", user: "" };
      }
      const scope = pass.form ? [...pass.form.elements].filter(field =>
        field instanceof HTMLInputElement && visible(field)) : fields;
      if (scope.filter(field => field.type === "password").length !== 1) {
        return { ok: false, reason: "form" };
      }
      if (scope.some(field => tokens(field).includes("one-time-code"))) {
        return { ok: false, reason: "form" };
      }
      const username = findUser(scope, pass);
      // A password-only page is step two of a two-step sign-in (the username
      // was entered on the previous page), so no username field is required.
      if (mode === "inspect") return { ok: true, kind: username ? "both" : "password", hasUser: !!username };
      // Manual save reads the fields only when the user explicitly asks;
      // the username may be empty on a password-only step and is then
      // confirmed or filled in in the app's save dialog. An empty password
      // still returns the username so the dialog can prefill it while the
      // user types the password there.
      if (mode === "capture") {
        if (!pass.value) return { ok: false, reason: "empty", user: username ? username.value : "" };
        return { ok: true, kind: username ? "both" : "password",
          user: username ? username.value : "", password: pass.value };
      }
      if (username && user) setValue(username, user);
      setValue(pass, password);
      pass.focus();
      return { ok: true, kind: username ? "both" : "password", hasUser: !!username };
    }

    // Identifier-only page: step one of a two-step sign-in (for example
    // Google). Require a single text-like field that explicitly declares
    // itself a username or email field, so search boxes and other lone
    // inputs stay rejected.
    if (fields.some(field => field.type === "password" ||
        tokens(field).includes("one-time-code") ||
        tokens(field).includes("new-password"))) {
      return { ok: false, reason: "form" };
    }
    const users = userCandidates(fields).filter(field =>
      tokens(field).includes("username") || tokens(field).includes("email"));
    if (users.length !== 1) return { ok: false, reason: "form" };
    const username = users[0];
    const scope = username.form ? [...username.form.elements].filter(field =>
      field instanceof HTMLInputElement && visible(field)) : fields;
    if (userCandidates(scope).length !== 1 ||
        scope.some(field => field.type === "password" ||
          tokens(field).includes("one-time-code"))) {
      return { ok: false, reason: "form" };
    }
    if (mode === "inspect") return { ok: true, kind: "user", hasUser: true };
    if (mode === "capture") return { ok: false, reason: "empty", user: username.value };
    if (!user) return { ok: false, reason: "user" };
    setValue(username, user);
    username.focus();
    return { ok: true, kind: "user", hasUser: true };
  }
};
