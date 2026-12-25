// 裝置對裝置同步（整檔）：分享端暫時監聽並顯示一次性配對碼，拉取端輸入位址與配對碼取得 vault 密文。
// 以 SPAKE2 由配對碼協商工作階段金鑰，再用 AES-256-GCM 加密傳輸；配對碼錯三次即停止分享。
// 訊框：4 位元組大端長度加內容。流程：A 訊息、B 訊息、加密的 "pull"（nonce 1）、nonce 加密文、加密的 "ok"（nonce 2）。
#![allow(non_snake_case)]

use aes_gcm::aead::rand_core::RngCore;
use aes_gcm::aead::{Aead, KeyInit, OsRng};
use aes_gcm::{Aes256Gcm, Nonce};
use serde_json::{json, Value};
use spake2::{Ed25519Group, Identity, Password, Spake2};
use std::io::{self, Read, Write};
use std::net::{TcpListener, TcpStream, ToSocketAddrs, UdpSocket};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const PORT: u16 = 47826;
const MAX: usize = 64 << 20;
const LIFE: Duration = Duration::from_secs(300);
const IO: Duration = Duration::from_secs(10);
const PRE: Duration = Duration::from_secs(5);
const IDA: &[u8] = b"argovault-sync-pull";
const IDB: &[u8] = b"argovault-sync-share";

struct Share {
    stop: Arc<AtomicBool>,
    state: Arc<Mutex<&'static str>>,
}

static SHARE: Mutex<Option<Share>> = Mutex::new(None);

fn writeFrame(s: &mut TcpStream, b: &[u8]) -> io::Result<()> {
    s.write_all(&(b.len() as u32).to_be_bytes())?;
    s.write_all(b)?;
    s.flush()
}

fn readFrame(s: &mut TcpStream, max: usize) -> io::Result<Vec<u8>> {
    let mut l = [0u8; 4];
    s.read_exact(&mut l)?;
    let n = u32::from_be_bytes(l) as usize;
    if n > max {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "frame"));
    }
    let mut b = vec![0u8; n];
    s.read_exact(&mut b)?;
    Ok(b)
}

fn left(end: Instant) -> io::Result<Duration> {
    let d = end.saturating_duration_since(Instant::now());
    if d.is_zero() {
        return Err(io::ErrorKind::TimedOut.into());
    }
    Ok(d)
}

// 每次 read 前把逾時設為到期限的剩餘時間，慢速滴送無法延長總時間。
fn readExactBy(s: &mut TcpStream, b: &mut [u8], end: Instant) -> io::Result<()> {
    let mut i = 0;
    while i < b.len() {
        s.set_read_timeout(Some(left(end)?))?;
        match s.read(&mut b[i..]) {
            Ok(0) => return Err(io::ErrorKind::UnexpectedEof.into()),
            Ok(n) => i += n,
            Err(e) if e.kind() == io::ErrorKind::Interrupted => {}
            Err(e) => return Err(e),
        }
    }
    Ok(())
}

fn readFrameBy(s: &mut TcpStream, max: usize, end: Instant) -> io::Result<Vec<u8>> {
    let mut l = [0u8; 4];
    readExactBy(s, &mut l, end)?;
    let n = u32::from_be_bytes(l) as usize;
    if n > max {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "frame"));
    }
    let mut b = vec![0u8; n];
    readExactBy(s, &mut b, end)?;
    Ok(b)
}

fn fixedNonce(n: u8) -> [u8; 12] {
    let mut v = [0u8; 12];
    v[11] = n;
    v
}

// Six-digit pairing code from OsRng with rejection sampling: draws at or
// above the largest multiple of 1_000_000 below 2^32 are discarded, so
// every code is equally likely (a plain modulo would favour low codes).
fn pairingCodeWith(mut next: impl FnMut() -> u32) -> String {
    const LIMIT: u32 = (u32::MAX / 1_000_000) * 1_000_000;
    loop {
        let draw = next();
        if draw < LIMIT {
            return format!("{:06}", draw % 1_000_000);
        }
    }
}

fn bad() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, "proto")
}

// Ok(true) 已送達；Ok(false) 配對碼錯誤；Err 為連線或格式問題（不計入錯誤次數）。
// 監聽迴圈是序列處理：配對碼驗證前的三步（讀 A、寫 B、讀 req）共用總期限 PRE，避免未驗證的連線占住迴圈。
fn serve(mut s: TcpStream, code: &str, name: &str, data: &[u8]) -> io::Result<bool> {
    let end = Instant::now() + PRE;
    s.set_nonblocking(false)?;
    let msgA = readFrameBy(&mut s, 256, end)?;
    let (st, msgB) = Spake2::<Ed25519Group>::start_b(&Password::new(code.as_bytes()), &Identity::new(IDA), &Identity::new(IDB));
    s.set_write_timeout(Some(left(end)?))?;
    writeFrame(&mut s, &msgB)?;
    let key = st.finish(&msgA).map_err(|_| bad())?;
    let c = Aes256Gcm::new_from_slice(&key).map_err(|_| bad())?;
    let req = readFrameBy(&mut s, 256, end)?;
    match c.decrypt(Nonce::from_slice(&fixedNonce(1)), req.as_slice()) {
        Ok(p) if p == b"pull" => {}
        _ => return Ok(false),
    }
    s.set_read_timeout(Some(IO))?;
    s.set_write_timeout(Some(IO))?;
    let nb = name.as_bytes();
    let mut plain = Vec::with_capacity(2 + nb.len() + data.len());
    plain.extend_from_slice(&(nb.len() as u16).to_be_bytes());
    plain.extend_from_slice(nb);
    plain.extend_from_slice(data);
    let mut nonce = [0u8; 12];
    OsRng.fill_bytes(&mut nonce);
    let mut out = nonce.to_vec();
    out.extend(c.encrypt(Nonce::from_slice(&nonce), plain.as_slice()).map_err(|_| bad())?);
    writeFrame(&mut s, &out)?;
    let ack = readFrame(&mut s, 256)?;
    match c.decrypt(Nonce::from_slice(&fixedNonce(2)), ack.as_slice()) {
        Ok(p) if p == b"ok" => Ok(true),
        _ => Err(bad()),
    }
}

fn stopShare() {
    if let Some(s) = SHARE.lock().unwrap().take() {
        s.stop.store(true, Ordering::SeqCst);
    }
}

fn localIp() -> String {
    UdpSocket::bind("0.0.0.0:0")
        .and_then(|s| s.connect("192.0.2.1:9").and_then(|_| s.local_addr()))
        .map(|a| a.ip().to_string())
        .unwrap_or_default()
}

// 列出可供區網連入的 IPv4 位址，私有位址（Wi-Fi 常見的 192.168／10／172.16-31）優先。
// 只靠預設路由推得的位址在 VPN（例如 Tailscale）開啟時會是 100.64.0.0/10 的虛擬位址，
// 同一 Wi-Fi 的另一台裝置連不到；故列出全部候選，由使用者挑與對方同網段者。
fn rankIp(ip: &std::net::Ipv4Addr) -> u8 {
    if ip.is_private() {
        0
    } else if ip.is_link_local() {
        2
    } else if ip.octets()[0] == 100 && (64..128).contains(&ip.octets()[1]) {
        3 // CGNAT／Tailscale 虛擬位址，最後才列
    } else {
        1
    }
}

fn localIps() -> Vec<String> {
    let mut v: Vec<std::net::Ipv4Addr> = if_addrs::get_if_addrs()
        .map(|list| {
            list.into_iter()
                .filter(|i| !i.is_loopback())
                .filter_map(|i| match i.ip() {
                    std::net::IpAddr::V4(a) if !a.is_unspecified() => Some(a),
                    _ => None,
                })
                .collect()
        })
        .unwrap_or_default();
    v.sort_by_key(|a| (rankIp(a), *a));
    v.dedup();
    if v.is_empty() {
        let one = localIp();
        if !one.is_empty() {
            return vec![one];
        }
    }
    v.into_iter().map(|a| a.to_string()).collect()
}

#[tauri::command(async)]
pub fn sync_share_start(name: String, data: Vec<u8>) -> Result<Value, String> {
    stopShare();
    if name.len() > 200 || data.len() + 1024 > MAX {
        return Err("size".into());
    }
    let listener = TcpListener::bind(("0.0.0.0", PORT)).or_else(|_| TcpListener::bind(("0.0.0.0", 0))).map_err(|_| "bind")?;
    listener.set_nonblocking(true).map_err(|_| "bind")?;
    let port = listener.local_addr().map_err(|_| "bind")?.port();
    let code = pairingCodeWith(|| OsRng.next_u32());
    let stop = Arc::new(AtomicBool::new(false));
    let state = Arc::new(Mutex::new("waiting"));
    *SHARE.lock().unwrap() = Some(Share { stop: stop.clone(), state: state.clone() });
    let pin = code.clone();
    std::thread::spawn(move || {
        let (start, mut fails) = (Instant::now(), 0);
        let end = loop {
            if stop.load(Ordering::SeqCst) {
                break "stopped";
            }
            if start.elapsed() > LIFE {
                break "expired";
            }
            match listener.accept() {
                Ok((s, _)) => match serve(s, &pin, &name, &data) {
                    Ok(true) => break "done",
                    Ok(false) => {
                        fails += 1;
                        if fails >= 3 {
                            break "blocked";
                        }
                    }
                    Err(_) => {}
                },
                Err(_) => std::thread::sleep(Duration::from_millis(100)),
            }
        };
        *state.lock().unwrap() = end;
    });
    // 實測（Android 16，SM-A1760）：剛開始監聽時，來自區網的連線會逾時，直到本機先連過一次才通；原因未明，先自連一次。
    let _ = TcpStream::connect_timeout(&([127, 0, 0, 1], port).into(), Duration::from_secs(1));
    let ips = localIps();
    Ok(json!({ "ip": ips.first().cloned().unwrap_or_default(), "ips": ips, "port": port, "defaultPort": PORT, "code": code }))
}

#[tauri::command(async)]
pub fn sync_share_state() -> String {
    SHARE.lock().unwrap().as_ref().map(|s| *s.state.lock().unwrap()).unwrap_or("stopped").to_string()
}

#[tauri::command(async)]
pub fn sync_share_stop() {
    stopShare();
}

// 錯誤碼：addr 位址無效、connect 無法連線（冒號後附系統錯誤訊息）、auth 配對碼錯誤或連線中斷、proto 資料格式不符。
#[tauri::command(async)]
pub fn sync_pull(addr: String, code: String) -> Result<Value, String> {
    let addr = addr.trim();
    let target = if addr.contains(':') { addr.to_string() } else { format!("{addr}:{PORT}") };
    let mut socks: Vec<std::net::SocketAddr> = target.to_socket_addrs().map(|i| i.collect()).unwrap_or_default();
    if socks.is_empty() {
        return Err("addr".into());
    }
    socks.sort_by_key(|a| !a.is_ipv4());
    socks.dedup();
    let net = |e: io::Error| format!("connect:{e}");
    let mut lastErr = None;
    let mut stream = None;
    for sock in &socks {
        match TcpStream::connect_timeout(sock, Duration::from_secs(5)) {
            Ok(c) => {
                stream = Some(c);
                break;
            }
            Err(e) => lastErr = Some(e),
        }
    }
    let mut s = stream.ok_or_else(|| net(lastErr.unwrap()))?;
    s.set_read_timeout(Some(IO)).map_err(net)?;
    s.set_write_timeout(Some(IO)).map_err(net)?;
    let (st, msgA) = Spake2::<Ed25519Group>::start_a(&Password::new(code.trim().as_bytes()), &Identity::new(IDA), &Identity::new(IDB));
    writeFrame(&mut s, &msgA).map_err(net)?;
    let msgB = readFrame(&mut s, 256).map_err(net)?;
    let key = st.finish(&msgB).map_err(|_| "proto")?;
    let c = Aes256Gcm::new_from_slice(&key).map_err(|_| "proto")?;
    let req = c.encrypt(Nonce::from_slice(&fixedNonce(1)), b"pull".as_slice()).map_err(|_| "proto")?;
    writeFrame(&mut s, &req).map_err(|_| "connect")?;
    let got = readFrame(&mut s, MAX).map_err(|_| "auth")?;
    if got.len() < 12 {
        return Err("proto".into());
    }
    let plain = c.decrypt(Nonce::from_slice(&got[..12]), &got[12..]).map_err(|_| "auth")?;
    if plain.len() < 2 {
        return Err("proto".into());
    }
    let n = u16::from_be_bytes([plain[0], plain[1]]) as usize;
    if plain.len() < 2 + n {
        return Err("proto".into());
    }
    let name = String::from_utf8_lossy(&plain[2..2 + n]).into_owned();
    if let Ok(ack) = c.encrypt(Nonce::from_slice(&fixedNonce(2)), b"ok".as_slice()) {
        let _ = writeFrame(&mut s, &ack);
    }
    Ok(json!({ "name": name, "data": plain[2 + n..].to_vec() }))
}

#[cfg(test)]
mod tests {
    use super::*;

    // 兩個測試共用全域 SHARE 與固定埠，必須序列執行。
    static SERIAL: Mutex<()> = Mutex::new(());

    fn serial() -> std::sync::MutexGuard<'static, ()> {
        SERIAL.lock().unwrap_or_else(|e| e.into_inner())
    }

    // 等分享端關閉這條連線，回傳從 t0 起算的時間。
    fn waitClosed(s: &mut TcpStream, t0: Instant) -> Duration {
        s.set_read_timeout(Some(Duration::from_secs(10))).unwrap();
        let mut b = [0u8; 16];
        match s.read(&mut b) {
            Ok(0) => {}
            Err(e) if matches!(e.kind(), io::ErrorKind::ConnectionReset | io::ErrorKind::ConnectionAborted) => {}
            r => panic!("{r:?}"),
        }
        t0.elapsed()
    }

    // 輪詢到狀態變成 want 或過了 5 秒，回傳最後看到的狀態。
    fn waitState(want: &str) -> String {
        let end = Instant::now() + Duration::from_secs(5);
        loop {
            let s = sync_share_state();
            if s == want || Instant::now() >= end {
                return s;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
    }

    #[test]
    fn slowPeers() {
        let _g = serial();
        let r = sync_share_start("x".into(), vec![7; 100]).unwrap();
        let addr = format!("127.0.0.1:{}", r["port"]);
        let code = r["code"].as_str().unwrap().to_string();

        let t0 = Instant::now();
        let mut idle = TcpStream::connect(&addr).unwrap();
        let e1 = waitClosed(&mut idle, t0);
        assert!(e1 >= PRE && e1 < PRE + Duration::from_secs(2), "{e1:?}");
        assert_eq!(sync_share_state(), "waiting");

        let t0 = Instant::now();
        let mut drip = TcpStream::connect(&addr).unwrap();
        let mut w = drip.try_clone().unwrap();
        let dripper = std::thread::spawn(move || {
            for b in [0u8, 0, 0, 32].into_iter().chain([1u8; 20]) {
                if w.write_all(&[b]).is_err() {
                    break;
                }
                std::thread::sleep(Duration::from_secs(1));
            }
        });
        let e2 = waitClosed(&mut drip, t0);
        assert!(e2 >= PRE && e2 < PRE + Duration::from_secs(2), "{e2:?}");
        assert_eq!(sync_share_state(), "waiting");

        let t0 = Instant::now();
        let _idle2 = TcpStream::connect(&addr).unwrap();
        let got = sync_pull(addr.clone(), code).unwrap();
        let e3 = t0.elapsed();
        assert_eq!(got["name"], "x");
        assert!(e3 >= PRE && e3 < PRE + Duration::from_secs(3), "{e3:?}");
        assert_eq!(waitState("done"), "done");
        dripper.join().unwrap();
        sync_share_stop();
        eprintln!("slowPeers: idle {e1:?}, drip {e2:?}, pull after idle {e3:?}");
    }

    #[test]
    fn pairingCodeRejectsBiasedDraws() {
        // Draws in the incomplete final block are redrawn, not folded in.
        let mut draws = [4_294_000_000u32, u32::MAX, 42].into_iter();
        assert_eq!(pairingCodeWith(|| draws.next().unwrap()), "000042");
        let mut draws = [4_293_999_999u32].into_iter();
        assert_eq!(pairingCodeWith(|| draws.next().unwrap()), "999999");
        let mut draws = [0u32].into_iter();
        assert_eq!(pairingCodeWith(|| draws.next().unwrap()), "000000");
    }

    #[test]
    fn ipRank() {
        use std::net::Ipv4Addr;
        assert!(rankIp(&Ipv4Addr::new(192, 168, 1, 5)) < rankIp(&Ipv4Addr::new(100, 76, 102, 89)));
        assert!(rankIp(&Ipv4Addr::new(10, 0, 0, 5)) < rankIp(&Ipv4Addr::new(169, 254, 1, 1)));
        assert_eq!(rankIp(&Ipv4Addr::new(172, 20, 0, 5)), 0);
        assert_eq!(rankIp(&Ipv4Addr::new(100, 64, 0, 1)), 3);
        assert!(!localIps().iter().any(|i| i.starts_with("127.")));
    }

    #[test]
    fn roundTrip() {
        let _g = serial();
        let data: Vec<u8> = (0..5000u32).map(|i| (i % 251) as u8).collect();
        let r = sync_share_start("測試-庫".into(), data.clone()).unwrap();
        let (port, code) = (r["port"].as_u64().unwrap(), r["code"].as_str().unwrap().to_string());
        let addr = format!("127.0.0.1:{port}");
        let wrong = if code == "000000" { "000001" } else { "000000" };
        assert_eq!(sync_pull(addr.clone(), wrong.into()).unwrap_err(), "auth");
        assert_eq!(sync_share_state(), "waiting");
        let got = sync_pull(addr.clone(), code.clone()).unwrap();
        assert_eq!(got["name"], "測試-庫");
        let bytes: Vec<u8> = got["data"].as_array().unwrap().iter().map(|v| v.as_u64().unwrap() as u8).collect();
        assert_eq!(bytes, data);
        std::thread::sleep(Duration::from_millis(300));
        assert_eq!(sync_share_state(), "done");
        assert!(sync_pull(addr.clone(), code).unwrap_err().starts_with("connect:"));

        let r = sync_share_start("x".into(), vec![1, 2, 3]).unwrap();
        let addr = format!("127.0.0.1:{}", r["port"]);
        let code = r["code"].as_str().unwrap();
        let wrong = if code == "000000" { "000001" } else { "000000" };
        for _ in 0..3 {
            assert_eq!(sync_pull(addr.clone(), wrong.into()).unwrap_err(), "auth");
        }
        std::thread::sleep(Duration::from_millis(300));
        assert_eq!(sync_share_state(), "blocked");
        sync_share_stop();
        assert_eq!(sync_share_state(), "stopped");
    }
}
