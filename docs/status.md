# ArgoVault 專案現況

更新於 2026-12-11。行號以 A 批提交為準。  

## 現況

- 最新發行版 0.3.7（Android 版本碼 3007）；桌面安裝檔停在 0.3.6。`main` 的版本號已改為 0.4.0（版本碼 4000），尚未發行、尚未打標籤。分支 `main`，遠端 `git@github.com:HaveLightII/ArgoVault.git`。  
- 設計、平台整合、建置與實機驗證紀錄都在 `HANDOFF.md`。該檔仍用於對話介面交接，其中的容器說明、快照指令與 `present_files` 規則不可刪。  
- A 批（A1 至 A9）與 B6 已於 2026-12-11 實作完成並通過本機檢查。專案層 `CLAUDE.md` 已建立。這些變更尚未發行。0.4.0 已於 2026-12-11 裝到 SM-A1760 實測（備份被拒、存檔流程通過、禁止截圖設定維持），細節見「已驗證與未驗證」。  
- 2026-12-11 全專案檢視的各項風險說明與依據在 `docs/review-2026-12-11.md`，需要時只讀對應的段落。該檔依使用者決定不納入版控（`.gitignore` 的 `docs/review-*.md`），只存在 Ubuntu 主機。  
- CI 首次執行（2026-12-11，提交 `33cdc64`）：`node` 與三個平台的 `rust` 通過；`ui` 失敗，原因是介面語言預設跟隨瀏覽器語系而 runner 是英文，屬測試假設問題，已修正；`android` 在 `tauri android build` 步驟失敗，原因未能查明（工作日誌需要登入，公開註記只有 `Process completed with exit code 1.`）。  
- CI 第二次執行（提交 `f6f333f`，只含介面測試修正與 `android` 的日誌註記）：6 個工作全部通過。耗時：`node` 0.2 分、`ui` 0.9 分、`rust` 在 ubuntu-24.04 2.3 分、macos-15 2.4 分、windows-2025 3.3 分、`android` 4.4 分。`release.yml` 尚未執行，要到下次發行才會實跑。  
- `android` 後續：第四次（`c70485a`）失敗，註記顯示 Gradle 下載相依套件時 Maven Central 回應 429（Too Many Requests）；首次失敗（`33cdc64`）的時間點與此相符，但沒有日誌可以證實。第五次（`451d900`，加 `setup-java` 的 Gradle 快取與 3 次重試）三次嘗試都失敗，同一個步驟；註記被兩行超長的錯誤訊息擠掉關鍵段落，沒有直接證據，但限流持續的時間顯然比重試間隔長。  
- 第六次（`606ed61`）：6 個工作全部通過，`android` 4.6 分。做法：新增只在 CI 使用的 Gradle init script（`.github/gradle/ci-mirror.init.gradle`，由 workflow 複製到 `~/.gradle/init.d/`），把 Maven Central 鏡像排在所有 repositories 最前面，原有的保留作後備；重試改為最多 2 次；註記改為先截短各行並保留 `What went wrong` 段落。`setup-java` 的 Gradle 快取只在工作成功時儲存，所以第六次之後才會有快取；是否命中尚未觀察到。  
- 全域規則要求的 token 檢視沒有做：`~/.claude/scripts/token-usage.py` 在這台主機不存在。  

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

本次由我決定的事：  

- 全域規則指定的範本 `~/.claude/templates/status.md` 在這台主機不存在，本檔未依範本撰寫。  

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
| B1 | 核心 | 自動填入的來源信任 | `ArgoAutofillService.kt:159` 目前只在沒有網域時才取 App 簽章，改為一律取得並傳給驗證畫面；某套件第一次提供 `webDomain` 時詢問是否信任它為瀏覽器，記下套件與憑證；未信任前不走就地直接填入（`src/index.html:1199-1200`），來源列（`:1188`）同時顯示 App 名稱與套件。`http` 來源一律顯示清單與警告（`scheme` 已傳入但前端未使用） | 信任清單存放處：自動填入畫面是唯讀的，我建議存原生端 SharedPreferences，由 `PwAF` 新增讀寫方法。新增的詢問文字須加進 `EN` 字典 |
| B2 | 核心 | 主 WebView 加 CSP | `src-tauri/tauri.conf.json:18-20`（目前 `"csp": null`），起點為 `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src blob:; connect-src ipc: http://ipc.localhost; base-uri 'none'; form-action 'none'` | 三個平台實測。頁面大量使用 `style` 屬性；Tauri 對 `style-src` 注入 nonce 後 `'unsafe-inline'` 可能失效，需要 `dangerousDisableAssetCspModification: ["style-src"]`，這點憑記憶，未查證。Worker 被擋時程式會退回主執行緒 |
| B3 | 一般 | 複製密碼標記為敏感 | `PwBio.kt` 新增帶 `ClipDescription.EXTRA_IS_SENSITIVE` 的複製方法，`src/index.html:674` 的 `copy()` 在 Android 改用它 | Android 13 以上實機確認預覽不顯示明文 |
| B4 | 核心 | 桌面單一實例鎖涵蓋 Linux | 鎖目前在 `src-tauri/src/browser/mod.rs:261-274`（`primary()`），只編譯於 macOS 與 Windows（`lib.rs:287-295`）；移出 `browser` 模組供所有桌面平台使用。取鎖失敗時目前會無鎖繼續（`lib.rs:293`），一併檢討。這也是桌面寫入跨程序競態（兩個視窗同時存同一個設定檔）的根治條件 | Ubuntu 主機實測開第二個視窗 |
| B5 | 核心 | `PwBio` 掛載方式 | `MainActivity.kt:31` 的 `addJavascriptInterface` 改為限定來源的訊息通道，或封鎖主 WebView 的外部導覽；`PwBio.kt:56` 的字串拼接改用 `JSONObject.quote` | 實機重測生物辨識流程（`HANDOFF.md` 8.2 第 8、9 項） |
| B6 | 一般 | 禁止截圖預設開 | 程式碼已完成（`src/index.html:416` 的 `DEF.secure` 為 `true`，`MainActivity.kt` 的 `applySecure()` 出錯時維持保護），待實機確認 | 既有使用者關閉的設定維持關閉，已實機確認；新安裝預設開啟與首次啟動有無空窗仍待全新安裝時確認 |
| B7 | 核心 | 同步監聽迴圈 | `src-tauri/src/sync.rs:127-139` 為序列處理，區網內的連線每次可占住 10 秒（`IO` 逾時，`sync.rs:20`）。檢視時只指出現象，未提做法；我的建議是縮短驗證前的逾時 | 做法待定 |
| B8 | 核心 | Argon2id 參數 | 目前等於 OWASP 最低建議值（憑記憶，未查證）。現在不動；改用 WebAssembly 時以檔頭版本碼 `0x02` 提高記憶體用量 | 與路線圖的 WebAssembly 項目一起做 |
| B9 | 核心 | Android 寫入的殘餘風險 | 改名後對目錄 fsync；清理 `backup-*.tmp`、`save-*.tmp` 殘留檔（`VaultFiles.kt`） | 改暫存檔名可能和自動填入儲存視窗進行中的寫入互相干擾，需實機驗證 |
| B10 | 核心 | 主檔與 `.bak` 都不可用時的同名新建 | 目前會直接覆蓋主檔而不留備份（桌面與 Android 相同） | 是否另存為新的檔案種類；兩個平台要一致 |
| B11 | 一般 | 發行前的實測清單 | 桌面三個平台：存檔、刪除設定檔、匯出備份、複製。Android：備份排除、存檔流程與升級後的禁止截圖設定已在 SM-A1760 完成；剩下自動填入的填入與儲存彈窗、生物辨識解鎖、全新安裝的禁止截圖預設。發行當下：改 README 第 18、183 行的下載段落（目前指向 `releases/tag/0.3.7`）；打標籤 `0.4.0` 並建立 Release（`release.yml` 會在推送標籤時首次實跑，建置桌面安裝檔）；`HANDOFF.md` 第 13 節加上 0.4.0 一列 | 無 |
| B12 | 一般 | macOS 主機的 NDK 統一 | 由 28.2 改為 `27.2.12479018` | 無 |

## 已驗證與未驗證

本次已確認（2026-12-11，Ubuntu 主機）：  

- `npm test` 14 項通過。  
- 介面測試 18 項通過。  
- `cargo test --lib -j 2` 23 項通過。  
- `VaultFilesTest` 4 項通過。  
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
- `tauri-codegen` 2.8.0 的 `src/embedded_assets.rs` 會為內嵌 script 計算 CSP 雜湊（`inline_scripts`）。  

## 參考資料

以下六筆於 2026-12-11 開啟查證。  

- Android Developers. (n.d.-a). *Back up user data with Auto Backup*. Google. https://developer.android.com/identity/data/autobackup  
- Android Developers. (n.d.-b). *Copy and paste*. Google. https://developer.android.com/develop/ui/views/touch-and-input/copy-paste  
- Android Developers. (n.d.-c). *AutofillService*. Google. https://developer.android.com/reference/android/service/autofill/AutofillService  
- Android Developers. (n.d.-d). *Behavior changes: Apps targeting Android 12*. Google. https://developer.android.com/about/versions/12/backup-restore  
- Microsoft. (n.d.). *Naming files, paths, and namespaces*. Microsoft Learn. https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file  
- Tauri. (n.d.). *Content Security Policy (CSP)*. https://v2.tauri.app/security/csp/  
