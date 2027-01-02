# ArgoVault 專案現況

更新於 2027-01-02。設計、約定、建置與發行規則以 `HANDOFF.md` 為準；本檔只記目前狀態與待辦。

## 現況

- 最新發行版 **0.7.6**（2027-01-01，標籤提交 `f6d1496`，Android 版本碼 7006，擴充功能 1.2.15），GitHub Latest Release，附 APK、Windows EXE／MSI、Apple Silicon dmg、Linux amd64 deb。內容：網頁右鍵子選單五項、右鍵填入／儲存無 popup、popup 失焦關閉、生物辨識只解鎖、macOS 前景喚起、提醒阻斷設定 `msgBlock`。發行證據與五資產雜湊見 `HANDOFF.md` 第 1 節。
- 分支 `main`，遠端 `git@github.com:HaveLightII/ArgoVault.git`。CI 六 job（Versions and npm test、UI tests、cargo 三平台、Android JUnit）全 success；自動化測試 npm 76、介面 49、cargo 51、Android JUnit 26 通過。
- 實機驗證：Ubuntu 三項、Mac 六項、指紋選擇更新、App 直接跳前景通過（見 `HANDOFF.md` 8.1）。
- F-Droid 尚未收錄；2027-02-11 滿三個月後以當時最新版再申請（見 `HANDOFF.md` 第 9 節）。

## 待辦與未驗證

- 1.2.15 Mac 安裝後前景喚起（隱藏、被遮住、最小化）；後備 popup 各原因文字；Edge 右鍵與失焦；頁框填入優先與未啟用詢問；註冊亂數成功路徑；Windows 0.7.6。
- 0.7.1 至 0.7.5 遺留實機項目（FB／Scratch、Meta／Google、編輯寬限期、巴哈姆特／翰林／Board Game Arena／電子發票、注音組字、亂數儲存保持、結構匯出剪貼簿）未驗證；0.7.1 驗證清單維護者決定暫不進行，勿主動重提。
- 其餘未驗證與已知限制見 `HANDOFF.md` 8.2 與第 9 節。
- 測試設定檔與下載測試檔尚未清理，清理前須維護者同意。
- `README.pdf` 已於 2027-01-01 依精簡後 `README.md` 更新並納入版控（9 頁）；每次改完 `README.md` 須以 `mdtopdf README.md` 重新產生並一併 commit，規則見 `HANDOFF.md` 7.4。

## 決策

- 離線、多設定檔；不做雲端帳戶與遠端同步。逐筆同步合併、TOTP 為未核准候選；WebAssembly Argon2 評估目前不值得（`docs/wasm-argon2-eval.md`）。
- 桌面擴充功能逐站啟用、不取得紀錄清單、一次性回傳綁定來源與分頁、不自動送出；安全不變量見 `HANDOFF.md` 4.3。
- macOS 發行 dmg 由維護者固定簽章建置，CI 不 attach adhoc dmg；發布資產版號與實質必須一致。
