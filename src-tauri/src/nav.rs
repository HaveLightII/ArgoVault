// 主 WebView 的導覽攔截（B5）：只允許停留在 App 自己的頁面，外部網址一律拒絕。
// Android 的 PwBio 以 addJavascriptInterface 掛在主 WebView 上，任何載入的頁面都能呼叫它；
// 頁框由 CSP 的 frame-src 'none' 擋掉（Windows 只攔主框架的導覽）。
#![allow(non_snake_case)]

use tauri::{
    plugin::{Builder, TauriPlugin},
    Manager, Runtime, Url,
};

// 頁面來源：Windows 與 Android 為 http://tauri.localhost，其餘平台為 tauri://localhost
// （tauri 2.12.3 src/protocol/mod.rs 的 origin；本專案沒有設定 useHttpsScheme）。
const SCHEME: &str = if cfg!(any(windows, target_os = "android")) { "http" } else { "tauri" };
const HOST: &str = if cfg!(any(windows, target_os = "android")) { "tauri.localhost" } else { "localhost" };

pub fn appPage(url: &Url) -> bool {
    url.scheme() == SCHEME && url.host_str() == Some(HOST) && url.port().is_none()
}

// 開發模式（tauri dev）的頁面來自 devUrl；沒有設定時 tauri-cli 會啟動內建伺服器並把它填成 devUrl。
// 正式版（custom-protocol）一律傳 None。
pub fn allowed(url: &Url, dev: Option<&Url>) -> bool {
    appPage(url) || dev.is_some_and(|d| d.origin() == url.origin())
}

pub fn guard<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("navguard")
        .on_navigation(|w, url| {
            let dev = if tauri::is_dev() { w.config().build.dev_url.as_ref() } else { None };
            let ok = allowed(url, dev);
            #[cfg(debug_assertions)]
            if !ok {
                eprintln!("navigation blocked: {url}");
            }
            ok
        })
        .build()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn allowed(s: &str) -> bool {
        appPage(&Url::parse(s).unwrap())
    }

    #[test]
    fn onlyAppPagesAreAllowed() {
        let own = format!("{SCHEME}://{HOST}/");
        assert!(allowed(&own));
        assert!(allowed(&format!("{own}index.html?x=1#top")));
        let other = if SCHEME == "http" { "tauri://localhost/" } else { "http://tauri.localhost/" };
        for bad in [
            other,
            "https://tauri.localhost/",
            "http://tauri.localhost.example.com/",
            "http://localhost/",
            "https://example.com/",
            "about:blank",
            "data:text/html,x",
            "javascript:alert(1)",
            "file:///etc/passwd",
            "blob:http://tauri.localhost/0",
        ] {
            assert!(!allowed(bad), "{bad}");
        }
        assert!(!allowed(&format!("{SCHEME}://{HOST}:8080/")));
    }

    #[test]
    fn devServerOnlyWhenGiven() {
        let dev = Url::parse("http://127.0.0.1:1430").unwrap();
        let at = |s: &str, d: Option<&Url>| super::allowed(&Url::parse(s).unwrap(), d);
        assert!(at("http://127.0.0.1:1430/", Some(&dev)));
        assert!(at("http://127.0.0.1:1430/index.html?x=1", Some(&dev)));
        assert!(at(&format!("{SCHEME}://{HOST}/"), Some(&dev)));
        for bad in ["http://127.0.0.1:1431/", "https://127.0.0.1:1430/", "http://localhost:1430/", "https://example.com/"] {
            assert!(!at(bad, Some(&dev)), "{bad}");
        }
        assert!(!at("http://127.0.0.1:1430/", None));
    }
}
