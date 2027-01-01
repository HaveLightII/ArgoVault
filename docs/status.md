# ArgoVault 專案現況

更新於 2027-01-01（最新發行版 0.7.6）。B 批表格的行號以 A 批提交為準，動工前以內容重新定位。  

## 現況

- 0.7.6（擴充功能 1.2.15）：HTTPS 網頁右鍵新增 ArgoVault 子選單五項（從 ArgoVault 填入、儲存此網站密碼到ArgoVault、填入亂數密碼、複製表單結構（去識別化）、ArgoVault 網站設定；`page`／`frame`／`editable`，工具列圖示右鍵三項保留，不新增權限），右鍵點擊的頁框優先處理（來源未啟用先詢問、表單未分類拒絕，不繞過既有檢查），結構匯出 `structure=1` 自動模式（未啟用不讀頁面），啟用／停用經網站設定 popup。另含提醒阻斷設定 `msgBlock`（預設關，2026-12-30 實作）、popup／confirm 視窗失去焦點自動關閉（1.2.8 以 blur 偵測，Ubuntu Chrome 實機失敗；1.2.9 改 worker `windows.onFocusChanged` 追蹤加視窗 busy／hold 回報，進行中操作與待重試儲存亂數密碼不關閉，confirm 失焦等同取消，worker 重啟後視窗重新登記接管），以及右鍵填入與儲存無 popup（1.2.9：共用 `actions.js` 由 worker 直接執行，`connectNative` 長連線保活等待 App；未啟用、表單拒絕、App 未連接才開後備 popup 帶狀態，不靜默失敗；未啟用儲存維持空白對話框不讀頁面；亂數／結構／網站設定維持 popup；工具列圖示與 popup 按鈕不變）。`npm test` 71 項、介面測試 47 項、cargo 49 項通過，`check-versions` 0.7.6 通過；F-Droid metadata 維持 0.7.5。Ubuntu Chrome 實機已驗證（2027-01-01，覆蓋安裝本機建置 `.deb` 0.7.6、重新連接並重新載入擴充功能 1.2.7）：空白處／密碼欄／HTTPS 頁框內右鍵子選單五項、網站設定 popup、右鍵填入／結構匯出自動複製／儲存既有帳號更新、HTTP 不顯示、登入表單亂數正確拒絕、`msgBlock` 對話框皆正常；TinyMCE `about:blank` 編輯框內無子選單為已知限制。同日覆蓋安裝擴充功能 1.2.8 後網站設定 popup 失焦不關閉（點網頁、點其他 App 皆然），為 1.2.9 修正起點。2027-01-01 覆蓋安裝 1.2.9 實機三項失敗：網站設定 popup 未點任何地方就自己關閉、右鍵填入跳 popup 並自己關閉、右鍵儲存無任何反應；1.2.10 修正為失焦關閉只在實際觀察到聚焦後失去才觸發（GNOME Wayland 下 popup 可能從未取得焦點）、direct action 健壯化（tab URL 解析、逐頁框檢視後備、native disconnect 競態、busy 明示、watchdog）與 Linux App 喚起 remap 加 urgent 標記，`npm test` 74 項通過。2027-01-01 覆蓋安裝 1.2.10 實機：網站設定 popup 不自關、聚焦後失焦關閉符合預期；右鍵填入仍跳 popup 且 App 未出現，popup 文字「未填入。請求可能已取消、逾時，或 ArgoVault 尚未連接。」；右鍵儲存仍無反應。根因為 App 被瀏覽器遮住時 WebView `document.hidden` 使前端 claim／present 拒絕，儲存 ack 又在對話框呈現前即回成功（實機 hidden 值未直接量測）。1.2.11 修正：桌面請求不以 hidden 拒絕、曾經可見後切走才取消、儲存 ack 等對話框呈現、失敗 reason 逐一區分、等待逾數秒開 waiting popup 提示把 App 叫到前景並更新最終結果、Linux 喚起暫時 always-on-top；`npm test` 75 項、介面 48 項、cargo 50 項通過。2027-01-01 覆蓋安裝 1.2.11、重開 App、重新連接並重新載入後 Ubuntu 實機兩項符合預期：右鍵填入選 `TheInternetTest` 成功、右鍵儲存選既有帳號更新完成不再無反應（直接喚起或 waiting 路徑未指明，未確認）；加上 1.2.10 網站設定 popup 失焦關閉已通過，0.7.6 Ubuntu 三項全數通過。2027-01-01 Mac 以固定簽章建置安裝 1.2.11 驗證六項，儲存失敗：App 視窗不一定直接到前景，需手動點 App 圖示時儲存畫面結束無法儲存；其餘五項未回報失敗（是否全數通過未確認）。根因為前端儲存／填入／亂數對話框「曾經可見後 hidden 即取消」的 visibilitychange 監聽，macOS 遮住／手動叫回的 visibility 變化觸發取消。1.2.12 移除三處 hidden 取消，對話框只由明確操作或 90 秒 TTL 結束。2027-01-01 Mac 重建安裝 1.2.12 後驗證六項都通過（儲存與填入含手動點 App 叫回）；但儲存密碼時一使用指紋解鎖就會立刻存進去，沒有機會選擇更新現有帳密。根因：儲存對話框開啟時自動呼叫 `saveSiteLogin(true)`、「使用生物辨識儲存」按鈕亦然，生物辨識通過後直接走寫入（無符合紀錄即新增），跳過既有帳號選擇。1.2.13 修正：生物辨識只解鎖（按鈕改「使用生物辨識解鎖」），自動驗證與按鈕皆改走 `chooseExistingAccount(true)`，解鎖後停留對話框顯示既有帳號清單，選擇更新須再確認、按「儲存」才新增；填入流程生物辨識原本即只解鎖後顯示清單，未改動。介面測試新增假生物辨識案例（解鎖後對話框停留、保管庫位元組與紀錄數不變、選擇更新確認前不寫入、確認後才寫入），49 項通過。2027-01-01 Mac 重建安裝、重新連接並重新載入 1.2.13 後驗證通過：指紋解鎖後停在儲存對話框、未立刻存入，可選擇既有帳號更新，符合預期；連同 1.2.12 六項與 Ubuntu 三項，0.7.6 兩平台核心驗證完成。但 Huang 補充 App 仍然沒有跳到前景：右鍵填入／儲存時視窗不主動到前景，須手動點 Dock 圖示叫回（對話框存活，功能可完成）。根因：`app.show()` 只 unhide 且明示不自動聚焦，tao `set_focus` 仍呼叫 macOS 14 已棄用的 `activateIgnoringOtherApps`，經原生通訊 socket 被叫起的背景 App 在協作式啟用下不被帶到前景，瀏覽器亦未 yield。1.2.14 修正：原生主機 warm 路徑（App 已在執行）先以 `/usr/bin/open -a <bundle>`（不加 `-n`）請 LaunchServices 啟用既有實例（等同點 Dock 圖示、觸發 Reopen）；`instance::focus` macOS 改主執行緒依序 unhide、deminiaturize、makeKeyAndOrderFront、`NSApplication.activate()`，視窗已聚焦不動，啟用後仍未 active 時 Dock 跳動提示，waiting popup 保留後備。新增直接相依 `objc2`／`objc2-app-kit`（tao／wry 既有傳遞相依，不新增 crate；Tauri 未暴露 `activate()`）。新增 cargo 單元測試鎖定 warm 喚起不加 `-n`。1.2.15 清除 macOS 建置三項警告（unreachable 為 cfg 造成，通用區塊加 cfg 閘門；camelCase 為專案慣例，browser 模組補模組層 allow），行為不變，目標 macOS 建置零警告（notarization Warn 除外）。仍未驗證：1.2.15 Mac 主動跳前景實機、後備 popup 各原因、Edge 右鍵、頁框內實際填入優先與未啟用頁框詢問、註冊表單亂數成功路徑、Android 版本碼 7006、Windows 0.7.6。升級後須覆蓋安裝、完全關閉重開 App、重新連接瀏覽器並重新載入擴充功能至 1.2.15。詳見 `HANDOFF.md` 0.7.6 節。
- 0.7.6（2027-01-01 發行，標籤提交 `f6d1496`）：網頁右鍵子選單五項、右鍵填入／儲存無 popup、popup 失焦關閉、生物辨識只解鎖、macOS 前景喚起、提醒阻斷設定 `msgBlock`（擴充功能 1.2.15）。APK 版本碼 7006，8,061,395 bytes，SHA-256 `e260193b…ee7`；`.deb` Ubuntu 建置 2,965,356 bytes，SHA-256 `01be09d6…59d`；macOS `.dmg` 維護者固定簽章建置 10,055,385 bytes，SHA-256 `d6c15d98…e8b`。Release 為 Latest，`release.yml` run 53146489790 成功（未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI），五資產下載核對大小與 SHA-256 與 GitHub digest 一致；F-Droid metadata 更新為 0.7.6（7006）。Ubuntu 三項、Mac 六項、指紋選擇更新（1.2.13）、App 直接跳前景（1.2.14）已驗證；1.2.15 Mac 安裝後前景、後備 popup 各原因、Edge、頁框填入優先與未啟用詢問、註冊亂數成功路徑、Windows 0.7.6 未驗證。詳見 `HANDOFF.md` 0.7.6 節。
- 0.7.5（2026-12-26，擴充功能 1.2.6）：表單結構匯出與回歸語料。popup 新增「複製表單結構（去識別化）」，去識別化 JSON 只寫剪貼簿（來源不含路徑／查詢／片段、候選欄位形狀與 name／id 關鍵字分類、標籤與 placeholder 前 30 字先掃描遮蔽、可見性判定與原因、聚焦、表單編號、錨點距離、頁框來源與啟用狀態、四假設評分／領先差距／拒絕原因、擴充功能版本與當次操作；永不讀取欄位值，不上傳、不寫保管庫、不新增權限，未啟用網站與未啟用頁框不讀取）。八案例合成 DOM 語料（FB 雙表單、Scratch 隱藏組、Meta／Google 變更密碼、巴哈姆特頁框、翰林登入推測未確認、BGA 聚焦組、電子發票驗證碼（密碼）、單獨驗證碼）併入 npm 測試，改評分先跑完整語料。`npm test` 61 項、介面測試 47 項、cargo 49 項通過，`check-versions` 0.7.5 通過；F-Droid metadata 已更新為 0.7.5（7005）。Mac 實機未驗證。詳見 `HANDOFF.md` 0.7.5 節。
- 0.7.5（2026-12-26 發行，標籤提交 `75d9978`）：表單結構匯出與回歸語料（擴充功能 1.2.6）。APK 版本碼 7005，8,061,395 bytes，SHA-256 `587e1745…3a`；`.deb` Ubuntu 建置 2,943,176 bytes，SHA-256 `2740a117…d0`；macOS `.dmg` 維護者固定簽章建置 10,034,541 bytes，SHA-256 `233622c8…6a`。Release 為 Latest，`release.yml` run 51957407348 成功（未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI），五資產下載核對一致；F-Droid metadata 更新為 0.7.5（7005）。Mac 實機未驗證。詳見 `HANDOFF.md` 0.7.5 節。
- 0.7.4（2026-12-26，擴充功能 1.2.5）：修正填入亂數密碼後來不及選擇儲存 App 即消失（生成完成以 `keepOpen` 延後退到背景，儲存對話框完成／取消／90 秒逾時才退，原本在用 App 不隱藏，儲存請求未在 30 秒交接窗到達自動退回可重試，hide／focus 序列化）；設定新密碼頁同頁另有登入表單或嵌入頁框時，聚焦的新密碼與確認欄組優先判定並填入，未聚焦多組同樣可能仍拒絕；電子發票原／新／再次輸入驗證碼（密碼）三欄判定為變更密碼組，同頁變更電子信箱與圖形驗證碼不干擾，單獨驗證碼與一次性代碼仍拒絕。`npm test` 49 項、介面測試 47 項、cargo 49 項通過，`check-versions` 0.7.4 通過；F-Droid metadata 已更新為 0.7.4（7004）。Mac 實機、Board Game Arena 與電子發票實際頁面未驗證。詳見 `HANDOFF.md` 0.7.4 節。
- 0.7.4（2026-12-26 發行，標籤提交 `12f380e`）：亂數儲存保持前景、聚焦新密碼組優先、電子發票驗證碼（密碼）判定（擴充功能 1.2.5）。APK 版本碼 7004，8,061,395 bytes，SHA-256 `cc94d42c…59e`；`.deb` Ubuntu 建置 2,933,632 bytes，SHA-256 `dd1031ec…dce`；macOS `.dmg` 維護者固定簽章建置 10,028,398 bytes，SHA-256 `ddd21de1…7a1`。Release 為 Latest，`release.yml` run 51941487888 成功（未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI），五資產下載核對一致；F-Droid metadata 更新為 0.7.4（7004）。Mac 實機、Board Game Arena 與電子發票實際頁面未驗證。詳見 `HANDOFF.md` 0.7.4 節。
- 0.7.3（2026-12-26，擴充功能 1.2.3）：桌面表單辨識改評分制（假設競爭：登入／註冊／變更／兩步驟／驗證碼，門檻加領先幅度才填，拒絕明示原因）、開放式 shadow DOM、送出擷取註冊／變更配對、注音組字修正（其他帳號／既有帳號／主清單／自動填入搜尋）。`npm test` 48 項、介面測試 47 項、cargo 48 項通過。翰林 ehanlin 登入頁與真實注音輸入法實機未驗證。詳見 `HANDOFF.md` 0.7.3 節。
- 0.7.3（2026-12-26 發行，標籤提交 `d12306e`）：評分制表單辨識、注音組字修正（擴充功能 1.2.3）。APK 版本碼 7003，8,057,299 bytes，SHA-256 `75cec8b0…288`；`.deb` Ubuntu 建置 2,929,712 bytes，SHA-256 `b7241962…e2`；macOS `.dmg` 維護者固定簽章建置 10,023,673 bytes，SHA-256 `ab807078…741`。Release 為 Latest，`release.yml` run 51935571861 成功（未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI），五資產下載核對一致；F-Droid metadata 更新為 0.7.3（7003）。Mac 實機未驗證。詳見 `HANDOFF.md` 0.7.3 節。
- 0.7.2（2026-12-26，擴充功能 1.2.2）：修正填入完成後黑畫面（macOS 改 App 層級 hide／show 退回瀏覽器、Dock Reopen 一律叫回、填入／生成先關對話框再送出）、嵌入頁框登入表單支援填入／儲存擷取／亂數密碼（巴哈姆特會員登入彈窗；頂層與頁框來源皆須啟用，紀錄以頁框來源比對，未啟用頁框先詢問啟用）、桌面其他帳號填入後詢問是否連結目前網站（同意才寫入，延後退到背景問完再退）。`npm test` 45 項、介面測試 47 項、cargo 48 項通過。Mac 實機未驗證。詳見 `HANDOFF.md` 0.7.2 節。
- 0.7.2（2026-12-26 發行，標籤提交 `b656177`）：黑畫面修正、嵌入頁框登入填入／儲存／亂數（擴充功能 1.2.2）、其他帳號連結詢問。APK 版本碼 7002，8,057,299 bytes，SHA-256 `ffeb2ffc…db79`；`.deb` Ubuntu 建置 2,925,704 bytes，SHA-256 `42139734…f06`；macOS `.dmg` 維護者固定簽章建置 10,018,036 bytes，SHA-256 `efd14be4…ec5`。Release 為 Latest，`release.yml` run 51904922739 成功（未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI），五資產下載核對一致；F-Droid metadata 更新為 0.7.2（7002）。Mac 實機未驗證。詳見 `HANDOFF.md` 0.7.2 節。

- 0.6.4（2026-12-21 發行，標籤提交 `cdc030f`）：自動填入全程在浮動選單完成（解鎖、切換密碼庫、清單、連結詢問皆為原畫面上的浮動卡片，不跳主 App 畫面，驗證畫面不進最近使用清單），預設使用上次選擇的密碼庫（浮動選單切換、改選或解鎖時經 `PwAF.remember` 寫回 `settings.json` 的 `last`，與主 App 共用）。`npm test` 24 項、介面測試 41 項、Android JUnit 20 項通過（Node 24）；APK arm64-v8a 版本碼 6004，7,442,899 bytes，SHA-256 `f203931f…9042d`，簽章與前版相同。已於 2026-12-21 在 SM-A1760（Android 17）以 adb 實機驗證通過（隔離測試設定檔 `AdbTest064A`、`AdbTest064B`，Chrome GitLab 登入頁，浮動卡片預選、切換、搜尋、連結填入未送出、重啟後仍預選上次選擇）；生物辨識就地路徑本輪未上實機，Windows、macOS 瀏覽器實際連接與填入未驗證。GitHub Release 已發布且為 Latest，`release.yml` run 50709821737 成功，五個資產已下載核對大小與 SHA-256 與 GitHub digest 一致；F-Droid metadata 已更新為 0.6.4（6004）與標籤 commit。詳見 `HANDOFF.md` 0.6.4 節。
- 0.6.3（2026-12-21 發行，標籤提交 `2f253ce`）：自動填入浮動視窗可切換密碼庫（切換時清除前一設定檔解鎖狀態與紀錄，回解鎖頁以新設定檔主碼或生物辨識解鎖）；清單分「符合此來源／其他紀錄（未綁定此來源）」兩區並加搜尋框即時過濾，移除「顯示所有紀錄」展開，選取未綁定紀錄維持連結詢問。`npm test` 22 項、介面測試 40 項通過（Node 24）；APK arm64-v8a 版本碼 6003，7,442,899 bytes，SHA-256 `064c4b9f…d4704`，簽章與前版相同。GitHub Release 已發布且為 Latest，`release.yml` run 50697606144 成功，五個資產已下載核對大小與 SHA-256 與 GitHub digest 一致；F-Droid metadata 已更新為 0.6.3（6003）與標籤 commit。浮動視窗切換與搜尋已於 2026-12-21 在 SM-A1760（Android 17）以 adb 實機驗證通過（隔離測試設定檔 `AdbTest063A`、`AdbTest063B`，Chrome GitLab 登入頁，連結並填入未送出，兩區同時顯示）；Windows、macOS 瀏覽器實際連接與填入未驗證。詳見 `HANDOFF.md` 0.6.3 節。
- 最新發行版 0.6.4（Android 版本碼 6004，標籤提交 `cdc030f`），Release 附 APK、Windows x64 EXE 與 MSI、Apple Silicon `.dmg`、Linux amd64 `.deb`，且為 Latest。分支 `main`，遠端 `git@github.com:HaveLightII/ArgoVault.git`。
- 0.6.2 修正 Android 背景鎖定缺陷（時間戳記判定），SM-T500 複測通過；標籤 `0.6.2` 指向 `fd59c577ac3765284ac9bd7b4593c9fbec8c5a22`，GitHub Release 已發布且為 Latest，`release.yml` run 50557954754 成功，五個資產已下載核對大小與 SHA-256 與 GitHub digest 一致。F-Droid metadata 已更新為 0.6.2（6002）與標籤 commit。詳見 `HANDOFF.md` 0.6.2 節。  
- 0.5.0 包含批次 2（B2 CSP、B3 複製標記為敏感、B5 導覽攔截）、批次 3（B1 自動填入的瀏覽器信任）、審查修正與設定頁的信任清單。設計與驗證狀態在 `HANDOFF.md` 6.5、6.12、8.1、8.3。  
- 設計、平台整合、建置與實機驗證紀錄都在 `HANDOFF.md`。該檔仍用於對話介面交接，其中的容器說明、快照指令與 `present_files` 規則不可刪。  
- 2026-12-11 全專案檢視的風險報告 `docs/review-2026-12-11.md` 不納入版控，只存在 Ubuntu 主機。  
- CI 與發行 workflow 的經過見 `HANDOFF.md` 第 7 節。`cdbf699` 的 CI 第一次執行時介面測試失敗一次（「.damaged 不是舊主檔」），重跑通過，本機連跑 13 次都通過；之後把設定檔種子改由網址帶入（見 `HANDOFF.md` 第 10 節）。  

- 0.6.7（2026-12-21 發行，標籤提交 `3b5ddd6`）：修正 0.6.6 桌面版連接瀏覽器失敗（擴充功能 `icons/` 子目錄未建立，macOS 實測發現）。Rust 迴歸測試與 `npm test` 24 項通過，CI run 50823753078 成功；APK 版本碼 6007，7,991,763 bytes，SHA-256 `9e474f95…a37f`。Release 為 Latest，`release.yml` run 50824952599 成功，五資產下載核對一致；F-Droid metadata 更新為 0.6.7（6007）。macOS 已於 2026-12-22 實機驗證重新連接瀏覽器可正常使用（使用者回報）。詳見 `HANDOFF.md` 0.6.7 節。
- 0.7.1（2026-12-25）：擴充功能 1.1.8 修正登入欄位辨識，FB 相片頁頂欄加彈窗雙登入表單與 Scratch 頂欄下拉加行動版彈窗並存時，依聚焦與未遮蓋判定只選一組填入／擷取，隱藏組排除，兩組同樣可見無聚焦時拒絕並提示先點欄位；手動儲存擷取與填入亂數密碼同步逐組分類。FB／Scratch 實機未驗證。詳見 `HANDOFF.md` 0.7.1 節。
- 0.7.1（2026-12-25）：擴充功能 1.1.9 支援變更密碼頁一般填入只填目前密碼欄（Meta 帳號中心未標示三欄以標籤判定、Google 分步驗證目前密碼單欄；新欄不動，註冊表單不誤判），Android 自動填入同步（一般選項填目前欄、生成選項填新欄，註冊表單無一般目標）。Meta／Google／Android 實機未驗證。詳見 `HANDOFF.md` 0.7.1 節。
- 0.7.1（2026-12-26）：儲存對話框新增「選擇既有帳號更新」（桌面與 Android 共用同一對話框）：解鎖後符合來源紀錄優先、全部可搜尋，選定明示覆蓋對象，來源不符警示，確認後只換密碼、舊密碼不保留，取消不變更；多筆符合改為對話框內選擇。桌面擴充功能升至 1.2.0，亂數填入後的儲存帶 `generated` 標記，對話框提示選既有帳號且不自動生物辨識另存。編輯寬限期不適用儲存對話框（每請求解鎖一次，同對話框不重複驗證）。Android 系統儲存提示不標示亂數來源，生物辨識自動跳出時須先取消再選既有帳號。`npm test` 39 項、介面測試 46 項、cargo 46 項通過。實機未驗證。詳見 `HANDOFF.md` 0.7.1 節。
- 0.7.1（2026-12-26）：Rust browser 模組 14 個 `non_snake_case` warnings 已改 snake_case 清除（內部識別字，協定不變，Ubuntu cargo check／test 無 warnings）；新增編輯寬限期設定（`editGrace`，預設關閉，可選 5、10、30、60 分鐘，解鎖或驗證後起算，寬限內新增與編輯免再驗證，刪除與匯入 CSV 仍必驗）。`npm test` 39 項、介面測試 45 項、cargo 46 項通過。Mac 建置與實機未驗證。詳見 `HANDOFF.md` 0.7.1 節。
- 0.7.1（2026-12-26 發行，標籤提交 `ebd9394`）：登入欄位辨識修正（FB 雙表單、Scratch，擴充功能 1.1.8）、變更密碼頁舊密碼填入（1.1.9）、編輯寬限期、儲存選擇既有帳號更新（1.2.0）、Rust warnings 清除。APK 版本碼 7001，8,057,299 bytes，SHA-256 `0f0d4792…afb2`；`.deb` Ubuntu 建置 2,920,602 bytes，SHA-256 `03248740…7047`；macOS `.dmg` 維護者固定簽章建置 10,008,080 bytes，SHA-256 `3eb2443d…0062`。Release 為 Latest，`release.yml` run 51817266631 重跑失敗 job 後成功（未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版），五資產下載核對一致；F-Droid metadata 更新為 0.7.1（7001）。實機未驗證：FB／Scratch、Meta／Google 變更密碼、編輯寬限期、選擇既有帳號更新。詳見 `HANDOFF.md` 0.7.1 節。
- 0.7.0（2026-12-25 發行）：擴充功能 1.1.7 與 Android 自動填入新增「填入亂數密碼」（註冊／變更密碼表單填新密碼與確認欄，填入後提示儲存；一般登入 current-password 拒絕）；手動儲存在非登入頁或未啟用網站改開空白帳密對話框；亂數稽核修正配對碼取模偏差。`npm test` 37 項、介面測試 44 項、cargo 46 項、Android JUnit 24 項通過。APK 版本碼 7000，8,049,107 bytes，SHA-256 `c0d210eb456f8a9a0428d911a57dedefd025574f7f9ad3f7b7e581da7bfbecfe`；`.deb` Ubuntu 建置 2,914,238 bytes，SHA-256 `393fc2447097be62996d025cc5d8f04e049dc012e95d3bc8f5ca68f7c8f6a4e9`；macOS `.dmg` 由維護者以固定簽章身分自行建置 10,005,271 bytes，SHA-256 `fd59b8baa14d9410bef0c01b8a0b52c9776faa9fd3cf97c626d6d2b5a15965cd`。F-Droid metadata 更新為 0.7.0（7000）。詳見 `HANDOFF.md` 0.7.0 節。標籤 `0.7.0` 指向 `2b17723`，GitHub Release 已發布且為 Latest；`release.yml` run 51801148950 成功（secret 未設定，publish 未 attach CI adhoc dmg，`.deb` 保留 Ubuntu 版，CI 補 Windows EXE／MSI）；五資產下載核對大小與 SHA-256 與 GitHub digest 一致：APK 8,049,107 `c0d210eb…ecfe`、dmg 10,005,271 `fd59b8ba…5cd`、deb 2,914,238 `393fc244…4e9`、EXE 2,052,352 `c9d4f47c…437`、MSI 3,026,944 `bea26c3e…b21`。
- 0.6.9（2026-12-25 發行，標籤提交 `ae24b55`）：擴充功能 1.1.6 手動儲存此網站密碼、填入／儲存完成後隱藏視窗回到瀏覽器、區網同步候選位址、macOS 固定簽章（Mac 實測成功）。APK 版本碼 6009，8,028,627 bytes，SHA-256 `477ac724…ade1`；`.deb` Ubuntu 建置 2,907,064 bytes，SHA-256 `06380868…daa`。Release 為 Latest，`release.yml` run 51795153838 成功（publish 保留既有同名資產，`.deb` 為 Ubuntu 版），五資產下載核對一致；F-Droid metadata 更新為 0.6.9（6009）。詳見 `HANDOFF.md` 0.6.9 節。
- 0.6.8（2026-12-25 發行，標籤提交 `3977686`）：桌面擴充功能 1.1.5 支援兩步驟登入填入免選第二次、點圖示直接填入、其他帳號填入（網站不符警示確認），桌面生物辨識優先解鎖；1.1.3 與 1.1.4 已於 Mac 實測成功，1.1.5 Mac 實機未驗證。APK 版本碼 6008，7,991,763 bytes，SHA-256 `e6131626…fd78`。Release 為 Latest，`release.yml` run 51763600180 成功，五資產下載核對一致；F-Droid metadata 更新為 0.6.8（6008）。詳見 `HANDOFF.md` 0.6.8 節。
- 0.6.6（2026-12-21 發行，標籤提交 `65b0ed2`）：App 圖示改為圓滑邊框（圓角 18%），瀏覽器擴充功能改用相同圖示（擴充功能 1.1.2）。`npm test` 24 項通過，CI run 50815188861 成功；APK 版本碼 6006，7,991,763 bytes，SHA-256 `169632bc…0b2f2`，簽章與前版相同。Release 為 Latest，`release.yml` run 50816494801 成功，五資產下載核對一致；F-Droid metadata 更新為 0.6.6（6006）。新圖示實際顯示尚未實機驗證。詳見 `HANDOFF.md` 0.6.6 節。
- 0.6.5（2026-12-21 發行，標籤提交 `47eb98a`）：設定新增外觀選項（跟隨系統／淺色／深色）；桌面瀏覽器連接說明補上 Edge 重新載入擴充功能未啟用時重新載入解壓縮資料夾。`npm test` 24 項通過（Node 24），CI run 50738105355 成功；APK 版本碼 6005，7,446,995 bytes，SHA-256 `11e6936b…ffdd10`，簽章與前版相同。Release 為 Latest，`release.yml` run 50738661875 成功，五資產下載核對一致；F-Droid metadata 更新為 0.6.5（6005）。外觀設定已於 2026-12-21 在 Linux 實機驗證通過（使用者回報跟隨系統／淺色／深色均符合預期）。詳見 `HANDOFF.md` 0.6.5 節。
- Windows 11 實機驗證（2026-12-21，0.6.1 EXE、Edge 擴充功能 1.1.1、隔離測試設定檔 WinTest061／WinImported061／RescuedTest061）：安裝啟動、深淺色下拉選單、密碼圓點、Edge 連接與自動填入、登入儲存、非標準表單拒絕、逐站停用與重新啟用、備份匯出匯入、CSV 預覽與匯入、.bin.damaged 救援與刪除提示、鎖定與重新解鎖均通過。發現中斷／重新連接後 Edge 重新載入擴充功能會未啟用且圖示消失，重新載入解壓縮同一資料夾可恢復；深淺色模式應加進設定項（使用者要求）。Chrome、單一實例第二次啟動、macOS 瀏覽器連接與填入仍未驗證，測試設定檔未清理。

## 交接：接續工作從這裡開始（2026-12-11 晚）

### 目前在哪裡

- 0.5.0 發行（2026-12-11）：批次 2、3、審查修正與設定頁的信任清單。只附 Android APK，依 0.4.0 的決定刪除 `release.yml` 上傳的桌面安裝檔。標籤提交 `fb3113e`，CI 與 `release.yml`（run 48791964203）全部通過；下載 Release 的 APK 核對 SHA-256 `69ec7588…e142d1d393` 相符。發行紀錄見 `HANDOFF.md` 第 13 節。之後補上 `.deb`（使用者上傳，建置來源未記錄）與本機建置的 `.dmg`（SHA-256 `86efe1ca…5f9ef09adb`，GitHub 算出的雜湊相符），Release 說明的下載段落已改寫，README 同步。  
- 批次 2、3 的獨立審查已完成：沒有嚴重問題，一項中度、五項輕微，六項都確認成立並修正，修正經一次複審（見「已驗證與未驗證」）。  
- 設定頁「信任的瀏覽器」：列出名稱並可全部清除，使用者決定加入，沒有逐一移除。  
- macOS：使用者要求在本機建置 `.dmg` 並安裝，已覆蓋 `/Applications` 的 0.3.1；使用者確認畫面與解鎖正常，複製與匯出沒有測。這個 `.dmg` 沒有發行；之後重建的 `.dmg` 已補上 0.5.0 Release，主程式與 `/Applications` 中的 App 相同（`HANDOFF.md` 8.1）。  
- 本機檢查全過：`npm test` 14 項、`check-versions`、`cargo test --lib` 36 項、介面測試 28 項、Android JUnit 18 項。  

### 實機測試的環境

- 兩支手機都以無線偵錯連到 macOS 主機，位址與連接埠會變（2026-12-11：SM-A076B 為 `172.18.25.34:40783`，SM-A1760 為 `192.168.1.105:33701`）；同時連線時以 `ANDROID_SERIAL` 指定。SM-A1760 在安裝後曾斷線，換了連接埠才連回。原本使用者指示不要用 SM-A1760，2026-12-11 晚改為用它測完。  
- SM-A1760 已升級為 0.5.0，測試狀態都已清理，Chrome 也已從信任清單清除。SM-A076B 仍是未發行的批次 2、3 版本（`8066c6d8…`），還留著測試設定檔 `b1test`、測試 App 與 `adb reverse`；使用者 2026-12-11 表示先不清理（`HANDOFF.md` 8.3）。  
- 本機登入頁與原生測試 App 的原始碼放在 Claude Code 的暫存目錄，重開機後會消失。測試 App `com.argotest.login` 仍裝在手機上（2026-12-11 加了讀取剪貼簿敏感旗標的「CLIP」按鈕），以同一把 debug 金鑰簽署。`adb reverse tcp:8765 tcp:8765` 與本機的登入頁伺服器要重新設定。  
- SM-A076B 上使用者的 HaveLight 設定檔：B6 解除安裝重測時，由使用者以主碼匯回並重新註冊指紋；匯出的備份檔留在手機的 Download 資料夾，由使用者處理。  
- 操作提示：`adb shell input text` 在這支手機會掉字，要逐字送出並讀回；新紀錄的密碼欄會預先帶入產生的密碼，輸入前先清空；閒置鎖定是 1 分鐘。密碼庫解鎖時不要傾印整個畫面（會印出使用者的帳號名稱），只讀特定元素；這個 session 犯了兩次，已告知使用者。  

### 下一步

1. SM-A076B 的測試狀態，使用者表示先不清理；要清時見 `HANDOFF.md` 8.3。  
2. Windows 與 Linux 以正式建置確認 CSP 與導覽攔截下頁面能載入；macOS 的複製與匯出。  
3. 審查修正中沒有上實機的項目（`HANDOFF.md` 8.3）。  

### 換電腦要注意

- 各台主機安裝的工具不同，動手前先用 `command -v` 確認。macOS 主機的 NDK 已改為 27.2（B12），但改設定前開啟的 shell 仍是舊的 `NDK_HOME`，建置時明確指定。簽署工具的檔名兩台不同，見 `HANDOFF.md` 第 2 節。  
- 建置產物不進版控，只存在建置它的那台主機；重新建置會清掉先前簽好的 APK。  
- 介面測試需要 playwright-core 1.66.0，裝在倉庫以外，每台主機各自安裝，再以 `PLAYWRIGHT_CORE` 指向它；macOS 主機的 Chrome 在 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`。  
- Ubuntu 主機上先前 session 留下的殼層（PID 220330）已由使用者停掉。  

## 決策

| 日期 | 決策 | 說明 |
| --- | --- | --- |
| 2026-12-11 | 不改用自有金鑰簽署 | 使用者決定，未說明理由。發行 APK 維持 uber-apk-signer 內嵌的 debug 金鑰，不必再提 |
| 2026-12-11 | 其餘檢視建議全部接受 | 見「待辦」 |
| 2026-12-11 | 關閉 Android 備份 | 原列於 `HANDOFF.md` 第 9 節「建議但未決定」，現已決定並實作（A1） |
| 先前 | App 不自動清除剪貼簿 | 維持。B3 只加敏感旗標，不改這項行為 |
| 2026-12-11 | test 指令用 `node --test "tests/*.test.cjs"` | `node --test tests/` 在 Node 24 失敗 |
| 2026-12-11 | playwright-core 不加進 `package.json`，介面測試另設 `test:ui` 與 CI 的 `ui` 工作 | 維持 lock 檔不變，F-Droid 建置設定可沿用 |
| 2026-12-11 | `.agents`、`.aws`、`.codex` 列入 `.gitignore` 而不刪除 | 來源未確認 |
| 2026-12-11 | `release.yml` 不自動建立 Release | 沿用原 workflow 的行為；推送標籤後須隨即建立 Release，`publish` 失敗時重跑 |
| 2026-12-11 | 新增 `vault_delete` | 加入雜湊核對後，刪除失敗再同名重建會被擋下，刪除必須走同一套核對 |
| 2026-12-11 | 建立新設定檔時不刪殘留的 `.bak` | 與 Android 一致，不在使用者沒有要求時刪除備份資料 |
| 2026-12-11 | 刪除用的名稱規則比寫入寬鬆 | 讓手動放入、無法存檔的檔案仍可由 App 刪除 |
| 2026-12-11 | Windows 上拒絕保留裝置名稱；CI 的 Rust 測試擴為三個平台 | Windows 專屬分支要有測試執行到 |
| 2026-12-11 | B6 提前完成，並把 Android 原生預設改為出錯時維持保護 | 前端預設改為開啟後，原生端在旗標檔不存在時原本判定為關閉 |
| 2026-12-11 | 風險報告不進版控 | 使用者決定。`docs/review-*.md` 列入 `.gitignore` |
| 2026-12-11 | 版本號改為 0.4.0 | 使用者指示增版（x.y.z 到 x.y+1.z）；依過去標籤慣例（0.1.1 之後 0.2.0、0.2.0 之後 0.3.0），次版號遞增時修訂號歸零 |
| 2026-12-11 | CI 的 `android` 工作使用 Maven Central 鏡像 | 鏡像位於 Google 的網域，但說明頁（https://maven-central.storage.googleapis.com/index.html）寫明不是 Google 官方支援的產品。採用理由：只在 CI 的 `android` 工作生效、不改建置檔、該工作沒有機密且產物不發行；本機以全新的 Gradle user home 驗證 `BUILD SUCCESSFUL in 5m 41s`、JUnit 4 項通過、對 `repo.maven.apache.org` 的請求為 0；抽查一個 POM 的 MD5 與 Maven Central 一致。這是主 session 的決定，使用者尚未表示意見；要撤回只需刪除該 init script 與 workflow 中複製它的步驟 |
| 2026-12-11 | CI 失敗時把日誌結尾寫進公開註記 | 工作日誌需要登入，這個環境的 `gh` 無法使用 |
| 2026-12-11 | 不以 Tauri 的 mock runtime 寫 IPC 測試 | 測試可能寫到這台主機上真實的 App 資料目錄 |
| 2026-12-11 | `rust-toolchain.toml` 只寫 channel；`sha2` 改為共用相依 | `Cargo.lock` 沒有新增套件 |
| 2026-12-11 | B1 的瀏覽器信任清單存原生端 SharedPreferences | 使用者決定。自動填入畫面維持不寫入密碼庫；清單只屬於這支裝置，不隨同步或匯出移轉 |
| 2026-12-11 | B5 採封鎖主 WebView 的外部導覽，不改為訊息通道 | 使用者決定。`PwBio` 維持同步呼叫，生物辨識流程不變；搭配 B2 的 CSP 禁止頁框。釘選的 wry 0.57.0 在 Android 以 `shouldOverrideUrlLoading` 實作導覽攔截（本機原始碼 `src/android/kotlin/RustWebViewClient.kt:58-62`） |
| 2026-12-11 | B10 把損毀的主檔改名為 `<名稱>.bin.damaged` 保留 | 使用者決定。只保留最近一份，刪除設定檔時一併刪除，桌面與 Android 相同；不新增介面文字 |

| 2026-12-11 | B7 維持序列處理，只把驗證前的逾時改為 5 秒總期限 | 主 session 的決定。區網內的人本來就能用三次錯誤配對碼讓分享停止，改成多執行緒換不到實質保護；總期限同時擋掉每次只送 1 位元組的慢速連線 |
| 2026-12-11 | B4 沿用既有的鎖與喚起機制，不新增 `tauri-plugin-single-instance` | 主 session 的決定。macOS 與 Windows 已在用同一套，升級前後的版本與原生通訊主機共用同一個鎖檔與 session 檔，所以路徑與協定不改 |
| 2026-12-11 | B4 取鎖出錯時繼續啟動（沒有鎖），綁定失敗時保住鎖 | 主 session 的決定。拒絕啟動會讓使用者拿不到密碼，而寫入仍有雜湊核對；綁定失敗時放掉鎖會讓第二個實例正常啟動，所以改為保留 |
| 2026-12-11 | B10 只在主檔是一般檔案時改名保留；最後一步失敗時把 `.damaged` 改名回主檔 | 寫手的判斷與審查的建議，主 session 接受。失敗的寫入不應讓主檔消失 |
| 2026-12-11 | B9 的清理只比對 `File.createTempFile` 的檔名形狀 | 審查發現原本的前綴比對會誤刪名稱以 `backup-` 開頭的設定檔的主畫面暫存檔 |
| 2026-12-11 | 這一輪以個別 agent 逐批進行，不用 workflow | 使用者核可計畫。寫手依序執行，因為 `cargo` 與 Gradle 不能同時跑，而且同一個 crate 的寫手會互相看到對方編到一半的程式 |
| 2026-12-11 | 0.4.0 只發行 APK | 使用者決定。`release.yml` 上傳四個桌面安裝檔後刪除；README 寫明桌面沿用 0.3.6 |
| 2026-12-11 | 批次 2、3 排在 0.4.0 之後；CI 的 Maven 鏡像保留 | 使用者同意建議 |
| 2026-12-11 | B6 在 SM-A076B 解除安裝重測 | 使用者決定，先匯出備份 |
| 2026-12-11 | B1 採「解鎖前另開詢問畫面」 | 使用者決定。三個按鈕：信任此瀏覽器（立即記下並繼續驗證）、這次不信任（照常解鎖，只顯示清單）、取消。未信任時來源列顯示 App 名稱與套件；http 一律顯示清單與警告；每次未信任的請求都再問；信任後行為不變 |
| 2026-12-11 | B2 把 15 處行內樣式改為 CSS 規則，`style-src` 只留 `'self'`，`img-src` 不放行 `data:` | 主 session 的決定。頁面沒有圖片；不設 `dangerousDisableAssetCspModification` |
| 2026-12-11 | 設定頁加「信任的瀏覽器」，可全部清除 | 使用者決定。列出名稱與套件，只有全部清除；清除後下次網站請求會再詢問 |
| 2026-12-11 | 版本號改為 0.5.0、只附 APK | 使用者指示增版發行；新增功能，依前例遞增次版號。沿用 0.4.0 的決定：桌面只在一台 Mac 確認過畫面與解鎖。使用者要求的本機 `.dmg` 只安裝在本機，不發行 |
| 2026-12-11 | 取不到 scheme 的網站請求視同不是 https | 審查發現 Android 8.x 與不回報 scheme 的瀏覽器會讓 http 網站被就地填入。改為只有 scheme 為 https 才可能就地填入，其餘只顯示清單並提示「無法確認此網站使用加密連線」。代價是 Android 8.x 上信任的瀏覽器也一律顯示清單。Claude 依使用者「http 一律顯示清單與警告」的原意決定，使用者可推翻 |
| 2026-12-11 | 介面測試以 Tauri 相同的 CSP 提供頁面，自動填入以假的 `PwAF` 測試 | 主 session 的決定。CSP 違規會讓測試失敗，B1 的分支不必上手機也有回歸測試 |
| 2026-12-11 | 0.5.0 發行後補上 `.dmg` 與 `.deb` | 使用者決定，取代同日「只附 APK」的決定。`.deb` 由使用者上傳；`.dmg` 是 macOS 主機的本機建置，只有 ad-hoc 簽署、沒有經過公證。Windows 安裝檔仍沿用 0.3.6 |

本次由我決定的事：  

- 全域規則指定的範本 `~/.claude/templates/status.md` 在這台主機不存在，本檔未依範本撰寫。  
- B 批的計畫與批次劃分見「現況」；各批的決定已列在上表。  

## 待辦

類別欄對應全域規則的模型表：「核心」為資料層、安全相關程式碼，「一般」為設定、測試與文件。  

### A 批：已完成（2026-12-11）

實作細節在 `HANDOFF.md`。  

| 編號 | 項目 | 驗證狀態 |
| --- | --- | --- |
| A1 | 關閉 Android 備份 | 合併 manifest 已確認含三個屬性；實機已確認備份不被允許（`bmgr`）；裝置對裝置移轉未測 |
| A2 | 寫入加上 fsync | `VaultFilesTest` 4 項與 Rust 單元測試通過（Windows 與 macOS 的 Rust 單元測試在 CI 通過）；桌面真實 App 未實測；Android 實機的存檔流程通過 |
| A3 | 紀錄 ID 加長並檢查重複 | `npm test` 與介面測試涵蓋 |
| A4 | 收斂權限與相依套件 | `cargo test --lib` 通過（編譯期驗證權限識別字）；三個平台的實機匯出與複製未測 |
| A5 | 測試納入倉庫 | `npm test` 14 項、介面測試 18 項；介面測試在 CI 通過 |
| A6 | 倉庫整理 | 完成 |
| A7 | 專案層 `CLAUDE.md` | 完成 |
| A8 | 可重現建置 | `check-versions` 回報一致；macOS 主機的 NDK 仍是 28.2，尚未統一（見 B12） |
| A9 | CI 與標籤發行 | CI 於 2026-12-11 在 `main` 全數通過（第六次執行）；`release.yml` 要到下次發行才會實跑 |

### B 批：需要實機或介面決定

0.5.0 發行後（2026-12-11）的狀態。動工前的做法描述與行號已刪除，要看原文請查 `f9e03d8` 以前的版本。實機結果見 `HANDOFF.md` 8.1、8.2，完整的未驗證清單見 8.3。  

| 編號 | 類別 | 項目 | 狀態 | 仍待確認 |
| --- | --- | --- | --- | --- |
| B1 | 核心 | 自動填入的來源信任 | 0.5.0。網站請求的回報者不在信任清單時，解鎖前先詢問「確認瀏覽器」；未信任時一律顯示清單並標示回報者；不是 https 的網站一律顯示清單與提示；信任清單在原生端 `BrowserTrust`（SharedPreferences，套件加簽章），設定頁可列出與全部清除（`HANDOFF.md` 6.5）。SM-A1760 實機五個步驟與設定頁清除都通過 | 詢問畫面連點沒有在實機重現；取不到 scheme 的情況（Android 8.x）沒有裝置 |
| B2 | 核心 | 主 WebView 加 CSP | 0.5.0。`default-src 'none'`，`style-src 'self'`，15 處 `style` 屬性改為 CSS 規則（查證後推翻原訂的 `'unsafe-inline'`，見下節），另加 `worker-src blob:`、`child-src blob:`、`frame-src 'none'`（`HANDOFF.md` 6.12）。Android（SM-A076B、SM-A1760）與 macOS 正式版頁面正常 | Windows 與 Linux 未實測；release 版 Android 上 Argon2id 的 Worker 是否在 CSP 下執行；Safari 15.5 以前的 WebKit 沒有裝置 |
| B3 | 一般 | 複製密碼標記為敏感 | 0.5.0。`PwBio.copySecret` 帶 `EXTRA_IS_SENSITIVE`；SM-A076B 以測試 App 確認旗標設上 | Samsung 鍵盤的剪貼簿建議仍顯示明文（已知限制）；逾時處理沒有上實機 |
| B4 | 核心 | 桌面單一實例鎖涵蓋 Linux | 0.4.0。鎖與喚起既有視窗的機制在 `src-tauri/src/instance.rs`，三個桌面平台共用；Ubuntu 以 Xvfb 確認第二個實例會結束 | 實際桌面（GNOME Wayland）上既有視窗是否被帶到前景；macOS 與 Windows 的分支只有 CI 編譯與單元測試 |
| B5 | 核心 | `PwBio` 掛載方式 | 0.5.0。`nav.rs` 只允許 App 自己的頁面（開發模式另允許 `devUrl`）；`PwBio.reply` 改用 `JSONObject.quote`。指紋解鎖已在兩支手機重測（SM-A076B 冷啟動解鎖；SM-A1760 自動填入時解鎖，冷啟動只確認指紋視窗自動跳出） | 外部導覽的攔截沒有在實機觸發過（只有單元測試）；Windows 與 Linux 的來源判斷未實測 |
| B6 | 一般 | 禁止截圖預設開 | 0.4.0。既有使用者關閉的設定維持關閉（SM-A1760）；全新安裝首次啟動即帶 `FLAG_SECURE`，錄影沒有露出內容（SM-A076B） | 無 |
| B7 | 核心 | 同步監聽迴圈 | 0.4.0。配對碼驗證前共用 5 秒總期限（`sync.rs` 的 `PRE`），維持序列處理 | 與 0.3.7 的互通、Android 實機與區網上的表現未測。已知限制：同時有兩條以上不送資料的連線排隊時，排在後面的接收端仍會逾時 |
| B8 | 核心 | Argon2id 參數 | 未動。目前等於 OWASP 最低建議值（憑記憶，未查證）；改用 WebAssembly 時以檔頭版本碼 `0x02` 提高記憶體用量 | 與路線圖的 WebAssembly 項目一起做 |
| B9 | 核心 | Android 寫入的殘餘風險 | 0.4.0。`VaultFiles.change` 在改名與刪除後對目錄 fsync，並在鎖內清理殘留的暫存檔；存檔流程已在 SM-A1760 與 SM-A076B 重測，logcat 沒有 `directory fsync failed` | 目錄 fsync 是否真正落盤；`createTempFile` 的實際檔名形狀（release 版讀不到 App 私有目錄） |
| B10 | 核心 | 主檔與 `.bak` 都不可用時的同名新建 | 0.4.0。損毀的主檔改名為 `<名稱>.bin.damaged` 保留，只留最近一份，刪除設定檔時一併刪除；桌面、Android 與介面測試的假 IPC 一致 | Windows 上以改名取代既有的 `.damaged` 未測；實機無法直接檢查 |
| B11 | 一般 | 發行前的實測清單 | 0.4.0 與 0.5.0 都依此發行，Android 部分已完成；0.4.0 只附 APK；0.5.0 發行後補上 `.dmg` 與 `.deb` | 桌面三個平台的存檔、刪除設定檔、匯出備份與複製（macOS 0.5.0 只確認畫面與解鎖） |
| B12 | 一般 | macOS 主機的 NDK 統一 | 完成，改為 `27.2.12479018` | 無 |

### 批次 2 動工前的查證結果（2026-12-11）

依釘選版本的原始碼（`~/.cargo/registry/src/index.crates.io-*/` 下的 tauri 2.12.3、tauri-codegen 2.7.2、tauri-utils 2.10.1、tauri-runtime-wry 2.12.1、wry 0.57.0、tauri-plugin-clipboard-manager 2.4.2）與官方文件查證，尚未實作。  

B2（CSP）：  

- Tauri 一律以回應標頭送出 CSP，不用 `<meta>`（`tauri-2.12.3/src/protocol/tauri.rs:182`）。  
- 內嵌 `<script>` 在建置期算 SHA-256 雜湊（`tauri-codegen-2.7.2/src/context.rs:47-87`）；每個 `<style>` 加 nonce（`tauri-utils-2.10.1/src/html2.rs:67-77`）；`style="…"` 屬性不處理。  
- 來源清單只要有 nonce 或雜湊，`'unsafe-inline'` 即失效，而 nonce 不適用於屬性（W3C, 2026，6.7.3.2 與 6.7.3.3 節）。原訂起點的 `style-src 'self' 'unsafe-inline'` 因此會擋掉 `src/index.html` 的 14 個 `style="` 屬性（含 `:1479` 由 `innerHTML` 帶入的一處）。  
- 頁面沒有 `on…=` 事件屬性、`eval`、`fetch`、`<img`、`<iframe`、`<form`、`.style.` 寫法；內嵌 `<script>` 兩個（`:127`、`:245`）、`<style>` 一個（`:7`）。  
- IPC：Linux 與 macOS 以 `fetch` 連 `ipc://localhost`，Windows 連 `http://ipc.localhost`，Android 一般指令走 postMessage（`tauri-2.12.3/scripts/ipc-protocol.js:22-37`）。Tauri 不會自動補 `connect-src`，漏列時退回 postMessage。  
- 頁面來源：Windows 與 Android 是 `http://tauri.localhost`，Linux 與 macOS 是 `tauri://localhost`（`tauri-2.12.3/src/protocol/mod.rs:32-39`）。  
- 我的建議做法（批次 2 動工時定案）：把 14 個 `style="` 屬性改成 CSS 類別，CSP 的 `style-src` 只留 `'self'`，不設 `dangerousDisableAssetCspModification`。`style-src-attr 'unsafe-inline'` 需要 Safari 15.4 與 WebView 75 以上（依 MDN 的相容性資料，未實測），而設定檔的 macOS 最低版本是 11.0，所以不採用。  
- Android 的自動填入視窗載入的是複本 `argovault-af.html`，不受這項設定影響。  
- 未查證：各引擎是否讓 Tauri 注入的 user script 不受頁面 CSP 約束（Tauri 的設計依賴這點）；`src/index.html:670` 的 `blob:` 下載後備在 CSP 下的表現（只在沒有 `tauriApi` 時使用）。  

B5（封鎖外部導覽）：  

- 用 `tauri::plugin::Builder::on_navigation`，回傳 `false` 即取消，對設定檔建立的視窗有效（`tauri-2.12.3/src/plugin.rs:442-465`、`src/manager/webview.rs:601-630`）。  
- 白名單以 `Url` 的 scheme 與 host 比對：Windows 與 Android 為 `http` 加 `tauri.localhost`，Linux 與 macOS 為 `tauri` 加 `localhost`，其餘一律拒絕。`useHttpsScheme` 預設為 `false`，本專案未設定。  
- Windows 只掛 `NavigationStarting`，`<iframe>` 的導覽不經攔截；要靠 B2 的 CSP（`default-src 'none'` 使頁框一律被擋）補上。  
- 網址解析失敗時 tauri-runtime-wry 會放行（`tauri-runtime-wry-2.12.1/src/lib.rs:4820-4826`）。  
- `src/index.html` 沒有 `location.`、`window.open`、`<form`、`<iframe`、`target=` 的寫法。  
- 未查證，須實測：各平台初始載入是否經過攔截、`about:blank` 是否會先出現。實作時在除錯建置記錄攔截到的網址。  

B3（複製標記為敏感）：  

- `ClipDescription.EXTRA_IS_SENSITIVE` 於 API 33 加入，`compileSdk` 為 37，可直接用常數；`setExtras` 於 API 24 加入，等於 `minSdk`（Android Developers, n.d.-b）。  
- tauri-plugin-clipboard-manager 2.4.2 的 `writeText` 只呼叫 `ClipData.newPlainText` 與 `setPrimaryClip`，沒有設任何 extras（`android/src/main/java/ClipboardPlugin.kt:92-108`）。  
- 未查證：`setPrimaryClip` 能否在非主執行緒呼叫；實作時以 `runOnUiThread` 執行。  

查證筆記全文在 Claude Code 的暫存目錄（`notes-b2-csp.md`、`notes-b5-b3.md`），重開機後會消失，以上是要保留的部分。  

## 已驗證與未驗證

本次已確認（2026-12-11，Ubuntu 主機）：  

- `npm test` 14 項通過。  
- 介面測試 19 項通過（B 批次 1 之後；A 批時為 18 項）。  
- `cargo test --lib -j 2` 35 項通過（B 批次 1 之後；A 批時為 23 項）。其中 `sync::tests::slowPeers` 本身約 16 秒。  
- `VaultFilesTest` 13 項通過（B 批次 1 之後；A 批時為 4 項）。  
- B4 的第二實例實測：以 Xvfb 虛擬顯示加隔離的 `XDG_DATA_HOME` 啟動除錯組態的執行檔，第一個實例建立 `instance.lock` 與 `session.json`（目錄權限 700）；第二個實例約 45 毫秒後以結束碼 0 結束，第一個仍在執行、視窗數維持 1；第一個結束後再啟動可以取得鎖。修正後的建置重跑一次，結果相同。  
- B 批次 1 的程式碼經一輪獨立審查（一項中度、五項輕微）、修正與複審，複審沒有新發現。  
- 批次 2、3（`b936c04`）經一輪獨立審查，六項發現都先核對再修正：取不到 scheme 時可能就地填入 http 網站（中度）；`tauri dev` 被導覽攔截擋下（在 macOS 重現後修正並重跑確認）；詢問畫面連點會取消流程；`copySecret` 逾時後寫入照樣執行；原生的信任比對沒有測試；舊 WebKit 不支援 `worker-src`（以 MDN browser-compat-data 確認為 Safari 15.5）。新測試在撤銷對應修正時各自失敗。修正經一次複審，沒有嚴重或中度問題；三項輕微記在 `HANDOFF.md` 第 9 節，未改。  
- CI 第八次執行（`981435c`，B 批次 1）6 個工作全部通過：`node` 0.2 分、`ui` 0.8 分、`rust` 在 ubuntu-24.04 2.5 分、macos-15 1.8 分、windows-2025 2.3 分、`android` 2.7 分。  
- release 合併 manifest 含三個備份屬性。  
- `node scripts/check-versions.mjs` 回報 `OK: all versions are 0.4.0`。  
- 核心變更經過兩輪獨立審查，第二輪沒有嚴重或中度發現。  
- GitHub 上的 CI（`ci.yml`）第六次執行（`606ed61`）6 個工作全部通過，涵蓋 `node`、三個平台的 `rust`、`android`（除錯建置與 JUnit）與 `ui`。  
- 第七次執行（`67413e0`，增版提交）同樣 6 個工作全部通過，`android` 3.3 分；`setup-java` 步驟耗時由 0 秒變為 9 秒，與 Gradle 快取命中相符，但沒有日誌可以確認。  
- 以 0.4.0 在本機建出 release APK（`npm run tauri android build -- --apk --target aarch64`，`CARGO_BUILD_JOBS=2`，全程約 5.5 分）並以 uber-apk-signer 簽署：`src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-aligned-debugSigned.apk`，7,410,131 位元組，版本碼 4000；`apksigner verify` 通過（v2、v3），憑證摘要與前一版相同（`1e08a903…187b5953`）；`zipalign -c 4` 通過；APK 內的 manifest 含三個備份屬性；SHA-256 為 `4c3e5fde195443e952394b1edf895d3dd568862126bf6263b7abc4bdbb8e90ab`。已於同日安裝到 SM-A1760，見下一條。  
- 實機（2026-12-11，SM-A1760，Android 17，經 adb）：使用者同意後以 `adb install --no-incremental -r` 把 0.4.0（版本碼 4000）覆蓋安裝在 0.3.7 上，安裝成功；既有設定檔數量安裝前後都是 1，沒有動過它。  
  - 備份：`dumpsys package` 的旗標沒有 `ALLOW_BACKUP`；`adb shell bmgr backupnow com.havelight.pypasswords` 回應 `Backup is not allowed`。  
  - 存檔流程（只在新建的測試設定檔 `citest0400` 上操作）12 項通過，沒有任何錯誤訊息：建立設定檔（PWV3）；新增兩筆紀錄（第二次寫入會走到備份輪替）；編輯一筆並重新開啟確認內容已變更；刪除一筆；鎖定後以主碼解鎖；`am force-stop` 重啟後再解鎖，資料都在；刪除測試設定檔，清單回到原本的 1 個。  
  - 禁止截圖：這支手機是既有使用者，設定為關閉。升級後視窗旗標不含 `FLAG_SECURE`、`screencap` 不是全黑、設定頁核取方塊未勾選，三者一致，表示既有使用者關閉的設定在升級後維持關閉。  
- Rust 1.97.1 的 `aarch64-linux-android` target 已裝在這台主機。  

2026-12-11 晚（macOS 主機）：0.4.0 在 SM-A076B 的實機結果、批次 2 與 B1 的測試結果見 `HANDOFF.md` 8.1、8.2。0.5.0 發行時的測試數量：`cargo test --lib` 36 項、`npm test` 14 項、介面測試 28 項、Android JUnit 18 項，CI 與 `release.yml` 全部通過；0.5.0 在 SM-A1760 與本機 macOS 的結果見 `HANDOFF.md` 8.1。  

仍未驗證（0.5.0 發行後，完整清單見 `HANDOFF.md` 8.3）：  

- Windows 與 Linux 的實際操作：`release.yml` 已在 CI 建置兩次（0.4.0、0.5.0），但沒有在實機開過，CSP 與導覽攔截下能否載入頁面未知。  
- 桌面三個平台的存檔、刪除設定檔、匯出備份與複製；macOS 0.5.0 只確認畫面與解鎖。  
- B 批次 1：`browser/mod.rs`、`browser/install.rs` 與 `lib.rs` 的 macOS、Windows 分支沒有實際操作過；實際桌面上第二個實例是否把既有視窗帶到前景；同步與 0.3.7 的互通。  
- Android：裝置對裝置移轉是否排除、斷電情境、目錄 fsync 是否真正落盤、外部導覽的攔截、release 版 Worker 是否在 CSP 下執行、詢問畫面連點、真正的第三方 App。  
- 沒有裝置：Android 8.x（取不到 scheme）、Safari 15.5 以前的 WebKit。  
- 0.5.0 Release 的 `.dmg` 只有 ad-hoc 簽署、沒有經過公證，其他 Mac 下載後首次開啟的情形未測；`.deb` 沒有實測。  

## 本次學到的事

- 這台 Ubuntu 主機只有 7 GB 記憶體：`cargo` 與 Gradle 不同時執行。除錯組態第一次編譯很久，之後有快取。  
- 全域規則提到的 `~/.claude/templates/`、`~/.claude/packs/`、`~/.claude/scripts/` 在這台主機都不存在（2026-12-11 再次確認）。  
- `node --test tests/` 在 Node 24 會把目錄當模組載入而失敗，要用加引號的 glob：`node --test "tests/*.test.cjs"`。  
- Gradle 指令見 `CLAUDE.md`。`testUniversalDebugUnitTest` 不會觸發 Rust 建置；Gradle 需要 `tauri android build` 產生的三個未納入版控的檔案（`tauri.settings.gradle`、`app/tauri.build.gradle.kts`、`app/tauri.properties`）才能單獨執行。  
- `gh auth status` 在 Claude Code 的 session 裡會卡住不輸出，原因未查明；GitHub API 以 curl 連線正常，SSH 遠端正常。  
- `rustup toolchain install` 會順便自我更新 rustup（1.29.1 變成 1.29.3）。  
- tauri-build 在編譯期驗證 capabilities 的權限識別字，所以 `cargo test --lib` 能驗證 `default.json`。  
- 介面測試的假 IPC 是照 `vault.rs` 的契約寫的，改動 `vault_write` 或 `vault_delete` 的行為時要同步改 `tests/ui/run.mjs`。  
- GitHub 的工作日誌需要登入，但 runs、jobs 與 check-run annotations 的 API 對公開倉庫不需登入（`https://api.github.com/repos/<倉庫>/check-runs/<job id>/annotations`），可用 curl 查 CI 結果與錯誤註記。  
- 介面語言預設跟隨瀏覽器語系，介面測試必須固定語系（`locale: "zh-TW"`）。  
- Claude Code 的暫存目錄在 `/tmp`，是 3.6 GB 的 tmpfs（占用記憶體）且有配額，不要在裡面建置。  
- Maven Central 會對 GitHub runner 回應 429，重試無效，要用快取或鏡像。Gradle 的 init script 在 `pluginManagement` 原本沒有宣告 repositories 時，加入鏡像會讓預設的 Plugin Portal 失效，必須明確補回 `gradlePluginPortal()`。錯誤註記要先截短各行，否則超長行會把關鍵段落擠掉。  
- 啟動 App 時若已啟用生物辨識會先跳出指紋視窗，按「改用主碼」可取消。  
- uiautomator 對 WebView 內核取方塊的 `checked` 屬性不可靠，要用截圖判斷。  
- playwright-core 裝在倉庫以外的暫存目錄，重開機後可能需要重裝。  
- Argon2id 對照：從 `src/index.html` 切出 `/*A2*/` 到 `/*A2END*/`，與 Node 24 的 `crypto.argon2Sync('argon2id', {message, nonce, parallelism: 1, tagLength: 32, memory: 19456, passes: 2})` 比對。  
- BLAKE2b 的 64 位元組輸出可與 `crypto.createHash('blake2b512')` 比對；32 位元組不能用 `outputLength` 取得（會擲出錯誤），改用 Python 的 `hashlib.blake2b(digest_size=32)`。  
- 合併 manifest 在 `src-tauri/gen/android/app/build/intermediates/merged_manifest/universalRelease/processUniversalReleaseMainManifest/AndroidManifest.xml`。  
- Tauri 外掛的原始碼在 `~/.cargo/registry/src/index.crates.io-*/`，可直接查證行為；剪貼簿外掛的 Android 端是 `android/src/main/java/ClipboardPlugin.kt`。  
- `tauri-codegen` 2.8.0 的 `src/embedded_assets.rs` 會為內嵌 script 計算 CSP 雜湊（`inline_scripts`）。本專案 `Cargo.lock` 釘的是 tauri-codegen 2.7.2，查證時以 lock 檔的版本為準。  
- Claude Code 的 session 沒有圖形環境（`DISPLAY` 與 `WAYLAND_DISPLAY` 都是空的）。要執行桌面 App 可用 `Xvfb`（已安裝）：設 `GDK_BACKEND=x11`、`WEBKIT_DISABLE_DMABUF_RENDERER=1`、`WEBKIT_DISABLE_COMPOSITING_MODE=1`，並把 `XDG_DATA_HOME`、`XDG_CONFIG_HOME`、`XDG_CACHE_HOME` 指到暫存目錄，才不會碰到這台主機真實的 App 資料；視窗可用 `xwininfo -root -tree` 清點。除錯組態的執行檔是 `src-tauri/target/debug/pypasswords`，沒有 `devUrl` 也能獨立執行。  
- 這台主機沒有安裝 Windows 與 macOS 的 Rust target，`cfg` 限定於這兩個平台的程式在本機不會被編譯，要等推送後的 CI。  
- 同一個 crate 的寫手 agent 要依序執行：並行時會看到對方編到一半、無法編譯的程式。唯讀的查證 agent 不用 cargo，可以和寫手並行。  
- 介面測試的假 IPC 現在會判斷檔案是否可用並回傳 `badinput`，新寫的契約步驟要用可用的密文位元組（例如 PWV2 檔頭加 60 位元組）。  
- `cfg(desktop)` 與 `cfg(mobile)` 由 tauri-build 提供，本 crate 可以直接使用。  

## 0.6.0 狀態（2026-12-19 發行）

- 已實作桌面 Chrome／Edge 儲存與填入、Linux Native Messaging、連接狀態與中斷連接；擴充功能不列舉密碼庫，填入請求短效、一次性並綁定 HTTPS 來源與原分頁。  
- 已實作 Android 手動選取未符合紀錄後連結網站或 App；未信任瀏覽器、非 https 或無法確認加密時不提供網站連結，App 簽章不符時警告。受控寫入走版本核對與 `VaultFiles.change`，失敗仍完成填入。  
- 已實作 `username`、`urls`、多 App 連結管理、備註逐筆編輯、搜尋 `name`、CSV 預覽與重複偵測、`.bin.damaged` 救援與備份提醒。  
- 標籤 `0.6.0` 指向 `f1d35a8ea23a5dce03f398fcb906c8680c038d87`；`release.yml` run 50501142274 成功，五個資產已核對大小與 SHA-256。F-Droid metadata 已更新為 0.6.0（6000）與標籤 commit。  

## 0.6.1 狀態（2026-12-20 發行）

- Linux 實機測試（Ubuntu 26.04、GNOME Wayland、Release `.deb` 0.6.0、隔離設定檔 `LinuxTest060`）通過：啟動與單一實例、解鎖與重新解鎖、紀錄建立／編輯／搜尋／複製／刪除、多網址與備註逐筆編輯、Chrome 連接與中斷／重新連接（manifest 與擴充功能資料夾清除及重建經後端核對）、逐站啟停、擴充功能儲存、非標準表單拒絕、備份匯出（`.sha256` 一致）與匯入、CSV 預覽（新增 1、重複 1、衝突 1）、`.bin.damaged` 救援為新設定檔與保留檔刪除。  
- 發現並修正四項缺陷：`browser-extension/fill.js` 物件方法簡寫無法被 Chrome `scripting.executeScript` 序列化注入，桌面自動填入回傳 `null` 而失效（改為函數表示式，擴充功能 1.1.1，測試改走 `toString` 序列化路徑；Windows、macOS 理論上同受影響，未實機驗證）；Linux 深色模式未宣告 `color-scheme` 導致下拉選單白底白字；刪除損毀保留檔提示顯示完整檔名卻只接受設定檔名稱（改為明寫名稱並同時接受完整檔名）；紀錄詳情密碼圓點溢出密碼框。  
- 版號已更新至 0.6.1（Android 版本碼 6001，Fastlane 兩語系 `6001.txt`，擴充功能 1.1.1）。標籤 `0.6.1` 指向 `64670be9b5357b13879855f77eaa7e8e60442297`，GitHub Release 已發布且為 Latest；`release.yml` run 50549597579 成功，五個資產已下載核對大小與 SHA-256 與 GitHub digest 一致，APK 簽署憑證與前版相同。F-Droid metadata 已更新為 0.6.1（6001）與標籤 commit。`0.6.0` 標籤未移動。0.6.1 未實機安裝驗證；Windows、macOS 瀏覽器連接與填入、Android 多連結流程與覆蓋升級仍未實機驗證。測試設定檔 `LinuxTest060`、`RescuedTest060`、`ImportedTest060` 保留未清理。  

## 0.6.2 狀態（2026-12-20 發行）

- 修正 Android 背景鎖定失效：改以時間戳記判定（`hiddenAt`、`lastAct`、`revUntil`、`edUntil`），背景、閒置與密碼顯示時間照算；SM-T500 複測背景 70 秒鎖定、短暫背景不鎖、閒置 1 分鐘鎖定、密碼 30 秒隱藏通過。標籤 `0.6.2` 指向 `fd59c577ac3765284ac9bd7b4593c9fbec8c5a22`，GitHub Release 已發布且為 Latest，五個資產已核對大小與 SHA-256，F-Droid metadata 已更新為 0.6.2（6002）與標籤 commit。  
- Android 手動實測（2026-12-20，使用者操作 SM-T500，Android 12，隔離測試設定檔 `AndroidTestManual` 假資料，既有設定檔未開啟）：系統設定啟用 ArgoVault 自動填入服務成功；ArgoVault 鎖定狀態下於 Chrome 開啟 github.com/login，點帳號欄位出現提示，解鎖測試設定檔選「GitHub測試」紀錄，帳號與密碼填入成功，未送出登入；於 Chrome 開啟 gitlab.com/users/sign_in（未符合網站），手動展開全部紀錄選同一筆，出現連結詢問，確認連結後填入成功，未送出；重新整理 GitLab 登入頁，該紀錄直接出現在符合清單，連結保存確認。先前未驗證的 Android 自動填入實際填入與多連結流程至此驗證通過。生物驗證已於 2026-12-20 由使用者確認驗證通過（裝置與細節未提供）；Windows、macOS 瀏覽器實際連接與填入仍未驗證。  

## 參考資料

以下六筆於 2026-12-11 開啟查證。  

- Android Developers. (n.d.-a). *Back up user data with Auto Backup*. Google. https://developer.android.com/identity/data/autobackup  
- Android Developers. (n.d.-b). *Copy and paste*. Google. https://developer.android.com/develop/ui/views/touch-and-input/copy-paste  
- Android Developers. (n.d.-c). *AutofillService*. Google. https://developer.android.com/reference/android/service/autofill/AutofillService  
- Android Developers. (n.d.-d). *Behavior changes: Apps targeting Android 12*. Google. https://developer.android.com/about/versions/12/backup-restore  
- Microsoft. (n.d.). *Naming files, paths, and namespaces*. Microsoft Learn. https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file  
- Tauri. (n.d.). *Content Security Policy (CSP)*. https://v2.tauri.app/security/csp/  

以下一筆由查證 agent 於 2026-12-11 引用，版本日期與章節編號依其筆記，主 session 未另行開啟核對。  

- W3C. (2026, December 8). *Content Security Policy Level 3* (W3C Working Draft). https://www.w3.org/TR/CSP3/  
