// 介面測試：以 playwright-core 驅動 headless Chrome，載入 src/index.html，
// 注入假的 window.__TAURI__（記憶體檔案系統，vault_write 與 vault_delete 依 src-tauri/src/vault.rs 的契約模擬，
// 含 usable 判斷、.bak 與 .bin.damaged）。
// 環境變數：PLAYWRIGHT_CORE（playwright-core 的模組路徑）、CHROME_PATH（預設 /usr/bin/google-chrome）。
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const indexUrl = pathToFileURL(path.resolve(here, "../../src/index.html")).href;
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
  const files = new Map();
  try {
    const seed = sessionStorage.getItem("__seed");
    if (seed) { for (const [k, v] of JSON.parse(seed)) files.set(k, Uint8Array.from(v)); sessionStorage.removeItem("__seed"); }
  } catch {}
  const dirs = new Set(["/data"]);
  const clip = [];
  const log = { dialogSave: [], writes: [] };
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
    if (typeof name !== "string" || !/^[A-Za-z0-9_-]+$/.test(name)) throw "badname";
    if (!usable(Uint8Array.from(bytes))) throw "badinput";
    const bin = `/data/vault/${name}.bin`;
    if ((await current(bin)) !== String(expected).toLowerCase()) throw "changed";
    const old = files.get(bin);
    if (usable(old)) files.set(bin + ".bak", old.slice());
    else if (old && !usable(files.get(bin + ".bak"))) files.set(bin + ".damaged", old);
    files.set(bin, Uint8Array.from(bytes));
    return null;
  };
  window.__fake = { files, clip, log, sha };
  window.__TAURI__ = {
    core: { invoke },
    path: { appDataDir: async () => "/data", join: async (...p) => norm(p.join("/")) },
    fs,
    dialog: { save: async o => { log.dialogSave.push(o); return "/export/" + String(o.defaultPath).split("/").pop(); } },
    clipboardManager: { writeText: async t => { clip.push(t); } },
    event: { listen: async () => () => {} },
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
const ids = () => page.$$eval("#ul .it", els => els.map(e => e.dataset.id));
const select = id => page.click(`#ul .it[data-id="${id}"]`);
const fillRec = async (r) => {
  for (const [k, v] of Object.entries(r)) await page.fill("#e_" + k, v);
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

await step("CSV 匯入多筆，ID 互不重複", async () => {
  const rows = ["帳戶類型,帳號名稱,密碼,連結帳戶,姓名,備註"];
  for (let i = 0; i < 40; i++) rows.push(`T${i},csv-user-${i},Csv-Pw-${i}!,,Name${i},note${i}`);
  await clearToast();
  await page.setInputFiles("#fCsv", { name: "x.csv", mimeType: "text/csv", buffer: Buffer.from(rows.join("\n"), "utf8") });
  await answerAuth();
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
  await page.evaluate(async () => {
    const f = window.__fake;
    f.files.set("/data/vault/my.vault.bin", f.files.get("/data/vault/uitest.bin").slice());
    sessionStorage.setItem("__seed", JSON.stringify([...f.files].map(([k, v]) => [k, [...v]])));
  });
  const booted2 = page.waitForEvent("console", { predicate: m => m.text().startsWith("[PW] storeInit"), timeout: SLOW });
  await page.reload();
  await booted2;
  await page.locator("#gate:not([hidden])").waitFor();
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
    sessionStorage.setItem("__seed", JSON.stringify([...f.files].map(([k, v]) => [k, [...v]])));
  }, [k, brokenMain, brokenBak]);
  const booted3 = page.waitForEvent("console", { predicate: m => m.text().startsWith("[PW] storeInit"), timeout: SLOW });
  await page.reload();
  await booted3;
  await page.locator("#gate:not([hidden])").waitFor();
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

await step("全程無 pageerror 與 console error", async () => {
  assert(errors.length === 0, errors.join(" | "));
});

clearTimeout(hardLimit);
await finish(0);
