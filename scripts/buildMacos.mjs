import { spawnSync } from "node:child_process";

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (process.platform !== "darwin") {
  console.error("macOS 版只能在 Mac 上建置；Ubuntu 請建置 Linux .deb 或 Android APK。");
  process.exit(1);
}

const identity = process.env.APPLE_SIGNING_IDENTITY || "ArgoVault Local Signing";
if (identity !== "-") {
  const found = spawnSync("security", ["find-identity", "-v", "-p", "codesigning"], { encoding: "utf8" });
  if (!found.stdout?.includes(`"${identity}"`)) {
    console.error(`鑰匙圈找不到簽章身分「${identity}」，停止建置以免退回 adhoc。`);
    console.error("建立自簽憑證的步驟見 docs/macos-signing.md，或以 APPLE_SIGNING_IDENTITY=- 明確使用 adhoc。");
    process.exit(1);
  }
}
process.env.APPLE_SIGNING_IDENTITY = identity;
console.log(`簽章身分：${identity === "-" ? "adhoc" : identity}`);

run("npm", ["run", "tauri", "build", "--", "--bundles", "app,dmg", ...process.argv.slice(2)]);

const appPath = "src-tauri/target/release/bundle/macos/ArgoVault.app";
run("codesign", ["--verify", "--deep", "--strict", appPath]);
const info = spawnSync("codesign", ["-dvvv", appPath], { encoding: "utf8" });
for (const line of `${info.stdout}\n${info.stderr}`.split("\n")) {
  if (/^(Identifier|Authority|Signature|TeamIdentifier)=/.test(line)) console.log(line);
}
