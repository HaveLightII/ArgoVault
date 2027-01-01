# ArgoVault

[中文](#中文) | [English](#english)  

[![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8D8)](https://v2.tauri.app/)  
[![Platform](https://img.shields.io/badge/platform-Android%20%7C%20macOS%20%7C%20Windows%20%7C%20Linux-blue)](#中文)  
[![Frontend](https://img.shields.io/badge/frontend-single--file%20HTML-lightgrey)](#中文)  

離線、多設定檔的密碼管理程式：單一 HTML 前端，以 Tauri 2 打包為 Android、macOS、Windows 與 Linux App。  
An offline, multi-profile password manager: a single-file HTML frontend packaged with Tauri 2 for Android, macOS, Windows and Linux.  

---

## 中文

### 簡介

0.6.0 新增桌面 Chrome／Edge 自動填入與中斷連接、Android 手動選取後連結網站或 App、專屬登入帳號、多個網站網址、備註逐筆編輯、CSV 預覽與重複偵測、損毀檔救援與備份提醒。0.6.1 修正桌面自動填入失效等四項 Linux 實機測試缺陷，擴充功能更新至 1.1.1。0.6.2 修正 Android 切到背景後未依設定鎖定的問題。0.6.3 讓自動填入浮動視窗可切換密碼庫，清單分符合此來源與其他紀錄兩區並可搜尋未綁定的帳號密碼。0.6.4 讓自動填入全程在浮動選單完成，不再跳到 App 畫面，並預設使用上次選擇的密碼庫。0.6.5 新增外觀設定（跟隨系統／淺色／深色），並補上 Edge 重新載入擴充功能未啟用時的說明。0.6.6 將 App 圖示改為圓滑邊框，瀏覽器擴充功能改用與 App 相同的圖示。0.6.7 修正桌面版連接瀏覽器失敗。0.6.8 讓桌面擴充功能（1.1.5）支援兩步驟登入填入且免選第二次、點圖示直接填入、可從其他帳號填入（網站不符時警示確認），桌面版開啟生物辨識解鎖時優先進行生物辨識；升級後請重新連接瀏覽器並重新載入擴充功能。0.6.9 讓桌面擴充功能（1.1.6）可手動儲存此網站密碼，填入或儲存完成後 App 隱藏視窗回到瀏覽器，區網同步分享列出全部候選位址，並提供 macOS 固定簽章設定；升級後請重新連接瀏覽器並重新載入擴充功能。[下載與發行說明](https://github.com/HaveLightII/ArgoVault/releases/tag/0.6.9) 0.7.0 讓註冊或變更密碼時可生成亂數密碼並填入密碼與確認欄（桌面擴充功能 1.1.7 與 Android 自動填入），填入後提示儲存；桌面擴充功能在非登入頁或未啟用網站也可開啟儲存對話框自行填入帳密；升級後請重新連接瀏覽器並重新載入擴充功能。[下載與發行說明](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.0) 0.7.1 修正登入欄位辨識（擴充功能 1.1.8：同頁兩組登入表單只選一組填入，如 Facebook 相片頁與 Scratch；1.1.9：變更密碼頁一般填入只填目前密碼欄），新增編輯寬限期設定（5／10／30／60 分鐘，寬限內新增與編輯紀錄免再輸入主碼），儲存對話框可選擇既有帳號更新密碼（擴充功能 1.2.0：符合網站的紀錄優先、全部紀錄可搜尋，網站不符時警示確認，舊密碼不保留；桌面填入亂數密碼後儲存對話框會提示此選項，不自動另存新紀錄）；升級後請重新連接瀏覽器並重新載入擴充功能。[下載與發行說明](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.1) 0.7.2（擴充功能 1.2.2）修正桌面填入完成後 App 黑畫面且未退到背景（macOS 改 App 層級隱藏、前景還給瀏覽器），支援嵌入頁框內的登入表單填入、儲存與亂數密碼（例如巴哈姆特會員登入彈窗；頁框網站與頂層網站都須啟用，紀錄以頁框網站比對），從其他帳號填入後可選擇將目前網站新增為該紀錄的網站連結；升級後請重新連接瀏覽器並重新載入擴充功能。[下載與發行說明](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.2) 0.7.3（擴充功能 1.2.3）桌面表單辨識改為評分制：依 autocomplete、欄位類型、名稱、標籤、placeholder、表單結構、鄰近密碼欄與按鈕文字判定登入／註冊／變更密碼／兩步驟，無 form 標籤、標示不清、同頁多組表單或開放式 shadow DOM 內的登入欄位不再一律拒絕，無法判定時明示原因（驗證碼、註冊表單、信心不足等）；修正選擇其他帳號與既有帳號搜尋欄輸入注音中文時組字解體（主清單與自動填入搜尋同步修正）。升級後請重新連接瀏覽器並重新載入擴充功能。[下載與發行說明](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.3) 0.7.4（擴充功能 1.2.5）修正填入亂數密碼後 App 來不及選擇儲存就消失：生成完成延後退到背景，App 保持前景直到儲存對話框完成、取消或 90 秒逾時才退回瀏覽器（原本正在使用 App 則不隱藏；儲存請求未在 30 秒交接窗內到達時自動退回，popup 可重試儲存）；設定新密碼頁同頁另有登入表單或嵌入頁框時，先點一下新密碼欄再開啟選單，聚焦的新密碼與確認欄組優先判定並填入，未聚焦且多組同樣可能時仍拒絕；電子發票平台把密碼稱為驗證碼（密碼）時，原／新／再次輸入驗證碼（密碼）三欄判定為變更密碼組（一般填入只填原密碼、亂數填入只填新兩欄），同頁變更電子信箱與圖形驗證碼欄不干擾，單獨驗證碼欄與一次性代碼仍拒絕。升級後請重新連接瀏覽器並重新載入擴充功能。[下載與發行說明](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.4) 0.7.5（擴充功能 1.2.6）新增表單結構匯出與回歸語料：辨識失敗或填錯時，可在擴充功能選單按「複製表單結構（去識別化）」，把去識別化 JSON 複製到剪貼簿貼回回報，不必再靠截圖推測欄位結構；匯出只含網站來源（不含路徑與查詢字串）、候選欄位形狀與關鍵字分類、遮蔽後標籤、可見性判定與原因、頁框來源與啟用狀態、四種假設評分與拒絕原因，永不讀取或包含欄位值，不自動上傳、不寫入保管庫、不新增權限，未啟用網站與未啟用嵌入頁框不讀取內容。既有八個誤判案例（FB 雙表單、Scratch 隱藏組、Meta／Google 變更密碼、巴哈姆特頁框、翰林登入、Board Game Arena 聚焦組、電子發票驗證碼（密碼）、單獨驗證碼）已做成合成 DOM 回歸語料併入測試，改評分先跑完整語料。升級後請重新連接瀏覽器並重新載入擴充功能。[下載與發行說明](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.5) 0.7.6（未發行，擴充功能 1.2.14）在 HTTPS 網頁右鍵選單新增 ArgoVault 子選單：從 ArgoVault 填入、儲存此網站密碼到ArgoVault、填入亂數密碼、複製表單結構（去識別化）與 ArgoVault 網站設定，右鍵點擊的頁框優先處理，未啟用網站與頁框仍不讀取內容。右鍵填入與儲存不再開啟 popup 視窗，直接在背景執行、只有 App 對話框出現；App 對話框在瀏覽器後等待時會開啟提示 popup，請點 ArgoVault 圖示把視窗叫到前景；網站或頁框未啟用、表單無法辨識、App 未連接、請求取消／忙碌／逾時或對話框未能呈現時，popup 會逐一說明具體原因並提供啟用，不會靜默失敗；未啟用網站儲存仍只開啟 App 空白對話框、不讀取頁面。亂數密碼、結構匯出與網站設定維持 popup，工具列圖示行為不變。另新增提醒與錯誤訊息需確認設定（預設關閉），擴充功能 popup 視窗失去焦點後自動關閉（進行中操作與待重試儲存的亂數密碼除外），避免在背景累積。升級後請重新連接瀏覽器並重新載入擴充功能。App 對話框呈現後不因視窗被遮住、失去焦點或手動點圖示叫回前景而取消，只由明確操作或 90 秒逾時結束。儲存對話框的生物辨識只負責解鎖，通過後停留顯示既有帳號清單，由使用者選擇更新既有帳號或明確按「儲存」新增，不自動存入。macOS 上填入／儲存／亂數請求會主動把 App 視窗帶到前景（經 LaunchServices 啟用既有實例並以 NSApplication.activate() 聚焦），不再需要手動點 Dock 圖示；系統仍拒絕啟用時以 Dock 跳動提示，waiting popup 保留為後備。

0.7.5 提供 Android arm64-v8a APK（版本碼 7005）、Windows x64 安裝程式與 MSI、Apple Silicon Mac `.dmg`、Debian／Ubuntu amd64 `.deb`。Linux（Ubuntu 26.04、GNOME Wayland）已實機驗證啟動與單一實例、解鎖、紀錄編輯與搜尋、Chrome 連接與中斷／重新連接、逐站啟停、擴充功能儲存、非標準表單拒絕、備份匯出與匯入、CSV 預覽、損毀檔救援與紀錄刪除；0.6.0 桌面自動填入因擴充功能函數序列化問題失效，0.6.1 已修正（擴充功能 1.1.1），一併修正 Linux 深色模式下拉選單白底白字、損毀保留檔刪除提示與密碼遮罩溢出；0.6.1 未實機安裝驗證。Windows 11 已於 2026-12-21 以 0.6.1 實機驗證 Edge 連接、自動填入與儲存（Chrome 未驗證），macOS 瀏覽器實際連接與填入尚未實機驗證；0.6.5 外觀設定已於 2026-12-21 在 Linux 實機驗證通過；0.6.6 新圖示實際顯示尚未實機驗證；Android 自動填入實際填入與多連結流程已於 2026-12-20 在 SM-T500（Android 12）手動實測通過；0.6.3 浮動視窗切換密碼庫與搜尋未綁定紀錄、0.6.4 全程浮動選單與預設上次選擇的密碼庫已於 2026-12-21 在 SM-A1760（Android 17）以 adb 實機驗證通過，惟生物辨識就地路徑本輪未上實機；生物驗證已於 2026-12-20 由使用者確認驗證通過（裝置與細節未提供）；桌面安裝檔未經程式碼簽署或 Apple 公證，SmartScreen 與 Gatekeeper 可能顯示警告。

F-Droid 於 2026-12-09 關閉了 0.3.6 的收錄申請。目前可從上述 GitHub Release 下載 Android 版。[F-Droid 維護者回覆](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/61406#note_4434594936)

ArgoVault（原名 PyPasswords）是原 Python 命令列程式 `PyPasswords.py` 的 HTML 重寫版。所有資料只存在本機，以主碼加密；前端是單一檔案 `src/index.html`，使用原生 JavaScript，沒有任何外部相依，也沒有網路請求（`fetch`、`XMLHttpRequest`、`WebSocket`）。App 只在兩種情況開啟連線，都由 Rust 端處理：使用者啟動裝置同步時的區域網路連線，以及桌面瀏覽器擴充功能把待儲存的登入資料交給 App 時的本機連線。  

在瀏覽器直接開啟時，資料存於 `localStorage`；在 Tauri 內執行時，資料存於 App 私有資料目錄，兩種模式依 `window.__TAURI__` 自動切換。  

### 功能

- 多設定檔：建立、解鎖、匯入、刪除；每個設定檔各自擁有一組主碼。  
- 紀錄管理：新增、編輯、單筆刪除、多選刪除、依帳號名稱、帳戶類型、姓名或登入帳號搜尋；欄位含選填的專屬登入帳號、多個網站網址與逐筆編輯的備註；同一紀錄可連結多個網站與多個 App。  
- 生成密碼：長度 12 至 64，必須同時含小寫、大寫、數字與符號；可選擇是否顯示強度評估。  
- 備份：匯出加密檔 `.bin` 與雜湊檔 `.sha256`；可設定備份提醒；發現 `.bin.damaged` 保留檔時可匯出、嘗試救援為新設定檔或刪除。  
- 匯入 CSV：支援中文格式、Chrome CSV、Bitwarden CSV 與常見英文欄位；匯入前預覽新增、重複、衝突與略過筆數，預設略過重複與衝突，TOTP 等不支援欄位不會保存。  
- 管理資料：轉換加密格式、變更主碼、刪除資料庫。  
- 生物辨識解鎖（選用）：支援 Android、macOS（Touch ID）與 Windows（Windows Hello）。每個設定檔可在「更多」啟用，之後解鎖頁出現生物辨識按鈕；主碼永遠可用；查看、新增、編輯、刪除等需再輸入主碼的對話框也可用生物辨識驗證。Android 上已啟用的設定檔以生物辨識為預設：開啟 App 或回到前景時，解鎖頁直接跳出驗證，上述對話框亦同，不必先點按鈕；按「改用主碼」即可改輸入主碼。  
- 自動填入（僅 Android，選用）：在系統設定選 ArgoVault 為自動填入服務後，於 Chrome 登入頁或支援自動填入的 App 點欄位即出現建議，解鎖（主碼或生物辨識）後只列出網址符合或已連結該 App 的紀錄（每筆顯示帳號名稱與帳戶類型），點選即填入；每次填入都要解鎖；手動展開全部紀錄並選取未符合者時，可選擇連結該網站或 App，或只填入。全程不切換到 ArgoVault 畫面：解鎖（主碼或生物辨識）、切換密碼庫、選取紀錄與連結詢問都在原畫面上的浮動選單完成，預設使用上次選擇的密碼庫；上次選擇的設定檔若已啟用生物辨識且恰有一筆符合的紀錄，直接填入。
- Android 8 以上支援儲存網站與原生 App 的登入資料，也可將 App 連結至既有紀錄。操作步驟見[在 Android 登入後儲存密碼](#在-android-登入後儲存密碼)。
- macOS、Windows 與 Linux 可透過 Chrome 或 Edge 擴充功能儲存與填入網站密碼，並可在設定中斷連接。操作步驟見[從桌面 Chrome 或 Edge 儲存與填入網站密碼](#從桌面-chrome-或-edge-儲存與填入網站密碼)。
- 裝置同步（App 版）：在同一區域網路的兩台裝置之間，以 6 位數配對碼傳送整個設定檔的加密檔。不做逐筆合併；接收端可改設定檔名稱，覆蓋同名設定檔前會先確認。
- 介面語言：繁體中文、English、跟隨系統。  
- 設定集中於「設定」對話框，見下方「設定項目」。  

### 加密格式

三種格式皆由檔頭自我描述，沿用原 Python 版的檔案格式：  

| 名稱 | 檔案配置 | 金鑰衍生與加密 |
| --- | --- | --- |
| PWV1（Fernet） | `SALT(16)` + Fernet token | PBKDF2-HMAC-SHA256，600000 次 |
| PWV2 | `"PWV2"` + `SALT(16)` + `NONCE(12)` + 密文 | PBKDF2-HMAC-SHA256，600000 次，AES-256-GCM |
| PWV3（預設） | `"PWV3"` + `0x01` + `SALT(16)` + `NONCE(12)` + 密文 | Argon2id（19456 KiB、2 次迭代、1 lane），AES-256-GCM |

明文為 JSON：`{"records":[...]}`。Argon2id 為自行以 JavaScript 實作，執行於 Web Worker，運算期間畫面不會凍結，但總運算時間不會比主執行緒快。  

### 安全設計

- 解鎖後記憶體只保留清單中繼資料；查看密碼、編輯、新增、刪除、匯入 CSV、變更主碼、轉換格式都要再輸入一次主碼。「查看密碼前需再次輸入主碼」可在設定中關閉，此時解鎖後會保留不可匯出的金鑰直到鎖定。「編輯寬限期」預設關閉，可選 5、10、30、60 分鐘：解鎖或驗證主碼／生物辨識後起算，寬限內新增與編輯紀錄（含儲存變更）不需再次驗證，期間操作不延長；到期、鎖定、切換設定檔、變更主碼或轉換格式即失效。刪除、匯入 CSV、變更主碼、轉換格式不在寬限內，查看密碼依其專屬設定。瀏覽器與 Android 的儲存對話框不適用編輯寬限期：每個儲存請求都須以主碼或生物辨識解鎖一次，同一對話框內解鎖後選擇既有帳號、確認更新與寫入不重複驗證。  
- 密碼預設遮罩，顯示後自動隱藏；閒置與切到背景後自動鎖定，時間可在設定中調整。  
- 寫入時先寫暫存檔並讀回比對，確認已寫入儲存裝置、通過檢查才取代原檔，並保留 `.bak`。  
- 刪除用 PIN（選用）：刪除資料庫、單筆刪除、多選刪除時須輸入；PIN 以 PBKDF2-SHA256 雜湊儲存。  
- Android 主畫面可在設定中禁止截圖與螢幕錄影，新安裝時預設開啟。自動填入驗證畫面與儲存彈窗一律啟用這項保護。
- 生物辨識解鎖（選用）：主碼以通過生物辨識才能使用的金鑰加密後存放。Android 使用需要強生物辨識（Class 3）的 Keystore 金鑰，macOS 使用 Secure Enclave 金鑰，Windows 使用 Windows Hello 金鑰。在 Android 與 macOS，新增指紋會使註冊失效。主碼變更時自動重新註冊或停用。便利功能，強度低於主碼。  
- 自動填入（僅 Android，選用）：鎖定時不洩漏任何帳號，只提供需驗證的建議；網站的請求網域須等於紀錄網址的主機或其子網域才列入預設清單（`evil-example.com` 不符合 `example.com`），其他紀錄須手動展開並顯示警告；切到背景或閒置 90 秒即取消。以生物辨識就地驗證且恰有一筆符合時直接填入，不再顯示清單。
- 原生 App 回填時會核對已連結 App 的套件名稱與簽署憑證。簽章不同時會顯示警告，並從預設清單排除該紀錄。
- 編輯中切到背景不會取消編輯或鎖定，但密碼欄會改回遮罩，逾 5 分鐘才取消編輯。  
- 全頁禁止選取文字，密碼只能用複製鈕取得；複製後可選擇是否提醒清除剪貼簿。  

### 設定項目

語言、預設加密格式、解鎖時自動轉換為預設格式、啟用密碼強度檢查、生成密碼預設長度、禁止截圖與螢幕錄影、閒置自動鎖定、切到背景後鎖定、查看密碼顯示時間、查看密碼前是否再次輸入主碼、編輯寬限期、自動填入的帳號欄位（僅 Android）、複製密碼後提醒清除剪貼簿、刪除用 PIN。設定存於 `settings.json`（另含上次使用的設定檔名稱，解鎖頁會預先選取它），不加密，PIN 只存雜湊。  

### 在 Android 登入後儲存密碼

從 0.3.5 起，點 Android 系統的「儲存」後，可直接在原網站或 App 上方的 ArgoVault 彈窗儲存密碼。

1. 先在 ArgoVault 建立設定檔，再到 Android 系統設定將 ArgoVault 選為自動填入服務。使用 Chrome 時，也要在 Chrome 的自動填入設定選擇「使用其他自動填入服務」。
2. 在支援自動填入的網站或 App 送出登入表單，點 Android 提示中的「儲存」。在 ArgoVault 彈窗核對網站網址或 App 名稱與套件名稱，確認或補上登入帳號，然後選擇設定檔。
3. 輸入該設定檔的主碼，點「儲存」。彈窗預選上次使用的設定檔，若該設定檔已刪除則選清單第一個。帳號已有值且預選設定檔已啟用生物辨識時，會直接提示驗證。要先修改帳號或設定檔，可點「改用主碼」回到彈窗。

同一來源與帳號的密碼已有紀錄時，相同密碼會略過，密碼有變更則會先詢問是否更新；有多筆符合時改為在彈窗選擇要更新的紀錄。帳號未帶入、與既有紀錄不同，或想把新密碼存到另一筆紀錄時，可按「選擇既有帳號更新」：先以主碼或生物辨識解鎖，符合此來源的紀錄優先列出、全部紀錄可搜尋，選定後會明示將覆蓋的紀錄（名稱、帳號、網站或 App），來源不符時另有警示，確認後只更新密碼，帳號與連結不變，舊密碼不會保留。若原生 App 還沒有對應紀錄，而設定檔內恰有一筆相同帳密，在連結提示點「確認」會連結到那筆紀錄，點「取消」會另存一筆。要放棄整次儲存，可按 Android 返回鍵。往後可在紀錄詳情查看已連結的 App，也可在編輯時移除連結。

儲存完成或在帳號與主碼畫面點「取消」後，彈窗會關閉。若在儲存前切到背景或請求逾時（90 秒），請重新送出登入表單。

註冊或變更密碼時，自動填入選單另有「生成亂數密碼並填入」：不需解鎖，依生成密碼設定（長度）生成並填入密碼與確認欄（同一值），不更動目前密碼欄；送出表單後系統會提示儲存到 ArgoVault，請完成儲存（更新確認與連結沿用上述流程），否則亂數密碼遺失將無法復原。改密碼時可在儲存彈窗按「選擇既有帳號更新」把亂數密碼存到既有紀錄；Android 的系統儲存提示不標示密碼是否為亂數生成，若生物辨識自動跳出且想改既有帳號，請先點「改用主碼」取消自動儲存，再按「選擇既有帳號更新」以生物辨識或主碼解鎖選擇。一般登入表單不會出現生成選項。

### 從桌面 Chrome 或 Edge 儲存與填入網站密碼

1. 將 macOS 的 ArgoVault.app 放入「應用程式」，或在 Windows 執行安裝程式（EXE 或 MSI）。Windows 版需要 WebView2 Runtime。開啟 ArgoVault，先建立一個設定檔。
2. 在 App 的「設定」按「連接 Chrome／Edge」，複製顯示的資料夾路徑。開啟 Chrome 的 `chrome://extensions` 或 Edge 的 `edge://extensions`，啟用開發人員模式，選「載入未封裝項目」並選取該資料夾。兩個瀏覽器都要使用時，各載入一次。
3. 在要使用的 HTTPS 登入頁開啟 ArgoVault 擴充功能，按「在此網站啟用儲存與填入」，並接受瀏覽器的網站權限。可從同一處逐站停用。填入時按「從 ArgoVault 填入」，在 App 解鎖並選擇符合該網站的紀錄；擴充功能不會取得紀錄清單，填入後不會自動送出表單。填入或儲存完成（或取消）後，若先前並未在使用 ArgoVault（例如從瀏覽器點擴充功能叫起），App 會退到背景回到瀏覽器（macOS 為整個 App 隱藏，前景還給瀏覽器），程序續留供下一次請求；點 Dock／工作列圖示或再啟動一次可叫回視窗。先前正在使用 App 則不隱藏。從其他帳號填入（紀錄網站不符、經警示確認）完成後，App 會詢問是否將目前網站新增為該紀錄的網站連結，同意才寫入，拒絕不變更；連結後下次同站即列符合網站，不再詢問。
4. 輸入並提交密碼後，在擴充功能視窗核對網站與帳號，再按「開啟 ArgoVault」。App 可從關閉狀態啟動。選擇設定檔，核對或補上帳號，以主碼或該設定檔已啟用的生物辨識完成儲存。同一來源與帳號的相同密碼會略過，密碼有變更會另行詢問是否更新；有多筆符合時改為在對話框選擇要更新的紀錄。帳號未帶入、與既有紀錄不同，或想把新密碼存到另一筆紀錄時，可按「選擇既有帳號更新」：先以主碼或生物辨識解鎖，符合此網站的紀錄優先列出、全部紀錄可搜尋，選定後會明示將覆蓋的紀錄（名稱、帳號、網站），網站不符時另有警示，確認後只更新密碼，帳號與網站連結不變，舊密碼不會保留。非登入頁開啟的空白儲存對話框同樣可用。也可以在 HTTPS 網頁上右鍵，選 ArgoVault 子選單的「儲存此網站密碼到ArgoVault」（子選單另有從 ArgoVault 填入、填入亂數密碼、複製表單結構（去識別化）與 ArgoVault 網站設定，右鍵點擊的頁框優先處理），或右鍵擴充功能圖示選同一項目：已啟用網站會把目前表單的帳號與密碼交給 App 儲存對話框確認（兩步驟登入的密碼頁帳號可於對話框補上或修改，密碼欄可顯示／隱藏並修改）；頁面沒有可擷取的密碼欄（例如網站首頁）或網站未啟用時，不讀取頁面，只把網站來源帶入對話框，帳號與密碼由你在對話框自行填入。註冊或變更密碼時，右鍵選「填入亂數密碼」：App 核對網站後依生成密碼設定（長度）生成，填入新密碼與確認欄（同一值），不更動目前密碼欄、不自動送出，接著開啟儲存對話框並提示可選擇既有帳號更新（此時不自動以生物辨識另存新紀錄）；改密碼時選既有帳號確認即完成儲存，註冊新帳號則直接按「儲存」。請先完成儲存再送出表單：App 會保持前景直到儲存對話框完成、取消或 90 秒逾時才退回瀏覽器（原本正在使用 App 則不隱藏）。同頁另有登入表單或嵌入頁框時，先點一下新密碼欄再開啟選單，聚焦組優先判定。一般登入表單（目前密碼欄）不會填入亂數密碼。

擴充功能填入支援恰有一個密碼欄的標準登入表單與兩步驟登入，表單在嵌入頁框內也可以（例如論壇頁的會員登入彈窗是帳號站登入頁，或帳號站自身嵌入登入頁框）；生成亂數密碼支援標示為新密碼的欄位（可加確認欄）或恰有兩個未標示密碼欄的註冊表單，變更密碼表單只填新密碼與確認欄，頁框內表單同樣適用。頂層網站與頁框網站都必須先啟用儲存與填入：頁框網站未啟用時，擴充功能會明示兩個來源並請你啟用頁框網站後再繼續，不會先讀取頁框內容。紀錄一律以頁框網站比對與儲存，App 對話框同時顯示頁框與頂層網站，從其他帳號填入的警示亦然；多個頁框無法判定時請先點一下要填入的欄位。一次性驗證碼欄與無法辨識的表單會安全拒絕。網站授權按 HTTPS 來源區分，包含連接埠，只逐站請求，不要求全站常駐權限。同時有多個密碼欄的表單，以及沒有觸發表單提交事件的登入流程不會觸發提示。分頁式登入若只提供密碼，請在 App 補上帳號。擴充功能只保存已啟用的網站清單，待確認的帳密存於記憶體，逾時即失效。表單辨識失敗或填錯時，在已啟用網站開啟擴充功能選單，按「複製表單結構（去識別化）」可把去識別化 JSON 複製到剪貼簿：內容只有網站來源（不含路徑、查詢字串與片段）、候選欄位的類型與 autocomplete、name／id 關鍵字分類、標籤與 placeholder 前 30 字（先掃描，含電子信箱格式、連續數字 6 位以上或本次選單處理過的帳號者整段遮蔽）、可見性判定與原因（尺寸、display、visibility、opacity、遮罩）、聚焦、表單編號、與密碼錨點的距離、頁框數量與各自來源及啟用狀態、登入／註冊／變更密碼／兩步驟四種假設的評分、領先差距與拒絕原因、擴充功能版本與當次操作。匯出永不讀取或包含任何欄位值，不含頁面全文、cookie 或 localStorage，只寫入剪貼簿，不自動上傳、不寫入保管庫；未啟用網站不讀取頁面，未啟用嵌入頁框只列來源、不讀取其內容。貼出前請再看一次內容。更新 App 後，可在瀏覽器擴充功能頁重新載入 ArgoVault 以套用新版。

### 在瀏覽器執行

```
git clone https://github.com/HaveLightII/ArgoVault.git
cd ArgoVault
open src/index.html
```

瀏覽器版資料綁定該瀏覽器與網址來源，更換瀏覽器或清除網站資料即遺失，請定期匯出備份。  

### 建置

需求：Node.js 24 以上、Rust（含 `aarch64-linux-android` 目標）、JDK 17、Android SDK 與 NDK（目前使用 NDK `27.2.12479018`）。  

```
export ANDROID_HOME="$HOME/Android/Sdk"
export NDK_HOME="$ANDROID_HOME/ndk/27.2.12479018"
cd ArgoVault
npm install
npm run tauri android build -- --apk --target aarch64
```

輸出為 `src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-unsigned.apk`，需自行對齊並簽署後才能安裝（例如以 uber-apk-signer）。改了 `src/index.html` 必須重新建置；建置時會自動複製一份給自動填入畫面與儲存彈窗（`assets/argovault-af.html`，為建置產物，不納入版控）。

macOS 版（只能在 Mac 上建置；Ubuntu 僅建置 Linux 與 Android）：  

```
export APPLE_SIGNING_IDENTITY="ArgoVault Local Signing"
npm run build:macos
```

固定簽章身分可避免 adhoc 建置使 macOS 本機網路權限失效（區網同步 `No route to host`）。自簽憑證建立、CI secret 設定與驗證步驟見 [docs/macos-signing.md](docs/macos-signing.md)。  

Windows 版（需要 Microsoft C++ Build Tools 與 WebView2 Runtime）：  

```
npm run tauri build
```

輸出為 `src-tauri\target\release\bundle\` 下的 `.msi` 與 `-setup.exe`。  

Linux（amd64）`.deb`：  

```
npm run tauri build -- --bundles deb
```

輸出為 `src-tauri/target/release/bundle/deb/ArgoVault_<版本>_amd64.deb`，以 `sudo apt install ./ArgoVault_<版本>_amd64.deb` 安裝。Linux 版沒有生物辨識解鎖，桌面填入以主碼解鎖。  

Android 版已在三星 arm64 實機測試；macOS 與 Windows 版已實機測試基本功能與生物辨識解鎖；Linux `.deb` 只確認程式可啟動。  

### 專案結構

| 路徑 | 說明 |
| --- | --- |
| `src/index.html` | 全部前端（介面、加密、儲存層） |
| `src-tauri/` | Tauri 2 專案（Rust、設定、權限、圖示）；`src/sync.rs` 為裝置同步，`macos/bio.swift` 為 Touch ID |
| `src-tauri/gen/android/` | Android 專案，含 `MainActivity.kt`（狀態列內縮、禁止截圖、返回鍵）、`PwBio.kt`（生物辨識橋接）、`ArgoAutofillService.kt` 與 `AutofillAuthActivity.kt`（自動填入服務與驗證畫面）、`AutofillSaveActivity.kt`（儲存彈窗）、`WebsiteSave.kt`（待儲存登入資料的暫存與票證）、`VaultFiles.kt`（設定檔寫入與版本檢查）、`res/layout/autofill_item.xml`（建議按鈕版面） |
| `browser-extension/`、`src-tauri/src/browser/` | 桌面 Chrome／Edge 擴充功能與原生通訊 |
| `tests/` | Node 測試（`npm test`）與介面測試（`tests/ui/run.mjs`，`npm run test:ui`） |
| `fastlane/`、`fdroid/` | F-Droid 商店資料、建置設定與送審說明 |
| `HANDOFF.md` | 開發交接文件 |

### 已知限制

- JavaScript 無法保證覆寫字串記憶體，只能縮短存留時間。  
- 刪除用 PIN 只防誤刪與旁人操作，不是存取控制；設定檔不加密。  
- 解除安裝 App 會清空資料；更換簽章前務必先匯出備份。Android 的雲端備份與裝置對裝置移轉不包含 ArgoVault 的資料，換手機時請用匯出備份或裝置同步。  
- 舊版 App 可開啟含新欄位的資料庫，但忽略專屬登入帳號與第二個以後網址；在舊版編輯紀錄後，新欄位可能遺失或過期。  
- 自動填入：Chrome 須在「設定 › 自動填入和密碼 › 自動填入設定」選「使用其他自動填入服務」，否則不會呼叫 ArgoVault。第三方 App 的相容性取決於登入欄位是否支援 Android 自動填入；只有帳號欄的頁面不會出現建議，先填帳號、下一頁才填密碼的登入只能在密碼頁填入密碼；不使用公共尾碼清單，網址不要填 `co.uk` 這類；填入的帳號優先取專屬「登入帳號」，舊紀錄才依設定取「帳號名稱」或「連結帳戶」。

### 路線圖

- 以 WebAssembly 版 Argon2 取代 JavaScript 實作以縮短運算時間。  

### 作者

- [@HaveLightII](https://github.com/HaveLightII)  

### 授權

GPL-3.0 license  

[回到頂端](#argovault)  

---

## English

### Overview

Version 0.6.0 adds desktop Chrome / Edge autofill and disconnect, linking a manually chosen Android autofill record to a website or app, a dedicated login username, multiple website URLs, per-item note editing, CSV preview with duplicate detection, damaged-file rescue and backup reminders. Version 0.6.1 fixes desktop autofill and three other defects found in Linux device testing, with extension 1.1.1. Version 0.6.2 fixes Android not locking after going to background as configured. Version 0.6.3 lets you switch vaults from the autofill window, and separates matching from other records with search for unlinked logins. Version 0.6.4 keeps autofill entirely in the floating menu instead of opening the app screen, and defaults to the last vault you chose. Version 0.6.5 adds an appearance setting (follow system / light / dark) and documents what to do when Edge shows the extension as disabled after reloading. Version 0.6.6 gives the app a rounded icon and uses the same icon for the browser extension. Version 0.6.7 fixes desktop browser connection failing. Version 0.6.8 lets the desktop extension (1.1.5) fill two-step sign-ins without choosing the account twice, fill directly from the toolbar icon, and fill from other accounts (with a warning when the site does not match), and tries biometric unlock first on desktop; after upgrading, reconnect the browser and reload the extension. Version 0.6.9 lets the desktop extension (1.1.6) manually save the current site's password, hides the app window and returns to the browser after filling or saving, lists all candidate addresses when sharing for LAN sync, and documents stable macOS code signing; after upgrading, reconnect the browser and reload the extension. [Download and release notes](https://github.com/HaveLightII/ArgoVault/releases/tag/0.6.9) Version 0.7.0 generates and fills a random password into the password and confirmation fields when registering or changing a password (desktop extension 1.1.7 and Android autofill), with a save prompt afterwards; the desktop extension can also open the save dialog from non-sign-in pages or sites that are not enabled, for you to type the credentials; after upgrading, reconnect the browser and reload the extension. [Download and release notes](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.0) Version 0.7.1 fixes sign-in field detection (extension 1.1.8: only one group is filled when a page has two sign-in forms, such as Facebook photo pages and Scratch; 1.1.9: change-password pages fill only the current password field), adds an edit grace period setting (5/10/30/60 minutes; adding and editing records within the grace period does not ask for the master password again), and lets the save dialog update an existing account (extension 1.2.0: records matching the website come first, every record is searchable, a website mismatch warns before overwriting, and the old password is not kept; after filling a generated password on desktop, the save dialog points to this option instead of auto-saving a new record); after upgrading, reconnect the browser and reload the extension. [Download and release notes](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.1) Version 0.7.2 (extension 1.2.2) fixes the app showing a black screen and staying in the foreground after desktop fill completes (macOS now hides at the app level and returns focus to the browser), supports filling, saving and generated passwords for sign-in forms inside embedded frames (such as the Bahamut member sign-in modal; both the frame site and the top site must be enabled, and records are matched against the frame site), and lets you add the current website as a link on a record after filling from another account; after upgrading, reconnect the browser and reload the extension. [Download and release notes](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.2) Version 0.7.3 (extension 1.2.3) makes desktop form recognition scored: autocomplete, field type, name, labels, placeholders, form structure, proximity to the password field and button wording decide sign-in / registration / change-password / two-step readings, so formless or poorly labelled pages, pages with several forms, and sign-in fields inside open shadow DOM are no longer refused outright, and undecidable pages say why (one-time code, registration form, low confidence). Fixes Zhuyin composition breaking apart in the other-accounts and existing-account search fields (main list and autofill search fixed too). After upgrading, reconnect the browser and reload the extension. [Download and release notes](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.3) Version 0.7.4 (extension 1.2.5) fixes the app disappearing after filling a generated password before you can choose how to save: returning to the browser is deferred, and the app stays in the foreground until the save dialog is finished, cancelled, or times out after 90 seconds (it still stays if you were already using the app; if the save request does not arrive within a 30-second handoff window, the app returns automatically and the popup can retry saving). On set-a-new-password pages that also contain a sign-in form or embedded frame, click the new-password field first: that focused new/confirmation pair wins and is filled, while several equally plausible unfocused groups are still refused. When the e-invoice platform labels the password itself 驗證碼（密碼）, the original/new/repeat fields read as a change-password group (saved fill writes only the original field, generated fill only the new pair), the email-change and graphic-captcha fields beside it do not interfere, and a bare code field or one-time code is still refused. After upgrading, reconnect the browser and reload the extension. [Download and release notes](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.4) Version 0.7.5 (extension 1.2.6) adds form-structure export and a regression corpus: when recognition fails or fills the wrong group, choose **Copy form structure (de-identified)** in the extension menu to copy de-identified JSON to the clipboard for a bug report, instead of guessing the field structure from a screenshot. The export holds only the site origin (no path or query), candidate field shapes with keyword classification, masked labels, visibility verdicts with reasons, frame origins with their enabled state, and the four hypothesis scores with rejection reasons; it never reads or includes field values, never uploads automatically, never writes to the vault, adds no permission, and reads nothing from sites or embedded frames that are not enabled. The eight known misrecognition cases (Facebook double form, Scratch hidden group, Meta / Google change-password, Bahamut frame, Hanlin sign-in, Board Game Arena focused group, e-invoice 驗證碼（密碼）, lone verification code) are now synthetic-DOM regression cases in the test suite, and scoring changes run the whole corpus first. After upgrading, reconnect the browser and reload the extension. [Download and release notes](https://github.com/HaveLightII/ArgoVault/releases/tag/0.7.5) Version 0.7.6 (unreleased, extension 1.2.14) adds an ArgoVault submenu to the right-click menu on HTTPS pages: Fill from ArgoVault, Save this site's password to ArgoVault, Fill a generated password, Copy form structure (de-identified), and ArgoVault site settings. The frame you right-clicked is handled first, and sites or frames that are not enabled are still never read. Right-click fill and save no longer open a popup window: they run in the background and only the app dialog appears; if the app dialog is waiting behind the browser, a prompt popup asks you to click the ArgoVault icon to bring its window forward; a popup also explains the specific reason and offers enabling when a site or frame is not enabled, a form cannot be recognised, the app is unreachable, or the request was cancelled, busy, expired, or its dialog could not be presented, so nothing fails silently. Saving on a site that is not enabled still opens only the blank app dialog and reads nothing from the page. Generated passwords, structure export and site settings keep their popup, and the toolbar icon is unchanged. It also adds a setting to require confirmation for reminder and error messages (off by default), and extension popup windows now close when they lose focus (except mid-operation or while a generated password still needs its save retried) instead of piling up in the background. After upgrading, reconnect the browser and reload the extension. Once presented, an app dialog is not cancelled by the window being covered, losing focus, or being brought forward by clicking the app icon; only an explicit action or the 90-second timeout ends it. In the save dialog, biometrics only unlock: after verification the dialog stays open listing existing accounts, and nothing is written until you choose an account to update or explicitly press Save to add a new record. On macOS, fill/save/generate requests now bring the app window to the foreground (activating the running instance through LaunchServices and focusing with NSApplication.activate()) instead of requiring a manual Dock click; if the system still refuses activation, the Dock icon bounces and the waiting popup remains as a fallback.

Release 0.7.5 includes an Android arm64-v8a APK (version code 7005), Windows x64 setup EXE and MSI, an Apple Silicon Mac `.dmg`, and a Debian/Ubuntu amd64 `.deb`. Linux (Ubuntu 26.04, GNOME Wayland) has been verified on a physical device for startup and single-instance behaviour, unlocking, record editing and search, Chrome connect and disconnect/reconnect, per-site enable and disable, extension saving, non-standard form rejection, backup export and import, CSV preview, damaged-file rescue and record deletion. Desktop autofill in 0.6.0 was broken by an extension function-serialization issue; 0.6.1 fixes it (extension 1.1.1), together with white-on-white Linux dark-mode dropdowns, the damaged-file deletion prompt and password mask overflow. Version 0.6.1 has not been verified installed on a physical device. Edge connection, filling and saving on Windows 11 were verified with 0.6.1 on 2026-12-21 (Chrome not verified); macOS browser connection and filling have not yet been verified, the 0.6.5 appearance setting was verified on Linux on 2026-12-21, and the new 0.6.6 icon has not yet been verified on a device. Android autofill filling and the multi-link flow were verified manually on an SM-T500 (Android 12) on 2026-12-20, and switching vaults and searching unlinked records in the 0.6.3 autofill window and the 0.6.4 floating-menu flow with last-vault default were verified over adb on an SM-A1760 (Android 17) on 2026-12-21, though the in-place biometric path was not exercised on a device in this round. The desktop installers are not code-signed or notarized by Apple, so SmartScreen and Gatekeeper may warn.

F-Droid closed the 0.3.6 submission on December 9, 2026. The Android APK is available from the GitHub release above. [F-Droid maintainer’s reply](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/61406#note_4434594936)

ArgoVault (formerly PyPasswords) is an HTML rewrite of the original Python command-line tool `PyPasswords.py`. All data stays on the device and is encrypted with a master password. The frontend is a single file, `src/index.html`, written in vanilla JavaScript with no external dependencies and no network requests (`fetch`, `XMLHttpRequest`, `WebSocket`). The app opens a connection in only two cases, both handled by the Rust side: a local-network connection when you start a device sync, and a connection on the same machine when the desktop browser extension hands a pending login to the app.  

Opened directly in a browser, data is kept in `localStorage`; inside Tauri it is stored in the app's private data directory. The mode is chosen automatically by checking `window.__TAURI__`.  

### Features

- Multiple profiles: create, unlock, import and delete; each profile has its own master password.  
- Record management: add, edit, delete, multi-select delete, and search by account name, account type, name or login username. Fields include an optional dedicated login username, multiple website URLs and per-item notes; one record can link to multiple websites and apps.  
- Password generator: length 12 to 64, always containing lowercase, uppercase, digits and symbols; strength rating can be turned off.  
- Backup: export the encrypted `.bin` plus a `.sha256` file, with an optional backup reminder. A retained `.bin.damaged` file can be exported, rescued as a new profile, or deleted.  
- CSV import: Chinese, Chrome, Bitwarden and common English headers are supported. A preview shows additions, duplicates, conflicts and skipped rows; duplicates and conflicts are skipped by default, and unsupported fields such as TOTP are not saved.  
- Data management: convert encryption format, change the master password, delete a database.  
- Biometric unlock (optional): available on Android, macOS (Touch ID) and Windows (Windows Hello). Enable it per profile under More; the unlock screen then shows a biometric button. The master password always works; the re-authentication dialogs (viewing, adding, editing, deleting and so on) also accept biometric verification. On Android an enrolled profile uses biometrics by default: the unlock screen shows the prompt as soon as the app opens or returns to the foreground, and so do those dialogs, with no extra tap; choose **Use master password** to type it instead.  
- Autofill (Android only, optional): after choosing ArgoVault as the autofill service in system settings, tapping a field on a Chrome login page or in an app that supports autofill shows a suggestion; after unlocking (master password or biometrics) only records whose URL matches or that are linked to the app are listed (each shows the account name and account type), and one tap fills the fields. Every fill requires unlocking. When you reveal all records and choose a non-matching one, you may link it to that website or app, or fill only. It never switches to the ArgoVault screen: unlocking (master password or biometrics), switching vaults, picking a record and the link prompt all happen in a floating menu over the current screen, defaulting to the last vault you chose. If that profile has biometric unlock enabled and a single record matches, it is filled in directly.
- Android 8 and later can save website and app logins and link an app to an existing record. [Save a password on Android](#save-a-password-on-android)
- On macOS, Windows and Linux, a Chrome or Edge extension can save and fill website passwords, and the browser can be disconnected in Settings. [Save and fill website passwords from desktop Chrome or Edge](#save-and-fill-website-passwords-from-desktop-chrome-or-edge)
- Device sync (app builds): transfer a profile’s encrypted file between two devices on the same local network using a 6-digit pairing code. Records are not merged. The receiving device can rename the profile and asks before overwriting one with the same name.
- UI language: Traditional Chinese, English, or follow the system.  
- Preferences are collected in one Settings dialog (see "Settings" below).  

### Encryption formats

Each format describes itself in the file header and follows the file formats of the original Python version:  

| Name | File layout | Key derivation and cipher |
| --- | --- | --- |
| PWV1 (Fernet) | `SALT(16)` + Fernet token | PBKDF2-HMAC-SHA256, 600000 iterations |
| PWV2 | `"PWV2"` + `SALT(16)` + `NONCE(12)` + ciphertext | PBKDF2-HMAC-SHA256, 600000 iterations, AES-256-GCM |
| PWV3 (default) | `"PWV3"` + `0x01` + `SALT(16)` + `NONCE(12)` + ciphertext | Argon2id (19456 KiB, 2 passes, 1 lane), AES-256-GCM |

The plaintext is JSON: `{"records":[...]}`. Argon2id is a hand-written JavaScript implementation that runs in a Web Worker: the UI no longer freezes during the computation, but total time is not shorter than on the main thread.  

### Security design

- After unlocking, only list metadata is kept in memory; viewing a password, editing, adding, deleting, importing CSV, changing the master password and converting the format each ask for the master password again. The check before viewing a password can be turned off in Settings; the app then keeps a non-extractable key in memory until it locks. The edit grace period is off by default and can be set to 5, 10, 30 or 60 minutes: it counts from unlocking or verifying with the master password or biometrics, and within it adding and editing records (including saving changes) needs no further verification; using it does not extend it. It ends on expiry, locking, switching profiles, changing the master password or converting the format. Deleting, importing CSV, changing the master password and converting the format are not covered; revealing a password follows its own setting. The browser and Android save dialog is not covered by the edit grace period: each save request must unlock once with the master password or biometrics, and within that dialog choosing an existing account, confirming the update and writing do not ask again.  
- Passwords are masked by default and hidden again automatically; the app locks after idle time or after being in the background, both configurable.  
- Writes go to a temporary file first, which is read back, compared and confirmed to have reached storage before it replaces the original; the original is kept as `.bak`.  
- Optional deletion PIN: required to delete a database, a single record or multiple records; stored as a PBKDF2-SHA256 hash.  
- On Android, you can block screenshots and screen recording in the main app; new installs have this on by default. The autofill authentication screen and save popup always use this protection.
- Optional biometric unlock: the master password is encrypted with a key that can be used only after biometric verification. Android uses a Keystore key that requires a strong (Class 3) biometric, macOS a Secure Enclave key, and Windows a Windows Hello key. On Android and macOS, enrolling a new fingerprint invalidates the enrollment. Changing the master password re-enrolls or disables it. A convenience feature, weaker than the master password.  
- Autofill (Android only, optional): while locked it exposes no accounts, only an authentication-required suggestion; for websites, the request domain must equal the record URL host or be a subdomain of it (`evil-example.com` does not match `example.com`), other records must be revealed manually with a warning; it is cancelled when the app goes to the background or after 90 seconds idle. After in-place biometric verification a single matching record is filled without showing the list.
- For native app autofill, ArgoVault checks the linked app’s package name and signing certificate. A certificate mismatch displays a warning and excludes the record from the default list.
- Going to the background while editing neither cancels the edit nor locks the vault, but the password field is masked again and the edit is cancelled after 5 minutes.  
- Text selection is disabled across the page, so passwords can only be taken with the copy button; a clipboard-cleanup reminder after copying is optional.  

### Settings

Language, default encryption format, auto-convert to the default format on unlock, password strength check, default generated length, block screenshots and screen recording, idle auto-lock, lock after background, password reveal time, re-entering the master password before revealing a password, the edit grace period, the field used as the autofill username (Android only), clipboard reminder after copying, and the deletion PIN. Settings are stored in `settings.json` (which also records the name of the last used profile, preselected on the unlock screen), unencrypted; only a hash of the PIN is stored.  

### Save a password on Android

Starting in 0.3.5, tap **Save** in the Android system prompt to save your password in an ArgoVault popup over the website or app where you signed in.

1. Create a profile in ArgoVault and select ArgoVault as the autofill service in Android settings. In Chrome, also select **Autofill using another service** in its autofill settings.
2. Submit a login form on a website or in an app that supports Android autofill, then tap **Save** in the Android prompt. In the ArgoVault popup, check the website address or the app name and package name, review or enter the username, and select a profile.
3. Enter the profile’s master password and tap **Save**. ArgoVault preselects the last profile used, or the first in the list if that profile was deleted. If the username is filled in and the selected profile has biometric unlock enabled, authentication starts automatically. Choose **Use master password** to edit the username or change profiles first.

For the same source and username, ArgoVault skips an identical password and asks before updating a changed one; if several records match, you choose which one to update in the popup. When the username was not carried over, differs from the existing record, or you want the new password on a different record, tap **Update an existing account**: unlock with the master password or biometrics, records matching this source come first and every record is searchable, and choosing one shows exactly which record will be overwritten (name, username, website or app), with an extra warning when the source does not match. Confirming updates only the password; the username and links stay unchanged and the old password is not kept. If an Android app has no matching record and exactly one record has the same credentials, tap **OK** in the link prompt to link the app or **Cancel** to save a separate record. Press Android Back to abandon the save. The record details show linked apps, and you can remove a link in the editor.

The popup closes when you finish or tap **Cancel** on the screen with the username and master password. If you leave it before saving or the request expires after 90 seconds, submit the login form again.

When registering or changing a password, the autofill menu also offers **Generate and fill a password**: no unlocking is needed, a password is generated with your generator settings (length) and filled into the password and confirmation fields with the same value, without changing the current password field. After you submit the form, the system offers to save it to ArgoVault; finish saving (update confirmation and linking work as above), or the generated password will be lost. When changing a password, use **Update an existing account** in the save popup to store the generated password on the existing record. Android's system save prompt does not say whether the password was generated, so if biometric auto-save pops up and you want to update an existing account, tap **Use master password** to cancel auto-save first, then choose **Update an existing account** and unlock with biometrics or the master password. Sign-in forms never offer the generate option.

### Save and fill website passwords from desktop Chrome or Edge

1. Move ArgoVault.app to Applications on macOS, or run the Windows installer (EXE or MSI). Windows requires the WebView2 Runtime. Open the app and create a profile.
2. In Settings, choose **Connect Chrome / Edge** and copy the folder path. Visit `chrome://extensions` in Chrome or `edge://extensions` in Edge, enable developer mode, and choose **Load unpacked**. Select the folder shown by the app. Repeat in each browser you use.
3. On an HTTPS login page, open the ArgoVault extension, choose **Enable save and fill for this site**, and grant the browser permission. Open the same menu to disable it for that site. To fill, choose **Fill from ArgoVault**, unlock in the app and choose a matching record. The extension never receives the record list, and the form is not submitted automatically. After filling or saving finishes (or is cancelled), if you were not already using ArgoVault (for example it was summoned from the browser), the app hides its window and returns focus to the browser while staying running for the next request; click its Dock or taskbar icon, or launch it again, to bring the window back. If you were already using the app, the window stays.
4. Enter and submit the password. Check the website and username in the extension window, then choose **Open ArgoVault**. This also starts the app if it is closed. Choose a profile, review or enter the username, and authenticate with the master password or enrolled biometrics. The app skips identical credentials and asks before updating a changed password for the same origin and username; if several records match, you choose which one to update in the dialog. When the username was not carried over, differs from the existing record, or you want the new password on a different record, choose **Update an existing account**: unlock with the master password or biometrics, records matching this website come first and every record is searchable, and choosing one shows exactly which record will be overwritten (name, username, website), with an extra warning when the website does not match. Confirming updates only the password; the username and website links stay unchanged and the old password is not kept. The blank save dialog from non-sign-in pages offers the same option. You can also right-click an HTTPS page and choose **Save this site's password to ArgoVault** from the ArgoVault submenu (which also offers Fill from ArgoVault, Fill a generated password, Copy form structure (de-identified), and ArgoVault site settings, handling the frame you right-clicked first), or right-click the extension icon and choose the same item: on an enabled site the current form's username and password go to the app's save dialog for confirmation (on a two-step password page, enter or edit the username in the dialog; the password field can be shown, hidden and edited). When the page has no capturable password field (for example a site's home page) or the site is not enabled, nothing is read from the page and only the origin is carried into the dialog, where you type the username and password yourself. When registering or changing a password, right-click and choose **Fill a generated password**: after you check the site in the app, a password is generated with your generator settings (length) and filled into the new-password and confirmation fields with the same value, without changing the current password field or submitting the form; the save dialog then opens and points to **Update an existing account** (it does not auto-save a new record after biometric unlock in this case). When changing a password, choose the existing account and confirm; for a new account, just choose **Save**. Finish saving before submitting: the app stays in the foreground until the save dialog is finished, cancelled, or times out after 90 seconds (it still stays if you were already using the app). When the page also contains a sign-in form or embedded frame, click the new-password field first so the focused group wins. Sign-in forms (current-password fields) never receive a generated password.

Filling handles standard login forms with exactly one password field and two-step sign-ins, including forms inside embedded frames (for example a forum page whose member sign-in modal is the account site's login page, or the account site embedding its own login frame); generating handles fields marked as a new password (with an optional confirmation field) or registration forms with exactly two unmarked password fields, and change-password forms fill only the new and confirmation fields, in embedded frames as well. Both the top site and the frame site must have save and fill enabled first: when the frame site is not enabled yet, the extension names both origins and asks you to enable the frame site before continuing, without reading the frame first. Records are always matched and saved against the frame site, and the app dialog shows both the frame and top sites, as does the fill-from-another-account warning; when several frames are possible, click the field you want first. One-time-code fields and unrecognisable forms are refused. Site settings apply to the exact HTTPS origin, including its port, and permission is requested per site only, never as standing all-sites access. Forms with multiple password fields and flows without a form submission event do not trigger prompts. For password-only steps you can enter the username in the app. The extension stores the enabled sites. Pending credentials stay in memory and expire. When form recognition fails or fills the wrong group, open the extension menu on an enabled site and choose **Copy form structure (de-identified)** to copy de-identified JSON to the clipboard: it holds only the site origin (no path, query or fragment), candidate field types and autocomplete, name/id keyword classification, the first 30 characters of labels and placeholders (scanned first; anything email-shaped, with six or more consecutive digits, or matching a username handled in this menu session is masked whole), visibility verdicts with reasons (size, display, visibility, opacity, coverage), focus, form numbering, distance to the password anchor, frame count with each frame origin and enabled state, the sign-in / registration / change-password / two-step hypothesis scores with margins and rejection reasons, the extension version and the action attempted. The export never reads or includes any field value, page text, cookie or localStorage; it only writes to the clipboard, never uploads automatically and never writes to the vault. Sites that are not enabled are not read, and embedded frames that are not enabled are listed by origin only. Review the content before pasting it. After updating the app, reload ArgoVault on the browser’s extensions page to apply extension changes.

### Run in a browser

```
git clone https://github.com/HaveLightII/ArgoVault.git
cd ArgoVault
open src/index.html
```

Browser data is tied to that browser and origin; switching browsers or clearing site data loses it, so export backups regularly.  

### Build

Requirements: Node.js 24 or later, Rust, JDK 17, Android SDK and NDK (currently NDK `27.2.12479018`); the Rust target `aarch64-linux-android` is also needed.  

```
export ANDROID_HOME="$HOME/Android/Sdk"
export NDK_HOME="$ANDROID_HOME/ndk/27.2.12479018"
cd ArgoVault
npm install
npm run tauri android build -- --apk --target aarch64
```

The output is `src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-unsigned.apk`; align and sign it yourself before installing (for example with uber-apk-signer). Changing `src/index.html` requires a rebuild; the build also copies it for the autofill screen and save popup (`assets/argovault-af.html`, a build artifact that is not tracked in git).

macOS (build on a Mac only; Ubuntu builds Linux and Android):  

```
export APPLE_SIGNING_IDENTITY="ArgoVault Local Signing"
npm run build:macos
```

A stable signing identity keeps the macOS Local Network permission valid across rebuilds (adhoc builds break LAN sync with `No route to host`). See [docs/macos-signing.md](docs/macos-signing.md) for the self-signed certificate, CI secrets and verification steps.  

Windows (requires Microsoft C++ Build Tools and the WebView2 Runtime):  

```
npm run tauri build
```

The `.msi` and `-setup.exe` installers are written under `src-tauri\target\release\bundle\`.  

Linux (amd64) `.deb`:  

```
npm run tauri build -- --bundles deb
```

The output is `src-tauri/target/release/bundle/deb/ArgoVault_<version>_amd64.deb`; install it with `sudo apt install ./ArgoVault_<version>_amd64.deb`. The Linux build has no biometric unlock; desktop fill uses the master password.  

The Android build has been tested on Samsung arm64 devices. The macOS and Windows builds have been tested on real machines for basic functions and biometric unlock. The Linux `.deb` has only been checked to start.  

### Project layout

| Path | Description |
| --- | --- |
| `src/index.html` | The entire frontend (UI, cryptography, storage layer) |
| `src-tauri/` | Tauri 2 project (Rust, configuration, permissions, icons); `src/sync.rs` is device sync and `macos/bio.swift` is Touch ID |
| `src-tauri/gen/android/` | Android project, including `MainActivity.kt` (status bar insets, screenshot block, back key), `PwBio.kt` (biometric bridge), `ArgoAutofillService.kt` and `AutofillAuthActivity.kt` (autofill service and authentication screen), `AutofillSaveActivity.kt` (save popup), `WebsiteSave.kt` (pending login storage and one-time tickets), `VaultFiles.kt` (profile writes and version checks), and `res/layout/autofill_item.xml` (suggestion layout) |
| `browser-extension/`, `src-tauri/src/browser/` | Desktop Chrome / Edge extension and native messaging host |
| `tests/` | Node tests (`npm test`) and UI tests (`tests/ui/run.mjs`, `npm run test:ui`) |
| `fastlane/`, `fdroid/` | F-Droid store metadata, build recipe and submission notes |
| `HANDOFF.md` | Development handoff document (Traditional Chinese) |

### Known limitations

- JavaScript cannot guarantee that string memory is overwritten; it can only shorten how long secrets stay around.  
- The deletion PIN only guards against accidental or casual deletion; it is not access control, and the settings file is unencrypted.  
- Uninstalling the app wipes its data; always export a backup before changing the signing key. Android cloud backup and device-to-device transfer do not include ArgoVault data, so use an exported backup or device sync when you move to a new phone.  
- Older app versions can open a database containing the new fields but ignore the dedicated login username and URLs after the first. Editing a record in an older version may lose or stale the new fields.  
- Autofill: in Chrome, choose "Autofill using another service" under Settings › Autofill and passwords › Autofill settings, otherwise ArgoVault is never called. Compatibility with other apps depends on their login fields supporting Android autofill. A page with only a username field gets no suggestion, so in a login that asks for the username first and the password on the next page, only the password page is filled; no public-suffix list is used, so do not enter URLs such as `co.uk`; the dedicated login username is filled first; older records fall back to the account name or linked account selected in Settings.

### Roadmap

- Replace the JavaScript Argon2id with a WebAssembly build to shorten computation time.  

### Author

- [@HaveLightII](https://github.com/HaveLightII)  

### License

GPL-3.0 license

[Back to top](#argovault)  

