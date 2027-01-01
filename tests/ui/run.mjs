// 介面測試：以 playwright-core 驅動 headless Chrome，載入 src/index.html，
// 注入假的 window.__TAURI__（記憶體檔案系統，vault_write 與 vault_delete 依 src-tauri/src/vault.rs 的契約模擬，
// 含 usable 判斷、.bak 與 .bin.damaged）。
// 環境變數：PLAYWRIGHT_CORE（playwright-core 的模組路徑）、CHROME_PATH（預設 /usr/bin/google-chrome）。
import { createRequire } from "node:module";
import { createHash, randomInt } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const indexUrl = "http://tauri.localhost/index.html";
// 與 Tauri 相同：以 tauri.conf.json 的 CSP 提供頁面，行內 <script> 以 SHA-256 雜湊放行、<style> 加上 nonce
// （tauri-codegen context.rs 的 inject_script_hashes 與 tauri-utils html.rs 的 inject_nonce_token）。
const servePage = () => {
  let html = readFileSync(path.resolve(here, "../../src/index.html"), "utf8");
  const policy = JSON.parse(readFileSync(path.resolve(here, "../../src-tauri/tauri.conf.json"), "utf8")).app.security.csp;
  if (!/script-src[^;]*/.test(policy) || !/style-src[^;]*/.test(policy)) throw new Error("tauri.conf.json 的 CSP 缺少 script-src 或 style-src");
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].filter(m => m[1])
    .map(m => `'sha256-${createHash("sha256").update(m[1].replace(/\r\n?/g, "\n")).digest("base64")}'`);
  const nonce = String(randomInt(2 ** 47));
  html = html.replace(/<style>/g, `<style nonce="${nonce}">`);
  const csp = policy.replace(/script-src[^;]*/, m => `${m} ${hashes.join(" ")}`).replace(/style-src[^;]*/, m => `${m} 'nonce-${nonce}'`);
  return { html, csp };
};
const chromePath = process.env.CHROME_PATH || "/usr/bin/google-chrome";

function loadPlaywright() {
  const req = createRequire(import.meta.url);
  const hint = process.env.PLAYWRIGHT_CORE;
  const tries = hint ? [hint, path.join(hint, "node_modules", "playwright-core")] : [];
  tries.push("playwright-core");
  for (const p of tries) {
    try {
      return req(p);
    } catch {}
  }
  return null;
}

const pw = loadPlaywright();
if (!pw) {
  console.error("找不到 playwright-core：請先安裝，並以環境變數 PLAYWRIGHT_CORE 指向其模組路徑（例如 /tmp/pw/node_modules/playwright-core）。");
  process.exit(2);
}
if (!existsSync(chromePath)) {
  console.error(`找不到 Chrome：${chromePath}（可用環境變數 CHROME_PATH 指定）。`);
  process.exit(2);
}

const fakeTauri = () => {
  document.addEventListener("securitypolicyviolation", e => console.error(`CSP 違規：${e.violatedDirective} ${e.blockedURI}`));
  const files = new Map();
  // 種子由網址帶入（見 reboot），不經 sessionStorage：CI 曾偶發「.damaged 不是舊主檔」，症狀與重新載入後種子未載入相符（未證實）。
  const seed = new URLSearchParams(location.search).get("seed");
  if (seed) {
    for (const [k, v] of JSON.parse(seed)) files.set(k, Uint8Array.from(v));
    history.replaceState(null, "", location.href.split("?")[0]);
  }
  const dirs = new Set(["/data"]);
  const clip = [];
  const log = { dialogSave: [], writes: [], browser: [], listeners: {} }; let browserConnected=false,browserRequest=null;
  const norm = p => String(p).replace(/\/+/g, "/");
  const toHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  const sha = async bytes => toHex(await crypto.subtle.digest("SHA-256", bytes));
  const ENOENT = p => new Error("No such file or directory: " + p);
  const fs = {
    mkdir: async p => { dirs.add(norm(p)); },
    readDir: async p => {
      const d = norm(p) + "/";
      return [...files.keys()].filter(k => k.startsWith(d) && !k.slice(d.length).includes("/"))
        .map(k => ({ name: k.slice(d.length), isFile: true, isDirectory: false, isSymlink: false }));
    },
    readFile: async p => { const k = norm(p); if (!files.has(k)) throw ENOENT(k); return files.get(k).slice(); },
    writeFile: async (p, bytes) => {
      const k = norm(p);
      files.set(k, typeof bytes === "string" ? new TextEncoder().encode(bytes) : Uint8Array.from(bytes));
      log.writes.push(k);
    },
    remove: async p => { const k = norm(p); if (!files.has(k)) throw ENOENT(k); files.delete(k); },
  };
  const ascii = (b, i, n) => String.fromCharCode(...b.slice(i, i + n));
  const usable = b => !!b && b.length >= 48 && (ascii(b, 0, 4) === "PWV3" ? b[4] === 1
    : ascii(b, 0, 4) === "PWV2" || (b.length >= 89 && ascii(b, 16, 5) === "gAAAA"));
  const current = async bin => {
    const main = files.get(bin), bak = files.get(bin + ".bak");
    return usable(main) ? sha(main) : main && usable(bak) ? sha(bak) : "";
  };
  const invoke = async (cmd, args = {}) => {
    if (cmd === "browser_status") return { available:true, connected:browserConnected, path:"/data/browser/extension" };
    if (cmd === "browser_connect") { browserConnected=true; log.browser.push(cmd); return { available:true, connected:true, path:"/data/browser/extension" }; }
    if (cmd === "browser_disconnect") { browserConnected=false; log.browser.push(cmd); return { available:true, connected:false, path:"/data/browser/extension" }; }
    if (cmd === "browser_claim") { const req=browserRequest; browserRequest=null; return req; }
    if (cmd === "browser_fill_complete" || cmd === "browser_generate_complete" || cmd === "browser_finish" || cmd === "browser_return" || cmd === "browser_presented") { log.browser.push([cmd,args,!!document.querySelector("dialog[open]")]); return null; }
    if (cmd === "vault_damaged_delete") {
      const bin=`/data/vault/${args.name}.bin.damaged`, bytes=files.get(bin);
      if (!bytes || await sha(bytes) !== String(args.expected).toLowerCase()) throw "changed";
      files.delete(bin); return null;
    }
    if (cmd === "vault_delete") {
      const { name, expected } = args;
      if (typeof name !== "string" || name === "" || name.includes("/") || name.includes("\0")) throw "badname";
      const bin = `/data/vault/${name}.bin`;
      if ((await current(bin)) !== String(expected).toLowerCase()) throw "changed";
      files.delete(bin + ".damaged");
      files.delete(bin + ".bak");
      files.delete(bin);
      return null;
    }
    if (cmd !== "vault_write") throw "unsupported:" + cmd;
    const { name, bytes, expected } = args;
    if (typeof name !== "string" || !/^[\w\-\u4e00-\u9fff]+$/.test(name)) throw "badname";
    if (!usable(Uint8Array.from(bytes))) throw "badinput";
    const bin = `/data/vault/${name}.bin`;
    if ((await current(bin)) !== String(expected).toLowerCase()) throw "changed";
    const old = files.get(bin);
    if (usable(old)) files.set(bin + ".bak", old.slice());
    else if (old && !usable(files.get(bin + ".bak"))) files.set(bin + ".damaged", old);
    files.set(bin, Uint8Array.from(bytes));
    return null;
  };
  window.__fake = { files, clip, log, sha, bioProfiles:new Set(), setBrowserRequest:req=>{browserRequest=req} };
  // 假生物辨識：預設未啟用任何設定檔，測試把設定檔加入 bioProfiles 後，
  // unlock 直接以主碼回呼（與桌面 shim 相同的 __pwBioDone 協定）。
  window.PwBio = {
    status: () => "ok",
    has: n => window.__fake.bioProfiles.has(n),
    remove: n => window.__fake.bioProfiles.delete(n),
    enroll: (n, secret, title, cancel, id) => { window.__fake.bioProfiles.add(n); window.__pwBioDone(id, "ok", ""); },
    unlock: (n, title, cancel, id) => window.__pwBioDone(id, "ok", btoa("Zx9!kQ7#vLm2$Rt8")),
  };
  window.__TAURI__ = {
    core: { invoke },
    path: { appDataDir: async () => "/data", join: async (...p) => norm(p.join("/")) },
    fs,
    dialog: { save: async o => { log.dialogSave.push(o); return "/export/" + String(o.defaultPath).split("/").pop(); } },
    clipboardManager: { writeText: async t => { clip.push(t); } },
    event: { listen: async (name,fn) => { log.listeners[name]=fn; return () => {}; } },
  };
};

const errors = [];
let passed = 0;
const failed = [];
const ghEscape = s => String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const finish = async code => {
  console.log(`\n${passed} 通過，${failed.length} 失敗，已執行 ${passed + failed.length} 項`);
  if (errors.length) console.log("收集到的錯誤：\n" + errors.join("\n"));
  await Promise.race([browser.close().catch(() => {}), new Promise(r => setTimeout(r, 5000))]);
  process.exit(code);
};
const hardLimit = setTimeout(() => {
  console.log("FAIL 整支腳本超過總時限 240 秒");
  if (process.env.GITHUB_ACTIONS === "true") console.log("::error title=UI test::整支腳本超過總時限 240 秒");
  process.exit(1);
}, 240000);
const step = async (name, fn) => {
  const t0 = Date.now();
  try {
    await fn();
    passed++;
    console.log(`PASS ${name} (${Date.now() - t0} ms)`);
  } catch (e) {
    failed.push(name);
    if (process.env.UI_SHOT) await page.screenshot({ path: `${process.env.UI_SHOT}/${failed.length}.png` }).catch(() => {});
    const msg = String(e.message || e).split("\n").slice(0, 3).join(" / ");
    console.log(`FAIL ${name}: ${msg}`); if (process.env.UI_SHOT) console.log(e.stack);
    if (process.env.GITHUB_ACTIONS === "true") console.log(`::error title=UI test::${ghEscape(`${name}: ${msg}`)}`);
    await finish(1);
  }
};
const assert = (c, m) => { if (!c) throw new Error(m); };

const PW = "Zx9!kQ7#vLm2$Rt8";
const SLOW = 45000;
const browser = await pw.chromium.launch({ executablePath: chromePath, headless: true });
// 產品的 cfg.lang 為空字串時依 navigator.language 決定介面語言（src/index.html autoLang），故固定瀏覽器語系，避免依賴主機語系。
// 產品在 userAgent 含 Macintosh 或 Windows NT 時掛上桌面生物辨識 shim（src/index.html 的 window.PwBio.desktop），
// 啟動時會呼叫假 IPC 沒有模擬的指令；固定為 Linux 的 userAgent，避免依賴主機作業系統。
const userAgent = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const context = await browser.newContext({ locale: "zh-TW", userAgent, viewport: { width: 1100, height: 800 } });
const page = await context.newPage();
page.setDefaultTimeout(SLOW);
page.on("pageerror", e => errors.push("pageerror: " + e.message));
page.on("console", m => { if (m.type() === "error") errors.push("console.error: " + m.text()); });
await page.addInitScript(fakeTauri);
const appHost = u => u.host === "tauri.localhost";
const serveRoute = route => {
  if (new URL(route.request().url()).pathname !== "/index.html") return route.fulfill({ status: 404, body: "" });
  const { html, csp } = servePage();
  return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", headers: { "content-security-policy": csp }, body: html });
};
await page.route(appHost, serveRoute);

const toastText = () => page.locator("#toast").innerText();
const clearToast = () => page.evaluate(() => { const t = document.querySelector("#toast"); clearTimeout(t._t); t.className = ""; t.textContent = ""; });
const waitToast = async re => {
  await page.waitForFunction(s => { const t = document.querySelector("#toast"); return t.classList.contains("on") && new RegExp(s).test(t.textContent); }, re.source);
  return toastText();
};
const answerAuth = async () => {
  await page.locator("#dlgAuth[open]").waitFor();
  await page.fill("#aPw", PW);
  await page.click("#aOk");
  await page.locator("#dlgAuth[open]").waitFor({ state: "detached" });
};
const unlock = async () => {
  await page.fill("#uPw", PW);
  await page.click("#bUnlock");
  await page.waitForFunction(() => !document.querySelector("#vault").hidden);
};
const diskSha = async name => page.evaluate(async n => {
  const b = window.__fake.files.get(`/data/vault/${n}.bin`);
  return b ? window.__fake.sha(b) : null;
}, name);
const disk = (p) => page.evaluate(k => { const b = window.__fake.files.get(k); return b ? [...b] : null; }, p);
const reboot = async () => {
  const seed = await page.evaluate(() => JSON.stringify([...window.__fake.files].map(([k, v]) => [k, [...v]])));
  const booted = page.waitForEvent("console", { predicate: m => m.text().startsWith("[PW] storeInit"), timeout: SLOW });
  await page.goto(indexUrl + "?seed=" + encodeURIComponent(seed));
  await booted;
  assert(!new URL(page.url()).search, "網址仍帶種子");
  await page.locator("#gate:not([hidden])").waitFor();
};
const ids = () => page.$$eval("#ul .it", els => els.map(e => e.dataset.id));
const select = id => page.click(`#ul .it[data-id="${id}"]`);
const fillRec = async (r) => {
  for (const [k, v] of Object.entries(r)) {
    if (k === "notes") await page.fill(".e_note", v);
    else if (k === "url") await page.fill(".e_url", v);
    else await page.fill("#e_" + k, v);
  }
};
const addRecord = async (r, okRe = /已加密儲存|Saved|encrypted/i) => {
  await clearToast();
  await page.click("#bNew");
  await answerAuth();
  await page.locator("#e_accountName").waitFor();
  await fillRec(r);
  await page.click('#dt [data-a="save"]');
  await waitToast(okRe);
};
const PROFILE = "uitest";

const booted = page.waitForEvent("console", { predicate: m => m.text().startsWith("[PW] storeInit"), timeout: SLOW });
await page.goto(indexUrl);
await booted;
await page.locator("#gate:not([hidden])").waitFor();

await step("CSP 生效：行內 style 屬性被擋，違規會記為錯誤", async () => {
  const n = errors.length;
  const reported = page.waitForEvent("console", { predicate: m => m.text().startsWith("CSP 違規：style-src"), timeout: 5000 });
  const color = await page.evaluate(() => {
    const d = document.createElement("div");
    d.innerHTML = '<span style="color: rgb(1, 2, 3)"></span>';
    document.body.append(d);
    const c = getComputedStyle(d.firstChild).color;
    d.remove();
    return c;
  });
  assert(color !== "rgb(1, 2, 3)", "行內 style 未被擋");
  await reported;
  assert(errors.slice(n).some(e => e.includes("CSP 違規")), "違規未記入錯誤");
  errors.splice(n);
});

await step("深色模式：color-scheme 與 select 可讀，密碼遮罩不溢出", async () => {
  await page.emulateMedia({ colorScheme: "dark" });
  const dark = await page.evaluate(() => {
    const sel = document.querySelector("#uSel");
    const cs = getComputedStyle(sel);
    const box = document.createElement("div");
    box.className = "keys mask";
    box.style.width = "210px";
    box.style.wordBreak = "normal";
    box.style.overflowWrap = "normal";
    box.textContent = "••••••••••••";
    document.body.append(box);
    const scrollWidth = box.scrollWidth, clientWidth = box.clientWidth;
    const overflowX = getComputedStyle(box).overflowX;
    box.remove();
    return { scheme: getComputedStyle(document.documentElement).colorScheme,
      bg: cs.backgroundColor, fg: cs.color, scrollWidth, clientWidth, overflowX };
  });
  assert(dark.scheme === "dark", `color-scheme=${dark.scheme}`);
  assert(dark.bg !== "rgb(255, 255, 255)", `select 深色背景仍為白底：${dark.bg}`);
  assert(dark.bg !== dark.fg, `select 文字與背景同色：${dark.fg}`);
  assert(dark.overflowX === "hidden", `密碼框 overflow-x=${dark.overflowX}`);
  assert(dark.scrollWidth <= dark.clientWidth + 1, `密碼遮罩溢出：${dark.scrollWidth} > ${dark.clientWidth}`);
  await page.emulateMedia({ colorScheme: "light" });
  const light = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  assert(light === "light", `color-scheme=${light}`);
  await page.emulateMedia({ colorScheme: null });
});

await step("新安裝：禁止截圖預設為開", async () => {
  await page.click("#bSet");
  await page.locator("#dlgSet[open]").waitFor();
  assert(await page.isChecked("#sSec"), "sSec 未勾選");
  assert(await page.isEnabled("#sSec"), "sSec 被停用");
  await page.click("#sClose");
  await page.locator("#dlgSet[open]").waitFor({ state: "detached" });
});

await step("建立設定檔（PWV3）並進入密碼庫", async () => {
  await page.click('.tabs button[data-t="C"]');
  await page.fill("#cName", PROFILE);
  await page.fill("#cPw", PW);
  await page.fill("#cPw2", PW);
  assert((await page.inputValue("#cFmt")) === "PWV3", "預設格式不是 PWV3");
  await page.click("#bCreate");
  await page.waitForFunction(() => !document.querySelector("#vault").hidden);
  await waitToast(/設定檔已建立/);
  const head = await page.evaluate(() => new TextDecoder().decode(window.__fake.files.get("/data/vault/uitest.bin").slice(0, 4)));
  assert(head === "PWV3", "檔頭是 " + head);
});

let id1, firstSha;
await step("新增紀錄，ID 為 16 個十六進位字元", async () => {
  await addRecord({ accountType: "Mail", accountName: "alice@example.com", password: "p1-Secret!", notes: "n1\nn2" });
  const list = await ids();
  assert(list.length === 1, "清單數量 " + list.length);
  id1 = list[0];
  assert(/^[0-9a-f]{16}$/.test(id1), "ID 格式 " + id1);
  firstSha = await diskSha(PROFILE);
  assert(await disk(`/data/vault/${PROFILE}.bin.bak`), "缺少 .bak");
});

await step("連續儲存多次皆成功（期望值每次更新），.bak 為前一版", async () => {
  for (let i = 2; i <= 4; i++) {
    const before = await disk(`/data/vault/${PROFILE}.bin`);
    await addRecord({ accountType: "Site", accountName: "user" + i, password: "pw-" + i + "-Aa1!" });
    const after = await disk(`/data/vault/${PROFILE}.bin`);
    const bak = await disk(`/data/vault/${PROFILE}.bin.bak`);
    assert(JSON.stringify(after) !== JSON.stringify(before), `第 ${i} 次未寫入`);
    assert(JSON.stringify(bak) === JSON.stringify(before), `第 ${i} 次 .bak 不是前一版`);
  }
  const list = await ids();
  assert(list.length === 4 && new Set(list).size === 4, "清單 " + list.length);
  assert((await diskSha(PROFILE)) !== firstSha, "檔案沒有變");
});

await step("編輯紀錄（含再連續儲存）", async () => {
  await clearToast();
  await select(id1);
  await page.click('#dt [data-a="edit"]');
  await answerAuth();
  await page.locator("#e_accountName").waitFor();
  await page.fill("#e_accountName", "alice-renamed");
  await page.click('#dt [data-a="save"]');
  await waitToast(/已加密儲存/);
  await page.waitForFunction(() => document.querySelector("#dt h2")?.textContent === "alice-renamed");
  await clearToast();
  await page.click('#dt [data-a="edit"]');
  await answerAuth();
  await page.fill("#e_name", "Alice");
  await page.click('#dt [data-a="save"]');
  await waitToast(/已加密儲存/);
  assert((await ids()).includes(id1), "ID 變了");
});

await step("編輯寬限期：開啟後新增與編輯免驗證，刪除仍驗證，到期與關閉失效，設定持久化", async () => {
  const graceOpts = async () => page.$$eval("#sEditGrace option", els => els.map(e => e.value));
  await page.click("#bSet");
  await page.locator("#dlgSet[open]").waitFor();
  assert((await page.inputValue("#sEditGrace")) === "0", "編輯寬限期預設不是關閉");
  assert(JSON.stringify(await graceOpts()) === JSON.stringify(["0", "5", "10", "30", "60"]), "寬限期選項不符");
  await page.selectOption("#sEditGrace", "5");
  await page.selectOption("#sIdle", "30");
  await page.click("#sClose");
  await page.locator("#dlgSet[open]").waitFor({ state: "detached" });
  // 已解鎖時才開啟：第一次編輯仍須驗證，驗證後開始計時
  await select(id1);
  await page.click('#dt [data-a="edit"]');
  await answerAuth();
  await page.locator("#e_accountName").waitFor();
  await page.click('#dt .fa [data-a="cancel"]');
  // 寬限內編輯免驗證
  await page.click('#dt [data-a="edit"]');
  await page.locator("#e_accountName").waitFor();
  assert(!(await page.locator("#dlgAuth[open]").count()), "寬限內編輯不應跳驗證");
  await page.click('#dt .fa [data-a="cancel"]');
  // 寬限內新增免驗證
  await page.click("#bNew");
  await page.locator("#e_accountName").waitFor();
  assert(!(await page.locator("#dlgAuth[open]").count()), "寬限內新增不應跳驗證");
  await page.click('#dt .fa [data-a="cancel"]');
  // 刪除不在寬限內
  const victim = (await ids()).find(i => i !== id1);
  await select(victim);
  await page.click('#dt [data-a="del"]');
  await page.locator("#dlgAsk[open]").waitFor();
  await page.click("#askOk");
  await page.locator("#dlgAuth[open]").waitFor();
  await page.click("#aNo");
  await page.locator("#dlgAuth[open]").waitFor({ state: "detached" });
  assert((await ids()).includes(victim), "取消刪除後紀錄消失");
  // 到期後編輯恢復驗證（閒置已設 30 分鐘，不會先鎖定）
  await page.evaluate(() => {
    const realNow = Date.now.bind(Date);
    window.__nowOff = 301000; window.__realNow = realNow;
    Date.now = () => realNow() + window.__nowOff;
  });
  await select(id1);
  await page.click('#dt [data-a="edit"]');
  await answerAuth();
  await page.locator("#e_accountName").waitFor();
  await page.click('#dt .fa [data-a="cancel"]');
  await page.evaluate(() => { Date.now = window.__realNow; });
  // 設定持久化：重開後仍為 5 分鐘，解鎖起算寬限
  await reboot();
  await unlock();
  await page.click("#bSet");
  await page.locator("#dlgSet[open]").waitFor();
  assert((await page.inputValue("#sEditGrace")) === "5", "編輯寬限期未持久化");
  await page.click("#sClose");
  await page.locator("#dlgSet[open]").waitFor({ state: "detached" });
  await select(id1);
  await page.click('#dt [data-a="edit"]');
  await page.locator("#e_accountName").waitFor();
  assert(!(await page.locator("#dlgAuth[open]").count()), "解鎖後寬限內編輯不應跳驗證");
  await page.click('#dt .fa [data-a="cancel"]');
  // 鎖定失效：鎖定後須重新解鎖（新驗證重新起算），關閉寬限後立即恢復驗證
  await page.click("#bLock");
  await page.waitForFunction(() => !document.querySelector("#gate").hidden && document.querySelector("#vault").hidden);
  await unlock();
  await page.click("#bSet");
  await page.locator("#dlgSet[open]").waitFor();
  await page.selectOption("#sEditGrace", "0");
  await page.selectOption("#sIdle", "5");
  await page.click("#sClose");
  await page.locator("#dlgSet[open]").waitFor({ state: "detached" });
  await select(id1);
  await page.click('#dt [data-a="edit"]');
  await answerAuth();
  await page.locator("#e_accountName").waitFor();
  await page.click('#dt .fa [data-a="cancel"]');
});

await step("複製密碼（clipboardManager.writeText）", async () => {
  await page.click('#dt [data-a="rev"]');
  await answerAuth();
  await page.locator('#dt [data-a="cpw"]').waitFor();
  await clearToast();
  await page.click('#dt [data-a="cpw"]');
  await waitToast(/已複製/);
  const clip = await page.evaluate(() => window.__fake.clip);
  assert(clip.at(-1) === "p1-Secret!", "剪貼簿內容 " + JSON.stringify(clip));
});

await step("刪除紀錄", async () => {
  await clearToast();
  const victim = (await ids()).find(i => i !== id1);
  await select(victim);
  await page.click('#dt [data-a="del"]');
  await page.locator("#dlgAsk[open]").waitFor();
  await page.click("#askOk");
  await answerAuth();
  await waitToast(/已刪除/);
  const list = await ids();
  assert(list.length === 3 && !list.includes(victim), "刪除後 " + list.length);
});

await step("鎖定後重新解鎖，資料仍在", async () => {
  const before = await ids();
  await page.click("#bLock");
  await page.waitForFunction(() => !document.querySelector("#gate").hidden && document.querySelector("#vault").hidden);
  await unlock();
  const after = await ids();
  assert(JSON.stringify(after) === JSON.stringify(before), "清單不同");
});

await step("背景與閒置鎖定以時間戳記判定（計時器被暫停也不失效）", async () => {
  await page.evaluate(() => {
    const realNow = Date.now.bind(Date);
    window.__nowOff = 0; window.__hid = false; window.__realNow = realNow;
    Date.now = () => realNow() + window.__nowOff;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => window.__hid });
  });
  const setHidden = (hid, advanceMs) => page.evaluate(([h, ms]) => {
    window.__hid = h; window.__nowOff += ms;
    document.dispatchEvent(new Event("visibilitychange"));
  }, [hid, advanceMs]);
  const locked = () => page.evaluate(() => !document.querySelector("#gate").hidden && document.querySelector("#vault").hidden);
  await setHidden(true, 0);
  await setHidden(false, 30000);
  assert(!(await locked()), "背景 30 秒（設定 60 秒）不應鎖定");
  await setHidden(true, 0);
  await setHidden(false, 61000);
  assert(await locked(), "背景 61 秒（設定 60 秒）回前景應鎖定");
  await unlock();
  await page.evaluate(() => { window.__nowOff += 301000; dispatchEvent(new Event("focus")); });
  assert(await locked(), "閒置超過 5 分鐘應鎖定");
  await unlock();
  await select(id1);
  await page.click('#dt [data-a="rev"]');
  await answerAuth();
  await page.locator("#cd").waitFor();
  await page.evaluate(() => { window.__nowOff += 31000; dispatchEvent(new Event("focus")); });
  await page.waitForFunction(() => !document.querySelector("#cd"));
  assert(!(await locked()), "密碼逾時只應隱藏，不應鎖定");
  await page.evaluate(() => { Date.now = window.__realNow; delete document.hidden; });
});

await step("CSV 匯入多筆，ID 互不重複", async () => {
  const rows = ["帳戶類型,帳號名稱,密碼,連結帳戶,姓名,備註"];
  for (let i = 0; i < 40; i++) rows.push(`T${i},csv-user-${i},Csv-Pw-${i}!,,Name${i},note${i}`);
  await clearToast();
  await page.setInputFiles("#fCsv", { name: "x.csv", mimeType: "text/csv", buffer: Buffer.from(rows.join("\n"), "utf8") });
  await answerAuth();
  await page.locator("#dlgCsv[open]").waitFor();
  assert((await page.locator("#csvInfo").innerText()).includes("將新增 40 筆"), "CSV 預覽");
  await page.click("#csvOk");
  await waitToast(/已匯入 40 筆/);
  const list = await ids();
  assert(list.length === 43, "筆數 " + list.length);
  assert(new Set(list).size === 43, "ID 重複");
  assert(list.every(i => /^[0-9a-f]{16}$/.test(i)), "ID 格式不符");
});

await step("匯出備份（dialog.save + fs.writeFile）", async () => {
  await clearToast();
  await page.evaluate(() => { document.querySelector(".more").open = true; });
  await page.click("#bExp");
  await waitToast(/已匯出備份與 SHA-256/);
  const r = await page.evaluate(async () => {
    const f = window.__fake, saves = f.log.dialogSave.map(o => o.defaultPath);
    const bin = [...f.files.keys()].find(k => k.startsWith("/export/") && k.endsWith(".bin"));
    const shaFile = [...f.files.keys()].find(k => k.endsWith(".sha256"));
    const disk = f.files.get("/data/vault/uitest.bin");
    return {
      saves, bin, shaFile,
      same: JSON.stringify([...f.files.get(bin)]) === JSON.stringify([...disk]),
      hash: new TextDecoder().decode(f.files.get(shaFile)).trim(),
      want: await f.sha(disk),
    };
  });
  assert(r.saves.length === 2 && /^argovault-uitest-\d{8}\.bin$/.test(r.saves[0]), "defaultPath " + JSON.stringify(r.saves));
  assert(r.same, "匯出內容與磁碟不同");
  assert(r.hash === r.want, "SHA-256 檔不符");
});


await step("紀錄模型：username、多網址、逐筆備註與搜尋 name", async () => {
  await addRecord({ accountType: "Model", accountName: "model-title", username: "model-login", name: "Model Person", password: "Model-Pw-1!" });
  const item = page.locator("#ul .it", { hasText: "model-title" });
  await item.click();
  await page.click('#dt [data-a="edit"]');
  await answerAuth();
  await page.fill(".e_url", "https://one.example");
  await page.click('#dt [data-a="addurl"]');
  await page.locator(".e_url").nth(1).fill("https://two.example");
  await page.fill(".e_note", "first note");
  await page.click('#dt [data-a="addnote"]');
  await page.locator(".e_note").nth(1).fill("second note");
  await clearToast();
  await page.click('#dt [data-a="save"]');
  await waitToast(/已加密儲存/);
  await page.fill("#q", "Model Person");
  assert((await ids()).length === 1, "以 name 搜尋");
  await page.fill("#q", "model-login");
  assert((await ids()).length === 1, "以 username 搜尋");
  await page.fill("#q", "");
  await page.locator("#ul .it", { hasText: "model-title" }).click();
  await page.click('#dt [data-a="rev"]');
  await answerAuth();
  await page.waitForFunction(() => document.querySelector("#dt").innerText.includes("https://two.example"));
  const detail = await page.locator("#dt").innerText();
  for (const want of ["model-login", "https://one.example", "https://two.example", "first note", "second note"])
    assert(detail.includes(want), "詳情缺少 " + want + "：" + detail.replace(/\n/g, " | "));
});

await step("備份提醒：匯出後消失，清除時間後出現且可延後", async () => {
  assert(await page.locator("#backupBar").isHidden(), "剛匯出不應提醒");
  await page.evaluate(() => {
    const bytes = window.__fake.files.get("/data/settings.json");
    const cfg = bytes ? JSON.parse(new TextDecoder().decode(bytes)) : {};
    cfg.backups = {}; cfg.backupSnooze = {}; cfg.backupDays = 30;
    window.__fake.files.set("/data/settings.json", new TextEncoder().encode(JSON.stringify(cfg)));
  });
  await reboot();
  await unlock();
  await page.locator("#backupBar:not([hidden])").waitFor();
  await page.click("#bBackupLater");
  await page.locator("#backupBar").waitFor({ state: "hidden" });
});

await step("CSV 預覽：Chrome 格式、重複略過與 TOTP 不保存", async () => {
  const before = (await ids()).length;
  const csv = "folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n" +
    ",,login,model-title,,,,https://two.example,model-login,Model-Pw-1!,TOTPSECRET\n" +
    ",,login,bitwarden-new,,,,https://bw.example,bw-user,Bw-Pw-1!,\n";
  await page.setInputFiles("#fCsv", { name: "bw.csv", mimeType: "text/csv", buffer: Buffer.from(csv, "utf8") });
  await answerAuth();
  await page.locator("#dlgCsv[open]").waitFor();
  const info = await page.locator("#csvInfo").innerText();
  assert(info.includes("Bitwarden") && info.includes("將新增 1 筆") && info.includes("不支援欄位"), info);
  await clearToast();
  await page.click("#csvOk");
  await waitToast(/已匯入 1 筆/);
  assert((await ids()).length === before + 1, "重複未略過");
});

await step("桌面瀏覽器填入：符合紀錄優先，其他帳號須警示確認", async () => {
  await page.evaluate(() => {
    window.__fake.setBrowserRequest({ id: "fill-1", kind: "fill", url: "https://two.example" });
    window.__fake.log.listeners["browser-pending"]();
  });
  await page.locator("#dlgBrowserFill[open]").waitFor();
  assert((await page.locator("#browserFillSource").innerText()).includes("https://two.example"), "來源");
  await page.fill("#browserFillMaster", PW);
  await page.click("#browserFillUnlock");
  await page.locator("[data-browser-fill]").waitFor();
  assert((await page.locator("[data-browser-fill]").count()) === 1, "符合紀錄只列一筆");
  // Other accounts are behind a toggle with search; choosing one warns about
  // the website mismatch, and cancelling fills nothing.
  await page.click("[data-browser-fill-others]");
  // Zhuyin composition must not rebuild the search input (that breaks the
  // composition apart); filtering happens on compositionend. A real IME
  // cannot run headless, so composition events are dispatched directly.
  await page.evaluate(() => {
    const search = document.querySelector("[data-browser-fill-search]");
    search.focus();
    search.dataset.composing = "1";
    search.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    search.value = "ㄅㄨ";
    search.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
  });
  assert(await page.evaluate(() =>
    document.querySelector("[data-browser-fill-search]")?.dataset.composing === "1"),
    "組字期間搜尋欄被重建");
  assert((await page.locator("[data-browser-fill-other]").count()) > 1, "組字期間不應過濾");
  await page.evaluate(() => {
    const search = document.querySelector("[data-browser-fill-search]");
    search.value = "bw-user";
    search.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "bw-user" }));
  });
  await page.locator("[data-browser-fill-other]").waitFor();
  assert((await page.locator("[data-browser-fill-other]").count()) === 1, "組字結束後過濾其他帳號");
  await page.fill("[data-browser-fill-search]", "bw-user");
  await page.locator("[data-browser-fill-other]").waitFor();
  assert((await page.locator("[data-browser-fill-other]").count()) === 1, "搜尋其他帳號");
  await page.click("[data-browser-fill-other]");
  await page.locator("#dlgAsk[open]").waitFor();
  const warn = await page.locator("#askMsg").innerText();
  assert(warn.includes("https://two.example") && warn.includes("https://bw.example"), "不符警示：" + warn);
  await page.click("#askNo");
  await page.locator("#dlgAsk[open]").waitFor({ state: "detached" });
  assert(await page.locator("#dlgBrowserFill[open]").count() === 1, "取消後清單仍在");
  let calls = await page.evaluate(() => window.__fake.log.browser);
  assert(!calls.some(c => Array.isArray(c) && c[0] === "browser_fill_complete"), "取消不填入");
  await page.click("[data-browser-fill]");
  await page.locator("#dlgBrowserFill[open]").waitFor({ state: "detached" });
  calls = await page.evaluate(() => window.__fake.log.browser);
  const complete = calls.find(c => Array.isArray(c) && c[0] === "browser_fill_complete");
  assert(complete && complete[1].user === "model-login" && complete[1].password === "Model-Pw-1!", JSON.stringify(calls));
  // 完成送出前對話框必須已關閉：Rust 收到完成即把 App 退到背景，
  // 對話框關閉重繪若在隱藏期間進行，叫回時可能黑畫面。
  assert(complete[2] === false, "填入完成送出時對話框仍開著");
  // Confirming the mismatch warning fills the other account.
  await page.evaluate(() => {
    window.__fake.setBrowserRequest({ id: "fill-2", kind: "fill", url: "https://two.example" });
    window.__fake.log.listeners["browser-pending"]();
  });
  await page.locator("#dlgBrowserFill[open]").waitFor();
  await page.fill("#browserFillMaster", PW);
  await page.click("#browserFillUnlock");
  await page.locator("[data-browser-fill-others]").waitFor();
  await page.click("[data-browser-fill-others]");
  await page.fill("[data-browser-fill-search]", "bw-user");
  await page.click("[data-browser-fill-other]");
  await page.locator("#dlgAsk[open]").waitFor();
  await page.click("#askOk");
  // After filling from another account, the app asks whether to link the
  // current website to that record; declining changes nothing.
  await page.locator("#dlgAsk[open]").waitFor();
  const linkAsk = await page.locator("#askMsg").innerText();
  assert(linkAsk.includes("https://two.example") && linkAsk.includes("網站連結"), "連結詢問：" + linkAsk);
  await page.click("#askNo");
  await page.locator("#dlgAsk[open]").waitFor({ state: "detached" });
  await page.locator("#dlgBrowserFill[open]").waitFor({ state: "detached" });
  calls = await page.evaluate(() => window.__fake.log.browser);
  let completes = calls.filter(c => Array.isArray(c) && c[0] === "browser_fill_complete");
  assert(completes.length === 2 && completes[1][1].user === "bw-user" && completes[1][1].password === "Bw-Pw-1!", JSON.stringify(calls));
  assert(completes[1][1].keepOpen === true, "其他帳號填入應延後退到背景");
  assert(calls.some(c => Array.isArray(c) && c[0] === "browser_return"), "詢問後應退回瀏覽器");
  // Accepting the link offer writes the website onto the record, so the
  // next request on the same site lists it as matching, with no new ask.
  const fillOtherAgain = async (id, answer) => {
    await page.evaluate(id => {
      window.__fake.setBrowserRequest({ id, kind: "fill", url: "https://two.example" });
      window.__fake.log.listeners["browser-pending"]();
    }, id);
    await page.locator("#dlgBrowserFill[open]").waitFor();
    await page.fill("#browserFillMaster", PW);
    await page.click("#browserFillUnlock");
    await page.locator("[data-browser-fill-others]").waitFor();
    await page.click("[data-browser-fill-others]");
    await page.fill("[data-browser-fill-search]", "bw-user");
    await page.click("[data-browser-fill-other]");
    await page.locator("#dlgAsk[open]").waitFor();
    await page.click("#askOk");
    await page.locator("#dlgAsk[open]").waitFor();
    await page.click(answer);
    await page.locator("#dlgAsk[open]").waitFor({ state: "detached" });
  };
  await fillOtherAgain("fill-3", "#askOk");
  await waitToast(/網站連結/);
  await page.evaluate(() => {
    window.__fake.setBrowserRequest({ id: "fill-4", kind: "fill", url: "https://two.example" });
    window.__fake.log.listeners["browser-pending"]();
  });
  await page.locator("#dlgBrowserFill[open]").waitFor();
  await page.fill("#browserFillMaster", PW);
  await page.click("#browserFillUnlock");
  await page.locator("[data-browser-fill]").first().waitFor();
  const matching = await page.locator("[data-browser-fill]").allInnerTexts();
  assert(matching.some(text => text.includes("bw-user")), "連結後應列符合網站：" + matching.join(" / "));
  await page.click("#browserFillCancel");
  await page.locator("#dlgBrowserFill[open]").waitFor({ state: "detached" });
  calls = await page.evaluate(() => window.__fake.log.browser);
  completes = calls.filter(c => Array.isArray(c) && c[0] === "browser_fill_complete");
  assert(completes.length === 3, JSON.stringify(calls));
});

await step("桌面請求在視窗被遮住（document.hidden）時仍呈現，hidden／叫回不取消", async () => {
  // 1.2.10 field failure chain: GNOME may not focus the summoned app
  // window, the WebView stays document.hidden, and claim/present used
  // to refuse -- fill fell back with a merged message and save acked
  // success into silence. The dialog must present while hidden, report
  // browser_presented and survive hidden/visible cycles: on macOS the
  // window may not come forward by itself, and clicking the app icon to
  // summon it flipped visibility and ended the save dialog (1.2.11 field
  // failure). Only an explicit cancel or the 90-second TTL may end it.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden",
      { configurable: true, get: () => window.__fakeHidden });
    window.__fakeHidden = true;
    window.__fake.setBrowserRequest({ id: "fill-hidden", kind: "fill", url: "https://two.example" });
    window.__fake.log.listeners["browser-pending"]();
  });
  await page.locator("#dlgBrowserFill[open]").waitFor();
  let calls = await page.evaluate(() => window.__fake.log.browser);
  assert(calls.some(c => Array.isArray(c) && c[0] === "browser_presented" &&
    c[1].id === "fill-hidden" && c[1].ok === true), JSON.stringify(calls));
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")));
  assert(await page.locator("#dlgBrowserFill[open]").count() === 1,
    "從未可見時 hidden 不應取消");
  await page.evaluate(() => {
    window.__fakeHidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    window.__fakeHidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    window.__fakeHidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert(await page.locator("#dlgBrowserFill[open]").count() === 1,
    "曾經可見後 hidden／叫回不應取消填入");
  calls = await page.evaluate(() => window.__fake.log.browser);
  assert(!calls.some(c => Array.isArray(c) && c[0] === "browser_finish" &&
    c[1].id === "fill-hidden"), JSON.stringify(calls));
  await page.click("#browserFillCancel");
  await page.locator("#dlgBrowserFill[open]").waitFor({ state: "detached" });
  calls = await page.evaluate(() => window.__fake.log.browser);
  assert(calls.some(c => Array.isArray(c) && c[0] === "browser_finish" &&
    c[1].id === "fill-hidden" && c[1].reason === "cancelled"), JSON.stringify(calls));
  // Save likewise presents while hidden and reports presented (the save
  // acknowledgement waits for this instead of acking into silence).
  await page.evaluate(() => {
    window.__fake.setBrowserRequest({ id: "save-hidden", kind: "save",
      url: "https://manual.example", user: "hidden-user", password: "Hidden-Pw-1!" });
    window.__fake.log.listeners["browser-pending"]();
  });
  await page.locator("#dlgSiteSave[open]").waitFor();
  calls = await page.evaluate(() => window.__fake.log.browser);
  assert(calls.some(c => Array.isArray(c) && c[0] === "browser_presented" &&
    c[1].id === "save-hidden" && c[1].ok === true), JSON.stringify(calls));
  await page.evaluate(() => {
    window.__fakeHidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    window.__fakeHidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    window.__fakeHidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert(await page.locator("#dlgSiteSave[open]").count() === 1,
    "曾經可見後 hidden／手動叫回不應取消儲存");
  await page.evaluate(() => { delete document.hidden; });
  await page.click("#siteCancel");
  await page.locator("#dlgSiteSave[open]").waitFor({ state: "detached" });
});

await step("嵌入頁框填入：來源顯示頁框與頂層網站，紀錄以頁框網站比對", async () => {
  await page.evaluate(() => {
    window.__fake.setBrowserRequest({ id: "fill-frame", kind: "fill",
      url: "https://two.example", topUrl: "https://forum.example" });
    window.__fake.log.listeners["browser-pending"]();
  });
  await page.locator("#dlgBrowserFill[open]").waitFor();
  const source = await page.locator("#browserFillSource").innerText();
  assert(source.includes("https://two.example") && source.includes("https://forum.example"),
    "頁框與頂層來源：" + source);
  await page.fill("#browserFillMaster", PW);
  await page.click("#browserFillUnlock");
  await page.locator("[data-browser-fill]").first().waitFor();
  const matching = await page.locator("[data-browser-fill]").allInnerTexts();
  assert(matching.some(text => text.includes("model-login")), "以頁框網站比對：" + matching.join(" / "));
  await page.click("#browserFillCancel");
  await page.locator("#dlgBrowserFill[open]").waitFor({ state: "detached" });
});

await step("手動儲存對話框：新增紀錄，更新須確認、取消不覆蓋", async () => {
  const before = (await ids()).length;
  const sendSave = (id, user, password) => page.evaluate(([id, user, password]) => {
    window.__fake.setBrowserRequest({ id, kind: "save", url: "https://manual.example", user, password });
    window.__fake.log.listeners["browser-pending"]();
  }, [id, user, password]);
  await sendSave("save-1", "manual-user", "Manual-Pw-1!");
  await page.locator("#dlgSiteSave[open]").waitFor();
  assert((await page.locator("#siteSource").innerText()).includes("https://manual.example"), "儲存來源");
  assert((await page.locator("#siteUser").inputValue()) === "manual-user", "帳號帶入");
  assert((await page.locator("#sitePassword").inputValue()) === "Manual-Pw-1!", "密碼帶入");
  assert((await page.locator("#sitePassword").getAttribute("type")) === "password", "密碼預設遮罩");
  await page.fill("#siteMaster", PW);
  await clearToast();
  await page.click("#siteSubmit");
  await page.locator("#dlgSiteSave[open]").waitFor({ state: "detached" });
  await waitToast(/已加密儲存/);
  assert((await ids()).length === before + 1, "手動儲存應新增一筆");
  // Same site and username with a changed password asks before updating;
  // cancelling keeps the old password and adds nothing.
  await sendSave("save-2", "manual-user", "Manual-Pw-2!");
  await page.locator("#dlgSiteSave[open]").waitFor();
  await page.fill("#siteMaster", PW);
  await page.click("#siteSubmit");
  await page.locator("#dlgAsk[open]").waitFor();
  assert((await page.locator("#askMsg").innerText()).includes("manual-user"), "更新確認");
  await page.click("#askNo");
  await page.locator("#dlgSiteSave[open]").waitFor({ state: "detached" });
  assert((await ids()).length === before + 1, "取消更新不應新增");
  await sendSave("save-3", "manual-user", "Manual-Pw-2!");
  await page.locator("#dlgSiteSave[open]").waitFor();
  await page.fill("#siteMaster", PW);
  await clearToast();
  await page.click("#siteSubmit");
  await page.locator("#dlgAsk[open]").waitFor();
  await page.click("#askOk");
  await page.locator("#dlgSiteSave[open]").waitFor({ state: "detached" });
  await waitToast(/已加密儲存/);
  assert((await ids()).length === before + 1, "確認更新不應新增");
  // Blank manual save (page without a form): origin only, the user types
  // the username and password in the dialog; empty password is refused.
  await sendSave("save-blank", "", "");
  await page.locator("#dlgSiteSave[open]").waitFor();
  assert((await page.locator("#siteUser").inputValue()) === "", "空白帳號");
  assert((await page.locator("#sitePassword").inputValue()) === "", "空白密碼");
  await page.fill("#siteUser", "blank-user");
  await page.fill("#siteMaster", PW);
  await page.click("#siteSubmit");
  assert((await page.locator("#siteStatus").innerText()).includes("密碼不可為空"), "空密碼拒絕");
  assert(await page.locator("#dlgSiteSave[open]").count() === 1, "拒絕後對話框仍在");
  await page.fill("#sitePassword", "Blank-Pw-1!");
  await page.click("#sitePwEye");
  assert((await page.locator("#sitePassword").getAttribute("type")) === "text", "顯示密碼");
  await page.click("#sitePwEye");
  assert((await page.locator("#sitePassword").getAttribute("type")) === "password", "隱藏密碼");
  await clearToast();
  await page.click("#siteSubmit");
  await page.locator("#dlgSiteSave[open]").waitFor({ state: "detached" });
  await waitToast(/已加密儲存/);
  assert((await ids()).length === before + 2, "空白儲存應新增一筆");
});

await step("桌面瀏覽器生成亂數密碼：核對網站後以生成器設定回傳，取消不生成", async () => {
  const sendGenerate = id => page.evaluate(id => {
    window.__fake.setBrowserRequest({ id, kind: "generate", url: "https://register.example" });
    window.__fake.log.listeners["browser-pending"]();
  }, id);
  await sendGenerate("gen-1");
  await page.locator("#dlgBrowserGenerate[open]").waitFor();
  assert((await page.locator("#browserGenerateSource").innerText()).includes("https://register.example"), "生成來源");
  assert((await page.locator("#browserGenerateText").innerText()).includes("長度"), "生成長度說明");
  await page.click("#browserGenerateCancel");
  await page.locator("#dlgBrowserGenerate[open]").waitFor({ state: "detached" });
  let calls = await page.evaluate(() => window.__fake.log.browser);
  assert(!calls.some(c => Array.isArray(c) && c[0] === "browser_generate_complete"), "取消不生成");
  await sendGenerate("gen-2");
  await page.locator("#dlgBrowserGenerate[open]").waitFor();
  await page.click("#browserGenerateOk");
  await page.locator("#dlgBrowserGenerate[open]").waitFor({ state: "detached" });
  calls = await page.evaluate(() => window.__fake.log.browser);
  const complete = calls.find(c => Array.isArray(c) && c[0] === "browser_generate_complete");
  assert(complete && complete[1].id === "gen-2", JSON.stringify(calls));
  assert(complete[2] === false, "生成完成送出時對話框仍開著");
  const password = complete[1].password;
  assert(password.length >= 12 && password.length <= 64, "生成長度 " + password.length);
  assert(/[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password), "生成字元類別");
  // 生成完成延後退到背景（keepOpen）：儲存對話框隨即開啟並保持前景，
  // 取消後才送 browser_finish 退回瀏覽器；對話框明示 90 秒逾時。
  assert(complete[1].keepOpen === true, "生成完成應延後退到背景");
  await page.evaluate(password => {
    window.__fake.setBrowserRequest({ id: "save-after-gen", kind: "save",
      url: "https://register.example", user: "", password, generated: true });
    window.__fake.log.listeners["browser-pending"]();
  }, password);
  await page.locator("#dlgSiteSave[open]").waitFor();
  assert((await page.locator("#siteStatus").innerText()).includes("90 秒"), "儲存逾時明示");
  assert((await page.locator("#sitePassword").inputValue()) === password, "亂數密碼帶入儲存對話框");
  await page.click("#siteCancel");
  await page.locator("#dlgSiteSave[open]").waitFor({ state: "detached" });
  calls = await page.evaluate(() => window.__fake.log.browser);
  assert(calls.some(c => Array.isArray(c) && c[0] === "browser_finish" &&
    c[1].id === "save-after-gen"), "取消儲存後才退回瀏覽器");
});

await step("儲存對話框選擇既有帳號更新：亂數密碼、搜尋、取消不變更、網站不符警示", async () => {
  const before = (await ids()).length;
  const sendSave = (id, url, user, password, generated) => page.evaluate(([id, url, user, password, generated]) => {
    window.__fake.setBrowserRequest({ id, kind: "save", url, user, password, generated });
    window.__fake.log.listeners["browser-pending"]();
  }, [id, url, user, password, generated]);
  const fillCheck = async (id, url, name) => {
    await page.evaluate(([id, url]) => {
      window.__fake.setBrowserRequest({ id, kind: "fill", url });
      window.__fake.log.listeners["browser-pending"]();
    }, [id, url]);
    await page.locator("#dlgBrowserFill[open]").waitFor();
    await page.fill("#browserFillMaster", PW);
    await page.click("#browserFillUnlock");
    await page.locator("[data-browser-fill]", { hasText: name }).click();
    await page.locator("#dlgBrowserFill[open]").waitFor({ state: "detached" });
    const calls = await page.evaluate(() => window.__fake.log.browser);
    return calls.filter(c => Array.isArray(c) && c[0] === "browser_fill_complete").at(-1)[1];
  };
  // Generated password with a username that matches no record: the dialog
  // hints at updating an existing account instead of saving a duplicate.
  await sendSave("save-gen", "https://manual.example", "wrong-user", "Generated-Pw-9!", true);
  await page.locator("#dlgSiteSave[open]").waitFor();
  assert((await page.locator("#siteStatus").innerText()).includes("選擇既有帳號更新"), "亂數儲存提示");
  assert((await page.locator("#sitePassword").inputValue()) === "Generated-Pw-9!", "亂數密碼帶入");
  await page.fill("#siteMaster", PW);
  await page.click("#siteExisting");
  await page.locator("[data-site-existing]", { hasText: "manual-user" }).waitFor();
  // Matching-site records come first; search covers every record.
  const listed = await page.locator("[data-site-existing]").allInnerTexts();
  assert(listed[0].includes("manual-user") || listed[0].includes("blank-user"), "符合網站優先：" + listed.join(" | "));
  // Same composition guard on the existing-account search.
  await page.evaluate(() => {
    const search = document.querySelector("[data-site-existing-search]");
    search.focus();
    search.dataset.composing = "1";
    search.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    search.value = "ㄅㄨ";
    search.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
  });
  assert(await page.evaluate(() =>
    document.querySelector("[data-site-existing-search]")?.dataset.composing === "1"),
    "組字期間既有帳號搜尋欄被重建");
  await page.evaluate(() => {
    const search = document.querySelector("[data-site-existing-search]");
    search.value = "bw-user";
    search.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "bw-user" }));
  });
  assert((await page.locator("[data-site-existing]").count()) === 1, "組字結束後過濾既有帳號");
  await page.fill("[data-site-existing-search]", "bw-user");
  assert((await page.locator("[data-site-existing]").count()) === 1, "搜尋既有帳號");
  await page.fill("[data-site-existing-search]", "");
  await page.locator("[data-site-existing]", { hasText: "manual-user" }).waitFor();
  // Cancelling the overwrite confirmation changes nothing and keeps the list.
  await page.locator("[data-site-existing]", { hasText: "manual-user" }).click();
  await page.locator("#dlgAsk[open]").waitFor();
  const confirmText = await page.locator("#askMsg").innerText();
  assert(confirmText.includes("manual-user") && confirmText.includes("https://manual.example") && confirmText.includes("舊密碼不會保留"), "更新確認：" + confirmText);
  await page.click("#askNo");
  await page.locator("#dlgAsk[open]").waitFor({ state: "detached" });
  assert(await page.locator("#dlgSiteSave[open]").count() === 1, "取消後對話框仍在");
  // Confirming updates only the password; username and site link stay.
  await clearToast();
  await page.locator("[data-site-existing]", { hasText: "manual-user" }).click();
  await page.locator("#dlgAsk[open]").waitFor();
  await page.click("#askOk");
  await page.locator("#dlgSiteSave[open]").waitFor({ state: "detached" });
  await waitToast(/已更新既有帳號密碼/);
  assert((await ids()).length === before, "更新既有帳號不應新增");
  const filled = await fillCheck("fill-manual", "https://manual.example", "manual-user");
  assert(filled.user === "manual-user" && filled.password === "Generated-Pw-9!", "更新後填入：" + JSON.stringify(filled));
  // Blank dialog (no username): choosing an existing account first asks for
  // the master password; Enter unlocks into the list. A record set for
  // another website warns before overwriting, and cancelling keeps it.
  await sendSave("save-other", "https://other.example", "", "Other-Pw-1!", false);
  await page.locator("#dlgSiteSave[open]").waitFor();
  await page.click("#siteExisting");
  assert((await page.locator("#siteStatus").innerText()).includes("請輸入主碼"), "未解鎖先提示主碼");
  await page.fill("#siteMaster", PW);
  await page.press("#siteMaster", "Enter");
  await page.locator("[data-site-existing-search]").waitFor();
  await page.fill("[data-site-existing-search]", "bw-user");
  await page.locator("[data-site-existing]", { hasText: "bw-user" }).click();
  await page.locator("#dlgAsk[open]").waitFor();
  const warn = await page.locator("#askMsg").innerText();
  assert(warn.includes("警告") && warn.includes("https://other.example") && warn.includes("https://bw.example") && warn.includes("舊密碼不會保留"), "網站不符警示：" + warn);
  await page.click("#askNo");
  await page.locator("#dlgAsk[open]").waitFor({ state: "detached" });
  assert(await page.locator("#dlgSiteSave[open]").count() === 1, "警示取消後對話框仍在");
  await page.click("#siteCancel");
  await page.locator("#dlgSiteSave[open]").waitFor({ state: "detached" });
  const bw = await fillCheck("fill-bw", "https://bw.example", "bw-user");
  assert(bw.password === "Bw-Pw-1!", "取消不變更：" + JSON.stringify(bw));
});

await step("儲存對話框生物辨識只解鎖不自動存入：停留選擇更新，確認才寫入", async () => {
  const before = (await ids()).length;
  const shaBefore = await diskSha(PROFILE);
  await page.evaluate(n => window.__fake.bioProfiles.add(n), PROFILE);
  try {
    await page.evaluate(() => {
      window.__fake.setBrowserRequest({ id: "save-bio", kind: "save",
        url: "https://manual.example", user: "manual-user", password: "Bio-Pw-1!" });
      window.__fake.log.listeners["browser-pending"]();
    });
    await page.locator("#dlgSiteSave[open]").waitFor();
    // Auto biometric prompt unlocks and lists existing accounts, but must
    // not write: dialog stays open, vault bytes and record count unchanged.
    await page.locator("[data-site-existing]", { hasText: "manual-user" }).waitFor();
    assert(await page.locator("#dlgSiteSave[open]").count() === 1, "生物辨識解鎖後對話框應停留");
    assert((await page.locator("#siteStatus").innerText()).includes("已解鎖"), "解鎖後提示選擇");
    assert((await page.locator("#siteBio").innerText()).includes("解鎖"), "生物辨識按鈕應標示解鎖而非儲存");
    assert((await ids()).length === before, "生物辨識解鎖不應新增紀錄");
    assert((await diskSha(PROFILE)) === shaBefore, "生物辨識解鎖不應寫入保管庫");
    // Choosing the existing account still needs the explicit overwrite
    // confirmation before anything is written.
    await page.locator("[data-site-existing]", { hasText: "manual-user" }).click();
    await page.locator("#dlgAsk[open]").waitFor();
    assert((await diskSha(PROFILE)) === shaBefore, "確認前不應寫入");
    await clearToast();
    await page.click("#askOk");
    await page.locator("#dlgSiteSave[open]").waitFor({ state: "detached" });
    await waitToast(/已更新既有帳號密碼/);
    assert((await ids()).length === before, "更新既有帳號不應新增");
    assert((await diskSha(PROFILE)) !== shaBefore, "確認後才寫入");
  } finally {
    await page.evaluate(() => window.__fake.bioProfiles.clear());
  }
});

await step("設定頁顯示瀏覽器連接狀態並可中斷連接", async () => {
  await page.click("#bSet");
  await page.locator("#dlgSet[open]").waitFor();
  assert((await page.locator("#dlgSet").innerText()).includes("目前狀態：未連接"), "未連接狀態");
  await page.click("#bBrowserConnect");
  await page.locator("#bBrowserDisconnect").waitFor();
  await page.click("#bBrowserDisconnect");
  await page.locator("#dlgAsk[open]").waitFor();
  await page.click("#askOk");
  await page.locator("#bBrowserConnect").waitFor();
  assert((await page.locator("#dlgSet").innerText()).includes("目前狀態：未連接"), "中斷後狀態");
  await page.click("#sClose");
});

await step("磁碟檔被外部改動後儲存：顯示衝突訊息且不覆寫", async () => {
  const k = `/data/vault/${PROFILE}.bin`;
  const original = await disk(k);
  const tampered = original.slice();
  tampered[tampered.length - 1] ^= 0xff;
  await page.evaluate(([k, b]) => window.__fake.files.set(k, Uint8Array.from(b)), [k, tampered]);
  const bakBefore = await disk(k + ".bak");
  await clearToast();
  await select((await ids())[0]);
  await page.click('#dt [data-a="edit"]');
  await answerAuth();
  await page.fill("#e_name", "should-not-land");
  await page.click('#dt [data-a="save"]');
  const msg = await waitToast(/設定檔已在其他地方變更/);
  assert(/這次修改未寫入/.test(msg), "訊息 " + msg);
  assert(JSON.stringify(await disk(k)) === JSON.stringify(tampered), "檔案被覆寫");
  assert(JSON.stringify(await disk(k + ".bak")) === JSON.stringify(bakBefore), ".bak 被改動");
  await page.click(`#dt .fa [data-a="cancel"]`);
  await page.evaluate(([k, b]) => window.__fake.files.set(k, Uint8Array.from(b)), [k, original]);
});

await step("vault_write 契約：badname、badinput、空 expected 與不存在檔案", async () => {
  const r = await page.evaluate(async () => {
    const inv = (a) => window.__TAURI__.core.invoke("vault_write", a).then(() => "ok", e => String(e));
    const v = n => [80, 87, 86, 50, ...Array(60).fill(n)];
    return [
      await inv({ name: "a/b", bytes: v(1), expected: "" }),
      await inv({ name: "newone", bytes: [1], expected: "" }),
      await inv({ name: "newone", bytes: v(1), expected: "ab" }),
      await inv({ name: "newone", bytes: v(1), expected: "" }),
      await inv({ name: "newone", bytes: v(2), expected: (await window.__fake.sha(Uint8Array.from(v(1)))).toUpperCase() }),
    ];
  });
  assert(JSON.stringify(r) === JSON.stringify(["badname", "badinput", "changed", "ok", "ok"]), JSON.stringify(r));
  await page.evaluate(() => { for (const k of [...window.__fake.files.keys()]) if (k.includes("/newone.")) window.__fake.files.delete(k); });
});

const delViaUi = async (name, btn) => {
  await clearToast();
  if (btn === "#bDel") await page.evaluate(() => { document.querySelector(".more").open = true; });
  await page.click(btn);
  await page.locator("#dlgAsk[open]").waitFor();
  await page.fill("#askIn", name);
  await page.click("#askOk");
};
const exists = k => page.evaluate(k => window.__fake.files.has(k), k);
const inGateList = n => page.$$eval("#uSel option", os => os.map(o => o.value)).then(l => l.includes(n));

await step("vault_delete 契約：badname、changed、成功與殘留 .bak", async () => {
  const r = await page.evaluate(async () => {
    const f = window.__fake, inv = a => window.__TAURI__.core.invoke("vault_delete", a).then(() => "ok", e => String(e));
    const out = [await inv({ name: "", expected: "" }), await inv({ name: "a/b", expected: "" }), await inv({ name: "a\0b", expected: "" })];
    const v = n => Uint8Array.from([80, 87, 86, 50, ...Array(60).fill(n)]);
    f.files.set("/data/vault/c.d e.bin", v(1)); f.files.set("/data/vault/c.d e.bin.bak", v(2));
    out.push(await inv({ name: "c.d e", expected: "00" }), f.files.has("/data/vault/c.d e.bin"));
    out.push(await inv({ name: "c.d e", expected: (await f.sha(v(1))).toUpperCase() }), f.files.has("/data/vault/c.d e.bin"), f.files.has("/data/vault/c.d e.bin.bak"));
    f.files.set("/data/vault/orph.bin.bak", Uint8Array.of(3));
    out.push(await inv({ name: "orph", expected: "" }), f.files.has("/data/vault/orph.bin.bak"));
    out.push(await inv({ name: "orph", expected: "ab" }));
    return out;
  });
  assert(JSON.stringify(r) === JSON.stringify(["badname", "badname", "badname", "changed", true, "ok", false, false, "ok", false, "changed"]), JSON.stringify(r));
});

await step("外部改動後刪除設定檔：顯示錯誤，檔案與清單都保留", async () => {
  const k = `/data/vault/${PROFILE}.bin`;
  const original = await disk(k);
  const tampered = original.slice();
  tampered[tampered.length - 1] ^= 0xff;
  await page.evaluate(([k, b]) => window.__fake.files.set(k, Uint8Array.from(b)), [k, tampered]);
  await delViaUi(PROFILE, "#bDel");
  const msg = await waitToast(/設定檔已在其他地方變更，未刪除/);
  assert(/請重新開啟 App/.test(msg), "訊息 " + msg);
  assert(await exists(k) && await exists(k + ".bak"), "檔案被刪");
  assert(JSON.stringify(await disk(k)) === JSON.stringify(tampered), "主檔被改");
  assert(!(await page.locator("#vault").isHidden()), "不應鎖定");
  await page.evaluate(([k, b]) => window.__fake.files.set(k, Uint8Array.from(b)), [k, original]);
});

await step("刪除設定檔成功，同名重建後可存檔", async () => {
  const k = `/data/vault/${PROFILE}.bin`;
  assert(await exists(k) && await exists(k + ".bak"), "前置：缺檔");
  await delViaUi(PROFILE, "#bDel");
  await waitToast(/已刪除設定檔/);
  await page.waitForFunction(() => !document.querySelector("#gate").hidden);
  assert(!(await exists(k)) && !(await exists(k + ".bak")), ".bin 或 .bak 仍在");
  assert(!(await inGateList(PROFILE)), "仍在清單");
  await page.click('.tabs button[data-t="C"]');
  await page.fill("#cName", PROFILE);
  await page.fill("#cPw", PW);
  await page.fill("#cPw2", PW);
  await page.click("#bCreate");
  await page.waitForFunction(() => !document.querySelector("#vault").hidden);
  await waitToast(/設定檔已建立/);
  await addRecord({ accountType: "Re", accountName: "after-recreate", password: "Re-Pw-1!" });
  assert((await ids()).length === 1, "筆數");
});

await step("檔名含 . 的設定檔：可解鎖、存檔回報不支援字元且不改檔、可刪除", async () => {
  const dotted = "/data/vault/my.vault.bin";
  await page.evaluate(() => {
    const f = window.__fake;
    f.files.set("/data/vault/my.vault.bin", f.files.get("/data/vault/uitest.bin").slice());
  });
  await reboot();
  await page.selectOption("#uSel", "my.vault");
  await unlock();
  assert((await page.locator("#prof").innerText()) === "my.vault", "設定檔名稱");
  const before = await disk(dotted);
  await clearToast();
  await page.click("#bNew");
  await answerAuth();
  await page.locator("#e_accountName").waitFor();
  await fillRec({ accountName: "dotted-user", password: "Dot-Pw-1!" });
  await page.click('#dt [data-a="save"]');
  const msg = await waitToast(/^設定檔名稱含不支援的字元/);
  assert(/原資料未變更/.test(msg), "訊息 " + msg);
  assert(JSON.stringify(await disk(dotted)) === JSON.stringify(before), "檔案被改動");
  assert(!(await exists(dotted + ".bak")), "不應產生 .bak");
  await page.click(`#dt .fa [data-a="cancel"]`);
  await page.click("#bLock");
  await page.waitForFunction(() => !document.querySelector("#gate").hidden);
  await page.selectOption("#uSel", "my.vault");
  await delViaUi("my.vault", "#bDelG");
  await waitToast(/已刪除設定檔/);
  assert(!(await exists(dotted)), "未刪除");
  assert(!(await inGateList("my.vault")), "仍在清單");
  await page.selectOption("#uSel", PROFILE);
  await unlock();
});

await step("主檔損毀時同名新建：舊位元組留在 .bin.damaged，刪除設定檔後一併消失", async () => {
  const k = "/data/vault/broken.bin";
  const brokenMain = [80, 87, 86, 51, 2, ...Array(80).fill(9)];
  const brokenBak = [1, 2, 3];
  await page.evaluate(([k, m, b]) => {
    const f = window.__fake;
    f.files.set(k, Uint8Array.from(m));
    f.files.set(k + ".bak", Uint8Array.from(b));
  }, [k, brokenMain, brokenBak]);
  await reboot();
  assert(JSON.stringify(await disk(k)) === JSON.stringify(brokenMain), "種子未載入");
  assert(!(await inGateList("broken")), "損毀的設定檔不應出現在清單");
  await clearToast();
  await page.click('.tabs button[data-t="C"]');
  await page.fill("#cName", "broken");
  await page.fill("#cPw", PW);
  await page.fill("#cPw2", PW);
  await page.click("#bCreate");
  await page.waitForFunction(() => !document.querySelector("#vault").hidden);
  await waitToast(/設定檔已建立/);
  assert(JSON.stringify(await disk(k + ".damaged")) === JSON.stringify(brokenMain), ".damaged 不是舊主檔");
  assert(JSON.stringify(await disk(k + ".bak")) === JSON.stringify(brokenBak), "不可用的 .bak 被改動");
  const head = await page.evaluate(k => new TextDecoder().decode(window.__fake.files.get(k).slice(0, 4)), k);
  assert(head === "PWV3", "新主檔檔頭是 " + head);
  await delViaUi("broken", "#bDel");
  await waitToast(/已刪除設定檔/);
  await page.waitForFunction(() => !document.querySelector("#gate").hidden);
  for (const ext of ["", ".bak", ".damaged"]) assert(!(await exists(k + ext)), `broken.bin${ext} 仍在`);
  assert(!(await inGateList("broken")), "仍在清單");
  await page.selectOption("#uSel", PROFILE);
  await unlock();
});

await step("切換為英文介面：流程無漏翻或錯誤", async () => {
  await page.click("#bSet");
  await page.locator("#dlgSet[open]").waitFor();
  await page.selectOption("#sLang", "en");
  await page.waitForFunction(() => document.documentElement.lang === "en");
  await page.click("#sClose");
  await page.locator("#dlgSet[open]").waitFor({ state: "detached" });
  const cjk = /[㐀-鿿]/;
  const hdrText = await page.locator("header.top").innerText();
  assert(!cjk.test(hdrText), "標頭仍有中文：" + hdrText);
  await addRecord({ accountType: "EN", accountName: "english-user", password: "En-Pw-1!" }, /Saved|encrypted/i);
  const t1 = await toastText();
  assert(!cjk.test(t1), "toast 仍有中文：" + t1);
  const list = await ids();
  await select(list.at(-1));
  await page.waitForFunction(() => !!document.querySelector("#dt h2"));
  const dt = await page.locator("#dt").innerText();
  assert(!cjk.test(dt), "詳細頁仍有中文：" + dt);
  await clearToast();
  await page.click("#bLock");
  await page.waitForFunction(() => !document.querySelector("#gate").hidden);
  const gate = await page.locator("#gate").innerText();
  assert(!cjk.test(gate), "解鎖頁仍有中文：" + gate);
  await unlock();
});

// 自動填入（B1）：另開 context，以假的 PwAF 載入同一頁（CSP 相同）。沒有 PwBio，生物辨識不可用，
// 解鎖頁以浮動卡片（body.afq.afGate）呈現並以主碼解鎖，不跳到主 App 畫面；
// 「就地模式下恰有一筆符合直接填入」的分支，以解鎖前把 afAutoFill 設回 true 模擬指紋解鎖後的狀態。
const afUrl = "https://example.com/login", afPw = "Af-Pw-1!";
await step("自動填入：準備含網址的紀錄", async () => {
  await addRecord({ accountType: "AF", accountName: "af-user", url: afUrl, password: afPw }, /Saved|encrypted/i);
});
const afVault = await page.evaluate(() => {
  const b = window.__fake.files.get("/data/vault/uitest.bin");
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
});
const afCtx = await browser.newContext({ locale: "zh-TW", userAgent, viewport: { width: 420, height: 800 } });
await afCtx.route(appHost, serveRoute);
const fakeAf = ({ vault, req, trusted, last }) => {
  document.addEventListener("securitypolicyviolation", e => console.error(`CSP 違規：${e.violatedDirective} ${e.blockedURI}`));
  const st = window.__af = { trusted, trustCalls: 0, filled: null, cancelled: 0, opaque: 0, writes: [], notices: [], remembered: [], vault }; let writeGrant=null;
  window.PwAF = {
    request: () => JSON.stringify(req),
    profiles: () => JSON.stringify(["uitest", "afother"]),
    read: (name, ext) => ((name === "uitest" || name === "afother") && ext === ".bin" ? vault : ""),
    settings: () => JSON.stringify(last ? { last } : {}),
    remember: name => { st.remembered.push(name); return true; },
    trusted: () => st.trusted,
    trust: () => { st.trustCalls++; st.trusted = true; return true; },
    beginWrite: (name, expected) => { writeGrant=[name,expected]; return true; },
    replace: (name, expected, ciphertext, meta) => {
      st.writes.push([name,expected,ciphertext,meta]);
      if (!writeGrant || writeGrant[0]!==name || writeGrant[1]!==expected) return "expired";
      writeGrant=null; st.vault=ciphertext; return window.__afReplaceResult || "ok";
    },
    notice: msg => { st.notices.push(msg); },
    fill: (u, p) => { st.filled = [u, p]; },
    cancel: () => { st.cancelled++; },
    opaque: () => { st.opaque++; },
  };
};
const chrome = { pkg: "com.android.chrome", cert: "ab12", label: "Chrome" };
const afOpen = async (req, trusted = false, last = "") => {
  const p = await afCtx.newPage();
  p.setDefaultTimeout(SLOW);
  p.on("pageerror", e => errors.push("af pageerror: " + e.message));
  p.on("console", m => { if (m.type() === "error") errors.push("af console.error: " + m.text()); });
  await p.addInitScript(fakeAf, { vault: afVault, req, trusted, last });
  const booted = p.waitForEvent("console", { predicate: m => m.text().startsWith("[PW] storeInit"), timeout: SLOW });
  await p.goto(indexUrl);
  await booted;
  return p;
};
const afState = p => p.evaluate(() => ({ ...window.__af }));
const afUnlockInline = async p => {
  await p.locator("#gate:not([hidden])").waitFor();
  await p.fill("#uPw", PW);
  await p.evaluate(() => { afAutoFill = true; document.querySelector("#bUnlock").click(); });
};

await step("自動填入：未信任的瀏覽器先詢問；「這次不信任」後只顯示清單並標示回報者", async () => {
  const p = await afOpen({ domain: "example.com", scheme: "https", ...chrome });
  await p.locator("#afAsk:not([hidden])").waitFor();
  const ask = await p.locator("#afAskSrc").innerText();
  assert(ask.includes("Chrome（com.android.chrome）") && ask.includes("example.com"), "詢問內容 " + ask);
  assert(await p.isVisible("#afTrust") && !(await p.isVisible("#afAskErr")), "信任按鈕");
  await p.click("#afOnce");
  await afUnlockInline(p);
  await p.locator("#afp:not([hidden])").waitFor();
  const st = await afState(p);
  assert(st.filled === null && st.trustCalls === 0, "不應直接填入或加入信任");
  const src = await p.locator("#afSrc").innerText();
  assert(src.includes("回報者：Chrome（com.android.chrome）"), "來源 " + src);
  await p.click("#afUl .afit");
  assert(JSON.stringify((await afState(p)).filled) === JSON.stringify(["af-user", afPw]), "點選後填入");
  await p.close();
});

await step("自動填入：「信任此瀏覽器」後就地模式恰有一筆符合時直接填入", async () => {
  const p = await afOpen({ domain: "www.example.com", scheme: "https", ...chrome });
  await p.locator("#afAsk:not([hidden])").waitFor();
  await p.click("#afTrust");
  assert((await afState(p)).trustCalls === 1, "trust 次數");
  await afUnlockInline(p);
  await p.waitForFunction(() => window.__af.filled !== null);
  assert(JSON.stringify((await afState(p)).filled) === JSON.stringify(["af-user", afPw]), "填入內容");
  assert(await p.locator("#afp").isHidden(), "不應顯示清單");
  await p.close();
});

await step("自動填入：已信任時不詢問；http 網站仍只顯示清單並警告", async () => {
  const p = await afOpen({ domain: "example.com", scheme: "http", ...chrome }, true);
  await p.locator("#gate:not([hidden])").waitFor();
  assert(await p.locator("#afAsk").isHidden(), "不應詢問");
  await afUnlockInline(p);
  await p.locator("#afp:not([hidden])").waitFor();
  assert((await afState(p)).filled === null, "不應直接填入");
  assert(/未加密的 http/.test(await p.locator("#afWarn").innerText()), "缺少 http 警告");
  assert(!(await p.locator("#afSrc").innerText()).includes("回報者"), "已信任時不顯示回報者");
  await p.close();
});

await step("自動填入：取不到 scheme 的網站（Android 8.x）視同不是 https，只顯示清單並提示", async () => {
  const p = await afOpen({ domain: "www.example.com", scheme: "", ...chrome }, true);
  await afUnlockInline(p);
  await p.locator("#afp:not([hidden])").waitFor();
  assert((await afState(p)).filled === null, "不應直接填入");
  const warn = await p.locator("#afWarn").innerText();
  assert(/無法確認此網站使用加密連線/.test(warn) && !/未加密的 http/.test(warn), "提示 " + warn);
  await p.close();
});

await step("自動填入：詢問畫面按下後立刻再點空白處，不會取消流程", async () => {
  const p = await afOpen({ domain: "example.com", scheme: "https", ...chrome });
  await p.locator("#afAsk:not([hidden])").waitFor();
  await p.click("#afOnce");
  const tap = () => p.evaluate(() => { bioBusy = true; document.querySelector("main").click(); });
  await tap();
  assert((await afState(p)).cancelled === 0, "連點的第二下不應取消");
  await p.waitForTimeout(900);
  await tap();
  assert((await afState(p)).cancelled === 1, "之後點空白處仍應取消");
  await p.close();
});

await step("自動填入：App 請求不詢問；取不到簽章時不可信任，取消即結束", async () => {
  const a = await afOpen({ domain: "", scheme: "", pkg: "com.example.app", cert: "cd34", label: "Example" });
  await a.locator("#gate:not([hidden])").waitFor();
  assert(await a.locator("#afAsk").isHidden(), "App 請求不應詢問");
  await a.close();
  const p = await afOpen({ domain: "example.com", scheme: "https", pkg: "com.unknown.browser", cert: "", label: "" });
  await p.locator("#afAsk:not([hidden])").waitFor();
  assert(await p.locator("#afTrust").isHidden(), "不應可信任");
  assert(/無法取得此 App 的簽章/.test(await p.locator("#afAskErr").innerText()), "缺少簽章說明");
  assert((await p.locator("#afAskSrc").innerText()).includes("com.unknown.browser"), "未顯示套件名稱");
  await p.click("#afAskNo");
  assert((await afState(p)).cancelled === 1, "取消");
  await p.close();
});

await step("自動填入：生成亂數密碼卡片不需解鎖，確認後填入、取消即結束", async () => {
  const p = await afOpen({ domain: "register.example", scheme: "https", mode: "generate", hasCurrent: true, targetCount: 2, ...chrome }, true);
  await p.locator("#afGen:not([hidden])").waitFor();
  assert(await p.locator("#gate").isHidden(), "生成不需解鎖");
  const text = await p.locator("#afGenText").innerText();
  assert(text.includes("register.example") && text.includes("長度"), "生成說明 " + text);
  await p.click("#afGenYes");
  const filled = (await afState(p)).filled;
  assert(filled && filled[0] === "" && filled[1].length >= 12 && filled[1].length <= 64, "生成填入 " + JSON.stringify(filled));
  assert(/[a-z]/.test(filled[1]) && /[A-Z]/.test(filled[1]) && /\d/.test(filled[1]), "生成字元類別");
  await p.close();
  // Untrusted browser: the trust question comes first, with generate wording.
  const q = await afOpen({ domain: "register.example", scheme: "https", mode: "generate", hasCurrent: false, targetCount: 2, ...chrome });
  await q.locator("#afAsk:not([hidden])").waitFor();
  assert((await q.locator("#afAskSrc").innerText()).includes("亂數密碼"), "詢問內容");
  await q.click("#afOnce");
  await q.locator("#afGen:not([hidden])").waitFor();
  await q.click("#afGenNo");
  assert((await afState(q)).cancelled === 1, "取消生成");
  await q.close();
});

await step("設定頁列出信任的瀏覽器，可全部清除", async () => {
  const s = await context.newPage();
  s.setDefaultTimeout(SLOW);
  s.on("pageerror", e => errors.push("set pageerror: " + e.message));
  s.on("console", m => { if (m.type() === "error") errors.push("set console.error: " + m.text()); });
  await s.addInitScript(fakeTauri);
  await s.addInitScript(() => {
    const st = window.__trust = { list: [{ pkg: "com.android.chrome", label: "Chrome" }, { pkg: "org.example.gone", label: "" }], cleared: 0 };
    window.PwBio = {
      status: () => "none", has: () => false, remove() {}, lanOk: () => true, lanAsk() {},
      afEnabled: () => true, afSettings() {},
      trustedBrowsers: () => JSON.stringify(st.list),
      clearTrustedBrowsers: () => { st.cleared++; st.list = []; return true; },
    };
  });
  await s.route(appHost, serveRoute);
  const booted = s.waitForEvent("console", { predicate: m => m.text().startsWith("[PW] storeInit"), timeout: SLOW });
  await s.goto(indexUrl);
  await booted;
  await s.click("#bSet");
  await s.locator("#dlgSet[open]").waitFor();
  const list = await s.locator("#afTrustList").innerText();
  assert(list === "Chrome（com.android.chrome）、org.example.gone", "清單 " + list);
  await s.click("#bAfTrustClr");
  await s.locator("#afTrustList", { hasText: "目前沒有信任的瀏覽器" }).waitFor();
  assert((await s.evaluate(() => window.__trust.cleared)) === 1, "清除次數");
  assert((await s.locator("#bAfTrustClr").count()) === 0, "清除後不應有按鈕");
  await s.close();
});


await step("自動填入連結：信任 https 手動選未符合紀錄可連結並填入", async () => {
  const p = await afOpen({ domain: "new.example", scheme: "https", ...chrome }, true);
  await p.locator("#gate:not([hidden])").waitFor();
  await p.fill("#uPw", PW);
  await p.click("#bUnlock");
  await p.locator("#afp:not([hidden])").waitFor();
  await p.locator("#afUl .afit", { hasText: "af-user" }).click();
  await p.locator("#afLink:not([hidden])").waitFor();
  assert((await p.locator("#afLinkText").innerText()).includes("new.example"), "連結來源");
  await p.click("#afLinkYes");
  await p.waitForFunction(() => window.__af.filled !== null);
  const st = await afState(p);
  assert(st.writes.length === 1 && JSON.stringify(st.filled) === JSON.stringify(["af-user", afPw]), JSON.stringify(st));
  await p.close();
});

await step("自動填入連結：未信任或 http 不提供連結，只填入不寫入", async () => {
  for (const [req, trusted] of [
    [{ domain: "new.example", scheme: "https", ...chrome }, false],
    [{ domain: "new.example", scheme: "http", ...chrome }, true]
  ]) {
    const p = await afOpen(req, trusted);
    if (!trusted) {
      await p.locator("#afAsk:not([hidden])").waitFor();
      await p.click("#afOnce");
    }
    await p.locator("#gate:not([hidden])").waitFor();
    await p.fill("#uPw", PW);
    await p.click("#bUnlock");
    await p.locator("#afp:not([hidden])").waitFor();
      await p.locator("#afUl .afit", { hasText: "af-user" }).click();
    await p.locator("#afLink:not([hidden])").waitFor();
    assert(await p.locator("#afLinkYes").isHidden(), "不應提供連結");
    await p.click("#afLinkOnly");
    await p.waitForFunction(() => window.__af.filled !== null);
    assert((await afState(p)).writes.length === 0, "只填入不應寫入");
    await p.close();
  }
});

await step("自動填入連結：App 連結、寫入失敗仍填入", async () => {
  const p = await afOpen({ domain: "", scheme: "", pkg: "com.example.app", cert: "cd34", label: "Example" });
  await p.locator("#gate:not([hidden])").waitFor();
  await p.fill("#uPw", PW);
  await p.click("#bUnlock");
  await p.locator("#afp:not([hidden])").waitFor();
  await p.locator("#afUl .afit", { hasText: "af-user" }).click();
  await p.locator("#afLink:not([hidden])").waitFor();
  await p.evaluate(() => { window.__afReplaceResult = "changed"; });
  await p.click("#afLinkYes");
  await p.waitForFunction(() => window.__af.filled !== null);
  const st = await afState(p);
  assert(st.writes.length === 1 && st.notices.length === 1, JSON.stringify(st));
  await p.close();
});

await step("自動填入：分區、搜尋未綁定紀錄與浮動視窗切換密碼庫", async () => {
  const p = await afOpen({ domain: "new.example", scheme: "https", ...chrome }, true);
  await p.locator("#gate:not([hidden])").waitFor();
  await p.fill("#uPw", PW);
  await p.click("#bUnlock");
  await p.locator("#afp:not([hidden])").waitFor();
  const list = await p.locator("#afUl").innerText();
  assert(list.includes("其他紀錄（未綁定此來源）") && list.includes("af-user"), "未綁定分區 " + list);
  assert((await p.locator("#afProf").innerText()).includes("目前密碼庫"), "目前密碼庫標示");
  await p.fill("#afQ", "zzz-no-match");
  assert((await p.locator("#afUl").innerText()).includes("找不到符合搜尋的紀錄"), "搜尋無結果");
  await p.fill("#afQ", "af-us");
  await p.locator("#afUl .afit", { hasText: "af-user" }).waitFor();
  await p.fill("#afQ", "");
  const cur = await p.locator("#afProfSel").inputValue();
  const other = cur === "uitest" ? "afother" : "uitest";
  await p.selectOption("#afProfSel", other);
  await p.locator("#gate:not([hidden])").waitFor();
  assert(await p.locator("#afp").isHidden(), "切換後應清除清單回解鎖頁");
  assert((await p.locator("#uSel").inputValue()) === other, "解鎖頁應選取新密碼庫");
  await p.fill("#uPw", PW);
  await p.click("#bUnlock");
  await p.locator("#afp:not([hidden])").waitFor();
  assert((await p.locator("#afProf").innerText()).includes(other), "切換後目前密碼庫標示");
  await p.locator("#afUl .afit", { hasText: "af-user" }).click();
  await p.locator("#afLink:not([hidden])").waitFor();
  await p.close();
});

await step("自動填入：全程浮動卡片不跳主畫面，預設上次選擇的密碼庫並記住切換", async () => {
  const p = await afOpen({ domain: "new.example", scheme: "https", ...chrome }, true, "uitest");
  await p.locator("#gate:not([hidden])").waitFor();
  const cls = await p.evaluate(() => document.body.className);
  assert(cls.includes("afq") && cls.includes("afGate"), "解鎖應為浮動卡片 " + cls);
  assert(await p.locator("header.top").isHidden(), "不應顯示主 App 標題列");
  assert((await p.locator("#uSel").inputValue()) === "uitest", "應預選上次選擇的密碼庫");
  assert(await p.isVisible("#afGateNo"), "浮動解鎖卡片應有取消鈕");
  await p.fill("#uPw", "wrong-master");
  await p.click("#bUnlock");
  await p.waitForTimeout(600);
  assert(await p.locator("#gate").isVisible() && await p.locator("header.top").isHidden(), "主碼錯誤仍應停在浮動卡片");
  await p.fill("#uPw", PW);
  await p.click("#bUnlock");
  await p.locator("#afp:not([hidden])").waitFor();
  assert((await afState(p)).filled === null, "主碼解鎖後應顯示清單讓使用者選取，不直接填入");
  assert((await p.locator("#afProf").innerText()).includes("uitest"), "目前密碼庫應為預選的 uitest");
  await p.selectOption("#afProfSel", "afother");
  await p.locator("#gate:not([hidden])").waitFor();
  assert((await p.locator("#uSel").inputValue()) === "afother", "切換後解鎖卡片應選取新密碼庫");
  assert(JSON.stringify((await afState(p)).remembered) === JSON.stringify(["afother"]), "切換應記住上次選擇 " + JSON.stringify((await afState(p)).remembered));
  await p.fill("#uPw", PW);
  await p.click("#bUnlock");
  await p.locator("#afp:not([hidden])").waitFor();
  assert((await p.locator("#afProf").innerText()).includes("afother"), "切換後目前密碼庫標示");
  await p.click("#afNo");
  const st = await afState(p);
  assert(st.cancelled === 1 && st.opaque === 0, "取消回原畫面且不曾還原完整畫面 " + JSON.stringify(st));
  await p.close();
  const q = await afOpen({ domain: "new.example", scheme: "https", ...chrome }, true, "afother");
  await q.locator("#gate:not([hidden])").waitFor();
  assert((await q.locator("#uSel").inputValue()) === "afother", "下次叫出應預選切換後的密碼庫");
  await q.click("#afGateNo");
  assert((await afState(q)).cancelled === 1, "解鎖卡片取消鈕應結束流程");
  await q.close();
});

await step("損毀檔救援：顯示、匯出、救援為新名與刪除保留檔", async () => {
  const s = await context.newPage();
  s.setDefaultTimeout(SLOW);
  s.on("pageerror", e => errors.push("damaged pageerror: " + e.message));
  s.on("console", m => { if (m.type() === "error") errors.push("damaged console.error: " + m.text()); });
  await s.addInitScript(fakeTauri);
  await s.route(appHost, serveRoute);
  const vaultBytes = await page.evaluate(() => [...window.__fake.files.get("/data/vault/uitest.bin")]);
  const seed = JSON.stringify([
    ["/data/vault/uitest.bin", vaultBytes],
    ["/data/vault/uitest.bin.damaged", vaultBytes],
    ["/data/vault/broken.bin.damaged", [1, 2, 3]]
  ]);
  const booted = s.waitForEvent("console", { predicate: m => m.text().startsWith("[PW] storeInit"), timeout: SLOW });
  await s.goto(indexUrl + "?seed=" + encodeURIComponent(seed));
  await booted;
  await s.locator("#damagedBox:not([hidden])").waitFor();
  assert((await s.locator("#damagedList").innerText()).includes("broken.bin.damaged"), "損毀清單");
  await s.locator('[data-dmg="export"][data-name="broken"]').click();
  await s.waitForFunction(() => [...window.__fake.files.keys()].some(k => k.includes("broken.bin.damaged") && k.startsWith("/export/")));
  await s.locator('[data-dmg="rescue"][data-name="uitest"]').click();
  await s.locator("#dlgImp[open]").waitFor();
  assert((await s.inputValue("#iName")).includes("救援"), "救援名稱");
  await s.click("#iOk");
  await s.waitForFunction(() => window.__fake.files.has("/data/vault/uitest-救援.bin"));
  assert(await s.evaluate(() => window.__fake.files.has("/data/vault/uitest.bin.damaged")), "原損毀檔保留");
  await s.locator('[data-dmg="delete"][data-name="broken"]').click();
  await s.locator("#dlgAsk[open]").waitFor();
  assert((await s.locator("#askMsg").innerText()).includes("「broken」"), "刪除提示應明寫設定檔名稱");
  await s.fill("#askIn", "broken.bin.damaged");
  await s.click("#askOk");
  await s.waitForFunction(() => !window.__fake.files.has("/data/vault/broken.bin.damaged"));
  await s.close();
});

await step("全程無 pageerror 與 console error", async () => {
  assert(errors.length === 0, errors.join(" | "));
});

clearTimeout(hardLimit);
await finish(0);
