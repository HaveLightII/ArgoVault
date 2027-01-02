# ArgoVault 交接文件

更新於 2027-01-01。最新發行版 **0.7.6**（2027-01-01，標籤 `0.7.6` 指向 `f6d1496b11295f135e2b5b0f58e4312d0d45d449`，Android 版本碼 7006，擴充功能 1.2.15），GitHub Latest Release。各版說明與附件雜湊見 GitHub Release，逐筆變更見 `git log`，本文件只留最終狀態、不可破壞的約定與待辦。

## 1. 專案與目前狀態

離線、多設定檔密碼庫，原 Python 命令列程式 `PyPasswords.py` 的 HTML 重寫（原名 PyPasswords，2026-11-11 改名）。前端單一檔案 `src/index.html`（原生 JavaScript，無外部相依、無網路請求），Tauri 2 打包 Android、macOS、Windows、Linux（`.deb`）；也可直接在瀏覽器開啟（資料存 `localStorage`，Tauri 內存 AppData 檔案，以 `window.__TAURI__` 自動切換）。

- 倉庫：`git@github.com:HaveLightII/ArgoVault.git`（分支 `main`），本機 `~/gits/ArgoVault`；GitHub 帳號 `HaveLightII`，Issue 表單在 `.github/ISSUE_TEMPLATE/`。
- `identifier` 為 `com.havelight.pypasswords`，不可更動（改了等於另一個 App，資料不通）。crate 與 lib 名稱仍是 `pypasswords`、`libpypasswords_lib.so`，刻意不改。
- 0.7.6 內容：HTTPS 網頁右鍵 ArgoVault 子選單五項、右鍵填入／儲存無 popup、popup 失焦自動關閉、生物辨識只解鎖不自動存入、macOS 前景喚起、提醒阻斷設定 `msgBlock`。升級後須覆蓋安裝、完全關閉重開、重新連接瀏覽器並重新載入擴充功能至 1.2.15。
- 0.7.6 發行證據：`release.yml` run 53146489790 成功（secret 未設定，publish 未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 本機建置版，CI 補 Windows EXE／MSI 並核對 ProductVersion 0.7.6）；五資產下載核對大小與 SHA-256 與 GitHub digest 一致：APK 8,061,395 bytes `e260193bd49d877858e2f188d9b1da4711d994da838cc33a49d212c022436ee7`（versionName 0.7.6、版本碼 7006、zipalign 與 apksigner v2／v3 通過、簽署憑證 `1e08a903aef9c3a721510b64ec764d01d3d094eb954161b62544ea8f187b5953` 與前版相同）；dmg 10,055,385 `d6c15d98c300e298170d97e1ce93684b4eb75243e758fe63f86911158d0b0e8b`（維護者固定簽章 `ArgoVault Local Signing` 建置，零警告、未公證）；deb 2,965,356 `01be09d614ce077066dfed3ca6ab6075aa6b3b9b989396efecba7ee28f6fc59d`（`dpkg-deb` 0.7.6 amd64、內嵌擴充功能 1.2.15）；EXE 2,091,138 `2353ef50885af4927f34e6817d5c9a833abf5727836b503f303a80f28c819152`；MSI 3,080,192 `9b984ec0fdf440908ea1ad6fa5edd52d001e5c7fae002892e49e8e77168e3f1f`。
- 實測裝置皆三星 arm64：SM-T500（Android 12，無強生物辨識）、SM-A1760、SM-A076B（Android 17）；安裝的是 debug 金鑰簽署的 release APK。桌面：Ubuntu 26.04 GNOME Wayland、macOS（Apple Silicon）、Windows 11。
- F-Droid：2026-12-09 維護者關閉 0.3.6 收錄申請（缺 Fastlane 資料、公開開發未滿三個月，官方 CI 未執行）。metadata 已隨發行更新至 0.7.6（7006）；2027-02-11 滿三個月後以當時最新版再申請（見第 9 節）。

## 2. 使用者偏好與開發慣例

- 一律繁體中文（台灣用語），禁止表情符號；避免大陸用語，無台灣譯名保留英文。
- 程式碼簡潔優先，函數與變數 camelCase（Rust 模組層 `#![allow(non_snake_case)]`，新模組勿遺漏）；數學式 LaTeX。
- 指令列區塊內不寫註解；解釋於區塊後以「行號：說明」條列。
- Markdown：標題僅一個 `#`，次標題 `##`、`###`；段落行尾兩個空格；標題、列表、表格前後留空白行；表格附 `| --- |`；內文 `\n`、`\t`、反斜線以反引號包裹。
- 事實性主張引用可信來源（APA 第七版）；不確定主動標示；使用者前提有誤直接指出；以最新指示為準。條件式需求（「有效能優勢才做」）以實測數據判斷並回報。
- 使用者上傳檔案要求修改時交付完整檔案；交付用 `present_files`，不用 Artifact 發布。使用者常貼終端機輸出，回答前逐行核對；不要建議重導向到 `$(tty)`，`git` 長輸出用 `--no-pager`。
- 每個里程碑更新本文件並盡量精簡；實作、commit、push、發布、對外送出是不同停點，未指示不發布。發布資產版號與實質必須一致，不得改名舊版建置充當新版；已發布版後的新修正先 patch 增版再請維護者建置。
- 簽署 APK 用 `java -jar ~/bin/uber-apk-signer-1.3.0.jar -a <未簽署 APK>`（內嵌 debug 金鑰；macOS 主機檔名 `~/bin/uber-apk-signer.jar`，同版同金鑰）。
- 建置主機兩台：Ubuntu 26.04（Android 與 Linux `.deb`，約 7 GB 記憶體，`cargo` 與 Gradle 不可同時執行）與 macOS（只有 Command Line Tools，無 Xcode；macOS 版建置，也可建 Android：`ANDROID_HOME=~/Android/Sdk`、NDK `27.2.12479018`、JDK 17）。`sudo` 須在一般終端機執行。
- 實機測試用隔離測試設定檔與假資料，不操作既有設定檔；開啟 App 前以套件識別碼核對（手機另有舊版密碼庫 `com.example.pwvault`，勿開錯、不操作、不刪除）。

## 3. 資料格式

設定檔名稱規則 `[\w\-\u4e00-\u9fff]+`。三種格式由檔頭自我描述；介面稱 PWV1 至 PWV3，程式內部識別值 `"FERNET"`、`"PWV2"`、`"PWV3"`，不可更動。不得改檔頭與加密格式，除非另行規劃核准。

| 名稱 | 檔案位元組配置 | 金鑰衍生與加密 |
| --- | --- | --- |
| PWV1（Fernet） | `SALT(16)` + Fernet token（ASCII urlsafe base64，開頭 `gAAAA`），無 MAGIC | PBKDF2-HMAC-SHA256，600000 次，32 位元組 |
| PWV2 | `"PWV2"` + `SALT(16)` + `NONCE(12)` + 密文含 tag | PBKDF2-HMAC-SHA256，600000 次，AES-256-GCM |
| PWV3（預設） | `"PWV3"` + `0x01` + `SALT(16)` + `NONCE(12)` + 密文含 tag | Argon2id（19456 KiB、2 次、1 lane、32 位元組、0x13），AES-256-GCM |

- 明文 JSON `{"records":[...]}`；紀錄欄位 `id`（新紀錄 16 個十六進位字元，`/*CORE*/` 內 `newId(taken)` 產生並避開既有 ID；既有 8 字元 ID 不動）、`accountType`、`accountName`、`password`、`linkedAccount`、`name`、`notes`（字串陣列），選填 `username`（登入帳號，0.6.0 起，空值不保存）、`urls`（多網址陣列，`url` 為 `urls[0]` 鏡像，清空移除 `urls`，比對全部網址）、`url`、`apps`（`{pkg, cert, label}`，`cert` 為簽署憑證 SHA-256 十六進位，多重簽署排序後逗號相接）。舊版忽略新欄位，舊版編輯後新欄位可能遺失或過期。
- 空資料庫最小長度 PWV2、PWV3 為 28 位元組。
- 備份預設檔名 `argovault-<設定檔>-<YYYYMMDD>.bin`（本地日期），檢查碼 `<實際儲存檔名>.sha256`；匯入檔名符合 `argovault-<名稱>-<8 位數字>` 時建議名稱還原為 `<名稱>`。CSV 欄位 `帳戶類型,帳號名稱,密碼,連結帳戶,姓名,備註`，另可選 `網址`；含「備註」的欄名皆為備註，單欄以 `;` 或 `；` 分隔。
- 密碼生成：長度 12 至 64；英數字加 `!@#$%^&*()-_=+[]{}`；須同時含小寫、大寫、數字、符號。
- 儲存位置：Tauri 內 `<AppData>/vault/<設定檔>.bin`，瀏覽器 `localStorage` 鍵 `pwv:<profile>`（base64）；設定 `<AppData>/settings.json`（瀏覽器 `pwv-settings`）。

## 4. 功能、設定與安全設計

### 4.1 功能

- 設定檔建立（選 PWV3／PWV2／PWV1、主碼二次確認、離線弱密碼檢查可關）、解鎖、匯入、刪除。紀錄新增、編輯、單筆與多選刪除、搜尋（`accountName`、`accountType`、`name`、`username`，不分大小寫部分比對，不比對網址）、備註逐行編輯。
- 刪除依序確認、PIN（已設定時）、主碼；刪資料庫另須輸入完整名稱。
- 「更多」：匯出／匯入備份（匯入顯示檔名、大小、檔頭、格式、SHA-256）、匯入 CSV（預覽、重複衝突略過）、轉換加密格式（新 salt、先解密比對、舊檔留 `.bin.bak`）、變更主碼、多選刪除、生物辨識啟用／停用、裝置同步分享與拉取。
- 生成密碼對話框、強度條（可關）、中英文介面與外觀（跟隨系統／淺色／深色，立即切換）。
- 所有 `confirm`／`prompt` 為自製 `<dialog id="dlgAsk">`；全頁 `user-select:none`（輸入框與 SHA-256 欄位例外）；`isEnter` 忽略輸入法組字。

### 4.2 設定項目（`cfg`，讀取逐項驗證，不合法退回預設）

| 設定 | 預設 | 說明 |
| --- | --- | --- |
| 語言 | 跟隨系統 | 繁體中文、English |
| 預設加密格式 | PWV3 | 建立表單預設；選 PWV1／PWV2 為降級 |
| 解鎖時自動轉換（`auto`） | 關 | 失敗只顯示錯誤；自動填入模式不轉換 |
| 密碼強度檢查（`weak`） | 開 | 弱主碼警告與強度條 |
| 生成密碼預設長度（`len`） | 20 | 12 至 64 |
| 禁止截圖（`secure`） | 開 | 僅 Android；既有使用者不受預設變更影響 |
| 閒置自動鎖定（`idle`） | 5 分 | 1、3、5、10、30 |
| 切到背景後鎖定（`bg`） | 1 分 | 30 秒、1、5、15 分；不提供「立即」（系統檔案對話框會進背景） |
| 查看密碼顯示時間（`rev`） | 30 秒 | 15、30、60 |
| 查看前再輸入主碼（`reauth`） | 開 | 關閉時保留不可匯出 `CryptoKey`（`S.ses`）；刪除、匯入、變更主碼、轉換格式一律仍要求 |
| 編輯寬限期（`editGrace`） | 關（0） | 5、10、30、60 分；驗證成功起算、使用不延長；到期、鎖定、切換、變更主碼、轉換、還原預設失效；刪除、匯入不在寬限內；瀏覽器／自動填入儲存不適用 |
| 自動填入帳號欄位（`afUser`） | `accountName` | 或 `linkedAccount`；僅 Android |
| 複製後提醒清除剪貼簿（`clip`） | 開 | App 不自動清除 |
| 提醒需確認（`msgBlock`） | 關 | 開啟後錯誤／提醒 `toast` 改排隊對話框，成功訊息仍自動消失 |
| 刪除用 PIN（`pin`） | 未設定 | 4 至 8 位數字，PBKDF2-SHA256 100000 次雜湊；只防誤刪 |

「還原預設值」保留語言與 `last`，有 PIN 須先輸入。`cfg.last` 無介面：記錄上次選擇的設定檔（主程式解鎖／建立寫入，自動填入浮動選單經 `PwAF.remember` 只改 `settings.json` 的 `last`），`refreshGate` 以 `pickProfile` 優先選取，已刪除退回目前選取或排序第一個。

### 4.3 安全不變量（不可放寬）

- 解鎖後記憶體只保留清單中繼資料（`id`、`accountType`、`accountName`、`name`）；例外為 `reauth` 關閉或 `editGrace` 開啟時的 `S.ses`（不可匯出 `CryptoKey`）。
- 主碼輸入後立即轉 `Uint8Array` 並清空輸入框，用畢 `fill(0)`；Argon2id 在 Blob Worker 執行、緩衝清零、Worker 用完終止。JavaScript 無法保證覆寫字串記憶體。
- 查看密碼預設遮罩自動隱藏；編輯只保留不可匯出 `CryptoKey`，儲存時重新解密最新資料合併，編輯表單閒置 120 秒取消；編輯中切背景不取消、不啟動背景鎖定，密碼欄改回遮罩，逾 5 分鐘取消。
- `pagehide` 立即鎖定；進背景清除已顯示密碼與編輯表單，逾設定時間整體鎖定。
- 寫入：暫存檔讀回比對、fsync、保留可用 `.bin.bak` 後才取代主檔；寫入前核對開啟時密文版本（SHA-256）；主檔與備份皆不可用時舊主檔改名 `.bin.damaged` 保留。Android `VaultFiles.change` 與桌面 `vault_write`／`vault_delete` 規則相同。
- 主 WebView CSP 與導覽攔截（只允許 App 自己的頁面）；Android 複製密碼標記敏感（`PwBio.copySecret`，Samsung 鍵盤建議仍顯示明文為已知限制）。
- 桌面擴充功能不取得紀錄清單：App 內解鎖並選定紀錄後才一次性回傳該筆帳密，綁定 HTTPS 來源與原分頁、90 秒失效、不自動送出；逐站啟用，未啟用網站／頁框不擷取、不填入、不生成、不匯出結構（手動儲存空白對話框不讀頁面）；嵌入頁框頂層與頁框皆須啟用，比對以頁框 origin 為準，不擴大常駐權限；srcdoc／`about:blank` 與 sandboxed 頁框拒絕。
- Android 自動填入鎖定時不洩漏帳號；網域須等於紀錄網址主機或子網域（`evil-example.com` 不符合 `example.com`）；原生 App 核對套件與簽章，簽章不符警告並排除；瀏覽器信任未確認或非 https 時只顯示清單不直接填入。
- 生物辨識包裝主碼而非衍生金鑰；主碼變更重新註冊或停用；新增指紋使 Android／macOS 註冊失效；儲存對話框生物辨識只解鎖，不自動確認儲存。

## 5. `index.html` 結構與不可破壞的約定

由上而下：`<style>`（設計 token、深色模式、480px 與 820px 斷點）、HTML（`#gate`、`#afp`、`#vault`、各 `dialog`、`#busy`、`#toast`）、`/*A2*/…/*A2END*/`（BLAKE2b 與 Argon2id）、`argon2Async`、`/*CORE*/…/*COREEND*/`（`hdr`、`derive`、`unseal`、`seal`、`openVault`、`newId`）、設定與多語系、儲存層、事件與介面、啟動區塊。

- `/*A2*/` 與 `/*A2END*/` 各只能出現一次（程式內字串拼接避免自我比對），HTML 不可壓縮或改寫：Worker 以 `document.currentScript.textContent` 切出 A2 區段。
- 新增使用者看得到的字串必須同時加進 `EN` 字典（中文原句為鍵）；`toast()`、`work()`、`Error.message` 經 `t()`；`data-nt` 元素由 JS 填入，產生時呼叫 `t()`。
- `storeGet` 與 `rawVault` 為同步函式，依賴啟動載入的 `vaultCache`，不可改非同步。
- `askDlg` 與 `ask` 的 `onclose` 必須 `if(!d.open)`，否則前一次延後 `close` 會被當第二次取消。
- `authOpen(reason, mode)`：`mode` 真（查看）且 `reauth` 假，或 `mode==="edit"` 且寬限未到期，且 `S.ses` 與檔頭 `fmt`、`salt` 相符時直接 `unseal`，否則詢問主碼；成功更新 `S.authAt` 並在 `sesNeeded()` 時快取金鑰。刪除、匯入不傳 `mode` 一律驗證，成功同樣重起寬限。
- `ask(reason, bio)`：`bio` 真且已註冊時顯示生物辨識鈕（只有 `authOpen` 傳 `true`；啟用生物辨識與變更主碼不用）；失敗訊息顯示對話框內 `#aErr`；驗證後無法開庫停用註冊。
- 解鎖共用 `doUnlock(name, pw, fromBio)`；生物辨識解鎖後無法開庫自動停用註冊。
- Android 生物辨識預設（`bioFirst()`）：`bioAuto()` 觸發點只有主程式啟動、回到前景、自動填入畫面啟動；手動鎖定與切換設定檔不觸發。防護 `bioBusy`、`bioAt`（關閉後 1.5 秒不重跳）、`bioHold`（檔案選擇器回來略過一次）、有對話框或 `#busy` 不跳。儲存對話框 `presentSiteSave()` 自動生物辨識只解鎖（`chooseExistingAccount(true)`），解鎖後停留選既有帳號或明確儲存，不自動寫入。
- 自動填入浮動卡片（`body.afq`）：開頭 script 在 `window.PwAF` 存在時設定 `af afq` 並掛 `error` 保險；`afq` 全程不移除，解鎖、清單、瀏覽器詢問、連結詢問皆浮動卡片；每條需主碼或失敗路徑呼叫 `afShow()`；`afAutoFill` 只在未顯示解鎖卡片的就地生物辨識路徑為真，恰一筆符合才直接填入，顯示過卡片後一律顯示清單；點卡片外空白即 `PwAF.cancel()`（驗證中或卡片已顯示時）。
- 橋接物件（不存在時按鈕隱藏）：`window.PwBio`（Android 原生橋接；macOS／Windows 前端 shim）、`window.WebsiteSave`（僅 Android 儲存彈窗）、`window.PwAF`（僅 Android 自動填入，只讀，不建立 `S`）。
- 陷阱：`lock()` 不可引用不存在的元素 ID；鍵盤 `onkeydown` 對非 Enter 不可 `return false`；`unseal` 最小長度 28。

## 6. 平台整合

### 6.1 Android

- 檔案：`src-tauri/gen/android/` 內 `MainActivity.kt`（狀態列內縮、禁止截圖、返回鍵）、`PwBio.kt`（生物辨識橋接）、`ArgoAutofillService.kt`、`AutofillAuthActivity.kt`、`AutofillSaveActivity.kt`、`WebsiteSave.kt`、`VaultFiles.kt`、`res/layout/autofill_item.xml`。建置時 `syncAutofillAsset` 複製 `src/index.html` 為 `assets/argovault-af.html`（產物，不納入版控）。
- 禁止截圖：`FLAG_SECURE`，新安裝預設開；自動填入驗證畫面與儲存彈窗一律啟用。返回鍵順序：先關最上層對話框，運算中不處理，其次鎖定／結束（細節以程式碼為準）。
- 生物辨識：自寫橋接（不用 Tauri 外掛，其只回成功失敗不保管金鑰）。每設定檔一把 Keystore AES-256-GCM 金鑰（`setUserAuthenticationRequired(true)`、`setInvalidatedByBiometricEnrollment(true)`，僅 `BIOMETRIC_STRONG`）；回傳 `window.__pwBioDone(id, code, data)`，`code` 為 `ok`／`cancel`／`lockout`／`missing`／`invalidated`／`error`；取消錯誤碼 `10` 使用者關閉、`13` 改用主碼、`5` 系統取消。
- 自動填入：鎖定時只回傳需驗證的 `Dataset`（值 `null`），自家畫面略過，無密碼欄不回應；`AutofillAuthActivity` 為 `FLAG_SECURE`、禁止導覽、`WebViewAssetLoader` 載入 `https://appassets.androidplatform.net/assets/argovault-af.html`，掛 `PwAF` 與 `PwBio`；建議版面用自訂 `autofill_item`（系統版面深色主題呈空白）；切背景或閒置 90 秒取消，每次填入都要解鎖，不寫入 vault。
- 瀏覽器信任：網站網域由請求 App 回報，任何 App 可宣稱；未信任瀏覽器先詢問，未信任或非 https 只顯示清單加警告，信任清單在設定頁列出與清除。
- 原生 App：比對 `apps` 的 `pkg` 與 `cert`；簽章不符不列符合並警告；未連結紀錄支援舊資料相容比對；儲存時符合且帳號相同確認後更新，恰一筆帳密相同詢問連結。需 `QUERY_ALL_PACKAGES` 才能查來源簽章並附 `SaveInfo`。
- 儲存彈窗：Android 9 以上經 `SaveCallback.onSuccess(IntentSender)` 開啟；原生 App 送出後可能立即結束，服務直接 `startActivity` 開獨立工作。系統在填入值未修改時不跳儲存提示，手動選取不會建立連結（待辦：選取後留不含密碼待辦，主程式下次解鎖詢問，未實作）。
- 備份關閉：`allowBackup="false"`、`fullBackupContent="false"`、`dataExtractionRules` 排除全部 9 個 domain；已以 `bmgr backupnow` 確認被拒。
- 已知限制：只有帳號欄不回應；先帳號後密碼的登入只能在密碼頁填密碼；瀏覽器只測過 Chrome；不使用公共尾碼清單，網址勿填 `co.uk`、`github.io` 類。

### 6.2 macOS／Windows 生物辨識

- macOS：`src-tauri/macos/bio.swift` 以 CryptoKit 建每設定檔一把 Secure Enclave P-256 金鑰（`privateKeyUsage` 加 `biometryCurrentSet`）；先 `LAContext.evaluatePolicy`（僅生物辨識）同 context 交金鑰使用，預期只跳一次 Touch ID；`build.rs` 目標 macOS 時以 `swiftc` 編靜態庫連結（不需 Xcode）。無 Touch ID 狀態 `nohw`；`.bio` 檔不隨備份匯出，換機重新啟用。adhoc 簽署可建立與還原金鑰（實機 OK）。
- Windows：每設定檔一把 `KeyCredential`（`ArgoVault-<設定檔>`，有 TPM 硬體保護），對隨機 32 位元組挑戰 `RequestSignAsync` 觸發 Windows Hello，SHA-256 衍生包裝金鑰；啟用預期跳兩次（建金鑰、簽章）；`focusPrompt` 輪詢 `Credential Dialog Xaml Host` 帶到前景。實機 OK；未設定 Hello 提示、變更主碼更新、停用後金鑰刪除未實測。
- 前端 shim：無 `PwBio`、為 Tauri 且 UA 含 `Macintosh` 或 `Windows NT` 時注入同協定 shim（`desktop:true`）；`status()`、`has()` 同步，由 `bioInit()` 載入快取。

### 6.3 裝置同步（整檔）

- 傳設定檔密文原樣，不逐筆合併，後匯入者蓋掉另一方（覆蓋前留 `.bin.bak`）。Rust `src-tauri/src/sync.rs` 全平台共用；TCP 預設埠 47826（占用改隨機埠，位址顯示 `IP:埠`）；6 位數配對碼 SPAKE2（Ed25519）協商金鑰後全程加密；驗證前共用 5 秒總期限（`PRE`），慢速滴送無法延長；錯三次停止。
- 前端 `#dlgSync`，拉取成功包成 `File` 交既有 `importBackup`；`lock()` 關閉分享。分享列出全部候選位址（本機 IP 以 UDP `local_addr` 推得，多網卡可能不準，提示自行查看）。
- Android 17 對 `targetSdk` 37 強制 `ACCESS_LOCAL_NETWORK` 執行期權限，未授權區網連不上；macOS `Info.plist` 提供 `NSLocalNetworkUsageDescription`，權限綁簽署身分，adhoc 建置身分改變會失效（`No route to host`），故 macOS 發行用固定簽章（見 `docs/macos-signing.md`）。`sync_pull` 錯誤附系統訊息分辨逾時／被拒／本機被擋。分享端自連一次為權宜處理，很可能已無必要，移除前需實機驗證。
- 已驗證 Mac 與 Android 17 雙向同步；Windows、Android 對 Android 未測。

### 6.4 桌面瀏覽器擴充功能

- 組成：`browser-extension/`（`background.js`、`popup.js`、`fill.js`、`actions.js`、`ui.js`）與 `src-tauri/src/browser/`（原生通訊 host、安裝與註冊）。連接時寫入擴充功能資料夾與 Chrome／Edge Native Messaging manifest（host `com.havelight.argovault`）；中斷連接清除註冊與資料夾。覆蓋安裝新版只換二進位，須重新連接才更新擴充功能檔案，再於擴充功能頁重新載入。新增子目錄檔案時先驗證實際安裝寫入路徑（0.6.6 曾漏建 `icons/` 致連接失敗）。
- 逐站啟用：HTTPS 來源（含連接埠）逐站請求權限，不要求全站常駐；未啟用不讀頁面。填入支援標準登入、兩步驟（免選第二次）、嵌入頁框、其他帳號填入（網站不符警示確認，成功後詢問新增網站連結）；表單辨識評分制（最高分須達 90 且領先次名 15 分），拒絕明示原因；亂數填入只填新密碼與確認欄，一般登入拒絕；結構匯出去識別化 JSON 只寫剪貼簿、永不含欄位值、來源不含路徑查詢、標籤遮蔽、貼出前再看一次，八案例回歸語料併入測試，改評分先跑完整語料。
- 右鍵子選單（0.7.6）：父項目 ArgoVault 五子項目，`contexts:["page","frame","editable"]`、`documentUrlPatterns:["https://*/*"]`；工具列圖示右鍵三項保留；啟用／停用經網站設定 popup（選單全域建立無法反映各分頁狀態）；右鍵 `frameId` 優先該頁框，仍通過啟用、評分與定向注入再驗 origin；未分類拒絕不退回其他頁框；`about:blank`／srcdoc 框內無子選單為已知限制。
- 無 popup 填入／儲存：worker 直接執行，只有 App 對話框出現；popup 僅後備（未啟用、表單拒絕、未連接／取消／逾時／未呈現，逐一區分原因，不靜默、不自動重跑）；等待過久開 waiting popup 提示點 App 圖示，direct 繼續、結果由該 popup 領取；同一分頁同時只跑一個直接操作，第二擊明示 busy。亂數、結構匯出、網站設定維持 popup。
- popup 失焦關閉：只在實際觀察到聚焦後失去才關（從未聚焦不自關，GNOME Wayland focus-stealing prevention 下視窗可能從未取得焦點）；busy／hold（待重試亂數）不關；confirm 失焦等同取消，不自動儲存。
- App 對話框呈現：桌面不以 `document.hidden` 拒絕呈現；呈現後不因遮住、失焦、hidden、手動叫回取消，只由明確操作或 90 秒 TTL 結束；儲存 ack 等呈現才回成功，未呈現保留 ticket 至 TTL。填入／儲存完成後若非使用者原本在用 App，退到背景回瀏覽器（macOS App 層級隱藏），程序續留。
- 前景喚起：Linux remap 加暫時 always-on-top 3 秒與 urgent；macOS 原生主機以 `/usr/bin/open -a <bundle>`（warm 不加 `-n`）請 LaunchServices 啟用既有實例，App 端 `NSApplication.activate()` 聚焦，仍未啟用 Dock 跳動提示。使用者正在使用 App 時不干擾。

### 6.5 桌面寫入、單一實例、CSP

- `vault.rs`：`vault_write(name, bytes, expected)`／`vault_delete(name, expected)`；`create_new` 唯一暫存檔（`.bin.tmp`）、`sync_all` 讀回比對、主檔可用時複製 `.bin.bak`、版本核對規則同 Android；刪除依序 `.bin.damaged`、`.bin.bak`、主檔，失敗不顯示已刪除；寫入名稱 `safeName` 只接受 Unicode 英數字、`_`、`-`，刪除 `deletableName` 較寬鬆。寫入鎖只在單一程序內，靠單一實例鎖涵蓋；取鎖出錯不帶鎖啟動時競態仍在。
- `instance.rs`：桌面單一實例鎖與 `session.json` 在 `dirs::data_local_dir()/com.havelight.pypasswords/browser/`（Linux 通常 `~/.local/share/com.havelight.pypasswords/browser/`）；第二實例送 `focus` 後結束；Linux 本機埠只接受 `focus`；取鎖出錯照常啟動無鎖並 stderr 一行。
- CSP：`tauri.conf.json` 的 `app.security.csp` 限制來源，`worker-src blob:`、`child-src blob:`、`frame-src 'none'`；`nav.rs` 只允許 App 自己的頁面（Windows／Android `http://tauri.localhost`，Linux／macOS `tauri://localhost`）。`PwBio.reply` 以 `JSONObject.quote` 帶值進 JS 不拼接字串。

## 7. 建置、測試與發行

### 7.1 釘選版本與環境

- Rust 1.97.1（`rust-toolchain.toml`）、tauri-cli 2.12.2、Node 24 以上（`crypto.argon2Sync`）、JDK 17（`JAVA_HOME`，預設 Java 25 會失敗）、Android NDK `27.2.12479018`（`NDK_HOME` 提供，Gradle 未釘 `ndkVersion`）、Gradle wrapper 9.6.1、playwright-core 1.66.0（裝倉庫以外，`PLAYWRIGHT_CORE` 指向；Chrome 取 `CHROME_PATH`，預設 `/usr/bin/google-chrome`，macOS 為 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`）。
- Ubuntu 主機約 7 GB 記憶體：`cargo` 與 Gradle 不可同時執行，`cargo -j 2`，Gradle `--max-workers=2` 與堆積限制如下。非互動 shell 可能缺登入 PATH，`gh`、`mdtopdf`、`fdroid` 在 `~/.local/bin`，Node 以 nvm 在使用者目錄，push／建置前確認可解析。

### 7.2 檢查指令

```
npm test
node scripts/check-versions.mjs 0.7.6
cd src-tauri && cargo test --lib -j 2
cd src-tauri/gen/android && ./gradlew --no-daemon --max-workers=2 -Dorg.gradle.jvmargs=-Xmx1536m -Pkotlin.compiler.execution.strategy=in-process :app:testUniversalDebugUnitTest
PLAYWRIGHT_CORE=<playwright-core 的路徑> npm run test:ui
git ls-files | grep -E '\.(bin|jks|keystore|apk|dmg|sha256)$'
```

1：Node 測試（`node --test "tests/*.test.cjs"`，新測試檔必須 `*.test.cjs`；0.7.6 為 76 項）。
2：核對 `tauri.conf.json`、`Cargo.toml`、`package.json` 與兩個 lock 檔版本一致，發行前執行（參數換目標版）。
3：Rust 單元測試（0.7.6 為 51 項）。
4：Android JUnit（26 項）；不觸發 Rust 建置；需要 `tauri android build` 產生的 `tauri.settings.gradle`、`app/tauri.build.gradle.kts`、`app/tauri.properties`（未納入版控）才能單獨執行。
5：介面測試（0.7.6 為 49 項）；以 `addInitScript` 注入假 `__TAURI__`、`PwBio`、`PwAF`，`page.route` 放在 `http://tauri.localhost/index.html` 並送出正式 CSP；用 PWV2 測（PWV3 每次約 1.7 秒）。
6：提交前執行，不應有輸出。

互通測試：取 `/*A2*/…/*A2END*/` 與 `/*CORE*/…/*COREEND*/` 合併成 JS，開頭加 `globalThis.crypto??=require('crypto').webcrypto;`，與 Python 檔案互相讀寫（PWV1 至 PWV3 已驗證互通）。adb 測試：`uiautomator dump` 讀 WebView 元素（先刪舊檔避免過期座標）；`adb shell input text` 在三星 Chrome 常掉字，逐字送出並讀回；解鎖時不要傾印整個畫面。介面測試另注入 `window.PwSave` 與 `window.WebsiteSave` 測 Android 儲存彈窗。

### 7.3 建置

```
cd ~/gits/ArgoVault
npm run tauri android build -- --apk --target aarch64
java -jar ~/bin/uber-apk-signer-1.3.0.jar -a src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-unsigned.apk
adb install --no-incremental -r src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-aligned-debugSigned.apk
```

1：進入專案（先設 `ANDROID_HOME`、`NDK_HOME`，見 README）。
2：建置 release APK；改 `src/index.html` 必須重建。
3：debug 金鑰對齊簽署。
4：覆蓋安裝（`--no-incremental` 避免增量安裝錯誤）。

- 簽章不同出現 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`：先匯出備份再 `adb uninstall com.havelight.pypasswords`（清空資料）。release 版不能 `run-as`。自有金鑰簽署尚未執行（`keytool` 產 `.jks`、`zipalign`、`apksigner sign`；金鑰遺失無法原地更新，執行前匯出 vault 並備份金鑰與密碼）。
- 圖示：`app-icon.png`（1024×1024、透明、主體中央約 66%、圓角 18%）執行 `npm run tauri icon app-icon.png -- --ios-color "#234e70"`；不更新是啟動器快取。
- macOS：只能在 Mac 建置，`export APPLE_SIGNING_IDENTITY="ArgoVault Local Signing"` 後 `npm run build:macos`（固定簽章避免本機網路權限失效，見 `docs/macos-signing.md`；缺身分停止不退回 adhoc；未公證 Warn 為預期）。只指定 `--bundles dmg` 時 `bundle/macos/` 無 `.app`。
- Linux `.deb`：`npm run tauri build -- --bundles deb`（相依 `libwebkit2gtk-4.1-0`、`libgtk-3-0`；無生物辨識）。
- Windows：Microsoft C++ Build Tools、WebView2 Runtime、Rust `stable-msvc`、Node LTS；`npm install` 後 `npm run tauri build`，產物 `src-tauri\target\release\bundle\msi\` 與 `bundle\nsis\`；資料預期 `%APPDATA%\com.havelight.pypasswords\`；安裝檔未簽署 SmartScreen 警告；`.gitattributes` 固定 `src/index.html` 為 LF。`build.rs` 的 Swift 編譯只在目標 macOS 時執行。

### 7.4 CI 與發行

- `.github/workflows/ci.yml`：push／PR 到 `main` 執行六 job（Versions and npm test、UI tests、cargo ubuntu／windows／macos、Android JUnit），全 success 才算通過。
- `.github/workflows/release.yml`：推送版本號標籤（無 `v` 前綴）觸發，先 `check-versions` 比對標籤，建置三平台桌面安裝檔，`publish` 上傳到已存在的 Release 並核對 SHA-256；不會自動建立 Release，推送標籤後隨即 `gh release create`。CI secret 未設定時不 attach adhoc dmg、保留既有同名資產（Ubuntu 建置 deb、維護者固定簽章 dmg 先行上傳，CI 補 Windows EXE／MSI）。
- 發行前改版號：`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`、`package.json` 與兩個 lock 檔，執行 `node scripts/check-versions.mjs <版本>`；Android 版本碼由 Tauri 依版號產生（0.7.6 為 7006）；同步 README 下載說明，新增 Fastlane 兩語系 `changelogs/<版本碼>.txt`，F-Droid metadata 更新至發行版。擴充功能版號獨立 patch 增版。
- 發行 APK 前 `apksigner verify --print-certs` 確認憑證與前版相同（`1e08a903…187b5953`）；Release 正文寫版本碼與附件 SHA-256；發行後下載五資產核對大小與雜湊、內部版號。標籤附註訊息 `ArgoVault <版本>`，Release 標題同。
- `README.pdf` 納入版控：每次改完 `README.md`，須以 `mdtopdf README.md`（`~/.local/bin/mdtopdf`，pandoc 加 xelatex；徽章 SVG 需 `rsvg-convert`）重新產生 `README.pdf` 並一併 commit，發行時附 Release。2027-01-01 已依精簡後 README 更新並納入版控（9 頁，283,230 bytes，SHA-256 `d4b79d19c4fde291c796b322529450dd8faa9a5c9b6ae8b1de827f3077960aeb`）。
- 絕不納入金鑰（`*.jks`、`*.keystore`、`keystore.properties`）、`*.apk`、`*.dmg`、`node_modules`、`src-tauri/target`、vault 資料（`*.bin`、`*.sha256`、`*.bak`、`*.tmp`）；規則在 `.gitignore`。`src-tauri/gen/android`、`src-tauri/icons`、`app-icon.png`、兩個 lock 檔納入版控。

## 8. 驗證狀態

### 8.1 已驗證（摘要）

- 互通：Python 與 JS 的 PWV1、PWV2、PWV3 互相解密；Argon2id 與 `hashlib.blake2b` 一致；Worker 使運算期間畫面不凍結（最大影格間隔約 1670 ms 降至 18 ms），總時間約 1.7 秒不變。
- Android 實機（SM-T500、SM-A1760、SM-A076B）：基本功能、設定、備份匯出入、CSV、損毀救援、多選刪除、PIN、返回鍵、生物辨識解鎖與就地填入、自動填入建議與浮動選單、網站與原生 App 儲存（新增、更新確認、連結、簽章不符警告）、瀏覽器信任詢問、禁止截圖與備份關閉、背景鎖定。細節見 `docs/status.md` 與 git 歷史。
- 桌面實機：macOS Touch ID、Windows Hello、區網同步 Mac 與 Android 雙向；Linux Ubuntu 26.04 GNOME Wayland 啟動、單一實例、解鎖、編輯搜尋、Chrome 連接、逐站啟停、儲存、備份與 CSV、損毀救援；Windows 11 Edge 連接填入儲存（0.6.1）；macOS Chrome／Edge 連接填入儲存。
- 0.7.6：Ubuntu 三項（網站設定 popup 失焦關閉、右鍵填入、右鍵儲存）、Mac 六項（子選單、失焦關閉、手動叫回儲存／填入、結構匯出、HTTP 不顯示）、指紋解鎖後選擇更新（1.2.13）、App 直接跳前景（1.2.14）皆通過；右鍵子選單、結構匯出自動複製、HTTP 不顯示、登入表單亂數拒絕、HTTPS 頁框內子選單、`msgBlock` 對話框已驗證。直接喚起或 waiting 路徑未指明，未確認。
- 自動化測試 0.7.6：npm 76、介面 49、cargo 51、Android JUnit 26 通過，CI 六 job 全 success。

### 8.2 未驗證

- 1.2.15 Mac 安裝後填入／儲存／亂數主動跳前景（隱藏、被遮住、最小化；1.2.14 已驗，1.2.15 僅警告清除）。
- 後備 popup 各失敗原因文字；Edge 右鍵子選單與失焦關閉；頁框內實際填入優先與右鍵未啟用頁框詢問；註冊表單亂數成功路徑；Windows 0.7.6。
- 0.7.1 至 0.7.5 遺留：FB／Scratch 選組、Meta／Google 變更密碼、編輯寬限期、巴哈姆特／翰林／Board Game Arena／電子發票實際填入（翰林 DOM 未確認）、注音組字、亂數儲存保持、結構匯出剪貼簿實機。0.7.1 驗證清單保留於 `workspace/proactivity/argovault-0.7.1-verification/`（Muse 工作區），維護者決定暫不進行，勿主動重提。
- 第三方 App 儲存與「指紋儲存加更新確認」組合；匯出 `.bin` 以原 Python 版解密、JS 寫出 PWV2 由 Python 解密；Android SAF 截斷與 `defaultPath`；系統檔案對話框進背景不觸發 `pagehide` 原因未確認；禁止截圖最近工作縮圖；重開偶發卡頓原因未確認（復發收集 `adb logcat`）。
- 外部導覽攔截實機觸發；Android Argon2id Worker 在 CSP 下是否執行（失敗悄悄退回主執行緒）；Windows／Linux CSP 下頁面載入（macOS、Android 已確認）；裝置移轉排除實測；斷電情境；桌面真實 App 存檔刪除三平台實測；三平台匯出與複製（收斂權限後）；自有金鑰簽署；Windows Hello 次要情境；同步 Windows 與 Android 對 Android；macOS 改碼重建後舊生物辨識註冊、新增指紋失效；Android 目錄 fsync 落盤、`.damaged` 與暫存清理實機、Windows 改名取代既有 `.damaged`；dmg 下載帶隔離屬性在其他 Mac 首次開啟。
- 測試設定檔與下載測試檔尚未清理（`LinuxTest060`、`RescuedTest060`、`ImportedTest060`、`WinTest061`、`WinImported061`、`RescuedTest061`、`SyncTest1225`、測試 CSV 與備份檔）；清理前須維護者同意，不得刪除既有設定檔。

## 9. 已知限制與待辦

- Argon2id JS 單 lane 不會更快；WebAssembly 評估結論目前不值得（`docs/wasm-argon2-eval.md`，2026-12-30，JS 約 1.1 秒／次）。
- 瀏覽器版資料綁定瀏覽器與來源；解除安裝清空，更換簽章前先匯出備份；設定檔不加密，PIN 與設定可被能讀 App 資料者修改。
- 自動填入後續實測方案見 `docs/autofill-followup-plan.md`（ADB 優先，未實測，需裝置位址與指紋配合）。
- F-Droid：2027-02-11 滿三個月後以當時最新版再申請；送審前重跑 `fdroid lint`、`checkupdates`、`scanner`（fdroidserver 2.4.6，`~/.local/bin/fdroid`，在倉庫外暫存目錄放 metadata 與 fdroiddata 的 `.yamllint`、`config/categories.yml` 刪 `icon` 欄位）；建置設定讓 F-Droid 簽署原始碼 APK，與 GitHub 版金鑰不同，改裝前每個設定檔先匯出備份確認可讀。釘選工具鏈 Rust 1.97.1、tauri-cli 2.12.2、NDK 27.2.12479018；建置設定尚未實際建出 APK。
- 後續候選未核准：逐筆同步合併、TOTP；雲端帳戶與遠端同步與離線定位衝突，不建議。

## 10. 交接快照

必附：`HANDOFF.md`、`src/index.html`。Android／Tauri 工作加附 6.1 檔案與 `tauri.conf.json`、`capabilities/default.json`、`Cargo.toml`、`build.rs`、`Info.plist`、`lib.rs`、`nav.rs`、`sync.rs`、`vault.rs`、`instance.rs`、`main.rs`、`src/browser/`、`macos/bio.swift`、`package.json`；改介面或自動填入加附 `tests/` 與 `browser-extension/`。

完整快照（工作目錄現況，含未提交修改）：

```
cd ~/gits/ArgoVault
a=src-tauri/gen/android/app
k=$a/src/main/java/com/havelight/pypasswords
tar -czf ~/ArgoVault_snapshot_$(date +%Y%m%d).tar.gz HANDOFF.md README.md package.json src/index.html browser-extension/ src-tauri/src/browser/ src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/build.rs src-tauri/Info.plist src-tauri/capabilities/default.json src-tauri/src/lib.rs src-tauri/src/nav.rs src-tauri/src/sync.rs src-tauri/src/vault.rs src-tauri/src/instance.rs src-tauri/src/main.rs src-tauri/macos/bio.swift $a/src/main/AndroidManifest.xml $k/MainActivity.kt $k/PwBio.kt $k/ArgoAutofillService.kt $k/AutofillAuthActivity.kt $k/AutofillSaveActivity.kt $k/WebsiteSave.kt $k/VaultFiles.kt
tar -tzf ~/ArgoVault_snapshot_$(date +%Y%m%d).tar.gz
```

2、3：縮短路徑用的變數。
4：打包；路徑不存在會報錯，依訊息修正。
5：列出內容確認無漏帶；拒收 `.tar.gz` 時改 `zip` 或逐檔上傳。

只做前端或文件時的精簡快照：

```
cd ~/gits/ArgoVault
tar -czf ~/ArgoVault_min_$(date +%Y%m%d).tar.gz HANDOFF.md README.md src/index.html
```

## 參考資料

- 1Password. (n.d.). *Design your website to work best with 1Password*. https://www.1password.dev/web/compatible-website-design
- Android Developers. (n.d.-a). *Show a biometric authentication dialog*. Google. https://developer.android.com/identity/sign-in/biometric-auth
- Android Developers. (n.d.-b). *Build autofill services*. Google. https://developer.android.com/identity/autofill/autofill-services
- Android Developers Blog. (2024, October 16). *Chrome on Android to support third-party autofill services natively*. Google. https://android-developers.googleblog.com/2024/10/chrome-3p-autofill-services.html
- Apple. (n.d.). *SecureEnclave*. Apple Developer Documentation. https://developer.apple.com/documentation/cryptokit/secureenclave
- Bitwarden. (n.d.). *Custom fill assist rules*. https://bitwarden.com/help/custom-fill-assist-rules/
- Google. (2026). *chrome.contextMenus*. Chrome for Developers. https://developer.chrome.com/docs/extensions/mv2/reference/contextMenus
- Microsoft. (n.d.). *KeyCredentialManager class*. Microsoft Learn. https://learn.microsoft.com/en-us/uwp/api/windows.security.credentials.keycredentialmanager
- OWASP. (n.d.). *Password Storage Cheat Sheet*. https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- Tauri. (n.d.-a). *Biometric*. https://v2.tauri.app/fr/plugin/biometric/
- Tauri. (n.d.-b). *Prerequisites*. https://v2.tauri.app/start/prerequisites/
