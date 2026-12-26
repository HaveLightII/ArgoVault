// Chrome / Edge launch this executable with the extension origin as argv[1].
// The short-lived host talks to the sole vault UI; it never opens vault files.
pub(crate) mod install;

use crate::instance::{
    Instance, directory, exchangeBytes, focus, frameRead, frameWrite, hide, instanceLock,
    readSession, windowState,
};
use aes_gcm::aead::{OsRng, rand_core::RngCore};
use serde::{Deserialize, Serialize};
use std::io;
use std::process::{Command, Stdio};
use std::sync::{Mutex, mpsc};
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

const ORIGIN: &str = "chrome-extension://glegogjdjanaadhibeoinabaejjgfkpm/";
const HOST: &str = "com.havelight.argovault";
const TTL: Duration = Duration::from_secs(90);

fn invalid() -> io::Error { io::Error::other("invalid browser message") }
// An embedded-frame marker is only meaningful across origins: the top
// site must itself be a bare HTTPS origin different from the frame origin.
fn valid_top_url(url: &str, top_url: Option<&str>) -> bool {
    top_url.is_none_or(|top| top != url && valid_origin(top))
}
fn valid_origin(url: &str) -> bool {
    tauri::Url::parse(url).is_ok_and(|u| u.scheme() == "https" && u.origin().ascii_serialization() == url)
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Login {
    url: String,
    // Set only when the form lives in an embedded frame of another origin:
    // url is the frame origin records are matched and saved against, and
    // top_url is the embedding site, shown alongside for the user to check.
    #[serde(default, rename = "topUrl", skip_serializing_if = "Option::is_none")]
    top_url: Option<String>,
    user: String, password: String,
    // True only for the save that follows filling a generated password:
    // the dialog then offers updating an existing account instead of
    // auto-saving (possibly as a duplicate) after biometric unlock.
    #[serde(default)]
    generated: bool,
}
impl Login {
    fn valid(&self) -> bool {
        // An empty password is a manual save from a page without a
        // capturable form (or a site that is not enabled): only the origin
        // is carried over and the user types the credentials in the app
        // dialog, which refuses to save an empty password.
        valid_origin(&self.url) && valid_top_url(&self.url, self.top_url.as_deref())
            && self.user.len() <= 16384 && self.password.len() <= 32768
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct NativeRequest {
    kind: Option<String>, url: String,
    #[serde(rename = "topUrl")]
    top_url: Option<String>,
    user: Option<String>, password: Option<String>, step: Option<String>,
    generated: Option<bool>,
}
enum Parsed {
    Save(Login),
    Fill(String, Option<String>, Option<String>),
    Generate(String, Option<String>),
}
fn parse_request(bytes: &[u8]) -> Option<Parsed> {
    let req: NativeRequest = serde_json::from_slice(bytes).ok()?;
    match req.kind.as_deref() {
        None | Some("save") => {
            let login = Login { url: req.url, top_url: req.top_url, user: req.user?, password: req.password?, generated: req.generated.unwrap_or(false) };
            login.valid().then_some(Parsed::Save(login))
        }
        Some("fill") => {
            if req.user.is_some() || req.password.is_some() || req.generated.is_some()
                || !valid_origin(&req.url) || !valid_top_url(&req.url, req.top_url.as_deref()) { return None; }
            // step 只描述表單型態（user／password／both），供兩步驟登入第二步
            // 沿用第一步所選紀錄；未知值一律拒絕，缺省相容舊版擴充功能。
            if !matches!(req.step.as_deref(), None | Some("user" | "password" | "both")) { return None; }
            Some(Parsed::Fill(req.url, req.step, req.top_url))
        }
        // Generated password for a registration / change-password form: the
        // app confirms the site and generates with its own settings; no
        // credential travels from the extension to the app.
        Some("generate") => {
            if req.user.is_some() || req.password.is_some() || req.step.is_some() || req.generated.is_some()
                || !valid_origin(&req.url) || !valid_top_url(&req.url, req.top_url.as_deref()) { return None; }
            Some(Parsed::Generate(req.url, req.top_url))
        }
        _ => None,
    }
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Credential {
    ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")] url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")] user: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")] password: Option<String>,
}
impl Credential {
    fn denied() -> Self { Self { ok: false, url: None, user: None, password: None } }
    fn valid(&self, url: &str) -> bool {
        self.ok && self.url.as_deref() == Some(url)
            && self.user.as_ref().is_some_and(|u| u.len() <= 16384)
            && self.password.as_ref().is_some_and(|p| !p.is_empty() && p.len() <= 32768)
    }
}

struct Ticket {
    id: String, kind: &'static str, url: String, top_url: Option<String>, step: Option<String>,
    login: Option<Login>, reply: Option<mpsc::Sender<Option<Credential>>>, until: Instant,
    return_to_browser: bool,
}
struct Inbox {
    ticket: Mutex<Option<Ticket>>,
    started: Instant,
    // 填入完成但前端還要詢問是否連結網站時，延後退到背景：finish 先記下
    // 待退狀態，前端問完以 browser_return 觸發，避免詢問對話框被隱藏。
    return_pending: std::sync::atomic::AtomicBool,
}
impl Default for Inbox {
    fn default() -> Self {
        Self { ticket: Mutex::new(None), started: Instant::now(),
            return_pending: std::sync::atomic::AtomicBool::new(false) }
    }
}

// 完成後退到背景的時機：不需退（使用者原本在用 App）、立即退、或延後
// 到前端詢問完（keep_open）。延後只在原本就要退時成立。
#[derive(Debug, PartialEq, Eq)]
enum ReturnAction { Stay, HideNow, HideLater }
fn return_action(return_to_browser: bool, keep_open: bool) -> ReturnAction {
    match (return_to_browser, keep_open) {
        (false, _) => ReturnAction::Stay,
        (true, false) => ReturnAction::HideNow,
        (true, true) => ReturnAction::HideLater,
    }
}

// 填入／儲存完成（或取消、逾時）後是否隱藏視窗回到瀏覽器：請求進來前
// 使用者正在用 App（可見、聚焦、未最小化）就不打斷；瀏覽器在前景、
// App 隱藏或最小化時隱藏。summoned 為 App 剛啟動不久（多半是被擴充
// 功能冷啟動叫起，視窗雖聚焦但使用者並未在使用），同樣隱藏。
fn should_return(visible: bool, focused: bool, minimized: bool, summoned: bool) -> bool {
    summoned || !(visible && focused && !minimized)
}

#[derive(Serialize)]
pub struct Request {
    id: String, kind: &'static str, url: String,
    #[serde(rename = "topUrl", skip_serializing_if = "Option::is_none")]
    top_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")] step: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")] user: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")] password: Option<String>,
    #[serde(skip_serializing_if = "std::ops::Not::not")] generated: bool,
}

#[tauri::command]
pub fn browser_claim(app: AppHandle) -> Option<Request> {
    let state = app.try_state::<Inbox>()?;
    let mut slot = state.ticket.lock().ok()?;
    let ticket = slot.as_mut()?;
    if ticket.until <= Instant::now() {
        if let Some(reply) = ticket.reply.take() { let _ = reply.send(None); }
        *slot = None;
        return None;
    }
    let login = ticket.login.take();
    if ticket.kind == "save" && login.is_none() { return None; }
    Some(Request {
        id: ticket.id.clone(), kind: ticket.kind, url: ticket.url.clone(),
        top_url: ticket.top_url.clone(), step: ticket.step.clone(),
        generated: login.as_ref().is_some_and(|l| l.generated),
        user: login.as_ref().map(|l| l.user.clone()), password: login.map(|l| l.password),
    })
}

fn finish(app: &AppHandle, id: &str, credential: Option<Credential>) -> bool {
    finish_keeping(app, id, credential, false)
}

fn finish_keeping(app: &AppHandle, id: &str, credential: Option<Credential>, keep_open: bool) -> bool {
    let Some(state) = app.try_state::<Inbox>() else { return false; };
    let ticket = {
        let mut slot = state.ticket.lock().unwrap();
        if slot.as_ref().is_some_and(|t| t.id == id) { slot.take() } else { None }
    };
    match ticket {
        Some(ticket) => {
            if let Some(reply) = ticket.reply { let _ = reply.send(credential); }
            // 只退到背景、不結束程序：原生通訊主機與單一實例鎖都在本程序，
            // 結束會讓下一次擴充功能請求重新冷啟動。macOS 為 App 層級 hide
            // （deactivate 並把前景還給瀏覽器），其他平台隱藏視窗，見
            // instance::hide。主保管庫的解鎖狀態依既有「切到背景後鎖定」
            // 設定處理，隱藏不降低安全。
            match return_action(ticket.return_to_browser, keep_open) {
                ReturnAction::HideNow => hide(app),
                ReturnAction::HideLater => state.return_pending
                    .store(true, std::sync::atomic::Ordering::SeqCst),
                ReturnAction::Stay => {}
            }
            true
        }
        None => false,
    }
}

#[tauri::command]
pub fn browser_finish(app: AppHandle, id: String) { finish(&app, &id, None); }

pub(crate) fn cancel_current(app: &AppHandle) {
    let Some(state) = app.try_state::<Inbox>() else { return; };
    let mut slot = state.ticket.lock().unwrap();
    if let Some(ticket) = slot.take() {
        if let Some(reply) = ticket.reply { let _ = reply.send(None); }
    }
}

fn complete(app: &AppHandle, id: &str, kind: &str, user: String, password: String, keep_open: bool) -> Result<(), String> {
    let url = {
        let state = app.try_state::<Inbox>().ok_or("unavailable")?;
        let slot = state.ticket.lock().unwrap();
        slot.as_ref()
            .filter(|t| t.id == id && t.kind == kind && t.until > Instant::now())
            .map(|t| t.url.clone()).ok_or("expired")?
    };
    let credential = Credential { ok: true, url: Some(url.clone()), user: Some(user), password: Some(password) };
    if !credential.valid(&url) { return Err("invalid".into()); }
    if finish_keeping(app, id, Some(credential), keep_open) { Ok(()) } else { Err("expired".into()) }
}

#[tauri::command]
pub fn browser_fill_complete(app: AppHandle, id: String, user: String, password: String, keep_open: Option<bool>) -> Result<(), String> {
    complete(&app, &id, "fill", user, password, keep_open.unwrap_or(false))
}

// 前端詢問完（例如是否把目前網站連結到從其他帳號填入的紀錄）後呼叫：
// 若完成時延後了退到背景，現在退；原本不需退（使用者在用 App）則不動。
#[tauri::command]
pub fn browser_return(app: AppHandle) {
    let Some(state) = app.try_state::<Inbox>() else { return; };
    if state.return_pending.swap(false, std::sync::atomic::Ordering::SeqCst) {
        hide(&app);
    }
}

#[tauri::command]
pub fn browser_generate_complete(app: AppHandle, id: String, password: String) -> Result<(), String> {
    // The generator length setting is clamped to 12..=64 in the frontend;
    // anything else is not a password this app generated.
    if !(12..=64).contains(&password.chars().count()) { return Err("invalid".into()); }
    complete(&app, &id, "generate", String::new(), password, false)
}

fn present(app: &AppHandle, parsed: Parsed) -> Vec<u8> {
    let id = format!("{:016x}{:016x}", OsRng.next_u64(), OsRng.next_u64());
    let (kind, url, top_url, step, login, reply, receiver) = match parsed {
        Parsed::Save(login) => ("save", login.url.clone(), login.top_url.clone(), None, Some(login), None, None),
        Parsed::Fill(url, step, top_url) => {
            let (sender, receiver) = mpsc::channel();
            ("fill", url, top_url, step, None, Some(sender), Some(receiver))
        }
        Parsed::Generate(url, top_url) => {
            let (sender, receiver) = mpsc::channel();
            ("generate", url, top_url, None, None, Some(sender), Some(receiver))
        }
    };
    // focus 之前先記下視窗狀態，完成後據此決定是否回到瀏覽器。視窗查詢
    // 可能要等主執行緒，不可握著 inbox 鎖做（主執行緒的 claim 也要這把鎖）。
    let inbox = app.state::<Inbox>();
    let (visible, focused, minimized) = windowState(app);
    let summoned = inbox.started.elapsed() < Duration::from_secs(20);
    let return_to_browser = should_return(visible, focused, minimized, summoned);
    {
        let mut slot = inbox.ticket.lock().unwrap();
        if slot.as_ref().is_some_and(|t| t.until > Instant::now()) { return vec![0]; }
        if let Some(old) = slot.take() {
            if let Some(reply) = old.reply { let _ = reply.send(None); }
        }
        *slot = Some(Ticket { id: id.clone(), kind, url, top_url, step, login, reply, until: Instant::now() + TTL, return_to_browser });
    }
    focus(app);
    let _ = app.emit_to("main", "browser-pending", ());
    let app2 = app.clone(); let id2 = id.clone();
    thread::spawn(move || { thread::sleep(TTL); finish(&app2, &id2, None); });
    match receiver {
        None => vec![1],
        Some(receiver) => {
            let credential = receiver.recv_timeout(TTL).ok().flatten().unwrap_or_else(Credential::denied);
            serde_json::to_vec(&credential).unwrap_or_else(|_| br#"{"ok":false}"#.to_vec())
        }
    }
}

pub fn listen(app: AppHandle, instance: Instance) {
    let Some((server, instance)) = instance.bindOrHold(&app) else { return; };
    install::refresh_if_connected(&instance.dir);
    app.manage(Inbox::default());
    let handle = app.clone();
    server.serve(&app, instance, move |bytes: &[u8]| {
        parse_request(bytes).map_or(vec![0], |parsed| present(&handle, parsed))
    });
}

fn launch() -> io::Result<()> {
    let exe = std::env::current_exe()?;
    #[cfg(target_os = "macos")]
    let mut cmd = {
        let bundle = exe.ancestors().find(|p| p.extension().is_some_and(|v| v == "app"));
        if let Some(bundle) = bundle {
            let mut open = Command::new("/usr/bin/open");
            open.args(["-n", "-a"]).arg(bundle);
            open
        } else { Command::new(exe) }
    };
    #[cfg(target_os = "windows")]
    let mut cmd = {
        use std::os::windows::process::CommandExt;
        const CREATE_BREAKAWAY_FROM_JOB: u32 = 0x0100_0000;
        if Command::new(&exe).creation_flags(CREATE_BREAKAWAY_FROM_JOB)
            .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).spawn().is_ok() {
            return Ok(());
        }
        let explorer = std::path::PathBuf::from(std::env::var_os("SystemRoot").ok_or_else(invalid)?).join("explorer.exe");
        let mut cmd = Command::new(explorer);
        cmd.arg(exe);
        cmd
    };
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    let mut cmd = Command::new(exe);
    cmd.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).spawn()?;
    Ok(())
}

fn forward(bytes: &[u8], parsed: &Parsed) -> io::Result<Vec<u8>> {
    let dir = directory()?;
    let lock = instanceLock(&dir)?;
    let old = readSession(&dir).ok();
    let cold = match lock.try_lock() {
        Ok(()) => { drop(lock); launch()?; true }
        Err(std::fs::TryLockError::WouldBlock) => false,
        Err(std::fs::TryLockError::Error(e)) => return Err(e),
    };
    let wait = match parsed {
        Parsed::Fill(..) | Parsed::Generate(..) => TTL + Duration::from_secs(15),
        Parsed::Save(_) => Duration::from_secs(5),
    };
    let until = Instant::now() + Duration::from_secs(15);
    loop {
        if let Ok(session) = readSession(&dir) {
            if !cold || !old.as_ref().is_some_and(|s| s.key == session.key) {
                match exchangeBytes(&session, bytes, wait) {
                    Err(e) if e.kind() == io::ErrorKind::ConnectionRefused => {}
                    result => return result,
                }
            }
        }
        if Instant::now() >= until { return Err(invalid()); }
        thread::sleep(Duration::from_millis(100));
    }
}

pub fn handle_native_launch() -> bool {
    let Some(origin) = std::env::args_os().nth(1) else { return false; };
    if !origin.to_string_lossy().starts_with("chrome-extension://") { return false; }
    let reply: Vec<u8> = if origin != ORIGIN {
        br#"{"ok":false}"#.to_vec()
    } else {
        match frameRead(&mut io::stdin().lock()) {
            Ok(mut bytes) => {
                let result = parse_request(&bytes).and_then(|parsed| {
                    let reply = forward(&bytes, &parsed).ok()?;
                    match &parsed {
                        Parsed::Save(_) => {
                            if reply == [1] { Some(br#"{"ok":true}"#.to_vec()) }
                            else if reply == [0] { Some(br#"{"ok":false}"#.to_vec()) }
                            else { serde_json::from_slice::<Credential>(&reply).ok().map(|_| reply) }
                        }
                        Parsed::Fill(url, _, _) | Parsed::Generate(url, _) => {
                            let credential: Credential = serde_json::from_slice(&reply).ok()?;
                            if credential.ok && !credential.valid(url) {
                                Some(br#"{"ok":false}"#.to_vec())
                            } else { Some(reply) }
                        }
                    }
                });
                bytes.fill(0);
                result.unwrap_or_else(|| br#"{"ok":false}"#.to_vec())
            }
            Err(_) => br#"{"ok":false}"#.to_vec(),
        }
    };
    let _ = frameWrite(&mut io::stdout().lock(), &reply);
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn parses_save_and_fill_requests() {
        assert!(matches!(parse_request(br#"{"url":"https://example.com","user":"u","password":"p"}"#), Some(Parsed::Save(_))));
        assert!(matches!(parse_request(br#"{"kind":"save","url":"https://example.com","user":"u","password":"p"}"#), Some(Parsed::Save(_))));
        assert!(matches!(parse_request(br#"{"kind":"fill","url":"https://example.com:8443"}"#), Some(Parsed::Fill(_, None, None))));
        assert!(matches!(parse_request(br#"{"kind":"fill","url":"https://example.com","step":"password"}"#), Some(Parsed::Fill(_, Some(step), None)) if step == "password"));
        assert!(matches!(parse_request(br#"{"kind":"generate","url":"https://example.com"}"#), Some(Parsed::Generate(_, None))));
        // Embedded-frame requests carry the frame origin as url and the
        // embedding site as topUrl, for fill, generate and save alike.
        assert!(matches!(parse_request(br#"{"kind":"fill","url":"https://user.example.com","topUrl":"https://forum.example.com","step":"both"}"#),
            Some(Parsed::Fill(url, _, Some(top))) if url == "https://user.example.com" && top == "https://forum.example.com"));
        assert!(matches!(parse_request(br#"{"kind":"generate","url":"https://user.example.com","topUrl":"https://forum.example.com"}"#),
            Some(Parsed::Generate(_, Some(top))) if top == "https://forum.example.com"));
        assert!(matches!(parse_request(br#"{"kind":"save","url":"https://user.example.com","topUrl":"https://forum.example.com","user":"u","password":"p"}"#),
            Some(Parsed::Save(login)) if login.top_url.as_deref() == Some("https://forum.example.com")));
        // Manual save without a capturable form carries only the origin;
        // the app dialog collects the credentials and rejects empty ones.
        assert!(matches!(parse_request(br#"{"kind":"save","url":"https://example.com","user":"","password":""}"#), Some(Parsed::Save(_))));
        // The save after filling a generated password is marked, so the
        // dialog can offer updating an existing account instead of
        // auto-saving; the marker is only valid on save requests.
        assert!(matches!(parse_request(br#"{"kind":"save","url":"https://example.com","user":"u","password":"p","generated":true}"#),
            Some(Parsed::Save(login)) if login.generated));
    }
    #[test]
    fn rejects_unsafe_browser_requests() {
        for bytes in [
            br#"{"kind":"fill","url":"http://example.com"}"#.as_slice(),
            br#"{"kind":"fill","url":"https://example.com/login"}"#.as_slice(),
            br#"{"kind":"fill","url":"https://example.com","password":"p"}"#.as_slice(),
            br#"{"kind":"list","url":"https://example.com"}"#.as_slice(),
            br#"{"kind":"fill","url":"https://example.com","step":"admin"}"#.as_slice(),
            br#"{"kind":"generate","url":"http://example.com"}"#.as_slice(),
            br#"{"kind":"generate","url":"https://example.com/login"}"#.as_slice(),
            br#"{"kind":"generate","url":"https://example.com","password":"p"}"#.as_slice(),
            br#"{"kind":"generate","url":"https://example.com","user":"u"}"#.as_slice(),
            br#"{"kind":"generate","url":"https://example.com","step":"both"}"#.as_slice(),
            br#"{"kind":"fill","url":"https://example.com","generated":true}"#.as_slice(),
            br#"{"kind":"generate","url":"https://example.com","generated":true}"#.as_slice(),
            // A frame marker must be a different bare HTTPS origin.
            br#"{"kind":"fill","url":"https://example.com","topUrl":"https://example.com"}"#.as_slice(),
            br#"{"kind":"fill","url":"https://example.com","topUrl":"http://forum.example.com"}"#.as_slice(),
            br#"{"kind":"fill","url":"https://example.com","topUrl":"https://forum.example.com/login"}"#.as_slice(),
            br#"{"kind":"generate","url":"https://example.com","topUrl":"https://example.com"}"#.as_slice(),
            br#"{"kind":"save","url":"https://example.com","topUrl":"https://example.com","user":"u","password":"p"}"#.as_slice(),
        ] { assert!(parse_request(bytes).is_none()); }
    }
    #[test]
    fn returns_to_browser_unless_app_in_use() {
        // 使用者正在用 App：不隱藏。
        assert!(!should_return(true, true, false, false));
        // 瀏覽器在前景（App 未聚焦）、隱藏或最小化：完成後隱藏。
        assert!(should_return(true, false, false, false));
        assert!(should_return(false, false, false, false));
        assert!(should_return(true, true, true, false));
        // 被擴充功能冷啟動叫起：視窗雖聚焦仍隱藏。
        assert!(should_return(true, true, false, true));
    }
    #[test]
    fn return_action_defers_only_when_keeping_open() {
        assert_eq!(return_action(false, false), ReturnAction::Stay);
        assert_eq!(return_action(false, true), ReturnAction::Stay);
        assert_eq!(return_action(true, false), ReturnAction::HideNow);
        assert_eq!(return_action(true, true), ReturnAction::HideLater);
    }
    #[test]
    fn credential_must_match_origin() {
        let credential = Credential { ok: true, url: Some("https://example.com".into()), user: Some("u".into()), password: Some("p".into()) };
        assert!(credential.valid("https://example.com"));
        assert!(!credential.valid("https://other.example.com"));
    }
}
