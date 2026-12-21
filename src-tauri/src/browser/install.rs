use super::{HOST, ORIGIN};
use crate::instance::{directory, writePrivate};
use serde_json::{Value, json};
use std::{
    fs, io,
    path::{Path, PathBuf},
};

const EXTENSION: &[(&str, &[u8])] = &[
    ("manifest.json", include_bytes!("../../../browser-extension/manifest.json")),
    ("background.js", include_bytes!("../../../browser-extension/background.js")),
    ("content.js", include_bytes!("../../../browser-extension/content.js")),
    ("fill.js", include_bytes!("../../../browser-extension/fill.js")),
    ("popup.html", include_bytes!("../../../browser-extension/popup.html")),
    ("popup.js", include_bytes!("../../../browser-extension/popup.js")),
    ("confirm.html", include_bytes!("../../../browser-extension/confirm.html")),
    ("confirm.js", include_bytes!("../../../browser-extension/confirm.js")),
    ("ui.js", include_bytes!("../../../browser-extension/ui.js")),
    ("ui.css", include_bytes!("../../../browser-extension/ui.css")),
    ("icons/icon16.png", include_bytes!("../../../browser-extension/icons/icon16.png")),
    ("icons/icon32.png", include_bytes!("../../../browser-extension/icons/icon32.png")),
    ("icons/icon48.png", include_bytes!("../../../browser-extension/icons/icon48.png")),
    ("icons/icon128.png", include_bytes!("../../../browser-extension/icons/icon128.png")),
];

fn removeFile(path: &Path) -> io::Result<()> {
    match fs::remove_file(path) {
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        result => result,
    }
}

#[cfg(target_os = "macos")]
fn hostManifests() -> io::Result<Vec<PathBuf>> {
    let support = dirs::data_dir().ok_or_else(super::invalid)?;
    Ok(["Google/Chrome", "Microsoft Edge"]
        .iter()
        .map(|browser| support.join(browser).join("NativeMessagingHosts").join(format!("{HOST}.json")))
        .collect())
}

#[cfg(target_os = "linux")]
fn hostManifests() -> io::Result<Vec<PathBuf>> {
    let config = dirs::config_dir().ok_or_else(super::invalid)?;
    Ok(["google-chrome", "microsoft-edge", "chromium"]
        .iter()
        .map(|browser| config.join(browser).join("NativeMessagingHosts").join(format!("{HOST}.json")))
        .collect())
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn register(_dir: &Path, manifest: &[u8]) -> io::Result<()> {
    for path in hostManifests()? {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        writePrivate(&path, manifest)?;
    }
    Ok(())
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn unregister(_dir: &Path) -> io::Result<()> {
    for path in hostManifests()? {
        removeFile(&path)?;
    }
    Ok(())
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn registered(_dir: &Path) -> bool {
    hostManifests().is_ok_and(|paths| paths.iter().any(|p| p.is_file()))
}

#[cfg(target_os = "windows")]
fn register(dir: &Path, manifest: &[u8]) -> io::Result<()> {
    use winreg::{RegKey, enums::HKEY_CURRENT_USER};
    let path = dir.join(format!("{HOST}.json"));
    writePrivate(&path, manifest)?;
    for browser in [r"Google\Chrome", r"Microsoft\Edge"] {
        let name = format!(r"Software\{browser}\NativeMessagingHosts\{HOST}");
        let (key, _) = RegKey::predef(HKEY_CURRENT_USER).create_subkey(name)?;
        key.set_value("", &path.as_os_str())?;
    }
    Ok(())
}

#[cfg(target_os = "windows")]
fn unregister(dir: &Path) -> io::Result<()> {
    use winreg::{RegKey, enums::HKEY_CURRENT_USER};
    for browser in [r"Google\Chrome", r"Microsoft\Edge"] {
        let name = format!(r"Software\{browser}\NativeMessagingHosts\{HOST}");
        match RegKey::predef(HKEY_CURRENT_USER).delete_subkey_all(name) {
            Ok(()) => {}
            Err(e) if e.kind() == io::ErrorKind::NotFound => {}
            Err(e) => return Err(e),
        }
    }
    removeFile(&dir.join(format!("{HOST}.json")))
}

#[cfg(target_os = "windows")]
fn registered(dir: &Path) -> bool {
    use winreg::{RegKey, enums::HKEY_CURRENT_USER};
    dir.join(format!("{HOST}.json")).is_file()
        && [r"Google\Chrome", r"Microsoft\Edge"].iter().any(|browser| {
            let name = format!(r"Software\{browser}\NativeMessagingHosts\{HOST}");
            RegKey::predef(HKEY_CURRENT_USER).open_subkey(name).is_ok()
        })
}

fn extensionDir(dir: &Path) -> PathBuf { dir.join("extension") }

fn statusIn(dir: &Path) -> Value {
    let extension = extensionDir(dir);
    json!({
        "available": true,
        "connected": extension.join("manifest.json").is_file() && registered(dir),
        "path": extension.to_string_lossy(),
    })
}

fn install() -> io::Result<PathBuf> {
    installIn(&directory()?)
}

fn installIn(dir: &Path) -> io::Result<PathBuf> {
    let extension = extensionDir(dir);
    fs::create_dir_all(&extension)?;
    for (name, bytes) in EXTENSION {
        let path = extension.join(name);
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        writePrivate(&path, bytes)?;
    }
    let manifest = json!({"name":HOST, "description":"ArgoVault", "path":std::env::current_exe()?,
        "type":"stdio", "allowed_origins":[ORIGIN]});
    register(dir, &serde_json::to_vec_pretty(&manifest)?)?;
    Ok(extension)
}

fn disconnectIn(dir: &Path) -> io::Result<()> {
    disconnectWith(dir, unregister)
}

fn disconnectWith(dir: &Path, unregister: impl FnOnce(&Path) -> io::Result<()>) -> io::Result<()> {
    unregister(dir)?;
    let extension = extensionDir(dir);
    if extension.exists() {
        fs::remove_dir_all(extension)?;
    }
    Ok(())
}

pub(super) fn refresh_if_connected(dir: &Path) {
    if statusIn(dir)["connected"].as_bool() == Some(true) {
        let _ = install();
    }
}

fn requireInbox(app: &tauri::AppHandle) -> Result<(), String> {
    use tauri::Manager;
    if app.try_state::<super::Inbox>().is_none() {
        return Err("unavailable".into());
    }
    Ok(())
}

#[tauri::command(async)]
pub fn browser_status(app: tauri::AppHandle) -> Result<Value, String> {
    requireInbox(&app)?;
    let dir = directory().map_err(|e| e.to_string())?;
    Ok(statusIn(&dir))
}

#[tauri::command(async)]
pub fn browser_connect(app: tauri::AppHandle) -> Result<Value, String> {
    requireInbox(&app)?;
    install().map_err(|e| e.to_string())?;
    let dir = directory().map_err(|e| e.to_string())?;
    Ok(statusIn(&dir))
}

#[tauri::command(async)]
pub fn browser_disconnect(app: tauri::AppHandle) -> Result<Value, String> {
    requireInbox(&app)?;
    super::cancelCurrent(&app);
    let dir = directory().map_err(|e| e.to_string())?;
    disconnectIn(&dir).map_err(|e| e.to_string())?;
    Ok(statusIn(&dir))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn installWritesExtensionIcons() {
        let dir = tempfile::tempdir().unwrap();
        let extension = installIn(dir.path()).unwrap();
        for name in ["manifest.json", "icons/icon16.png", "icons/icon128.png"] {
            assert!(extension.join(name).is_file(), "{name}");
        }
    }

    #[test]
    fn disconnectRemovesExtensionFolder() {
        let dir = tempfile::tempdir().unwrap();
        let extension = extensionDir(dir.path());
        fs::create_dir_all(&extension).unwrap();
        fs::write(extension.join("manifest.json"), b"{}").unwrap();
        disconnectWith(dir.path(), |_| Ok(())).unwrap();
        assert!(!extension.exists());
    }
}
