// 桌面單一實例：第二個實例送 focus 給既有實例後結束。
// 目錄、檔名與連線協定沿用 browser 模組的舊版，升級前後的版本與瀏覽器原生通訊主機共用同一份鎖與 session。
#![allow(non_snake_case)]

use aes_gcm::aead::{Aead, KeyInit, OsRng, rand_core::RngCore};
use aes_gcm::{Aes256Gcm, Nonce};
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Manager};

const MAX_FRAME: usize = 128 * 1024;
const IO_TIMEOUT: Duration = Duration::from_secs(3);

fn invalid() -> io::Error {
    io::Error::other("invalid instance message")
}

pub(crate) fn directory() -> io::Result<PathBuf> {
    let dir = dirs::data_local_dir()
        .ok_or_else(invalid)?
        .join("com.havelight.pypasswords/browser");
    fs::create_dir_all(&dir)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&dir, fs::Permissions::from_mode(0o700))?;
    }
    Ok(dir)
}

// Atomic replacement also works when upgrading an already registered host on Windows.
pub(crate) fn writePrivate(path: &Path, bytes: &[u8]) -> io::Result<()> {
    if fs::read(path).is_ok_and(|current| current == bytes) {
        return Ok(());
    }
    let mut temp = tempfile::NamedTempFile::new_in(path.parent().ok_or_else(invalid)?)?;
    temp.write_all(bytes)?;
    temp.persist(path)?;
    Ok(())
}

pub(crate) fn frameRead(reader: &mut impl Read) -> io::Result<Vec<u8>> {
    let mut size = [0; 4];
    reader.read_exact(&mut size)?;
    let size = u32::from_ne_bytes(size) as usize;
    if size == 0 || size > MAX_FRAME {
        return Err(invalid());
    }
    let mut bytes = vec![0; size];
    reader.read_exact(&mut bytes)?;
    Ok(bytes)
}

pub(crate) fn frameWrite(writer: &mut impl Write, bytes: &[u8]) -> io::Result<()> {
    if bytes.is_empty() || bytes.len() > MAX_FRAME {
        return Err(invalid());
    }
    writer.write_all(&(bytes.len() as u32).to_ne_bytes())?;
    writer.write_all(bytes)?;
    writer.flush()
}

// macOS 退到背景與叫回必須用 App 層級的 hide／show（NSApplication
// hide:／unhide:），不能只 orderOut 視窗：只隱藏視窗時 App 仍是前景
// App，瀏覽器不會回到前景；若叫起時切換了 Space（例如瀏覽器全螢幕），
// 還會停留在沒有視窗的空 Space，畫面全黑。App 層級 hide 會 deactivate
// 並把前景還給先前的 App；叫回時先 unhide，視窗才會真的出現。
// 其他平台沒有 App 層級 hide，維持隱藏視窗（Windows／Linux 隱藏視窗
// 後焦點即回到先前視窗）。
// 非 macOS 只由測試使用 hideMode，正式建置不警告未使用。
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
#[derive(Debug, PartialEq, Eq)]
enum HideMode {
    App,
    Window,
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn hideMode(macos: bool) -> HideMode {
    if macos { HideMode::App } else { HideMode::Window }
}

// macOS 喚起必須在主執行緒依序 unhide、makeKeyAndOrderFront、
// NSApplication.activate()：app.show() 只 unhide 且明示不自動聚焦，
// tao 的 set_focus 仍呼叫 macOS 14 已棄用的 activateIgnoringOtherApps，
// 經原生通訊 socket 被叫起的背景 App 在現行 macOS 上不會因此到前景
// （1.2.13 Mac 實機：對話框存活但須手動點 Dock 圖示）。activate()
// 是協作式啟用請求，系統仍可能拒絕（例如瀏覽器未 yield），故啟用
// 後仍未 active 時以 Dock 跳動提示，waiting popup 亦保留為後備。
// 使用者正在使用 App（視窗已聚焦）時不動。
#[cfg(target_os = "macos")]
unsafe fn activateMacos(windowAddr: usize) {
    use objc2::MainThreadMarker;
    use objc2_app_kit::{NSApplication, NSWindow};
    let Some(mtm) = MainThreadMarker::new() else { return };
    let nsApp = NSApplication::sharedApplication(mtm);
    nsApp.unhide(None);
    if windowAddr != 0 {
        // SAFETY: windowAddr 來自 Tauri 主視窗 ns_window()，視窗在 App
        // 存活期間不銷毀；本函數只在主執行緒執行。
        let window = unsafe { &*(windowAddr as *const NSWindow) };
        window.deminiaturize(None);
        window.makeKeyAndOrderFront(None);
    }
    nsApp.activate();
}

#[cfg(target_os = "macos")]
fn macosActive() -> bool {
    use objc2::MainThreadMarker;
    use objc2_app_kit::NSApplication;
    MainThreadMarker::new()
        .map(|mtm| NSApplication::sharedApplication(mtm).isActive())
        .unwrap_or(false)
}

pub(crate) fn focus(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    {
        if let Some(window) = app.get_webview_window("main") {
            if window.is_focused().unwrap_or(false) {
                return;
            }
            let windowAddr = window.ns_window().map(|p| p as usize).unwrap_or(0);
            let _ = app.run_on_main_thread(move || unsafe { activateMacos(windowAddr) });
            // activate() 是請求而非命令；給系統一點時間後仍未到前景，
            // 以 Dock 跳動提示使用者點圖示（對話框存活至 TTL）。
            let app2 = app.clone();
            thread::spawn(move || {
                thread::sleep(Duration::from_millis(400));
                let _ = app2.run_on_main_thread(|| {
                    if !macosActive() {
                        use objc2::MainThreadMarker;
                        use objc2_app_kit::{NSApplication, NSRequestUserAttentionType};
                        if let Some(mtm) = MainThreadMarker::new() {
                            NSApplication::sharedApplication(mtm)
                                .requestUserAttention(NSRequestUserAttentionType::CriticalRequest);
                        }
                    }
                });
            });
        }
        return;
    }
    #[cfg(not(target_os = "macos"))]
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        // GNOME Wayland focus-stealing prevention can leave a visible
        // but unfocused window behind the browser when an extension
        // request summons it without a popup window in between (the
        // 1.2.9 right-click fill/save field failure: the dialog opened
        // in a window the user never saw). Remapping the window raises
        // it, and the attention request marks it urgent if focus is
        // still refused. A window the user is already using is left
        // untouched.
        #[cfg(target_os = "linux")]
        if window.is_visible().unwrap_or(false)
            && !window.is_focused().unwrap_or(false)
            && !window.is_minimized().unwrap_or(false)
        {
            let _ = window.hide();
        }
        // Briefly raising the window above others for the summon, then
        // releasing, gives the dialog a chance to be seen even when
        // GNOME refuses focus; the urgent marker remains the fallback.
        #[cfg(target_os = "linux")]
        let _ = window.set_always_on_top(true);
        let _ = window.show();
        let _ = window.set_focus();
        #[cfg(target_os = "linux")]
        {
            if !window.is_focused().unwrap_or(false) {
                let _ = window.request_user_attention(Some(
                    tauri::UserAttentionType::Critical,
                ));
            }
            let window2 = window.clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(3));
                let _ = window2.set_always_on_top(false);
            });
        }
    }
}

// 擴充功能請求進來前主視窗的狀態（可見、聚焦、最小化），供完成後是否
// 隱藏視窗回到瀏覽器的判定；取不到視窗時視為未在使用。
pub(crate) fn windowState(app: &AppHandle) -> (bool, bool, bool) {
    match app.get_webview_window("main") {
        Some(window) => (
            window.is_visible().unwrap_or(false),
            window.is_focused().unwrap_or(false),
            window.is_minimized().unwrap_or(false),
        ),
        None => (false, false, false),
    }
}

// 退到背景（程序續留供原生通訊主機後續請求）；前景回到先前的瀏覽器。
// 之後點 Dock／工作列圖示或再啟動一次，經 focus 訊息或 macOS reopen 叫回。
pub(crate) fn hide(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    if hideMode(true) == HideMode::App && app.hide().is_ok() {
        return;
    }
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
}

#[derive(Serialize, Deserialize)]
pub(crate) struct Session {
    port: u16,
    pub(crate) key: [u8; 32],
}

fn sessionPath(dir: &Path) -> PathBuf {
    dir.join("session.json")
}

pub(crate) fn instanceLock(dir: &Path) -> io::Result<File> {
    File::options()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(dir.join("instance.lock"))
}

// Authenticate both directions using a new key per app launch and a server challenge
// per connection. Stale/reassigned ports cannot read credentials or replay a request.
fn timeout(stream: &TcpStream) -> io::Result<()> {
    stream.set_read_timeout(Some(IO_TIMEOUT))?;
    stream.set_write_timeout(Some(IO_TIMEOUT))
}

fn replyNonce(mut nonce: [u8; 12]) -> [u8; 12] {
    nonce[0] |= 0x80;
    nonce
}

fn respond(
    key: &[u8; 32],
    mut stream: TcpStream,
    onFocus: &dyn Fn(),
    handler: &dyn Fn(&[u8]) -> Vec<u8>,
) -> io::Result<()> {
    timeout(&stream)?;
    let cipher = Aes256Gcm::new(key.into());
    let mut nonce = [0; 12];
    OsRng.fill_bytes(&mut nonce);
    nonce[0] &= 0x7f;
    stream.write_all(&nonce)?;
    let encrypted = frameRead(&mut stream)?;
    let mut plain = cipher
        .decrypt(Nonce::from_slice(&nonce), encrypted.as_slice())
        .map_err(|_| invalid())?;
    let mut payload = if plain == b"focus" {
        onFocus();
        vec![1]
    } else {
        handler(&plain)
    };
    plain.fill(0);
    if payload.is_empty() || payload.len() > MAX_FRAME {
        payload = vec![0];
    }
    let reply = cipher
        .encrypt(Nonce::from_slice(&replyNonce(nonce)), payload.as_slice())
        .map_err(|_| invalid())?;
    payload.fill(0);
    frameWrite(&mut stream, &reply)
}

pub(crate) fn exchange(session: &Session, bytes: &[u8]) -> io::Result<bool> {
    Ok(exchangeBytes(session, bytes, IO_TIMEOUT)? == [1])
}

pub(crate) fn exchangeBytes(session: &Session, bytes: &[u8], wait: Duration) -> io::Result<Vec<u8>> {
    let addr = (Ipv4Addr::LOCALHOST, session.port).into();
    let mut stream = TcpStream::connect_timeout(&addr, IO_TIMEOUT)?;
    stream.set_read_timeout(Some(wait))?;
    stream.set_write_timeout(Some(IO_TIMEOUT))?;
    let mut nonce = [0; 12];
    stream.read_exact(&mut nonce)?;
    if nonce[0] & 0x80 != 0 {
        return Err(invalid());
    }
    let cipher = Aes256Gcm::new((&session.key).into());
    let encrypted = cipher
        .encrypt(Nonce::from_slice(&nonce), bytes)
        .map_err(|_| invalid())?;
    frameWrite(&mut stream, &encrypted)?;
    let reply = frameRead(&mut stream)?;
    cipher
        .decrypt(Nonce::from_slice(&replyNonce(nonce)), reply.as_slice())
        .map_err(|_| invalid())
}

pub(crate) fn readSession(dir: &Path) -> io::Result<Session> {
    Ok(serde_json::from_slice(&fs::read(sessionPath(dir))?)?)
}

pub(crate) struct Instance {
    pub(crate) dir: PathBuf,
    _lock: File,
}

impl Drop for Instance {
    fn drop(&mut self) {
        let _ = fs::remove_file(sessionPath(&self.dir));
    }
}

impl Instance {
    // 綁定本機埠並寫入 session；serve 之前不接受連線。
    pub(crate) fn bind(&self) -> io::Result<Server> {
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))?;
        let mut key = [0; 32];
        OsRng.fill_bytes(&mut key);
        let session = Session {
            port: listener.local_addr()?.port(),
            key,
        };
        writePrivate(&sessionPath(&self.dir), &serde_json::to_vec(&session)?)?;
        Ok(Server { listener, key })
    }

    // 成功時回傳 Server 與 Instance，交給 Server::serve。失敗時鎖仍在本程序手上，session.json
    // 只可能是已結束的實例留下的，刪掉以免第二個實例或原生通訊主機連到別人的埠；Instance 交給 app.manage，
    // 鎖保留到程序結束，第二個實例仍會退出（只是叫不出這個視窗）。
    pub(crate) fn bindOrHold(self, app: &AppHandle) -> Option<(Server, Instance)> {
        self.bindOrKeep(Instance::bind, |instance| {
            app.manage(instance);
        })
    }

    fn bindOrKeep(
        self,
        bind: impl FnOnce(&Instance) -> io::Result<Server>,
        keep: impl FnOnce(Instance),
    ) -> Option<(Server, Instance)> {
        match bind(&self) {
            Ok(server) => Some((server, self)),
            Err(e) => {
                let _ = fs::remove_file(sessionPath(&self.dir));
                eprintln!("single-instance listener unavailable, keeping the lock without it: {e}");
                keep(self);
                None
            }
        }
    }
}

pub(crate) fn primary() -> io::Result<Option<Instance>> {
    primaryIn(directory()?)
}

fn primaryIn(dir: PathBuf) -> io::Result<Option<Instance>> {
    let lock = instanceLock(&dir)?;
    match lock.try_lock() {
        Ok(()) => Ok(Some(Instance { dir, _lock: lock })),
        Err(std::fs::TryLockError::WouldBlock) => {
            if let Ok(s) = readSession(&dir) {
                let _ = exchange(&s, b"focus");
            }
            Ok(None)
        }
        Err(std::fs::TryLockError::Error(e)) => Err(e),
    }
}

pub(crate) struct Server {
    listener: TcpListener,
    key: [u8; 32],
}

impl Server {
    fn spawn(
        self,
        onFocus: impl Fn() + Send + Sync + 'static,
        handler: impl Fn(&[u8]) -> Vec<u8> + Send + Sync + 'static,
    ) {
        let onFocus = std::sync::Arc::new(onFocus);
        let handler = std::sync::Arc::new(handler);
        let active = std::sync::Arc::new(std::sync::atomic::AtomicUsize::new(0));
        thread::spawn(move || {
            for stream in self.listener.incoming().flatten() {
                if active.fetch_add(1, std::sync::atomic::Ordering::SeqCst) >= 8 {
                    active.fetch_sub(1, std::sync::atomic::Ordering::SeqCst);
                    continue;
                }
                let active = active.clone();
                // A browser fill request waits for the user in the app; it must not
                // block focus or save requests arriving on other connections.
                let key = self.key;
                let onFocus = onFocus.clone();
                let handler = handler.clone();
                if thread::Builder::new().spawn(move || {
                    let _ = respond(&key, stream, &*onFocus, &*handler);
                    active.fetch_sub(1, std::sync::atomic::Ordering::SeqCst);
                }).is_err() {
                    // active was moved into the failed closure; count is corrected
                    // by the limit check on later connections only if it leaks,
                    // so keep the limit conservative.
                }
            }
        });
    }

    // focus 喚起主視窗；其他訊息交給 handler，回覆即其回傳值。
    pub(crate) fn serve(
        self,
        app: &AppHandle,
        instance: Instance,
        handler: impl Fn(&[u8]) -> Vec<u8> + Send + Sync + 'static,
    ) {
        app.manage(instance);
        let app = app.clone();
        self.spawn(move || focus(&app), handler);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::{Arc, Mutex};

    fn listening(
        dir: &Path,
        handler: impl Fn(&[u8]) -> Vec<u8> + Send + Sync + 'static,
    ) -> (Instance, Arc<AtomicUsize>) {
        let instance = primaryIn(dir.to_path_buf()).unwrap().unwrap();
        let focused = Arc::new(AtomicUsize::new(0));
        let counter = focused.clone();
        instance.bind().unwrap().spawn(
            move || {
                counter.fetch_add(1, Ordering::SeqCst);
            },
            handler,
        );
        (instance, focused)
    }

    #[test]
    fn hideModeIsAppLevelOnMacosOnly() {
        // macOS 只 orderOut 視窗不會 deactivate，瀏覽器回不到前景，
        // 全螢幕叫起時還會留下全黑的空 Space；必須 App 層級 hide。
        assert_eq!(hideMode(true), HideMode::App);
        assert_eq!(hideMode(false), HideMode::Window);
    }

    #[test]
    fn secondLockSeesExistingInstance() {
        let dir = tempfile::tempdir().unwrap();
        let first = primaryIn(dir.path().to_path_buf()).unwrap();
        assert!(first.is_some());
        assert!(primaryIn(dir.path().to_path_buf()).unwrap().is_none());
        assert!(primaryIn(dir.path().to_path_buf()).unwrap().is_none());
        drop(first);
        assert!(primaryIn(dir.path().to_path_buf()).unwrap().is_some());
    }

    #[test]
    fn focusNeedsTheSessionKey() {
        let dir = tempfile::tempdir().unwrap();
        let called = Arc::new(AtomicUsize::new(0));
        let calls = called.clone();
        let (_instance, focused) = listening(dir.path(), move |_| {
            calls.fetch_add(1, Ordering::SeqCst);
            vec![1]
        });
        let session = readSession(dir.path()).unwrap();
        assert!(exchange(&session, b"focus").unwrap());
        assert_eq!(focused.load(Ordering::SeqCst), 1);
        let forged = Session {
            port: session.port,
            key: session.key.map(|b| !b),
        };
        assert!(!exchange(&forged, b"focus").unwrap_or(false));
        assert!(!exchange(&forged, b"login").unwrap_or(false));
        assert_eq!(focused.load(Ordering::SeqCst), 1);
        assert_eq!(called.load(Ordering::SeqCst), 0);
    }

    #[test]
    fn otherMessagesGoToTheHandler() {
        let dir = tempfile::tempdir().unwrap();
        let seen = Arc::new(Mutex::new(Vec::new()));
        let log = seen.clone();
        let (_instance, focused) = listening(dir.path(), move |bytes| {
            log.lock().unwrap().push(bytes.to_vec());
            if bytes == b"yes" { b"reply".to_vec() } else { vec![0] }
        });
        let session = readSession(dir.path()).unwrap();
        assert_eq!(exchangeBytes(&session, b"yes", IO_TIMEOUT).unwrap(), b"reply");
        assert!(!exchange(&session, b"no").unwrap());
        assert_eq!(*seen.lock().unwrap(), [b"yes".to_vec(), b"no".to_vec()]);
        assert_eq!(focused.load(Ordering::SeqCst), 0);
    }

    #[test]
    fn dropRemovesTheSession() {
        let dir = tempfile::tempdir().unwrap();
        let instance = primaryIn(dir.path().to_path_buf()).unwrap().unwrap();
        let _server = instance.bind().unwrap();
        assert!(sessionPath(dir.path()).is_file());
        drop(instance);
        assert!(!sessionPath(dir.path()).exists());
    }

    #[test]
    fn failedBindKeepsTheLock() {
        let dir = tempfile::tempdir().unwrap();
        let session = sessionPath(dir.path());
        fs::create_dir(&session).unwrap();
        fs::write(session.join("x"), b"x").unwrap();
        let instance = primaryIn(dir.path().to_path_buf()).unwrap().unwrap();
        let mut kept = None;
        assert!(instance.bindOrKeep(Instance::bind, |i| kept = Some(i)).is_none());
        assert!(kept.is_some());
        assert!(primaryIn(dir.path().to_path_buf()).unwrap().is_none());
        drop(kept);
        assert!(primaryIn(dir.path().to_path_buf()).unwrap().is_some());
    }

    #[test]
    fn failedBindRemovesAStaleSession() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(sessionPath(dir.path()), b"stale").unwrap();
        let instance = primaryIn(dir.path().to_path_buf()).unwrap().unwrap();
        let mut kept = None;
        let bound = instance.bindOrKeep(|_| Err(io::Error::other("test")), |i| kept = Some(i));
        assert!(bound.is_none() && kept.is_some());
        assert!(!sessionPath(dir.path()).exists());
        assert!(primaryIn(dir.path().to_path_buf()).unwrap().is_none());
    }
}
