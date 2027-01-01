#![allow(non_snake_case)]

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
// Every browser request (fill, generate, save) expires after 90 seconds:
// the ticket stops being claimable and finishing it returns the app to
// the background. The frontend save dialog has the same 90-second
// timeout, so a generated password must be saved within that window.
const TTL: Duration = Duration::from_secs(90);
// After a generated password is handed to the extension, the app stays in
// the foreground for the save dialog that follows the fill. If that save
// request never arrives (the fill failed in the page), the app returns
// to the background after this handoff window instead of staying up;
// the popup can then retry saving, which brings the app forward again.
const GENERATE_HANDOFF: Duration = Duration::from_secs(30);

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
    // The extension's long-lived port can receive one interim "waiting"
    // frame before the final reply, so a direct right-click action whose
    // app dialog is stuck behind the browser still becomes visible.
    // One-shot sendNativeMessage callers omit it and only get the final.
    #[serde(rename = "ackStage")]
    ack_stage: Option<bool>,
}
enum Parsed {
    Save(Login, bool),
    Fill(String, Option<String>, Option<String>, bool),
    Generate(String, Option<String>, bool),
}
impl Parsed {
    fn ack_stage(&self) -> bool {
        match self { Parsed::Save(_, ack) | Parsed::Fill(.., ack)
            | Parsed::Generate(.., ack) => *ack }
    }
}
fn parse_request(bytes: &[u8]) -> Option<Parsed> {
    let req: NativeRequest = serde_json::from_slice(bytes).ok()?;
    match req.kind.as_deref() {
        None | Some("save") => {
            let login = Login { url: req.url, top_url: req.top_url, user: req.user?, password: req.password?, generated: req.generated.unwrap_or(false) };
            login.valid().then_some(Parsed::Save(login, req.ack_stage.unwrap_or(false)))
        }
        Some("fill") => {
            if req.user.is_some() || req.password.is_some() || req.generated.is_some()
                || !valid_origin(&req.url) || !valid_top_url(&req.url, req.top_url.as_deref()) { return None; }
            // step 只描述表單型態（user／password／both），供兩步驟登入第二步
            // 沿用第一步所選紀錄；未知值一律拒絕，缺省相容舊版擴充功能。
            if !matches!(req.step.as_deref(), None | Some("user" | "password" | "both")) { return None; }
            Some(Parsed::Fill(req.url, req.step, req.top_url, req.ack_stage.unwrap_or(false)))
        }
        // Generated password for a registration / change-password form: the
        // app confirms the site and generates with its own settings; no
        // credential travels from the extension to the app.
        Some("generate") => {
            if req.user.is_some() || req.password.is_some() || req.step.is_some() || req.generated.is_some()
                || !valid_origin(&req.url) || !valid_top_url(&req.url, req.top_url.as_deref()) { return None; }
            Some(Parsed::Generate(req.url, req.top_url, req.ack_stage.unwrap_or(false)))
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
    // Why a request was denied (busy / cancelled / expired /
    // notPresented), so the extension can say exactly what happened
    // instead of one merged "cancelled, timed out or not connected".
    #[serde(skip_serializing_if = "Option::is_none")] reason: Option<String>,
}
impl Credential {
    fn denied(reason: &str) -> Self {
        Self { ok: false, url: None, user: None, password: None,
            reason: Some(reason.into()) }
    }
    fn denied_bytes(reason: &str) -> Vec<u8> {
        serde_json::to_vec(&Self::denied(reason))
            .unwrap_or_else(|_| br#"{"ok":false}"#.to_vec())
    }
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
    // Signalled by the frontend once the dialog is actually presented
    // (or refused). A save acknowledgement waits for this, so "ok" no
    // longer means merely "ticket stored" while the dialog never
    // appeared in a hidden/occluded window (the 1.2.10 save failure:
    // ack returned, user saw nothing).
    presented: Option<mpsc::Sender<Result<(), String>>>,
}
struct InboxState {
    ticket: Option<Ticket>,
    // 亂數密碼已交給擴充功能、儲存對話框尚未關閉：退到背景延後到儲存
    // 對話框完成／取消／逾時（save ticket 的 finish），或交接逾時且儲存
    // 請求未到達時。與 ticket 同一把鎖，present 插入 save ticket 與
    // 交接逾時判定才不會競態。
    generate_return_pending: bool,
}
struct Inbox {
    state: Mutex<InboxState>,
    started: Instant,
    // 填入完成但前端還要詢問是否連結網站時，延後退到背景：finish 先記下
    // 待退狀態，前端問完以 browser_return 觸發，避免詢問對話框被隱藏。
    return_pending: std::sync::atomic::AtomicBool,
    // hide 與 focus 序列化：退到背景與叫回前景不可交錯，否則先叫回的
    // 儲存對話框會被隨後執行的 hide 蓋掉（亂數填入後 App 消失）。
    visibility: Mutex<()>,
}
impl Default for Inbox {
    fn default() -> Self {
        Self { state: Mutex::new(InboxState { ticket: None, generate_return_pending: false }),
            started: Instant::now(),
            return_pending: std::sync::atomic::AtomicBool::new(false),
            visibility: Mutex::new(()) }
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

// 一個 ticket 結束（完成／取消／逾時）時的退回判定。亂數生成完成帶
// keep_open 時延後到儲存對話框：generate 本身不退，之後的 save ticket
// 結束時才退，即使 save 到達時 App 已在前景（該 ticket 本身判定不退）
// 也一樣；原本在用 App（return_to_browser 為假）則全程不退。
#[derive(Debug, PartialEq, Eq)]
enum FinishReturn { Stay, HideNow, HideLater, HideLaterGenerate }
fn finish_return(kind: &str, return_to_browser: bool, keep_open: bool,
                 generate_return_pending: bool) -> FinishReturn {
    match return_action(return_to_browser, keep_open) {
        ReturnAction::HideNow => FinishReturn::HideNow,
        ReturnAction::HideLater if kind == "generate" => FinishReturn::HideLaterGenerate,
        ReturnAction::HideLater => FinishReturn::HideLater,
        ReturnAction::Stay if kind == "save" && generate_return_pending => FinishReturn::HideNow,
        ReturnAction::Stay => FinishReturn::Stay,
    }
}

// 亂數交接逾時：儲存請求已到達（有 ticket，儲存對話框開著或即將開啟）
// 就不退，等該 ticket 結束；未到達才退回瀏覽器。
fn generate_handoff_expired(generate_return_pending: bool, has_ticket: bool) -> bool {
    generate_return_pending && !has_ticket
}

// 儲存請求在亂數交接期間到達時繼承退回意圖：App 為了儲存對話框留在
// 前景，該 ticket 以視窗狀態判定會誤判為使用者在用 App 而不退。
fn present_return(kind: &str, computed: bool, generate_return_pending: bool) -> bool {
    computed || (kind == "save" && generate_return_pending)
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
    let mut inbox = state.state.lock().ok()?;
    let ticket = inbox.ticket.as_mut()?;
    if ticket.until <= Instant::now() {
        if let Some(reply) = ticket.reply.take() {
            let _ = reply.send(Some(Credential::denied("expired")));
        }
        inbox.ticket = None;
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

fn finish_reason(app: &AppHandle, id: &str, reason: &str) -> bool {
    finish(app, id, Some(Credential::denied(reason)))
}

// The frontend reports whether the dialog was actually presented. A
// refusal also finishes the ticket with the same reason (see
// finish_keeping), so this only needs to wake a waiting save ack.
#[tauri::command]
pub fn browser_presented(app: AppHandle, id: String, ok: bool, reason: Option<String>) {
    let Some(state) = app.try_state::<Inbox>() else { return; };
    let sender = {
        let mut inbox = state.state.lock().unwrap();
        match inbox.ticket.as_mut().filter(|t| t.id == id) {
            Some(ticket) => ticket.presented.take(),
            None => None,
        }
    };
    if let Some(sender) = sender {
        let _ = sender.send(if ok { Ok(()) }
            else { Err(reason.unwrap_or_else(|| "busy".into())) });
    }
}

fn hide_serialized(app: &AppHandle, state: &Inbox) {
    let _guard = state.visibility.lock().unwrap();
    hide(app);
}

fn finish_keeping(app: &AppHandle, id: &str, credential: Option<Credential>, keep_open: bool) -> bool {
    let Some(state) = app.try_state::<Inbox>() else { return false; };
    let (ticket, action) = {
        let mut inbox = state.state.lock().unwrap();
        if inbox.ticket.as_ref().is_some_and(|t| t.id == id) {
            let ticket = inbox.ticket.take().unwrap();
            let action = finish_return(ticket.kind, ticket.return_to_browser,
                keep_open, inbox.generate_return_pending);
            // 只有亂數交接本身保留待退狀態；其他 ticket 結束（儲存完成／
            // 取消／逾時、使用者接手 App 的填入等）一律清掉，避免之後
            // 無關的儲存被誤退。
            inbox.generate_return_pending = action == FinishReturn::HideLaterGenerate;
            (Some(ticket), action)
        } else { (None, FinishReturn::Stay) }
    };
    match ticket {
        Some(mut ticket) => {
            // A refusal before presentation wakes a waiting save ack with
            // the same reason instead of leaving it to time out.
            if let Some(sender) = ticket.presented.take() {
                if let Some(reason) = credential.as_ref()
                    .filter(|c| !c.ok).and_then(|c| c.reason.clone()) {
                    let _ = sender.send(Err(reason));
                }
            }
            if let Some(reply) = ticket.reply { let _ = reply.send(credential); }
            // 只退到背景、不結束程序：原生通訊主機與單一實例鎖都在本程序，
            // 結束會讓下一次擴充功能請求重新冷啟動。macOS 為 App 層級 hide
            // （deactivate 並把前景還給瀏覽器），其他平台隱藏視窗，見
            // instance::hide。主保管庫的解鎖狀態依既有「切到背景後鎖定」
            // 設定處理，隱藏不降低安全。
            match action {
                FinishReturn::HideNow => hide_serialized(app, &state),
                FinishReturn::HideLater => state.return_pending
                    .store(true, std::sync::atomic::Ordering::SeqCst),
                FinishReturn::HideLaterGenerate => {
                    // 亂數填入後儲存對話框隨即開啟，App 保持前景直到
                    // 對話框完成／取消／逾時（90 秒）才退；儲存請求
                    // 若未在交接窗內到達（填入失敗），逾時自動退回，
                    // popup 可重試儲存。判定與 hide 以 visibility 鎖
                    // 序列化，save 的 focus 不會被隨後的 hide 蓋掉。
                    let app2 = app.clone();
                    thread::spawn(move || {
                        thread::sleep(GENERATE_HANDOFF);
                        let Some(state) = app2.try_state::<Inbox>() else { return; };
                        let _guard = state.visibility.lock().unwrap();
                        let expired = {
                            let mut inbox = state.state.lock().unwrap();
                            let expired = generate_handoff_expired(
                                inbox.generate_return_pending, inbox.ticket.is_some());
                            if expired { inbox.generate_return_pending = false; }
                            expired
                        };
                        if expired { hide(&app2); }
                    });
                }
                FinishReturn::Stay => {}
            }
            true
        }
        None => false,
    }
}

#[tauri::command]
pub fn browser_finish(app: AppHandle, id: String, reason: Option<String>) {
    let reason = match reason.as_deref() {
        Some(r @ ("busy" | "cancelled" | "expired")) => r,
        _ => "cancelled",
    };
    finish_reason(&app, &id, reason);
}

pub(crate) fn cancel_current(app: &AppHandle) {
    let Some(state) = app.try_state::<Inbox>() else { return; };
    let mut inbox = state.state.lock().unwrap();
    if let Some(ticket) = inbox.ticket.take() {
        if let Some(reply) = ticket.reply {
            let _ = reply.send(Some(Credential::denied("cancelled")));
        }
    }
}

fn complete(app: &AppHandle, id: &str, kind: &str, user: String, password: String, keep_open: bool) -> Result<(), String> {
    let url = {
        let state = app.try_state::<Inbox>().ok_or("unavailable")?;
        let inbox = state.state.lock().unwrap();
        inbox.ticket.as_ref()
            .filter(|t| t.id == id && t.kind == kind && t.until > Instant::now())
            .map(|t| t.url.clone()).ok_or("expired")?
    };
    let credential = Credential { ok: true, url: Some(url.clone()), user: Some(user), password: Some(password), reason: None };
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
        hide_serialized(&app, &state);
    }
}

#[tauri::command]
pub fn browser_generate_complete(app: AppHandle, id: String, password: String, keep_open: Option<bool>) -> Result<(), String> {
    // The generator length setting is clamped to 12..=64 in the frontend;
    // anything else is not a password this app generated. keep_open defers
    // returning to the browser until the save dialog that follows the
    // fill closes, is cancelled, or times out (see finish_return).
    if !(12..=64).contains(&password.chars().count()) { return Err("invalid".into()); }
    complete(&app, &id, "generate", String::new(), password, keep_open.unwrap_or(false))
}

fn present(app: &AppHandle, parsed: Parsed) -> Vec<u8> {
    let id = format!("{:016x}{:016x}", OsRng.next_u64(), OsRng.next_u64());
    let (presented_sender, presented_receiver) = mpsc::channel();
    let (kind, url, top_url, step, login, reply, receiver) = match parsed {
        Parsed::Save(login, _) => ("save", login.url.clone(), login.top_url.clone(), None, Some(login), None, None),
        Parsed::Fill(url, step, top_url, _) => {
            let (sender, receiver) = mpsc::channel();
            ("fill", url, top_url, step, None, Some(sender), Some(receiver))
        }
        Parsed::Generate(url, top_url, _) => {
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
        let mut state = inbox.state.lock().unwrap();
        if state.ticket.as_ref().is_some_and(|t| t.until > Instant::now()) {
            return Credential::denied_bytes("busy");
        }
        if let Some(old) = state.ticket.take() {
            if let Some(reply) = old.reply {
                let _ = reply.send(Some(Credential::denied("expired")));
            }
        }
        let return_to_browser = present_return(kind, return_to_browser,
            state.generate_return_pending);
        state.ticket = Some(Ticket { id: id.clone(), kind, url, top_url, step, login, reply, until: Instant::now() + TTL, return_to_browser, presented: Some(presented_sender) });
    }
    {
        let _guard = inbox.visibility.lock().unwrap();
        focus(app);
    }
    let _ = app.emit_to("main", "browser-pending", ());
    let app2 = app.clone(); let id2 = id.clone();
    thread::spawn(move || { thread::sleep(TTL); finish_reason(&app2, &id2, "expired"); });
    match receiver {
        // Save: acknowledge only once the frontend has presented the
        // dialog. If it refuses (busy), say so; if it never presents
        // within the window, say notPresented and keep the ticket until
        // its TTL so clicking the app icon can still claim it. A
        // presented dialog in a window GNOME would not focus is [2], so
        // the extension can tell the user to click the app icon instead
        // of reporting success into silence.
        None => match presented_receiver.recv_timeout(Duration::from_secs(8)) {
            Ok(Ok(())) => {
                let (_, focused, _) = windowState(app);
                if focused { vec![1] } else { vec![2] }
            }
            Ok(Err(reason)) => Credential::denied_bytes(&reason),
            Err(_) => Credential::denied_bytes("notPresented"),
        },
        Some(receiver) => {
            let credential = receiver.recv_timeout(TTL).ok().flatten()
                .unwrap_or_else(|| Credential::denied("expired"));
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

// macOS 以 /usr/bin/open 開啟 bundle 的參數：冷啟動加 -n 開新實例
// （單一實例鎖判定尚無實例時）；App 已在執行時不加 -n，LaunchServices
// 會把既有實例叫到前景（等同點 Dock 圖示，觸發 Reopen 經
// instance::focus 呈現對話框）。只經 socket 送請求時，背景 App 自行
// activate() 屬協作式請求，瀏覽器未 yield 時系統可拒絕，視窗便留在
// 瀏覽器後（1.2.13 Mac 實機）；經 LaunchServices 開啟則由系統啟用。
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn macosOpenArgs(bundle: &std::path::Path, cold: bool) -> Vec<std::ffi::OsString> {
    let mut args: Vec<std::ffi::OsString> = Vec::new();
    if cold { args.push("-n".into()); }
    args.push("-a".into());
    args.push(bundle.as_os_str().to_owned());
    args
}

#[cfg(target_os = "macos")]
fn macosBundle() -> Option<std::path::PathBuf> {
    let exe = std::env::current_exe().ok()?;
    exe.ancestors()
        .find(|p| p.extension().is_some_and(|v| v == "app"))
        .map(|p| p.to_path_buf())
}

// App 已在執行：請 LaunchServices 把它叫到前景，失敗不影響請求本身
// （對話框仍呈現，waiting popup 提示手動點圖示）。
#[cfg(target_os = "macos")]
fn activateRunning() {
    if let Some(bundle) = macosBundle() {
        let _ = Command::new("/usr/bin/open")
            .args(macosOpenArgs(&bundle, false))
            .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
            .spawn();
    }
}

fn launch() -> io::Result<()> {
    let exe = std::env::current_exe()?;
    #[cfg(target_os = "macos")]
    let mut cmd = {
        if let Some(bundle) = macosBundle() {
            let mut open = Command::new("/usr/bin/open");
            open.args(macosOpenArgs(&bundle, true));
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
    // 既有實例經 socket 收到請求不會自動到前景（見 macosOpenArgs）；
    // 先請 LaunchServices 啟用它，對話框呈現時視窗已在前景。
    #[cfg(target_os = "macos")]
    if !cold { activateRunning(); }
    let wait = match parsed {
        Parsed::Fill(..) | Parsed::Generate(..) => TTL + Duration::from_secs(15),
        // The save ack waits for the dialog to be presented (8 s in
        // present), plus cold-start forwarding time.
        Parsed::Save(..) => Duration::from_secs(20),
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
                let parsed = parse_request(&bytes);
                // Interim "waiting" frame for long-lived-port callers: if
                // the final reply has not arrived within a few seconds
                // (dialog behind the browser, user has not chosen yet),
                // the extension can surface that instead of silence.
                let done = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
                let stdout = std::sync::Arc::new(Mutex::new(io::stdout()));
                if parsed.as_ref().is_some_and(|p| p.ack_stage()) {
                    let done2 = done.clone();
                    let stdout2 = stdout.clone();
                    let wait = match parsed {
                        Some(Parsed::Save(..)) => Duration::from_secs(6),
                        _ => Duration::from_secs(8),
                    };
                    thread::spawn(move || {
                        thread::sleep(wait);
                        if !done2.load(std::sync::atomic::Ordering::SeqCst) {
                            let mut out = stdout2.lock().unwrap();
                            let _ = frameWrite(&mut *out, br#"{"ok":true,"stage":"waiting"}"#);
                        }
                    });
                }
                let result = parsed.and_then(|parsed| {
                    let reply = forward(&bytes, &parsed).ok()?;
                    match &parsed {
                        Parsed::Save(..) => {
                            if reply == [1] { Some(br#"{"ok":true}"#.to_vec()) }
                            else if reply == [2] { Some(br#"{"ok":true,"focused":false}"#.to_vec()) }
                            else if reply == [0] { Some(Credential::denied_bytes("busy")) }
                            else { serde_json::from_slice::<Credential>(&reply).ok().map(|_| reply) }
                        }
                        Parsed::Fill(url, ..) | Parsed::Generate(url, ..) => {
                            let credential: Credential = serde_json::from_slice(&reply).ok()?;
                            if credential.ok && !credential.valid(url) {
                                Some(Credential::denied_bytes("invalid"))
                            } else { Some(reply) }
                        }
                    }
                });
                bytes.fill(0);
                done.store(true, std::sync::atomic::Ordering::SeqCst);
                let reply = result.unwrap_or_else(|| Credential::denied_bytes("notConnected"));
                let mut out = stdout.lock().unwrap();
                let _ = frameWrite(&mut *out, &reply);
                return true;
            }
            Err(_) => Credential::denied_bytes("invalid"),
        }
    };
    let _ = frameWrite(&mut io::stdout().lock(), &reply);
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn macosWarmActivationReusesRunningInstance() {
        // Warm 喚起不得加 -n（那會開第二個實例且不啟用既有視窗）；
        // 冷啟動才加 -n。兩者皆以 -a 指定 bundle 交 LaunchServices 啟用。
        let bundle = std::path::Path::new("/Applications/ArgoVault.app");
        let warm: Vec<String> = macosOpenArgs(bundle, false)
            .iter().map(|a| a.to_string_lossy().into_owned()).collect();
        assert_eq!(warm, ["-a", "/Applications/ArgoVault.app"]);
        let cold: Vec<String> = macosOpenArgs(bundle, true)
            .iter().map(|a| a.to_string_lossy().into_owned()).collect();
        assert_eq!(cold, ["-n", "-a", "/Applications/ArgoVault.app"]);
    }
    #[test]
    fn parses_save_and_fill_requests() {
        assert!(matches!(parse_request(br#"{"url":"https://example.com","user":"u","password":"p"}"#), Some(Parsed::Save(..))));
        assert!(matches!(parse_request(br#"{"kind":"save","url":"https://example.com","user":"u","password":"p"}"#), Some(Parsed::Save(..))));
        assert!(matches!(parse_request(br#"{"kind":"fill","url":"https://example.com:8443"}"#), Some(Parsed::Fill(_, None, None, false))));
        assert!(matches!(parse_request(br#"{"kind":"fill","url":"https://example.com","step":"password"}"#), Some(Parsed::Fill(_, Some(step), None, false)) if step == "password"));
        assert!(matches!(parse_request(br#"{"kind":"generate","url":"https://example.com"}"#), Some(Parsed::Generate(_, None, false))));
        // Embedded-frame requests carry the frame origin as url and the
        // embedding site as topUrl, for fill, generate and save alike.
        assert!(matches!(parse_request(br#"{"kind":"fill","url":"https://user.example.com","topUrl":"https://forum.example.com","step":"both"}"#),
            Some(Parsed::Fill(url, _, Some(top), false)) if url == "https://user.example.com" && top == "https://forum.example.com"));
        assert!(matches!(parse_request(br#"{"kind":"generate","url":"https://user.example.com","topUrl":"https://forum.example.com"}"#),
            Some(Parsed::Generate(_, Some(top), false)) if top == "https://forum.example.com"));
        assert!(matches!(parse_request(br#"{"kind":"save","url":"https://user.example.com","topUrl":"https://forum.example.com","user":"u","password":"p"}"#),
            Some(Parsed::Save(login, _)) if login.top_url.as_deref() == Some("https://forum.example.com")));
        // Manual save without a capturable form carries only the origin;
        // the app dialog collects the credentials and rejects empty ones.
        assert!(matches!(parse_request(br#"{"kind":"save","url":"https://example.com","user":"","password":""}"#), Some(Parsed::Save(..))));
        // The save after filling a generated password is marked, so the
        // dialog can offer updating an existing account instead of
        // auto-saving; the marker is only valid on save requests.
        assert!(matches!(parse_request(br#"{"kind":"save","url":"https://example.com","user":"u","password":"p","generated":true}"#),
            Some(Parsed::Save(login, _)) if login.generated));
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
    fn generated_fill_keeps_app_until_save_dialog_closes() {
        // 從瀏覽器叫起生成亂數密碼：完成當下不退，儲存對話框保持前景；
        // 對話框完成／取消／逾時（save ticket 結束）才退，即使 save
        // 到達時 App 已在前景、該 ticket 本身判定不退也一樣。
        assert_eq!(finish_return("generate", true, true, false),
            FinishReturn::HideLaterGenerate);
        assert!(present_return("save", false, true));
        assert_eq!(finish_return("save", true, false, true), FinishReturn::HideNow);
        assert_eq!(finish_return("save", false, false, true), FinishReturn::HideNow);
        // 生成取消／逾時（未帶 keep_open 結束）照舊立即退，不等儲存。
        assert_eq!(finish_return("generate", true, false, false), FinishReturn::HideNow);
        // 原本正在用 App：生成與儲存全程不退，規則不變。
        assert_eq!(finish_return("generate", false, true, false), FinishReturn::Stay);
        assert!(!present_return("save", false, false));
        assert_eq!(finish_return("save", false, false, false), FinishReturn::Stay);
        // 其他帳號連結詢問的延後不變，且不被亂數交接狀態影響。
        assert_eq!(finish_return("fill", true, true, false), FinishReturn::HideLater);
        assert_eq!(finish_return("fill", false, false, true), FinishReturn::Stay);
        // 交接逾時：儲存請求未到達才退；已到達（對話框開著）不退，
        // 等儲存對話框自己的 90 秒逾時或完成／取消。
        assert!(generate_handoff_expired(true, false));
        assert!(!generate_handoff_expired(true, true));
        assert!(!generate_handoff_expired(false, false));
        assert_eq!(TTL, Duration::from_secs(90));
        assert_eq!(GENERATE_HANDOFF, Duration::from_secs(30));
    }
    #[test]
    fn denied_replies_carry_a_reason_and_ack_stage_parses() {
        let denied: Credential = serde_json::from_slice(
            &Credential::denied_bytes("notPresented")).unwrap();
        assert!(!denied.ok);
        assert_eq!(denied.reason.as_deref(), Some("notPresented"));
        assert!(matches!(parse_request(
            br#"{"kind":"fill","url":"https://example.com","step":"both","ackStage":true}"#),
            Some(Parsed::Fill(_, _, _, true))));
        assert!(matches!(parse_request(
            br#"{"kind":"save","url":"https://example.com","user":"","password":"","ackStage":true}"#),
            Some(Parsed::Save(_, true))));
    }
    #[test]
    fn credential_must_match_origin() {
        let credential = Credential { ok: true, url: Some("https://example.com".into()), user: Some("u".into()), password: Some("p".into()), reason: None };
        assert!(credential.valid("https://example.com"));
        assert!(!credential.valid("https://other.example.com"));
    }
}
