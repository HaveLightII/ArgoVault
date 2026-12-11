// Chrome / Edge launch this executable with the extension origin as argv[1].
// The short-lived host talks to the sole vault UI; it never opens vault files.
pub(crate) mod install;

use crate::instance::{
    Instance, directory, exchange, focus, frameRead, frameWrite, instanceLock, readSession,
};
use aes_gcm::aead::{OsRng, rand_core::RngCore};
use serde::{Deserialize, Serialize};
use std::io;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

const ORIGIN: &str = "chrome-extension://glegogjdjanaadhibeoinabaejjgfkpm/";
const HOST: &str = "com.havelight.argovault";
const TTL: Duration = Duration::from_secs(90);

fn invalid() -> io::Error {
    io::Error::other("invalid browser message")
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Login {
    url: String,
    user: String,
    password: String,
}

impl Login {
    fn valid(&self) -> bool {
        tauri::Url::parse(&self.url)
            .is_ok_and(|u| u.scheme() == "https" && u.origin().ascii_serialization() == self.url)
            && self.user.len() <= 16384
            && !self.password.is_empty()
            && self.password.len() <= 32768
    }
}

struct Ticket {
    id: String,
    login: Option<Login>,
    until: Instant,
}
#[derive(Default)]
struct Inbox(Mutex<Option<Ticket>>);

#[derive(Serialize)]
pub struct Request {
    id: String,
    #[serde(flatten)]
    login: Login,
}

#[tauri::command]
pub fn browser_claim(app: AppHandle) -> Option<Request> {
    let state = app.try_state::<Inbox>()?;
    let mut slot = state.0.lock().ok()?;
    let ticket = slot.as_mut()?;
    if ticket.until <= Instant::now() {
        *slot = None;
        return None;
    }
    Some(Request {
        id: ticket.id.clone(),
        login: ticket.login.take()?,
    })
}

#[tauri::command]
pub fn browser_finish(app: AppHandle, id: String) {
    let Some(state) = app.try_state::<Inbox>() else {
        return;
    };
    let mut slot = state.0.lock().unwrap();
    if slot.as_ref().is_some_and(|t| t.id == id) {
        *slot = None;
    }
}

fn present(app: &AppHandle, login: Login) -> io::Result<()> {
    if !login.valid() {
        return Err(invalid());
    }
    let id = format!("{:016x}{:016x}", OsRng.next_u64(), OsRng.next_u64());
    {
        let inbox = app.state::<Inbox>();
        let mut slot = inbox.0.lock().unwrap();
        if slot.as_ref().is_some_and(|t| t.until > Instant::now()) {
            return Err(invalid());
        }
        *slot = Some(Ticket {
            id: id.clone(),
            login: Some(login),
            until: Instant::now() + TTL,
        });
    }
    focus(app);
    // Only a wakeup event; the ready main window claims the secret exactly once.
    let _ = app.emit_to("main", "browser-save-pending", ());
    let app = app.clone();
    thread::spawn(move || {
        thread::sleep(TTL);
        browser_finish(app, id);
    });
    Ok(())
}

// The instance module answers focus itself and hands every other message to this login handler.
// A bind failure is reported and the lock kept by bindOrHold.
pub fn listen(app: AppHandle, instance: Instance) {
    let Some((server, instance)) = instance.bindOrHold(&app) else {
        return;
    };
    install::refresh_if_connected(&instance.dir);
    app.manage(Inbox::default());
    let handle = app.clone();
    server.serve(&app, instance, move |bytes: &[u8]| {
        serde_json::from_slice::<Login>(bytes)
            .ok()
            .is_some_and(|login| present(&handle, login).is_ok())
    });
}

fn launch() -> io::Result<()> {
    let exe = std::env::current_exe()?;
    #[cfg(target_os = "macos")]
    let mut cmd = {
        let bundle = exe
            .ancestors()
            .find(|p| p.extension().is_some_and(|v| v == "app"));
        if let Some(bundle) = bundle {
            let mut open = Command::new("/usr/bin/open");
            open.args(["-n", "-a"]).arg(bundle);
            open
        } else {
            Command::new(exe)
        }
    };
    #[cfg(target_os = "windows")]
    let mut cmd = {
        use std::os::windows::process::CommandExt;
        // Ask to leave the native host's browser job so closing its pipe cannot kill the vault.
        const CREATE_BREAKAWAY_FROM_JOB: u32 = 0x0100_0000;
        if Command::new(&exe)
            .creation_flags(CREATE_BREAKAWAY_FROM_JOB)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .is_ok()
        {
            return Ok(());
        }
        // Some browser jobs disallow breakaway; hand activation to the desktop shell.
        let explorer =
            std::path::PathBuf::from(std::env::var_os("SystemRoot").ok_or_else(invalid)?).join("explorer.exe");
        let mut cmd = Command::new(explorer);
        cmd.arg(exe);
        cmd
    };
    cmd.stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()?;
    Ok(())
}

fn forward(bytes: &[u8]) -> io::Result<bool> {
    let login: Login = serde_json::from_slice(bytes)?;
    if !login.valid() {
        return Err(invalid());
    }
    drop(login);
    let dir = directory()?;
    let lock = instanceLock(&dir)?;
    let old = readSession(&dir).ok();
    let cold = match lock.try_lock() {
        Ok(()) => {
            drop(lock);
            launch()?;
            true
        }
        Err(std::fs::TryLockError::WouldBlock) => false,
        Err(std::fs::TryLockError::Error(e)) => return Err(e),
    };
    let until = Instant::now() + Duration::from_secs(15);
    loop {
        if let Ok(session) = readSession(&dir) {
            if !cold || !old.as_ref().is_some_and(|s| s.key == session.key) {
                match exchange(&session, bytes) {
                    Err(e) if e.kind() == io::ErrorKind::ConnectionRefused => {}
                    result => return result,
                }
            }
        }
        if Instant::now() >= until {
            return Err(invalid());
        }
        thread::sleep(Duration::from_millis(100));
    }
}

pub fn handle_native_launch() -> bool {
    let Some(origin) = std::env::args_os().nth(1) else {
        return false;
    };
    if !origin.to_string_lossy().starts_with("chrome-extension://") {
        return false;
    }
    let ok = origin == ORIGIN
        && frameRead(&mut io::stdin().lock()).is_ok_and(|mut bytes| {
            let result = forward(&bytes).unwrap_or(false);
            bytes.fill(0);
            result
        });
    let reply: &[u8] = if ok {
        br#"{"ok":true}"#
    } else {
        br#"{"ok":false}"#
    };
    let _ = frameWrite(&mut io::stdout().lock(), reply);
    true
}
