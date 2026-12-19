// Shared by the popup and tests. page is serialized into the top frame by
// chrome.scripting.executeScript, so it must not close over popup state and
// must stay a function expression: object method shorthand does not survive
// Function.prototype.toString serialization as a callable expression.
globalThis.ArgoVaultFill = {
  page: function (mode, origin, user, password) {
    if (window.top !== window || location.origin !== origin) return { ok: false, reason: "origin" };
    const visible = field => !field.disabled && !field.readOnly && field.getClientRects().length;
    const fields = [...document.querySelectorAll("input")].filter(field =>
      field instanceof HTMLInputElement && visible(field));
    const passwords = fields.filter(field => field.type === "password" &&
      !field.autocomplete.split(/\s+/).includes("one-time-code"));
    if (passwords.length !== 1) return { ok: false, reason: "form" };
    const pass = passwords[0];
    if (pass.autocomplete.split(/\s+/).includes("new-password")) return { ok: false, reason: "form" };
    const form = pass.form;
    const scope = form ? [...form.elements].filter(field =>
      field instanceof HTMLInputElement && visible(field)) : fields;
    if (scope.filter(field => field.type === "password").length !== 1) {
      return { ok: false, reason: "form" };
    }
    if (scope.some(field => field.autocomplete.split(/\s+/).includes("one-time-code"))) {
      return { ok: false, reason: "form" };
    }
    const users = scope.filter(field => ["email", "text", "tel"].includes(field.type) &&
      !/cc-|search|one-time-code/.test(field.autocomplete));
    const username = users.find(field => field.autocomplete.split(/\s+/).includes("username"))
      || users.find(field => field.type === "email")
      || scope.slice(0, scope.indexOf(pass)).reverse().find(field => users.includes(field));
    if (mode === "inspect") return { ok: true, hasUser: !!username };
    const setValue = (field, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      if (setter) setter.call(field, value); else field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    };
    if (username && user) setValue(username, user);
    setValue(pass, password);
    pass.focus();
    return { ok: true, hasUser: !!username };
  }
};
