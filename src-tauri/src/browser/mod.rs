// Chrome / Edge launch this executable with the extension origin as argv[1].
// The short-lived host talks to the sole vault UI; it never opens vault files.
pub(crate) mod install;

use crate::instance::{
    Instance, directory, exchangeBytes, focus, frameRead, frameWrite, instanceLock, readSession,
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
fn validOrigin(url: &str) -> bool {
    tauri::Url::parse(url).is_ok_and(|u| u.scheme() == "https" && u.origin().ascii_serialization() == url)
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Login { url: String, user: String, password: String }
impl Login {
    fn valid(&self) -> bool {
        validOrigin(&self.url) && self.user.len() <= 16384
            && !self.password.is_empty() && self.password.len() <= 32768
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct NativeRequest {
    kind: Option<String>, url: String,
    user: Option<String>, password: Option<String>, step: Option<String>,
}
enum Parsed { Save(Login), Fill(String, Option<String>) }
fn parseRequest(bytes: &[u8]) -> Option<Parsed> {
    let req: NativeRequest = serde_json::from_slice(bytes).ok()?;
    match req.kind.as_deref() {
        None | Some("save") => {
            let login = Login { url: req.url, user: req.user?, password: req.password? };
            login.valid().then_some(Parsed::Save(login))
        }
        Some("fill") => {
            if req.user.is_some() || req.password.is_some() || !validOrigin(&req.url) { return None; }
            // step 只描述表單型態（user／password／both），供兩步驟登入第二步
            // 沿用第一步所選紀錄；未知值一律拒絕，缺省相容舊版擴充功能。
            if !matches!(req.step.as_deref(), None | Some("user" | "password" | "both")) { return None; }
            Some(Parsed::Fill(req.url, req.step))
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
    id: String, kind: &'static str, url: String, step: Option<String>,
    login: Option<Login>, reply: Option<mpsc::Sender<Option<Credential>>>, until: Instant,
}
#[derive(Default)]
struct Inbox(Mutex<Option<Ticket>>);

#[derive(Serialize)]
pub struct Request {
    id: String, kind: &'static str, url: String,
    #[serde(skip_serializing_if = "Option::is_none")] step: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")] user: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")] password: Option<String>,
}

#[tauri::command]
pub fn browser_claim(app: AppHandle) -> Option<Request> {
    let state = app.try_state::<Inbox>()?;
    let mut slot = state.0.lock().ok()?;
    let ticket = slot.as_mut()?;
    if ticket.until <= Instant::now() {
        if let Some(reply) = ticket.reply.take() { let _ = reply.send(None); }
        *slot = None;
        return None;
    }
    let login = ticket.login.take();
    if ticket.kind == "save" && login.is_none() { return None; }
    Some(Request {
        id: ticket.id.clone(), kind: ticket.kind, url: ticket.url.clone(), step: ticket.step.clone(),
        user: login.as_ref().map(|l| l.user.clone()), password: login.map(|l| l.password),
    })
}

fn finish(app: &AppHandle, id: &str, credential: Option<Credential>) -> bool {
    let Some(state) = app.try_state::<Inbox>() else { return false; };
    let mut slot = state.0.lock().unwrap();
    if slot.as_ref().is_some_and(|t| t.id == id) {
        if let Some(ticket) = slot.take() {
            if let Some(reply) = ticket.reply { let _ = reply.send(credential); }
        }
        true
    } else { false }
}

#[tauri::command]
pub fn browser_finish(app: AppHandle, id: String) { finish(&app, &id, None); }

pub(crate) fn cancelCurrent(app: &AppHandle) {
    let Some(state) = app.try_state::<Inbox>() else { return; };
    let mut slot = state.0.lock().unwrap();
    if let Some(ticket) = slot.take() {
        if let Some(reply) = ticket.reply { let _ = reply.send(None); }
    }
}

#[tauri::command]
pub fn browser_fill_complete(app: AppHandle, id: String, user: String, password: String) -> Result<(), String> {
    let url = {
        let state = app.try_state::<Inbox>().ok_or("unavailable")?;
        let slot = state.0.lock().unwrap();
        slot.as_ref()
            .filter(|t| t.id == id && t.kind == "fill" && t.until > Instant::now())
            .map(|t| t.url.clone()).ok_or("expired")?
    };
    let credential = Credential { ok: true, url: Some(url.clone()), user: Some(user), password: Some(password) };
    if !credential.valid(&url) { return Err("invalid".into()); }
    if finish(&app, &id, Some(credential)) { Ok(()) } else { Err("expired".into()) }
}

fn present(app: &AppHandle, parsed: Parsed) -> Vec<u8> {
    let id = format!("{:016x}{:016x}", OsRng.next_u64(), OsRng.next_u64());
    let (kind, url, step, login, reply, receiver) = match parsed {
        Parsed::Save(login) => ("save", login.url.clone(), None, Some(login), None, None),
        Parsed::Fill(url, step) => {
            let (sender, receiver) = mpsc::channel();
            ("fill", url, step, None, Some(sender), Some(receiver))
        }
    };
    {
        let inbox = app.state::<Inbox>();
        let mut slot = inbox.0.lock().unwrap();
        if slot.as_ref().is_some_and(|t| t.until > Instant::now()) { return vec![0]; }
        if let Some(old) = slot.take() {
            if let Some(reply) = old.reply { let _ = reply.send(None); }
        }
        *slot = Some(Ticket { id: id.clone(), kind, url, step, login, reply, until: Instant::now() + TTL });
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
        parseRequest(bytes).map_or(vec![0], |parsed| present(&handle, parsed))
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
        Parsed::Fill(..) => TTL + Duration::from_secs(15),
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
                let result = parseRequest(&bytes).and_then(|parsed| {
                    let reply = forward(&bytes, &parsed).ok()?;
                    match &parsed {
                        Parsed::Save(_) => {
                            if reply == [1] { Some(br#"{"ok":true}"#.to_vec()) }
                            else if reply == [0] { Some(br#"{"ok":false}"#.to_vec()) }
                            else { serde_json::from_slice::<Credential>(&reply).ok().map(|_| reply) }
                        }
                        Parsed::Fill(url, _) => {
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
    fn parsesSaveAndFillRequests() {
        assert!(matches!(parseRequest(br#"{"url":"https://example.com","user":"u","password":"p"}"#), Some(Parsed::Save(_))));
        assert!(matches!(parseRequest(br#"{"kind":"save","url":"https://example.com","user":"u","password":"p"}"#), Some(Parsed::Save(_))));
        assert!(matches!(parseRequest(br#"{"kind":"fill","url":"https://example.com:8443"}"#), Some(Parsed::Fill(_, None))));
        assert!(matches!(parseRequest(br#"{"kind":"fill","url":"https://example.com","step":"password"}"#), Some(Parsed::Fill(_, Some(step))) if step == "password"));
    }
    #[test]
    fn rejectsUnsafeBrowserRequests() {
        for bytes in [
            br#"{"kind":"fill","url":"http://example.com"}"#.as_slice(),
            br#"{"kind":"fill","url":"https://example.com/login"}"#.as_slice(),
            br#"{"kind":"fill","url":"https://example.com","password":"p"}"#.as_slice(),
            br#"{"kind":"list","url":"https://example.com"}"#.as_slice(),
            br#"{"kind":"fill","url":"https://example.com","step":"admin"}"#.as_slice(),
            br#"{"kind":"save","url":"https://example.com","user":"u","password":""}"#.as_slice(),
        ] { assert!(parseRequest(bytes).is_none()); }
    }
    #[test]
    fn credentialMustMatchOrigin() {
        let credential = Credential { ok: true, url: Some("https://example.com".into()), user: Some("u".into()), password: Some("p".into()) };
        assert!(credential.valid("https://example.com"));
        assert!(!credential.valid("https://other.example.com"));
    }
}
