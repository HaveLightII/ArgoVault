# ArgoVault 專案現況

更新於 2026-12-11。行號以提交 `7ca849a` 為準。  

## 現況

- 最新發行版 0.3.7（Android 版本碼 3007）；桌面安裝檔停在 0.3.6。分支 `main`，遠端 `git@github.com:HaveLightII/ArgoVault.git`。  
- 設計、平台整合、建置與實機驗證紀錄都在 `HANDOFF.md`。該檔仍用於對話介面交接，其中的容器說明、快照指令與 `present_files` 規則不可刪。  
- 2026-12-11 完成全專案檢視。使用者接受下列「待辦」的全部項目，尚未動工；本檔是交接給實作 session 的依據。  
- 專案層 `CLAUDE.md` 尚未建立（待辦 A7）。  

## 決策

| 日期 | 決策 | 說明 |
| --- | --- | --- |
| 2026-12-11 | 不改用自有金鑰簽署 | 使用者決定，未說明理由。發行 APK 維持 uber-apk-signer 內嵌的 debug 金鑰，不必再提 |
| 2026-12-11 | 其餘檢視建議全部接受 | 見「待辦」 |
| 2026-12-11 | 關閉 Android 備份 | 原列於 `HANDOFF.md` 第 9 節「建議但未決定」，現已決定執行（A1） |
| 先前 | App 不自動清除剪貼簿 | 維持。B3 只加敏感旗標，不改這項行為 |

本次由我決定的事：  

- 全域規則指定的範本 `~/.claude/templates/status.md` 在這台主機不存在，本檔未依範本撰寫。  
- 待辦分成兩批：A 批不需實機也不需介面決定，B 批需要其一。  
- 使用者只要求寫本檔，`CLAUDE.md` 列為待辦而未建立；本檔尚未提交。  

## 待辦

類別欄對應全域規則的模型表：「核心」為資料層、安全相關程式碼，「一般」為設定、測試與文件。  

### A 批：不需實機

| 編號 | 類別 | 項目 | 位置與做法 | 檢查 |
| --- | --- | --- | --- | --- |
| A1 | 核心 | 關閉 Android 備份 | `src-tauri/gen/android/app/src/main/AndroidManifest.xml:15-19` 的 `<application>` 加 `android:allowBackup="false"`、`android:fullBackupContent="false"`、`android:dataExtractionRules="@xml/data_extraction_rules"`；新增 `res/xml/data_extraction_rules.xml`，在 `<cloud-backup>` 與 `<device-transfer>` 都排除全部內容 | 建置後檢查合併 manifest（路徑見「本次學到的事」） |
| A2 | 核心 | 寫入加上 fsync | Android：`VaultFiles.kt:72-79` 在 `renameTo` 之前對暫存檔與備份副本 `fd.sync()`；`AutofillSaveActivity.kt:89-92` 的暫存檔同理。桌面：新增 Rust command 負責寫入、`sync_all`、保留 `.bak`、改名，並以開啟時的密文 SHA-256 核對版本；`src/index.html:761-764` 改呼叫它 | `VaultFilesTest` 仍通過；Rust 端加單元測試 |
| A3 | 核心 | 紀錄 ID 加長並檢查重複 | `src/index.html:1111`、`:1327`、`:1511` 的 `hex(rb(4))` 改為 `hex(rb(8))`；新增與 CSV 匯入時遇到已存在的 ID 就重抽。舊紀錄的 ID 不動 | 新增的格式來回測試（A5） |
| A4 | 一般 | 收斂權限與相依套件 | 移除 `tauri-plugin-opener`（`Cargo.toml:22`、`lib.rs:299`、`capabilities/default.json:23`）；`default.json` 的對話框權限只留 `dialog:allow-save`，剪貼簿只留 `clipboard-manager:allow-write-text`；刪除 `package.json:12-16` 的三個 `@tauri-apps/plugin-*` 並更新 lock 檔；刪除 `src/assets/` | 三個平台各建置一次並實測匯出備份與複製 |
| A5 | 一般 | 測試納入倉庫 | `tests/` 新增：Argon2id 與 BLAKE2b 對照、PWV1 至 PWV3 來回、`EN` 字典鍵值檢查（每個 `t("…")` 的鍵都存在）；`package.json` 加 `"test": "node --test tests/"`；把 `HANDOFF.md` 第 10 節提到的 Playwright 腳本一併納入 | `npm test` |
| A6 | 一般 | 倉庫整理 | `README.pdf` 移出版控，改附在 Release，並更新 `HANDOFF.md` 第 11 節的發佈步驟；刪除 `.gitignore:38-39` 重複的 `.vscode/`；根目錄三個未追蹤的空資料夾 `.agents`、`.aws`、`.codex` 確認來源後刪除或忽略 | `git status` 乾淨 |
| A7 | 一般 | 專案層 `CLAUDE.md` | 內容限於：遠端、設計文件指向 `HANDOFF.md`、命名與 Markdown 慣例（`HANDOFF.md` 第 2 節）、釘選版本、檢查指令 | 無 |
| A8 | 一般 | 可重現建置 | 新增 `rust-toolchain.toml`，釘在 F-Droid 設定使用的 1.97.1；兩台主機的 NDK 統一為 `27.2.12479018`；加一支腳本核對 `tauri.conf.json`、`Cargo.toml`、`package.json` 與兩個 lock 檔的版本號一致 | 腳本在目前版本回報一致 |
| A9 | 一般 | CI | 新增 workflow：`npm test`、`cargo test --lib`、Android JUnit；發行改為由標籤觸發（取代每版另開分支，參考 `origin/build/desktop-0.3.6-release` 的 workflow） | workflow 在 `main` 通過 |

### B 批：需要實機或介面決定

| 編號 | 類別 | 項目 | 位置與做法 | 待確認 |
| --- | --- | --- | --- | --- |
| B1 | 核心 | 自動填入的來源信任 | `ArgoAutofillService.kt:159` 目前只在沒有網域時才取 App 簽章，改為一律取得並傳給驗證畫面；某套件第一次提供 `webDomain` 時詢問是否信任它為瀏覽器，記下套件與憑證；未信任前不走就地直接填入（`src/index.html:1187-1188`），來源列（`:1173`）同時顯示 App 名稱與套件。`http` 來源一律顯示清單與警告（`scheme` 已傳入但前端未使用） | 信任清單存放處：自動填入畫面是唯讀的，我建議存原生端 SharedPreferences，由 `PwAF` 新增讀寫方法。新增的詢問文字須加進 `EN` 字典 |
| B2 | 核心 | 主 WebView 加 CSP | `src-tauri/tauri.conf.json:18-20`，起點為 `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src blob:; connect-src ipc: http://ipc.localhost; base-uri 'none'; form-action 'none'` | 三個平台實測。頁面大量使用 `style` 屬性；Tauri 對 `style-src` 注入 nonce 後 `'unsafe-inline'` 可能失效，需要 `dangerousDisableAssetCspModification: ["style-src"]`，這點憑記憶，未查證。Worker 被擋時程式會退回主執行緒 |
| B3 | 一般 | 複製密碼標記為敏感 | `PwBio.kt` 新增帶 `ClipDescription.EXTRA_IS_SENSITIVE` 的複製方法，`src/index.html:673` 的 `copy()` 在 Android 改用它 | Android 13 以上實機確認預覽不顯示明文 |
| B4 | 核心 | 桌面單一實例鎖涵蓋 Linux | 鎖目前在 `src-tauri/src/browser/mod.rs:261-274`，只編譯於 macOS 與 Windows（`lib.rs:286-294`）；移出 `browser` 模組供所有桌面平台使用。取鎖失敗時目前會無鎖繼續（`lib.rs:292`），一併檢討 | Ubuntu 主機實測開第二個視窗 |
| B5 | 核心 | `PwBio` 掛載方式 | `MainActivity.kt:31` 的 `addJavascriptInterface` 改為限定來源的訊息通道，或封鎖主 WebView 的外部導覽；`PwBio.kt:56` 的字串拼接改用 `JSONObject.quote` | 實機重測生物辨識流程（`HANDOFF.md` 8.2 第 8、9 項） |
| B6 | 一般 | 禁止截圖預設開 | `src/index.html:415` 的 `DEF.secure` 改為 `true`。解鎖過一次的既有使用者已有 `settings.json`，不受影響 | 無 |
| B7 | 核心 | 同步監聽迴圈 | `src-tauri/src/sync.rs:127-138` 為序列處理，區網內的連線每次可占住 10 秒。檢視時只指出現象，未提做法；我的建議是縮短驗證前的逾時 | 做法待定 |
| B8 | 核心 | Argon2id 參數 | 目前等於 OWASP 最低建議值（憑記憶，未查證）。現在不動；改用 WebAssembly 時以檔頭版本碼 `0x02` 提高記憶體用量 | 與路線圖的 WebAssembly 項目一起做 |

實作時同步更新 `HANDOFF.md`：第 9 節的 `allowBackup` 改為已決定，第 6、7、11 節依各項變更修訂。  

## 已驗證與未驗證

本次已確認：  

- 自製 Argon2id 與 Node 內建實作比對 4 組、BLAKE2b 比對 16 組，全部一致；本機單次約 1.1 秒。  
- `node --test tests/browser-extension.test.cjs` 3 項通過。  
- 已建置的 release 合併 manifest 沒有 `allowBackup` 屬性。  
- `tauri-plugin-clipboard-manager` 2.4.2 的 Android 端沒有設敏感旗標。  
- 前端只用到 `clipboardManager.writeText`、`dialog.save`、`fs` 的讀寫刪與 `path`，沒有呼叫 opener。  
- `innerHTML` 的寫入點都經過 `esc()`，未發現注入點。  

未執行：`cargo test`、Android JUnit、任何建置與實機測試。  

## 本次學到的事

- 這台 Ubuntu 主機只有 7 GB 記憶體，`cargo` 與 Gradle 建置依全域規則要先問使用者。  
- 全域規則提到的 `~/.claude/templates/`、`~/.claude/packs/`、`~/.claude/scripts/` 在這台主機都不存在。  
- Argon2id 對照：從 `src/index.html` 切出 `/*A2*/` 到 `/*A2END*/`，與 Node 24 的 `crypto.argon2Sync('argon2id', {message, nonce, parallelism: 1, tagLength: 32, memory: 19456, passes: 2})` 比對。  
- BLAKE2b 的 64 位元組輸出可與 `crypto.createHash('blake2b512')` 比對；32 位元組不能用 `outputLength` 取得（會擲出錯誤），改用 Python 的 `hashlib.blake2b(digest_size=32)`。  
- 合併 manifest 在 `src-tauri/gen/android/app/build/intermediates/merged_manifest/universalRelease/processUniversalReleaseMainManifest/AndroidManifest.xml`。  
- Tauri 外掛的原始碼在 `~/.cargo/registry/src/index.crates.io-*/`，可直接查證行為；剪貼簿外掛的 Android 端是 `android/src/main/java/ClipboardPlugin.kt`。  
- `tauri-codegen` 2.8.0 的 `src/embedded_assets.rs` 會為內嵌 script 計算 CSP 雜湊（`inline_scripts`）。  

## 參考資料

以下四筆於 2026-12-11 開啟查證。  

- Android Developers. (n.d.-a). *Back up user data with Auto Backup*. Google. https://developer.android.com/identity/data/autobackup  
- Android Developers. (n.d.-b). *Copy and paste*. Google. https://developer.android.com/develop/ui/views/touch-and-input/copy-paste  
- Android Developers. (n.d.-c). *AutofillService*. Google. https://developer.android.com/reference/android/service/autofill/AutofillService  
- Tauri. (n.d.). *Content Security Policy (CSP)*. https://v2.tauri.app/security/csp/  
