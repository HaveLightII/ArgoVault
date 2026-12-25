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
    const passwords = fields.filter(field => field.type === "password" &&
      !tokens(field).includes("one-time-code"));
    if (passwords.length > 1) return { ok: false, reason: "form" };

    if (passwords.length === 1) {
      const pass = passwords[0];
      if (tokens(pass).includes("new-password")) return { ok: false, reason: "form" };
      const scope = pass.form ? [...pass.form.elements].filter(field =>
        field instanceof HTMLInputElement && visible(field)) : fields;
      if (scope.filter(field => field.type === "password").length !== 1) {
        return { ok: false, reason: "form" };
      }
      if (scope.some(field => tokens(field).includes("one-time-code"))) {
        return { ok: false, reason: "form" };
      }
      const users = userCandidates(scope);
      const username = users.find(field => tokens(field).includes("username"))
        || users.find(field => field.type === "email")
        || scope.slice(0, scope.indexOf(pass)).reverse().find(field => users.includes(field));
      // A password-only page is step two of a two-step sign-in (the username
      // was entered on the previous page), so no username field is required.
      if (mode === "inspect") return { ok: true, kind: username ? "both" : "password", hasUser: !!username };
      // Manual save reads the fields only when the user explicitly asks;
      // the username may be empty on a password-only step and is then
      // confirmed or filled in in the app's save dialog.
      if (mode === "capture") {
        if (!pass.value) return { ok: false, reason: "empty" };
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
    if (!user) return { ok: false, reason: "user" };
    setValue(username, user);
    username.focus();
    return { ok: true, kind: "user", hasUser: true };
  }
};
