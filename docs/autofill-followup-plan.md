# 自動填入後續實測方案

日期：2026-12-30。狀態：規劃，未實測；需裝置 adb 位址與使用者配合指紋時再執行。
原則：隔離假帳密設定檔（如 `AdbTestAF`），不開真實設定檔、不送出真實登入；能 ADB 操作者優先 ADB，判準以 uiautomator dump／logcat 為準（FLAG_SECURE 截圖為空屬預期）。

## 1. 資料集層級 vs 回應層級驗證
- 問題：Android Autofill 回應目前在資料集（Dataset）或回應（FillResponse）層級做身分驗證，影響解鎖次數與就地填入體驗。
- ADB 步驟：安裝測試版 APK；`adb shell settings put secure autofill_service com.havelight.pypasswords/...`（實際元件名以 manifest 為準）；本機 http 測試登入頁經 `adb reverse` 提供；uiautomator dump 記錄建議出現、點選後驗證畫面、填入結果。
- 判準：恰一筆符合時就地生物辨識直接填入；多筆時浮動清單；取消驗證不填入、不洩漏欄位值。
- 需使用者：指紋驗證步驟。

## 2. 專屬登入帳號欄位
- 現況：紀錄已有 `username` 且自動填入優先，`afUser` 只決定舊紀錄備援。
- ADB 步驟：假紀錄分別設 username／accountName／linkedAccount 三者不同值，逐一改 `afUser` 設定，dump 核對填入值。
- 判準：有 username 一律填 username；無 username 依 afUser 備援。

## 3. 多步驟登入
- 問題：先帳號後密碼分頁、兩步驟（0.6.8 已支援免選第二次）與 OTP 欄位誤填。
- ADB 步驟：本機兩頁式測試表單（帳號頁→密碼頁）、含 OTP 欄位頁面，dump 核對每步建議與填入欄位。
- 判準：密碼不填入 OTP／帳號欄；第二步不需重選紀錄。

## 4. 其他瀏覽器
- 對象：Chrome 以外（Firefox、Samsung Internet、Edge Android）的 scheme 回報與信任詢問。
- ADB 步驟：各瀏覽器開同一測試頁，dump 記錄詢問畫面、信任後填入、http 警告。
- 判準：取不到 scheme 時只顯示清單不直接填入；信任清單正確記錄套件與簽章。
- 需使用者：確認裝置上已安裝的瀏覽器清單。

## 執行順序與還原
先 2（純 ADB、無指紋依賴較低），再 3、4，最後 1。測後刪除假設定檔、還原 autofill_service 設定、移除 adb reverse。
