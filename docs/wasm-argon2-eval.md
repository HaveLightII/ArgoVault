# WebAssembly Argon2id 評估

日期：2026-12-30。結論：目前不值得實作，維持 JS 版；解鎖耗時若成為實際抱怨再議。

## 現行耗時
- 參數：Argon2id 19456 KiB、2 次、1 lane（PWV3）。
- Ubuntu 主機 Node 24 量測 JS 版（`/*A2*/` 區段，約 5 KB）：三次 1097／1075／1069 ms，約 1.1 秒。手機 WebView 未量測，預估同級或較慢，未確認。

## WASM 預估
- Argon2 記憶體頻寬受限，WASM 相對最佳化 JS 通常約 1.5 至 3 倍（未實測，屬文獻量級估計），即約 0.4 至 0.7 秒，省約 0.5 秒／次驗證。
- 每次驗證重跑 KDF 的設計不變，WASM 不改變驗證次數。

## 成本
- 包體：需內嵌 base64 WASM（單檔 index.html），argon2 WASM 約數十至百餘 KB，膨脹所有平台資產。
- CSP／Worker：現行 CSP 需加 `wasm-unsafe-eval`，且 Blob Worker 內實例化 WASM 在各 WebView（Android、WKWebView、WebView2）相容性需逐一實測；失敗須保留 JS 退路，等於雙實作。
- 維護：需 WASM 建置工具鏈與供應鏈稽核，與目前零相依單檔原則衝突；密碼學實作更換需完整互通測試（PWV3 既有資料必須可解）。

## 判準
若手機實測解鎖超過約 2 秒且使用者確認為痛點，再以原型量測 WASM 實際倍率後決定；在此之前不投入。
