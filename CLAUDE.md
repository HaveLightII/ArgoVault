# ArgoVault 專案設定

Tauri 2 的離線密碼管理器。全域規則另載入，本檔只放本專案特有的內容。  

## 倉庫與設計文件

- 遠端：`git@github.com:HaveLightII/ArgoVault.git`，分支 `main`。  
- 設計文件以 `HANDOFF.md` 為準；`docs/status.md` 是 session 之間的交接檔。  
- `HANDOFF.md` 仍用於對話介面交接，其中的容器說明、快照指令與 `present_files` 規則不可刪。  
- 匯入的 pack：無（模式為 balanced）。  

## 命名與 Markdown 慣例

完整內容見 `HANDOFF.md` 第 2 節，常用的幾條：  

- 繁體中文（台灣用語），禁止表情符號；函數與變數用 camelCase。  
- Markdown：標題僅一個 `#`，次標題 `##`、`###`；段落行尾加兩個空格；標題、列表、表格前後留空白行；表格附 `| --- |`。  
- 指令列區塊內不寫註解，說明以「行號：說明」列在區塊後。  
- 新增任何使用者看得到的字串，必須同時加進 `src/index.html` 的 `EN` 字典。  

## 釘選版本

- Rust 1.97.1（`rust-toolchain.toml`）。  
- tauri-cli 2.12.2（`fdroid/metadata/com.havelight.pypasswords.yml` 與 `HANDOFF.md` 第 11 節）。  
- Android NDK 27.2.12479018，由環境變數 `NDK_HOME` 提供；Gradle 沒有釘 `ndkVersion`。  
- Gradle wrapper 9.6.1；`JAVA_HOME` 為 JDK 17。  
- Node 24。  
- 介面測試用 playwright-core 1.66.0，裝在倉庫以外。  

## 檢查指令

```
npm test
node scripts/check-versions.mjs
cd src-tauri && cargo test --lib -j 2
cd src-tauri/gen/android && ./gradlew --no-daemon --max-workers=2 -Dorg.gradle.jvmargs=-Xmx1536m -Pkotlin.compiler.execution.strategy=in-process :app:testUniversalDebugUnitTest
PLAYWRIGHT_CORE=<playwright-core 的路徑> npm run test:ui
git ls-files | grep -E '\.(bin|jks|keystore|apk|dmg|sha256)$'
```

1：Node 測試，等於 `node --test "tests/*.test.cjs"`；新測試檔必須命名為 `*.test.cjs`。  
2：核對 `tauri.conf.json`、`Cargo.toml`、`package.json` 與兩個 lock 檔的版本一致，發佈前執行。  
3：Rust 單元測試。  
4：Android JUnit；Gradle 需要 `tauri android build` 產生的 `tauri.settings.gradle`、`app/tauri.build.gradle.kts`、`app/tauri.properties`（未納入版控）才能單獨執行。  
5：介面測試；Chrome 取 `CHROME_PATH`，預設 `/usr/bin/google-chrome`。  
6：提交前執行，不應有輸出。  

## 這台 Ubuntu 主機

只有 7 GB 記憶體：`cargo` 與 Gradle 不可同時執行，並使用上面的平行數與堆積限制。  
