# ArgoVault

[中文](#中文) | [English](#english)

離線、多設定檔的密碼管理程式：單一 HTML 前端，以 Tauri 2 打包為 Android、macOS、Windows 與 Linux App。
An offline, multi-profile password manager: a single-file HTML frontend packaged with Tauri 2 for Android, macOS, Windows and Linux.

最新版 **0.7.6**（擴充功能 1.2.15）：[下載與發行說明](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.6)

---

## 中文

### 簡介

ArgoVault（原名 PyPasswords）是原 Python 命令列程式 `PyPasswords.py` 的 HTML 重寫版。所有資料只存在本機，以主碼加密；前端是單一檔案 `src/index.html`（原生 JavaScript，無外部相依、無網路請求）。App 只在兩種情況開啟連線，都由 Rust 端處理：使用者啟動裝置同步時的區域網路連線，以及桌面瀏覽器擴充功能把待儲存的登入資料交給 App 時的本機連線。

在瀏覽器直接開啟時資料存於 `localStorage`；在 Tauri 內執行時存於 App 私有資料目錄，依 `window.__TAURI__` 自動切換。

0.7.6 提供 Android arm64-v8a APK（版本碼 7006）、Windows x64 安裝程式與 MSI、Apple Silicon Mac `.dmg`、Debian／Ubuntu amd64 `.deb`。桌面安裝檔未經程式碼簽署或 Apple 公證，SmartScreen 與 Gatekeeper 可能顯示警告。F-Droid 尚未收錄（2026-12-09 關閉 0.3.6 申請），Android 版請從 GitHub Release 下載。

### 功能

- 多設定檔：建立、解鎖、匯入、刪除，各自擁有一組主碼。
- 紀錄管理：新增、編輯、單筆／多選刪除，依帳號名稱、帳戶類型、姓名或登入帳號搜尋；欄位含專屬登入帳號、多個網站網址、逐筆編輯的備註；同一紀錄可連結多個網站與多個 App。
- 生成密碼：長度 12 至 64，須同時含小寫、大寫、數字與符號；可開關強度評估。
- 備份：匯出加密檔 `.bin` 與雜湊檔 `.sha256`，可設定備份提醒；`.bin.damaged` 保留檔可匯出、救援為新設定檔或刪除。
- 匯入 CSV：支援中文格式、Chrome CSV、Bitwarden CSV 與常見英文欄位，匯入前預覽新增、重複、衝突與略過筆數（預設略過重複與衝突；TOTP 等不支援欄位不保存）。
- 生物辨識解鎖（選用）：Android、macOS（Touch ID）、Windows（Windows Hello），逐設定檔啟用，主碼永遠可用。
- Android 自動填入（選用）：系統設定選 ArgoVault 為自動填入服務後，Chrome 登入頁或支援自動填入的 App 點欄位即出現建議，解鎖後只列符合紀錄；手動選取未符合者可連結該網站／App 或只填入；全程在浮動選單完成。註冊或變更密碼時可生成亂數密碼填入，送出後系統提示儲存。
- 桌面 Chrome／Edge 擴充功能：逐站啟用後填入、儲存網站密碼，右鍵子選單五項（填入、儲存、填入亂數密碼、複製表單結構（去識別化）、網站設定），右鍵填入／儲存不開 popup；可在設定中斷連接。操作步驟見下。
- 裝置同步（App 版）：同一區域網路兩台裝置以 6 位數配對碼傳送整個設定檔的加密檔，不做逐筆合併；覆蓋同名設定檔前先確認。
- 介面語言：繁體中文、English、跟隨系統；外觀跟隨系統／淺色／深色。

### 加密格式

三種格式皆由檔頭自我描述，沿用原 Python 版檔案格式；明文為 JSON `{"records":[...]}`。

| 名稱 | 檔案配置 | 金鑰衍生與加密 |
| --- | --- | --- |
| PWV1（Fernet） | `SALT(16)` + Fernet token | PBKDF2-HMAC-SHA256，600000 次 |
| PWV2 | `"PWV2"` + `SALT(16)` + `NONCE(12)` + 密文 | PBKDF2-HMAC-SHA256，600000 次，AES-256-GCM |
| PWV3（預設） | `"PWV3"` + `0x01` + `SALT(16)` + `NONCE(12)` + 密文 | Argon2id（19456 KiB、2 次迭代、1 lane），AES-256-GCM |

Argon2id 為自行以 JavaScript 實作，執行於 Web Worker，運算期間畫面不凍結。

### 安全設計

- 解鎖後記憶體只保留清單中繼資料；查看密碼、編輯、新增、刪除、匯入 CSV、變更主碼、轉換格式預設都要再驗證（「查看密碼前需再次輸入主碼」可關閉；「編輯寬限期」可選 5／10／30／60 分鐘，刪除、匯入、變更主碼、轉換格式不在寬限內）。
- 密碼預設遮罩、顯示後自動隱藏；閒置與切到背景後自動鎖定（時間可調）。
- 寫入先寫暫存檔並讀回比對、fsync 後才取代原檔，保留 `.bak`；寫入前核對開啟時的密文版本。
- 桌面擴充功能不取得紀錄清單：在 App 內解鎖並選定紀錄後才一次性回傳該筆帳密，綁定 HTTPS 來源與原分頁、90 秒失效、不自動送出；逐站啟用，未啟用網站不擷取、不填入、不生成、不匯出結構（手動儲存空白對話框不讀頁面）。嵌入頁框的頂層與頁框網站都須啟用，紀錄以頁框網站比對。
- Android 自動填入鎖定時不洩漏帳號；網站網域須等於紀錄網址主機或其子網域；原生 App 核對套件名稱與簽署憑證，簽章不符警告並排除。
- 生物辨識以通過驗證才能使用的金鑰加密存放主碼（Android Keystore 強生物辨識、macOS Secure Enclave、Windows Hello）；新增指紋會使 Android 與 macOS 註冊失效。便利功能，強度低於主碼。
- Android 主畫面可禁止截圖與螢幕錄影（新安裝預設開啟）；刪除用 PIN（選用）只防誤刪，雜湊儲存。

### 安裝與升級

- Android：安裝 Release 的 APK（arm64-v8a）。
- macOS：將 `ArgoVault.app` 放入「應用程式」。
- Windows：執行 EXE 或 MSI（需要 WebView2 Runtime）。
- Linux：`sudo apt install ./ArgoVault_0.7.6_amd64.deb`；Linux 版沒有生物辨識解鎖。

升級桌面版後，須完全關閉重開 App，在設定重新連接瀏覽器，並在 `chrome://extensions`／`edge://extensions` 重新載入擴充功能，確認版本為 1.2.15。Edge 重新載入後若顯示未啟用或圖示消失，重新以「載入未封裝項目」選擇同一資料夾。

### 桌面擴充功能使用

1. 開啟 ArgoVault 建立設定檔；在「設定」按「連接 Chrome／Edge」，複製顯示的資料夾路徑。開啟 `chrome://extensions` 或 `edge://extensions`，啟用開發人員模式，「載入未封裝項目」選取該資料夾（兩個瀏覽器各載入一次）。
2. 在要使用的 HTTPS 登入頁開啟擴充功能，按「在此網站啟用儲存與填入」並接受網站權限；可逐站停用。填入按「從 ArgoVault 填入」或網頁右鍵 ArgoVault 子選單，在 App 解鎖並選擇紀錄；填入後不自動送出。
3. 儲存：輸入並提交密碼後依擴充功能提示核對，或右鍵「儲存此網站密碼到ArgoVault」。相同密碼略過、密碼變更詢問更新、多筆符合時選擇更新對象；也可按「選擇既有帳號更新」把新密碼存到既有紀錄（只換密碼，舊密碼不保留）。生物辨識只負責解鎖，解鎖後停留選擇，不自動存入。
4. 註冊或變更密碼：右鍵「填入亂數密碼」填入新密碼與確認欄，接著在儲存對話框完成儲存再送出表單，否則亂數密碼遺失無法復原。一般登入表單不會填入亂數密碼。
5. 表單辨識失敗時，在已啟用網站按「複製表單結構（去識別化）」，把去識別化 JSON 貼回回報；匯出永不含欄位值、不自動上傳，未啟用網站不讀取頁面。貼出前請再看一次。

無法辨識的表單、一次性驗證碼欄會安全拒絕並說明原因。網站授權按 HTTPS 來源區分（含連接埠），只逐站請求，不要求全站常駐權限。

### Android 自動填入與儲存

1. 建立設定檔後，到 Android 系統設定將 ArgoVault 選為自動填入服務；Chrome 另在自動填入設定選「使用其他自動填入服務」。
2. 登入頁點欄位出現建議，解鎖後選取紀錄填入；未符合者手動展開選取時可連結或只填入。
3. 送出登入表單後點系統提示「儲存」，在彈窗核對來源與帳號、選擇設定檔，以主碼或生物辨識完成；相同密碼略過、變更詢問更新，也可「選擇既有帳號更新」。

### 在瀏覽器執行

```
git clone https://github.com/HaveLightII/ArgoVault.git
cd ArgoVault
open src/index.html
```

瀏覽器版資料綁定該瀏覽器與網址來源，更換瀏覽器或清除網站資料即遺失，請定期匯出備份。

### 建置

需求：Node.js 24 以上、Rust、JDK 17、Android SDK 與 NDK `27.2.12479018`（Android 建置）。

```
export ANDROID_HOME="$HOME/Android/Sdk"
export NDK_HOME="$ANDROID_HOME/ndk/27.2.12479018"
npm install
npm run tauri android build -- --apk --target aarch64
```

APK 輸出於 `src-tauri/gen/android/app/build/outputs/apk/universal/release/`，需自行對齊並簽署。macOS 版只能在 Mac 建置（固定簽章見 [docs/macos-signing.md](docs/macos-signing.md)）：

```
export APPLE_SIGNING_IDENTITY="ArgoVault Local Signing"
npm run build:macos
```

Windows：`npm run tauri build`（需 Microsoft C++ Build Tools 與 WebView2 Runtime）。Linux `.deb`：`npm run tauri build -- --bundles deb`。開發交接、測試指令與發行規則見 [HANDOFF.md](HANDOFF.md)。

### 專案結構

| 路徑 | 說明 |
| --- | --- |
| `src/index.html` | 全部前端（介面、加密、儲存層） |
| `src-tauri/` | Tauri 2 專案（Rust、設定、權限、圖示） |
| `src-tauri/gen/android/` | Android 專案（自動填入服務、儲存彈窗、生物辨識橋接） |
| `browser-extension/`、`src-tauri/src/browser/` | 桌面 Chrome／Edge 擴充功能與原生通訊 |
| `tests/` | Node 測試與介面測試 |
| `fastlane/`、`fdroid/` | F-Droid 商店資料與建置設定 |
| `HANDOFF.md`、`docs/status.md` | 開發交接文件與專案現況 |

### 已知限制

- JavaScript 無法保證覆寫字串記憶體，只能縮短存留時間。
- 設定檔不加密；刪除用 PIN 不是存取控制。
- 解除安裝 App 會清空資料；更換簽章前務必先匯出備份。Android 雲端備份與裝置移轉不含 ArgoVault 資料，換手機請用匯出備份或裝置同步。
- 舊版 App 忽略新欄位（專屬登入帳號、第二個以後網址）；在舊版編輯後新欄位可能遺失或過期。
- 自動填入不使用公共尾碼清單，網址不要填 `co.uk`、`github.io` 類網址；只有帳號欄的頁面不出現建議。
- `about:blank`／srcdoc 類無來源編輯框內右鍵無 ArgoVault 子選單（框外有）。

### 作者與授權

[@HaveLightII](https://github.com/HaveLightII)，GPL-3.0 license。

[回到頂端](#argovault)

---

## English

### Overview

ArgoVault (formerly PyPasswords) is an HTML rewrite of the Python command-line program `PyPasswords.py`. All data stays on the device, encrypted with a master password. The frontend is a single file, `src/index.html` (vanilla JavaScript, no external dependencies, no network requests). The app opens connections in only two cases, both handled by Rust: LAN connections for user-started device sync, and a local connection when the desktop browser extension hands a login to the app for saving.

Opened directly in a browser, data lives in `localStorage`; under Tauri it lives in the app's private data directory, switched automatically via `window.__TAURI__`.

Version 0.7.6 ships an Android arm64-v8a APK (version code 7006), Windows x64 installer and MSI, an Apple Silicon Mac `.dmg`, and a Debian/Ubuntu amd64 `.deb`. Desktop installers are not code-signed or Apple-notarized; SmartScreen and Gatekeeper may warn. F-Droid does not carry the app yet (the 0.3.6 submission was closed on 2026-12-09); download the Android build from GitHub Releases.

### Features

- Multiple profiles: create, unlock, import, delete; each has its own master password.
- Records: add, edit, single/multi delete, search by account name, account type, name or login username; fields include a dedicated login username, multiple website URLs and per-record notes; one record can link to multiple websites and apps.
- Password generation: length 12–64, must mix lowercase, uppercase, digits and symbols; optional strength meter.
- Backup: export an encrypted `.bin` plus `.sha256`, optional backup reminders; `.bin.damaged` leftovers can be exported, rescued as a new profile, or deleted.
- CSV import: Chinese format, Chrome CSV, Bitwarden CSV and common English headers, with a preview of added/duplicate/conflicting/skipped counts (duplicates and conflicts skipped by default; unsupported fields such as TOTP are not stored).
- Biometric unlock (optional): Android, macOS (Touch ID), Windows (Windows Hello), per profile; the master password always works.
- Android autofill (optional): after selecting ArgoVault as the autofill service, login fields in Chrome or supporting apps show suggestions; unlock to list matching records, or pick a non-matching record and link it or fill once; everything happens in a floating menu. Registration and password-change forms can generate and fill a random password, then the system prompts to save it.
- Desktop Chrome/Edge extension: per-site opt-in fill and save, a five-item page context submenu (fill, save, fill random password, copy deidentified form structure, site settings), no popup window for context-menu fill/save; disconnect in settings. See below.
- Device sync (app only): transfer a whole profile's encrypted file between two devices on the same LAN with a 6-digit pairing code; no per-record merge; overwriting a same-name profile asks first.
- UI language: Traditional Chinese, English, or follow system; appearance follows system, light, or dark.

### Encryption formats

All formats are self-describing by header and keep the original Python file formats; plaintext is JSON `{"records":[...]}`.

| Name | File layout | Key derivation and encryption |
| --- | --- | --- |
| PWV1 (Fernet) | `SALT(16)` + Fernet token | PBKDF2-HMAC-SHA256, 600000 iterations |
| PWV2 | `"PWV2"` + `SALT(16)` + `NONCE(12)` + ciphertext | PBKDF2-HMAC-SHA256, 600000 iterations, AES-256-GCM |
| PWV3 (default) | `"PWV3"` + `0x01` + `SALT(16)` + `NONCE(12)` + ciphertext | Argon2id (19456 KiB, 2 iterations, 1 lane), AES-256-GCM |

Argon2id is implemented in JavaScript and runs in a Web Worker so the UI does not freeze.

### Security design

- After unlocking, only list metadata stays in memory; viewing, editing, adding, deleting, CSV import, master-password change and format conversion re-authenticate by default (view re-authentication can be turned off; an edit grace period of 5/10/30/60 minutes is available, excluding delete, import, password change and conversion).
- Passwords are masked by default and auto-hide; idle and background auto-lock timers are configurable.
- Writes go to a temp file, are read back and fsynced before replacing the original, keep a `.bak`, and check the ciphertext version seen at open.
- The desktop extension never receives the record list: unlock and pick a record inside the app, and only that credential is returned once, bound to the HTTPS origin and original tab, expiring in 90 seconds, never auto-submitted. Sites are opt-in per site; non-enabled sites are not read, filled, generated into, or structure-exported (the manual blank save dialog reads nothing). For embedded frames, both the top site and the frame site must be enabled, and records match the frame site.
- Android autofill leaks no accounts while locked; the site domain must equal a record URL host or its subdomain; native apps are checked by package name and signing certificate, with mismatches warned and excluded.
- Biometrics store the master password encrypted under a key usable only after verification (Android Keystore strong biometrics, macOS Secure Enclave, Windows Hello); adding a fingerprint invalidates Android and macOS enrollment. A convenience feature, weaker than the master password.
- Android can block screenshots and screen recording (on by default for new installs); the optional delete PIN only guards against accidental deletion and is stored hashed.

### Install and upgrade

- Android: install the Release APK (arm64-v8a).
- macOS: put `ArgoVault.app` in Applications.
- Windows: run the EXE or MSI (WebView2 Runtime required).
- Linux: `sudo apt install ./ArgoVault_0.7.6_amd64.deb`; no biometric unlock on Linux.

After upgrading the desktop app, fully quit and reopen it, reconnect the browser in settings, and reload the extension at `chrome://extensions` / `edge://extensions`, confirming version 1.2.15. If Edge shows it disabled or the icon disappears after reload, load the same folder as an unpacked extension again.

### Desktop extension

1. Create a profile in ArgoVault; in Settings choose "Connect Chrome/Edge" and copy the folder path shown. Open `chrome://extensions` or `edge://extensions`, enable developer mode, and load that folder as an unpacked extension (once per browser).
2. On an HTTPS login page, open the extension and enable saving and filling for the site, accepting the site permission; disable per site from the same place. Fill via "Fill from ArgoVault" or the page context submenu, unlocking and picking a record in the app; forms are never auto-submitted.
3. Save: submit a password and follow the extension prompt, or use the context-menu "Save this site's password to ArgoVault". Identical passwords are skipped, changed passwords ask before updating, multiple matches let you pick the target; "Update an existing account" stores a new password into an existing record (password only, the old one is not kept). Biometrics only unlock; the dialog then waits for your choice and never auto-saves.
4. Registration or password change: context-menu "Fill a random password" fills the new and confirm fields; finish saving in the dialog before submitting the form, or the random password is lost. Ordinary login forms never receive a random password.
5. If form detection fails on an enabled site, "Copy form structure (deidentified)" copies deidentified JSON for a bug report; it never contains field values, is never uploaded, and non-enabled sites are not read. Review it before pasting.

Unrecognized forms and one-time-code fields are refused safely with a reason. Site permission is per HTTPS origin (including port); no always-on all-sites permission is requested.

### Android autofill and save

1. Create a profile, select ArgoVault as the autofill service in Android settings; in Chrome also choose "Use another autofill service".
2. Tap a login field for a suggestion, unlock, and pick a record; non-matching records can be expanded manually to link or fill once.
3. After submitting a login, tap the system "Save" prompt, check the source and username in the popup, pick a profile, and finish with the master password or biometrics; identical passwords are skipped, changes ask first, and "Update an existing account" is available.

### Run in a browser

```
git clone https://github.com/HaveLightII/ArgoVault.git
cd ArgoVault
open src/index.html
```

Browser-mode data is bound to that browser and origin; switching browsers or clearing site data loses it, so export backups regularly.

### Build

Requirements: Node.js 24+, Rust, JDK 17, Android SDK and NDK `27.2.12479018` (for Android builds).

```
export ANDROID_HOME="$HOME/Android/Sdk"
export NDK_HOME="$ANDROID_HOME/ndk/27.2.12479018"
npm install
npm run tauri android build -- --apk --target aarch64
```

The APK lands in `src-tauri/gen/android/app/build/outputs/apk/universal/release/` and must be aligned and signed. macOS builds only on a Mac (fixed signing identity, see [docs/macos-signing.md](docs/macos-signing.md)):

```
export APPLE_SIGNING_IDENTITY="ArgoVault Local Signing"
npm run build:macos
```

Windows: `npm run tauri build` (Microsoft C++ Build Tools and WebView2 Runtime). Linux `.deb`: `npm run tauri build -- --bundles deb`. Development handoff, test commands and release rules: [HANDOFF.md](HANDOFF.md).

### Project layout

| Path | Description |
| --- | --- |
| `src/index.html` | Entire frontend (UI, crypto, storage layer) |
| `src-tauri/` | Tauri 2 project (Rust, config, permissions, icons) |
| `src-tauri/gen/android/` | Android project (autofill service, save popup, biometric bridge) |
| `browser-extension/`, `src-tauri/src/browser/` | Desktop Chrome/Edge extension and native messaging |
| `tests/` | Node tests and UI tests |
| `fastlane/`, `fdroid/` | F-Droid store metadata and build config |
| `HANDOFF.md`, `docs/status.md` | Development handoff and project status |

### Known limitations

- JavaScript cannot guarantee overwriting string memory; lifetimes are only shortened.
- Profiles are not encrypted at rest beyond the vault file; the delete PIN is not access control.
- Uninstalling clears data; export a backup before changing signing keys. Android cloud backup and device transfer exclude ArgoVault data; use export or device sync when changing phones.
- Older app versions ignore newer fields (dedicated login username, additional URLs); editing there may drop or stale them.
- Autofill does not use a public suffix list; do not enter URLs like `co.uk` or `github.io`. Username-only pages get no suggestion.
- No ArgoVault context submenu inside sourceless `about:blank`/srcdoc editor frames (it appears outside the frame).

### Author and license

[@HaveLightII](https://github.com/HaveLightII), GPL-3.0 license.

[Back to top](#argovault)
