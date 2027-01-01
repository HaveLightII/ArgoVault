# ArgoVault 交接文件

更新於 2027-01-01。最新發行版為 0.7.6（Android 版本碼 7006，擴充功能 1.2.15：HTTPS 網頁右鍵 ArgoVault 子選單五項、右鍵填入／儲存無 popup、popup 失焦自動關閉、生物辨識只解鎖、macOS 前景喚起、提醒阻斷設定 `msgBlock`，見 0.7.6 節）；0.7.5（Android 版本碼 7005，擴充功能 1.2.6：表單結構匯出與回歸語料，見 0.7.5 節）；0.7.4（Android 版本碼 7004，擴充功能 1.2.5：亂數填入後儲存對話框保持前景、聚焦新密碼組優先判定、電子發票驗證碼（密碼）變更組判定，見 0.7.4 節）；0.7.3（Android 版本碼 7003，擴充功能 1.2.3：評分制表單辨識、注音組字修正，見 0.7.3 節）；0.7.2（Android 版本碼 7002，擴充功能 1.2.2：填入後黑畫面、嵌入頁框登入填入／儲存／亂數、其他帳號連結詢問，見 0.7.2 節）；0.7.1（Android 版本碼 7001，擴充功能 1.2.0：登入欄位辨識修正、變更密碼頁舊密碼填入、編輯寬限期、儲存對話框選擇既有帳號更新，見 0.7.1 節）；0.7.0（Android 版本碼 7000，擴充功能 1.1.7：填入亂數密碼、手動儲存空白對話框、亂數稽核，見 0.7.0 節）；0.6.9（標籤提交 `ae24b55`，擴充功能 1.1.6：手動儲存此網站密碼、填入／儲存完成後隱藏視窗回到瀏覽器、區網同步候選位址、macOS 固定簽章，見 0.6.9 節）；0.6.8（標籤提交 `3977686`）兩步驟登入填入免選第二次、點圖示直接填入、其他帳號填入、桌面生物辨識優先（見 0.6.8 節）；0.6.7（標籤提交 `3b5ddd6`）0.6.7 修正 0.6.6 桌面版連接瀏覽器失敗（擴充功能圖示子目錄未建立，見 0.6.7 節）。0.6.6 將 App 圖示改為圓滑邊框，瀏覽器擴充功能改用與 App 相同圖示（擴充功能 1.1.2，見 0.6.6 節）。0.6.5 新增外觀設定（跟隨系統／淺色／深色）並補上 Edge 重新載入擴充功能未啟用時的說明（見 0.6.5 節）。0.6.4 讓自動填入全程在浮動選單完成並預設上次選擇的密碼庫（見 0.6.4 節）。Release 附 Android APK、Windows x64 EXE 與 MSI、Apple Silicon `.dmg`、Linux amd64 `.deb`。0.6.2 已修正 Android 背景鎖定缺陷並實機複測。各版內容見第 13 節。0.6.0 含桌面瀏覽器自動填入、Android 多連結、損毀檔救援、備份提醒與 CSV 預覽。Linux 已實機驗證（見 0.6.1 節）；0.6.0 桌面自動填入因擴充功能函數序列化問題失效，0.6.1 已修正，惟 0.6.1 未實機安裝驗證（0.6.2 已於 SM-T500 實機複測，見 0.6.2 節）。2026-12-21 已在 Windows 11 以 0.6.1 EXE 實機驗證（隔離測試設定檔 WinTest061、WinImported061、RescuedTest061，Edge 擴充功能 1.1.1）：安裝啟動、深淺色下拉選單可讀、密碼圓點不超出密碼框、Edge 連接與自動填入、登入儲存、非標準表單拒絕、逐站停用與重新啟用、備份匯出匯入、CSV 預覽與匯入、.bin.damaged 救援與刪除保留檔提示、鎖定與重新解鎖均通過。發現：中斷／重新連接後 Edge 重新載入擴充功能會變成未啟用且圖示消失，重新以「載入解壓縮」選擇同一資料夾可恢復，建議文件提示或流程修正；深淺色模式目前跟隨系統，使用者要求加進設定項。Chrome、單一實例第二次啟動、macOS 瀏覽器連接與填入仍未驗證；測試設定檔與下載資料夾測試檔尚未清理。macOS 瀏覽器實際連接與填入尚未實機驗證；0.6.3 的浮動視窗切換密碼庫與搜尋未綁定紀錄已於 2026-12-21 在 SM-A1760（Android 17）以 adb 實機驗證通過，0.6.4 全程浮動選單與預設上次選擇的密碼庫同日同機驗證通過。原名 PyPasswords（2026-11-11 改名）。本文件不內嵌程式碼，程式以快照檔（第 12 節）一併提供。

## 1. 專案與目前狀態

GitHub 的錯誤回報與功能建議表單存放在 `.github/ISSUE_TEMPLATE/`。

本機多設定檔密碼庫，是原 Python 命令列程式 `PyPasswords.py` 的 HTML 重寫。前端為單一檔案 `src/index.html`（原生 JavaScript，無外部相依），以 Tauri 2 打包成 Android、macOS、Windows 與 Linux（`.deb`）App；也可直接在瀏覽器開啟（資料存 `localStorage`，Tauri 內存 AppData 檔案，以 `window.__TAURI__` 自動切換）。  

- 倉庫：`git@github.com:HaveLightII/ArgoVault.git`（分支 `main`），本機 `~/gits/ArgoVault`。  
- `identifier` 為 `com.havelight.pypasswords`，不可更動（改了等於另一個 App，資料不通）。crate 與 lib 名稱仍是 `pypasswords`、`libpypasswords_lib.so`（建置輸出已確認），刻意不改。  
- 實測裝置皆為三星 arm64：SM-T500（Android 12 平板，沒有強生物辨識）、SM-A1760 與 SM-A076B（Android 17）；安裝的是以 debug 金鑰簽署的 release APK。  

| 項目 | 狀態 |
| --- | --- |
| F-Droid 收錄申請（2026-12-09） | 維護者已關閉 0.3.6 的申請，指出來源倉庫缺少 Fastlane 資料，且公開開發時間尚短。官方 CI 未執行。建置設定與送審說明已於 2026-12-21 更新為 0.6.3（6003），尚未再送件；2027-02-11 滿三個月後再申請。[送審紀錄與再申請條件](#f-droid-送審與更新) |
| 基本功能、設定、備份、多選刪除、PIN、返回鍵、圖示 | 實機 OK |
| 查看密碼前是否再輸入主碼（`reauth`） | 實機 OK |
| 生物辨識解鎖 | 實機 OK |
| 瀏覽器自動填入 | 實機 OK：已啟用、建議（自訂版面）清楚可見、解鎖正常、僅列符合紀錄、一次點擊即填入 |
| 編輯前主碼對話框生物辨識、編輯頁複製鈕、編輯中離開不鎖庫 | 實機 OK（2026-11-13） |
| macOS 生物辨識解鎖（Touch ID，見 6.6） | 實機 OK（2026-11-14） |
| 裝置對裝置同步（整檔，見 6.8） | Mac 與 Android 17 雙向實機 OK（2026-11-15）；Windows、Android 對 Android 未測 |
| macOS 自動填入 | 2026-11-14 決定放棄（無 Xcode 與簽署憑證） |
| Windows 版 | 建置步驟見 7.1，含 Windows Hello 生物辨識解鎖（6.7）；實機建置與測試 OK（2026-11-14） |
| Windows 自動填入 | 2026-11-14 決定暫緩（候選：全域快速鍵自動輸入、瀏覽器擴充功能）；Windows Hello 已實機通過，可再議 |
| 網站密碼儲存提示（Android `SaveInfo`，見 6.5） | SM-T500（Android 12）Chrome 實機 OK（2026-11-19） |
| 非瀏覽器 App 的自動填入與儲存（見 6.5 末段） | SM-T500 實機（Android 12）以原生測試 App 通過新增、更新確認、更新後回填、詳情顯示與移除連結。Chrome 157 通過網站儲存與回填。連結既有紀錄與簽章不符警告亦已在 SM-T500 與 Android 14 模擬器驗證。SM-A1760 與第三方 App 相容性待測（2026-11-23） |
| Android 以生物辨識為預設解鎖、就地自動填入、記住上次使用的設定檔（見 6.4、6.5） | 0.3.3 起。SM-A076B（Android 17）以 adb 驅動通過 8.2 第 8 至 10 項與第 12 項；原生 App 的就地填入與畫面外觀（無法截圖）未驗證 |
| 儲存登入密碼對話框以生物辨識為預設（僅 Android，見 6.5） | 0.3.4 起。SM-A1760（Android 17，Chrome 160）通過 8.2 第 13 項中不需按指紋的部分（自動跳出、取消後對話框仍在且不重跳、驗證中按 Home），當時儲存對話框仍由主程式承接；指紋通過後寫入、原生 App 來源未實測 |
| Android 自動填入的帳號欄辨識（0.3.6、0.3.7，見 6.5） | SM-A1760 的 Chrome 已核對 8.2 第 14 項的建議副標與欄位數，使用者另以原本填不到帳號的登入畫面實測通過 |
| Android 在來源畫面儲存密碼（0.3.5，`42ef200`，見 6.5、8.2） | SM-A1760（Android 17）獨立測試套件已用主碼完成新增、更新、連結與取消。從系統儲存提示到實際指紋通過及寫入的完整流程仍待實機驗證。 |
| 桌面 Chrome／Edge 儲存網站密碼（擴充功能，見 6.9） | macOS Chrome 與 Edge 實測 OK；Windows 11 Edge 已於 2026-12-21 以 0.6.1 實機驗證連接、填入與儲存（見開頭），Chrome 未驗證 |
| 主 WebView 的 CSP 與導覽攔截、複製密碼標記為敏感（批次 2，見 6.12） | 0.5.0。介面測試在相同的 CSP 下通過；SM-A076B 冷啟動指紋解鎖正常、複製的剪貼簿帶敏感旗標（Samsung 鍵盤的剪貼簿建議仍顯示明文）；外部導覽的攔截沒有在實機觸發過；macOS（Apple Silicon，本機建置的 `.dmg`）畫面與解鎖正常，Windows 與 Linux 未實測（見 8.3） |
| 自動填入的瀏覽器信任（B1，見 6.5） | 0.5.0。介面測試以假的 `PwAF` 涵蓋詢問、信任、只顯示清單與 http 警告；SM-A1760（Android 17）實機五個步驟全部通過（2026-12-11，見 8.2）；設定頁列出與清除信任的瀏覽器在 SM-A1760 以 0.5.0 確認（見 8.1） |
| Linux `.deb`（見第 7 節） | 0.6.0 起支援 Chrome／Edge 擴充功能儲存與填入，沒有生物辨識；2026-12-19 至 12-20 已在 Ubuntu 26.04 GNOME Wayland 實機驗證，0.6.0 自動填入失效已於 0.6.1 修正，0.6.1 未實機安裝驗證（見 0.6.1 節） |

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
- 建置主機有兩台：Ubuntu 26.04（zsh，Android 與 Linux `.deb` 建置）與 macOS 27（zsh，只有 Command Line Tools，無 Xcode、無簽署憑證；macOS 版建置，也可建置 Android：`ANDROID_HOME=~/Android/Sdk`、NDK `27.2.12479018`（2026-12-11 由 28.2 改為釘選版本，`~/.zprofile` 的 `NDK_HOME` 已改）、JDK 17，簽署工具檔名為 `~/bin/uber-apk-signer.jar`，同為 1.3.0 版與同一把內嵌 debug 金鑰，可覆蓋安裝），指令以當前主機為準。專案實際路徑 `~/gits/ArgoVault`。GitHub 帳號 `HaveLightII`。  

## 3. 資料格式

設定檔名稱規則 `[\w\-\u4e00-\u9fff]+`。三種格式皆由檔頭自我描述；介面一律稱 PWV1 至 PWV3，程式內部識別值為 `"FERNET"`、`"PWV2"`、`"PWV3"`，不可更動。  

| 名稱 | 檔案位元組配置 | 金鑰衍生與加密 |
| --- | --- | --- |
| PWV1（Fernet 格式） | `SALT(16)` + Fernet token（ASCII urlsafe base64，開頭 `gAAAA`），無 MAGIC | PBKDF2-HMAC-SHA256，600000 次，32 位元組 |
| PWV2 | `"PWV2"` + `SALT(16)` + `NONCE(12)` + 密文含 tag | PBKDF2-HMAC-SHA256，600000 次，AES-256-GCM |
| PWV3（預設） | `"PWV3"` + `0x01` + `SALT(16)` + `NONCE(12)` + 密文含 tag | Argon2id（19456 KiB、2 次、1 lane、32 位元組、0x13），AES-256-GCM |

- 明文為 JSON `{"records":[...]}`；紀錄欄位 `id`（新紀錄為 16 個十六進位字元，由 `/*CORE*/` 區段內的 `newId(taken)` 產生並避開已存在的 ID，新增、CSV 匯入、網站儲存三處共用；既有紀錄的 8 個字元 ID 不動）、`accountType`、`accountName`、`password`、`linkedAccount`、`name`、`notes`（字串陣列），另有選填 `username`（登入帳號，0.6.0 起；空值不保存）、選填 `urls`（多網址陣列，0.6.0 起；`url` 為 `urls[0]` 鏡像，清空移除 `urls`，自動填入比對 `urls` 全部網址）、選填 `url`（網站網址，自動填入比對用；舊資料沒有）與選填 `apps`（已連結的 Android App，陣列，每項 `{pkg, cert, label}`；`cert` 為簽署憑證 SHA-256 十六進位，多重簽署時排序後以逗號相接）。  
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
| 禁止截圖與螢幕錄影（`secure`） | 開 | 僅 Android，見 6.2；已有 `settings.json` 的既有使用者不受預設值變更影響 |
| 閒置自動鎖定（`idle`） | 5 分 | 1、3、5、10、30 |
| 切到背景後鎖定（`bg`） | 1 分 | 30 秒、1、5、15 分；刻意不提供「立即」，因系統檔案對話框會讓 App 進背景 |
| 查看密碼顯示時間（`rev`） | 30 秒 | 15、30、60 |
| 查看密碼前需再輸入主碼（`reauth`） | 開 | 關閉時解鎖後保留不可匯出的 `CryptoKey`（`S.ses`），查看密碼不再詢問；刪除、匯入 CSV、變更主碼、轉換格式一律仍要求，新增與編輯依 `editGrace`；鎖定、轉換、變更主碼、還原預設都會清除（寬限期開啟時重新開啟此設定不清金鑰，改由寬限期到期清除） |
| 編輯寬限期（`editGrace`） | 關閉（0） | 可選 5、10、30、60 分；解鎖、建立設定檔或任一次 `authOpen` 主碼／生物辨識驗證成功起算（`S.authAt`），寬限內新增與編輯（含儲存變更）免再驗證，使用不延長；到期、鎖定、切換設定檔、變更主碼、轉換格式、還原預設即失效；刪除、匯入 CSV 不在寬限內，查看密碼依 `reauth`；瀏覽器填入／儲存與自動填入驗證不計入；已解鎖時才開啟，下一次驗證後開始計時 |
| 自動填入的帳號欄位（`afUser`） | `accountName` | 或 `linkedAccount`；僅 Android 設定頁顯示 |
| 複製密碼後提醒清除剪貼簿（`clip`） | 開 | App 不自動清除（使用者決定） |
| 提醒與錯誤訊息需確認（`msgBlock`） | 關 | 開啟後錯誤／提醒類 `toast` 改為排隊對話框須按確認，成功訊息仍自動消失；2026-12-30 實作，未發布 |
| 刪除用 PIN（`pin`） | 未設定 | 4 至 8 位數字，PBKDF2-SHA256 100000 次雜湊；只防誤刪，不保護資料 |

「還原預設值」保留語言與 `last`，有 PIN 時須先輸入。`cfg.last` 沒有介面：記錄上次選擇的設定檔名稱（`cfgLast`；主程式解鎖或建立時寫入，自動填入浮動選單切換、選取或解鎖時經 `PwAF.remember` 由原生端只改 `settings.json` 的 `last`），`refreshGate` 以 `pickProfile` 優先選取它，該庫已刪除或尚無紀錄時退回目前選取或排序第一個。刻意不做主題手動切換：狀態列底色來自 Android 資源 `values`、`values-night`，跟隨系統。  

### 4.3 安全設計（使用者明確要求）

- 解鎖後記憶體只保留清單中繼資料（`id`、`accountType`、`accountName`、`name`）；例外是 `reauth` 關閉或 `editGrace` 開啟時的 `S.ses`（不可匯出的 `CryptoKey`，寬限期到期且 `reauth` 開啟時清除）。  
- 主碼輸入後立即轉 `Uint8Array` 並清空輸入框，用畢 `fill(0)`；Argon2id 在 Blob Worker 執行，緩衝運算後清零，Worker 用完即終止。JavaScript 無法保證覆寫字串記憶體。  
- 查看密碼預設遮罩，自動隱藏並倒數；編輯期間只保留不可匯出的 `CryptoKey`，儲存時重新解密最新資料後合併，編輯表單閒置 120 秒取消。  
- `pagehide` 立即鎖定；進背景立即清除已顯示密碼與編輯表單，超過設定時間整體鎖定。  
- App 將密文寫入暫存檔並讀回比對，保留可用的 `.bin.bak` 後才替換主檔；暫存檔與備份副本都先 fsync。Android 主畫面的 `VaultWrite` 和儲存彈窗共用 `VaultFiles.change`，桌面走 `vault_write`、`vault_delete`（見 6.10）；兩邊寫入前都會檢查剛才開啟的密文版本（見 6.5）。主檔與備份都不可用時，舊主檔改名為 `.bin.damaged` 保留（見 6.10）。
- 主 WebView 設有 CSP 並只允許導覽到 App 自己的頁面（見 6.12）；Android 上複製密碼時，剪貼簿標記為敏感內容（`PwBio.copySecret`）。

## 5. `index.html` 結構與不可破壞的約定

由上而下：`<style>`（`:root` 設計 token、深色模式、480px 與 820px 斷點）、HTML（`#gate`、`#afp`、`#vault`、各 `dialog`、`#busy`、`#toast`）、`/*A2*/…/*A2END*/`（BLAKE2b 與 Argon2id）、`argon2Async`、`/*CORE*/…/*COREEND*/`（`hdr`、`derive`、`unseal`、`seal`、`openVault`、`newId`）、設定與多語系、儲存層、事件與介面、啟動區塊。  

- `/*A2*/` 與 `/*A2END*/` 各只能出現一次（程式內以字串拼接避免自我比對），且 HTML 不可被壓縮或改寫：Worker 以 `document.currentScript.textContent` 切出 A2 區段。  
- 新增任何使用者看得到的字串，必須同時加進 `EN` 字典（以中文原句為鍵）；`toast()`、`work()`、`Error.message` 都會經 `t()`；標記 `data-nt` 的元素由 JS 填入，不經 `trDom`，產生時就呼叫 `t()`。  
- `storeGet` 與 `rawVault` 是同步函式，依賴啟動時載入的 `vaultCache`，不可改成非同步。  
- `askDlg` 與 `ask` 的 `onclose` 必須寫成 `if(!d.open)`，否則連續兩次使用同一對話框時，前一次延後送出的 `close` 事件會被當成第二次的取消。  
- `authOpen(reason, mode)`：`mode` 為真（只有查看密碼）且 `reauth` 為假，或 `mode` 為 `"edit"`（新增、編輯）且編輯寬限期未到期，且 `S.ses` 與檔頭 `fmt`、`salt` 相符時，直接 `unseal`，否則退回詢問主碼；驗證成功後更新 `S.authAt` 並在 `sesNeeded()`（`reauth` 關閉或寬限期開啟）時快取金鑰。刪除、匯入 CSV 不傳 `mode`，一律驗證，但成功同樣重新起算寬限期。  
- `ask(reason, bio)`：`bio` 為真且該設定檔已註冊生物辨識時，`#dlgAuth` 顯示「生物辨識驗證」鈕，成功即以主碼位元組走原流程；只有 `authOpen` 傳 `true`（查看、新增、編輯、刪除、匯入 CSV 皆可用，啟用生物辨識與變更主碼不用）。失敗訊息顯示在對話框內 `#aErr`（對話框在 top layer，`toast` 會被蓋住）；驗證後主碼無法開庫則停用註冊。  
- 解鎖流程為 `doUnlock(name, pw, fromBio)`（主碼與生物辨識共用）；生物辨識解鎖後無法開庫（主碼已變）會自動停用該設定檔的註冊。  
- Android 生物辨識預設（`bioFirst()`：有 `PwBio`、非桌面 shim、狀態 `ok`）：`bioAuto()` 在解鎖頁選定的設定檔已註冊時直接呼叫 `bioUnlock()`（與「生物辨識解鎖」鈕共用）。觸發點只有三處：主程式啟動、主程式回到前景（`visibilitychange`）、自動填入畫面啟動；手動鎖定與切換設定檔都不觸發。防護：`bioBusy`（進行中）、`bioAt`（驗證視窗關閉後 1.5 秒內不重跳）、`bioHold`（由本頁開啟檔案選擇器或儲存對話框，回來時略過一次）、有對話框或 `#busy` 時不跳。`ask()` 在 `#aBio` 可用時同樣自動點按，取消後才聚焦主碼欄。`presentSiteSave()` 在 `#dlgSiteSave` 出現時，若預選設定檔已註冊、帳號欄非空且沒有進行中的驗證（`bioBusy`），直接呼叫 `saveSiteLogin(true)`（與「使用生物辨識儲存」鈕共用）；只在對話框出現時跳一次，切換設定檔不跳，以生物辨識嘗試而未完成儲存時聚焦主碼欄。
- 自動填入浮動卡片（`body.afq`，0.6.4）：`<body>` 開頭的小段 script 在 `window.PwAF` 存在時就設定 `af afq`（避免完整畫面閃現）並掛上 `error` 保險（無卡片顯示時加 `afGate` 顯示解鎖卡片）。`afq` 全程不移除：頁面透明，`.top` 隱藏，解鎖（`#gate` 加 `afGate`）、清單（`#afp`）、瀏覽器詢問（`#afAsk`）與連結詢問（`#afLink`）都以浮動卡片呈現在原畫面上，不跳到主 App 畫面。需要主碼或失敗的每一條路徑都呼叫 `afShow()` 顯示解鎖卡片（已有卡片顯示時不動），全域 `error`、`unhandledrejection` 也會呼叫，確保透明畫面隨時有出口；解鎖卡片另有取消鈕（`#afGateNo`，僅自動填入模式顯示）。`afAutoFill` 只在尚未顯示解鎖卡片的就地生物辨識路徑為真，此時恰有一筆符合才直接填入；顯示過解鎖卡片（主碼、切換密碼庫、錯誤）後解鎖一律顯示清單讓使用者選取。另有一個 `document` 層的 `click` 處理：驗證進行中（`bioBusy`）或卡片已顯示時，點到 `html`、`body`、`main`（卡片以外的空白處）即 `PwAF.cancel()`；「解鎖中」期間不受理。  
- 橋接物件（不存在時相關按鈕隱藏）：`window.PwBio`（生物辨識與自動填入設定；Android 為原生橋接，macOS 與 Windows Tauri 為前端 shim，見 6.6、6.7）、`window.WebsiteSave`（僅 Android，`AutofillSaveActivity` 以 `WebViewCompat.addWebMessageListener` 掛上，傳遞待儲存的網站或原生 App 登入資料，前端對話框 `#dlgSiteSave`）、`window.PwAF`（僅 Android）（自動填入模式，`body.af`，只讀，解鎖後 `afList` 顯示比對清單，不建立 `S`）。
- 過去的陷阱：`lock()` 內不可引用不存在的元素 ID；鍵盤 `onkeydown` 對非 Enter 鍵不可 `return false`（會擋住倒退刪字）；`unseal` 最小長度 28。  

## 6. 平台整合（6.1 至 6.5 為 Android，6.6 起為桌面與跨平台）

### 6.1 檔案與職責

| 檔案（相對於 `src-tauri/gen/android/app/`） | 職責 |
| --- | --- |
| `src/main/java/com/havelight/pypasswords/MainActivity.kt` | 狀態列內縮、`FLAG_SECURE`（監看 `secure.flag`）、返回鍵攔截、`onWebViewCreate` 掛上 `PwBio` 與 `VaultWrite` 訊息通道 |
| 同目錄 `PwBio.kt` | 生物辨識橋接（Keystore 加 `BiometricPrompt`）、`afEnabled()`、`afSettings()`、`lanOk()`、`lanAsk()` |
| 同目錄 `WebsiteSave.kt` | 網站登入資料暫存於程序記憶體，以限時（90 秒）、單次票證交給儲存彈窗 |
| 同目錄 `AutofillSaveActivity.kt`、`VaultFiles.kt` | 透明儲存視窗、一次性領取登入資料、核對密文版本與原子替換（`VaultFiles.change`，寫入順序見 6.5 末段） |
| 同目錄 `ArgoAutofillService.kt` | `AutofillService`：解析欄位與 `webDomain`，回傳需驗證的 `Dataset`，附 `SaveInfo`；`onSaveRequest` 交給 `WebsiteSave` |
| 同目錄 `AutofillAuthActivity.kt` | 驗證畫面：透明視窗加透明 WebView，載入 `assets/argovault-af.html`；內含 `PwAF` 橋接 |
| `src/main/res/xml/autofill_service.xml` | 自動填入服務設定 |
| `src/main/res/xml/data_extraction_rules.xml` | 備份規則：`<cloud-backup>` 與 `<device-transfer>` 兩段都排除全部 9 個 domain（見第 9 節） |
| `src/main/res/layout/autofill_item.xml` | 自動填入建議的 `RemoteViews` 版面（固定深藍底 `#234E70`、白字、App 圖示，不隨系統主題） |
| `src/main/res/values/themes.xml` | `Theme.pypasswords.Autofill`：驗證畫面的透明視窗（`windowIsTranslucent`、無轉場動畫、背景調暗 0.4） |
| `src/main/AndroidManifest.xml` | `INTERNET`、`USE_BIOMETRIC`、`ACCESS_LOCAL_NETWORK`、`QUERY_ALL_PACKAGES` 權限、服務、填入驗證與儲存彈窗宣告；`<application>` 設 `allowBackup="false"`、`fullBackupContent="false"`、`dataExtractionRules="@xml/data_extraction_rules"`。兩個 Activity 共用透明主題及 `configChanges`，可在旋轉時保留畫面，且都設 `excludeFromRecents` 與 `taskAffinity=""`，不進最近使用清單、不與主 App 共用工作（0.6.4 補上驗證畫面） |
| `build.gradle.kts` | `androidx.biometric:1.1.0`、`androidx.webkit:1.14.0`、`minSdk = 24`、`compileSdk`／`targetSdk = 37`、任務 `syncAutofillAsset`（把 `src/index.html` 複製成 `assets/argovault-af.html`，掛在 `preBuild`） |
| `proguard-rules.pro` | 保留 `PwBio`、`PwAF`、`AutofillVault` 與儲存彈窗 `SaveVault` 的 `@JavascriptInterface` 方法 |
| `src/test/java/com/havelight/pypasswords/BrowserTrustTest.kt` | JUnit 測試 5 項，以記憶體版 `SharedPreferences` 測 `BrowserTrust`：套件名稱與簽章都相符才信任、App 請求（沒有網域）不可信任也不可加入、取不到套件名稱或簽章時不可加入、重新信任新簽章後舊簽章失效、設定頁的列出與全部清除；2026-12-11 在 macOS 主機通過 |
| `src/test/java/com/havelight/pypasswords/VaultFilesTest.kt` | JUnit 測試共 13 項，涵蓋過期的替換與刪除請求、從備份復原後的寫入、暫存檔不存在時直接失敗、`.bin.damaged` 的保留與刪除（含最後一步改名失敗時還原）、殘留暫存檔的清除；2026-12-11 在 Ubuntu 主機通過 |

### 6.2 禁止截圖

前端預設為開啟（`DEF.secure`）。JS 把 `1` 或 `0` 寫入 `<AppData>/secure.flag`；`MainActivity` 在 `onCreate` 讀取並對視窗加減 `FLAG_SECURE`，以 `FileObserver` 監看（同時監看 `filesDir` 作保險），切換即時生效。兩個 `secure.flag` 都不存在時（首次啟動，或前端沒能寫入）原生端視為開啟；有檔案存在時，只有每一個存在的檔案都讀到 `0` 才關閉，讀檔例外、空內容與其他內容一律視為開啟（出錯時維持保護）。實機已確認（2026-12-11，見 8.1）：既有使用者關閉的設定在升級後維持關閉（SM-A1760）、開啟的維持開啟（SM-A076B）；全新安裝時預設開啟，首次啟動的錄影中沒有任何一格露出 App 內容（SM-A076B）。依賴「`appDataDir` 就是 `dataDir`」（`run-as ls` 已支持）。最近工作畫面縮圖會變黑，屬預期。  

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

流程：Chrome 登入頁點欄位 → 系統顯示「ArgoVault」建議 → `AutofillAuthActivity` 在原畫面上以浮動卡片解鎖（主碼或指紋，預選上次選擇的密碼庫）→ 浮動清單顯示分區紀錄（可切換密碼庫、搜尋）→ 點選後回傳 `Dataset`，欄位被填入、浮動選單關閉回到原畫面。全程不跳到主 App 畫面（0.6.4）。

- 就地生物辨識（2026-12-04，0.6.4 擴及主碼）：解鎖頁預選的設定檔（`cfg.last`，沒有或已刪除時為排序第一個）已註冊生物辨識且狀態可用時，驗證畫面保持透明（只把背景調暗），直接跳出 `BiometricPrompt`；通過後顯示「解鎖中」小卡，恰有一筆符合且沒有簽章不符就直接 `fill`，否則在原畫面以卡片顯示清單（點卡片以外的空白處即取消）。使用者關閉驗證視窗（錯誤碼 `10`）即結束流程；按「改用主碼」、生物辨識鎖定、註冊失效、主碼已變更、沒有註冊生物辨識或主碼錯誤等，都以 `afShow()` 在浮動卡片顯示解鎖頁（0.6.4 前是還原成完整主 App 畫面），解鎖後顯示清單點選才填入。解鎖完成時頁面若已在背景則取消。  
- 透明畫面的實作：theme `Theme.pypasswords.Autofill`（`windowIsTranslucent`、背景調暗 0.4）、`web.setBackgroundColor(TRANSPARENT)`；`AutofillAuthActivity` 另設 `excludeFromRecents` 與 `taskAffinity=""`（與儲存彈窗相同，0.6.4 補上），不進最近使用清單。原 `PwAF.opaque()` 完整畫面路徑已移除。  
- 上次選擇的密碼庫（0.6.4）：浮動選單預選 `cfg.last`；在清單切換密碼庫、在解鎖卡片改選設定檔或解鎖成功時，前端呼叫 `PwAF.remember(name)`，原生端驗證該設定檔檔案存在後，只改 `settings.json` 的 `last`（暫存檔寫入、fsync 後改名；設定內容損毀時不寫入，避免覆蓋既有設定）。主程式解鎖或建立設定檔時寫同一欄位，所以主 App 與浮動選單共用同一份記憶，跨 App 重啟仍有效。  

- 鎖定時 `ArgoAutofillService` 不洩漏任何帳號，只回傳一個 `setAuthentication` 的 `Dataset`（欄位值為 `null`）；請求來自本 App 自己的畫面時略過；找不到密碼欄位時不回應。帳號欄須在同一表單與來源內可見、可編輯，優先依帳號或電子郵件的自動填入提示與輸入型別辨識，其次看欄位名稱、ID、提示文字、`placeholder`、`aria-label` 是否含帳號字樣（`userWords`：`user`、`login`、`email`、`account`、`acct`、`member`、「帳號」），最後退回密碼欄前最近的非密碼欄。後兩層會排除 `isOtherField` 認定的搜尋、驗證碼、折扣碼、數字、日期、網址、地址與訊息欄。都不符合時僅填密碼。Chrome 不把 `readonly` 交給服務（`disabled` 與 `type=hidden` 會反映），純唯讀的帳號欄仍會被當成帳號欄，Chrome 是否真的改寫該欄未驗證。
- `AutofillAuthActivity`：`FLAG_SECURE`、禁止導覽、`WebViewAssetLoader` 載入 `https://appassets.androidplatform.net/assets/argovault-af.html`，同時掛 `PwAF` 與 `PwBio`；`PwAF` 提供 `request()`、`profiles()`、`read(name, ext)`（只讀 `<dataDir>/vault/<name>.bin` 或 `.bin.bak`，拒絕含路徑字元的名稱）、`settings()`、`remember(name)`（只改 `settings.json` 的 `last`）、`fill()`、`cancel()`。  
- 清單每筆的標題為 `accountName`，副標（`afSub`）為 `accountType`，其後接 `linkedAccount`、`name`、網址主機三者中第一個有值的，以全形空白分隔，空值略過（2026-12-05 起含帳戶類型；先前只有後者）。  
- 比對（`afMatch`）：請求網域去掉 `www.` 後等於紀錄網址的主機，或為其子網域；`evil-example.com` 不符合 `example.com`。無網域時依下方的 App 套件名稱、簽章與舊資料相容規則比對。沒有符合項目時須按「顯示所有紀錄」手動選，並顯示警告。不使用公共尾碼清單，網址不要填 `co.uk` 這類。
- 建議按鈕不可用 `android.R.layout.simple_list_item_1`：文字色來自深色主題而下拉底色為白，呈現空白方塊（實機截圖證實）；現用自訂版面 `autofill_item`，副標依系統語言（`zh` 或英文）。  
- 切到背景或閒置 90 秒即取消；每次填入都要解鎖；不寫入 vault。  
- 瀏覽器信任（B1，0.5.0）：網站請求的網域是發出請求的 App 自己回報的，任何 App 都能宣稱自己是某個網站，所以網站請求要先確認回報者。`ArgoAutofillService` 一律以 `appInfo` 取回報者的簽章與名稱放進 `cert`、`label`（`SaveInfo` 仍只在 App 請求時帶 `cert`）；每個 extra 都設定，因為 `PendingIntent` 可變，fill-in 只能補原本沒有的 extra。回報者不在信任清單時，解鎖前先顯示「確認瀏覽器」畫面（`#afAsk`，就地模式下是浮動卡片）：「信任此瀏覽器」立即記下並繼續驗證；「這次不信任」照常解鎖，但解鎖後一律顯示清單，來源列加上「回報者：<名稱>（<套件>）」；「取消」結束流程。每次未信任的請求都會再問。取不到簽章時不顯示信任按鈕。不是 `https` 的網站不論是否信任都只顯示清單並加上提示：`http` 顯示未加密警告；取不到 scheme 的（Android 8.x 的 `ViewNode` 沒有 `webScheme`，API 28 起瀏覽器也可能不回報）顯示「無法確認此網站使用加密連線」（2026-12-11 審查後加入，決策見 `docs/status.md`）。按下詢問畫面的按鈕後 0.8 秒內，點空白處不算取消：卡片已隱藏而指紋視窗還沒出現，連點的第二下會落在透明的空白處。App 請求（沒有網域）不詢問。信任清單在原生端 `BrowserTrust`：SharedPreferences `af_trusted_browsers`，鍵為套件名稱、值為簽章 SHA-256，簽章不同即不信任；網域為空（App 請求）、取不到套件名稱或簽章時不可信任也不可加入；備份與裝置移轉都排除，不隨同步或匯出移轉。`PwAF` 新增 `trusted()` 與 `trust()`。設定頁自動填入區塊的「信任的瀏覽器」列出名稱與套件（查不到名稱時只列套件），可全部清除，清除後下次網站請求會再詢問（`PwBio.trustedBrowsers()`、`clearTrustedBrowsers()`；2026-12-11 使用者決定加入，沒有逐一移除）。  
- 使用者端設定：系統設定選 ArgoVault 為自動填入服務（設定頁有捷徑）；Chrome 設定的「自動填入服務」選「使用其他服務自動填入」（Android Developers Blog, 2024）。  
- 已知限制：只有帳號欄的頁面不回應，先填帳號、下一頁才填密碼的登入只能在密碼頁填入密碼；瀏覽器只測過 Chrome；網域取決於瀏覽器是否提供；`afUser` 是暫時做法（紀錄沒有專屬登入帳號欄位），不合用時可改為新增獨立欄位。  

網站儲存使用 Android `SaveInfo`（Android Developers, n.d.-b）。使用者同意系統提示後，服務核對同一次請求的欄位 ID、表單與網站，透過一次性票證啟動透明的 `AutofillSaveActivity`，在來源畫面上顯示儲存對話框。登入資料只傳給內建 WebView 的主框架。彈窗沿用設定檔驗證與加密流程，更新密碼前會依來源與登入帳號比對並要求確認。手動取消、切到背景或逾時會清除待儲存資料。

儲存對話框的生物辨識（2026-12-05，僅 Android，網站與 App 來源共用）：預選設定檔（`cfg.last`，若不存在則使用清單第一個）已註冊且 `bioFirst()` 成立時，對話框一出現就跳出 `BiometricPrompt`，標題為「儲存至「<設定檔>」」；通過即寫入，更新密碼與連結 App 的確認照舊。帳號欄空白、設定檔未註冊、桌面版都不自動跳。取消（「改用主碼」或返回鍵）後留在對話框、不重跳，可改帳號、設定檔或輸入主碼。`saveSiteLogin` 的生物辨識分支比照解鎖頁處理結果：`invalidated`、`missing` 清除註冊，`lockout` 提示改用主碼，驗證通過卻無法開庫（主碼已變更）時停用註冊。前提是 `BiometricPrompt` 顯示期間 WebView 不觸發 `visibilitychange`（否則對話框會被 `closeSiteSave` 關掉）；2026-12-05 於 SM-A1760（Android 17）實機成立：指紋視窗顯示與關閉後，對話框與已填的帳號都還在。其他機型未測。

主畫面送出 `VaultWrite` 請求，彈窗透過 `PwSave.replace` 寫入。兩者以開啟設定檔時的密文 SHA-256 核對磁碟上的版本。若另一個視窗已寫入，`VaultFiles.change` 會回傳 `changed`，由使用者重新驗證。寫入順序：先對暫存檔 fsync；備份副本 fsync 後才改名為 `.bak`；最後把暫存檔改名為正式檔。暫存檔不存在時直接失敗，正式檔與 `.bak` 都不動。主檔存在但不可用且 `.bak` 也不可用時，先把舊主檔改名為 `.bin.damaged` 再換上新檔（見 6.10）。改名與刪除後對目錄 fsync（`android.system.Os.open`、`Os.fsync`，盡力而為，失敗時以 `Log.w("ArgoVault", …)` 記一行）；在鎖內清除殘留的 `backup-<數字>.tmp`，以及超過 10 分鐘的 `save-<數字>.tmp`（不含本次的暫存檔），只比對 `File.createTempFile` 的檔名形狀，主畫面的 `<名稱>.<id>.bin.tmp` 不受影響。彈窗成功寫入後，`WebsiteSave.onSaved` 會通知已開啟的主畫面更新密文快取及該筆紀錄的清單資料。

網站以 Android 提供的通訊協定與主機識別；2026-11-19 的實測中 Chrome 未提供連接埠。實測紀錄見 8.2。  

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

- 同樣包裝主碼，command 與前端 shim 與 6.6 共用；實作在 `lib.rs` 的 `bio::imp`（`cfg(target_os = "windows")`），相依 `windows`（僅 Windows 目標）與共用的 `aes-gcm`、`sha2`（`sha2` 因桌面寫入核對已改為所有平台共用，見 6.10）。  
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
- macOS：`src-tauri/Info.plist`（Tauri 會併入 bundle）提供 `NSLocalNetworkUsageDescription`。App 在「系統設定 → 隱私權與安全性 → 區域網路」顯示為 `pypasswords`（ad-hoc 簽署的識別名稱 `pypasswords-<雜湊>`，目前重建後不變）。`Info.plist` 是否必要未個別驗證。Mac 當分享端時防火牆未擋（防火牆開啟、未另行設定）。  
- `sync_pull` 的 `connect` 錯誤會以冒號附上系統錯誤訊息（前端 `syncMsg` 顯示在括號內），用來分辨逾時、被拒或本機被擋。  
- `sync_share_start` 結尾會對自己的連接埠自連一次：這是找到權限原因之前，依「本機連過一次後區網才連得上」的現象加的權宜處理，很可能已無必要；移除前需在 Android 17 上重測手機當分享端。  
- 分享端驗證前逾時（2026-12-11）：配對碼驗證通過前（讀 A、寫 B、讀 req）共用 5 秒總期限（`sync.rs` 的 `PRE`），每次讀取前把逾時設為剩餘時間，慢速滴送無法延長；驗證通過後才恢復每次讀寫 10 秒（`IO`）。接收端（`sync_pull`）與協定位元組都沒有改，與 0.3.7 的互通未實測。監聽迴圈仍是序列處理：一條未驗證的連線最多占住迴圈約 5 秒，且不計入配對碼錯誤次數。已知限制：同時有兩條以上不送資料的連線排隊時，排在後面的接收端會先碰到自己 10 秒的讀取逾時而失敗。測試 `sync::tests::slowPeers`（約 16 秒）與 `roundTrip` 共用全域狀態與固定埠，以測試專用的全域 `Mutex` 序列化。  
- 2026-12-25 使用者回報 Mac 連不上手機 Host（同 Wi-Fi、macOS 區域網路權限已開）。診斷：無發現機制，手動輸入手機顯示的 IP；舊版顯示位址以預設路由推得（UDP `local_addr`），手機開 VPN（Tailscale）時會顯示 100.64.0.0/10 虛擬位址，同 Wi-Fi 的 Mac 連不到。修正（未發布）：`sync_share_start` 以 `if-addrs` 列出全部 IPv4 候選（私有位址優先、CGNAT 最後），分享畫面全列並提示選同網段者、停留畫面保持螢幕開啟；`sync_pull` 依序嘗試全部解析位址（IPv4 優先）；連線失敗提示補訪客網路／AP 隔離、Android「附近的裝置」權限與 VPN 位址；`syncLan` 提示補永久拒絕時至系統設定開啟。測試 `sync::tests::ipRank` 新增，`cargo test --lib sync::` 3 項與 `npm test` 30 項通過。實機重測未做：需確認手機顯示位址、兩端版本與錯誤訊息原文。  
- 已驗證（2026-11-15）：Mac App 與 Android 17（SM-A1760）雙向同步實機成功；`cargo test --lib`（`sync::tests::roundTrip`：正確配對碼來回、錯誤配對碼被拒、錯三次停止、停止後狀態）。未驗證：Android 對 Android、Android 16 以下（SM-X210 裝的是沒有權限處理的較早版本）、Windows、錯誤配對碼與取消的介面流程、Android 進背景時的行為。  

### 6.9 桌面瀏覽器儲存網站密碼（Windows、macOS）

擴充功能原始碼在 `browser-extension/`，Rust 端在 `src-tauri/src/browser/`（`mod.rs`：原生通訊與 command `browser_claim`、`browser_finish`，單一實例鎖改呼叫 `instance`，見 6.11；`install.rs`：`browser_connect`），僅 macOS 與 Windows 編譯，Windows 另相依 `winreg`。Chrome 與 Edge 共用 Manifest V3、固定擴充功能 ID 及 Native Messaging 主機 `com.havelight.argovault`。一般 App 啟動時取得單一實例鎖（見 6.11）。瀏覽器啟動相同執行檔的原生通訊模式，將已確認的請求透過具驗證的本機加密連線交給 App。儲存與更新沿用前端的網站密碼對話框與現有加密格式。  

App「設定 → 連接 Chrome／Edge」會從內嵌資源建立可載入的擴充功能資料夾，並將主機資訊寫入兩個瀏覽器的使用者層級註冊位置。macOS 使用 NativeMessagingHosts 目錄，Windows 使用 HKCU。完整安裝、逐站授權與表單限制見 README。若修改 manifest 的公鑰，須同步調整 Rust 主機允許的擴充功能來源。  

已用 macOS 的 Chrome 與 Edge，在獨立測試設定檔預先授予測試站點的瀏覽器權限，再透過擴充功能逐站啟用並提交 HTTPS 表單，經原生通訊新增與更新同一帳號，解密讀回後確認僅有一筆。Windows x64 執行檔在 Wine 驗證了 Native Messaging 訊框、通往模擬 App 接收端的加密傳輸，以及拒絕非授權擴充功能和 HTTP 網址。Windows 實機瀏覽器與 Windows Hello 的完整儲存流程待驗證。擴充功能的來源比對與單次領取測試可執行 `node --test tests/browser-extension.test.cjs`。  

平台規格見 [Chrome Native Messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging) 與 [Edge Native Messaging](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/native-messaging)。  

### 6.10 桌面寫入與刪除（`vault.rs`）

- 新模組 `src-tauri/src/vault.rs` 提供指令 `vault_write(name, bytes, expected)` 與 `vault_delete(name, expected)`。前端 `storePut`、`storeDel` 的桌面分支改呼叫它們，不再用 fs 外掛的 `copyFile`、`rename` 與刪除。`sha2` 改為所有平台共用的相依。  
- 寫入流程：以不覆寫既有檔案的方式（`create_new`）建立唯一檔名的暫存檔（結尾為 `.bin.tmp`），`sync_all` 後讀回比對；主檔可用時把它複製成 `.bin.bak`（同樣先 sync）；改名換上主檔；Unix 上對目錄 fsync（盡力而為，失敗不算錯誤）。主檔存在（一般檔案）但不可用、`.bak` 也不可用或不存在時，先把舊主檔改名為 `<名稱>.bin.damaged`（只保留最近一份）再換上新檔；最後一步失敗時盡力把 `.damaged` 改名回主檔並回報原本的錯誤；不可用的 `.bak` 不動；主檔不可用但 `.bak` 可用時行為不變。Android 的 `VaultFiles.change` 行為一致。殘留的 `*.bin.tmp` 由 `storeInit` 在啟動時清除。  
- 版本核對：桌面現在也以開啟時密文的 SHA-256 核對版本，規則與 Android 的 `VaultFiles.change` 相同（主檔可用時比對主檔，主檔存在但不可用時比對 `.bin.bak`，否則期望值須為空字串）；不符時不寫入，前端提示設定檔已在其他地方變更並要求重新開啟 App。錯誤字串為 `changed`、`badname`、`badinput`、`io:<訊息>`。  
- 刪除：核對後依序刪 `.bin.damaged`、`.bin.bak`、主檔，失敗時前端不會顯示已刪除；主檔不存在且期望值為空的清理也會刪 `.damaged`。  
- 名稱規則（以 `safeName`、`deletableName` 為準）：寫入的 `safeName` 只接受 Unicode 英數字、`_`、`-`。刪除的 `deletableName` 較寬鬆：`storeInit` 會列出 vault 目錄中任何 `*.bin`，手動放入、名稱含 `.` 或空白的檔案無法存檔，但仍要能刪除；只要 `<名稱>.bin` 是單一一般檔名即可，不允許路徑分隔字元與 NUL（Windows 另禁 `\` 與 `:`）。在 Windows 上，兩者都拒絕保留裝置名稱（含加了副檔名的形式，如 `CON.txt`）：`CON`、`PRN`、`AUX`、`NUL`、`CONIN$`、`CONOUT$` 與 `COM0` 至 `COM9`、`LPT0` 至 `LPT9`（含上標 ¹²³），取第一個 `.` 之前、去掉結尾空白的部分，不分大小寫。這類名稱可能被開成裝置，讀取可能卡住並一直握著寫入鎖。  
- 已知限制：寫入鎖只在單一程序內有效；單一實例鎖涵蓋三個桌面平台（見 6.11），僅在取鎖出錯而不帶鎖啟動時，兩個視窗同時存同一個設定檔的競態仍在。前端列出設定檔只認 `.bin` 結尾，所以 `.bin.damaged` 不會出現在清單，App 沒有還原它的介面。  
- 驗證：Rust 單元測試（`cargo test --lib -j 2`）、介面測試（模擬的 IPC）與兩輪程式碼審查。桌面真實 App 的存檔與刪除在三個平台都還沒有實測。  

### 6.11 桌面單一實例鎖（`instance.rs`）

- 實作在 `src-tauri/src/instance.rs`，所有桌面平台編譯（`cfg(desktop)`）。`browser` 模組仍只在 macOS 與 Windows 編譯，改為呼叫 `instance`，只保留原生通訊與 command。`dirs` 與 `tempfile` 改為所有桌面平台的相依；Android 與 iOS 的相依沒有增加，`Cargo.lock` 沒有變動。  
- 鎖與 session 的位置：`dirs::data_local_dir()/com.havelight.pypasswords/browser/`（Linux 通常是 `~/.local/share/com.havelight.pypasswords/browser/`），檔名 `instance.lock` 與 `session.json`，目錄權限 0700。路徑、檔名與連線協定不可改，因為升級前後的版本與原生通訊主機共用它們。  
- 第二個實例取不到鎖時，讀 `session.json`，向既有實例送 `focus` 後結束。Linux 也在 127.0.0.1 的隨機埠監聽，但只接受 `focus`，其他訊息一律拒絕。  
- 取鎖出錯（不是「已有實例」）時 App 照常啟動但沒有鎖，並在 stderr 印一行。綁定本機埠或寫入 `session.json` 失敗時：刪除殘留的 `session.json`、在 stderr 印一行、鎖保留到程序結束；此時第二個實例仍會退出，但無法喚起既有視窗。  
- 驗證結果與未驗證項目見 8.1 與 8.3。  

### 6.12 主 WebView 的 CSP 與導覽攔截（批次 2，0.5.0）

- CSP（B2）：`tauri.conf.json` 的 `app.security.csp` 為 `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; worker-src blob:; child-src blob:; frame-src 'none'; connect-src ipc: http://ipc.localhost; base-uri 'none'; form-action 'none'`。Tauri 以回應標頭送出，建置時為每個內嵌 `<script>` 加 SHA-256 雜湊、為 `<style>` 加 nonce；`style="…"` 屬性會被擋，所以 `src/index.html` 原有的 15 處行內樣式都改成 CSS 規則，往後不可再寫 `style=` 屬性（以 JavaScript 設定 `element.style` 不受影響）。`worker-src blob:` 給 Argon2id 的 Blob Worker；被擋時程式會悄悄退回主執行緒（解鎖時畫面凍結），介面測試會因 CSP 違規而失敗。`child-src blob:` 給不支援 `worker-src` 的舊 WebKit：Safari 15.5 才支援（MDN browser-compat-data），本專案 macOS 最低版本 11.0 出廠為 Safari 14。`frame-src 'none'` 明確擋頁框，否則 `child-src` 會放行 blob 頁框。後兩項是 2026-12-11 審查後加的。Tauri 不會自動把 IPC 加進 `connect-src`，所以明確列出。Android 自動填入與儲存彈窗載入的是 `argovault-af.html`（由自己的 WebView 提供，沒有 CSP），不受影響。  
- 導覽攔截（B5）：`src-tauri/src/nav.rs` 以 `tauri::plugin::Builder::on_navigation` 只允許 App 自己的頁面：Windows 與 Android 為 `http://tauri.localhost`，Linux 與 macOS 為 `tauri://localhost`（本專案沒有設定 `useHttpsScheme`），不得帶埠號；其他一律拒絕，除錯建置在 stderr 記下被擋的網址。開發模式（`tauri::is_dev()`，即沒有 `custom-protocol` feature）另外允許 `devUrl` 的來源：本專案沒有設定 `devUrl`，`tauri dev` 會啟動內建伺服器 `http://127.0.0.1:1430` 並把它填成 `devUrl`（讀的是本機 registry 的 tauri-cli 2.12.1 原始碼 `src/dev.rs`；重現用的是釘選的 2.12.2）。審查前這個來源被擋，2026-12-11 在 macOS 以 `tauri dev` 重現（首頁即被擋，畫面空白），修正後首頁與觸發重新載入後都沒有攔截紀錄。Android 的 `PwBio` 以 `addJavascriptInterface` 掛在主 WebView，任何載入的頁面都能呼叫它，這是攔截的理由。Windows 只攔主框架，頁框靠 CSP 的 `frame-src 'none'` 擋下。單元測試 `nav::tests::onlyAppPagesAreAllowed` 與 `devServerOnlyWhenGiven`。  
- `PwBio.reply` 改用 `JSONObject.quote` 把 id、結果碼與資料帶進 JavaScript，不再直接拼接字串。  
- 複製密碼（B3）：`PwBio.copySecret` 在主執行緒以 `ClipDescription.EXTRA_IS_SENSITIVE` 標記後寫入剪貼簿，最多等 2 秒回報結果；逾時而寫入還沒開始就放棄寫入，已經開始就等它寫完，回報的結果與剪貼簿一致（審查後修正：原本逾時後寫入照樣執行，前端卻顯示失敗、也不提醒清除）；前端 `copy(text, secret)` 在 Android 且 `secret` 為真時改用它，用於詳細頁的密碼、編輯頁的密碼與產生的密碼，帳號名稱照舊。App 仍不自動清除剪貼簿。  

## 7. 建置與安裝

環境（Ubuntu 主機；macOS 主機的簽署工具檔名不同，見第 2 節）：`ANDROID_HOME=$HOME/Android/Sdk`，NDK `27.2.12479018`（以 `NDK_HOME` 提供，Gradle 沒有釘 `ndkVersion`；兩台主機已統一），JDK 17（`JAVA_HOME`），Rust 1.97.1（根目錄 `rust-toolchain.toml`，Ubuntu 主機已於 2026-12-11 以 rustup 安裝），Gradle wrapper 9.6.1，Rust 目標 `aarch64-linux-android`，簽署工具 `~/bin/uber-apk-signer-1.3.0.jar`（內含 zipalign 與 debug 金鑰）。`~/Android/Sdk` 與簽署工具在 2026-12-10 曾遺失，已從 HDD 舊系統分割區（`sdb7`）複製回來。Tauri 外掛只剩 `fs`、`dialog`、`clipboard-manager`（`tauri-plugin-opener` 已移除），權限在 `capabilities/default.json`（共 9 項：`clipboard-manager:allow-write-text`、`core:default`、`dialog:allow-save`、`fs:allow-appdata-meta-recursive`、`fs:allow-appdata-read-recursive`、`fs:allow-appdata-write-recursive`、`fs:allow-read-file`、`fs:allow-write-file`、`fs:default`），`app.withGlobalTauri` 為 `true`。`package.json` 不再有 `dependencies`（前端使用 `window.__TAURI__`），`src/assets/` 已刪除。發佈前執行 `node scripts/check-versions.mjs [期望版本]`，核對 `tauri.conf.json`、`Cargo.toml`、`package.json` 與兩個 lock 檔的版本一致。  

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
- macOS：`npm run tauri build -- --bundles app` 產生 `src-tauri/target/release/bundle/macos/ArgoVault.app`（ad-hoc 簽署，已驗證可建置與啟動；最低系統版本 11.0）；`.dmg`（`--bundles app,dmg`）可建置；只指定 `--bundles dmg` 時只留下 `bundle/dmg/ArgoVault_<版本>_aarch64.dmg`，`bundle/macos/` 沒有 `.app`（2026-12-11）。本機建置的 App 只有主程式帶連結器產生的 ad-hoc 簽署，`codesign --verify --deep` 會回報 `code has no resources but signature indicates they must be present`，不影響本機啟動（見 8.1）。若出現 `error running bundle_dmg.sh`，先以 `hdiutil info` 檢查並卸載殘留的 `rw.*.dmg` 暫存映像；視窗寬度低於 820 會顯示手機版面；禁止截圖與返回鍵只在 Android 有效。  
- Linux `.deb`（Ubuntu 主機）：`npm run tauri build -- --bundles deb` 產生 `src-tauri/target/release/bundle/deb/ArgoVault_<版本>_amd64.deb`（相依 `libwebkit2gtk-4.1-0`、`libgtk-3-0`）；沒有生物辨識與自動填入（`lib.rs` 的生物辨識只編譯於 macOS 與 Windows）。  
- 0.3.6 的桌面安裝檔由 GitHub Actions 建置：[0.3.6 專用流程](https://github.com/HaveLightII/ArgoVault/blob/74a0c1bc5dce5ee95c11f714d22d851add3f3381/.github/workflows/desktop-0.3.6.yml) 在推送到當時的 `build/desktop-0.3.6-release` 分支時，從 `0.3.6` 標籤建置 Windows x64（`nsis,msi`）、Linux amd64（`deb`）與 macOS arm64（`app,dmg`，ad-hoc 簽署），核對版本與架構後附加到 Release。  
- CI 與發行 workflow（2026-12-11 新增）：`ci.yml` 已在 GitHub 上執行，第六次執行（提交 `606ed61`）的六個工作全部通過；`release.yml` 於 2026-12-11 以 0.4.0 首次實跑（run 48735775508），三個平台的建置與 `publish` 全部通過；依使用者決定，發行後刪除四個桌面安裝檔，Release 只留 APK。0.5.0 第二次實跑（run 48791964203）同樣全部通過，四個桌面安裝檔也在上傳後刪除；之後使用者補上 `.deb`（建置來源未記錄），macOS 主機補上本機建置的 `.dmg`（見 8.1）。經過：首次執行（`33cdc64`）`ui` 失敗（原因與修正見第 10 節），`android` 在 `tauri android build` 步驟失敗，當時無日誌可查。第四次（`c70485a`）`android` 失敗，註記顯示 Gradle 下載相依套件時 Maven Central 回應 429（Too Many Requests），首次失敗的時間點與此相符，但沒有日誌可以證實。第五次（`451d900`，加上 `setup-java` 的 Gradle 快取與 3 次重試）三次嘗試都失敗，同一個步驟；限流持續的時間顯然比重試間隔長。Maven Central 會對 GitHub runner 限流，重試無效，要靠快取或鏡像。第六次起 `android` 工作使用只在 CI 生效的 Gradle init script（`.github/gradle/ci-mirror.init.gradle`，由 workflow 複製到 `~/.gradle/init.d/`），把 Maven Central 的鏡像 `https://maven-central.storage-download.googleapis.com/maven2/` 排在所有 repositories 最前面，原有的保留作後備；`pluginManagement` 原本沒有宣告 repositories 時，腳本明確補回 `gradlePluginPortal()`（否則加入鏡像會讓預設的 Plugin Portal 失效）。該鏡像的說明頁寫明不是 Google 官方支援的產品，只用在沒有機密、產物不發行的 `android` 工作；要撤回，刪除該 init script 與 workflow 中複製它的步驟。`setup-java` 的 Gradle 快取只在工作成功時儲存，是否命中尚未觀察到。重試改為最多 2 次。  
  - `.github/workflows/ci.yml`：push 與 pull_request 到 `main` 時執行四個工作。`node`（版本核對與 `npm test`）、`rust`（`cargo test --lib --locked`，在 ubuntu-24.04、windows-2025、macos-15 三個平台的矩陣上執行，使 Windows 專屬分支也有測試跑到）、`android`（先執行完整的 `tauri android build --debug` 產生 Gradle 檔，再跑 `testUniversalDebugUnitTest`）、`ui`（介面測試）。`android` 工作把建置與 JUnit 的輸出寫到 `$RUNNER_TEMP` 的日誌檔，失敗時先截短各行（避免超長行擠掉關鍵段落）、保留 `What went wrong` 段落，再把結尾組成錯誤註記。可不登入以 `curl` 查 `https://api.github.com/repos/<倉庫>/check-runs/<job id>/annotations`。  
  - `.github/workflows/release.yml`：取代每版另開分支的做法。推送版本號標籤（沒有 `v` 前綴）時觸發，先以 `check-versions` 比對標籤與檔案版本，建置三個平台的桌面安裝檔，`publish` 工作把安裝檔上傳到已存在的 Release 並核對 SHA-256。它不會自動建立 Release，所以推送標籤後要隨即以 `gh release create` 建立；`publish` 若因 Release 尚未建立而失敗，建立後重跑失敗的工作即可。  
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
- 前端流程以 Playwright 或 headless Chrome 加假橋接測試（做法見第 10 節；當時的腳本未納入倉庫，現有的 `tests/ui/run.mjs` 是 2026-12-11 另外重寫的，涵蓋範圍不同）：`reauth` 設定、生物辨識流程（啟用、解鎖、主碼變更後更新、註冊過期清除、刪除設定檔清除、無橋接時按鈕隱藏）、自動填入模式（網域與子網域比對、假網域不符、手動顯示全部與警告、無來源、`afUser`、錯誤主碼、取消）、Android 生物辨識預設與就地自動填入（29 項）、儲存對話框的生物辨識（59 項）、清單副標（完整畫面與就地卡片各 9 項）皆通過。  
- 自動化測試：`node --test tests/browser-extension.test.cjs`（擴充功能的來源比對與單次領取，2026-12-11 重跑 3 項通過）。2026-12-11 在 Ubuntu 主機的測試數量：`cargo test --lib` 35 項（含 `instance` 模組單元測試與 `sync::tests::slowPeers`）、Android JUnit `VaultFilesTest` 13 項、`npm test` 14 項、介面測試 19 項。同日在 macOS 主機：`cargo test --lib` 34 項（少的是只在 Linux 執行的 `failedFinalRenameRestoresDamagedMain`），其餘數量相同。批次 2、3 之後（macOS 主機）：`cargo test --lib` 35 項（加上 `nav`）、`npm test` 14 項、介面測試 25 項、Android JUnit 13 項。批次 2、3 的審查修正之後（macOS 主機）：`cargo test --lib` 36 項、`npm test` 14 項、介面測試 27 項、Android JUnit 17 項（`VaultFilesTest` 13 加 `BrowserTrustTest` 4）。0.5.0（加上設定頁的信任清單）：介面測試 28 項、Android JUnit 18 項（`BrowserTrustTest` 5），其餘相同。  
- 2026-12-11 單一實例鎖（Ubuntu 主機，見 6.11）：以 Xvfb 虛擬顯示加隔離的 `XDG_DATA_HOME` 啟動除錯組態的執行檔，第二個實例約 45 毫秒後以結束碼 0 結束，第一個仍在執行、視窗數維持 1；第一個結束後可以重新取得鎖。  
- Worker 實測：總時間不變（約 1.7 秒），但運算期間畫面不再凍結（最大影格間隔由 1670 ms 降至 約 18 ms），故採用。  
- 2026-12-11 實機（SM-A1760，Android 17，經 adb）：使用者同意後以 `adb install --no-incremental -r` 把 0.4.0（版本碼 4000）覆蓋安裝在 0.3.7 上，成功；既有設定檔數量安裝前後都是 1，沒有動過它。  
  - 備份：`dumpsys package` 的旗標沒有 `ALLOW_BACKUP`；`adb shell bmgr backupnow com.havelight.pypasswords` 回應 `Backup is not allowed`。  
  - 存檔流程 12 項通過，沒有任何錯誤訊息，全程只在新建的測試設定檔 `citest0400` 上操作：建立設定檔（PWV3）、新增兩筆紀錄（第二次寫入走到備份輪替）、編輯並重新開啟確認內容已變更、刪除一筆、鎖定後以主碼解鎖、`am force-stop` 重啟後再解鎖資料仍在、刪除測試設定檔（清單回到原本的 1 個）。  
  - 禁止截圖：這支手機是既有使用者，設定為關閉。升級後視窗旗標不含 `FLAG_SECURE`、`screencap` 不是全黑、設定頁核取方塊未勾選，三者一致，表示既有使用者關閉的設定在升級後維持關閉。  
  - 操作上的發現：已啟用生物辨識時，啟動 App 會先跳出指紋視窗，按「改用主碼」可取消；uiautomator 對 WebView 內核取方塊的 `checked` 屬性不可靠，要用截圖判斷。  
- 2026-12-11 實機（SM-A076B，Android 17，Chrome 160，經 adb 由 macOS 主機驅動，使用者按指紋）：以 B 批次 1 之後的 `main` 建置（macOS 主機、NDK 27.2，APK SHA-256 `4d9327da…0d7ba4`）。  
  - 由 0.3.2 覆蓋升級：成功，旗標不再含 `ALLOW_BACKUP`，`bmgr backupnow` 回應 `Backup is not allowed`；既有設定檔仍在；禁止截圖原為開啟，升級後維持開啟（`FLAG_SECURE`、截圖全黑、取消勾選時旗標消失）。  
  - 存檔流程 7 個步驟（建立 PWV3 測試設定檔、新增兩筆、編輯並重新開啟、刪除一筆、鎖定後以主碼解鎖、`am force-stop` 重啟後解鎖、從介面刪除測試設定檔）全部通過，清單回到原本的 1 個。整段期間 `adb logcat -s ArgoVault` 沒有 `directory fsync failed`。  
  - 自動填入：Chrome（本機登入頁）與原生測試 App 的填入；儲存彈窗的網頁新增、網頁更新（先詢問）與原生 App 新增（建立 App 連結），寫入後主程式重新開啟皆看得到且密碼正確。細節見 8.2。  
  - 生物辨識：測試設定檔啟用（註冊）、鎖定後以指紋解鎖、冷啟動自動跳出指紋視窗皆通過；就地填入與儲存彈窗的指紋見 8.2。  
  - 2026-12-11 批次 2 的 APK（未發行）覆蓋安裝後：冷啟動自動跳出指紋視窗，使用者按指紋後 HaveLight 解鎖、清單正常顯示（logcat 有指紋觸碰紀錄），表示 CSP 下頁面樣式、腳本、Tauri IPC 與 `PwBio` 的回呼都正常。含 B1 的 APK（SHA-256 `8066c6d8…70c20c41`）上：測試設定檔 `b1test` 的建立、新增兩筆紀錄並讀回正確；複製密碼後 App 顯示「已複製」，以自製測試 App 讀取剪貼簿描述得到 `EXTRA_IS_SENSITIVE=true`、標籤 `ArgoVault`；但 Samsung 鍵盤的剪貼簿建議仍顯示明文（見第 9 節）。  
  - 全新安裝（B6）：使用者同意後先匯出既有設定檔的備份（SHA-256 與 `.sha256` 一致）、記下設定，`adb uninstall` 後重新安裝。首次啟動時主視窗一出現就帶 `FLAG_SECURE`；同時錄下的 10 秒畫面只有系統啟動畫面（App 圖示）與全黑，沒有任何一格露出 App 內容；設定頁的禁止截圖為勾選（取消勾選時旗標消失、勾回恢復）。之後匯回備份（匯入對話框的 SHA-256 與匯出時相同）、設定改回原值、以 `settings put secure autofill_service` 重設自動填入服務，使用者以主碼解鎖並重新註冊指紋。  
- 0.5.0 的 release APK（SHA-256 `69ec7588…e142d1d393`，版本碼 5000）於 2026-12-11 覆蓋安裝在 SM-A1760：冷啟動自動跳出指紋視窗（CSP 加上 `child-src` 與 `frame-src` 後頁面與 `PwBio` 正常）；設定頁「信任的瀏覽器」列出 8.2 測試時信任的「Chrome Beta（com.android.chrome）」，按「全部清除」後顯示「目前沒有信任的瀏覽器」，關閉設定再開仍為空。沒有按指紋，也沒有再測自動填入。  
- macOS 正式建置（2026-12-11）：以 `npm run tauri build -- --bundles dmg` 在本機建出 0.5.0 的 `.dmg`（SHA-256 `39396fd3…1849a8fd538`，沒有發行），覆蓋安裝 `/Applications` 原有的 0.3.1。使用者確認解鎖頁正常顯示、解鎖正常（沒有說明用主碼或 Touch ID，也沒有回報卡頓），表示 CSP、導覽攔截與 Argon2id 的 Worker 在 macOS 正式版下可用；複製與匯出沒有測。`codesign --verify --deep` 回報 `code has no resources but signature indicates they must be present`，`.dmg` 內的 App 結果相同：只有主程式帶連結器產生的 ad-hoc 簽署，整個 App 沒有簽署，本機啟動不受影響。  
- 0.5.0 的 `.dmg` 補上 Release（2026-12-11）：同日 23:18 在 macOS 主機重建的 `.dmg`（SHA-256 `86efe1ca…5f9ef09adb`），上傳後 GitHub 算出的雜湊相符。掛載確認版本 0.5.0、arm64、識別碼 `com.havelight.pypasswords`；主程式與 `/Applications` 中安裝的 App 位元相同。標籤 `0.5.0` 之後的提交只改文件。使用者確認畫面與解鎖的是上一條的建置，重建版開啟後的表現沒有記錄；`spctl -a` 拒絕這個 App（只有連結器產生的 ad-hoc 簽署，沒有經過公證）。  
- 實機（三星，arm64，release APK）：基本功能、設定、Enter、狀態列、轉換、匯出入、變更主碼、多選刪除、PIN、返回鍵、圖示皆 OK；`reauth` 與生物辨識 OK；自動填入版 APK 成功建置與安裝。  

### 8.2 自動填入實機結果

2026-11-13 實機：第 1 至 4 項與第 7 項（APK 內有 `argovault-af.html`）通過，建議按鈕外觀修正後正常。第 5 項（自家登入畫面不出現建議、無設定檔時提示）、第 6 項（失敗蒐集用）尚未實測。  

2026-11-19 與 11-23 實機（SM-T500，Android 12，Chrome 157）：網站儲存的系統提示、選擇設定檔、主碼驗證、新增、確認更新與解密讀回；原生測試 App 的新增、更新確認、更新後回填、詳情顯示與移除連結；改用不同簽章的同套件測試 App 後出現警告，該紀錄從預設清單排除。PWV1 至 PWV3 的新增、重複略過、更新確認與取消另以測試資料驗證。  

2026-12-04 實機（SM-A076B，Android 17，指紋，Chrome 159，adb 驅動加使用者按指紋，暫時的測試設定檔測完已刪除）：第 8 至 10 項與第 12 項通過。當時的第 11 項測的是由主程式承接儲存的舊流程，已不適用。  

- 第 8 項：冷啟動約 1.5 秒自動跳出、回到前景再跳；返回鍵與「改用主碼」後留在解鎖頁不重跳；已解鎖回前景與手動鎖定後不跳；上次使用的設定檔冷啟動後預選，未註冊者不跳。  
- 第 9 項：以「編輯」測（該機 `reauth` 為關，查看密碼不出現對話框）；取消後游標在主碼欄，按壓後進入編輯表單。  
- 第 10 項：驗證期間 Chrome 仍可見（`occludesParent=false`）；單筆直接填入、多筆出現卡片並可點選填入、點卡片外取消、返回鍵取消、「改用主碼」顯示完整畫面後以主碼解鎖並點選填入，皆正確。原生 App 未測。  
- 第 12 項：驗證中旋轉，指紋視窗持續；驗證中按 Home（此機回報錯誤碼 `10`）流程結束，回 Chrome 無殘留。  
- 觀察（皆非本次變更造成）：驗證視窗與 `AutofillAuthActivity` 無法截圖，調暗與卡片外觀須目視；取消一次後同一頁要重新載入才再出現建議；「改用主碼」後主碼欄有焦點但軟鍵盤不會自動彈出，需點一下；主碼對話框的指紋視窗開著超過閒置時間會先自動鎖定，之後按壓不生效。  
- 該機 Chrome 原為「使用 Google 自動填入功能」，ArgoVault 不會被呼叫；已依使用者決定改為「使用其他自動填入服務」並保留。  
- 平板 SM-T500（Android 12）只有強度不足的臉部辨識（`canAuthenticate(BIOMETRIC_STRONG)` 不通過），只能驗證安裝與冷啟動正常。  

2026-12-05 實機（SM-A1760，Android 17，Chrome 160，adb 驅動，未按指紋）：第 13 項部分通過，當時儲存對話框仍由主程式承接。已確認預選設定檔已啟用生物辨識時自動跳出指紋視窗（標題「儲存至「<設定檔>」」），按「改用主碼」後對話框與已填內容保留且不重跳，驗證中按 Home 後沒有殘留的對話框。未測：指紋通過後的寫入與更新確認、原生 App 來源、預選設定檔未啟用的情形。0.3.5 改為來源畫面上的彈窗後，這幾項尚未重測。  

2026-12-08 於 SM-A1760（Android 17）以獨立測試套件將合成登入請求交給儲存彈窗。已測主碼錯誤後重試、新增、確認或拒絕更新、連結原生 App、重複略過、返回來源畫面，以及 PWV1、PWV2、PWV3 的密文讀回。主程式 WebView 存活時也驗證了快取更新、拒絕過期寫入及後續編輯。此輪使用主碼驗證。測試保留手機原有的 ArgoVault 安裝與自動填入服務設定。

2026-12-10（SM-A1760，Chrome，本機測試頁）：核對第 14 項的建議副標與工作階段欄位數。搜尋欄、驗證碼欄、停用欄只填密碼，`name=login` 與無特徵名稱的欄位會填帳號，純唯讀欄仍被當成帳號欄（見 6.5）；未解鎖實際填入。使用者另以原本填不到帳號的登入畫面實測通過。  

2026-12-11 實機（SM-A076B，Android 17，Chrome 160，0.4.0，adb 驅動加使用者按指紋，測試設定檔測完已從介面刪除）：本機登入頁以 `adb reverse` 提供，原生 App 用自製的最小測試 App（`com.argotest.login`，同一把 debug 金鑰簽署，不在倉庫內）。  

- 第 11 項：Chrome 送出新帳密後系統提示顯示「請確認 com.android.chrome 提供的網站為 http://localhost」，按「儲存」直接出現彈窗；以主碼新增、同帳號改密碼後先詢問再更新，皆回到來源畫面。原生 App 來源顯示「App：ArgoLoginTest（com.argotest.login）」，以主碼新增並建立連結。主程式重新開啟後三筆都在，更新後的密碼正確。  
- 第 13 項：預選設定檔已註冊時，彈窗出現即跳出「儲存至「<設定檔>」」指紋視窗，指紋通過後寫入並回到 Chrome。  
- 第 10 項：原生 App 單筆符合時只有指紋視窗，通過後直接填入，不切到 ArgoVault 畫面。以主碼解鎖時改為完整畫面加清單，點選後填入（Chrome 與原生 App 皆是）。  
- 第 8 項：冷啟動自動跳出指紋視窗；手動鎖定與閒置鎖定後不跳。  
- `adb shell input text` 在這支手機的 Chrome 與原生 EditText 都會掉字，逐字送出（每字間隔 0.25 秒）並讀回才可靠；新紀錄的密碼欄預先帶入產生的密碼，輸入前要先清空。  

2026-12-11 晚，B1 實機（SM-A1760，Android 17，套件 `com.android.chrome` 的 App 名稱為 Chrome Beta，版本 160；含批次 2、3 的 APK `8066c6d8…70c20c41` 覆蓋安裝在 0.4.0 上，手機上算出的雜湊相同；adb 驅動加使用者按指紋）。測試設定檔 `b1test` 有三筆紀錄，生物辨識已註冊；測完以介面刪除，設定檔清單回到只有使用者原本的一個。這支手機的 Chrome 已登入 GitHub，`github.com/login` 會直接轉到首頁，所以 https 網站改用自動化練習站 `https://the-internet.herokuapp.com/login`。  

- 未信任：點密碼欄選 ArgoVault，出現「確認瀏覽器」畫面，內容為「Chrome Beta（com.android.chrome） 要求填入 the-internet.herokuapp.com 的登入資料。」，三個按鈕都在。按「這次不信任」後跳出指紋視窗；通過後顯示清單（恰有一筆符合也沒有直接填入），來源列為「請求來源：the-internet.herokuapp.com」加「回報者：Chrome Beta（com.android.chrome）」。點選後 Chrome 的帳號欄為 `hk-user`、密碼欄長度 10，與紀錄相符。  
- 重新載入後再觸發：再次詢問。按「信任此瀏覽器」後跳出指紋視窗；通過後不經清單直接填入並回到 Chrome。  
- 已信任的 http 網站（`http://localhost:8765/login.html`，`adb reverse`）：沒有詢問，直接跳出指紋視窗；通過後顯示清單與未加密警告，來源列只有「請求來源：localhost」，沒有回報者。點選後填入正確。  
- 原生測試 App：沒有詢問，直接跳出指紋視窗；按返回鍵取消後流程結束，欄位沒有被填入。  
- 測試後留下的狀態：這支手機的 Chrome 在信任清單內（當時還沒有清除介面，0.5.0 安裝後已從設定頁清除，見 8.1）；ArgoVault 當時是未發行的批次 2、3 版本，之後升級為 0.5.0；Chrome 留有測試站、本機登入頁與 GitHub 首頁的分頁。測試 App 已解除安裝，`adb reverse` 已移除。  

以下清單適用於目前的 `main`。  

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
14. 使用帳號與密碼值不同的紀錄測試自動填入。只有密碼欄時應填入密碼。在密碼欄前加入搜尋欄、驗證碼欄或停用的帳號欄時，這些欄位應保留原值。改用可編輯的帳號欄（標示為 `username`、名稱為 `login`，或沒有特徵名稱但緊鄰密碼欄之前）時，帳號與密碼應各自填入對應欄位。

### 8.3 未驗證

- 儲存彈窗：2026-12-11 已由 Chrome 與自製原生測試 App 的系統提示驗證新增、更新確認與指紋儲存（見 8.2）；真正的第三方 App 與「指紋儲存加更新確認」的組合未測。
- 匯出的 `.bin` 與 `.sha256` 以 `sha256sum` 比對、以原 Python 版解密；JS 寫出的 PWV2 由 Python 解密。  
- Android SAF 寫入是否截斷既有檔、`defaultPath` 是否生效；系統檔案對話框讓 App 進背景時為何不觸發 `pagehide` 鎖定（實測正常，原因未確認）。  
- 禁止截圖的最近工作畫面縮圖細節；重開偶發卡頓的真正原因（目前未再重現，復發時收集 `adb logcat -v time | grep -iE "\[PW\]|pypasswords|AndroidRuntime|FATAL|ANR|chromium|tauri"`）。  
- 批次 2、3 的審查修正（2026-12-11）沒有上實機：取不到 scheme 時只顯示清單（沒有 Android 8.x 裝置，也沒有找到不回報 scheme 的瀏覽器）、詢問畫面連點、`copySecret` 逾時；CSP 的 `child-src` 在 Safari 15.5 以前的 WebKit 是否讓 Worker 可用（沒有 macOS 11 裝置；新 CSP 下 Android 與 macOS 的頁面都正常，見 8.1）。macOS 的 `tauri dev` 已確認不再被攔截，但開發模式的頁面來自內建伺服器，不能代表正式版。  
- 批次 2 未驗證：外部導覽的攔截沒有在實機觸發過（只有單元測試）；Android 上 Argon2id 的 Worker 是否在 CSP 下執行（release 版看不到主控台訊息，失敗時會悄悄退回主執行緒）；Windows 與 Linux 在 CSP 與導覽攔截下能否正常載入頁面（若 `nav.rs` 的來源判斷與實際不符，畫面會是空白；macOS 已確認，見 8.1）。  
- 0.4.0 實機測試（2026-12-11）沒有涵蓋的項目：裝置對裝置移轉是否排除（備份已由 `bmgr` 確認被拒）；斷電情境；裝置對裝置同步。  
- 桌面真實 App 的存檔與刪除（6.10）在三個平台的實測；三個平台的匯出備份與複製（移除 opener 與收斂權限之後）；自有金鑰簽署；Windows Hello 的次要情境（見 6.7）；裝置對裝置同步在 Windows 與 Android 對 Android 的實測（見 6.8）；macOS 改過程式碼再重建後舊註冊是否仍可用、新增指紋後註冊失效（見 6.6）。  
- 2026-12-11 寫入層與單一實例鎖未驗證的項目：Android 目錄 fsync 是否真正落盤（實機只確認沒有 `directory fsync failed` 警告）、`.damaged` 與暫存檔清理在實機的表現、Android 上 `createTempFile` 的實際檔名形狀（release 版讀不到 App 私有目錄）、Windows 上以改名取代既有的 `.damaged`（見 6.10）；實際桌面（GNOME Wayland）上既有視窗是否被帶到前景、macOS 與 Windows 的單一實例鎖分支（Ubuntu 主機不編譯，待 CI 與實機，見 6.11）；同步分享端驗證前逾時與 0.3.7 的互通（見 6.8）。  
- 0.5.0 Release 的桌面安裝檔：`.dmg` 從網路下載後（帶隔離屬性）在其他 Mac 首次開啟的情形未測；`.deb` 沒有實測。  

## 9. 已知限制與待辦

- 每次驗證都重跑 KDF；Argon2id 單 lane 的 JS 版不會更快，真正加速需 WebAssembly，評估結論目前不值得，見 `docs/wasm-argon2-eval.md`（2026-12-30，JS 約 1.1 秒／次，Ubuntu Node 量測）。  
- 瀏覽器版資料綁定瀏覽器與網址來源；Tauri 版解除安裝即清空，更換簽章前必須先匯出備份。  
- 設定檔不加密，PIN 與設定可被能讀取 App 資料的人修改，與「裝置本身需可信」一致。  
- 備註逐筆編輯已於 0.6.0 實作；搜尋比對 `accountName`、`accountType`、`name` 與 `username`，不比對網址。  
- 編輯中切到背景（2026-11-13 起）：不取消編輯、不啟動背景鎖定計時，密碼欄改回遮罩，編輯逾時延長為 5 分鐘；逾時才取消編輯並重啟閒置與背景鎖定計時。閒置鎖定在編輯中不觸發；`pagehide` 在編輯中不鎖定。編輯頁密碼旁有「複製」鈕，複製欄位目前的值。  
- Android 備份已決定關閉並已實作（2026-12-11，避免 vault 與生物辨識密文被備份）：`<application>` 設 `allowBackup="false"`、`fullBackupContent="false"`、`dataExtractionRules="@xml/data_extraction_rules"`，`res/xml/data_extraction_rules.xml` 的雲端備份與裝置對裝置移轉兩段都排除全部 9 個 domain。2026-12-11 已確認 release 合併 manifest 含這三個屬性；2026-12-11 已在 SM-A1760 實機確認系統備份被拒（`bmgr backupnow` 回應 `Backup is not allowed`，見 8.1）；裝置對裝置移轉是否排除尚未測。Android 16 QPR2 的 `<cross-platform-transfer>` 沒有加。  
- 提醒訊息是否阻斷已改為設定 `msgBlock`（預設關，2026-12-30 實作，未發布、未實機驗證）。  
- 桌面寫入鎖只在單一程序內有效；單一實例鎖已涵蓋三個桌面平台（見 6.11），僅在取鎖出錯而不帶鎖啟動時，兩個視窗同時存同一個設定檔的競態仍在。主檔存在但不可用、`.bak` 也不可用時，同名新建會先把舊主檔改名為 `.bin.damaged` 保留（見 6.10）；0.6.0 起 App 提供匯出、救援為新設定檔與刪除保留檔的介面，救援不自動刪除保留檔。  
- Samsung 鍵盤（SM-A076B，2026-12-11）的剪貼簿建議不理會 `EXTRA_IS_SENSITIVE`，複製的密碼仍以明文顯示在鍵盤上方；旗標本身已確認設上（見 8.1）。Android 文件只保證旗標影響 Android 13 以上的系統複製預覽。  
- 自動填入詢問畫面的連點（2026-12-11 複審）：0.8 秒的忽略期只涵蓋指紋視窗出現前的空檔。第二下若落在已出現的指紋視窗外側，系統回報使用者取消（`ERROR_USER_CANCELED`＝10），流程照樣結束；這與「點外側即取消」的設計無法區分，未改，是否發生取決於機型的視窗動畫，沒有在實機重現。介面測試的連點那一步依賴 800 毫秒的時間差，CI 負載極高時可能誤判失敗，不會誤判通過。`copySecret` 在寫入已開始後等待沒有上限，只在主執行緒卡住（App 已無回應）時才會發生。  
- 自動填入後續實測方案見 `docs/autofill-followup-plan.md`（2026-12-30 規劃，ADB 優先，未實測，需裝置位址與指紋配合）。  

## 10. 開發與測試方式

在對話介面的容器內工作時，`bash_tool` 網路停用，不可安裝套件；有 `node`、Python `cryptography`、Playwright（Chromium），沒有 Kotlin 編譯器與 Android 工具，原生部分只能在使用者機器驗證。Ubuntu 與 macOS 主機都可直接建置並以 adb 實機測試（2026-12-11 的實機測試由 macOS 主機以無線偵錯進行）。  

- 語法檢查：抽出 `<script>` 內容存成 JS 檔，以 `node --check` 檢查。  
- 自動化測試已納入倉庫（2026-12-11）：  
  - `npm test` 等於 `node --test "tests/*.test.cjs"`（`node --test tests/` 在 Node 24 會把目錄當成模組載入而失敗，新測試檔必須命名為 `*.test.cjs`），共 14 項：`crypto.test.cjs` 7 項、`i18n.test.cjs` 2 項、`record-id.test.cjs` 2 項、`browser-extension.test.cjs` 3 項。  
  - 介面測試 `tests/ui/run.mjs`（`npm run test:ui`）共 28 項（0.5.0），以 `addInitScript` 注入假的 `window.__TAURI__`，其中 `vault_write` 與 `vault_delete` 照 Rust 的契約模擬。需要環境變數 `PLAYWRIGHT_CORE` 指向倉庫以外安裝的 playwright-core（1.66.0），Chrome 取 `CHROME_PATH`，預設 `/usr/bin/google-chrome`；macOS 主機為 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`，playwright-core 2026-12-11 裝在 Claude Code 的 session 暫存目錄，重開機後要重裝。介面語言預設跟隨 `navigator.language`（`autoLang`），CI 的 runner 是英文語系，中文斷言會等不到，所以 context 固定 `locale: "zh-TW"`（測試的假設問題，不是產品缺陷）。context 也固定 Linux 的 userAgent：產品在 userAgent 含 `Macintosh` 或 `Windows NT` 時掛上桌面生物辨識 shim，啟動時會呼叫假 IPC 沒有模擬的指令，在 macOS 主機上第一步就逾時（2026-12-11 修正）。第一個失敗就結束；整支腳本總時限 240 秒；在 GitHub Actions 上每個失敗另輸出 `::error` 註記；結尾統計行為「N 通過，M 失敗，已執行 K 項」。介面測試已在 CI 通過。2026-12-04 的 29 項流程腳本在本機已找不到，這支是重寫的。  
  - 2026-12-11 起介面測試以 `page.route` 把頁面放在 `http://tauri.localhost/index.html`，並照 Tauri 的做法送出 `tauri.conf.json` 的 CSP（內嵌 `<script>` 加 SHA-256 雜湊、`<style>` 加 nonce）；頁面的 `securitypolicyviolation` 會記成 console error，最後一步「全程無錯誤」因此失敗。第一步確認行內 `style` 確實被擋。設定檔種子改由網址 `?seed=` 帶入（`reboot()`），不經 sessionStorage：CI 曾偶發一次「.damaged 不是舊主檔」，症狀與重新載入後種子未載入相符（未證實）。自動填入另開 context，以假的 `PwAF` 涵蓋 B1 的四種情況；沒有 `PwBio` 時頁面一律改為完整畫面，所以「就地模式恰有一筆符合」以解鎖前把 `afq` 加回 body 模擬。拿掉 `afList` 的信任條件或 http 條件、拿掉 CSP 的 `worker-src blob:`（當時還沒有 `child-src blob:`），對應的測試都會失敗（2026-12-11 已試）。審查後加的兩步（取不到 scheme、詢問畫面連點）在撤銷對應的修正時各自失敗，`BrowserTrustTest` 在拿掉網域條件時失敗（同日已試）。限制：CSP 那一步驗證的是測試照 Tauri 做法自己注入的標頭，不是 Tauri 實際送出的；假的 `PwAF.trusted()` 不看套件名稱與簽章，原生端的比對靠 `BrowserTrustTest`。  
  - Rust：在 `src-tauri` 執行 `cargo test --lib -j 2`。  
  - Android JUnit：在 `src-tauri/gen/android` 執行 `./gradlew --no-daemon --max-workers=2 -Dorg.gradle.jvmargs=-Xmx1536m -Pkotlin.compiler.execution.strategy=in-process :app:testUniversalDebugUnitTest`；2026-12-11 實測單元測試任務不會觸發 Rust 建置。Gradle 需要 `tauri android build` 產生的三個未納入版控的檔案（`tauri.settings.gradle`、`app/tauri.build.gradle.kts`、`app/tauri.properties`）才能單獨執行。Ubuntu 主機只有 7 GB 記憶體，`cargo` 與 Gradle 不可同時執行。  
- 介面測試的做法：Playwright 以 `add_init_script` 在載入前注入假的 `window.__TAURI__`（記憶體檔案系統）、`window.PwBio`、`window.PwAF`，再以 `file://` 開啟 `index.html`，逐項操作並檢查 `pageerror`。測試用 PWV2（PBKDF2 由瀏覽器原生執行），PWV3 每次約 1.7 秒。  
- 用 `cut -c` 截斷含中文的輸出會產生無效 UTF-8，改用 Python 截取。  
- Ubuntu 主機沒有 Playwright 內建的 Chromium，但有 `google-chrome`：在倉庫以外的目錄 `npm install playwright-core`，`chromium.launch` 的 `executablePath` 指向 `/usr/bin/google-chrome` 即可做介面測試。  
- 在瀏覽器測試 Android 儲存彈窗時，注入 `window.PwSave`（設定檔清單、設定、密文讀取與替換）與 `window.WebsiteSave`（`ready`、`pending`、`claim`、登入資料與結束訊息）。Android 填入畫面使用另一個唯讀的 `PwAF` 橋接。
- adb 實機測試：`uiautomator dump` 可讀 WebView 內的元素與 `id`（剛切換畫面時常為空或失敗，先刪舊檔再讀，避免拿到過期座標）；`adb reverse` 加本機 http server，以 `localhost` 與 `127.0.0.1` 當兩個網域測比對；Chrome 分頁格線上方的搜尋框會蓋住第一列的關閉鈕。SM-A1760 上 `adb shell input text` 打進 Chrome 欄位常掉字（`argotest` 變成 `argote` 或 `arg`），測試不要依賴輸入內容，或輸入後讀回確認。三星的指紋視窗是視窗 `BiometricPromptRoot`（套件 `com.samsung.android.biometrics.app.setting`），顯示時為 `mCurrentFocus`，`uiautomator dump` 讀得到標題（`id/title`）與取消鈕（`id/button_negative`）；系統儲存提示的按鈕是 `android:id/autofill_save_yes`。  
- 互通測試：取 `/*A2*/…/*A2END*/` 與 `/*CORE*/…/*COREEND*/` 合併成一個 JS，開頭加 `globalThis.crypto??=require('crypto').webcrypto;`，與 Python 產生的檔案互相讀寫。  

## 11. Git

- 倉庫 `HaveLightII/ArgoVault`，遠端為 SSH，`main` 已推送。`src-tauri/gen/android`、`src-tauri/icons`、`app-icon.png`、兩個 lock 檔納入版控；絕不納入金鑰（`*.jks`、`*.keystore`、`keystore.properties`）、`*.apk`、`*.dmg`、`README.pdf`、`node_modules`、`src-tauri/target`、vault 資料（`*.bin`、`*.sha256`、`*.bak`、`*.tmp`），規則在根目錄 `.gitignore`；根目錄的空資料夾 `.agents`、`.aws`、`.codex` 也列入其中（來源未能確認，只知道同一台主機的另一個倉庫也有同樣三個、在同一分鐘建立的空資料夾，推測是某個工具建立的）。  
- `src-tauri/gen/android/app/src/main/assets/argovault-af.html` 是 `syncAutofillAsset` 每次建置從 `src/index.html` 複製的產物，已列入 `.gitignore`，不納入版控。  
- 提交前檢查：`git ls-files | grep -E '\.(bin|jks|keystore|apk|dmg|sha256)$'` 不應有輸出。  
- 發佈：標籤為版本號本身（附註標籤，訊息 `ArgoVault <版本>`），Release 標題同訊息。推送標籤會觸發 `release.yml` 建置三個平台的桌面安裝檔（見第 7 節），它不會自動建立 Release，所以推送後隨即建立 Release，`publish` 才有地方上傳。Ubuntu 主機的 `gh` 裝在 `~/.local/bin`（2026-12-04 安裝並登入），macOS 主機的 `gh` 也已登入（0.4.0 與 0.5.0 由它發行），以 `gh release create <版本> <附件…> --verify-tag --title … --notes-file …` 建立；附件沿用檔名 `app-universal-release-aligned-debugSigned.apk`、`ArgoVault_<版本>_amd64.deb` 與 `ArgoVault_<版本>_aarch64.dmg`。  
- 發佈前改版本號：`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`、`package.json` 與兩個 lock 檔，改完執行 `node scripts/check-versions.mjs <版本>` 確認一致。Android 版本碼由 Tauri 依版本號產生（0.2.0 為 2000，0.3.7 為 3007）。同步 README 開頭的下載說明，並新增兩個語系的 `fastlane/metadata/android/<語系>/changelogs/<版本碼>.txt`。  
- 發佈 APK 前以 `apksigner verify --print-certs` 確認簽署憑證與前一版相同（憑證摘要 `1e08a903…187b5953`），才能覆蓋升級。Release 正文寫入「版本碼 <數字>」與附件的 SHA-256；發佈後下載附件核對雜湊。  
- `README.pdf` 不納入版控（已列入 `.gitignore`，歷史版本佔 pack 的比例大）：發佈時以 `mdtopdf README.md` 重新產生（`~/.local/bin/mdtopdf`，pandoc 加 xelatex），附在 GitHub Release。README 開頭的 shields.io 徽章是 SVG，需要 `rsvg-convert`（套件 `librsvg2-bin`，Ubuntu 主機已安裝；macOS 主機是否已有未確認），否則 LaTeX 以 `Package svg Error` 失敗。0.4.0 與 0.5.0 依「只附 APK」的決定沒有附 `README.pdf`，0.5.0 補上桌面安裝檔時也沒有補。  
- `sudo` 須在一般終端機執行：Claude Code 的 `!` 沒有終端機，會以 `A terminal is required to authenticate` 失敗。  

### F-Droid 送審與更新

首版沿用 Android 套件 `com.havelight.pypasswords`，架構為 arm64-v8a。建置設定與送審說明已於 2026-12-11 更新為 0.3.7（3007），固定在 `0.3.7` 標籤所指的提交 `e6f543f`。該標籤已包含 `fastlane/metadata/android/` 的英文、繁體中文商店資料、圖示與兩個語系的 `3007.txt`，不必再指向標籤之後的提交。0.3.6 [送件時的建置設定](https://github.com/HaveLightII/ArgoVault/blob/704d37a36f9158eac9aa7e7eaae0abdbc0f3fc2d/fdroid/metadata/com.havelight.pypasswords.yml)固定使用提交 `2e537c3`。後續發行請一併帶入 Fastlane 資料，用新版本碼命名兩個語系的更新說明，並在 GitHub Release 正文保留「版本碼 3007」的格式，將數字換成實際 APK 版本碼，供 F-Droid 自動檢查。再送件前，把建置設定的 `versionName`、`versionCode`、`commit`、`CurrentVersion`、`CurrentVersionCode` 與送審說明改成當時的最新發行版。

2026-12-09 16:47（台灣時間），F-Droid 維護者關閉 0.3.6 收錄申請 !61406，指出來源倉庫缺少 Fastlane 資料，且依收錄政策 Quality Control 第 6 點，專案尚未達到收錄條件。送件時，商店資料只在 GitHub 的 `fdroid-submission` 分支，預設分支 `main` 與 `0.3.6` 標籤均未包含。當時的[送審說明](https://github.com/HaveLightII/ArgoVault/blob/704d37a36f9158eac9aa7e7eaae0abdbc0f3fc2d/fdroid/merge-request.md)記錄了 0.3.6 的送件內容。`main` 上的[建置設定](fdroid/metadata/com.havelight.pypasswords.yml)與[送審說明](fdroid/merge-request.md)已更新為 0.3.7。[維護者回覆](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/61406#note_4434594936)

0.3.6 申請的 `fdroid lint`、`fdroid checkupdates` 與 `fdroid scanner` 已在本機通過。GitLab 因送件帳號未完成 CI 身分驗證，將 fork 的 pipeline 標為失敗，該次執行建立了 0 個工作。關案前 F-Droid 未啟動官方 APK 建置。[Pipeline 紀錄](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/61406/pipelines)

2026-12-11 更新為 0.3.7 後，在 Ubuntu 主機以 fdroidserver 2.4.6 重跑（`uv tool install fdroidserver`，執行檔 `~/.local/bin/fdroid`）：`fdroid lint` 無訊息；`fdroid rewritemeta --list` 無輸出；`fdroid checkupdates` 查詢 GitHub API `releases/latest` 後回報 up to date；`fdroid scanner` 取出 `e6f543f` 掃描 0.3.7，未回報問題。原本 `output`、寫出 `gradlew` 的 `printf` 與 `UpdateCheckData` 三處折行帶有行尾空白，`fdroid lint` 會提示 trailing spaces，已依 `fdroid rewritemeta` 的輸出改為單行，內容不變。

檢查在倉庫以外的暫存目錄進行：放入 `metadata/com.havelight.pypasswords.yml`，以及從 fdroiddata 取得的 `.yamllint` 與 `config/categories.yml`。後者須刪去各分類的 `icon` 欄位，否則 `fdroid lint` 會因找不到圖示檔而中止。

0.3.6 到 0.3.7 之間 `Cargo.lock` 與 `package-lock.json` 只改了版本號，工具鏈設定（Rust 1.97.1、tauri-cli 2.12.2、NDK 27.2.12479018）因此沿用。這份建置設定仍未實際建出 APK。再送件前，對當時的版本重跑上述檢查。

2026-12-09 已將 Fastlane 提交 `2e537c3` 推到 GitHub 的 `main`，並核對遠端共有 9 個商店檔案。`0.3.7` 標籤已包含這些檔案與兩個語系的 `3007.txt`，共 11 個（2026-12-11 以 `git ls-tree` 核對）。之後每次發行，同樣確認送審標籤包含當版的更新說明。[主分支商店資料](https://github.com/HaveLightII/ArgoVault/tree/main/fastlane/metadata/android)

F-Droid 原則上要求至少三個月持續公開開發，已有使用者或作者維護其他 F-Droid App 可適用例外。這次申請已附 31 次 APK 下載紀錄，維護者仍引用第 6 點。若從此 GitHub 倉庫建立日 2026-11-11 起持續公開開發，2027-02-11 滿三個月，可屆時用當時的最新發行版再申請。送審說明已於 2026-12-11 改為陳述滿三個月的日期並附上前次申請的連結，不再請求例外，因為前次附上下載紀錄後維護者仍引用第 6 點；下載紀錄更新為當日 GitHub 回報的 11 個發行版、34 次 APK 下載，再送件前須重新查詢。[收錄政策](https://f-droid.org/en/docs/Inclusion_Policy/#quality-control) · [GitHub 倉庫紀錄](https://api.github.com/repos/HaveLightII/ArgoVault)

建置設定讓 F-Droid 簽署從原始碼建出的 APK。現有 GitHub 版使用不同的測試金鑰；若日後要改裝 F-Droid 版，須先將**每個設定檔**的加密備份匯出到 App 以外的位置、確認備份可讀且記得主碼，再解除安裝並匯回。

## 12. 交接時附上的檔案與快照指令

必附：`HANDOFF.md`、`src/index.html`（單一前端來源）。做 Android 或 Tauri 相關工作時加附 6.1 表內的檔案，以及 `tauri.conf.json`、`capabilities/default.json`、`Cargo.toml`、`build.rs`、`Info.plist`、`lib.rs`、`nav.rs`、`sync.rs`、`vault.rs`、`instance.rs`、`main.rs`、`src/browser/`、`macos/bio.swift`、`package.json`；改介面或自動填入時加附 `tests/`；做桌面瀏覽器儲存時加附 `browser-extension/`；改文件時加附 `README.md`。不要附 `target/`、`node_modules/`、建置輸出、圖示、lock 檔、`.git`。  

完整快照（工作目錄的現況，含未提交修改）：  

```
cd ~/gits/ArgoVault
a=src-tauri/gen/android/app
k=$a/src/main/java/com/havelight/pypasswords
tar -czf ~/ArgoVault_snapshot_$(date +%Y%m%d).tar.gz HANDOFF.md README.md package.json src/index.html browser-extension/ src-tauri/src/browser/ src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/build.rs src-tauri/Info.plist src-tauri/capabilities/default.json src-tauri/src/lib.rs src-tauri/src/nav.rs src-tauri/src/sync.rs src-tauri/src/vault.rs src-tauri/src/instance.rs src-tauri/src/main.rs src-tauri/macos/bio.swift $a/build.gradle.kts $a/proguard-rules.pro $a/src/main/AndroidManifest.xml $a/src/main/res/xml/autofill_service.xml $a/src/main/res/xml/data_extraction_rules.xml $a/src/main/res/values/strings.xml $k/MainActivity.kt $k/PwBio.kt $k/ArgoAutofillService.kt $k/WebsiteSave.kt $k/AutofillSaveActivity.kt $k/VaultFiles.kt $k/AutofillAuthActivity.kt $a/src/main/res/values/themes.xml $a/src/main/res/layout/autofill_item.xml $a/src/test/java/com/havelight/pypasswords/VaultFilesTest.kt $a/src/test/java/com/havelight/pypasswords/BrowserTrustTest.kt tests/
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

## 13. 發行紀錄

各版的完整說明與附件雜湊在 GitHub Release，逐筆變更見 `git log`。附件欄為 2026-12-11 各 Release 實際附上的檔案。  

| 版本 | 發行日 | 標籤提交 | 附件 | 主要變更 |
| --- | --- | --- | --- | --- |
| 0.1.0 | 2026-11-13 | `0cf00bc` | APK、`.dmg`、`.deb` | 首個發行版 |
| 0.1.1 | 2026-11-14 | `f4d58ee` | APK、`.dmg`、`.deb`、`.exe`、`.msi` | macOS Touch ID 解鎖；清單頁按返回鍵改為只鎖定 |
| 0.2.0 | 2026-11-15 | `6bcac13` | APK、`.dmg`、`.deb` | 裝置對裝置同步；Windows Hello 解鎖；備份檔名改為 `argovault-<設定檔>-<日期>.bin` |
| 0.3.0 | 2026-11-19 | `4dfb4a8` | APK、`.dmg`、`.exe`、`.msi` | Android 與桌面 Chrome／Edge 的網站密碼儲存提示 |
| 0.3.1 | 2026-11-21 | `50bbb81` | APK、`.dmg`、`.deb`、`.exe`、`.msi` | 搜尋同時比對帳戶類型 |
| 0.3.2 | 2026-11-23 | `a4c9b0f` | APK | 非瀏覽器 App 的自動填入與儲存 |
| 0.3.3 | 2026-12-04 | `83b4fca` | APK、`.deb` | Android 以生物辨識為預設解鎖；就地自動填入；記住上次使用的設定檔 |
| 0.3.4 | 2026-12-05 | `f05627a` | APK、`.deb` | 儲存登入密碼對話框以生物辨識為預設；自動填入清單顯示帳戶類型 |
| 0.3.5 | 2026-12-08 | `2cc4a8b` | APK、`.deb` | Android 改在來源畫面上的彈窗儲存密碼 |
| 0.3.6 | 2026-12-09 | `2280904` | APK、`.dmg`、`.deb`、`.exe`、`.msi` | Android 只有密碼欄時只填入密碼 |
| 0.3.7 | 2026-12-10 | `e6f543f` | APK | 放寬 Android 自動填入的帳號欄辨識 |
| 0.4.0 | 2026-12-11 | `cdbf699` | APK | 關閉 Android 備份與裝置移轉；寫入確認落盤並同步目錄；主檔與備份都損毀時改名保留；新安裝預設禁止截圖；同步分享端 5 秒期限；收斂外掛與權限 |
| 0.5.0 | 2026-12-11 | `fb3113e` | APK；發行後補上 `.dmg`、`.deb` | 網站自動填入先確認瀏覽器，設定頁可清除信任；非 https 網站一律顯示清單；複製的密碼標記為敏感；主 WebView 加 CSP 與導覽攔截 |
| 0.6.0 | 2026-12-19 | `f1d35a8` | APK、`.dmg`、`.deb`、`.exe`、`.msi` | 桌面 Chrome／Edge 自動填入與中斷連接；Android 多連結；損毀檔救援；備份提醒；CSV 預覽；專屬登入帳號與多網址 |
| 0.6.1 | 2026-12-20 | `64670be` | APK、`.dmg`、`.deb`、`.exe`、`.msi` | 修正桌面自動填入序列化失效、Linux 深色下拉選單白底白字、損毀保留檔刪除提示與密碼遮罩溢出 |
| 0.6.2 | 2026-12-20 | `fd59c57` | APK、`.dmg`、`.deb`、`.exe`、`.msi` | 修正 Android 背景鎖定失效（時間戳記判定，背景時間照算） |
| 0.6.3 | 2026-12-21 | `2f253ce` | APK、`.dmg`、`.deb`、`.exe`、`.msi` | 自動填入浮動視窗可切換密碼庫；清單分已綁定／未綁定兩區並可搜尋 |
| 0.6.4 | 2026-12-21 | `cdc030f` | APK、`.dmg`、`.deb`、`.exe`、`.msi` | 自動填入全程浮動選單，不跳主 App 畫面；預設上次選擇的密碼庫 |

## 0.6.0 桌面完整化（2026-12-19 發行）

- 規劃與驗收見 `docs/plan-0.6.0.md`。標籤 `0.6.0` 指向 `f1d35a8ea23a5dce03f398fcb906c8680c038d87`，GitHub Release 已發布且為 Latest；`release.yml` run 50501142274 成功，桌面四個資產已上傳。APK 版本碼 6000，SHA-256 `ebeec0c65ebd5d4355d685c8f14480c51d7f760a456ef3265fb9e67d8d1ecea0`；各資產雜湊見 Release 說明。F-Droid metadata 已更新為 0.6.0 與標籤 commit。  
- 紀錄新增選填 `username` 與 `urls`；`url` 維持第一個網址的相容鏡像。`loginUser` 優先使用 `username`，舊紀錄才依 `cfg.afUser` 備援。詳情與編輯頁可查看、新增與移除多個網站及 App 連結，備註逐筆編輯，搜尋包含 `name` 與 `username`。  
- 桌面瀏覽器模組擴至 Linux；擴充功能 1.1.0 只能在使用者於已啟用 HTTPS 網站主動觸發時提出 fill 請求，擴充功能不取得紀錄清單。App 內解鎖後只列符合紀錄，選定後一次性回傳該筆帳密，請求 90 秒失效並綁定 HTTPS 來源；填入前擴充功能再次核對分頁、來源與授權，不自動送出。設定頁顯示連接狀態，可中斷連接並清除 Native Messaging 註冊與擴充功能資料夾；瀏覽器內已載入的擴充功能仍須使用者移除。  
- Android 自動填入手動展開全部紀錄並選取未符合者時才詢問連結。網站僅在瀏覽器已信任且為 https 時提供連結；未信任、http 或無法確認加密時只允許本次填入。App 以 pkg 加 cert 連結，簽章不符時警告並保留舊簽章連結。寫入經 `PwAF.beginWrite` 一次性授權綁定設定檔與密文 SHA-256，再走 `VaultFiles.change`；失敗仍填入並以原生 toast 提示。  
- `.bin.damaged` 在主畫面偵測並提供匯出、救援為新設定檔與刪除；救援不得覆蓋現有設定檔，刪除經名稱確認、PIN 與損毀檔 SHA-256 核對。備份提醒設定為關閉、7、30、90 天，只記錄成功匯出時間。CSV 支援中文、Chrome、Bitwarden 與英文通用欄位，先預覽並預設略過重複與衝突，TOTP 等不支援欄位不保存。  
- Node 測試需求為 Node.js 24 以上，因測試使用 `crypto.argon2Sync`。Windows、macOS 與 Linux 桌面瀏覽器填入、Android 連結流程仍須實機驗證，見規劃文件未驗證清單。  

## 0.6.1 修正（2026-12-20 發行）

- Linux 實機測試（Ubuntu 26.04、GNOME Wayland、Release `.deb` 0.6.0、隔離設定檔 `LinuxTest060`，既有設定檔未動）通過：啟動與單一實例（第二實例喚起既有視窗）、解鎖與重新解鎖、紀錄建立／編輯／搜尋／複製／刪除、多網址與備註逐筆編輯、Chrome 連接與中斷／重新連接（Chrome、Edge、Chromium 三處 Native Messaging manifest 與擴充功能資料夾的清除及重建經後端核對）、逐站啟停、擴充功能儲存、非標準表單拒絕、備份匯出（`.sha256` 一致）與匯入、CSV 預覽（新增 1、重複 1、衝突 1）、`.bin.damaged` 救援為新設定檔與保留檔刪除。損毀檔清單只在 App 啟動或重新整理設定檔時載入，執行中放入的保留檔須重開 App 才顯示。  
- 缺陷一（嚴重）：`browser-extension/fill.js` 以物件方法簡寫定義 `page`，Chrome `scripting.executeScript` 序列化注入時回傳 `null`，桌面自動填入失效；只改已安裝副本為函數表示式後填入與送出登入成功。0.6.1 改為函數表示式，擴充功能版本 1.1.1，擴充功能測試改走 `toString` 序列化路徑。`popup.js` 另一個 `executeScript` 是注入 `content.js` 檔案，無同類問題。Windows、macOS Chrome／Edge 理論上同受影響，未實機驗證。  
- 缺陷二：Linux 深色模式未宣告 `color-scheme`，WebKitGTK 原生下拉選單白底白字；0.6.1 依 `prefers-color-scheme` 宣告 `color-scheme: light`／`dark`，並明定 `select`、`option` 背景與文字色。擴充功能 `ui.css` 原已宣告 `color-scheme: light dark`，無同類問題。  
- 缺陷三：刪除損毀保留檔的提示顯示完整檔名卻只接受設定檔名稱；0.6.1 明寫設定檔名稱，並同時接受完整檔名，中英同步，介面測試改以完整檔名刪除。  
- 缺陷四：紀錄詳情密碼圓點溢出密碼框；0.6.1 以 `overflow: hidden`、縮小遮罩字距與 `dd` 的 `min-width: 0` 修正，介面測試新增深色模式與遮罩溢出檢查。  
- 版號更新至 0.6.1（Android 版本碼 6001，Fastlane 兩語系 `6001.txt`，擴充功能 1.1.1）。標籤 `0.6.1` 指向 `64670be9b5357b13879855f77eaa7e8e60442297`，GitHub Release 已發布且為 Latest；`release.yml` run 50549597579 成功。APK 由標籤提交重建，arm64-v8a、版本碼 6001，zipalign 與 apksigner v2／v3 通過，簽署憑證 SHA-256 `1e08a903aef9c3a721510b64ec764d01d3d094eb954161b62544ea8f187b5953` 與前版相同，APK SHA-256 `84442c4af108d9d43a56817bbd9b14a24cc1281b0b98f12fa49e282333899c74`；五個資產已下載核對大小與 SHA-256 與 GitHub digest 一致，各資產雜湊見 Release 說明。F-Droid metadata 已更新為 0.6.1（6001）與標籤 commit。`0.6.0` 標籤未移動。0.6.1 未實機安裝驗證；Windows、macOS 瀏覽器連接與填入、Android 多連結流程與覆蓋升級仍未實機驗證。測試設定檔 `LinuxTest060`、`RescuedTest060`、`ImportedTest060` 保留未清理。  

## 0.6.2 背景鎖定修正（2026-12-20 發行）

- 缺陷：SM-T500（Android 12）實測 0.6.1，設定「切到背景後鎖定」1 分鐘，解鎖狀態按 Home 等待 70 秒與 77 秒各一次，回到 App 仍為解鎖狀態，兩次重現。根因是前端只以 `visibilitychange` 隱藏時的 `setTimeout` 計時、回前景即 `clearTimeout`；Android WebView 在背景暫停計時器，鎖定永不觸發。閒置自動鎖定與密碼顯示倒數同樣只靠計時器。
- 修正：隱藏時記錄 `hiddenAt`、最後活動記錄 `lastAct`、密碼顯示記錄 `revUntil`、編輯記錄 `edUntil`，回前景（`visibilitychange`、`focus`、`pageshow`）與活動事件以時間戳記比對，逾時即鎖定或隱藏；計時器保留為前景輔助。編輯中離開不鎖庫的既有行為不變，編輯逾時取消後才開始計算背景鎖定。介面測試新增時間戳記判定一項（背景 30 秒不鎖、61 秒鎖定、閒置逾時鎖定、密碼逾時只隱藏），共 39 項通過；`npm test` 19 項通過（Node 24）。
- 版號更新至 0.6.2（Android 版本碼 6002，Fastlane 兩語系 `6002.txt`）。APK 由本機建置，arm64-v8a，7,442,899 bytes，SHA-256 `8d3519ad4ff79485502a9d7ab31919135a21863b5f82f006ba5cde9297de6bc0`，zipalign 與 apksigner v2／v3 通過，簽署憑證與前版相同。標籤 `0.6.2` 指向 `fd59c577ac3765284ac9bd7b4593c9fbec8c5a22`，GitHub Release 已發布且為 Latest；`release.yml` run 50557954754 三個桌面建置成功，publish 於 Release 建立後重跑成功。五個資產已下載核對大小與 SHA-256 與 GitHub digest 一致，各資產雜湊見 Release 說明。F-Droid metadata 已更新為 0.6.2（6002）與標籤 commit。`0.6.1` 標籤未移動。
- SM-T500 複測（覆蓋安裝 0.6.2，隔離測試設定檔 `AndroidTest062`，既有設定檔未開啟）：短暫背景 10 秒不鎖定；背景 70 秒回前景已鎖定；閒置設定 1 分鐘、前景等待約 68 秒已鎖定（測後還原 5 分鐘）；密碼顯示 30 秒後自動隱藏；解鎖與清單正常。結束時裝置停在鎖定畫面，測試設定檔保留。  
- Android 手動實測（2026-12-20，使用者操作 SM-T500，Android 12，隔離測試設定檔 `AndroidTestManual` 假資料，既有設定檔未開啟）：系統設定啟用 ArgoVault 自動填入服務成功；ArgoVault 鎖定狀態下於 Chrome 開啟 github.com/login，點帳號欄位出現提示，解鎖測試設定檔選「GitHub測試」紀錄，帳號與密碼填入成功，未送出登入；於 Chrome 開啟 gitlab.com/users/sign_in（未符合網站），手動展開全部紀錄選同一筆，出現連結詢問，確認連結後填入成功，未送出；重新整理 GitLab 登入頁，該紀錄直接出現在符合清單，連結保存確認。先前未驗證的 Android 自動填入實際填入與多連結流程至此驗證通過。生物驗證已於 2026-12-20 由使用者確認驗證通過（裝置與細節未提供）；Windows、macOS 瀏覽器實際連接與填入仍未驗證。  

## 0.6.3 自動填入浮動視窗改善（2026-12-21 發行）

- 自動填入清單（`#afp`）頂部顯示目前密碼庫（`#afProf`），旁有「切換密碼庫」選單（`#afProfSel`，列出全部設定檔）。切換時先 `afClear()` 清除目前設定檔的解鎖狀態、紀錄清單與搜尋字串，再回解鎖頁並預選新設定檔，以其主碼或生物辨識解鎖；就地模式下解鎖頁以浮動卡片呈現（`body.afGate`），點卡片外空白仍取消。不必先回主 App 切換，也不會跨庫顯示前一設定檔的紀錄。
- 清單改為分區呈現：頂部搜尋框（`#afQ`）即時過濾，下方分「符合此來源」與「其他紀錄（未綁定此來源）」兩區，未綁定紀錄直接可見，不再需要「顯示所有紀錄」展開（該按鈕已移除）。搜尋依紀錄名稱、帳戶類型、登入帳號、連結帳戶、姓名、網址與已連結 App 套件／名稱比對，空白分詞且每詞都要命中（`recordSearchText`、`afGroups`，在 `/*CORE*/` 區段）；區內依紀錄名稱、登入帳號排序。選取未綁定紀錄維持既有連結詢問流程（信任 https 或 App 才提供連結，否則只填入）。
- 測試：`npm test` 22 項通過（Node 24，新增 `tests/autofill-list.test.cjs` 涵蓋分區、排序與搜尋）；介面測試 40 項通過（新增分區、搜尋與浮動視窗切換密碼庫一項，假 `PwAF` 提供兩個設定檔）；`node scripts/check-versions.mjs 0.6.3` 通過。
- 版號更新至 0.6.3（Android 版本碼 6003，Fastlane 兩語系 `6003.txt`）。APK 本機建置 arm64-v8a，7,442,899 bytes，SHA-256 `064c4b9f94e2a6ab89405a020baf87d059fca95d4817ae1e3fee9d5dd9cd4704`，uber-apk-signer zipalign 與 v2／v3 通過，`apksigner verify` 通過，簽署憑證 SHA-256 `1e08a903aef9c3a721510b64ec764d01d3d094eb954161b62544ea8f187b5953` 與前版相同。標籤 `0.6.3` 指向 `2f253ce8bfea7d7f9e5dd1fd7f2e182bc0bef1c3`，GitHub Release 已發布且為 Latest；`release.yml` run 50697606144 三個桌面建置與 publish 全部成功。五個資產已下載核對大小與 SHA-256 與 GitHub digest 一致，各資產雜湊見 Release 說明。F-Droid metadata 已更新為 0.6.3（6003）與標籤 commit。`0.6.2` 標籤未移動。Windows、macOS 瀏覽器實際連接與填入仍未驗證。
- Android 實機驗證（2026-12-21，SM-A1760，Android 17，adb 無線連接，隔離測試設定檔 `AdbTest063A`、`AdbTest063B` 假資料，既有設定檔未開啟）：APK 雜湊核對後覆蓋安裝成功（安裝前後皆 0.6.3／版本碼 6003），系統自動填入服務原即為 ArgoVault，未變更。Chrome 開啟 gitlab.com 登入頁（GitHub 已登入故改用 GitLab），鎖定狀態下點帳號欄位叫出浮動視窗，解鎖 B 庫後清單顯示目前密碼庫、切換選單、搜尋框與「其他紀錄（未綁定此來源）」區；切換至 A 庫回解鎖頁預選 A，解鎖後僅顯示 A 庫紀錄，搜尋 B 庫關鍵字找不到紀錄（無跨庫洩漏）；切回 B 庫解鎖後搜尋命中未綁定紀錄，選取出現連結詢問，確認連結並填入帳號與密碼，未送出登入；新增第二筆未綁定紀錄後重開浮動視窗，「符合此來源」與「其他紀錄（未綁定此來源）」兩區同時顯示，先前連結的紀錄已在符合區。測試設定檔保留於裝置，結束時停在鎖定畫面；解鎖頁預選設定檔因此改為 `AdbTest063B`。浮動視窗切換密碼庫與搜尋未綁定紀錄至此實機驗證通過。

## 0.6.4 自動填入全程浮動選單（2026-12-21 發行）

- 使用者要求：不要跳到 ArgoVault App 畫面，直接在浮動選單上選，且預設用上次選擇的密碼庫。根因有三：一、前端 `afShow()` 在需要主碼或失敗時（沒有註冊生物辨識、按「改用主碼」、主碼錯誤、錯誤）移除 `body.afq` 並呼叫 `PwAF.opaque()`，還原成完整主 App 畫面，只有就地生物辨識路徑留在原畫面；二、`AutofillAuthActivity` 未設 `excludeFromRecents` 與 `taskAffinity=""`（儲存彈窗有），與主 App 共用工作並進最近使用清單；三、自動填入畫面只讀 `cfg.last` 不寫入（解鎖分支在 `cfgLast` 前返回、切換密碼庫未記錄，且 `cfgSave` 在該畫面只會寫到不同來源的 `localStorage`），所以在浮動選單切換的密碼庫下次不預選。
- 實作（最小改動，不重寫前端）：`afShow()` 改為顯示浮動解鎖卡片（`body.afq.afGate`，已有清單／詢問卡片時不動），`afq` 全程不移除，早期 `error` 保險同步改為顯示卡片，移除 `PwAF.opaque()`；解鎖卡片加取消鈕（`#afGateNo`，僅自動填入模式顯示，點卡片外空白與返回鍵照舊取消）。`afAutoFill` 只在未顯示解鎖卡片的就地生物辨識路徑允許恰有一筆符合時直接填入，顯示過解鎖卡片後一律顯示清單選取。`AutofillAuthActivity` 補 `excludeFromRecents` 與 `taskAffinity=""`。上次選擇的密碼庫共用 `settings.json` 的 `cfg.last`：新增 `PwAF.remember(name)`（驗證設定檔存在、只改 `last`、暫存檔 fsync 後改名、設定損毀不寫入），前端在切換密碼庫、解鎖卡片改選與解鎖成功時呼叫；預選邏輯抽為 `/*CORE*/` 的 `pickProfile`（上次選擇優先，已刪除或無紀錄時退回目前選取或排序第一個）。0.6.3 的切換密碼庫、已綁定／未綁定分區、搜尋與連結詢問不變，切換時照舊 `afClear()` 清除前一庫解鎖狀態。
- 測試：`npm test` 24 項通過（Node 24，新增 `pickProfile` 預選與退回 2 項）；介面測試 41 項通過（新增全程浮動卡片、預選上次選擇、切換記住與取消一項，假 `PwAF` 提供 `settings` 的 `last` 與 `remember` 記錄，並斷言不曾呼叫 `opaque`）；Android JUnit 20 項通過（`BrowserTrustTest` 5、`VaultFilesTest` 15）；`node scripts/check-versions.mjs 0.6.4` 通過。
- 版號更新至 0.6.4（Android 版本碼 6004，Fastlane 兩語系 `6004.txt`）。APK 本機建置 arm64-v8a，7,442,899 bytes，SHA-256 `f203931f6274cddd41ac4eb3746e5d10c3c19e3ac5efdfd12ce59a193cc9042d`，uber-apk-signer zipalign 與 v2／v3 通過，`apksigner verify` 通過，簽署憑證 SHA-256 `1e08a903aef9c3a721510b64ec764d01d3d094eb954161b62544ea8f187b5953` 與前版相同。標籤 `0.6.4` 指向 `cdc030fbd46c2fef52cdb996a973d830a11bc1fa`，GitHub Release 已發布且為 Latest；`release.yml` run 50709821737 三個桌面建置與 publish 全部成功。五個資產已下載核對大小與 SHA-256 與 GitHub digest 一致，各資產雜湊見 Release 說明。F-Droid metadata 已更新為 0.6.4（6004）與標籤 commit。`0.6.3` 標籤未移動。
- Android 實機驗證（2026-12-21，SM-A1760，Android 17，adb 無線連接，隔離測試設定檔 `AdbTest064A`、`AdbTest064B` 假資料，既有設定檔未開啟；063 測試主碼未記錄，故新建 064 測試檔）：APK 覆蓋安裝成功（0.6.3／6003 升至 0.6.4／6004），系統自動填入服務原即為 ArgoVault，未變更。主 App 建立 B 庫後，Chrome GitLab 登入頁叫出浮動選單，UI dump 顯示解鎖卡片置中（bounds 約 `[45,569][1035,1787]`，非全螢幕）、無主標題列與分頁、預選上次選擇的 B 庫；主碼錯誤仍停在浮動卡片。解鎖 B 庫後浮動清單顯示目前密碼庫與「符合此來源」紀錄；切換至 A 庫回浮動解鎖卡片預選 A，解鎖後僅顯示 A 庫「其他紀錄（未綁定此來源）」，搜尋 B 庫關鍵字找不到紀錄（無跨庫洩漏）、搜尋 A 庫關鍵字命中；選取未綁定紀錄出現浮動連結詢問，確認連結並填入帳號與密碼後回到 Chrome，未送出登入。再次叫出浮動選單預選 A 庫；取消後 `am force-stop` 重啟 App 再叫出，仍預選 A 庫。最近使用清單中 ArgoVault 工作只有手動啟動的 `MainActivity`，無 `AutofillAuthActivity`。測試設定檔保留於裝置，結束時停在鎖定畫面，主 App 解鎖頁預選因此改為 `AdbTest064A`。
- 未驗證：生物辨識就地路徑本輪未上實機（064 測試設定檔未註冊生物辨識；介面測試以假橋接模擬，行為與 0.6.3 相同）；Windows、macOS 瀏覽器實際連接與填入仍未驗證。

## 0.6.5 外觀設定與 Edge 說明（2026-12-21 發行）

- 依 Windows 11 實機測試（0.6.1，Edge）結論修改：設定新增「外觀」選項（跟隨系統／淺色／深色，`cfg.theme` 保存於 settings.json，`applyTheme` 以 `data-theme` 覆寫 `prefers-color-scheme`，立即生效）；桌面瀏覽器連接說明補上 Edge 重新連接後重新載入擴充功能顯示未啟用或圖示消失時，重新以「載入解壓縮」選擇所列資料夾（中英同步）。
- 測試：`npm test` 24 項通過（Node 24）；介面測試本機因缺 playwright-core 未跑，CI run 50738105355 成功（含 ui 工作）；`node scripts/check-versions.mjs 0.6.5` 通過。
- 版號更新至 0.6.5（Android 版本碼 6005，Fastlane 兩語系 `6005.txt`）。APK 本機建置 arm64-v8a，7,446,995 bytes，SHA-256 `11e6936b0484a03014cf79d8c01bd348d0d0a0dd4f6f19c2e500e20919ffdd10`，zipalign 與 apksigner 通過，簽署憑證 SHA-256 `1e08a903aef9c3a721510b64ec764d01d3d094eb954161b62544ea8f187b5953` 與前版相同。標籤 `0.6.5` 指向 `47eb98a897fd21ce45bcc7b9871a88fb4b2995eb`，GitHub Release 已發布且為 Latest；`release.yml` run 50738661875 成功。五個資產已下載核對大小與 SHA-256 與 GitHub digest 一致。F-Droid metadata 已更新為 0.6.5（6005）與標籤 commit。`0.6.4` 標籤未移動。
- Linux 實機驗證（2026-12-21，使用者回報）：0.6.5 外觀設定跟隨系統／淺色／深色均符合預期。
- 未驗證：Chrome、單一實例第二次啟動、macOS 瀏覽器連接與填入仍未驗證。

## 0.6.6 圓角圖示與擴充功能圖示（2026-12-21 發行）

- 使用者要求：瀏覽器擴充功能圖示與 App 一樣，整個 App 圖示改為圓滑邊框。原 `app-icon.png` 圖案四周有透明邊（圖案約佔中央 680／1024），裁至圖案後以圓角半徑 18% 遮罩（四角透明）為新圖示，使用者確認預覽後套用。`tauri icon` 重新產生全部平台圖示（桌面 PNG／ICO／ICNS、Windows Square 系列、iOS、Android mipmap）。擴充功能先前未設定圖示，新增 `browser-extension/icons/`（16／32／48／128），manifest 指定 `icons` 與 `action.default_icon`，版本 1.1.2；`install.rs` 安裝清單同步加入圖示檔。Android／iOS 系統會再套圓角遮罩，邊緣可能多裁一點，未實機確認。
- 測試：`npm test` 24 項通過（Node 24，擴充功能版號斷言更新為 1.1.2）；CI run 50815188861 成功；`node scripts/check-versions.mjs 0.6.6` 通過。
- 版號更新至 0.6.6（Android 版本碼 6006，Fastlane 兩語系 `6006.txt`）。APK 本機建置 arm64-v8a，7,991,763 bytes，SHA-256 `169632bc907e5c7798f0ecb33e6c8cf25b695a35636b65efd560971778e0b2f2`，簽署憑證 SHA-256 `1e08a903aef9c3a721510b64ec764d01d3d094eb954161b62544ea8f187b5953` 與前版相同。標籤 `0.6.6` 指向 `65b0ed23c47908e30ecc313f6fb1c5a4038a0dd1`，GitHub Release 已發布且為 Latest；`release.yml` run 50816494801 成功。五個資產已下載核對大小與 SHA-256。F-Droid metadata 已更新為 0.6.6（6006）與標籤 commit。`0.6.5` 標籤未移動。
- 未驗證：新圖示在各平台實際顯示、擴充功能工具列圖示，尚未實機驗證；升級後需重新連接瀏覽器並重新載入擴充功能。

## 0.6.7 修正連接瀏覽器失敗（2026-12-21 發行）

- 使用者在 macOS 實測 0.6.6「連接瀏覽器」失敗，提示「無法連接瀏覽器，請確認 App 安裝位置與使用者目錄權限」。根因：0.6.6 擴充功能檔案清單新增 `icons/icon*.png` 子目錄路徑，但 `install()` 只建立擴充功能根目錄，`writePrivate` 在不存在的 `icons/` 目錄建立暫存檔失敗，連接中止；所有桌面平台皆受影響，與權限無關。修正：寫入每個檔案前建立父目錄，安裝邏輯抽為 `install_in` 並新增迴歸測試 `install_writes_extension_icons`（原名 `installIn`、`installWritesExtensionIcons`，2026-12-26 改 snake_case 消除 warnings）。
- 測試：Rust 迴歸測試通過；`npm test` 24 項通過（Node 24）；CI run 50823753078 成功；`node scripts/check-versions.mjs 0.6.7` 通過。
- 版號更新至 0.6.7（Android 版本碼 6007，Fastlane 兩語系 `6007.txt`）。APK 本機建置 arm64-v8a，7,991,763 bytes，SHA-256 `9e474f9565da3e1ed20f3cee3d38953e0c45f870b31e0826981666098986a37f`，簽署憑證與前版相同。標籤 `0.6.7` 指向 `3b5ddd68cef4c0275a148e446a5bbb3cfe3817d1`，GitHub Release 已發布且為 Latest；`release.yml` run 50824952599 成功。五個資產已下載核對大小與 SHA-256。F-Droid metadata 已更新為 0.6.7（6007）與標籤 commit。`0.6.6` 標籤未移動。
- macOS 實機驗證（2026-12-22，使用者回報）：安裝 0.6.7 後重新連接瀏覽器可正常使用。

## 0.6.8 兩步驟登入填入、點圖示直接填入與桌面生物辨識優先（2026-12-25 發行）

- 版號更新至 0.6.8（Android 版本碼 6008，Fastlane 兩語系 `6008.txt`）。APK 本機建置 arm64-v8a，7,991,763 bytes，SHA-256 `e6131626c2ba8b44af2fbbda2aac905ea23456f22995de262cab31de0650fd78`，簽署憑證與前版相同。標籤 `0.6.8` 指向 `3977686a3d32f0a096675e6b1f16eed832d003a6`，GitHub Release 已發布且為 Latest；`release.yml` run 51763600180 成功（Windows、macOS、Linux 建置與 attach 均成功）。五個資產已下載核對大小與 SHA-256 與 GitHub digest 一致：APK 7,991,763 `e6131626…fd78`、dmg 9,985,570 `136f5eed…5106`、deb 2,886,924 `34a3b179…eed4`、EXE 2,034,333 `7d9e0459…2eb`、MSI 3,006,464 `263af4bb…314`。F-Droid metadata 已更新為 0.6.8（6008）。CI run 51763594635 除 macos-15 cargo test 被取消（15 分鐘）外其餘成功。升級後需重新連接瀏覽器並重新載入擴充功能至 1.1.5。1.1.5 點圖示直接填入與其他帳號填入 Mac 實機尚未驗證。

### 兩步驟登入填入（擴充功能 1.1.3）（2026-12-25，擴充功能 1.1.3）

- 使用者在 Mac Chrome 無痕視窗（擴充功能已設定可在無痕模式使用）開啟 Google 登入頁，擴充功能無法自動填入。根因在表單辨識：`fill.js` 要求恰好一個密碼欄，第一步 identifier 單欄（無密碼欄）被拒；`popup.js` 另要求必須有帳號欄，第二步密碼單欄也被拒。與無痕模式停用無關。
- 修正：`fill.js` 支援 identifier-only（唯一 text-like 欄位且 autocomplete 明示 username 或 email，填帳號）與 password-only（填密碼）兩種單欄步驟；無明示 autocomplete 的單一輸入欄、額外文字欄、one-time-code、new-password、多密碼欄維持拒絕，非標準表單判定未放寬。`popup.js` 移除 hasUser 硬性要求，提示文案同步。擴充功能升至 1.1.3。
- 測試：`npm test` 24 項通過（Node 24），含兩步驟 identifier／password-only 填入與拒絕案例迴歸測試。
- 實機驗證（2026-12-25，使用者回報）：Mac 自行 pull 建置後，Google 登入兩步自動填入成功；但須選擇兩次同一帳號，見下節改進。

### 兩步驟免選第二次與桌面生物辨識優先（擴充功能 1.1.4）（2026-12-25，擴充功能 1.1.4）

- 兩步驟免選第二次：擴充功能 `popup.js` 在填入請求附表單型態 `step`（user／password／both，原生端只接受此三值、缺省相容舊版）；第一步（帳號欄）選定後，App 僅在記憶體記住 origin、設定檔、紀錄 id 與帳號 3 分鐘（不含密碼、不寫入任何儲存），第二步（密碼欄）同 origin 解鎖後直接填同一筆，用過即清除。逾時、origin 不同、紀錄不存在或不唯一、切換設定檔時回到正常選擇。第二步仍須解鎖，不因記住選擇而免驗證。
- 桌面生物辨識優先：`bioFirst()` 移除桌面版排除，與 Android 一致，macOS Touch ID／Windows Hello 已啟用時進入解鎖畫面即自動驗證（`bioAuto` 既有防重跳：驗證視窗剛關閉 1.5 秒內不重跳、手動鎖定後不跳）；瀏覽器填入對話框開啟時亦自動觸發，取消或失敗後可改用主碼、不自動重跳；儲存對話框與主碼驗證對話框同步改為優先生物辨識。
- 擴充功能升至 1.1.4。測試：`npm test` 26 項通過（Node 24，含記住選擇不含密碼與桌面生物辨識優先迴歸測試）；Rust `cargo test browser::` 5 項通過（含 step 解析與拒絕未知 step）。
- 實機驗證（2026-12-25，使用者回報「測試成功」）：Mac 更新建置後，兩步驟登入免選第二次與桌面生物辨識優先均正常。

### 點圖示直接填入與其他帳號填入（擴充功能 1.1.5）（2026-12-25，擴充功能 1.1.5）

- 點圖示直接填入：已啟用網站點擴充功能圖示即自動開始填入流程，不需再點「從 ArgoVault 填入」；選單視窗仍會開啟顯示進度與失敗原因（非標準表單、未連接等不靜默失敗），成功後自動關閉。未啟用網站仍停在選單等待啟用。逐站停用改由右鍵圖示「ArgoVault 網站設定」開啟同一選單（`menu=1`，不自動填入）；填入失敗時選單按鈕亦恢復可用。manifest 新增 `contextMenus` 權限。
- 其他帳號填入：填入對話框解鎖後，符合網站的紀錄優先列出，其下「從其他帳號填入」可展開搜尋全部其他紀錄（帳號名稱、類型、姓名、登入帳號、網址）。選到網站不符的紀錄時，明確警示目前網站與紀錄設定網站不一致並提醒仿冒網站，確認後才填入，取消不填；不自動填入不符紀錄。兩步驟記住選擇相容：第一步以其他帳號填入並經警示確認後，第二步同 origin 3 分鐘內免再選、免再確認（記住選擇改搜尋全部紀錄）。
- 擴充功能升至 1.1.5。測試：`npm test` 28 項通過（Node 24）；介面測試 41 項通過（含其他帳號搜尋、警示取消不填、確認後填入）；Rust `cargo test browser::` 5 項通過。
- 尚未實機驗證：Mac 更新建置、重新連接瀏覽器（擴充功能 1.1.5，右鍵選單需重新載入擴充功能後出現）後，點圖示直接填入、右鍵網站設定停用、其他帳號警示確認。

### 手動儲存此網站密碼（擴充功能 1.1.6）（2026-12-25）

- 入口：右鍵擴充功能圖示新增「儲存此網站密碼到ArgoVault」（與「ArgoVault 網站設定」並列，`save=1` 直接開始）；選單視窗（網站設定或填入失敗後）亦有同名按鈕。點圖示維持直接填入不變。
- 流程：僅使用者主動點擊才以 `fill.js` capture 模式讀取目前頁面表單（標準帳密同頁，或兩步驟第二步密碼單欄）；送原生 `kind:"save"` 請求至既有 App 儲存對話框，origin 明示、帳號可編輯、生物辨識優先，同網站同帳號相同密碼略過、密碼變更詢問更新、取消不覆蓋、多筆符合提示至保管庫選擇。密碼單欄時帳號預填兩步驟記住選擇（同 origin、3 分鐘內）的帳號，可修改；無記住選擇時於對話框補填。
- 安全邊界：密碼不寫入擴充功能任何儲存，僅經原生通訊交給 App；未啟用（逐站停用）網站不擷取，明確提示先啟用；無密碼欄、密碼欄為空、identifier 單欄、多密碼欄、one-time-code、new-password、嵌入頁框維持拒絕並顯示原因，不靜默失敗。
- 擴充功能升至 1.1.6。測試：`npm test` 30 項通過（Node 24，含 capture 擷取判定、入口與停用網站不擷取、更新確認）；介面測試 42 項通過（含手動儲存對話框新增、更新取消不覆蓋、確認更新）；Rust `cargo test browser::` 5 項通過。
- 尚未實機驗證：Mac 更新建置、重新連接瀏覽器並重新載入擴充功能至 1.1.6 後，右鍵手動儲存、兩步驟第二步儲存、停用網站提示。未發布新版。

### 填入／儲存完成後回到瀏覽器（2026-12-25）

- 行為：擴充功能填入或儲存（手動儲存與提交後儲存皆同）完成、取消或逾時後，若請求進來前使用者並未在用 App（主視窗未聚焦、隱藏或最小化，或 App 剛啟動 20 秒內、多半是被擴充功能冷啟動叫起），App 隱藏主視窗，前景回到瀏覽器；請求進來前使用者正在用 App（可見、聚焦、未最小化）則不隱藏，不打斷原本操作。兩步驟登入第一步完成同樣隱藏，第二步請求再叫回。
- 只隱藏視窗、不結束程序：原生通訊主機與單一實例鎖都在本程序，結束會讓下一次請求重新冷啟動。叫回方式：macOS 點 Dock 圖示（`RunEvent::Reopen` 無可見視窗時 `instance::focus`）、Windows／Linux 再啟動一次（第二個實例送 focus）、或下一次擴充功能請求。判定在 Rust `browser::should_return`，請求進來 `focus` 之前以 `instance::windowState` 記下視窗狀態存入 ticket，`finish` 送出回覆後依判定 `instance::hide`；中斷連接的 `cancel_current` 不隱藏（使用者正在 App 內操作）。
- 解鎖狀態：填入／儲存對話框的解鎖不改變主保管庫狀態（`opened` 用畢即 `drop`）；主保管庫若原本已解鎖，隱藏觸發既有「切到背景後鎖定」計時（預設 1 分），不立即鎖定、也不降低安全。
- 測試：Rust `cargo test browser::` 6 項通過（含 `returnsToBrowserUnlessAppInUse` 判定組合）；`npm test` 30 項通過（Node 24）。擴充功能未改版（仍 1.1.6）。
- 尚未實機驗證：Mac 更新建置後，瀏覽器前景填入完成視窗隱藏並回到 Chrome、App 冷啟動填入完成隱藏、正在用 App 時儲存請求完成不隱藏、隱藏後點 Dock 圖示叫回；Windows／Linux 隱藏與叫回。未發布新版。

### macOS 固定簽章（2026-12-25）

- 根因實測確認：Mac 自建版 adhoc 簽章（`Signature=adhoc`，TeamIdentifier 未設定），身分隨建置改變，本機網路權限清單顯示允許但區網同步仍 `No route to host (os error 65)`；系統 `ping`／`nc` 連手機 47826 皆通，終端機直接執行 `Contents/MacOS/pypasswords`（權限歸終端機）同步成功並進入匯入畫面；`tccutil` 無法重置 LocalNetwork。手機 Host 與區網本身正常（Linux 裝置 TCP 連通驗證）。
- 修法：同一張自簽程式碼簽署憑證（建議名稱 `ArgoVault Local Signing`）供 Mac 本機與 GitHub CI 共用，名稱不寫入 repo，以環境變數 `APPLE_SIGNING_IDENTITY` 注入（Tauri 以它覆寫 `bundle.macOS.signingIdentity`，專案未設定該欄位）。Ubuntu 不能建置 macOS App，僅 Linux／Android。
- 新增 `docs/macos-signing.md`（建憑證、信任設定、本機建置、CI secret、驗證、限制）；`scripts/buildMacos.mjs` 與 `npm run build:macos`：先確認鑰匙圈有該身分才建置 app 與 dmg，缺身分停止不退回 adhoc（明確 `APPLE_SIGNING_IDENTITY=-` 才用 adhoc），建置後 `codesign --verify` 並印出身分。
- release workflow macOS job 新增匯入步驟：secret `MACOS_SIGNING_CERTIFICATE_P12`（.p12 base64）、`MACOS_SIGNING_CERTIFICATE_PASSWORD`、`MACOS_SIGNING_IDENTITY`（未設預設 `ArgoVault Local Signing`）存在時匯入隨機密碼臨時鑰匙圈並設定 `APPLE_SIGNING_IDENTITY` 簽署 app 與 dmg；secret 不存在跳過維持 adhoc，不影響現行 release。macOS 驗證步驟加印 `Authority` 等簽章身分。憑證私鑰不進 repo。
- 實機驗證（2026-12-25，使用者回報「測試成功」）：使用者在 Mac 建自簽憑證 `ArgoVault Local Signing`（到期 2036-12-22，信任以 `security add-trusted-cert` 設定）、`npm run build:macos` 建置 `Authority=ArgoVault Local Signing`，正常開啟 App 區網同步測試成功。更新建置權限保留、Touch ID 是否需重新啟用、GitHub secret 設定後 CI dmg 身分尚未驗證。

### 0.6.9 發行（2026-12-25）

- 版號更新至 0.6.9（Android 版本碼 6009，Fastlane 兩語系 `6009.txt`，擴充功能 1.1.6）。APK Ubuntu 本機建置 arm64-v8a，8,028,627 bytes，SHA-256 `477ac7243cc775f54d996bcf5bb2ed64ca0fbab18b276f979ee31e129d56ade1`，aapt／apksigner／zipalign 通過，簽署憑證 `1e08a903…5953` 與前版相同。`.deb` 依使用者指示以 Ubuntu 本機建置（`npm run tauri build -- --bundles deb`），2,907,064 bytes，SHA-256 `06380868a996a35eb9da9d36ae8b82034a0671ea1664b0f8e100920a2cd52daa`，`dpkg-deb -I` 版號 0.6.9、amd64。標籤 `0.6.9` 指向 `ae24b55db5f081044e457548ec09ec1ffbde40c3`，GitHub Release 已發布且為 Latest，APK 與 Ubuntu `.deb` 先行上傳；`release.yml` publish 步驟改為保留 Release 上既有同名資產（不覆蓋、不因同名失敗），run 51795153838 成功，CI 補上 Windows EXE／MSI 與 macOS dmg（CI secret 未設定，dmg 維持 adhoc）。五資產下載核對大小與 SHA-256 與 GitHub digest 一致，`.deb` 雜湊與 Ubuntu 建置相同：APK 8,028,627 `477ac724…ade1`、dmg 10,001,461 `822f4974…e5c9`、deb 2,907,064 `06380868…daa`、EXE 2,048,031 `18beae21…b2`、MSI 3,026,944 `57746d58…03f2`。F-Droid metadata 更新為 0.6.9（6009）。升級後需重新連接瀏覽器並重新載入擴充功能至 1.1.6。
- 尚未實機驗證：1.1.5／1.1.6 Mac 實機（點圖示直接填入、右鍵網站設定與手動儲存、其他帳號警示、隱藏回瀏覽器）、CI secret 簽署 dmg、Linux 安裝 0.6.1 以上下拉與填入、Android 多連結與覆蓋升級、Windows Chrome、單一實例第二次啟動。

### 0.7.0 填入亂數密碼、手動儲存空白對話框與亂數稽核（2026-12-25 發行）

- 版號：App 0.7.0（`package.json`、`package-lock.json`、`src-tauri/Cargo.toml`／`Cargo.lock`、`src-tauri/tauri.conf.json`，`node scripts/check-versions.mjs 0.7.0` 通過；Android 版本碼預期 7000，Fastlane 兩語系 `7000.txt` 已新增；F-Droid metadata 更新為 0.7.0（7000）），擴充功能 1.1.7。APK Ubuntu 本機建置 arm64-v8a，8,049,107 bytes，SHA-256 `c0d210eb456f8a9a0428d911a57dedefd025574f7f9ad3f7b7e581da7bfbecfe`，aapt／apksigner／zipalign 通過，簽署憑證 `1e08a903…5953` 與前版相同。`.deb` Ubuntu 本機建置，2,914,238 bytes，SHA-256 `393fc2447097be62996d025cc5d8f04e049dc012e95d3bc8f5ca68f7c8f6a4e9`，`dpkg-deb` 版號 0.7.0、amd64。macOS `.dmg` 由維護者以固定簽章身分（ArgoVault Local Signing）自行建置，10,005,271 bytes，SHA-256 `fd59b8baa14d9410bef0c01b8a0b52c9776faa9fd3cf97c626d6d2b5a15965cd`，隨 Release 上傳；release workflow 在 macOS 簽章 secret 未設定時不 attach CI adhoc dmg，避免占位或覆蓋，Windows EXE／MSI 由 CI 補上、`.deb` 保留 Ubuntu 版。升級後需重新連接瀏覽器並重新載入擴充功能至 1.1.7。標籤 `0.7.0` 指向 `2b17723`，GitHub Release 已發布且為 Latest；`release.yml` run 51801148950 成功（secret 未設定，publish 未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI）；五資產下載核對大小與 SHA-256 與 GitHub digest 一致：APK 8,049,107 `c0d210eb…ecfe`、dmg 10,005,271 `fd59b8ba…5cd`、deb 2,914,238 `393fc244…4e9`、EXE 2,052,352 `c9d4f47c…437`、MSI 3,026,944 `bea26c3e…b21`。
- 桌面「填入亂數密碼」：右鍵圖示新增入口（`generate=1`，選單視窗亦有按鈕），僅已啟用 HTTPS 網站、最上層頁框。表單分類（`browser-extension/fill.js` `classifyGenerate`，Android 共用同一規則）：目標為 `new-password` 欄加確認欄（確認欄常未標示）或恰兩個未標示密碼欄；`current-password` 永不為目標，一般登入表單（只有目前密碼欄）明確拒絕，變更密碼表單只填新密碼與確認欄、目前密碼由使用者自填；單一未標示密碼欄（登入／註冊無法分辨）、one-time-code、目標超過兩欄、跨表單欄位拒絕。新密碼欄已有內容時第一次點擊只警示、再按一次才覆寫。流程：擴充功能先辨識表單，再以原生訊息 `kind:"generate"` 請 App 核對網站並依生成器設定（`cfg.len` 12 至 64，字元集 80 字元與「生成密碼」相同）生成回傳（生成不需解鎖，尚未存入紀錄；Rust 端只接受無帳密的 generate 請求、回傳長度 12 至 64）；擴充功能填入兩欄同一值、不自動送出，隨即以既有手動儲存對話框提示儲存（儲存才解鎖，更新確認沿用）。儲存請求交不到 App 時亂數密碼只留在擴充功能視窗記憶體供「重試儲存」，不寫入擴充功能儲存，並警示勿先送出表單。
- Android「生成亂數密碼並填入」：`ArgoAutofillService` 在註冊／變更密碼表單（分類 `generateTargetIndexes`，與桌面相同）新增第二個需驗證 dataset，焦點在目標欄或帳號欄時才提供；`AutofillAuthActivity` 以 `mode:"generate"` 交付同一值至密碼與確認欄，不填帳號、不動目前密碼欄。前端浮動卡片（`#afGen`）顯示來源、長度與儲存提醒，未信任瀏覽器維持先詢問（詢問文案改為亂數密碼）、http／scheme 不明維持警告；生成不需解鎖、沿用 `cfg.len`。儲存沿用既有 `SaveInfo` 流程（`saveField` 改為生成目標第一欄，未標示密碼對也因此有儲存提示）：送出後系統提示儲存，再經儲存對話框解鎖、更新確認或連結。PendingIntent request code 改用 `SecureRandom`（原 `System.nanoTime` 僅作唯一性、非秘密）。
- 手動儲存空白對話框：頁面無可擷取密碼欄（如 google.com 首頁）或網站未啟用時不再拒絕，改為只帶 origin 開啟 App 儲存對話框，帳號與密碼由使用者自行填入（密碼欄可輸入、可顯示／隱藏，空密碼拒絕儲存，生物辨識自動儲存僅在帳密皆有值時觸發）。未啟用規則：不讀取頁面、不要求先啟用（只用分頁 origin，仍限 HTTPS 且分頁未變更）；已啟用網站有表單時維持自動帶入（註冊表單新密碼與確認欄同值時亦可帶入），密碼欄為空時帶入帳號、密碼留空自填。原生訊息 save 允許空密碼（僅 origin），App 對話框為最終把關。
- 亂數稽核（逐項確認來源，`tests/random.test.cjs` 防迴歸）：密碼生成 `crypto.getRandomValues` 加 rejection sampling（`rnd`），字元集 80，熵值長度 12／20／64 分別約 75.43／126.32／404.60 bits（已扣除四類字元必含的整體拒絕）；紀錄 id `newId` 8 位元組 `getRandomValues` 加碰撞重抽；備份／建立／轉換／變更主碼 salt 16 位元組、AES-GCM nonce 12 位元組、Fernet IV 16 位元組、PIN salt 16 位元組皆 `rb()`（`getRandomValues`）；擴充功能待確認票 `crypto.randomUUID()`；Rust 單一實例 session key 32 位元組與 nonce、瀏覽器 ticket id 128 bits、同步傳輸 nonce 皆 `OsRng`（getrandom）；SPAKE2 臨時 scalar 由 spake2 0.4 以 `OsRng` 生成（`start_a`／`start_b`），同步固定 nonce 1／2 只在單次 SPAKE2 工作階段金鑰下各用一次；Windows Hello challenge 32 位元組與 nonce 12 位元組為 `CryptographicBuffer::GenerateRandom`；Android 儲存票 `UUID.randomUUID()`（SecureRandom）、生物辨識 AES-256-GCM 金鑰與 IV 由 AndroidKeyStore 產生。修正一處：配對碼原 `OsRng.next_u32() % 1_000_000` 有取模偏差，改 `pairingCodeWith` rejection sampling（捨棄 `>= 4294000000` 的抽樣）並加測試。無 `Math.random`、無時間種子（`Date.now` 僅逾時與提醒判定）。
- `npm ci`（Node 24.24.0、npm 11.21.3，含乾淨快取複驗）：無 `npm warn`，`added 2 packages, and audited 3 packages`、`found 0 vulnerabilities`；僅 funding 提示（`@tauri-apps/cli` Open Collective，資訊性，不處理、不以 `--no-fund` 隱藏）與 npm 新大版本 notice（環境工具，非專案相依，不處理）。
- 測試：`npm test` 37 項（新增生成分類／入口／空白對話框 3 項、亂數稽核 4 項）、介面測試 44 項（新增桌面生成對話框、Android 生成卡片；手動儲存加空白儲存與密碼顯示／隱藏）、`cargo test --lib` 46 項（新增配對碼 rejection sampling；browser 解析加 generate 與空密碼 save）、Android JUnit 24 項（新增 `GenerateTargetsTest` 4 項，JDK 17），全數通過。
- 尚未實機驗證：桌面重新連接並重新載入擴充功能 1.1.7 後，註冊頁生成填入與儲存、變更密碼頁不動目前密碼欄、登入頁拒絕、非登入頁與未啟用網站空白儲存；Android 註冊／變更密碼表單生成選項出現與填入、送出後儲存提示與連結、登入表單不出現生成選項。未發布。

### 0.7.1：登入欄位辨識修正（FB 雙表單、Scratch，擴充功能 1.1.8，2026-12-25）

- 失效點：FB 相片頁同頁有頂欄登入表單與中央彈窗登入表單（正式登入頁單一表單可正常填入，使用者實測）；舊 `fill.js` 要求全頁恰好一個密碼欄，兩組帳密即判非標準表單。Scratch 類似：頂欄登入下拉表單與行動版登入彈窗並存於 DOM，一組以 CSS 隱藏；舊可見判定只看 `getClientRects`，部分隱藏方式（visibility、opacity、移出視窗）仍有盒模型而被誤計。Scratch 結構依公開頁面核對（頂欄 `login-dropdown` 表單與 `modal-login`），未實機驗證。
- 修法（`browser-extension/fill.js`）：密碼欄依所屬表單分組，只選一組填入／擷取。選組順序：含目前聚焦欄位的組，其次唯一一組欄位在視窗內且未被遮罩覆蓋者（以欄位中心 `elementFromPoint` 判定，FB 彈窗遮住頂欄時選彈窗組）；兩組同樣可見且無聚焦時維持拒絕，popup 提示先點要填入的欄位再重試。可見判定加強：尺寸為零、`display:none`、`visibility:hidden/collapse`、任一祖先 `opacity:0` 排除，移出視窗者不算未遮蓋。
- 安全邊界不降低：仍限最上層頁框與 origin 相符；one-time-code、new-password 混雜、無法判定組別維持拒絕；只填選定一組，不同時填多組。
- 手動儲存擷取同步：優先擷取選定登入組（FB／Scratch 雙表單），無登入組時才擷取註冊新密碼加確認欄同值者；identifier 單欄擷取維持帶入帳號。填入亂數密碼同步改為逐組分類：註冊表單旁有頂欄登入表單時只填註冊組，登入組密碼欄不動；多組註冊候選以同一選組規則判定，無法判定拒絕。
- 測試：新增迴歸測試「double sign-in forms pick the focused or uncovered group only」（FB 遮罩選彈窗組、聚焦優先、Scratch 四種隱藏方式排除、兩組可見無聚焦拒絕且不寫入、擷取只讀選定組、註冊組旁登入組不干擾）；`npm test` 38 項、介面測試 44 項全過（Node 24）。擴充功能升至 1.1.8。
- 尚未實機驗證：Mac Chrome FB 相片頁彈窗填入與頂欄填入（先點欄位）、Scratch 登入下拉填入。

### 0.7.1：變更密碼頁舊密碼填入（擴充功能 1.1.9，2026-12-25）

- 問題：Meta 帳號中心變更密碼彈窗（accountscenter.facebook.com/password_and_security/password/change，目前／新／再次輸入新密碼三欄）與 Google 密碼變更頁，一般填入要求恰好一個密碼欄而判非標準表單，舊密碼無法填入；填入亂數密碼只填新欄。
- 分類（`browser-extension/fill.js`）：變更密碼組為目前欄在首、其後新密碼加確認欄（共 2 至 3 欄）。目前欄以 `current-password` 標示，或未標示時以標籤文字（目前的密碼／舊密碼／current 等）判定；新欄以 `new-password` 或新密碼／再次輸入等標籤，或目前欄已錨定時其後未標示欄。標籤僅作未標示欄的後備且只認明確目前／新措辭，註冊表單（new 加確認、無目前措辭）不誤判，未標示無標籤三欄維持拒絕。一般填入只填目前欄（帳號欄符合時一併填），新欄不動、不送出，popup 明示；手動儲存擷取不讀變更組（不把舊密碼存回），新欄同值時仍擷取新密碼。選組規則（聚焦、未遮蓋）與安全邊界（origin、其他帳號警示、one-time-code 混雜拒絕）不變。
- Google 結構假設（未實測）：myaccount.google.com 變更密碼為分步流程，先驗證目前密碼單欄（`current-password`，一般填入可填）、再新密碼兩欄（`new-password`，一般填入拒絕、改用填入亂數密碼）；若實際為同頁三欄，變更組分類同樣涵蓋。
- Android 同步：`currentPasswordIndex` 與桌面同規則，一般 dataset 只填目前欄、生成 dataset 只填新欄，兩者以焦點欄位並存（點目前欄出一般選項、點新欄出生成選項）；註冊表單無一般目標，不再把已存密碼填入新欄。未標示欄標籤後備同步（目前／新措辭）。Android 未實機驗證。
- 測試：新增迴歸測試「change-password forms fill only the current field」（Meta 未標示三欄、標示三欄加帳號、Google 分步單欄與新欄對、註冊不誤判、未標示無標籤三欄拒絕、one-time-code 混雜拒絕、亂數仍只填新欄、擷取不讀舊密碼）與 Android `currentPasswordIndex` 2 項；`npm test` 39 項、介面測試 44 項、Android JUnit 26 項全過（Node 24、JDK 17）。擴充功能升至 1.1.9。
- 尚未實機驗證：Mac Chrome Meta 帳號中心變更密碼彈窗填目前欄、Google 變更密碼分步填入；Android 變更密碼表單兩選項。

### 0.7.1：Rust warnings 清除與編輯寬限期（2026-12-26）

- 版號已升 0.7.1（`package.json`、`package-lock.json`、`src-tauri/Cargo.toml`／`Cargo.lock`、`src-tauri/tauri.conf.json`，Fastlane 兩語系 `7001.txt` 已新增，Android 版本碼預期 7001）；F-Droid metadata 已更新為 0.7.1（7001）。

- Warnings：Mac 建置 14 個 `non_snake_case` warnings 來自 `src-tauri/src/browser/mod.rs`、`install.rs` 的 camelCase 內部識別字（其餘 Rust 模組有 `#![allow(non_snake_case)]`，browser 模組沒有）。已全數改 snake_case（`valid_origin`、`parse_request`、`return_to_browser`、`should_return`、`cancel_current`、`remove_file`、`host_manifests`、`extension_dir`、`status_in`、`install_in`、`disconnect_in`、`disconnect_with`、`require_inbox`，含 6 個測試函數），皆為內部識別字、無序列化欄位，協定不變；JS／前端維持 camelCase。Ubuntu `cargo check --lib` 與 `cargo test --lib` 無 warnings，Mac 建置 warnings 預期歸零（未實機驗證）。
- 編輯寬限期（`cfg.editGrace`）：設定「安全」新增選項，預設關閉，可選 5、10、30、60 分鐘。計時起點為解鎖（主碼或生物辨識）、建立設定檔，或任一次 `authOpen` 主碼／生物辨識驗證成功（`S.authAt`）；寬限內新增與編輯紀錄（含儲存變更）免再驗證，使用不延長。到期（`checkTimeouts` 清除 `S.ses`）、鎖定（含閒置與背景鎖定）、切換設定檔、變更主碼、轉換格式、還原預設即失效；縮短寬限至已到期或同時關閉寬限與查看免驗時立即清金鑰。涵蓋操作僅新增與編輯；刪除（單筆與多選，另有 PIN）、匯入 CSV、變更主碼、轉換格式維持必驗（變更主碼與轉換在各自對話框輸入主碼）；查看密碼仍由 `reauth` 決定；匯出備份與區網分享傳送的是加密檔，維持現行不驗證行為，不在寬限期範圍。瀏覽器填入／儲存與 Android 自動填入的驗證不計入寬限期（不建立主畫面 `S`）。已解鎖時才開啟寬限期，下一次驗證後開始計時。開啟後解鎖金鑰（不可匯出的 `CryptoKey`）保留在記憶體直到鎖定或失效，設定介面已明示。
- 測試：介面測試新增「編輯寬限期」1 項（預設關閉與選項、已解鎖開啟後第一次仍驗證、寬限內新增與編輯免驗證、刪除仍驗證、到期恢復驗證、重開持久化與解鎖起算、鎖定後重新解鎖、關閉立即恢復驗證）；`npm test` 39 項、介面測試 45 項、`cargo test --lib` 46 項全過（Node 24）。Android 無變更，未跑 JUnit。
- 尚未實機驗證：Mac 重新建置 warnings 歸零、設定介面與寬限期實際操作（桌面與 Android）。

### 0.7.1：儲存對話框選擇既有帳號更新（擴充功能 1.2.0，2026-12-26）

- 功能（`src/index.html` 儲存對話框 `#dlgSiteSave`，桌面瀏覽器與 Android `PwSave` 共用）：新增「選擇既有帳號更新」按鈕。密碼欄須有值（帳號可空白，空白對話框亦可用）；按鈕以主碼（已輸入者）或生物辨識（已啟用者）解鎖所選設定檔，未輸入主碼且無生物辨識時提示輸入主碼後按 Enter 或用生物辨識（`existingPending`，Enter 與生物辨識鈕改走選擇流程，不誤觸一般儲存）。解鎖後列出全部紀錄：符合目前網站（origin 相同）或 App（套件加簽章）的紀錄優先（帳號相同者再優先），其餘列「其他紀錄（未綁定此來源）」，搜尋框即時過濾全部紀錄（沿用 `recordSearchText`：名稱、類型、帳號、姓名、網址、App）。不自動選、不靜默覆蓋：點選後以確認對話框明示將覆蓋的紀錄（名稱、帳號、網站或 App）與「舊密碼不會保留，帳號與網站／App 連結不變」；來源不符另加警示（沿用其他帳號填入的仿冒網站警示措辭，App 不符警示確認可信來源）。確認後只換密碼（帳號、網站、App 連結原樣保留，不因目前來源新增連結），寫入沿用既有 seal／衝突檢查／`saveApi.replace`（Android meta 為該筆 `metaOf`）；取消確認回到清單、不變更；所選紀錄已是同一密碼時提示不需更新、不寫入。寫入失敗還原記憶體中的舊密碼。
- 一般儲存多筆符合：原「請在保管庫選擇要更新的紀錄」錯誤改為直接在對話框顯示既有帳號清單選擇（同一解鎖，不重複驗證）。相同密碼略過、單筆符合詢問更新、App 連結詢問維持原行為。
- 與填入亂數密碼配合（桌面）：擴充功能 1.2.0 在亂數填入後的儲存（含「重試儲存已填入的亂數密碼」）帶 `generated:true`；Rust `parse_request` 只接受 save 帶此標記（fill／generate 帶標記拒絕，缺省相容舊擴充功能；新擴充功能配舊 App 會因未知欄位被拒，升級須重新連接並重新載入擴充功能）。前端 `presentSiteSave` 見 `req.generated` 時：狀態列提示「可選擇既有帳號更新其密碼，或直接儲存為新紀錄」，焦點落在「選擇既有帳號更新」，且不觸發生物辨識自動儲存，避免帳號未帶入或不同時另存重複紀錄；改密碼選既有帳號確認即完成，註冊新帳號按「儲存」照常新增。一般手動儲存與提交後儲存（confirm 頁）不帶標記，行為不變，同樣可用選擇既有帳號。
- 安全邊界：編輯寬限期（`cfg.editGrace`）不適用儲存對話框（依其現行定義只涵蓋主畫面新增／編輯，瀏覽器與 Android 儲存不建立主畫面 `S`）：每個儲存請求須以主碼或生物辨識解鎖一次，即使主畫面已解鎖或在寬限內；同一次對話框內解鎖後，選擇、確認與寫入（或改按一般儲存）共用這次解鎖，不重複驗證。切換設定檔丟棄解鎖狀態與清單；取消、逾時（90 秒）、完成即 `drop` 解鎖紀錄。清單只在解鎖後顯示，不外傳擴充功能。
- Android：儲存彈窗為同一前端（`AutofillSaveActivity` 加 `PwSave`），選擇既有帳號更新、搜尋、警示與確認同步可用，寫入走既有 `replace` 加版本檢查。限制：系統 `SaveInfo` 提示不標示密碼是否為亂數生成，帳密皆有值且已啟用生物辨識時仍會自動跳出驗證並可能直接儲存（單筆符合仍先詢問更新）；想改既有帳號須先點「改用主碼」取消自動儲存，再按「選擇既有帳號更新」以生物辨識或主碼解鎖選擇。README 中英已明示此操作。
- 測試：介面測試新增「儲存對話框選擇既有帳號更新」1 項（亂數儲存提示與密碼帶入、符合網站優先、搜尋全部紀錄、取消確認不變更且清單保留、確認後只更新密碼且帳號保留並以填入驗證新密碼、筆數不增、空白對話框未解鎖提示主碼與 Enter 解鎖、網站不符警示含新舊網站與舊密碼不保留、警示取消後原紀錄密碼不變）；`tests/browser-extension.test.cjs` 更新擴充功能版號 1.2.0 並斷言兩處亂數儲存皆帶 `generated: true`；Rust 新增 generated 標記解析與 fill／generate 拒絕標記斷言。`npm test` 39 項、介面測試 46 項、`cargo test --lib` 46 項全過（Node 24）。Android 無原生變更，未跑 JUnit。
- 尚未實機驗證：Mac 重新連接並重新載入擴充功能 1.2.0，變更密碼頁填入亂數密碼後選既有帳號更新、生物辨識解鎖選擇、網站不符警示；Android 儲存彈窗選既有帳號更新與生物辨識取消後選擇。
- 發行（2026-12-26）：標籤 `0.7.1` 指向 `ebd9394`，GitHub Release 已發布且為 Latest；APK Ubuntu 本機建置版本碼 7001，8,057,299 bytes，SHA-256 `0f0d47928e3d55ab9c0774d0520b154401fd4c328f376fabce8d2a734ed3afb2`，aapt／apksigner／zipalign 通過、簽署憑證與前版相同；`.deb` Ubuntu 本機建置 2,920,602 bytes，SHA-256 `03248740266624ba287b79ad90b88ce912a8bb93b52d16ede9cf7e36de697047`，`dpkg-deb` 版號 0.7.1、amd64；macOS `.dmg` 由維護者以固定簽章身分自行建置 10,008,080 bytes，SHA-256 `3eb2443d44dfa08d53c7a1076c2c0f9353bca28e8016b17a3cfda782e1620062`。`release.yml` run 51817266631 第一次 macOS job 15 分鐘被取消（publish 跳過），重跑失敗 job 後成功（secret 未設定，publish 未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI）；五資產下載核對大小與 SHA-256 與 GitHub digest 一致：APK 8,057,299 `0f0d4792…afb2`、dmg 10,008,080 `3eb2443d…0062`、deb 2,920,602 `03248740…7047`、EXE 2,057,651 `cacbb3ad…d3c4`、MSI 3,035,136 `744c84bf…024f`。`check-versions.mjs 0.7.1` 與 `npm test` 39 項通過（Node 24）。升級後需重新連接瀏覽器並重新載入擴充功能至 1.2.0。

### 0.7.2：填入後黑畫面、嵌入頁框登入、其他帳號連結詢問（2026-12-26 發行，擴充功能 1.2.2）

- 黑畫面（使用者回報填入完成後 App 全黑且未退到背景，平台推測 Mac、未確認）：根因為 macOS 只 `window.hide()`（`orderOut`）不 deactivate，App 仍是前景、瀏覽器回不到前景，叫起時切換 Space（例如瀏覽器全螢幕）還會停留在無視窗的空 Space 全黑；且填入／生成完成先送出、後關對話框，關閉重繪在隱藏期間被 WebView 遮蔽凍結。修正：`instance::hide` 在 macOS 改 App 層級 `app.hide()`（NSApplication `hide:`，deactivate 並把前景還給瀏覽器，失敗才退回視窗隱藏），`instance::focus` 先 `app.show()`（unhide）再 unminimize／show／set_focus，Dock `RunEvent::Reopen` 一律 `focus`；Windows／Linux 維持視窗隱藏。前端 `completeBrowserFill` 與生成完成改先關對話框再送出，失敗改 toast（Rust 失敗不隱藏）。判定規則不變：請求前正在用 App 不隱藏。
- 巴哈姆特無法填入（會員登入彈窗，帳號或手機／密碼／兩個 checkbox，背景搜尋框）：擴充功能 1.2.1 先改為明示頁框來源並指示改開該來源登入頁，使用者回報會員中心頁（user.gamer.com.tw）彈窗仍為嵌入頁框（頁框來源同為 https://user.gamer.com.tw）、這樣還是填不進去，要求真的能填嵌入框。搜尋框（type search 或標籤含搜尋／search）不當帳號欄、帳號欄優先取帳號／手機等標籤欄位、checkbox 不影響判定、同頁彈窗表單只填選定組，維持不變。
- 嵌入頁框支援（擴充功能 1.2.2）：popup 以 `chrome.scripting.executeScript` `allFrames:true` 辨識所有可存取頁框（辨識不帶欄位值；`activeTab` 不及跨來源子頁框，未授權頁框被 Chrome 靜默略過，父頁框改回報大型可見 iframe 候選來源），`fill.js` `chooseFrame` 只選一個已啟用來源的頁框：聚焦欄位所在頁框優先，其次密碼表單優先於帳號單欄步驟、最上層優先於嵌入頁框；多個嵌入頁框同樣可能時拒絕並提示先點欄位；小於 200×200 的嵌入頁框（廣告／追蹤）除非欄位聚焦否則不算。填入／儲存擷取／亂數以 `frameIds:[chosen.frameId]` 定向注入並在頁框內再驗 origin，紀錄比對與儲存以頁框 origin 為準。頂層與頁框來源皆須已啟用（storage 標記加該 host 的 optional 權限）；頁框未啟用時 popup 明示頂層與頁框來源、提供「啟用頁框網站 … 並繼續」按鈕，啟用後重跑原動作，啟用前不讀頁框。原生協定新增選填 `topUrl`（fill／save／generate；Rust 只接受與 `url` 不同、裸 HTTPS origin 的值，`valid_top_url`），App 填入／生成／儲存對話框顯示「網站：{url}（嵌入於 {topUrl}）」，其他帳號警示與連結詢問、儲存選既有帳號警示同步明示兩來源，連結寫入頁框來源。送出擷取（content script）註冊改 `allFrames:true`（`onInstalled` 遷移既有註冊），背景接受已啟用頁框的 submit，但頂層來源亦須啟用且可讀（無頂層 host 權限時 `sender.tab.url` 不可見即拒絕），確認窗顯示並複查兩來源。權限不擴大：manifest 仍只有 `activeTab`／`scripting`／`storage`／`nativeMessaging`／`contextMenus` 加 `optional_host_permissions:["https://*/*"]`，逐 host 請求、無全站常駐權限；無痕模式沿用既有 spanning 與逐站啟用（須在瀏覽器允許擴充功能用於無痕視窗）。one-time-code、new-password 混雜、無法判定組別維持拒絕；兩步驟免選以頁框 origin 記住選擇。
- 其他帳號連結詢問（桌面）：從其他帳號填入經警示確認並填入完成後，App 詢問是否將目前網站新增為該紀錄的網站連結（多網址 `urls`），同意才以本次解鎖寫入（衝突檢查沿用解鎖當下密文），拒絕不變更，寫入失敗不影響已填入；已連結者本來就列符合網站，不重複詢問。時機：Rust `browser_fill_complete` 帶 `keepOpen` 延後退到背景（`return_action`／`return_pending`），前端問完以新 command `browser_return` 退回瀏覽器；原本在用 App 則不退。Android 其他帳號填入已有「連結並填入／只填入」選擇（含信任與 https 條件），評估後不需同步變更。
- 測試：`npm test` 45 項（新增嵌入頁框內填入與 origin 不符拒絕、`chooseFrame` 跨來源選框／未啟用詢問／多頁框判定／聚焦優先／小型廣告頁框不誤填、頁框 submit 雙來源啟用、popup 全頁框辨識與定向填入斷言）、介面測試 47 項（嵌入頁框來源顯示兩來源且以頁框網站比對）、`cargo test --lib` 48 項（`topUrl` 合法／非法標記）全過，Node 24，無 warnings。macOS 視窗／App hide 與真實頁框注入無法在此自動化。
- 尚未實機驗證：Mac 更新建置並重新連接、重新載入擴充功能 1.2.2 後，瀏覽器前景（含全螢幕）填入完成退回瀏覽器不黑屏、取消與逾時退回、Dock 叫回重繪、正在用 App 不隱藏、巴哈姆特論壇頁（forum.gamer.com.tw）與會員中心頁（user.gamer.com.tw）登入彈窗頁框填入（未啟用頁框先詢問啟用、App 顯示兩來源）、頁框內手動儲存與亂數密碼、其他帳號連結詢問同意／拒絕；Windows／Linux 隱藏與叫回。版號已升 0.7.2（`package.json`、`package-lock.json` 兩處、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`／`Cargo.lock`，Fastlane 兩語系 `7002.txt` 已新增，Android 版本碼 7002）；F-Droid metadata 已更新為 0.7.2（7002）。
- 發行（2026-12-26）：標籤 `0.7.2`（附註標籤，無 v 前綴）指向 `b656177`，GitHub Release 已發布且為 Latest；APK Ubuntu 本機建置版本碼 7002、arm64-v8a，8,057,299 bytes，SHA-256 `ffeb2ffc93ba33fbacb3a3c8a3ec19ce80f3aa663dd5f97875d8ca063828db79`，uber-apk-signer zipalign 與 v2／v3、aapt／apksigner 通過、簽署憑證 `1e08a903…5953` 與前版相同；`.deb` Ubuntu 本機建置 2,925,704 bytes，SHA-256 `421397345231e5c835046c4998c65e38003e8ef5c7e9c29854a6827da7030f06`，`dpkg-deb` 版號 0.7.2、amd64；macOS `.dmg` 由維護者以固定簽章身分自行建置 10,018,036 bytes，SHA-256 `efd14be4c49d0f3eb0e2a10f284b0446c00a72ae1b6ce6e02f45c3e2967d8ec5`。APK、`.deb` 與 `.dmg` 先行上傳；`release.yml` run 51904922739 成功（secret 未設定，publish 未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI）；五資產下載核對大小與 SHA-256 與 GitHub digest 一致：APK 8,057,299 `ffeb2ffc…db79`、dmg 10,018,036 `efd14be4…ec5`、deb 2,925,704 `42139734…f06`、EXE 2,063,617 `10e28d8d…c51`、MSI 3,043,328 `19d50a00…5d`。`check-versions.mjs 0.7.2`、`npm test` 45 項、介面測試 47 項、`cargo test --lib` 48 項通過（Node 24），CI run 51904174483 成功。升級後需重新連接瀏覽器並重新載入擴充功能至 1.2.2。Mac 實機未驗證（見上）。

### 0.7.3：評分制表單辨識、注音組字修正（2026-12-26 發行，擴充功能 1.2.3）

- 背景：使用者回報翰林雲端學院會員登入頁（ehanlin.com.tw/app/member-center/login.html，帳號信箱／密碼）被視為非標準登入表單，FB、Scratch、巴哈姆特、翰林逐站失效，要求研究更有效率的表單填入邏輯；另選擇其他帳號搜尋欄輸入注音中文會解體。翰林頁面公開抓取無可讀內容，實際 DOM 未確認；推測失效點（未確認）：欄位不在 `<form>` 內且同頁另有註冊／搜尋等欄位使舊分組判定失敗、密碼欄標示 `autocomplete="new-password"` 防自動填入、帳號／密碼標籤為純文字而非 `<label>`、欄位在 shadow DOM 內，或登入表單在未啟用頁框內。新辨識逐項涵蓋這些可能，實機驗證時可對照。
- 研究結論：主流密碼管理器皆為多訊號判定而非硬性清單。1Password 官方相容設計文件指出 autocomplete 屬性使欄位更容易辨識，並建議唯一 id／name、欄位包在 form 內、相關欄位同組、每欄有 label 與 ARIA、placeholder 不要用覆蓋層（1Password, n.d.）。Bitwarden 開源用戶端以欄位類型、autocomplete、關鍵字清單（username／email／search／captcha／one-time-code 等）與頁面脈絡做資格判定，並有逐站填入輔助規則作為後備（Bitwarden, n.d.）。本版採前者概念做評分制，未引入逐站規則庫。
- 評分設計（`browser-extension/fill.js` 重寫）：每個可見欄位依 autocomplete token（權重最高）、type、name／id、aria-label／aria-labelledby、placeholder、`<label>`、單欄列容器的純文字標籤（如「帳號」「密碼」）、可見性／遮蓋／離屏／聚焦、與密碼錨點的距離及同 form 與否，計算帳號、目前密碼、新密碼三種角色分數；搜尋、驗證碼、captcha、訂閱等字樣對所有角色近乎否決。頁面讀法以假設競爭：登入、註冊、變更密碼、兩步驟帳號單欄，各假設含欄位分數、未解釋密碼欄扣分（離屏／遮蓋的註冊區塊扣分遠低於可見確認欄）、按鈕文字（登入／註冊，權重高於連結與容器文字）與 URL 路徑弱訊號；最高分須達門檻 90 且領先次名 15 分才填入／擷取／生成，否則拒絕並回報具體原因（`otp`、`register`、`ambiguous`、`low`、`form`、生成另有 `current`、`single`），popup 逐原因顯示說明與下一步，不再只有「非標準登入表單」。`chooseFrame` 同步以分數判定頁框（聚焦優先不變，分數領先 25 以上次之，再最上層優先）。
- 涵蓋情境：無 form 標籤的登入卡（翰林型）、密碼欄誤標 new-password 但按鈕／標題為登入時仍讀登入且不提供亂數生成、註冊單欄加註冊按鈕讀註冊（一般填入拒絕並明示、亂數可填）、離屏註冊區塊不污染登入判定、FB 雙表單（遮蓋扣分、聚焦加分）、Scratch 隱藏組排除與離屏扣分、Meta 未標示三欄與 Google 分步變更密碼（一般填入只填目前欄、亂數只填新欄）、兩步驟帳號單欄（明示 username／email 欄旁有無關文字欄時以分數領先判定，只填明示欄；兩個明示帳號欄仍拒絕，此為與舊版不同的預期，測試已更新）、巴哈姆特頁框與搜尋框不誤判、登入旁 text 型驗證碼欄不動且照常填登入、驗證碼單獨頁拒絕明示、開放式 shadow DOM 欄位可填（封閉式仍不可達）、type=text 但標示 current-password 的密碼欄可填。安全邊界不放寬：origin 比對與逐站啟用不變、one-time-code／captcha 永不為填入目標、同簇 password 型驗證碼欄維持整簇拒絕、new-password 欄不填已儲存密碼（變更讀法只填目前欄）、搜尋框不當帳號、其他帳號警示不變、權限不擴大。
- 送出擷取（`content.js`）：同步評分-lite 選帳號欄（搜尋／驗證碼／訂閱排除、帳號字樣優先、鄰近密碼欄）；單一已編輯密碼欄照舊擷取，註冊雙欄同值擷取新密碼，變更三欄（目前＋新＋確認同值）擷取新密碼，驗證碼送出不擷取；shadow DOM 內表單以 `composedPath` 取得真實欄位。無 form 的登入（按鈕點擊送出）仍不自動擷取，靠手動儲存。
- 注音解體：根因為其他帳號（`renderBrowserFillList`）與既有帳號（`renderExistingList`）搜尋每次 input 都以 innerHTML 重繪清單，連搜尋欄本身一起重建，組字中的輸入欄被移除使注音組字解體。修正：四個搜尋欄（其他帳號、既有帳號、主清單 `#q`、自動填入 `#afQ`）皆在 IME 組字期間（`isComposing`）不重繪／不過濾，`compositionend` 後才過濾；後兩者本為靜態輸入欄只重繪清單，同步修正避免以未完成拼音過濾。全 App 其他輸入欄檢查：編輯表單、設定、生成器等 input 處理皆不重建輸入欄，無此問題。
- 測試：`npm test` 48 項（新增評分制辨識 1 項含翰林型無 form 卡、new-password 誤標、註冊拒絕原因、離屏註冊區塊、搜尋／captcha／訂閱不誤判、驗證碼旁填入與單獨拒絕、shadow DOM、popup 原因訊息斷言；注音組字來源斷言 1 項；送出擷取評分與註冊／變更配對 1 項）、介面測試 47 項（其他帳號與既有帳號搜尋新增組字事件模擬：組字期間搜尋欄節點不被重建且不過濾、組字結束後過濾；真實注音輸入法無法 headless 自動化）、`cargo test --lib` 48 項全過，Node 24，`check-versions.mjs 0.7.3` 通過。版號已升 0.7.3（`package.json`、`package-lock.json` 兩處、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`／`Cargo.lock`，Fastlane 兩語系 `7003.txt` 已新增，Android 版本碼 7003 由 Tauri 依版號產生）；F-Droid metadata 已更新為 0.7.3（7003）。
- 尚未實機驗證：翰林 ehanlin 登入頁實際填入（DOM 結構未確認，見上推測）、FB／Scratch／巴哈姆特／Meta／Google 回歸、真實注音輸入法在其他帳號／既有帳號／主清單／自動填入搜尋的組字（macOS／Windows／Android 各輸入法）、shadow DOM 登入站。升級後需重新連接瀏覽器並重新載入擴充功能至 1.2.3。
- 發行（2026-12-26）：標籤 `0.7.3`（附註標籤，無 v 前綴）指向 `d12306e`，GitHub Release 已發布且為 Latest；APK Ubuntu 本機建置版本碼 7003、arm64-v8a，8,057,299 bytes，SHA-256 `75cec8b0c647cf008fff354a90798eb2d1ac354b11a138b0f45b6d9689e17288`，uber-apk-signer zipalign 與 v2／v3、aapt／apksigner 通過、簽署憑證 `1e08a903…5953` 與前版相同；`.deb` Ubuntu 本機建置 2,929,712 bytes，SHA-256 `b72419626253d2081582214e06b704fa3fd49392a7929865da74d6c864c6d4e2`，`dpkg-deb` 版號 0.7.3、amd64；macOS `.dmg` 由維護者以固定簽章身分自行建置 10,023,673 bytes，SHA-256 `ab807078a45d654b393fb412199827e5cc4a12468d611f0d2e0b6d358719f741`。APK、`.deb` 與 `.dmg` 先行上傳；`release.yml` run 51935571861 成功（secret 未設定，publish 未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI）；五資產下載核對大小與 SHA-256 與 GitHub digest 一致：APK 8,057,299 `75cec8b0…288`、dmg 10,023,673 `ab807078…741`、deb 2,929,712 `b7241962…e2`、EXE 2,068,254 `85736690…d8`、MSI 3,047,424 `cef3aede…2c`。`check-versions.mjs 0.7.3`、`npm test` 48 項、介面測試 47 項、`cargo test --lib` 48 項通過（Node 24）。Mac 實機未驗證（見上）。

### 0.7.4：亂數儲存保持前景、聚焦新密碼組優先、電子發票驗證碼（密碼）判定（2026-12-26 發行，擴充功能 1.2.5）

- 背景：使用者回報三項。丙、財政部電子發票平台資料設定頁把密碼稱為驗證碼（密碼）：原驗證碼（密碼）聚焦、新驗證碼（密碼）、再次輸入驗證碼（密碼），右側變更電子信箱含新電子信箱、再次輸入電子信箱與圖形驗證碼欄；密碼被當成驗證碼。使用者尚未建置 0.7.4，同版修正。截圖含個人資料，未記錄。甲、填入亂數密碼按下後，來不及選擇儲存該密碼，ArgoVault 即消失。乙、Board Game Arena 設定新密碼頁（帳號唯讀顯示、新密碼加確認新密碼兩欄、新密碼欄已聚焦且使用者已點過欄位），popup 仍回「頁面中有多個可能的登入表單或嵌入頁框，無法判定要填哪一個」。乙的實際 DOM 未確認（不記錄或外傳任何重設代碼或含代碼網址），以合成 DOM 重現：唯讀帳號顯示加新密碼加確認，同頁另一登入表單或嵌入頁框，新密碼欄聚焦。
- 甲根因：生成完成（`browser_generate_complete`）未帶 `keepOpen`，Rust `finish_keeping` 先回覆擴充功能再立即 `hide`；擴充功能填入後隨即送 save 請求叫回前景，hide 與 save 的 focus 競態，hide 後執行時儲存對話框被隱藏，且前端 `visibilitychange` 會取消儲存對話框。修正：前端生成完成帶 `keepOpen:true`，Rust 以 `FinishReturn::HideLaterGenerate` 延後退到背景（`generate_return_pending` 與 ticket 同一把鎖），save ticket 到達時繼承退回意圖（`present_return`），儲存對話框完成／取消／逾時（save ticket 的 finish）才退；原本正在用 App（`return_to_browser` 為假）全程不退，規則不變。逾時規則明示：儲存對話框逾時 90 秒（前端 `siteTimer` 與 Rust ticket `TTL` 相同，對話框狀態列明示，寫入進行中不逾時關閉）；儲存請求若未在 30 秒交接窗（`GENERATE_HANDOFF`）內到達（填入失敗等），App 自動退回瀏覽器，popup 可按重試儲存叫回。`hide` 與 `focus` 以 `visibility` 鎖序列化，不再交錯。生成取消／逾時未帶 `keepOpen` 結束照舊立即退。
- 乙根因：合成 DOM 重現確認，同頁登入表單與設定新密碼組在同一 form 或無 form 時，登入密碼加新密碼加確認同時可讀為變更密碼，與註冊讀法分數接近（領先幅度不足 15）而判 ambiguous；聚焦加分又給了所有同簇假設（含未解釋聚焦欄的競爭讀法），聚焦組無法勝出。修正（`browser-extension/fill.js`，擴充功能 1.2.4）：聚焦加分只給已解釋聚焦欄的讀法（錨點、帳號或填入目標），且無聚焦時不再誤得加分；亂數填入以聚焦組為目標，聚焦欄在新密碼／確認目標內且分數達門檻的組勝出，同目標的變更／註冊競爭讀法與其他組的讀法不阻擋，聚焦欄為配對起點時不被把該欄當確認欄的競爭組阻擋；單欄仍須新密碼證據，同簇 password 型驗證碼欄維持整簇拒絕。`chooseFrame` 多頁框同時回報聚焦（各文件保留自己的 `activeElement`，舊聚焦會殘留）時，聚焦的最上層頁框分數不低於其他聚焦頁框即勝出，否則分數領先 25 以上者勝出，同等可能仍拒絕。未聚焦且多組同樣可能（兩組相同註冊組、無標示登入組旁無標示配對）仍拒絕 ambiguous。
- 丙根因：評分制驗證碼字樣近乎否決（-120），且原／新與密碼不相鄰使目前／新密碼關鍵字不命中，三欄分數皆低於門檻。修正（`browser-extension/fill.js` 與 `content.js`，擴充功能 1.2.5）：僅 `type=password` 且標籤為原／目前／現有／舊／新／再次輸入／確認／重複輸入加驗證碼（密碼）或密碼（驗證碼）並列時，正規化為密碼再評分（原密碼／新密碼／再次輸入密碼），`autocomplete=one-time-code` 仍否決，單獨驗證碼密碼欄與文字型圖形驗證碼維持拒絕；變更密碼組帳號欄只取目前欄之前的欄位，新／再次輸入／確認／變更電子信箱欄位扣分不作帳號，右側電子信箱與圖形驗證碼不干擾；聚焦原密碼欄時亂數填入排除把該欄當註冊起點的讀法，只填新兩欄；送出擷取同步正規化，擷取新密碼配對、不擷取電子信箱與圖形驗證碼。
- 測試：`npm test` 49 項（BGA 型聚焦新密碼組與電子發票型驗證碼（密碼）變更組斷言：原欄聚焦一般填入只填原欄、亂數只填新兩欄、擷取新配對、電子信箱與圖形驗證碼不動、單獨驗證碼欄仍 otp 拒絕、送出擷取同型；新增 BGA 型聚焦新密碼組 1 項：同 form／無 form／分開 form 三種版面聚焦勝出且只填新密碼與確認欄、唯讀帳號與登入密碼不動，未聚焦兩組註冊與無標示型仍 ambiguous，聚焦第二組填第二組，`chooseFrame` 殘留聚焦判定，`keepOpen` 與 90 秒逾時來源斷言）、介面測試 47 項（生成步驟新增 `keepOpen` 斷言、生成後儲存對話框開啟並明示 90 秒、取消後才送 `browser_finish`）、`cargo test --lib` 49 項（新增 `generated_fill_keeps_app_until_save_dialog_closes`：生成延後、save 繼承退回、完成／取消／逾時才退、原本在用 App 不退、交接逾時判定、`TTL` 90 秒與 `GENERATE_HANDOFF` 30 秒）全過，Node 24，無 warnings，`check-versions.mjs 0.7.4` 通過。版號已升 0.7.4（`package.json`、`package-lock.json` 兩處、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`／`Cargo.lock`，Fastlane 兩語系 `7004.txt` 已新增，Android 版本碼 7004 由 Tauri 依版號產生）；F-Droid metadata 已更新為 0.7.4（7004）。
- 發行（2026-12-26）：標籤 `0.7.4`（附註標籤，無 v 前綴）指向 `12f380e`，GitHub Release 已發布且為 Latest；APK Ubuntu 本機建置版本碼 7004、arm64-v8a，8,061,395 bytes，SHA-256 `cc94d42ce17f144bf87a596c40ccce97e4650a4b0202c88f30df78c3cd18e59e`，uber-apk-signer zipalign 與 v2／v3、aapt 通過、簽署憑證 `1e08a903…5953` 與前版相同；`.deb` Ubuntu 本機建置 2,933,632 bytes，SHA-256 `dd1031ec87e5d195b370eaa23523f77c4d6d1c160de1fac8a7f9a6b098bd28ce`，`dpkg-deb` 版號 0.7.4、amd64；macOS `.dmg` 由維護者以固定簽章身分自行建置 10,028,398 bytes，SHA-256 `ddd21de156dc1bc43e47c54bb6779f4c11c49f55ae60eebd8c3b4adf57c507a1`。APK、`.deb` 與 `.dmg` 先行上傳；`release.yml` run 51941487888 成功（secret 未設定，publish 未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI）；五資產下載核對大小與 SHA-256 與 GitHub digest 一致：APK 8,061,395 `cc94d42c…59e`、dmg 10,028,398 `ddd21de1…7a1`、deb 2,933,632 `dd1031ec…dce`、EXE 2,071,282 `b410c93b…7c0`、MSI 3,051,520 `0dab285b…3a1`。`check-versions.mjs 0.7.4`、`npm test` 49 項、介面測試 47 項、`cargo test --lib` 49 項通過（Node 24）。
- 尚未實機驗證：Mac 實機（重新連接並重新載入擴充功能 1.2.5 後，亂數填入後儲存對話框保持前景、選既有帳號更新／直接儲存／取消／90 秒逾時才退回瀏覽器、填入失敗 30 秒交接逾時退回與重試儲存、原本在用 App 不隱藏）；Board Game Arena 設定新密碼頁與電子發票資料設定頁實際填入（實際 DOM 未確認）；Windows／Linux 隱藏與叫回。


### 0.7.5：表單結構匯出與回歸語料（2026-12-26 發行，擴充功能 1.2.6）

- 背景：0.7.2 至 0.7.4 連續修表單辨識，每次實際 DOM 未確認，靠截圖推測 autocomplete、name／id、分組、可見性與評分明細。使用者指示實作表單結構匯出與回歸語料，增版後 commit 並 push，不發布。待決定採預設：標籤前 30 字遮蔽、JSON 寫剪貼簿。
- 匯出（`browser-extension/popup.js`、`popup.html`、`fill.js`，擴充功能 1.2.6）：popup 新增「複製表單結構（去識別化）」。`fill.js` 新增 `structure` 模式，以既有評分同一套假設計算（亂數判定抽成 `generateChoice` 與匯出共用，匯出決策與 popup 行為一致），回傳每頁框結構；popup 只保留已啟用來源的頁框，未啟用嵌入頁框只由父頁框列來源與 `enabled:false`、不讀取內容，未啟用網站不讀取頁面（按鈕停用）。`buildStructureExport` 以白名單重建 JSON 並再次遮蔽，來源格式異常或無頁框即中止、不複製部分內容；JSON 只寫剪貼簿（`navigator.clipboard.writeText`，失敗退回 textarea 複製），不自動上傳、不寫保管庫、不新增權限（manifest 權限不變）。popup 視窗高度 290 改 350 容納新按鈕。
- 匯出內容（`schema: argovault-form-structure`，`schemaVersion: 1`）：擴充功能版本、當次操作（`fill`／`generate`／`save`／`inspect`，popup 記憶本次開啟最後嘗試的操作）、頂層來源、已檢視頁框數與嵌入頁框數；每頁框來源、是否頂層／已啟用／已檢視、路徑關鍵字分類（`loginPath`／`registerPath`／`changePasswordPath`，不含路徑本身）、錨點序號、候選欄位數與截斷數（上限 60 欄）、四假設最佳分（`bestByKind`）、決策（結果、拒絕原因、最佳／次名分數、領先差距、門檻 90、幅度門檻 15、手動儲存值相依標示）、嵌入頁框來源／尺寸／可見／登入提示／啟用與檢視狀態。每候選欄位：序號、type、autocomplete（已知 token，其餘 `other`）、name／id 是否存在與關鍵字分類、標籤與 placeholder 前 30 字與關鍵字分類、聚焦、表單編號、與密碼錨點距離序位、三角色分數（不可見欄位為 null）、可見性（eligible／rendered／inViewport／covered、尺寸、display、visibility、opacity、disabled、readOnly、原因清單含 zero-size／display-none／visibility-hidden／opacity-zero 及其 ancestor 變體、offscreen、covered、small、disabled、read-only）。每假設：種類（login／register／change／two-step）、分數、錨點／帳號／目標欄位序號、與下一假設差距、是否 decisive、拒絕原因（below-threshold／margin-too-small／outscored／register-for-general-fill）。
- 去識別化（強制，缺一不匯出）：`structure` 模式永不讀取候選欄位值（測試以 value getter 計數斷言 0 次讀取；評分只用 type、autocomplete、標示文字、位置與按鈕文字）；來源只含 origin，不含路徑、查詢、片段（路徑僅輸出關鍵字分類布林）；name／id 只留辨識關鍵字分類（password／captcha／username／current／new 等），其餘不輸出；標籤與 placeholder 全段先掃描再截 30 字，含電子信箱格式、連續數字 6 位以上（含分隔符）、或與本次 popup 處理過帳號相同者整段 `[已遮蔽]`；不匯出頁面全文、cookie、localStorage、送出內容。限制：擴充功能依設計不取得紀錄清單，無法比對保管庫全部帳號；已知帳號遮蔽涵蓋本次 popup 填入／擷取／亂數儲存處理過的帳號，信箱與長數字規則涵蓋常見帳號形狀，貼出前仍請使用者看一次（popup 成功訊息明示）。
- 回歸語料（`tests/form-corpus.test.cjs`，併入 `npm test`）：八案例合成 DOM 附期望，改評分先跑完整語料。FB 雙表單選未遮罩彈窗組（結構匯出標 covered）；Scratch 排除 CSS 隱藏組（display／visibility／opacity 三變體）；Meta／Google 變更密碼一般只填目前欄、亂數只填新兩欄；巴哈姆特頁框 origin 比對、未啟用先詢問（匯出只列來源、查詢字串不出現）；翰林登入推測結構標未確認；BGA 聚焦新密碼組勝出；電子發票驗證碼（密碼）視為變更密碼、圖形驗證碼不填；單獨驗證碼拒絕（otp）。另去識別化驗證 4 項：欄位值不讀取不洩漏（值、信箱、長數字、session 形 name／id、路徑查詢片段、未知 autocomplete token 皆不出現）、遮蔽規則（信箱／長數字／已知帳號／30 字截斷）、白名單重建丟棄注入的 value／cookie／localStorage／path 且異常來源中止、popup 剪貼簿接線與權限不變。
- 測試：`npm test` 61 項（新增語料與去識別化 12 項）、介面測試 47 項、`cargo test --lib` 49 項全過，Node 24，`check-versions.mjs 0.7.5` 通過。版號已升 0.7.5（`package.json`、`package-lock.json` 兩處、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`／`Cargo.lock` 僅 pypasswords 條目，Fastlane 兩語系 `7005.txt` 已新增，Android 版本碼 7005 由 Tauri 依版號產生）；F-Droid metadata 已更新為 0.7.5（7005）。不動保管庫格式與填入安全邊界，Android 不在此範圍。
- 發行（2026-12-26）：標籤 `0.7.5`（附註標籤，無 v 前綴）指向 `75d9978`，GitHub Release 已發布且為 Latest；APK Ubuntu 本機建置版本碼 7005、arm64-v8a，8,061,395 bytes，SHA-256 `587e174537943ccc0546d176c8d341b691340d5ba75717d2ef2ada47b8c25c3a`，uber-apk-signer zipalign 與 v2／v3、aapt／apksigner 通過、簽署憑證 `1e08a903…5953` 與前版相同；`.deb` Ubuntu 本機建置 2,943,176 bytes，SHA-256 `2740a117a7cedeef2bba4880c56270376c3b06a8884223b0596299383ff6fbd0`，`dpkg-deb` 版號 0.7.5、amd64；macOS `.dmg` 由維護者以固定簽章身分自行建置 10,034,541 bytes，SHA-256 `233622c85f2d921c8108225262fd25da32e9e608e577eeb492c96d200924086a`。APK、`.deb` 與 `.dmg` 先行上傳；`release.yml` run 51957407348 成功（secret 未設定，publish 未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI）；五資產下載核對大小與 SHA-256 與 GitHub digest 一致：APK 8,061,395 `587e1745…3a`、dmg 10,034,541 `233622c8…6a`、deb 2,943,176 `2740a117…d0`、EXE 2,076,693 `da6374b1…cf4`、MSI 3,059,712 `98c14a0f…1cc`。`check-versions.mjs 0.7.5`、`npm test` 61 項、介面測試 47 項、`cargo test --lib` 49 項通過（Node 24）。
- 尚未實機驗證：Mac 實機（重新連接並重新載入擴充功能 1.2.6 後，在已啟用登入頁右鍵開選單按「複製表單結構（去識別化）」，貼到文字編輯器核對 JSON 無欄位值與路徑查詢；填入失敗頁匯出 action 為 fill、亂數失敗頁為 generate、手動儲存後為 save；未啟用網站按鈕停用；巴哈姆特未啟用頁框只列來源）；Windows／Linux popup 剪貼簿與視窗高度；翰林實際 DOM 仍未確認，待實際匯出定案。

### 0.7.6：網頁右鍵子選單、提醒阻斷設定、popup 失焦自動關閉、右鍵填入／儲存無 popup（擴充功能 1.2.15）

- 背景：使用者於 2027-01-01 提供 Chrome 網頁右鍵選單截圖，詢問擴充功能各項選項能否出現在該選單，並接受評估建議（父項目子選單、HTTPS 限定、右鍵頁框優先、啟用／停用不做直接切換）指示實作，停點為 commit、push，不發布。
- 右鍵子選單（`browser-extension/background.js`，擴充功能 1.2.7 加入，1.2.8 為 popup 失焦關閉，1.2.9 修正失焦偵測並讓右鍵填入／儲存無 popup）：工具列圖示右鍵三項（儲存、亂數、網站設定，`contexts:["action"]`）保留；新增網頁右鍵父項目 `ArgoVault` 與五個子項目（從 ArgoVault 填入、儲存此網站密碼到ArgoVault、填入亂數密碼、複製表單結構（去識別化）、ArgoVault 網站設定，中英依 UI 語言），父子皆 `contexts:["page","frame","editable"]`、`documentUrlPatterns:["https://*/*"]`，不加 `selection`／`link`／`image`，不新增權限（`contextMenus` 已宣告）。Chrome 同一擴充功能多項目同時顯示會收合為父選單，故明確建父項目，結果為子選單而非五項平鋪。
- 點擊行為（1.2.7 至 1.2.8 沿用 popup 視窗模式；1.2.9 起填入／儲存改無 popup，見下）：亂數 `generate=1`、網站設定 `menu=1`；結構匯出 `structure=1`，已啟用自動複製去識別化結構，未啟用只顯示既有拒絕訊息、不讀頁面。啟用／停用不做右鍵直接切換（選單全域建立，無法即時反映各分頁與頁框來源狀態），經網站設定 popup 操作。未啟用網站不擷取／不填入／不生成／不匯出結構，儲存空白對話框既有行為不變；host 權限不擴大。
- 右鍵頁框優先：點擊帶 `info.frameId`，經 popup 網址 `frame` 參數傳入 `chooseFrame` 第五參數 `preferredFrameId`。該頁框表單須已決定性分類（`inspected.ok`）且來源已啟用才選它，勝過聚焦與分數排序；來源未啟用走既有啟用詢問（只列該來源）；表單未分類成功直接拒絕、不退回其他頁框；頁框因跨來源未啟用被 Chrome 略過而無法檢視時，以父頁框回報的未啟用嵌入來源走啟用詢問，不作用於其他頁框。`frameId` 不繞過來源啟用、評分與定向注入再驗 origin 等既有檢查。
- 提醒阻斷設定 `msgBlock`（2026-12-30 實作，隨 0.7.6）：預設關閉；開啟後錯誤／提醒類 `toast` 改為排隊對話框須按確認，成功訊息仍自動消失。
- 測試（1.2.7 當時，1.2.9 見下）：`npm test` 65 項（新增頁面右鍵子選單建立／父子關係／contexts／documentUrlPatterns／action 三項保留／點擊模式與 frameId 傳遞／structure 未啟用拒絕斷言 1 項、右鍵頁框優先與未啟用詢問／未分類拒絕／被略過頁框詢問 1 項）、介面測試 47 項、`cargo test --lib -j 2` 49 項、Android JUnit 26 項（JDK 17）全過，Node 24，`check-versions.mjs 0.7.6` 通過。版號已升 0.7.6（`package.json`、`package-lock.json` 兩處、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`／`Cargo.lock` 僅 pypasswords 條目，Fastlane 兩語系 `7006.txt` 已新增，Android 版本碼預期 7006 由 Tauri 依版號產生）；F-Droid metadata 於發行時更新為 0.7.6（7006）。
- Ubuntu 實機驗證（2027-01-01，維護者親自操作，後端核對）：本機建置 `.deb` 0.7.6（2,944,754 bytes，SHA-256 `334fbdfba0e0cf4e0b745693e63155585d02d0902a2cf544a5cc13040fa766dc`），以 `sudo apt install` 覆蓋安裝（原 0.7.4），`dpkg` 核對 `argo-vault 0.7.6 amd64`；重新連接瀏覽器後擴充功能檔案更新為 1.2.7，Chrome 重新載入確認 1.2.7。HTTPS 測試登入頁（the-internet.herokuapp.com/login）空白處與密碼欄右鍵皆有 ArgoVault 子選單五項，右鍵網站設定 popup 正常、此網站已啟用；測試設定檔原為空，匯入測試 CSV 2 筆後右鍵「從 ArgoVault 填入」成功填入 `tomsmith`；右鍵「複製表單結構（去識別化）」自動複製成功；右鍵「儲存此網站密碼到ArgoVault」對話框正常，選擇既有帳號更新完成。HTTP 頁（neverssl.com）右鍵無 ArgoVault 項目；登入表單右鍵「填入亂數密碼」正確拒絕、欄位不變。HTTPS 來源頁框（nested_frames）框內右鍵有子選單；TinyMCE `about:blank` 類無來源編輯框內右鍵無子選單（框外有），為已知限制：`documentUrlPatterns` 限 https 文件，既有設計亦拒絕 srcdoc／`about:blank` 頁框。`msgBlock` 開啟後錯誤訊息以對話框呈現、須確認才消失，正常。
- popup 失焦自動關閉（擴充功能 1.2.8 加入，1.2.9 改偵測方式）：`windows.create` 的 popup／confirm 視窗失去焦點自動關閉，避免多次開啟在背景累積；工具列 action popup 行為不變。1.2.8 以視窗內 `blur` 事件加 `document.hasFocus()` 偵測，2027-01-01 Ubuntu Chrome（GNOME Wayland）實機驗證失敗：網站設定 popup 開啟後點網頁、點其他 App 都不關閉（已安裝檔案雜湊與專案一致；網站設定 `menu=1` 初始化後 busy 應為 0，確切是 blur 未觸發、`hasFocus()` 恆真或 busy 未釋放，未確認）。1.2.9 改以 background service worker 的 `chrome.windows.onFocusChanged` 為主要偵測：worker 建立 popup／confirm 時以 `windowId` 登記追蹤，視窗經 port 自行回報 busy／hold 狀態（`browser-extension/ui.js` `autoCloseOnBlur`，begin／end 皆回報），焦點移到其他視窗或 `WINDOW_ID_NONE` 時關閉閒置視窗；busy（填入／儲存／亂數／結構匯出等待 App、網站或頁框授權提示）或 hold（`pendingGenerated` 待重試儲存，只存視窗記憶體）時不關，操作結束回報閒置且焦點未回來時再關，焦點回來取消關閉；開啟後 500 ms 寬限內失焦於寬限結束重檢。service worker 重啟後追蹤遺失時，視窗 port 斷線自動重連並以 `windowId` 與目前狀態重新登記，worker 以 `windows.get` 核對實際焦點後接管；頁面死亡未重連者逾時視為閒置，busy 不會卡住視窗永不關閉。多個 popup 各自追蹤，開啟新 popup 時關閉閒置舊 popup 不累積（busy／hold 與 confirm 不動），視窗關閉後以 `windows.onRemoved` 清理追蹤。視窗內 blur 路徑保留為輔助，不再依賴它。confirm 視窗失焦關閉等同取消：pending capture 已於 claim 時自 worker 移除、login 於 `pagehide` 清除，不自動儲存、不會重複彈出；儲存交接進行中同樣 busy 保護。
- 右鍵填入／儲存無 popup（擴充功能 1.2.9）：右鍵「從 ArgoVault 填入」（頁面子選單）與「儲存此網站密碼到ArgoVault」（頁面子選單與工具列圖示右鍵）改由 background service worker 直接執行，不開 popup 視窗，只有 App 對話框（選紀錄／儲存）出現。填入／儲存邏輯抽至共用模組 `browser-extension/actions.js`（worker 以 `importScripts("fill.js", "actions.js")` 載入，popup 以 script 標籤載入，App 內嵌檔案清單 `src-tauri/src/browser/install.rs` 同步新增 `actions.js`），popup 按鈕與工具列圖示點擊行為不變、共用同一套檢查：右鍵頁框優先（`preferredFrameId`）、逐站啟用（頂層與頁框來源皆須啟用才讀取）、評分門檻、定向注入再驗 origin、一次性回傳綁定來源與分頁並在回傳後重驗分頁與啟用、不自動送出、未啟用不讀頁面。popup 僅作後備：網站或嵌入頁框未啟用（啟用詢問與權限提示）、表單無法辨識或評分不明確（顯示拒絕原因）、App 未連接／取消／逾時等錯誤時才開啟，經一次性 notice（worker 記憶體、60 秒、僅該 popup 可 claim）帶入結果狀態與訊息，不靜默失敗、不自動重跑；notice 遺失（worker 重啟）時 popup 明示操作未完成並保留按鈕。儲存未啟用時既有空白對話框路徑維持：不讀頁面、直接開 App 對話框、無 popup；App 無法連接時開後備 popup 說明。worker 等待 App 回應期間以 `connectNative` 長連線存活：native host 讀一幀、回一幀後結束，port 開啟期間即等待期間（含選紀錄最長 90 秒），另每 20 秒呼叫 `getPlatformInfo` 重置 worker 閒置計時為第二道防線；填入／亂數逾時 100 秒、儲存 30 秒，逾時或斷線走後備 popup。popup 內填入／儲存／亂數亦改用同一 `nativeRequest` 長連線。亂數填入（待重試儲存狀態）、結構匯出（剪貼簿）與網站設定維持 popup；失焦關閉適用於後備／設定／亂數／結構 popup 與 confirm。同一分頁同時只跑一個直接填入／儲存，重複右鍵不排隊第二個請求。
- 測試（1.2.9）：`npm test` 71 項（新增 worker 焦點追蹤關閉閒置／busy 不關／結束後關／hold 不關／焦點回來不關／`WINDOW_ID_NONE`／寬限重檢、worker 重啟重新登記接管／視窗關閉清理／多 popup 不累積／頁面死亡 busy 不卡住、右鍵填入與儲存成功不開 popup、未啟用填入開後備並帶狀態且不讀頁面、表單拒絕開後備顯示原因、未啟用頁框詢問、App 取消開後備、未啟用儲存空白對話框不讀頁面、App 無法連接與 native 逾時開後備不靜默等 5 項，blur 輔助路徑與狀態回報改寫 1 項）、介面測試 47 項、`cargo test --lib -j 2` 49 項全過，Node 24，`check-versions.mjs 0.7.6` 通過。App 維持 0.7.6 未發行，僅擴充功能增版 1.2.9；F-Droid metadata 維持已發行 0.7.5（7005）。
- 1.2.9 實機失敗與 1.2.10 修正（2027-01-01 Ubuntu Chrome，GNOME Wayland，`https://the-internet.herokuapp.com/login` 已啟用、覆蓋安裝並重新連接／重新載入 1.2.9 後端核對皆新版）：(1) 網站設定 popup 開啟後未點任何地方就自己關閉；(2) 右鍵填入跳出 popup（預期不跳）並同樣自己關閉；(3) 右鍵儲存沒有任何反應、不跳 popup 也不開啟 App。根因判斷：GNOME Wayland focus-stealing prevention 下，以 `focused:true` 建立的 popup 可能從未實際取得焦點，`onFocusChanged` 回報瀏覽器視窗、`windows.get` 回報 `focused:false`，1.2.9 把「從未聚焦」誤判為「失去焦點」，寬限 500 ms 後關閉（(1) 與 (2) 的後備 popup 自關屬此；(2) 為何走後備、(3) 為何無反應，確切路徑未確認，可能為 App 視窗同樣被 focus-stealing prevention 擋在瀏覽器後、填入請求逾時取消走後備、儲存 ack 即回但對話框在未喚起的 App 視窗內，或前一請求仍在進行時第二擊被 per-tab 鎖靜默吞掉）。1.2.10 修正：失焦關閉只在「實際觀察到聚焦、之後失去」時觸發（worker 追蹤 `everFocused`，視窗內 blur 輔助路徑同樣門檻，視窗回報焦點只作正向訊號）；從未聚焦的 popup 留待使用者點擊後失焦關閉、或被新 popup 取代，開啟時另以 `windows.update` 嘗試聚焦，後備 popup 建立失敗重試一次。direct action 健壯化：context menu 的 tab 無 URL 時以 `tabs.get` 解析、`allFrames` 檢視被拒時改逐頁框檢視右鍵頁框與頂層、native host 斷線先於回覆送達時等 300 ms 讓已排隊回覆先到、per-tab 鎖占用時第二擊開後備 popup 明示 busy 不再靜默、direct action 加 watchdog（填入 115 秒／儲存 45 秒）逾時走後備且鎖必釋放。App 喚起（Linux）：視窗可見但未聚焦時先 hide 再 show remap 提高層級，仍未聚焦時 `request_user_attention(Critical)` 標記 urgent；使用者正在使用 App 時不動。測試新增 3 項（從未聚焦 popup 不自關且聚焦後失焦才關、blur 輔助同門檻、tab 無 URL／allFrames 失敗／native disconnect 競態下 direct 填入儲存成功不開 popup、第二擊 busy 後備且不立即自關），既有焦點追蹤測試改為先觀察聚焦再失焦；`npm test` 74 項全過（其餘測試與文件同步見下）。
- 1.2.10 實機結果與 1.2.11 修正（2027-01-01 Ubuntu Chrome，GNOME Wayland，`https://the-internet.herokuapp.com/login` 已啟用、覆蓋安裝並重新連接／重新載入 1.2.10 後端核對皆新版）：(1) 網站設定 popup 不自關、聚焦後失焦關閉，符合預期；(2) 右鍵「從 ArgoVault 填入」仍跳 popup、App 未能出現，popup 文字原文「未填入。請求可能已取消、逾時，或 ArgoVault 尚未連接。」，popup 顯示停用此網站（網站已啟用）；(3) 右鍵儲存仍無任何反應（不跳 popup、App 未出現）。根因（程式碼證據，實機當下 `document.hidden` 值與 service worker log 未直接量測）：direct 與 1.2.7 popup 路徑 payload 相同，差異不在傳輸；Chrome 前景時 App 視窗被遮住／GNOME 不給焦點，WebView `document.hidden` 為 true，前端 claim 直接返回、present 以 hidden 拒絕並 finish，填入 ticket 取消後擴充功能收到 `ok:false` 開後備並顯示合併訊息；儲存 ack 在 claim 前即回 `ok:true`，擴充功能視為成功不開後備，對話框卻未呈現，故無反應。隔離 HOME 加 Xvfb 重現 native host 往返：儲存假資料回 `{"ok":true}`、緊接填入因 ticket 有效回 `{"ok":false}`，證明 host 協定本身可運作。1.2.11 修正：桌面 claim／present 不再以 `document.hidden` 拒絕（Android saveApi 保留），對話框先呈現、曾經可見後切走才取消，claim 加防重入與每 2 秒定期補領；前端以 `browser_presented` 回報呈現結果，儲存 ack 等呈現（8 秒）才回成功，拒絕回 `busy`、未呈現回 `notPresented` 並保留 ticket 至 TTL，呈現但視窗未聚焦回 `focused:false`；`browser_finish` 與 denied 回覆帶 reason（`busy`／`cancelled`／`expired`／`notPresented`／`notConnected`），擴充功能逐一區分取消／忙碌／逾時／未呈現／逾時等待／未連接／斷線／回覆不符，不再合併訊息；請求帶 `ackStage:true` 時 host 等待逾數秒先送 interim `{"ok":true,"stage":"waiting"}`，worker 開 waiting popup 提示點 ArgoVault 圖示叫到前景，direct 繼續執行、最終結果由該 popup 輪詢領取更新（成功關閉、失敗顯示具體原因，popup 已關且失敗才另開後備）；Linux 喚起加暫時 always-on-top 3 秒後釋放，保留 remap 與 urgent。confirm 儲存失敗依 reason 區分。測試：`npm test` 75 項、介面測試 48 項（新增 hidden 呈現與曾經可見才取消）、`cargo test -j 2` 50 項、`check-versions.mjs 0.7.6` 通過（Node 24）。App 維持 0.7.6 未發行，僅擴充功能增版 1.2.11；F-Droid metadata 維持已發行 0.7.5（7005）。
- 1.2.11 Ubuntu 實機驗證通過（2027-01-01，覆蓋安裝含擴充功能 1.2.11 的 0.7.6 `.deb`、完全關閉重開 App、重新連接瀏覽器、重新載入擴充功能，後端核對擴充功能檔案 1.2.11、App 新程序；`https://the-internet.herokuapp.com/login` 已啟用）：右鍵填入符合預期（App 對話框喚起或 waiting 提示後可達，選 `TheInternetTest` 填入成功）、右鍵儲存符合預期（App 儲存對話框呈現或提示可見，選既有帳號更新完成，不再無反應）；走直接喚起或 waiting 路徑未指明，未確認。加上 1.2.10 第 1 項網站設定 popup 不自關、聚焦後失焦關閉已通過，0.7.6 Ubuntu 三項全數通過。
- 1.2.11 Mac 實機（2027-01-01，Huang 以固定簽章 `ArgoVault Local Signing` 建置安裝 0.7.6／1.2.11、重新連接並重新載入，測試設定檔匯入測試 CSV 後驗證六項）：儲存密碼失敗，App 視窗不一定直接出現在前景，有時需手動點擊 ArgoVault App，此時儲存畫面會結束而無法儲存；其餘五項未回報失敗，是否全數通過未確認。根因：前端儲存／填入／亂數對話框皆有「曾經可見後 `document.hidden` 即以 cancelled 結束」的 `visibilitychange` 監聽（1.2.11 為修 GNOME 從未可見誤關而保留此半邊），macOS 視窗被遮住或手動點 Dock 圖示叫回（Reopen 經 `instance::focus` unhide／show）時的 visibility 變化觸發取消，waiting popup 提示點圖示的路徑因此走不完；填入與亂數對話框有同一問題。1.2.12 修正：移除三處 hidden 取消監聽與 `seenVisible`，對話框呈現後存活至明確操作（確認／取消／關閉）或 90 秒 ticket TTL 到期（`expired`），視窗被遮住、失焦、hidden、手動叫回皆不取消；安全不變量不變（一次性、綁定來源與分頁、TTL、不自動送出）。App 維持 0.7.6 未發行，僅擴充功能增版 1.2.12；Mac dmg 待 Huang 以固定簽章重建，升級後須重新連接並重新載入擴充功能至 1.2.12。
- 1.2.12 Mac 實機驗證通過與指紋自動存入缺陷（2027-01-01，Huang 以固定簽章重建安裝 1.2.12、重新連接並重新載入）：儲存與填入（含手動點 App 叫回）及其餘五項都通過；但儲存密碼時一使用指紋解鎖就會立刻存進去，沒有機會選擇更新現有帳密。根因：`presentSiteSave` 在預選設定檔已啟用生物辨識、帳號與密碼齊全時自動呼叫 `saveSiteLogin(true)`（註解明寫「通過即儲存」），「使用生物辨識儲存」按鈕（`#siteBio`）亦呼叫同一函數；`saveSiteLogin` 解鎖後直接寫入（無符合紀錄即新增、有符合才詢問更新），跳過既有帳號選擇 UI。填入流程（`unlockBrowserFill`）生物辨識只解鎖後顯示清單，無此問題，未改動。1.2.13 修正：生物辨識只負責解鎖，不得自動確認儲存；自動驗證與 `#siteBio` 按鈕（改標「使用生物辨識解鎖」）皆改走 `chooseExistingAccount(true)`，解鎖後停在對話框顯示既有帳號清單（符合網站優先、全部可搜尋），選擇更新須經覆蓋確認、明確按「儲存」才新增紀錄；狀態文字明示此選擇。安全不變量不變。測試：介面測試新增假 `PwBio` 回歸案例（自動指紋解鎖後對話框停留、清單可達、保管庫 SHA 與紀錄數不變、選擇更新確認前不寫入、確認後才寫入且不新增），介面 49 項、`npm test` 76 項通過。App 維持 0.7.6 未發行，僅擴充功能增版 1.2.13；Mac dmg 待 Huang 以固定簽章重建，升級後須重新連接並重新載入擴充功能至 1.2.13。
- 1.2.13 Mac 實機驗證通過（2027-01-01，Huang 重建安裝、重新連接並重新載入 1.2.13）：指紋解鎖後停在儲存對話框、未立刻存入，可選擇既有帳號更新，符合預期。連同 1.2.12 六項（子選單、失焦關閉、手動叫回儲存／填入、結構匯出、HTTP 不顯示）與 Ubuntu 三項，0.7.6 兩平台核心驗證完成。
- 1.2.13 Mac App 未跳前景缺陷與 1.2.14 修正（2027-01-01，Huang 補充）：指紋選擇更新通過，但右鍵填入／儲存時 App 視窗仍不主動到前景，須手動點 Dock 圖示叫回（1.2.12 後對話框存活，功能可完成）。根因（程式碼與 Tauri／tao 原始碼證據）：`instance::focus` macOS 路徑為 `app.show()`（Tauri 文件明示只 unhide、不自動聚焦）加視窗 `show()`／`set_focus()`；tao `set_focus` 呼叫 macOS 14 已棄用的 `activateIgnoringOtherApps:YES`，協作式啟用下經原生通訊 socket 被叫起的背景 App 不被帶到前景，前景瀏覽器亦未 yield。1.2.14 修正兩處：(1) 原生主機 `forward` warm 路徑（單一實例鎖判定 App 已在執行）先以 `/usr/bin/open -a <bundle>` 不加 `-n` 請 LaunchServices 啟用既有實例，等同點 Dock 圖示並觸發 Reopen 經 `instance::focus`；冷啟動維持 `open -n -a`。參數由純函數 `macosOpenArgs(bundle, cold)` 產生，cargo 單元測試 `macosWarmActivationReusesRunningInstance` 鎖定 warm 不加 `-n`。(2) `instance::focus` macOS 改以 `run_on_main_thread` 依序 `NSApplication.unhide`、視窗 `deminiaturize`、`makeKeyAndOrderFront`、`NSApplication.activate()`（macOS 14 協作式啟用 API）；視窗已聚焦（使用者正在使用 App）直接返回不干擾；啟用 400 ms 後仍未 `isActive` 時 `requestUserAttention(CriticalRequest)` Dock 跳動提示，waiting popup 保留後備。新增 macOS 直接相依 `objc2` 0.6／`objc2-app-kit` 0.3（features `NSApplication`、`NSWindow`；皆為 tao／wry 既有傳遞相依，Cargo.lock 不新增 crate，Tauri 未暴露 `activate()` 故需直接宣告）。安全不變量不變。App 維持 0.7.6 未發行，僅擴充功能增版 1.2.14；Mac dmg 待 Huang 以固定簽章重建，升級後須重新連接並重新載入擴充功能至 1.2.15。
- 1.2.15 macOS 建置警告清除（2027-01-01，Huang Mac 固定簽章建置成功後詢問）：三項警告皆不影響行為。`instance.rs` unreachable 為 macOS 專屬路徑 `return` 後通用視窗處理在 macOS 不可達、其他平台可達，屬 cfg 造成，通用區塊加 `#[cfg(not(target_os = "macos"))]` 閘門，行為不變。`macosBundle`／`activateRunning` 非 snake_case：專案 Rust 慣例為 camelCase（其他模組皆有模組層 `#![allow(non_snake_case)]`，`browser/mod.rs` 先前遺漏），補上模組層 allow 並移除 `macosOpenArgs` 的逐函數 allow 一致化，不改名。目標 macOS 建置零警告（notarization Warn 為預期）；本機無法編譯 macOS target，以 cfg 邏輯與 CI macos-15 job 證明，Ubuntu cargo test 通過且無新警告。App 維持 0.7.6 未發行，擴充功能增版 1.2.15 維持資產可追溯；Mac dmg 待 Huang 以固定簽章重建，升級後須重新連接並重新載入擴充功能至 1.2.15。
- 發行（2027-01-01）：標籤 `0.7.6` 指向 `f6d1496b11295f135e2b5b0f58e4312d0d45d449`，GitHub Release 已發布且為 Latest（非 draft、非 prerelease）。APK Ubuntu 本機建置版本碼 7006、versionName 0.7.6，8,061,395 bytes，SHA-256 `e260193bd49d877858e2f188d9b1da4711d994da838cc33a49d212c022436ee7`，zipalign 與 apksigner v2／v3 通過、簽署憑證 SHA-256 `1e08a903aef9c3a721510b64ec764d01d3d094eb954161b62544ea8f187b5953` 與前版相同；`.deb` Ubuntu 本機建置 2,965,356 bytes，SHA-256 `01be09d614ce077066dfed3ca6ab6075aa6b3b9b989396efecba7ee28f6fc59d`，`dpkg-deb` 版號 0.7.6、amd64、內嵌擴充功能 1.2.15；macOS `.dmg` 由維護者以固定簽章 `ArgoVault Local Signing` 建置（零警告，未公證 Warn 除外）10,055,385 bytes，SHA-256 `d6c15d98c300e298170d97e1ce93684b4eb75243e758fe63f86911158d0b0e8b`。`release.yml` run 53146489790 成功（macOS／Windows／Linux 建置與 publish 皆 success；secret 未設定，publish 未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI，MSI ProductVersion 與 EXE ProductVersion 由 workflow 核對 0.7.6）；五資產下載核對大小與 SHA-256 與 GitHub digest 一致：APK 8,061,395 `e260193b…ee7`、dmg 10,055,385 `d6c15d98…e8b`、deb 2,965,356 `01be09d6…59d`、EXE 2,091,138 `2353ef50…152`、MSI 3,080,192 `9b984ec0…e3f1`。升級後須覆蓋安裝新版 App、完全關閉重開、重新連接瀏覽器並重新載入擴充功能至 1.2.15。
- 尚未實機驗證：1.2.15 Mac 安裝後填入／儲存／亂數主動跳前景（App 隱藏、被遮住、最小化三種狀態；1.2.14 已驗證通過，1.2.15 僅警告清除、行為不變）；後備 popup 各失敗原因文字；Edge 右鍵子選單與失焦關閉；頁框內實際填入優先與右鍵未啟用頁框詢問；註冊表單亂數成功路徑；Windows 0.7.6。

## 參考資料

- 1Password. (n.d.). *Design your website to work best with 1Password*. https://www.1password.dev/web/compatible-website-design
- Apple. (n.d.). *SecureEnclave*. Apple Developer Documentation. https://developer.apple.com/documentation/cryptokit/secureenclave  
- Bitwarden. (n.d.). *Custom fill assist rules*. https://bitwarden.com/help/custom-fill-assist-rules/
- Android Developers. (n.d.-a). *Show a biometric authentication dialog*. Google. https://developer.android.com/identity/sign-in/biometric-auth  
- Android Developers. (n.d.-b). *Build autofill services*. Google. https://developer.android.com/identity/autofill/autofill-services  
- Android Developers Blog. (2024, October 16). *Chrome on Android to support third-party autofill services natively*. Google. https://android-developers.googleblog.com/2024/10/chrome-3p-autofill-services.html  
- Microsoft. (n.d.). *KeyCredentialManager class*. Microsoft Learn. https://learn.microsoft.com/en-us/uwp/api/windows.security.credentials.keycredentialmanager  
- Tauri. (n.d.-a). *Biometric*. https://v2.tauri.app/fr/plugin/biometric/  
- Tauri. (n.d.-b). *Prerequisites*. https://v2.tauri.app/start/prerequisites/  
