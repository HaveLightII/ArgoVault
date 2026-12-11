# ArgoVault 專案現況

更新於 2026-12-11。B 批表格中尚未動工項目的行號以 A 批提交為準；B 批次 1 之後 `vault.rs`、`lib.rs`、`browser/mod.rs`、`sync.rs` 與 `VaultFiles.kt` 的行號已變動，動工前以內容重新定位。  

## 現況

- 最新發行版 0.3.7（Android 版本碼 3007）；桌面安裝檔停在 0.3.6。`main` 的版本號已改為 0.4.0（版本碼 4000），尚未發行、尚未打標籤。分支 `main`，遠端 `git@github.com:HaveLightII/ArgoVault.git`。  
- 設計、平台整合、建置與實機驗證紀錄都在 `HANDOFF.md`。該檔仍用於對話介面交接，其中的容器說明、快照指令與 `present_files` 規則不可刪。  
- A 批（A1 至 A9）與 B6 已於 2026-12-11 實作完成並通過本機檢查。專案層 `CLAUDE.md` 已建立。這些變更尚未發行。0.4.0 已於 2026-12-11 裝到 SM-A1760 實測（備份被拒、存檔流程通過、禁止截圖設定維持），細節見「已驗證與未驗證」。  
- B 批次 1（B4、B7、B9、B10）已於 2026-12-11 實作、審查並通過本機檢查，已推送（`981435c`），尚未發行。CI 第八次執行 6 個工作全部通過，macOS 與 Windows 的分支已由 CI 編譯並通過單元測試；這兩個平台的實際操作仍未測。批次 2 為 B2、B3、B5，批次 3 為 B1；B6 的全新安裝驗證、B8、B11、B12 不在這一輪。  
- 2026-12-11 全專案檢視的各項風險說明與依據在 `docs/review-2026-12-11.md`，需要時只讀對應的段落。該檔依使用者決定不納入版控（`.gitignore` 的 `docs/review-*.md`），只存在 Ubuntu 主機。  
- CI 首次執行（2026-12-11，提交 `33cdc64`）：`node` 與三個平台的 `rust` 通過；`ui` 失敗，原因是介面語言預設跟隨瀏覽器語系而 runner 是英文，屬測試假設問題，已修正；`android` 在 `tauri android build` 步驟失敗，原因未能查明（工作日誌需要登入，公開註記只有 `Process completed with exit code 1.`）。  
- CI 第二次執行（提交 `f6f333f`，只含介面測試修正與 `android` 的日誌註記）：6 個工作全部通過。耗時：`node` 0.2 分、`ui` 0.9 分、`rust` 在 ubuntu-24.04 2.3 分、macos-15 2.4 分、windows-2025 3.3 分、`android` 4.4 分。`release.yml` 尚未執行，要到下次發行才會實跑。  
- `android` 後續：第四次（`c70485a`）失敗，註記顯示 Gradle 下載相依套件時 Maven Central 回應 429（Too Many Requests）；首次失敗（`33cdc64`）的時間點與此相符，但沒有日誌可以證實。第五次（`451d900`，加 `setup-java` 的 Gradle 快取與 3 次重試）三次嘗試都失敗，同一個步驟；註記被兩行超長的錯誤訊息擠掉關鍵段落，沒有直接證據，但限流持續的時間顯然比重試間隔長。  
- 第六次（`606ed61`）：6 個工作全部通過，`android` 4.6 分。做法：新增只在 CI 使用的 Gradle init script（`.github/gradle/ci-mirror.init.gradle`，由 workflow 複製到 `~/.gradle/init.d/`），把 Maven Central 鏡像排在所有 repositories 最前面，原有的保留作後備；重試改為最多 2 次；註記改為先截短各行並保留 `What went wrong` 段落。`setup-java` 的 Gradle 快取只在工作成功時儲存，所以第六次之後才會有快取；是否命中尚未觀察到。  
- 全域規則要求的 token 檢視沒有做：`~/.claude/scripts/token-usage.py` 在這台主機不存在。  

## 交接：接續工作從這裡開始（2026-12-11）

寫給下一個 session，可能在另一台電腦。先讀這一節，其餘各節需要時再查。  

### 目前在哪裡

- `main` 已推送，版本 0.4.0，未打標籤、未發行。B 批次 1 的 CI（`981435c`）6 個工作全部通過。  
- 使用者的方向：接下來做 0.4.0 發行前的實測。  
- 待使用者決定的兩件事：  
  - 0.4.0 是否一併公開 Windows 與 macOS 的安裝檔。`release.yml` 會附上四個檔案，而這兩個平台這一版沒有實機測試。我的建議：發行後移除那三個檔案，只留 APK 與 `.deb`（0.3.3 到 0.3.5 也是如此）。  
  - 批次 2（B2、B3、B5）與批次 3（B1）排在 0.4.0 之前還是之後。我的建議：之後。這四項在 0.3.7 就是現在的行為，不做不會讓 0.4.0 變差。  

### Android 實測清單（SM-A1760）

APK 的準備狀況見本節最後的「實測用的 APK」。只在新建的測試設定檔上操作，不開啟使用者既有的設定檔；測完刪除測試設定檔，確認清單回到原本的數量。  

| 項目 | 做法 | 通過條件 |
| --- | --- | --- |
| 存檔流程 | 建立測試設定檔（PWV3）；新增兩筆紀錄；編輯一筆後重新開啟；刪除一筆；鎖定後以主碼解鎖；`am force-stop` 重啟後再解鎖；刪除測試設定檔 | 每一步都沒有錯誤訊息，資料與預期相同（2026-12-11 早上對舊 APK 做過同樣的 12 項） |
| 目錄 fsync | 存檔流程之後執行 `adb logcat -d -s ArgoVault` | 沒有 `directory fsync failed` 這行警告 |
| 自動填入的填入 | 在瀏覽器的登入頁與一個原生 App 觸發填入，步驟沿用 `HANDOFF.md` 8.2 | 就地填入與清單都正常 |
| 自動填入的儲存彈窗 | 在登入頁送出新的帳密，同意系統的儲存提示，存進測試設定檔；再改一次密碼觸發更新 | 彈窗寫入成功，主畫面重新開啟後看得到；這條路徑走 `VaultFiles.change` 與 `save-<數字>.tmp`，正是 B9 改過的地方 |
| 生物辨識解鎖 | 在測試設定檔啟用生物辨識，鎖定後以指紋解鎖（`HANDOFF.md` 8.2 第 8、9 項） | 解鎖成功；需要使用者本人按指紋 |
| 同步（選做） | 手機與桌面互相分享、接收一次 | 傳輸成功；可順便確認 B7 沒有影響正常配對 |

不在這次範圍：全新安裝時禁止截圖預設開啟（要解除安裝，等於清空手機上的資料，須先匯出備份並取得使用者同意）；`.bin.damaged` 與暫存檔清理（release 版讀不到 App 私有目錄，只有 JUnit 涵蓋）。  

操作提示：啟動 App 時若已啟用生物辨識會先跳出指紋視窗，按「改用主碼」可取消；uiautomator 對 WebView 內核取方塊的 `checked` 屬性不可靠，要用截圖判斷；release 版不能用 `run-as`。  

### 桌面實測清單

這個 session 沒有圖形環境，桌面 App 沒有人實際按過。要由使用者在有桌面的機器上操作，任何一個桌面平台都可以先做，發行 `.deb` 前至少要在 Ubuntu 做一次。  

```
cd ~/gits/ArgoVault
npm run tauri build -- --bundles deb
```

1：進入專案。  
2：建置 `.deb`，產物在 `src-tauri/target/release/bundle/deb/ArgoVault_0.4.0_amd64.deb`；這台 Ubuntu 主機只有 7 GB 記憶體，建置前先問使用者，並設 `CARGO_BUILD_JOBS=2`。Ubuntu 主機還沒有跑過 0.4.0 的 `tauri build`。  

| 項目 | 通過條件 |
| --- | --- |
| 建立測試設定檔、新增與編輯紀錄、重新開啟 | 存檔成功，資料都在 |
| 匯出備份 | 系統儲存對話框出現，檔案寫出並通過讀回驗證（A4 收斂過對話框與檔案權限） |
| 複製帳號或密碼 | 剪貼簿拿得到內容（A4 收斂過剪貼簿權限） |
| 刪除測試設定檔 | 清單與磁碟上都不再有它 |
| App 開著時再啟動一次 | 第二個實例立刻結束，既有視窗被帶到前景；Wayland 可能只跳通知，照實記錄 |

### 實測通過後的發行步驟

1. 更新 README 中文與英文的下載段落（目前指向 `releases/tag/0.3.7`，並寫著桌面版自 0.3.6 起沒有變更）。  
2. `HANDOFF.md` 第 13 節加上 0.4.0 一列；`docs/status.md` 補記實測結果。  
3. 執行 `CLAUDE.md` 的全部檢查，提交並推送，等 CI 全過。  
4. 打標籤 `0.4.0`（沒有 `v` 前綴）並推送，隨即建立 GitHub Release，發行說明要含「版本碼 4000」（F-Droid 的更新檢查靠這個字樣），並附上簽署後的 APK。標籤與 Release 是對外動作，動手前要使用者明確同意。  
5. `release.yml` 第一次實跑：`publish` 若因 Release 尚未建立而失敗，建立後重跑失敗的工作。  
6. 依使用者的決定處理 Windows 與 macOS 的安裝檔。  

Ubuntu 主機的 Claude Code session 裡 `gh` 會卡住（原因未查明），建立 Release 可能要由使用者在瀏覽器或自己的終端機做。  

### 發行之後：批次 2 與批次 3

- 開新的 session，主 session 用 opus high。這一輪的主 session 跑在 Fable 5.2，不符合全域規則，下次開始時提醒使用者一次即可。  
- 批次 2：B5 加 B3（同一個 Kotlin 檔，交給同一個寫手），再做 B2。查證結果與建議做法見「批次 2 動工前的查證結果」。B2 把 14 個 `style="` 屬性改成 CSS 類別屬於我的建議，動工時定案並記入決策表。  
- 批次 3：B1。會新增詢問畫面，動工前先把畫面與文字的設計給使用者看過。  
- 這一輪的做法可以沿用：每個寫手一份 brief（目標、可動的檔案、已決定的做法、檢查指令、回報格式），寫手依序執行，一個 opus high 審查、一個修正，只複審修正過的部分，檢查全過才提交。  

### 換電腦要注意

- 各台主機安裝的工具不同，動手前先用 `command -v` 確認，不要假設。macOS 主機的 NDK 是 28.2（B12 尚未統一），簽署工具的檔名也不同，見 `HANDOFF.md` 第 2 節與第 7 節。  
- 手機是以無線偵錯連到 Ubuntu 主機的，位址不記在倉庫裡；換電腦後要重新 `adb connect` 或配對。  
- 建置產物（APK、`.deb`）不進版控，只存在建置它的那台主機。  
- 介面測試需要 playwright-core 1.66.0，裝在倉庫以外，每台主機要各自安裝：`npm install playwright-core@1.66.0`，再以 `PLAYWRIGHT_CORE` 指向它。  
- Ubuntu 主機上有一個先前 session 留下的殼層（PID 220330，每 3 秒檢查一次有沒有 Gradle 程序，因為比對到自己的指令列而結束不了）。它不影響建置，使用者尚未決定是否停掉。  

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

行號為 A 批提交的現況（以內容 grep 重新定位）。  

| 編號 | 類別 | 項目 | 位置與做法 | 待確認 |
| --- | --- | --- | --- | --- |
| B1 | 核心 | 自動填入的來源信任 | `ArgoAutofillService.kt:159` 目前只在沒有網域時才取 App 簽章，改為一律取得並傳給驗證畫面；某套件第一次提供 `webDomain` 時詢問是否信任它為瀏覽器，記下套件與憑證；未信任前不走就地直接填入（`src/index.html:1199-1200`），來源列（`:1188`）同時顯示 App 名稱與套件。`http` 來源一律顯示清單與警告（`scheme` 已傳入但前端未使用） | 信任清單存原生端 SharedPreferences（已決定），由 `PwAF` 新增讀寫方法。詢問畫面的設計須先給使用者看過；新增的詢問文字須加進 `EN` 字典；實機驗證 |
| B2 | 核心 | 主 WebView 加 CSP | `src-tauri/tauri.conf.json:18-20`（目前 `"csp": null`），起點為 `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src blob:; connect-src ipc: http://ipc.localhost; base-uri 'none'; form-action 'none'` | 三個平台實測。頁面大量使用 `style` 屬性；Tauri 對 `style-src` 注入 nonce 後 `'unsafe-inline'` 可能失效，需要 `dangerousDisableAssetCspModification: ["style-src"]`，這點憑記憶，未查證。Worker 被擋時程式會退回主執行緒 |
| B3 | 一般 | 複製密碼標記為敏感 | `PwBio.kt` 新增帶 `ClipDescription.EXTRA_IS_SENSITIVE` 的複製方法，`src/index.html:674` 的 `copy()` 在 Android 改用它 | Android 13 以上實機確認預覽不顯示明文 |
| B4 | 核心 | 桌面單一實例鎖涵蓋 Linux | 程式碼已完成（2026-12-11）：鎖與喚起既有視窗的機制移到 `src-tauri/src/instance.rs`，三個桌面平台共用；細節見 `HANDOFF.md` | 實際桌面（GNOME Wayland）上既有視窗是否被帶到前景；macOS 與 Windows 的分支已由 CI 編譯並通過單元測試（`981435c`），實機未測 |
| B5 | 核心 | `PwBio` 掛載方式 | 封鎖主 WebView 的外部導覽（已決定；`MainActivity.kt:31` 的 `addJavascriptInterface` 保留），以 Tauri 的導覽攔截只允許 App 自己的來源；`PwBio.kt:56` 的字串拼接改用 `JSONObject.quote` | 實機重測生物辨識流程（`HANDOFF.md` 8.2 第 8、9 項） |
| B6 | 一般 | 禁止截圖預設開 | 程式碼已完成（`src/index.html:416` 的 `DEF.secure` 為 `true`，`MainActivity.kt` 的 `applySecure()` 出錯時維持保護），待實機確認 | 既有使用者關閉的設定維持關閉，已實機確認；新安裝預設開啟與首次啟動有無空窗仍待全新安裝時確認 |
| B7 | 核心 | 同步監聽迴圈 | 程式碼已完成（2026-12-11）：配對碼驗證前共用 5 秒總期限（`sync.rs` 的 `PRE`），維持序列處理 | 與 0.3.7 的互通、Android 實機與區網上的表現未測。已知限制：同時有兩條以上不送資料的連線排隊時，排在後面的接收端仍會逾時 |
| B8 | 核心 | Argon2id 參數 | 目前等於 OWASP 最低建議值（憑記憶，未查證）。現在不動；改用 WebAssembly 時以檔頭版本碼 `0x02` 提高記憶體用量 | 與路線圖的 WebAssembly 項目一起做 |
| B9 | 核心 | Android 寫入的殘餘風險 | 程式碼已完成（2026-12-11）：`VaultFiles.change` 在改名與刪除後對目錄 fsync，並在鎖內清理殘留的暫存檔 | 實機：存檔流程重測；以 logcat 確認沒有 `directory fsync failed` 警告；`createTempFile` 的實際檔名形狀 |
| B10 | 核心 | 主檔與 `.bak` 都不可用時的同名新建 | 程式碼已完成（2026-12-11）：寫入新主檔前把損毀的主檔改名為 `<名稱>.bin.damaged`，只留最近一份，刪除設定檔時一併刪除；桌面、Android 與介面測試的假 IPC 一致。前端的 `storeGet` 只快取可用的檔案，所以新建與匯入在這種情況不會跳出同名確認 | Windows 上以改名取代既有的 `.damaged` 未測；實機無法直接檢查（release 版讀不到 App 私有目錄） |
| B11 | 一般 | 發行前的實測清單 | 桌面三個平台：存檔、刪除設定檔、匯出備份、複製。Android：備份排除、存檔流程與升級後的禁止截圖設定已在 SM-A1760 完成；剩下自動填入的填入與儲存彈窗、生物辨識解鎖、全新安裝的禁止截圖預設。發行當下：改 README 第 18、183 行的下載段落（目前指向 `releases/tag/0.3.7`）；打標籤 `0.4.0` 並建立 Release（`release.yml` 會在推送標籤時首次實跑，建置桌面安裝檔）；`HANDOFF.md` 第 13 節加上 0.4.0 一列 | 實機測過的 APK 建於 B 批次 1 之前，發行前要以最新的 `main` 重建並重測（寫入路徑已改，自動填入的儲存彈窗也走這段程式）。A4 收斂了對話框與剪貼簿的權限，桌面真實 App 的匯出與複製要實際操作一次。`release.yml` 會附上四個安裝檔（`.exe`、`.msi`、`.deb`、`.dmg`），缺一個 `publish` 就失敗，而且 Release 必須先存在；Windows 與 macOS 的安裝檔是否一併公開，待使用者決定 |
| B12 | 一般 | macOS 主機的 NDK 統一 | 由 28.2 改為 `27.2.12479018` | 無 |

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

未執行或未驗證：  

- Windows 與 macOS 上的 `tauri build` 與實際操作。  
- 桌面的 `tauri build`（Linux 只做過除錯組態的 `cargo build`）。  
- `release.yml`。  
- 這次實機沒有測到的：新安裝時禁止截圖預設開啟與首次啟動有無空窗（需要全新安裝）；自動填入的填入與儲存彈窗（`AutofillSaveActivity` 的寫入路徑）；生物辨識解鎖（只按了「改用主碼」取消，沒有驗證）；裝置對裝置移轉是否排除；斷電情境。  
- 其他實機測試（Windows、macOS 與其他 Android 機型）。  
- 桌面真實 App 的存檔與刪除。  
- B 批次 1：`browser/mod.rs`、`browser/install.rs` 與 `lib.rs` 的 macOS、Windows 分支只有 CI 的編譯與單元測試，沒有在這兩個平台實際操作過；實際桌面上第二個實例是否把既有視窗帶到前景（虛擬顯示沒有視窗管理員，看不出來）；Android 實機上的目錄 fsync、暫存檔清理與存檔流程；同步與 0.3.7 的互通。  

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
