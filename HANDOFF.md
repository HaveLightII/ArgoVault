# ArgoVault 交接文件

更新於 2026-12-11。0.3.7 版放寬 Android 自動填入的帳號欄辨識（0.3.6 過嚴，部分帳號填不進去）。0.3.6 版修正 Android 只有密碼欄時的自動填入。0.3.5 版加入 Android 儲存彈窗（`42ef200`），可在原網站或 App 上方儲存密碼。原名 PyPasswords（2026-11-11 改名）。本文件不內嵌程式碼，程式以快照檔（第 12 節）一併提供。

## 1. 專案與目前狀態

本機多設定檔密碼庫，是原 Python 命令列程式 `PyPasswords.py` 的 HTML 重寫。前端為單一檔案 `src/index.html`（原生 JavaScript，無外部相依），以 Tauri 2 打包成 Android、macOS、Windows App；也可直接在瀏覽器開啟（資料存 `localStorage`，Tauri 內存 AppData 檔案，以 `window.__TAURI__` 自動切換）。  

- 倉庫：`git@github.com:HaveLightII/ArgoVault.git`（分支 `main`），本機 `~/gits/ArgoVault`。  
- `identifier` 為 `com.havelight.pypasswords`，不可更動（改了等於另一個 App，資料不通）。crate 與 lib 名稱仍是 `pypasswords`、`libpypasswords_lib.so`（建置輸出已確認），刻意不改。  
- 手機：三星（2026-11-14 實測裝置為 SM-T500），arm64；安裝的是以 debug 金鑰簽署的 release APK。  

| 項目 | 狀態 |
| --- | --- |
| F-Droid 收錄申請（2026-12-09） | 維護者已關閉 0.3.6 的申請，指出來源倉庫缺少 Fastlane 資料，且公開開發時間尚短。官方 CI 未執行。建置設定與送審說明已於 2026-12-11 更新為 0.3.7（3007），尚未再送件。[送審紀錄與再申請條件](#f-droid-送審與更新) |
| 基本功能、設定、備份、多選刪除、PIN、返回鍵、圖示 | 實機 OK |
| 查看密碼前是否再輸入主碼（`reauth`） | 實機 OK |
| 生物辨識解鎖 | 實機 OK |
| 改名 ArgoVault | 倉庫與 `strings.xml`、`tauri.conf.json` 已改並建置安裝；使用者未回報桌面名稱 |
| 瀏覽器自動填入 | 實機 OK：已啟用、建議（自訂版面）清楚可見、解鎖正常、僅列符合紀錄、一次點擊即填入 |
| 編輯前主碼對話框生物辨識、編輯頁複製鈕、編輯中離開不鎖庫 | 實機 OK（2026-11-13） |
| macOS 生物辨識解鎖（Touch ID，見 6.6） | 實機 OK（2026-11-14） |
| 裝置對裝置同步（整檔，見 6.8） | Mac 與 Android 17 雙向實機 OK（2026-11-15）；Windows、Android 對 Android 未測 |
| macOS 自動填入 | 2026-11-14 決定放棄（無 Xcode 與簽署憑證） |
| Windows 版 | 建置步驟見 7.1，含 Windows Hello 生物辨識解鎖（6.7）；實機建置與測試 OK（2026-11-14） |
| Windows 自動填入 | 2026-11-14 決定暫緩（候選：全域快速鍵自動輸入、瀏覽器擴充功能）；Windows Hello 已實機通過，可再議 |
| 網站密碼儲存提示（Android `SaveInfo`，見 6.5） | SM-T500（Android 12）Chrome 實機 OK（2026-11-19） |
| 非瀏覽器 App 的自動填入與儲存（見 6.5 末段） | SM-T500 實機（Android 12）以原生測試 App 通過新增、更新確認、更新後回填、詳情顯示與移除連結。Chrome 157 通過網站儲存與回填。連結既有紀錄與簽章不符警告亦已在 SM-T500 與 Android 14 模擬器驗證。SM-A1760 與第三方 App 相容性待測（2026-11-23） |
| Android 以生物辨識為預設解鎖、就地自動填入、記住上次使用的設定檔（見 6.4、6.5） | 2026-12-04 實作；前端流程以 headless Chrome 加假橋接通過 29 項；隨 0.3.3 發行（`versionCode` 3003）；實機 SM-A076B（Android 17）以 adb 驅動通過 8.2 第 8 至 12 項，原生 App 的就地填入與畫面外觀（無法截圖）未驗證 |
| 儲存登入密碼對話框以生物辨識為預設（僅 Android，見 6.5） | 2026-12-05 實作，只改 `src/index.html`；前端流程以 headless Chrome 加假橋接通過 59 項；同日實機 SM-A1760（Android 17，Chrome 160）以 adb 驅動通過 8.2 第 13 項中不需按指紋的部分（自動跳出、取消後對話框仍在且不重跳、驗證中按 Home）；指紋通過後寫入、原生 App 來源未實測；隨 0.3.4 發行（`versionCode` 3004） |
| Android 在來源畫面儲存密碼（0.3.5，`42ef200`，見 6.5、8.2） | SM-A1760（Android 17）獨立測試套件已用主碼完成新增、更新、連結與取消。從系統儲存提示到實際指紋通過及寫入的完整流程仍待實機驗證。 |
| 桌面 Chrome／Edge 儲存網站密碼（擴充功能，見 6.9） | macOS Chrome 與 Edge 實測 OK；Windows 僅在 Wine 驗證原生通訊，實機待驗證 |

## 2. 使用者偏好（需遵守）

- 一律繁體中文（台灣用語），禁止表情符號；避免大陸用語，無台灣譯名時保留英文原詞。  
- 程式碼簡潔優先，函數與變數用 camelCase；數學式用 LaTeX。  
- 指令列區塊內不寫註解；需解釋時於區塊後以「行號：說明」條列。  
- Markdown：標題僅一個 `#`，次標題 `##`、`###`；段落行尾加兩個空格；標題、列表、表格前後留空白行；表格附 `| --- |`；內文中的 `\n`、`\t`、反斜線以反引號包裹。  
- 事實性主張優先引用可信來源（APA 第七版）；不確定時主動標示；使用者前提有誤時直接指出；以使用者最新指示為準。  
- 條件式需求（例如「有效能優勢才做」）必須以實測數據判斷並回報。  
- 使用者上傳檔案並要求修改時，交付完整修改後的檔案，不要求使用者再跑修補腳本；交付用 `present_files`，不用 `Artifact` 發布。  
- 使用者常貼終端機輸出，回答前逐行核對並指出實際問題；不要建議把輸出重導向到 `$(tty)`（曾因此誤建 `a`、`not`、`tty` 三個檔案），`git` 長輸出用 `--no-pager`。  
- 簽署 APK 用 `java -jar ~/bin/uber-apk-signer-1.3.0.jar -a <未簽署 APK>`（內嵌 debug 金鑰）。  
- 每完成一個步驟就更新本文件，並盡量精簡（不影響交接的前提下）；同時列出交接附檔與快照指令（第 12 節）。  
- 建置主機有兩台：Ubuntu 26.04（bash，Android 建置）與 macOS 27（zsh，只有 Command Line Tools，無 Xcode、無簽署憑證；macOS 版建置，也可建置 Android：`ANDROID_HOME=~/Android/Sdk`、NDK `28.2.13676358`、JDK 17，簽署工具檔名為 `~/bin/uber-apk-signer.jar`，同為 1.3.0 版與同一把內嵌 debug 金鑰，可覆蓋安裝），指令以當前主機為準。專案實際路徑 `~/gits/ArgoVault`（使用者曾把舊名打成 `~/PyPassword`）。GitHub 帳號 `HaveLightII`。  

## 3. 資料格式

設定檔名稱規則 `[\w\-\u4e00-\u9fff]+`。三種格式皆由檔頭自我描述；介面一律稱 PWV1 至 PWV3，程式內部識別值為 `"FERNET"`、`"PWV2"`、`"PWV3"`，不可更動。  

| 名稱 | 檔案位元組配置 | 金鑰衍生與加密 |
| --- | --- | --- |
| PWV1（Fernet 格式） | `SALT(16)` + Fernet token（ASCII urlsafe base64，開頭 `gAAAA`），無 MAGIC | PBKDF2-HMAC-SHA256，600000 次，32 位元組 |
| PWV2 | `"PWV2"` + `SALT(16)` + `NONCE(12)` + 密文含 tag | PBKDF2-HMAC-SHA256，600000 次，AES-256-GCM |
| PWV3（預設） | `"PWV3"` + `0x01` + `SALT(16)` + `NONCE(12)` + 密文含 tag | Argon2id（19456 KiB、2 次、1 lane、32 位元組、0x13），AES-256-GCM |

- 明文為 JSON `{"records":[...]}`；紀錄欄位 `id`（`token_hex(4)`）、`accountType`、`accountName`、`password`、`linkedAccount`、`name`、`notes`（字串陣列），另有選填 `url`（網站網址，自動填入比對用；舊資料沒有）與選填 `apps`（已連結的 Android App，陣列，每項 `{pkg, cert, label}`；`cert` 為簽署憑證 SHA-256 十六進位，多重簽署時排序後以逗號相接）。  
- 空資料庫最小長度：PWV2、PWV3 為 28 位元組（曾誤設 44，導致空庫無法解鎖）。  
- 備份：匯出預設檔名 `argovault-<設定檔>-<YYYYMMDD>.bin`（本地日期），檢查碼另存 `<實際儲存檔名>.sha256`（使用者在儲存對話框改名時跟著變；仍會跳第二次儲存對話框，因為檔案系統權限只涵蓋對話框選定的路徑。Android 的 content URI 認不出檔名時退回預設名稱）。匯入時若檔名符合 `argovault-<名稱>-<8 位數字>`，建議的設定檔名稱自動還原為 `<名稱>`。CSV 匯入欄位 `帳戶類型,帳號名稱,密碼,連結帳戶,姓名,備註`，另可選 `網址`；含「備註」的欄名皆為備註，單欄以 `;` 或 `；` 分隔。  
- 密碼生成：長度 12 至 64；英數字加 `!@#$%^&*()-_=+[]{}`；須同時含小寫、大寫、數字、符號。  
- 儲存位置：Tauri 內 `<AppData>/vault/<設定檔>.bin`（Android 上 AppData 實測就是 App 資料目錄根，`run-as` 列出 `./vault/...`），瀏覽器內 `localStorage` 鍵 `pwv:<profile>`（值為 base64）。設定在 `<AppData>/settings.json`（瀏覽器 `pwv-settings`）。  

## 4. 功能、設定與安全設計

### 4.1 功能

- 設定檔：建立（選 PWV3、PWV2、PWV1，主碼二次確認，離線弱密碼檢查可關）、解鎖、匯入、刪除。紀錄：新增、編輯、單筆與多選刪除、依帳號名稱或帳戶類型搜尋（不分大小寫、部分比對，`searchHit`）、備註（textarea，每行一筆）。  
- 刪除（單筆、多選、資料庫）依序要求確認、PIN（已設定時）、主碼；刪資料庫另須輸入完整名稱。  
- 裝置對裝置同步（僅 Tauri）：「更多」的「分享至其他裝置」與「從其他裝置同步」（解鎖頁也有後者），見 6.8。  
- 「更多」選單：匯出備份（`.bin` 與 `.sha256`，Tauri 走系統儲存對話框並讀回驗證）、匯入備份（隱藏檔案選擇器，彈窗顯示檔名、大小、檔頭、偵測格式與 SHA-256）、匯入 CSV、轉換加密格式（新 salt，先解密比對，舊檔留 `.bin.bak`）、變更主碼、多選刪除、生物辨識解鎖啟用或停用。  
- 「生成密碼」對話框、強度條（可關）、中英文介面（跟隨系統或手動，立即切換）。  
- 所有 `confirm`、`prompt` 皆為自製 `<dialog id="dlgAsk">`；全頁 `user-select:none`（輸入框與 SHA-256 欄位例外）；`isEnter` 處理 Enter（忽略輸入法組字）。  

### 4.2 設定項目（`cfg`，讀取時逐項驗證，不合法退回預設）

| 設定 | 預設 | 說明 |
| --- | --- | --- |
| 語言 | 跟隨系統 | 繁體中文、English |
| 預設加密格式 | PWV3 | 建立表單預設；方向不限，選 PWV1 或 PWV2 會降級 |
| 解鎖時自動轉換為預設格式（`auto`） | 關 | 轉換失敗只顯示錯誤；自動填入模式不轉換 |
| 啟用密碼強度檢查（`weak`） | 開 | 控制弱主碼警告與強度條 |
| 生成密碼預設長度（`len`） | 20 | 12 至 64 |
| 禁止截圖與螢幕錄影（`secure`） | 關 | 僅 Android，見 6.2 |
| 閒置自動鎖定（`idle`） | 5 分 | 1、3、5、10、30 |
| 切到背景後鎖定（`bg`） | 1 分 | 30 秒、1、5、15 分；刻意不提供「立即」，因系統檔案對話框會讓 App 進背景 |
| 查看密碼顯示時間（`rev`） | 30 秒 | 15、30、60 |
| 查看密碼前需再輸入主碼（`reauth`） | 開 | 關閉時解鎖後保留不可匯出的 `CryptoKey`（`S.ses`），查看密碼不再詢問；新增、編輯、刪除、匯入 CSV、變更主碼、轉換格式一律仍要求；鎖定、轉換、變更主碼、重新開啟此設定、還原預設都會清除 |
| 自動填入的帳號欄位（`afUser`） | `accountName` | 或 `linkedAccount`；僅 Android 設定頁顯示 |
| 複製密碼後提醒清除剪貼簿（`clip`） | 開 | App 不自動清除（使用者決定） |
| 刪除用 PIN（`pin`） | 未設定 | 4 至 8 位數字，PBKDF2-SHA256 100000 次雜湊；只防誤刪，不保護資料 |

「還原預設值」保留語言與 `last`，有 PIN 時須先輸入。`cfg.last` 沒有介面：記錄上次解鎖或建立的設定檔名稱（`cfgLast`），`refreshGate` 優先選取它；自動填入畫面只讀取、不寫入。刻意不做主題手動切換：狀態列底色來自 Android 資源 `values`、`values-night`，跟隨系統。  

### 4.3 安全設計（使用者明確要求）

- 解鎖後記憶體只保留清單中繼資料（`id`、`accountType`、`accountName`、`name`）；例外是 `reauth` 關閉時的 `S.ses`。  
- 主碼輸入後立即轉 `Uint8Array` 並清空輸入框，用畢 `fill(0)`；Argon2id 在 Blob Worker 執行，緩衝運算後清零，Worker 用完即終止。JavaScript 無法保證覆寫字串記憶體。  
- 查看密碼預設遮罩，自動隱藏並倒數；編輯期間只保留不可匯出的 `CryptoKey`，儲存時重新解密最新資料後合併，編輯表單閒置 120 秒取消。  
- `pagehide` 立即鎖定；進背景立即清除已顯示密碼與編輯表單，超過設定時間整體鎖定。  
- App 將密文寫入暫存檔並讀回比對，保留可用的 `.bin.bak` 後才替換主檔。Android 主畫面的 `VaultWrite` 和儲存彈窗共用 `VaultFiles.change`，寫入前會檢查剛才開啟的密文版本（見 6.5）。

## 5. `index.html` 結構與不可破壞的約定

由上而下：`<style>`（`:root` 設計 token、深色模式、480px 與 820px 斷點）、HTML（`#gate`、`#afp`、`#vault`、各 `dialog`、`#busy`、`#toast`）、`/*A2*/…/*A2END*/`（BLAKE2b 與 Argon2id）、`argon2Async`、`/*CORE*/…/*COREEND*/`（`hdr`、`derive`、`unseal`、`seal`、`openVault`）、設定與多語系、儲存層、事件與介面、啟動區塊。  

- `/*A2*/` 與 `/*A2END*/` 各只能出現一次（程式內以字串拼接避免自我比對），且 HTML 不可被壓縮或改寫：Worker 以 `document.currentScript.textContent` 切出 A2 區段。  
- 新增任何使用者看得到的字串，必須同時加進 `EN` 字典（以中文原句為鍵）；`toast()`、`work()`、`Error.message` 都會經 `t()`；標記 `data-nt` 的元素由 JS 填入，不經 `trDom`，產生時就呼叫 `t()`。  
- `storeGet` 與 `rawVault` 是同步函式，依賴啟動時載入的 `vaultCache`，不可改成非同步。  
- `askDlg` 與 `ask` 的 `onclose` 必須寫成 `if(!d.open)`，否則連續兩次使用同一對話框時，前一次延後送出的 `close` 事件會被當成第二次的取消。  
- `authOpen(reason, soft)`：`soft` 為真（只有查看密碼）、`reauth` 為假且 `S.ses` 與檔頭 `fmt`、`salt` 相符時，直接 `unseal`，否則退回詢問主碼；成功後若 `reauth` 為假就快取金鑰。  
- `ask(reason, bio)`：`bio` 為真且該設定檔已註冊生物辨識時，`#dlgAuth` 顯示「生物辨識驗證」鈕，成功即以主碼位元組走原流程；只有 `authOpen` 傳 `true`（查看、新增、編輯、刪除、匯入 CSV 皆可用，啟用生物辨識與變更主碼不用）。失敗訊息顯示在對話框內 `#aErr`（對話框在 top layer，`toast` 會被蓋住）；驗證後主碼無法開庫則停用註冊。  
- 解鎖流程為 `doUnlock(name, pw, fromBio)`（主碼與生物辨識共用）；生物辨識解鎖後無法開庫（主碼已變）會自動停用該設定檔的註冊。  
- Android 生物辨識預設（`bioFirst()`：有 `PwBio`、非桌面 shim、狀態 `ok`）：`bioAuto()` 在解鎖頁選定的設定檔已註冊時直接呼叫 `bioUnlock()`（與「生物辨識解鎖」鈕共用）。觸發點只有三處：主程式啟動、主程式回到前景（`visibilitychange`）、自動填入畫面啟動；手動鎖定與切換設定檔都不觸發。防護：`bioBusy`（進行中）、`bioAt`（驗證視窗關閉後 1.5 秒內不重跳）、`bioHold`（由本頁開啟檔案選擇器或儲存對話框，回來時略過一次）、有對話框或 `#busy` 時不跳。`ask()` 在 `#aBio` 可用時同樣自動點按，取消後才聚焦主碼欄。`presentSiteSave()` 在 `#dlgSiteSave` 出現時，若預選設定檔已註冊、帳號欄非空且沒有進行中的驗證（`bioBusy`），直接呼叫 `saveSiteLogin(true)`（與「使用生物辨識儲存」鈕共用）；只在對話框出現時跳一次，切換設定檔不跳，以生物辨識嘗試而未完成儲存時聚焦主碼欄。
- 就地自動填入（`body.afq`）：`<body>` 開頭的小段 script 在 `window.PwAF` 存在時就設定 `af afq`（避免完整畫面閃現）並掛上 `error` 保險。`afq` 期間頁面透明，`.top` 與 `#gate` 隱藏，`#afp` 以卡片呈現。需要主碼或失敗的每一條路徑都必須呼叫 `afShow()`（移除 `afq`、呼叫 `PwAF.opaque()`），否則使用者會面對看不見卻攔截觸控的畫面；全域 `error`、`unhandledrejection` 也會呼叫。另有一個 `document` 層的 `click` 處理：就地模式下驗證進行中（`bioBusy`）或卡片已顯示時，點到 `html`、`body`、`main`（卡片以外的空白處）即 `PwAF.cancel()`，確保透明畫面隨時有出口；「解鎖中」期間不受理，完整畫面不受影響。  
- 橋接物件（不存在時相關按鈕隱藏）：`window.PwBio`（生物辨識與自動填入設定；Android 為原生橋接，macOS 與 Windows Tauri 為前端 shim，見 6.6、6.7）、`window.WebsiteSave`（僅 Android，`AutofillSaveActivity` 以 `WebViewCompat.addWebMessageListener` 掛上，傳遞待儲存的網站或原生 App 登入資料，前端對話框 `#dlgSiteSave`）、`window.PwAF`（僅 Android）（自動填入模式，`body.af`，只讀，解鎖後 `afList` 顯示比對清單，不建立 `S`）。
- 過去的陷阱：`lock()` 內不可引用不存在的元素 ID；鍵盤 `onkeydown` 對非 Enter 鍵不可 `return false`（會擋住倒退刪字）；`unseal` 最小長度 28。  

## 6. 平台整合（6.1 至 6.5 為 Android，6.6 起為桌面與跨平台）

### 6.1 檔案與職責

| 檔案（相對於 `src-tauri/gen/android/app/`） | 職責 |
| --- | --- |
| `src/main/java/com/havelight/pypasswords/MainActivity.kt` | 狀態列內縮、`FLAG_SECURE`（監看 `secure.flag`）、返回鍵攔截、`onWebViewCreate` 掛上 `PwBio` 與 `VaultWrite` 訊息通道 |
| 同目錄 `PwBio.kt` | 生物辨識橋接（Keystore 加 `BiometricPrompt`）、`afEnabled()`、`afSettings()`、`lanOk()`、`lanAsk()` |
| 同目錄 `WebsiteSave.kt` | 網站登入資料暫存於程序記憶體，以限時（90 秒）、單次票證交給儲存彈窗 |
| 同目錄 `AutofillSaveActivity.kt`、`VaultFiles.kt` | 透明儲存視窗、一次性領取登入資料、核對密文版本與原子替換 |
| 同目錄 `ArgoAutofillService.kt` | `AutofillService`：解析欄位與 `webDomain`，回傳需驗證的 `Dataset`，附 `SaveInfo`；`onSaveRequest` 交給 `WebsiteSave` |
| 同目錄 `AutofillAuthActivity.kt` | 驗證畫面：透明視窗加透明 WebView，載入 `assets/argovault-af.html`；內含 `PwAF` 橋接 |
| `src/main/res/xml/autofill_service.xml` | 自動填入服務設定 |
| `src/main/res/layout/autofill_item.xml` | 自動填入建議的 `RemoteViews` 版面（固定深藍底 `#234E70`、白字、App 圖示，不隨系統主題） |
| `src/main/res/values/themes.xml` | `Theme.pypasswords.Autofill`：驗證畫面的透明視窗（`windowIsTranslucent`、無轉場動畫、背景調暗 0.4） |
| `src/main/AndroidManifest.xml` | `INTERNET`、`USE_BIOMETRIC`、`ACCESS_LOCAL_NETWORK`、`QUERY_ALL_PACKAGES` 權限、服務、填入驗證與儲存彈窗宣告。兩個 Activity 共用透明主題及 `configChanges`，可在旋轉時保留畫面 |
| `build.gradle.kts` | `androidx.biometric:1.1.0`、`androidx.webkit:1.14.0`、`minSdk = 24`、`compileSdk`／`targetSdk = 37`、任務 `syncAutofillAsset`（把 `src/index.html` 複製成 `assets/argovault-af.html`，掛在 `preBuild`） |
| `proguard-rules.pro` | 保留 `PwBio`、`PwAF`、`AutofillVault` 與儲存彈窗 `SaveVault` 的 `@JavascriptInterface` 方法 |
| `src/test/java/com/havelight/pypasswords/VaultFilesTest.kt` | JUnit 測試涵蓋過期的替換與刪除請求，以及從備份復原後的寫入 |

### 6.2 禁止截圖

JS 把 `1` 或 `0` 寫入 `<AppData>/secure.flag`；`MainActivity` 在 `onCreate` 讀取並對視窗加減 `FLAG_SECURE`，以 `FileObserver` 監看（同時監看 `filesDir` 作保險），切換即時生效。依賴「`appDataDir` 就是 `dataDir`」（`run-as ls` 已支持）。最近工作畫面縮圖會變黑，屬預期。  

`AutofillWindow` 會為填入驗證畫面和儲存彈窗設定 `FLAG_SECURE`。主畫面關閉「禁止截圖與螢幕錄影」時，這兩個視窗仍有截圖保護。

### 6.3 返回鍵

JS `window.__pwBack()` 回傳 `true` 表示已處理；`MainActivity` 以 `OnBackPressedCallback` 攔截並 `evaluateJavascript`，結果不是 `"true"` 就 `finish()`。WebView 由走訪 `android.R.id.content` 取得。  

- 順序：先關最上層對話框（檢查順序 `#dlgSync`、`#dlgAsk`、`#dlgSiteSave`、`#dlgAuth`、`#dlgConv`、`#dlgPw`、`#dlgImp`、`#dlg`、`#dlgSet`，以其取消鈕 `click()`）；運算中不處理；編輯表單取消；多選結束；詳情回清單；搜尋有字則清空；清單最上層 `lock()` 並留在解鎖頁（2026-11-14 起不再退出，實機 OK）；建立分頁（已有設定檔）回解鎖分頁；解鎖頁退出。  

### 6.4 生物辨識解鎖（已實機驗證）

- 不用 Tauri 外掛。官方 `tauri-plugin-biometric` 只回傳成功或失敗、不保管金鑰，無法解開 vault（Tauri, n.d.-a）；改為自寫橋接。  
- 啟用：先以主碼驗證，再把主碼位元組交給 `PwBio.enroll`；原生端建立每設定檔一把 Keystore AES-256-GCM 金鑰（`setUserAuthenticationRequired(true)`、`setInvalidatedByBiometricEnrollment(true)`，Android 11 以上 `setUserAuthenticationParameters(0, AUTH_BIOMETRIC_STRONG)`），經 `BiometricPrompt` 加 `CryptoObject` 通過後加密主碼，密文與 IV 存私有 `SharedPreferences`（`pw_bio`），別名為設定檔名 SHA-256 前 32 個十六進位字元。  
- 包裝主碼而非衍生金鑰：轉換格式與重新加鹽不會使其失效。主碼變更後前端以新主碼重新註冊（取消則停用）；新增指紋、密文遺失、解密後無法開庫都會清除註冊並提示。建立同名、匯入覆蓋、刪除設定檔也清除。  
- 回傳協定：`window.__pwBioDone(id, code, data)`；`code` 為 `ok`、`cancel`、`lockout`、`missing`、`invalidated`、`error`。只接受 `BIOMETRIC_STRONG`（許多裝置的臉部辨識只屬 Class 2，不符）；主碼的 base64 字串會短暫存在於 JS 堆積。威脅模型：便利功能，強度低於主碼（Android Developers, n.d.-a）。  
- 預設解鎖方式（2026-12-04，僅 Android）：解鎖頁選定的設定檔已註冊時自動跳出 `BiometricPrompt`，時機為 App 啟動與回到前景；手動鎖定後不跳。查看、新增、編輯、刪除的主碼對話框同樣自動跳出，儲存登入密碼對話框亦同（2026-12-05，見 6.5）。桌面版（6.6、6.7）維持手動。
- 取消時回傳的資料是 `BiometricPrompt` 錯誤碼：`10` 使用者關閉（返回鍵、點外側）、`13`「改用主碼」鈕、`5` 系統取消（常數已以 `javap` 對 `biometric-1.1.0.aar` 核對）。`PwBio.prompt` 在 `supportFragmentManager.isStateSaved`（畫面已進背景）時直接回 `cancel` 加 `5`：此時 `BiometricPrompt.authenticate` 只記錄錯誤而不回呼，頁面會一直等待（已以 `javap -c` 核對同一 AAR 的 `BiometricPrompt.authenticateInternal`）。  

### 6.5 Android 自動填入與儲存（Chrome 與原生 App）

流程：Chrome 登入頁點欄位 → 系統顯示「ArgoVault」建議 → `AutofillAuthActivity` 解鎖（主碼或指紋）→ 顯示網址符合的紀錄 → 點選後回傳 `Dataset`，欄位被填入。上次使用的設定檔已註冊生物辨識時改走就地模式（下列第一項）。  

- 就地模式（2026-12-04）：解鎖頁預選的設定檔（`cfg.last`，沒有時為排序第一個）已註冊生物辨識且狀態可用時，驗證畫面保持透明（只把背景調暗），直接跳出 `BiometricPrompt`；通過後顯示「解鎖中」小卡，恰有一筆符合且沒有簽章不符就直接 `fill`，否則在原畫面以卡片顯示清單（點卡片以外的空白處即取消）。使用者關閉驗證視窗（錯誤碼 `10`）即結束流程；按「改用主碼」、生物辨識鎖定、註冊失效、主碼已變更等都以 `afShow()` 還原成完整畫面，即原本的流程（點選才填入）。解鎖完成時頁面若已在背景則取消。  
- 透明畫面的實作：theme `Theme.pypasswords.Autofill`、`web.setBackgroundColor(TRANSPARENT)`；完整畫面時 `PwAF.opaque()` 把根視圖塗成頁面底色（`--bg`，依 `uiMode` 取深淺色），因為系統列內縮的區域不在 WebView 內。  

- 鎖定時 `ArgoAutofillService` 不洩漏任何帳號，只回傳一個 `setAuthentication` 的 `Dataset`（欄位值為 `null`）；請求來自本 App 自己的畫面時略過；找不到密碼欄位時不回應。帳號欄須在同一表單與來源內可見、可編輯，優先依帳號或電子郵件的自動填入提示與輸入型別辨識，其次看欄位名稱、ID、提示文字、`placeholder`、`aria-label` 是否含帳號字樣（`userWords`：`user`、`login`、`email`、`account`、`acct`、`member`、「帳號」），最後退回密碼欄前最近的非密碼欄。後兩層會排除 `isOtherField` 認定的搜尋、驗證碼、折扣碼、數字、日期、網址、地址與訊息欄。都不符合時僅填密碼。Chrome 不把 `readonly` 交給服務（`disabled` 與 `type=hidden` 會反映），純唯讀的帳號欄仍會被當成帳號欄，Chrome 是否真的改寫該欄未驗證。
- `AutofillAuthActivity`：`FLAG_SECURE`、禁止導覽、`WebViewAssetLoader` 載入 `https://appassets.androidplatform.net/assets/argovault-af.html`，同時掛 `PwAF` 與 `PwBio`；`PwAF` 提供 `request()`、`profiles()`、`read(name, ext)`（只讀 `<dataDir>/vault/<name>.bin` 或 `.bin.bak`，拒絕含路徑字元的名稱）、`settings()`、`fill()`、`cancel()`、`opaque()`。  
- 清單每筆的標題為 `accountName`，副標（`afSub`）為 `accountType`，其後接 `linkedAccount`、`name`、網址主機三者中第一個有值的，以全形空白分隔，空值略過（2026-12-05 起含帳戶類型；先前只有後者）。  
- 比對（`afMatch`）：請求網域去掉 `www.` 後等於紀錄網址的主機，或為其子網域；`evil-example.com` 不符合 `example.com`。無網域時依下方的 App 套件名稱、簽章與舊資料相容規則比對。沒有符合項目時須按「顯示所有紀錄」手動選，並顯示警告。不使用公共尾碼清單，網址不要填 `co.uk` 這類。
- 建議按鈕不可用 `android.R.layout.simple_list_item_1`：文字色來自深色主題而下拉底色為白，呈現空白方塊（實機截圖證實）；現用自訂版面 `autofill_item`，副標依系統語言（`zh` 或英文）。  
- 切到背景或閒置 90 秒即取消；每次填入都要解鎖；不寫入 vault。  
- 使用者端設定：系統設定選 ArgoVault 為自動填入服務（設定頁有捷徑）；Chrome 設定的「自動填入服務」選「使用其他服務自動填入」（Android Developers Blog, 2024）。  
- 已知限制：不支援先填帳號、下一頁才填密碼的多步驟登入；只針對 Chrome；網域取決於瀏覽器是否提供；`afUser` 是暫時做法（紀錄沒有專屬登入帳號欄位），不合用時可改為新增獨立欄位。  
- 已驗證（2026-11-13）：資料集層級驗證一次點擊即填入；`profiles()` 找得到檔案；`assets/` 額外檔案未被清除。未驗證：Argon2id 的 Blob Worker 可在該 WebView 運作。  

網站儲存使用 Android `SaveInfo`。使用者同意系統提示後，服務核對同一次請求的欄位 ID、表單與網站，透過一次性票證啟動透明的 `AutofillSaveActivity`，在來源畫面上顯示儲存對話框。登入資料只傳給內建 WebView 的主框架。彈窗沿用設定檔驗證與加密流程，更新密碼前會依來源與登入帳號比對並要求確認。手動取消、切到背景或逾時會清除待儲存資料。

儲存對話框的生物辨識（2026-12-05，僅 Android，網站與 App 來源共用）：預選設定檔（`cfg.last`，若不存在則使用清單第一個）已註冊且 `bioFirst()` 成立時，對話框一出現就跳出 `BiometricPrompt`，標題為「儲存至「<設定檔>」」；通過即寫入，更新密碼與連結 App 的確認照舊。帳號欄空白、設定檔未註冊、桌面版都不自動跳。取消（「改用主碼」或返回鍵）後留在對話框、不重跳，可改帳號、設定檔或輸入主碼。`saveSiteLogin` 的生物辨識分支比照解鎖頁處理結果：`invalidated`、`missing` 清除註冊，`lockout` 提示改用主碼，驗證通過卻無法開庫（主碼已變更）時停用註冊。前提是 `BiometricPrompt` 顯示期間 WebView 不觸發 `visibilitychange`（否則對話框會被 `closeSiteSave` 關掉）；2026-12-05 於 SM-A1760（Android 17）實機成立：指紋視窗顯示與關閉後，對話框與已填的帳號都還在。其他機型未測。

主畫面送出 `VaultWrite` 請求，彈窗透過 `PwSave.replace` 寫入。兩者以開啟設定檔時的密文 SHA-256 核對磁碟上的版本。若另一個視窗已寫入，`VaultFiles.change` 會回傳 `changed`，由使用者重新驗證。彈窗成功寫入後，`WebsiteSave.onSaved` 會通知已開啟的主畫面更新密文快取及該筆紀錄的清單資料。

2026-11-19 於 SM-T500（Android 12）以 Chrome 提交本機測試表單，實測系統提示、選擇設定檔、主碼驗證、新增、確認更新與解密讀回。網站以 Android 提供的通訊協定與主機識別，本次 Chrome 未提供連接埠。PWV1 至 PWV3 的新增、重複略過、更新確認與取消另以測試資料驗證。  

非瀏覽器 App（2026-11-23，階段一）：密碼欄位沒有 `webDomain` 時走 App 模式，來源以套件名稱加簽署憑證雜湊識別（`ArgoAutofillService.appInfo`），不經 `website()`，前端也不經 `siteOrigin`（非標準協定的 origin 一律是 `"null"`）。  

- 填入：`afMatch` 比對紀錄 `apps` 內的 `pkg` 與 `cert`；套件相同但簽章不同時不列為符合並顯示警告（優先於「顯示所有紀錄」的提示）。尚未連結該 App 的紀錄仍支援舊的「`url` 等於套件名稱」比對。
- 儲存（`saveSiteLogin` 的 App 分支）：`apps` 符合且帳號相同則確認後更新密碼；否則若恰有一筆帳號與密碼皆相同的紀錄，詢問是否連結（同套件的舊連結會被取代）；其餘新增一筆（`accountType` 預填 App 名稱）。編輯頁可逐項移除連結。  
- 需要 `QUERY_ALL_PACKAGES`：實測沒有此權限時查不到來源 App 的簽章，服務就不附 `SaveInfo`。  
- Android 9 以上的網站儲存會透過 `SaveCallback.onSuccess(IntentSender)` 開啟彈窗。原生 App 送出登入後可能立即結束 Activity，因此服務直接呼叫 `startActivity` 開啟獨立工作。Android 8 的網站儲存也走直接啟動路徑。
- 系統在填入值未被修改時不跳儲存提示，所以用「顯示所有紀錄」手動選取不會建立連結；待辦（階段二）：選取後留下不含密碼的待辦，主程式下次解鎖時詢問是否連結。階段三：放寬 `isInput`（目前要求 `className` 含 `EditText`，Compose、Flutter 是否符合未測）、多步驟登入。  
- 測試方式：自製最小 App（兩個 `EditText` 與一個呼叫 `finish()` 的按鈕），以 `aapt2`、`javac`、`d8` 建置；換另一把金鑰重簽後重裝可測簽章不符。儲存彈窗的 `FLAG_SECURE` 使截圖為空，可用 `uiautomator dump`（需連續執行兩次才會出現 WebView 內容）。

### 6.6 macOS 生物辨識解鎖（Touch ID，實機 OK）

- 設計等同 6.4：包裝主碼而非衍生金鑰。`src-tauri/macos/bio.swift` 以 CryptoKit 建立每設定檔一把 Secure Enclave P-256 金鑰（存取控制 `privateKeyUsage` 加 `biometryCurrentSet`），與一次性軟體金鑰做 ECDH，經 HKDF-SHA256 得 AES-256-GCM 金鑰加密主碼（Apple, n.d.）。金鑰資料、一次性公鑰、密文與註冊當下的生物辨識狀態雜湊存 `<AppData>/bio/<設定檔>.bio`（JSON，權限 600）；金鑰資料只有本機 Secure Enclave 能用。  
- 流程：先 `LAContext.evaluatePolicy`（僅生物辨識，不提供密碼後備），同一個 context 交給金鑰使用，預期只跳一次 Touch ID。啟用時會立即解密比對一次。狀態雜湊與註冊時不同即回 `invalidated`。  
- 串接：`build.rs` 在目標為 macOS 時以 `swiftc` 編成靜態庫 `libargobio.a` 並連結（不需 Xcode 與 `swift-rs`）；`lib.rs` 的 `bio` 模組（平台實作在子模組 `imp`，macOS 與 Windows 各一份）提供 command `bio_init`、`bio_remove`、`bio_enroll`、`bio_unlock`（皆 `#[tauri::command(async)]`，不可在主執行緒呼叫，否則 Touch ID 對話框會卡死）。  
- 前端：`window.PwBio` 不存在、為 Tauri 且 User-Agent 含 `Macintosh` 或 `Windows NT` 時注入同協定 shim（`desktop:true`）；`status()`、`has()` 是同步呼叫，由啟動時的 `bioInit()` 載入快取 `macBio`。Touch ID 對話框文字為「ArgoVault 正在嘗試」加上 shim 傳入的理由字串（已加進 `EN`）。  
- 已實測（2026-11-14）：ad-hoc 簽署的程式可建立並還原 Secure Enclave 金鑰；release `.app` 建置成功並可啟動；使用者回報實測通過（檢查項目：啟用時 Touch ID 只跳一次、Touch ID 解鎖、取消後仍可用主碼；原始碼未變動下重建 App 後舊註冊仍可解鎖）。未實測：改過程式碼再重建後舊註冊是否仍可用、新增指紋後失效。  
- 已知限制：無 Touch ID 的 Mac 狀態為 `nohw`，按鈕仍顯示但會提示無法使用；`.bio` 檔不隨備份匯出，換機須重新啟用。  

### 6.7 Windows 生物辨識解鎖（Windows Hello，實機 OK）

- 同樣包裝主碼，command 與前端 shim 與 6.6 共用；實作在 `lib.rs` 的 `bio::imp`（`cfg(target_os = "windows")`），相依 `windows`、`sha2`（僅 Windows 目標）與共用的 `aes-gcm`。  
- 做法：每設定檔一把 `KeyCredential`（名稱 `ArgoVault-<設定檔>`，有 TPM 時由硬體保護），對隨機 32 位元組挑戰值 `RequestSignAsync`（觸發 Windows Hello），以 SHA-256(`"ArgoVault-bio-v1"` 加簽章) 為 AES-256-GCM 金鑰加密主碼；挑戰值、nonce、密文存 `<AppData>\bio\<設定檔>.bio`（Microsoft, n.d.）。前提是簽章為確定性（RSA PKCS#1 v1.5）；實機解鎖成功，與此相符。  
- 回傳碼：使用者取消或選擇密碼為 `cancel`，裝置鎖定為 `lockout`，金鑰不存在或解密失敗為 `invalidated`。`status` 依 `IsSupportedAsync`，未設定 Windows Hello 時為 `unenrolled`。  
- 啟用時預期跳兩次 Windows Hello（建立金鑰一次、簽章一次）；對話框無法自訂說明文字。`focusPrompt` 會輪詢 `Credential Dialog Xaml Host` 視窗並帶到前景，避免對話框開在 App 後方。  
- 驗證狀態：Windows 專屬程式碼已在 macOS 上以 `cargo check --target x86_64-pc-windows-msvc` 通過型別檢查（獨立小專案，因主專案的資源編譯需要 Windows 工具）；之後使用者回報 Windows 實機實測通過（2026-11-14；檢查項目：建置、啟用、Windows Hello 解鎖、取消後以主碼解鎖、基本功能）。  
- 未實測：未設定 Windows Hello 時的提示、變更主碼後更新、停用後金鑰是否刪除。  

### 6.8 裝置對裝置同步（整檔，Mac 與 Android 實機 OK）

- 用途：把一台裝置的設定檔密文（`.bin` 原樣）傳到另一台；不做逐筆合併，兩台各自改過時後匯入者會蓋掉另一方（覆蓋前照舊留 `.bin.bak`）。逐筆合併（每筆加修改時間與刪除標記）是後續選項，未做。  
- Rust 端 `src-tauri/src/sync.rs`，所有平台共用（Android 亦同，manifest 已有 `INTERNET` 權限）；command：`sync_share_start(name, data)` 回傳 `ip`、`port`、`defaultPort`、`code`，`sync_share_state`（`waiting`、`done`、`blocked`、`expired`、`stopped`），`sync_share_stop`，`sync_pull(addr, code)` 回傳 `name`、`data`，錯誤碼 `addr`、`connect`、`auth`、`proto`。相依 `spake2`、`aes-gcm`。  
- 協定：TCP，預設埠 47826（被占用時改用隨機埠，位址會顯示成 `IP:埠`）；訊框為 4 位元組大端長度加內容。以 6 位數配對碼做 SPAKE2（Ed25519 群）協商金鑰，之後全程 AES-256-GCM；被動竊聽者拿不到密文，也無法離線猜配對碼。配對碼錯三次、傳輸完成、取消、鎖定或 5 分鐘後停止監聽；一次分享只送出一次。  
- 前端：`#dlgSync` 對話框，`syncShare`、`syncPull`、`syncClose`；拉取成功後把資料包成 `File` 交給既有的 `importBackup`（顯示 SHA-256、可改設定檔名稱、覆蓋確認）。`lock()` 會呼叫 `syncClose()`。瀏覽器版與自動填入畫面不顯示按鈕。  
- 本機 IP 以 UDP socket 的 `local_addr` 推得（不送出封包），多網卡或無預設路由時可能不準或為空，此時提示自行查看。  
- Android 區域網路權限（2026-11-15 實測的失敗原因）：Android 17（API 37）對 `targetSdk` 37 的 App 強制 `ACCESS_LOCAL_NETWORK`（執行期權限，屬「附近的裝置」群組）。未授權時 App 連不到區網位址，接受區網連線也間歇逾時；同一台手機的 adb shell 則連得上。處理：manifest 宣告該權限；`PwBio.lanOk()`、`PwBio.lanAsk()`（API 37 以下視為已允許）；前端 `syncLan()` 在分享與拉取前檢查，未授權就請求並提示再按一次。此強制行為係依實機現象與記憶中的 Android 文件判斷，未重新查證官方文件。  
- macOS：`src-tauri/Info.plist`（Tauri 會併入 bundle）提供 `NSLocalNetworkUsageDescription`。App 在「系統設定 → 隱私權與安全性 → 區域網路」顯示為 `pypasswords`（ad-hoc 簽署的識別名稱 `pypasswords-<雜湊>`，目前重建後不變）。診斷過程曾誤判為 macOS 權限問題，實際上該開關一直是開的；`Info.plist` 是否必要未個別驗證。Mac 當分享端時防火牆未擋（防火牆開啟、未另行設定）。  
- `sync_pull` 的 `connect` 錯誤會以冒號附上系統錯誤訊息（前端 `syncMsg` 顯示在括號內），用來分辨逾時、被拒或本機被擋。  
- `sync_share_start` 結尾會對自己的連接埠自連一次：這是找到權限原因之前，依「本機連過一次後區網才連得上」的現象加的權宜處理，很可能已無必要；移除前需在 Android 17 上重測手機當分享端。  
- 已驗證（2026-11-15）：Mac App 與 Android 17（SM-A1760）雙向同步實機成功；`cargo test --lib`（`sync::tests::roundTrip`：正確配對碼來回、錯誤配對碼被拒、錯三次停止、停止後狀態）。未驗證：Android 對 Android、Android 16 以下（SM-X210 裝的是沒有權限處理的較早版本）、Windows、錯誤配對碼與取消的介面流程、Android 進背景時的行為。  

### 6.9 桌面瀏覽器儲存網站密碼（Windows、macOS）

擴充功能原始碼在 `browser-extension/`，Rust 端在 `src-tauri/src/browser/`（`mod.rs`：單一實例、原生通訊與 command `browser_claim`、`browser_finish`；`install.rs`：`browser_connect`），僅 macOS 與 Windows 編譯，另相依 `dirs`、`tempfile`，Windows 加 `winreg`。Chrome 與 Edge 共用 Manifest V3、固定擴充功能 ID 及 Native Messaging 主機 `com.havelight.argovault`。一般 App 啟動時取得單一實例鎖。瀏覽器啟動相同執行檔的原生通訊模式，將已確認的請求透過具驗證的本機加密連線交給 App。儲存與更新沿用前端的網站密碼對話框與現有加密格式。  

App「設定 → 連接 Chrome／Edge」會從內嵌資源建立可載入的擴充功能資料夾，並將主機資訊寫入兩個瀏覽器的使用者層級註冊位置。macOS 使用 NativeMessagingHosts 目錄，Windows 使用 HKCU。完整安裝、逐站授權與表單限制見 README。若修改 manifest 的公鑰，須同步調整 Rust 主機允許的擴充功能來源。  

已用 macOS 的 Chrome 與 Edge，在獨立測試設定檔預先授予測試站點的瀏覽器權限，再透過擴充功能逐站啟用並提交 HTTPS 表單，經原生通訊新增與更新同一帳號，解密讀回後確認僅有一筆。Windows x64 執行檔在 Wine 驗證了 Native Messaging 訊框、通往模擬 App 接收端的加密傳輸，以及拒絕非授權擴充功能和 HTTP 網址。Windows 實機瀏覽器與 Windows Hello 的完整儲存流程待驗證。擴充功能的來源比對與單次領取測試可執行 `node --test tests/browser-extension.test.cjs`。  

平台規格見 [Chrome Native Messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging) 與 [Edge Native Messaging](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/native-messaging)。  

## 7. 建置與安裝（Android 與 macOS）

環境（Ubuntu 主機；macOS 主機的 NDK 與簽署工具檔名不同，見第 2 節）：`ANDROID_HOME=$HOME/Android/Sdk`，NDK `27.2.12479018`，JDK 17，Rust 目標 `aarch64-linux-android`，簽署工具 `~/bin/uber-apk-signer-1.3.0.jar`（內含 zipalign 與 debug 金鑰）。Tauri 外掛：`fs`、`dialog`、`clipboard-manager`、`opener`，權限在 `capabilities/default.json`，`app.withGlobalTauri` 為 `true`。  

```
cd ~/gits/ArgoVault
npm run tauri android build -- --apk --target aarch64
java -jar ~/bin/uber-apk-signer-1.3.0.jar -a src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-unsigned.apk
adb install --no-incremental -r src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-aligned-debugSigned.apk
```

1：進入專案。  
2：建置 release APK；改了 `src/index.html` 必須重建才會更新（也會經 `syncAutofillAsset` 複製給自動填入畫面）。  
3：以 debug 金鑰對齊並簽署。  
4：覆蓋安裝；`--no-incremental` 避免這支手機不支援增量安裝的錯誤訊息。  

- 簽章與先前不同時會出現 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`，須先匯出備份再 `adb uninstall com.havelight.pypasswords`（等於清空資料）。release 版不能用 `run-as`。  
- 圖示：`app-icon.png`（1024×1024、透明背景、主體在中央約 66%）執行 `npm run tauri icon app-icon.png -- --ios-color "#234e70"`；圖示不更新是啟動器快取。  
- 自有金鑰簽署尚未執行：流程為 `keytool` 產生 `.jks`、`zipalign`、`apksigner sign`；金鑰遺失即無法原地更新，執行前先匯出 vault 並備份金鑰與密碼。  
- macOS：`npm run tauri build -- --bundles app` 產生 `src-tauri/target/release/bundle/macos/ArgoVault.app`（ad-hoc 簽署，已驗證可建置與啟動；最低系統版本 11.0）；`.dmg`（`--bundles app,dmg`）可建置；視窗寬度低於 820 會顯示手機版面；禁止截圖與返回鍵只在 Android 有效。  
- Linux `.deb`（Ubuntu 主機）：`npm run tauri build -- --bundles deb` 產生 `src-tauri/target/release/bundle/deb/ArgoVault_<版本>_amd64.deb`；沒有生物辨識與自動填入（`lib.rs` 的生物辨識只編譯於 macOS 與 Windows）。  
- 編譯警告（`setValue` 棄用、AGP 的 `android.newDsl` 等）皆可忽略。  

### 7.1 Windows 建置（實機 OK）

前置（Tauri, n.d.-b）：Microsoft C++ Build Tools（勾選「使用 C++ 的桌面開發」）、WebView2 Runtime（Windows 10 1803 以上與 Windows 11 已內建）、Rust（`stable-msvc` 工具鏈）、Node.js LTS、Git。於 PowerShell 執行：  

```
git clone git@github.com:HaveLightII/ArgoVault.git
cd ArgoVault
npm install
npm run tauri build
```

1：取得原始碼；已有倉庫時改為 `git pull`。  
2：進入專案。  
3：安裝 Tauri CLI。  
4：建置；首次會自動下載 WiX 與 NSIS。產物在 `src-tauri\target\release\bundle\msi\`（`.msi`）與 `bundle\nsis\`（`-setup.exe`），免安裝執行檔為 `src-tauri\target\release\pypasswords.exe`。  

- `build.rs` 的 Swift 編譯只在目標為 macOS 時執行；Windows 專屬程式碼包括 6.7 的生物辨識與桌面瀏覽器原生通訊註冊。  
- 資料位置預期為 `%APPDATA%\com.havelight.pypasswords\`（`vault\`、`settings.json`）。  
- 生物辨識為 Windows Hello（6.7）；無自動填入；禁止截圖與返回鍵只在 Android 有效。  
- 安裝檔未簽署，SmartScreen 會警告。  
- `.gitattributes` 固定 `src/index.html` 為 LF，避免 Git for Windows 轉成 CRLF。  

## 8. 驗證狀態

### 8.1 已驗證

- 互通：Python 產生的 PWV1、PWV2、PWV3 可由 JS 解密，JS 寫出的 PWV1、PWV3 可由 Python 解密；Argon2id 與 `hashlib.blake2b` 輸出一致；Node 中 Argon2id 約 1.6 秒。  
- 容器內 Playwright（Chromium，模擬 Tauri 與橋接）：先前 36 項前端檢查；本輪 `reauth` 設定、生物辨識流程（啟用、解鎖、主碼變更後更新、註冊過期清除、刪除設定檔清除、無橋接時按鈕隱藏）、自動填入模式（網域與子網域比對、假網域不符、手動顯示全部與警告、無來源、`afUser`、錯誤主碼、取消）全部通過，無頁面錯誤。  
- Worker 實測：總時間不變（約 1.7 秒），但運算期間畫面不再凍結（最大影格間隔由 1670 ms 降至 約 18 ms），故採用。  
- 實機（三星，arm64，release APK）：基本功能、設定、Enter、狀態列、轉換、匯出入、變更主碼、多選刪除、PIN、返回鍵、圖示皆 OK；`reauth` 與生物辨識 OK；自動填入版 APK 成功建置與安裝。  

### 8.2 自動填入實機結果

2026-11-13 實機：第 1 至 4 項與第 7 項（APK 內有 `argovault-af.html`）通過，建議按鈕外觀修正後正常。第 5 項（自家登入畫面不出現建議、無設定檔時提示）、第 6 項（失敗蒐集用）尚未實測。  

2026-12-04 實機（SM-A076B，Android 17，指紋，Chrome 159，adb 驅動加使用者按指紋，暫時的測試設定檔測完已刪除）：第 8 至 12 項通過。  

- 第 8 項：冷啟動約 1.5 秒自動跳出、回到前景再跳；返回鍵與「改用主碼」後留在解鎖頁不重跳；已解鎖回前景與手動鎖定後不跳；上次使用的設定檔冷啟動後預選，未註冊者不跳。  
- 第 9 項：以「編輯」測（該機 `reauth` 為關，查看密碼不出現對話框）；取消後游標在主碼欄，按壓後進入編輯表單。  
- 第 10 項：驗證期間 Chrome 仍可見（`occludesParent=false`）；單筆直接填入、多筆出現卡片並可點選填入、點卡片外取消、返回鍵取消、「改用主碼」顯示完整畫面後以主碼解鎖並點選填入，皆正確。原生 App 未測。  
- 第 11 項：接受系統儲存提示冷啟動主程式，只出現 `#dlgSiteSave`。第 12 項：驗證中旋轉，指紋視窗持續；驗證中按 Home（此機回報錯誤碼 `10`）流程結束，回 Chrome 無殘留。  
- 觀察（皆非本次變更造成）：驗證視窗與 `AutofillAuthActivity` 無法截圖，調暗與卡片外觀須目視；取消一次後同一頁要重新載入才再出現建議；「改用主碼」後主碼欄有焦點但軟鍵盤不會自動彈出，需點一下；主碼對話框的指紋視窗開著超過閒置時間會先自動鎖定，之後按壓不生效。  
- 該機 Chrome 原為「使用 Google 自動填入功能」，ArgoVault 不會被呼叫；已依使用者決定改為「使用其他自動填入服務」並保留。  
- 平板 SM-T500（Android 12）只有強度不足的臉部辨識（`canAuthenticate(BIOMETRIC_STRONG)` 不通過），只能驗證安裝與冷啟動正常。  

2026-12-05 實機（SM-A1760，Android 17，Chrome 160，adb 驅動，未按指紋，未寫入資料庫）：第 13 項部分通過。  

- 以本機測試表單（`adb reverse` 加 http server）送出假帳密，接受系統儲存提示後約 1.5 至 3 秒，主程式冷啟動並自動跳出指紋視窗，標題「儲存至「<設定檔>」」、按鈕「改用主碼」。  
- 按「改用主碼」：對話框仍在，帳號與設定檔保留，焦點在主碼欄，狀態列為空，3 秒內不重跳。再按「使用生物辨識儲存」會再跳出，返回鍵關閉後對話框同樣還在。按「取消」回到解鎖頁，不跳解鎖用的指紋視窗。  
- 指紋視窗顯示時按 Home：視窗消失；再開主程式只出現解鎖頁的指紋視窗（標題「生物辨識解鎖」），沒有殘留的儲存對話框。  
- 未測：指紋通過後的寫入與更新確認（需使用者按指紋，且會寫入真實設定檔）、原生 App 來源、預選設定檔未啟用的情形；自動填入清單副標的帳戶類型（需解鎖）也未在實機目視。  

2026-12-08 於 SM-A1760（Android 17）以獨立測試套件將合成登入請求交給儲存彈窗。已測主碼錯誤後重試、新增、確認或拒絕更新、連結原生 App、重複略過、返回來源畫面，以及 PWV1、PWV2、PWV3 的密文讀回。主程式 WebView 存活時也驗證了快取更新、拒絕過期寫入及後續編輯。此輪使用主碼驗證。測試保留手機原有的 ArgoVault 安裝與自動填入服務設定。

以下清單適用於目前的 `main`。12 月 4 日與 5 日的實測紀錄對應當時由主程式承接儲存的版本。

1. 設定頁狀態顯示「已啟用」；Chrome 已選「使用其他服務自動填入」。  
2. 紀錄填了「網站網址」後，登入頁點欄位出現「ArgoVault」建議。  
3. 點選後進入解鎖畫面，主碼與指紋都能解鎖，是一次點擊還是兩次。  
4. 清單只含符合紀錄；點選後欄位有值；取消、返回鍵、切背景都不留殘值。  
5. ArgoVault 自己的登入畫面不出現建議；沒有設定檔時提示並結束。  
6. 失敗時收集：`adb logcat -v time | grep -iE "autofill|ArgoAutofill|AutofillAuth|chromium"`；若解鎖頁顯示「尚無設定檔」，先確認 `adb shell run-as com.havelight.pypasswords ls vault`。  
7. 確認 APK 內有網頁資產：`unzip -l <APK> | grep argovault-af`。  
8. 已啟用生物辨識的設定檔：冷啟動與從背景回來都直接跳出指紋視窗；手動鎖定後不跳；取消後可輸入主碼且不會重跳。  
9. 查看密碼、新增、編輯、刪除：主碼對話框出現時直接跳出指紋視窗，取消後可輸入主碼。  
10. Chrome 與原生 App 點建議後不切到 ArgoVault 畫面，只有背景變暗與指紋視窗；單筆符合直接填入；多筆符合出現卡片選單，點卡片以外的空白處即取消；按「改用主碼」出現完整畫面且系統列區域底色正常；返回鍵或點外側關閉後回到原畫面，沒有殘留的透明層。  
11. 從 Chrome 和支援自動填入的原生 App 各送出一次登入。點系統的「儲存」後應直接顯示 `AutofillSaveActivity`，可在彈窗內檢查來源、帳號和設定檔。以主碼儲存或按返回鍵取消後，確認回到來源畫面。
12. 驗證中旋轉螢幕、驗證中按 Home 再回來，都不會卡在看不見的畫面。  
13. 儲存對話框（網站與原生 App 各測一次）：預選設定檔已啟用生物辨識時直接跳出指紋視窗，對話框沒有因此被關閉；通過即儲存，同來源同帳號而密碼不同時仍先詢問是否更新；按「改用主碼」或返回鍵後留在對話框、不重跳，可改帳號、設定檔後以主碼或「使用生物辨識儲存」鈕完成；驗證中按 Home 再回來，請求已取消且沒有殘留；預選設定檔未啟用時不跳。  
14. 使用帳號與密碼值不同的紀錄測試自動填入。只有密碼欄時應填入密碼。在密碼欄前加入搜尋欄、驗證碼欄或停用的帳號欄時，這些欄位應保留原值。改用可編輯的帳號欄（標示為 `username`、名稱為 `login`，或沒有特徵名稱但緊鄰密碼欄之前）時，帳號與密碼應各自填入對應欄位。2026-12-10 於 SM-A1760 的 Chrome 以本機測試頁核對建議副標與工作階段欄位數：搜尋欄、驗證碼欄、停用欄只填密碼，`name=login` 與無特徵名稱的欄位會填帳號，純唯讀欄仍被當成帳號欄（見 6.5）；未解鎖實際填入。使用者另以原本填不到帳號的登入畫面實測通過。

### 8.3 未驗證

- 新儲存彈窗仍需在完整 APK 上從 Chrome 與第三方 App 的系統提示一路驗證至實際指紋通過、寫入與更新確認。12 月 8 日獨立套件的測試起點是合成登入請求。
- 匯出的 `.bin` 與 `.sha256` 以 `sha256sum` 比對、以原 Python 版解密；JS 寫出的 PWV2 由 Python 解密。  
- Android SAF 寫入是否截斷既有檔、`defaultPath` 是否生效；系統檔案對話框讓 App 進背景時為何不觸發 `pagehide` 鎖定（實測正常，原因未確認）。  
- 禁止截圖的最近工作畫面縮圖細節；重開偶發卡頓的真正原因（目前未再重現，復發時收集 `adb logcat -v time | grep -iE "\[PW\]|pypasswords|AndroidRuntime|FATAL|ANR|chromium|tauri"`）。  
- `allowBackup` 預設值；自有金鑰簽署；Windows Hello 的次要情境（見 6.7）；裝置對裝置同步在 Windows 與 Android 對 Android 的實測（見 6.8）；macOS 改過程式碼再重建後舊註冊是否仍可用、新增指紋後註冊失效（見 6.6）。  

## 9. 已知限制與待辦

- 每次驗證都重跑 KDF；Argon2id 單 lane 的 JS 版不會更快，真正加速需 WebAssembly（容器無網路，未試）。  
- 瀏覽器版資料綁定瀏覽器與網址來源；Tauri 版解除安裝即清空，更換簽章前必須先匯出備份。  
- 設定檔不加密，PIN 與設定可被能讀取 App 資料的人修改，與「裝置本身需可信」一致。  
- 備註逐筆編輯尚未實作；搜尋只比對 `accountName` 與 `accountType`。  
- 編輯中切到背景（2026-11-13 起）：不取消編輯、不啟動背景鎖定計時，密碼欄改回遮罩，編輯逾時延長為 5 分鐘；逾時才取消編輯並重啟閒置與背景鎖定計時。閒置鎖定在編輯中不觸發；`pagehide` 在編輯中不鎖定。編輯頁密碼旁有「複製」鈕，複製欄位目前的值。  
- 建議但未決定：`AndroidManifest.xml` 設 `android:allowBackup="false"`（避免 vault 與生物辨識密文被備份；檢查 `grep -rn allowBackup src-tauri/gen/android/app/src/main/AndroidManifest.xml`）；提醒訊息改為需確認的對話框。  
- 自動填入後續：視實測決定資料集層級或回應層級驗證、是否新增專屬登入帳號欄位、是否支援多步驟登入與其他瀏覽器。  

## 10. 開發與測試方式（容器）

容器 `bash_tool` 網路停用，不可安裝套件；有 `node`、Python `cryptography`、Playwright（Chromium）。沒有 Kotlin 編譯器與 Android 工具，原生部分只能在使用者機器驗證。  

- 語法檢查：抽出 `<script>` 內容存成 JS 檔，以 `node --check` 檢查。  
- 介面測試：Playwright 以 `add_init_script` 在載入前注入假的 `window.__TAURI__`（記憶體檔案系統）、`window.PwBio`、`window.PwAF`，再以 `file://` 開啟 `index.html`，逐項操作並檢查 `pageerror`。測試用 PWV2（PBKDF2 由瀏覽器原生執行），PWV3 每次約 1.7 秒。  
- 用 `cut -c` 截斷含中文的輸出會產生無效 UTF-8，改用 Python 截取。  
- Ubuntu 主機沒有 Playwright 內建的 Chromium，但有 `google-chrome`：在暫存目錄 `npm install playwright-core`，`chromium.launch` 的 `executablePath` 指向 `/usr/bin/google-chrome` 即可做同樣的介面測試（2026-12-04 的 29 項流程以此執行；腳本未納入倉庫）。  
- 在瀏覽器測試 Android 儲存彈窗時，注入 `window.PwSave`（設定檔清單、設定、密文讀取與替換）與 `window.WebsiteSave`（`ready`、`pending`、`claim`、登入資料與結束訊息）。Android 填入畫面使用另一個唯讀的 `PwAF` 橋接。
- adb 實機測試：`uiautomator dump` 可讀 WebView 內的元素與 `id`（剛切換畫面時常為空或失敗，先刪舊檔再讀，避免拿到過期座標）；`adb reverse` 加本機 http server，以 `localhost` 與 `127.0.0.1` 當兩個網域測比對；Chrome 分頁格線上方的搜尋框會蓋住第一列的關閉鈕。SM-A1760 上 `adb shell input text` 打進 Chrome 欄位常掉字（`argotest` 變成 `argote` 或 `arg`），測試不要依賴輸入內容，或輸入後讀回確認。三星的指紋視窗是視窗 `BiometricPromptRoot`（套件 `com.samsung.android.biometrics.app.setting`），顯示時為 `mCurrentFocus`，`uiautomator dump` 讀得到標題（`id/title`）與取消鈕（`id/button_negative`）；系統儲存提示的按鈕是 `android:id/autofill_save_yes`。  
- 互通測試：取 `/*A2*/…/*A2END*/` 與 `/*CORE*/…/*COREEND*/` 合併成一個 JS，開頭加 `globalThis.crypto??=require('crypto').webcrypto;`，與 Python 產生的檔案互相讀寫。  

## 11. Git

- 倉庫 `HaveLightII/ArgoVault`，遠端為 SSH，`main` 已推送。`src-tauri/gen/android`、`src-tauri/icons`、`app-icon.png`、兩個 lock 檔納入版控；絕不納入金鑰（`*.jks`、`*.keystore`、`keystore.properties`）、`*.apk`、`*.dmg`、`node_modules`、`src-tauri/target`、vault 資料（`*.bin`、`*.sha256`、`*.bak`、`*.tmp`），規則在根目錄 `.gitignore`。  
- 2026-11-13 提交 `a7bee98` 才首次納入自動填入相關檔案（先前一直是未追蹤或未提交）。`src-tauri/gen/android/app/src/main/assets/argovault-af.html` 是 `syncAutofillAsset` 每次建置從 `src/index.html` 複製的產物，已列入 `.gitignore` 並停止追蹤（`c8edaed`）。  
- 根目錄的舊備份 `index.html.before-patch` 已移除（`a67124c`）。  
- 提交前檢查：`git ls-files | grep -E '\.(bin|jks|keystore|apk|dmg|sha256)$'` 不應有輸出。  
- 發佈：標籤為版本號本身（附註標籤，訊息 `ArgoVault <版本>`），Release 標題同訊息。Ubuntu 主機的 `gh` 裝在 `~/.local/bin`（2026-12-04 安裝並登入），以 `gh release create <版本> <附件…> --verify-tag --title … --notes-file …` 建立；附件沿用檔名 `app-universal-release-aligned-debugSigned.apk` 與 `ArgoVault_<版本>_amd64.deb`。  

### F-Droid 送審與更新

首版沿用 Android 套件 `com.havelight.pypasswords`，架構為 arm64-v8a。建置設定與送審說明已於 2026-12-11 更新為 0.3.7（3007），固定在 `0.3.7` 標籤所指的提交 `e6f543f`。該標籤已包含 `fastlane/metadata/android/` 的英文、繁體中文商店資料、圖示與兩個語系的 `3007.txt`，不必再指向標籤之後的提交。0.3.6 送件時的版本（固定在 `2e537c3`）保留在 `fdroid-submission` 分支。後續發行請一併帶入 Fastlane 資料，用新版本碼命名兩個語系的更新說明，並在 GitHub Release 正文保留「版本碼 3007」的格式，將數字換成實際 APK 版本碼，供 F-Droid 自動檢查。再送件前，把建置設定的 `versionName`、`versionCode`、`commit`、`CurrentVersion`、`CurrentVersionCode` 與送審說明改成當時的最新發行版。

2026-12-09 16:47（台灣時間），F-Droid 維護者關閉 0.3.6 收錄申請 !61406，指出來源倉庫缺少 Fastlane 資料，且依收錄政策 Quality Control 第 6 點，專案尚未達到收錄條件。送件時，商店資料只在 GitHub 的 `fdroid-submission` 分支，預設分支 `main` 與 `0.3.6` 標籤均未包含。該分支也保留了送件當時的建置設定與送審說明；`main` 上的[建置設定](fdroid/metadata/com.havelight.pypasswords.yml)與[送審說明](fdroid/merge-request.md)已更新為 0.3.7。[維護者回覆](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/61406#note_4434594936)

0.3.6 申請的 `fdroid lint`、`fdroid checkupdates` 與 `fdroid scanner` 已在本機通過。GitLab 因送件帳號未完成 CI 身分驗證，將 fork 的 pipeline 標為失敗，該次執行建立了 0 個工作。關案前 F-Droid 未啟動官方 APK 建置。[Pipeline 紀錄](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/61406/pipelines)

2026-12-11 更新為 0.3.7 後，在 Ubuntu 主機以 fdroidserver 2.4.6 重跑（`uv tool install fdroidserver`，執行檔 `~/.local/bin/fdroid`）：`fdroid lint` 無訊息；`fdroid rewritemeta --list` 無輸出；`fdroid checkupdates` 查詢 GitHub API `releases/latest` 後回報 up to date；`fdroid scanner` 取出 `e6f543f` 掃描 0.3.7，未回報問題。原本 `output`、寫出 `gradlew` 的 `printf` 與 `UpdateCheckData` 三處折行帶有行尾空白，`fdroid lint` 會提示 trailing spaces，已依 `fdroid rewritemeta` 的輸出改為單行，內容不變。

檢查在倉庫以外的暫存目錄進行：放入 `metadata/com.havelight.pypasswords.yml`，以及從 fdroiddata 取得的 `.yamllint` 與 `config/categories.yml`。後者須刪去各分類的 `icon` 欄位，否則 `fdroid lint` 會因找不到圖示檔而中止。

0.3.6 到 0.3.7 之間 `Cargo.lock` 與 `package-lock.json` 只改了版本號，工具鏈設定（Rust 1.97.1、tauri-cli 2.12.2、NDK 27.2.12479018）因此沿用。這份建置設定仍未實際建出 APK。再送件前，對當時的版本重跑上述檢查。

2026-12-09 已將 Fastlane 提交 `2e537c3` 推到 GitHub 的 `main`，並核對遠端共有 9 個商店檔案。`0.3.7` 標籤已包含這些檔案與兩個語系的 `3007.txt`，共 11 個（2026-12-11 以 `git ls-tree` 核對）。之後每次發行，同樣確認送審標籤包含當版的更新說明。[主分支商店資料](https://github.com/HaveLightII/ArgoVault/tree/main/fastlane/metadata/android)

F-Droid 原則上要求至少三個月持續公開開發，已有使用者或作者維護其他 F-Droid App 可適用例外。這次申請已附 31 次 APK 下載紀錄，維護者仍引用第 6 點。若從此 GitHub 倉庫建立日 2026-11-11 起持續公開開發，2027-02-11 滿三個月，可屆時用當時的最新發行版再申請。送審說明已於 2026-12-11 改為陳述滿三個月的日期並附上前次申請的連結，不再請求例外，因為前次附上下載紀錄後維護者仍引用第 6 點；下載紀錄更新為當日 GitHub 回報的 11 個發行版、34 次 APK 下載，再送件前須重新查詢。[收錄政策](https://f-droid.org/en/docs/Inclusion_Policy/#quality-control) · [GitHub 倉庫紀錄](https://api.github.com/repos/HaveLightII/ArgoVault)

建置設定讓 F-Droid 簽署從原始碼建出的 APK。現有 GitHub 版使用不同的測試金鑰；若日後要改裝 F-Droid 版，須先將**每個設定檔**的加密備份匯出到 App 以外的位置、確認備份可讀且記得主碼，再解除安裝並匯回。

## 12. 交接時附上的檔案與快照指令

必附：`HANDOFF.md`、`src/index.html`（單一前端來源）。做 Android 或 Tauri 相關工作時加附 6.1 表內的檔案，以及 `tauri.conf.json`、`capabilities/default.json`、`Cargo.toml`、`build.rs`、`Info.plist`、`lib.rs`、`sync.rs`、`main.rs`、`src/browser/`、`macos/bio.swift`、`package.json`；做桌面瀏覽器儲存時加附 `browser-extension/`；改文件時加附 `README.md`。不要附 `target/`、`node_modules/`、建置輸出、圖示、lock 檔、`.git`。  

完整快照（工作目錄的現況，含未提交修改）：  

```
cd ~/gits/ArgoVault
a=src-tauri/gen/android/app
k=$a/src/main/java/com/havelight/pypasswords
tar -czf ~/ArgoVault_snapshot_$(date +%Y%m%d).tar.gz HANDOFF.md README.md package.json src/index.html browser-extension/ src-tauri/src/browser/ src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/build.rs src-tauri/Info.plist src-tauri/capabilities/default.json src-tauri/src/lib.rs src-tauri/src/sync.rs src-tauri/src/main.rs src-tauri/macos/bio.swift $a/build.gradle.kts $a/proguard-rules.pro $a/src/main/AndroidManifest.xml $a/src/main/res/xml/autofill_service.xml $a/src/main/res/values/strings.xml $k/MainActivity.kt $k/PwBio.kt $k/ArgoAutofillService.kt $k/WebsiteSave.kt $k/AutofillSaveActivity.kt $k/VaultFiles.kt $k/AutofillAuthActivity.kt $a/src/main/res/values/themes.xml $a/src/main/res/layout/autofill_item.xml $a/src/test/java/com/havelight/pypasswords/VaultFilesTest.kt
tar -tzf ~/ArgoVault_snapshot_$(date +%Y%m%d).tar.gz
```

2、3：縮短路徑用的變數。  
4：打包；任何路徑不存在會報錯，依訊息修正。  
5：列出內容確認沒有漏帶；若對話介面拒收 `.tar.gz`，改用 `zip` 或逐檔上傳。  

只做前端或文件時的精簡快照：  

```
cd ~/gits/ArgoVault
tar -czf ~/ArgoVault_min_$(date +%Y%m%d).tar.gz HANDOFF.md README.md src/index.html
```

## 13. 變更紀錄

- 2026-11-11：改名 ArgoVault；新增 `reauth` 設定；新增生物辨識解鎖（實機 OK）。  
- 2026-11-12：桌面名稱（`strings.xml`、`tauri.conf.json`）改為 ArgoVault 並推送；README 與交接文件進倉庫；新增自動填入（方案 A）並成功建置安裝，待實機測試；本文件精簡重寫（移除內嵌程式碼與歷史敘事，改附快照）。  

- 2026-11-13：自動填入實機驗證通過；建議按鈕改自訂版面；編輯前主碼對話框加生物辨識；編輯頁加密碼複製鈕；編輯中切背景不鎖庫（見 9）；三項皆實機通過，自動填入相關檔案首次提交（`a7bee98`）。  
- 2026-11-14：放棄 macOS 自動填入；新增 macOS 生物辨識解鎖（Touch ID 加 Secure Enclave，見 6.6），實機通過。清單頁按返回鍵改為只鎖定、不退出 App（實機 OK，APK 於 macOS 主機建置）。版本改為 0.1.1（`tauri.conf.json`、`Cargo.toml`、`package.json` 與兩個 lock 檔），發佈 GitHub Release `0.1.1`（附 APK 與 arm64 `.dmg`；`.dmg` 建置已驗證，`.deb` 須在 Ubuntu 建置，未附）。  
- 2026-11-14：新增 Windows 建置說明（7.1）、`.gitattributes`，`.gitignore` 加 `*.msi`、`*.exe`、`*.deb`；新增 Windows Hello 生物辨識解鎖（6.7），Windows 實機建置與測試通過；Windows 自動填入暫緩。  
- 2026-11-15：匯出備份預設檔名改為 `argovault-<設定檔>-<YYYYMMDD>.bin`，`.sha256` 檔名跟隨實際儲存檔名（見第 3 節；macOS 實機 OK，Android、Windows 未重建、未測）。  
- 2026-11-15：新增裝置對裝置同步（整檔，SPAKE2 加 AES-256-GCM，見 6.8），Mac 與 Android 17 雙向實機通過；Android 需 `ACCESS_LOCAL_NETWORK` 權限。  
- 2026-11-15：版本改為 0.2.0，發佈 GitHub Release `0.2.0`（附 APK 與 arm64 `.dmg`；產物只確認建置與簽章，未安裝實測；未附 Windows 安裝檔與 `.deb`）。  

- 2026-11-19：0.3.0 新增 Android 以及桌面 Chrome／Edge 的網站密碼儲存提示。發行附件為 Android arm64-v8a APK 與 Apple Silicon DMG。APK 沿用 0.2.0 的 debug 簽署憑證，版本碼由 2000 升至 3000，已於 Android 14 模擬器覆蓋升級並啟動。DMG 已掛載核對版本、架構、ad-hoc 簽章及內嵌擴充功能。  

- 2026-11-21：依程式碼校正本文件：6.7 至 6.9 移回第 6 節並編號；補 `opener` 外掛、`WebsiteSave` 橋接、`#dlgSiteSave` 返回鍵順序、桌面瀏覽器 Rust 模組；第 11 節兩項待辦已完成。  

- 2026-11-21：解鎖後的搜尋改為同時比對帳戶類型（清單與多選「全選」共用 `searchHit`）。  

- 2026-11-21：版本改為 0.3.1（版本碼 3001），發佈 GitHub Release `0.3.1`（附 arm64 APK 與 Apple Silicon `.dmg`，於 macOS 主機建置；產物只確認版本、架構與簽章，未安裝實測；未附 Windows 安裝檔）。打包 `.dmg` 若出現 `error running bundle_dmg.sh`，先以 `hdiutil info` 檢查並卸載殘留的 `rw.*.dmg` 暫存映像。  

- 2026-11-23：新增非瀏覽器 App 的自動填入比對與儲存（階段一，見 6.5 末段）；紀錄新增選填欄位 `apps`；manifest 加 `QUERY_ALL_PACKAGES`；儲存對話框標題改為「儲存登入密碼」。版本號未變（仍為 0.3.1），未發佈。模擬器測試在「更新密碼確認」前中斷（模擬器前景出現非本次安裝的 `game.engine`，故停止操作）；待辦：補測更新密碼確認、詳情頁顯示與編輯頁移除連結，於 SM-A1760 覆蓋安裝後以真實 App 實測，並重測 Chrome 網站流程未受影響。已建置的 APK 在 `src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-aligned-debugSigned.apk`（debug 金鑰，可覆蓋安裝）。  

- 2026-11-23 實機複測：SM-T500 安裝階段一 APK（SHA-256 `6f8f92ee217312477b8e86368b33174a4dbee920099dcac84ae9d43dc0a6e08d`）。原生測試 App 以空白表單回填並核對更新後的帳密。移除 App 連結後重新驗證主碼，詳情保留紀錄且不再顯示連結。Chrome 157 經 USB 開啟本機 HTTP 登入頁，儲存後重新開啟表單，核對回填帳號與密碼雜湊相符。

- 2026-11-23：0.3.2（Android 版本碼 3002），已公開發佈 [GitHub Release 0.3.2](https://github.com/HaveLightII/ArgoVault/releases/tag/0.3.2)。附件為 arm64-v8a APK，SHA-256 為 `5290190791985a52011fbf18f580eac73f716fa63eade007195c61c2b0bebb5a`。本機 uber-apk-signer 1.3.0 簽署，已與 GitHub 0.3.1 APK 比對憑證一致。SM-T500 覆蓋升級後核對 APK 雜湊，確認既有紀錄可解鎖回填。改用不同簽章的同套件測試 App 後，出現警告且該紀錄從預設清單排除。舊套件名稱比對僅適用於尚未連結該 App 的紀錄。

- 2026-12-04：Android 以生物辨識為預設解鎖方式（解鎖頁於啟動與回到前景時自動跳出驗證，主碼對話框亦同，見 6.4）；自動填入改為就地模式（透明驗證畫面，單筆符合直接填入，見 6.5）；記住上次使用的設定檔（`cfg.last`，見 4.2）。同日實機通過 8.2 第 8 至 12 項（原生 App 與外觀目視除外）。

- 2026-12-04：版本改為 0.3.3（Android 版本碼 3003），於 Ubuntu 主機建置 arm64-v8a APK（SHA-256 `3bcdc83afd0ebef4d74c349ecd7fca862438ef47c05a410032d4233ef96348f3`，uber-apk-signer 1.3.0 簽署，憑證與 GitHub 0.3.2 APK 比對一致；內容與實機測試的建置只差版本號，未再安裝實測）與 amd64 `.deb`（SHA-256 `47a63d5fd8e1356226331bf25000122e0e5ee3af63dd2beb9972fd5bdba9e056`，相依 `libwebkit2gtk-4.1-0`、`libgtk-3-0`；以 `xvfb-run` 確認可啟動並建立資料目錄，未做介面實測）。未附 macOS 與 Windows 安裝檔。已公開發佈 [GitHub Release 0.3.3](https://github.com/HaveLightII/ArgoVault/releases/tag/0.3.3)（標籤 `0.3.3` 指向 `83b4fca`），發佈後下載兩個附件核對雜湊一致。  

- 2026-12-05：Android 的儲存登入密碼對話框以生物辨識為預設（對話框出現即跳出驗證，通過即儲存，見 6.5）；`saveSiteLogin` 的生物辨識分支補上註冊失效、鎖定與主碼已變更的處理；`EN` 新增「儲存至「{n}」」。自動填入清單的副標加入帳戶類型（`afSub`，見 6.5；headless Chrome 加假 `PwAF` 於完整畫面與就地卡片各通過 9 項）。只改 `src/index.html` 與文件；`README.pdf` 於發佈後才重新產生（見本節末項）。實機驗證用的是版本號仍為 0.3.3 的建置（APK SHA-256 `0abd0bc0e74442a26aa755a0df5ba49a24aa23b9813d195c8658feaf41524787`，版本碼 3003），覆蓋安裝到 SM-A1760（原為 0.3.3 發行版）後完成 8.2 所列的部分驗證。  

- 2026-12-05：版本改為 0.3.4（Android 版本碼 3004；`tauri.conf.json`、`Cargo.toml`、`package.json` 與兩個 lock 檔，README 的下載說明同步）。於 Ubuntu 主機建置 arm64-v8a APK（SHA-256 `b4bfa297900df633dc87df131b7505ac1f4e4f59c05cad4047896a738a157bb8`，uber-apk-signer 1.3.0 簽署，憑證與 GitHub 0.3.3 APK 以 `apksigner verify --print-certs` 比對一致；內容與實機驗證的建置只差版本號）與 amd64 `.deb`（SHA-256 `7f5c273edd458628a4bf5217580ea5ab34a84664e2fff53ea0615ded9fd498d9`，相依 `libwebkit2gtk-4.1-0`、`libgtk-3-0`；解開後以 `xvfb-run` 確認可啟動並建立資料目錄，未做介面實測）。APK 已覆蓋安裝到 SM-A1760：安裝成功、版本顯示 0.3.4、行程啟動且無當機紀錄；當時手機已鎖定，未做畫面檢查。未附 macOS 與 Windows 安裝檔。已公開發佈 [GitHub Release 0.3.4](https://github.com/HaveLightII/ArgoVault/releases/tag/0.3.4)（標籤 `0.3.4` 指向 `f05627a`），發佈後下載兩個附件核對雜湊一致。  

- 2026-12-05：以 `mdtopdf README.md`（`~/.local/bin/mdtopdf`，pandoc 加 xelatex）重新產生 `README.pdf`（10 頁，內容為 0.3.4；先前的版本停在 2026-11-13）。README 開頭的 shields.io 徽章是 SVG，pandoc 抓得到圖時需要 `rsvg-convert`（套件 `librsvg2-bin`），否則 LaTeX 以 `Package svg Error` 失敗；Ubuntu 主機已於同日以 `sudo apt install librsvg2-bin` 安裝，之後可直接執行（macOS 主機是否已有未確認）。`sudo` 須在一般終端機執行：Claude Code 的 `!` 沒有終端機，會以 `A terminal is required to authenticate` 失敗。舊版 PDF 的徽章只有替代文字，新版為圖形。  

- 2026-12-08（`42ef200`）Android 網站與原生 App 的密碼儲存改為來源畫面上的獨立彈窗。主畫面與彈窗共用密文版本檢查。實機與 JUnit 涵蓋範圍見 6.1、8.2。中英文 README 與隨附 PDF 均標示了此流程與 0.3.4 發行版的差異。

- 2026-12-10：0.3.7（Android 版本碼 3007）放寬帳號欄辨識，規則見 6.5，驗證見 8.2 第 14 項。Ubuntu 主機的 `~/Android/Sdk` 與 `~/bin/uber-apk-signer-1.3.0.jar` 曾遺失，同日從 HDD 舊系統分割區（`sdb7`）複製回來。於 Ubuntu 主機建置 arm64-v8a APK（SHA-256 `d475485bb53e901d43dd40660a2fa0be2af1976ddb677f857fafdd23c970940c`，uber-apk-signer 1.3.0 簽署，憑證摘要 `1e08a903…187b5953`），已覆蓋安裝到原為 0.3.6 的 SM-A1760，版本顯示 0.3.7。只附 APK，未建置桌面安裝檔。

## 參考資料

- Apple. (n.d.). *SecureEnclave*. Apple Developer Documentation. https://developer.apple.com/documentation/cryptokit/secureenclave  
- Android Developers. (n.d.-a). *Show a biometric authentication dialog*. Google. https://developer.android.com/identity/sign-in/biometric-auth  
- Android Developers. (n.d.-b). *Build autofill services*. Google. https://developer.android.com/identity/autofill/autofill-services  
- Android Developers Blog. (2024, October 16). *Chrome on Android to support third-party autofill services natively*. Google. https://android-developers.googleblog.com/2024/10/chrome-3p-autofill-services.html  
- GitHub Docs. (n.d.). *Renaming a repository*. GitHub. https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository  
- Microsoft. (n.d.). *KeyCredentialManager class*. Microsoft Learn. https://learn.microsoft.com/en-us/uwp/api/windows.security.credentials.keycredentialmanager  
- Tauri. (n.d.-a). *Biometric*. https://v2.tauri.app/fr/plugin/biometric/  
- Tauri. (n.d.-b). *Prerequisites*. https://v2.tauri.app/start/prerequisites/  
