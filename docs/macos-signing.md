# macOS 固定簽章設定

ArgoVault 的 macOS 版若以 adhoc 簽章建置，每次建置的身分（CDHash）都不同，macOS 本機網路（區域網路）權限的授權記錄對不上新身分：系統設定清單顯示允許，區網同步仍會得到 `No route to host (os error 65)`。2026-12-25 實測確認：系統 `ping` 與 `nc` 連手機同步埠皆通，終端機直接執行 App 內的執行檔（權限歸終端機）同步成功，雙擊開啟 adhoc 版則被擋；`tccutil` 無法重置 LocalNetwork 權限。

解法是所有 macOS 建置共用同一張自簽程式碼簽署憑證的身分簽署。身分固定後，本機網路權限授權一次，之後更新建置仍保留。

## 建置來源

| 來源 | macOS 版 | 簽章身分 |
| --- | --- | --- |
| Mac 本機 | 可建置 | 鑰匙圈中的自簽憑證 |
| GitHub CI（release workflow） | 可建置 | 同一張憑證，經 secret 匯入臨時鑰匙圈 |
| Ubuntu | 不能建置 macOS App（Tauri 的 macOS bundle 需要 macOS） | 僅建置 Linux `.deb` 與 Android APK |

憑證名稱不寫入 repo：本機與 CI 都以環境變數 `APPLE_SIGNING_IDENTITY` 注入，Tauri 會以它覆寫 `tauri.conf.json` 的 `bundle.macOS.signingIdentity`（本專案未設定該欄位）。憑證私鑰不得進 repo。

## 一、建立自簽憑證（Mac，一次性）

1. 開啟「鑰匙圈存取」，選單「鑰匙圈存取 → 憑證助理 → 製作憑證」。
2. 名稱填 `ArgoVault Local Signing`，身分類型選「自我簽署根憑證」，憑證類型選「程式碼簽署」，勾選「讓我覆寫這些預設值」可調整有效期（建議 10 年）。
3. 建立後在「登入」鑰匙圈找到該憑證，展開確認私鑰存在；雙擊憑證，在「信任」將「程式碼簽署」設為「一律信任」。
4. 驗證身分可被簽署工具找到：

```
security find-identity -v -p codesigning
```

- 輸出應含 `"ArgoVault Local Signing"` 一行。

## 二、Mac 本機建置

```
export APPLE_SIGNING_IDENTITY="ArgoVault Local Signing"
npm run build:macos
```

- 1：指定固定簽章身分（可寫入 `~/.zprofile` 免每次輸入）。
- 2：`scripts/buildMacos.mjs` 先確認鑰匙圈有此身分，再以 Tauri 建置 app 與 dmg，建置後驗證簽章並印出身分；身分不存在時直接停止並提示，不會默默退回 adhoc。

產物在 `src-tauri/target/release/bundle/macos/ArgoVault.app` 與 `src-tauri/target/release/bundle/dmg/`。驗證身分固定：

```
codesign -dvvv src-tauri/target/release/bundle/macos/ArgoVault.app
```

- `Authority=ArgoVault Local Signing`，且不再是 `Signature=adhoc`。

首次以固定身分開啟 App 並使用區網同步時，系統會重新詢問本機網路權限，選允許。之後以同一身分建置的更新版沿用授權，不再失效。舊 adhoc 版的權限記錄可留在清單，不影響新身分。

若只想快速建置不簽固定身分（例如一次性測試），明確指定 adhoc：

```
APPLE_SIGNING_IDENTITY=- npm run build:macos
```

## 三、GitHub CI 建置

release workflow 的 macOS job 已內建匯入步驟：secret 存在時匯入臨時鑰匙圈並以同一身分簽署 app 與 dmg；secret 不存在時跳過、維持 adhoc，不影響現行 release。

使用者需在 GitHub 儲存庫 Settings → Secrets and variables → Actions 設定三個 secret：

| Secret | 內容 |
| --- | --- |
| `MACOS_SIGNING_CERTIFICATE_P12` | 憑證與私鑰匯出的 `.p12` 檔的 base64 |
| `MACOS_SIGNING_CERTIFICATE_PASSWORD` | 匯出 `.p12` 時設定的密碼 |
| `MACOS_SIGNING_IDENTITY` | 憑證名稱，例如 `ArgoVault Local Signing`（未設定時預設此名稱） |

匯出步驟（Mac）：鑰匙圈存取中右鍵該憑證（含私鑰）→「匯出」，格式選個人資訊交換（`.p12`），設定密碼後存檔，再轉 base64 複製到 secret：

```
base64 -i ArgoVaultLocalSigning.p12 | pbcopy
```

- 將剪貼簿內容貼入 `MACOS_SIGNING_CERTIFICATE_P12`；`.p12` 檔本身不要進 repo，設定完成後妥善保管或刪除本機副本。

workflow 匯入時使用隨機密碼的臨時鑰匙圈，job 結束即隨 runner 銷毀；簽章驗證步驟會印出 `Authority`，可在 Actions log 核對身分。

## 限制

- 自簽憑證僅供本機與自有 CI 使用：散布給他人時 Gatekeeper 仍會警告或阻擋（未經 Apple 公證），對方也需自行處理本機網路權限。要無警告散布需 Apple Developer ID 憑證與公證，不在本設定範圍。
- 憑證到期或遺失私鑰後，新身分需重新授權本機網路一次；備份 `.p12` 與密碼可避免。
- Touch ID 生物辨識註冊與 App 身分有關：換簽章身分後若生物辨識失效，重新啟用即可（主碼永遠可用）。
