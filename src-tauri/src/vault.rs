// 桌面寫入設定檔密文：暫存檔 sync 後讀回比對，現有主檔先複製並 sync 為 .bin.bak，再以改名換上主檔。
// 版本核對與 Android 的 VaultFiles.change 相同：主檔可用時比對主檔，主檔存在但不可用時比對 .bin.bak；
// 主檔不存在（不論 .bak 是否存在），或主檔與 .bak 皆不可用時，期望值須為空字串，視同新建。
// 主檔存在但不可用、.bak 也不可用時，換上新檔前先把損毀的主檔改名為 .bin.damaged（只留最近一份，不可用的 .bak 照舊不動）；
// 這次搬過 .damaged 而最後換上主檔的改名失敗時，盡力把 .damaged 改名回主檔，再回報原本的錯誤（同 Android）。
// 刪除時依序刪 .bin.damaged、.bin.bak、主檔。暫存檔名每次寫入都不同、以 create_new 建立，結尾一律是 .bin.tmp，
// 啟動時由前端 storeInit 清除。LOCK 只在單一程序內有效；跨程序的「先核對後寫入」由桌面單一實例鎖（instance.rs）擋住，
// 只有取鎖出錯而不帶鎖啟動時仍有此競態。
// 目錄 fsync 一律盡力而為：部分檔案系統不支援，失敗不應讓存檔失敗。
#![allow(non_snake_case)]

use sha2::{Digest, Sha256};
use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, MutexGuard};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

static LOCK: Mutex<()> = Mutex::new(());
static TMP_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Debug)]
pub enum WriteError {
    BadName,
    BadInput,
    Changed,
    Io(io::Error),
}

impl From<io::Error> for WriteError {
    fn from(e: io::Error) -> Self {
        WriteError::Io(e)
    }
}

// Windows 保留裝置名稱：取第一個 . 之前、去掉結尾空白的部分，不分大小寫比對；CON.bin、nul .x 都算。
// 這類名稱可能被開成裝置，讀取可能卡住並一直握著 LOCK。上標 ¹²³ 依 Microsoft「Naming Files, Paths,
// and Namespaces」也算數字。比對本身各平台都編譯以便測試，只在 Windows 上生效。
fn windowsDevice(name: &str) -> bool {
    let stem = name.split('.').next().unwrap_or("").trim_end().to_ascii_uppercase();
    if matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$") {
        return true;
    }
    let mut cs = stem.chars();
    let head: String = cs.by_ref().take(3).collect();
    matches!(head.as_str(), "COM" | "LPT")
        && matches!((cs.next(), cs.next()), (Some('0'..='9' | '¹' | '²' | '³'), None))
}

pub fn safeName(name: &str) -> bool {
    !name.is_empty()
        && name.chars().all(|c| c.is_alphanumeric() || c == '_' || c == '-')
        && !(cfg!(windows) && windowsDevice(name))
}

// 刪除用的寬鬆檢查：storeInit 會列出 vault 目錄中任何 *.bin，手動放入、名稱含 . 或空白的檔案
// 無法存檔，但仍要能刪除。只要 {name}.bin 是 vault 目錄下的單一一般檔名即可，不允許路徑分隔字元。
pub fn deletableName(name: &str) -> bool {
    let bad: &[char] = if cfg!(windows) { &['/', '\\', ':', '\0'] } else { &['/', '\0'] };
    if name.is_empty() || name.contains(bad) || (cfg!(windows) && windowsDevice(name)) {
        return false;
    }
    let file = format!("{name}.bin");
    let mut parts = Path::new(&file).components();
    matches!((parts.next(), parts.next()), (Some(Component::Normal(_)), None))
}

// 與前端 isVaultBytes、Android 的 VaultFiles.usable 相同的判斷。
pub fn usable(b: &[u8]) -> bool {
    if b.len() < 48 {
        return false;
    }
    match &b[..4] {
        b"PWV3" => b[4] == 1,
        b"PWV2" => true,
        _ => b.len() >= 89 && &b[16..21] == b"gAAAA",
    }
}

pub fn digestHex(b: &[u8]) -> String {
    Sha256::digest(b).iter().map(|x| format!("{x:02x}")).collect()
}

fn readUsable(p: &Path) -> Option<Vec<u8>> {
    fs::read(p).ok().filter(|b| usable(b))
}

fn lock() -> MutexGuard<'static, ()> {
    LOCK.lock().unwrap_or_else(|e| e.into_inner())
}

// 磁碟上目前版本的雜湊，規則同 Android 的 VaultFiles.change；主檔不存在，或主檔與 .bak 皆不可用時為空字串。
fn currentDigest(main: &Path, bak: &Path, mainBytes: Option<&[u8]>) -> String {
    match mainBytes {
        Some(b) => digestHex(b),
        None if main.exists() => readUsable(bak).map(|b| digestHex(&b)).unwrap_or_default(),
        None => String::new(),
    }
}

#[cfg(unix)]
fn syncDir(dir: &Path) {
    let _ = File::open(dir).and_then(|f| f.sync_all());
}

#[cfg(not(unix))]
fn syncDir(_dir: &Path) {}

// 離開作用域時刪除尚未改名成功的暫存檔；只包住本次以 create_new 建立的檔案。
struct TmpGuard(PathBuf);

impl Drop for TmpGuard {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.0);
    }
}

fn newTag() -> String {
    let n = TMP_SEQ.fetch_add(1, Ordering::Relaxed);
    let t = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    format!("{}-{t:x}-{n}", std::process::id())
}

fn tmpPath(dir: &Path, name: &str, kind: &str, tag: &str) -> PathBuf {
    dir.join(format!("{name}.{tag}{kind}.bin.tmp"))
}

// 以 create_new 建立新暫存檔、寫入並 sync；檔名已被占用時換名重試，絕不清空或覆寫既有檔案。
fn writeTmp(dir: &Path, name: &str, kind: &str, bytes: &[u8], mut tag: impl FnMut() -> String) -> io::Result<TmpGuard> {
    let mut last = io::Error::other("no tmp name");
    for _ in 0..8 {
        let p = tmpPath(dir, name, kind, &tag());
        match OpenOptions::new().write(true).create_new(true).open(&p) {
            Ok(mut f) => {
                let guard = TmpGuard(p);
                f.write_all(bytes)?;
                f.sync_all()?;
                return Ok(guard);
            }
            Err(e) if e.kind() == io::ErrorKind::AlreadyExists => last = e,
            Err(e) => return Err(e),
        }
    }
    Err(last)
}

pub fn writeVault(dir: &Path, name: &str, bytes: &[u8], expected: &str) -> Result<(), WriteError> {
    writeVaultWith(dir, name, bytes, expected, newTag)
}

fn writeVaultWith(dir: &Path, name: &str, bytes: &[u8], expected: &str, mut tag: impl FnMut() -> String) -> Result<(), WriteError> {
    if !safeName(name) {
        return Err(WriteError::BadName);
    }
    if !usable(bytes) {
        return Err(WriteError::BadInput);
    }
    let _lock = lock();
    fs::create_dir_all(dir)?;
    let main = dir.join(format!("{name}.bin"));
    let bak = dir.join(format!("{name}.bin.bak"));

    let mainBytes = readUsable(&main);
    if currentDigest(&main, &bak, mainBytes.as_deref()) != expected.to_ascii_lowercase() {
        return Err(WriteError::Changed);
    }

    let tmp = writeTmp(dir, name, "", bytes, &mut tag)?;
    if fs::read(&tmp.0)? != bytes {
        return Err(WriteError::Io(io::Error::other("read-back mismatch")));
    }

    if let Some(old) = &mainBytes {
        let bakTmp = writeTmp(dir, name, ".bak", old, &mut tag)?;
        fs::rename(&bakTmp.0, &bak)?;
        syncDir(dir);
    }
    let damaged = dir.join(format!("{name}.bin.damaged"));
    let movedDamaged = mainBytes.is_none() && main.is_file() && readUsable(&bak).is_none();
    if movedDamaged {
        fs::rename(&main, &damaged)?;
        syncDir(dir);
    }

    if let Err(e) = fs::rename(&tmp.0, &main) {
        if movedDamaged && fs::rename(&damaged, &main).is_ok() {
            syncDir(dir);
        }
        return Err(e.into());
    }
    syncDir(dir);
    Ok(())
}

fn removeIfExists(p: &Path) -> io::Result<()> {
    match fs::remove_file(p) {
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        r => r,
    }
}

// 與 Android 的 VaultFiles.change（staged 為 null）相同：核對後依序刪 .bin.damaged、.bin.bak、主檔，任一步失敗時主檔仍在。
// 主檔不存在且期望值為空時視為成功（順帶刪除殘留的 .damaged 與 .bak）；主檔不存在但期望值非空時回報 Changed。
pub fn deleteVault(dir: &Path, name: &str, expected: &str) -> Result<(), WriteError> {
    if !deletableName(name) {
        return Err(WriteError::BadName);
    }
    let _lock = lock();
    let main = dir.join(format!("{name}.bin"));
    let bak = dir.join(format!("{name}.bin.bak"));
    if currentDigest(&main, &bak, readUsable(&main).as_deref()) != expected.to_ascii_lowercase() {
        return Err(WriteError::Changed);
    }
    removeIfExists(&dir.join(format!("{name}.bin.damaged")))?;
    removeIfExists(&bak)?;
    removeIfExists(&main)?;
    syncDir(dir);
    Ok(())
}

// 只刪除 .bin.damaged 本身；以其 SHA-256 核對版本，避免刪到剛被新寫入取代的保留檔。
pub fn deleteDamaged(dir: &Path, name: &str, expected: &str) -> Result<(), WriteError> {
    if !deletableName(name) {
        return Err(WriteError::BadName);
    }
    let _lock = lock();
    let damaged = dir.join(format!("{name}.bin.damaged"));
    let bytes = fs::read(&damaged).map_err(|e| {
        if e.kind() == io::ErrorKind::NotFound { WriteError::Changed } else { WriteError::Io(e) }
    })?;
    if digestHex(&bytes) != expected.to_ascii_lowercase() {
        return Err(WriteError::Changed);
    }
    removeIfExists(&damaged)?;
    syncDir(dir);
    Ok(())
}

fn vaultDir(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("vault"))
}

fn errText(e: WriteError) -> String {
    match e {
        WriteError::BadName => "badname".into(),
        WriteError::BadInput => "badinput".into(),
        WriteError::Changed => "changed".into(),
        WriteError::Io(e) => format!("io:{e}"),
    }
}

// 錯誤字串：changed（磁碟上的版本與期望值不符，未寫入）、badname、badinput、io:<訊息>。
#[tauri::command(async)]
pub fn vault_write(app: AppHandle, name: String, bytes: Vec<u8>, expected: String) -> Result<(), String> {
    let dir = vaultDir(&app).ok_or_else(|| "io:no app data dir".to_string())?;
    writeVault(&dir, &name, &bytes, &expected).map_err(errText)
}

// 錯誤字串：changed（版本不符，未刪除任何檔案）、badname、io:<訊息>（.damaged 或 .bak 可能已刪，主檔仍在）。
#[tauri::command(async)]
pub fn vault_delete(app: AppHandle, name: String, expected: String) -> Result<(), String> {
    let dir = vaultDir(&app).ok_or_else(|| "io:no app data dir".to_string())?;
    deleteVault(&dir, &name, &expected).map_err(errText)
}

#[tauri::command(async)]
pub fn vault_damaged_delete(app: AppHandle, name: String, expected: String) -> Result<(), String> {
    let dir = vaultDir(&app).ok_or_else(|| "io:no app data dir".to_string())?;
    deleteDamaged(&dir, &name, &expected).map_err(errText)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::AtomicUsize;

    static SEQ: AtomicUsize = AtomicUsize::new(0);

    struct TestDir(PathBuf);

    impl TestDir {
        fn new() -> Self {
            let n = SEQ.fetch_add(1, Ordering::SeqCst);
            let p = std::env::temp_dir().join(format!("argovault-vault-test-{}-{n}", std::process::id()));
            let _ = fs::remove_dir_all(&p);
            fs::create_dir_all(&p).unwrap();
            TestDir(p)
        }
    }

    impl Drop for TestDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn vault(tag: u8) -> Vec<u8> {
        let mut v = b"PWV3\x01".to_vec();
        v.extend((0..60u8).map(|i| i ^ tag));
        v
    }

    fn names(dir: &Path) -> Vec<String> {
        let mut v: Vec<String> = fs::read_dir(dir).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
        v.sort();
        v
    }

    #[test]
    fn usableMatchesFrontendRules() {
        assert!(usable(&vault(1)));
        let mut bad = vault(1);
        bad[4] = 2;
        assert!(!usable(&bad));
        assert!(usable(&[b"PWV2".as_slice(), &[0u8; 44]].concat()));
        assert!(!usable(&[b"PWV2".as_slice(), &[0u8; 43]].concat()));
        let mut fernet = vec![7u8; 16];
        fernet.extend(b"gAAAA");
        fernet.extend([b'x'; 68]);
        assert!(usable(&fernet));
        assert!(!usable(&fernet[..88]));
    }

    #[test]
    fn createsNewFileWhenMissing() {
        let d = TestDir::new();
        let dir = d.0.join("vault");
        writeVault(&dir, "a", &vault(1), "").unwrap();
        assert_eq!(fs::read(dir.join("a.bin")).unwrap(), vault(1));
        assert_eq!(names(&dir), ["a.bin"]);
    }

    #[test]
    fn missingFileRejectsNonEmptyExpected() {
        let d = TestDir::new();
        let r = writeVault(&d.0, "a", &vault(1), &digestHex(&vault(9)));
        assert!(matches!(r, Err(WriteError::Changed)));
        assert!(names(&d.0).is_empty());
    }

    #[test]
    fn replacesAndKeepsBackup() {
        let d = TestDir::new();
        writeVault(&d.0, "a", &vault(1), "").unwrap();
        writeVault(&d.0, "a", &vault(2), &digestHex(&vault(1))).unwrap();
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(2));
        assert_eq!(fs::read(d.0.join("a.bin.bak")).unwrap(), vault(1));
        writeVault(&d.0, "a", &vault(3), &digestHex(&vault(2)).to_uppercase()).unwrap();
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(3));
        assert_eq!(fs::read(d.0.join("a.bin.bak")).unwrap(), vault(2));
        assert_eq!(names(&d.0), ["a.bin", "a.bin.bak"]);
    }

    #[test]
    fn mismatchRejectsAndLeavesFilesUnchanged() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), vault(1)).unwrap();
        fs::write(d.0.join("a.bin.bak"), vault(0)).unwrap();
        for exp in [digestHex(&vault(5)), String::new(), digestHex(&vault(0))] {
            let r = writeVault(&d.0, "a", &vault(2), &exp);
            assert!(matches!(r, Err(WriteError::Changed)));
        }
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(1));
        assert_eq!(fs::read(d.0.join("a.bin.bak")).unwrap(), vault(0));
        assert_eq!(names(&d.0), ["a.bin", "a.bin.bak"]);
    }

    #[test]
    fn corruptMainChecksBackupAndKeepsIt() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), b"broken").unwrap();
        fs::write(d.0.join("a.bin.bak"), vault(1)).unwrap();
        writeVault(&d.0, "a", &vault(2), &digestHex(&vault(1))).unwrap();
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(2));
        assert_eq!(fs::read(d.0.join("a.bin.bak")).unwrap(), vault(1));
        assert_eq!(names(&d.0), ["a.bin", "a.bin.bak"]);
    }

    #[test]
    fn corruptMainAndBackupKeepsLatestDamaged() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), b"broken-1").unwrap();
        writeVault(&d.0, "a", &vault(1), "").unwrap();
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(1));
        assert_eq!(fs::read(d.0.join("a.bin.damaged")).unwrap(), b"broken-1");
        assert_eq!(names(&d.0), ["a.bin", "a.bin.damaged"]);

        fs::write(d.0.join("a.bin"), b"broken-2").unwrap();
        fs::write(d.0.join("a.bin.bak"), b"bad bak").unwrap();
        writeVault(&d.0, "a", &vault(2), "").unwrap();
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(2));
        assert_eq!(fs::read(d.0.join("a.bin.damaged")).unwrap(), b"broken-2");
        assert_eq!(fs::read(d.0.join("a.bin.bak")).unwrap(), b"bad bak");
        assert_eq!(names(&d.0), ["a.bin", "a.bin.bak", "a.bin.damaged"]);

        writeVault(&d.0, "a", &vault(3), &digestHex(&vault(2))).unwrap();
        assert_eq!(fs::read(d.0.join("a.bin.bak")).unwrap(), vault(2));
        assert_eq!(fs::read(d.0.join("a.bin.damaged")).unwrap(), b"broken-2");
    }

    #[test]
    fn mismatchNeverTouchesDamaged() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), b"broken").unwrap();
        fs::write(d.0.join("a.bin.bak"), b"bad bak").unwrap();
        for exp in [digestHex(&vault(5)), digestHex(b"broken")] {
            assert!(matches!(writeVault(&d.0, "a", &vault(2), &exp), Err(WriteError::Changed)));
            assert!(matches!(deleteVault(&d.0, "a", &exp), Err(WriteError::Changed)));
        }
        assert_eq!(names(&d.0), ["a.bin", "a.bin.bak"]);

        fs::write(d.0.join("a.bin"), vault(1)).unwrap();
        fs::write(d.0.join("a.bin.damaged"), b"old").unwrap();
        for exp in [digestHex(&vault(5)), String::new()] {
            assert!(matches!(writeVault(&d.0, "a", &vault(2), &exp), Err(WriteError::Changed)));
            assert!(matches!(deleteVault(&d.0, "a", &exp), Err(WriteError::Changed)));
        }
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(1));
        assert_eq!(fs::read(d.0.join("a.bin.damaged")).unwrap(), b"old");
        assert_eq!(names(&d.0), ["a.bin", "a.bin.bak", "a.bin.damaged"]);
    }

    #[test]
    fn deleteRemovesDamaged() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), b"broken").unwrap();
        writeVault(&d.0, "a", &vault(1), "").unwrap();
        writeVault(&d.0, "a", &vault(2), &digestHex(&vault(1))).unwrap();
        assert_eq!(names(&d.0), ["a.bin", "a.bin.bak", "a.bin.damaged"]);
        deleteVault(&d.0, "a", &digestHex(&vault(2))).unwrap();
        assert!(names(&d.0).is_empty());

        fs::write(d.0.join("a.bin.damaged"), b"old").unwrap();
        fs::write(d.0.join("a.bin.bak"), vault(1)).unwrap();
        assert!(matches!(deleteVault(&d.0, "a", &digestHex(&vault(1))), Err(WriteError::Changed)));
        deleteVault(&d.0, "a", "").unwrap();
        assert!(names(&d.0).is_empty());

        fs::write(d.0.join("a.bin"), b"broken").unwrap();
        fs::write(d.0.join("a.bin.damaged"), b"old").unwrap();
        deleteVault(&d.0, "a", "").unwrap();
        assert!(names(&d.0).is_empty());
    }

    #[test]
    fn deleteStopsBeforeMainWhenDamagedCannotBeRemoved() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), vault(1)).unwrap();
        fs::write(d.0.join("a.bin.bak"), vault(0)).unwrap();
        fs::create_dir(d.0.join("a.bin.damaged")).unwrap();
        let r = deleteVault(&d.0, "a", &digestHex(&vault(1)));
        assert!(matches!(r, Err(WriteError::Io(_))));
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(1));
        assert_eq!(fs::read(d.0.join("a.bin.bak")).unwrap(), vault(0));
    }

    #[test]
    fn staleBackupWithoutMainCountsAsMissing() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin.bak"), vault(1)).unwrap();
        let r = writeVault(&d.0, "a", &vault(2), &digestHex(&vault(1)));
        assert!(matches!(r, Err(WriteError::Changed)));
        writeVault(&d.0, "a", &vault(2), "").unwrap();
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(2));
        assert_eq!(fs::read(d.0.join("a.bin.bak")).unwrap(), vault(1));
    }

    #[test]
    fn rejectsBadNameAndBadBytes() {
        let d = TestDir::new();
        for n in ["", "../a", "a/b", "a.b", "a\\b", "a b"] {
            assert!(matches!(writeVault(&d.0, n, &vault(1), ""), Err(WriteError::BadName)), "{n}");
        }
        assert!(writeVault(&d.0, "設定_1-x", &vault(1), "").is_ok());
        assert!(matches!(writeVault(&d.0, "b", b"PWV3\x01short", ""), Err(WriteError::BadInput)));
        assert_eq!(names(&d.0), ["設定_1-x.bin"]);
    }

    #[test]
    fn failedRenameLeavesMainAndNoTmp() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), vault(1)).unwrap();
        fs::create_dir(d.0.join("a.bin.bak")).unwrap();
        fs::write(d.0.join("a.bin.bak").join("x"), b"x").unwrap();
        let r = writeVault(&d.0, "a", &vault(2), &digestHex(&vault(1)));
        assert!(matches!(r, Err(WriteError::Io(_))));
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(1));
        assert_eq!(names(&d.0), ["a.bin", "a.bin.bak"]);
    }

    // 暫存檔經符號連結放到另一個檔案系統（/dev/shm），最後一步改名即以 EXDEV 失敗。
    #[cfg(target_os = "linux")]
    #[test]
    fn failedFinalRenameRestoresDamagedMain() {
        use std::os::unix::fs::MetadataExt;
        let d = TestDir::new();
        let shm = Path::new("/dev/shm");
        if !shm.is_dir() || fs::metadata(shm).unwrap().dev() == fs::metadata(&d.0).unwrap().dev() {
            eprintln!("failedFinalRenameRestoresDamagedMain: skipped, no separate /dev/shm");
            return;
        }
        let away = TestDir(shm.join(format!("argovault-vault-test-{}-{}", std::process::id(), SEQ.fetch_add(1, Ordering::SeqCst))));
        fs::create_dir_all(&away.0).unwrap();
        std::os::unix::fs::symlink(&away.0, d.0.join("a.x")).unwrap();
        fs::write(d.0.join("a.bin"), b"broken").unwrap();
        let r = writeVaultWith(&d.0, "a", &vault(1), "", || "x/t".into());
        assert!(matches!(r, Err(WriteError::Io(e)) if e.kind() == io::ErrorKind::CrossesDevices));
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), b"broken");
        assert_eq!(names(&d.0), ["a.bin", "a.x"]);
        assert!(names(&away.0).is_empty());
    }

    #[test]
    fn tmpNamesAreUniqueAndEndInBinTmp() {
        let d = TestDir::new();
        let a = writeTmp(&d.0, "a", "", &vault(1), newTag).unwrap();
        let b = writeTmp(&d.0, "a", "", &vault(1), newTag).unwrap();
        let c = writeTmp(&d.0, "a", ".bak", &vault(1), newTag).unwrap();
        assert_ne!(a.0, b.0);
        for g in [&a, &b, &c] {
            let n = g.0.file_name().unwrap().to_str().unwrap();
            assert!(n.starts_with("a.") && n.ends_with(".bin.tmp"), "{n}");
            assert_eq!(g.0.parent().unwrap(), d.0);
        }
        assert!(c.0.to_str().unwrap().ends_with(".bak.bin.tmp"));
        drop((a, b, c));
        assert!(names(&d.0).is_empty());
    }

    #[test]
    fn existingTmpIsNeitherTruncatedNorOverwritten() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), vault(1)).unwrap();
        for f in ["a.bin.tmp", "a.bak.bin.tmp", "a.x.bin.tmp", "a.x.bak.bin.tmp"] {
            fs::write(d.0.join(f), b"other writer").unwrap();
        }
        let mut tags = ["x", "y", "x", "z"].into_iter().map(String::from);
        writeVaultWith(&d.0, "a", &vault(2), &digestHex(&vault(1)), || tags.next().unwrap()).unwrap();
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(2));
        assert_eq!(fs::read(d.0.join("a.bin.bak")).unwrap(), vault(1));
        for f in ["a.bin.tmp", "a.bak.bin.tmp", "a.x.bin.tmp", "a.x.bak.bin.tmp"] {
            assert_eq!(fs::read(d.0.join(f)).unwrap(), b"other writer", "{f}");
        }
        assert_eq!(names(&d.0), ["a.bak.bin.tmp", "a.bin", "a.bin.bak", "a.bin.tmp", "a.x.bak.bin.tmp", "a.x.bin.tmp"]);
    }

    #[test]
    fn tmpGivesUpWhenEveryNameIsTaken() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), vault(1)).unwrap();
        fs::write(d.0.join("a.x.bin.tmp"), b"other writer").unwrap();
        let r = writeVaultWith(&d.0, "a", &vault(2), &digestHex(&vault(1)), || "x".into());
        assert!(matches!(r, Err(WriteError::Io(e)) if e.kind() == io::ErrorKind::AlreadyExists));
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(1));
        assert_eq!(fs::read(d.0.join("a.x.bin.tmp")).unwrap(), b"other writer");
        assert_eq!(names(&d.0), ["a.bin", "a.x.bin.tmp"]);
    }

    #[test]
    fn deleteRemovesMainAndBackup() {
        let d = TestDir::new();
        writeVault(&d.0, "a", &vault(1), "").unwrap();
        writeVault(&d.0, "a", &vault(2), &digestHex(&vault(1))).unwrap();
        fs::write(d.0.join("b.bin"), vault(7)).unwrap();
        deleteVault(&d.0, "a", &digestHex(&vault(2)).to_uppercase()).unwrap();
        assert_eq!(names(&d.0), ["b.bin"]);
    }

    #[test]
    fn deleteMismatchLeavesFilesUnchanged() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), vault(1)).unwrap();
        fs::write(d.0.join("a.bin.bak"), vault(0)).unwrap();
        for exp in [digestHex(&vault(5)), String::new(), digestHex(&vault(0))] {
            assert!(matches!(deleteVault(&d.0, "a", &exp), Err(WriteError::Changed)));
        }
        assert_eq!(names(&d.0), ["a.bin", "a.bin.bak"]);
    }

    #[test]
    fn deleteCorruptMainChecksBackup() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), b"broken").unwrap();
        fs::write(d.0.join("a.bin.bak"), vault(1)).unwrap();
        deleteVault(&d.0, "a", &digestHex(&vault(1))).unwrap();
        assert!(names(&d.0).is_empty());
    }

    #[test]
    fn deleteMissingFile() {
        let d = TestDir::new();
        deleteVault(&d.0, "a", "").unwrap();
        deleteVault(&d.0.join("absent"), "a", "").unwrap();
        assert!(!d.0.join("absent").exists());
        let r = deleteVault(&d.0, "a", &digestHex(&vault(1)));
        assert!(matches!(r, Err(WriteError::Changed)));
        assert!(names(&d.0).is_empty());
    }

    #[test]
    fn deleteWithOnlyBackupLeft() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin.bak"), vault(1)).unwrap();
        let r = deleteVault(&d.0, "a", &digestHex(&vault(1)));
        assert!(matches!(r, Err(WriteError::Changed)));
        assert_eq!(names(&d.0), ["a.bin.bak"]);
        deleteVault(&d.0, "a", "").unwrap();
        assert!(names(&d.0).is_empty());
    }

    #[test]
    fn deleteFailureIsReported() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), vault(1)).unwrap();
        fs::create_dir(d.0.join("a.bin.bak")).unwrap();
        let r = deleteVault(&d.0, "a", &digestHex(&vault(1)));
        assert!(matches!(r, Err(WriteError::Io(_))));
        assert_eq!(fs::read(d.0.join("a.bin")).unwrap(), vault(1));
    }

    #[test]
    fn deleteAcceptsNamesThatCannotBeSaved() {
        let d = TestDir::new();
        fs::write(d.0.join("a.b c.bin"), vault(1)).unwrap();
        fs::write(d.0.join("a.b c.bin.bak"), vault(0)).unwrap();
        assert!(matches!(writeVault(&d.0, "a.b c", &vault(2), &digestHex(&vault(1))), Err(WriteError::BadName)));
        deleteVault(&d.0, "a.b c", &digestHex(&vault(1))).unwrap();
        assert!(names(&d.0).is_empty());
    }

    #[test]
    fn deleteRejectsPaths() {
        let d = TestDir::new();
        let sub = d.0.join("sub");
        fs::create_dir(&sub).unwrap();
        fs::write(d.0.join("a.bin"), vault(1)).unwrap();
        for n in ["", "../a", "x/../a", "/a", "a\0"] {
            assert!(matches!(deleteVault(&sub, n, ""), Err(WriteError::BadName)), "{n:?}");
            assert!(matches!(deleteVault(&sub, n, &digestHex(&vault(1))), Err(WriteError::BadName)), "{n:?}");
        }
        assert!(deletableName(".."));
        assert_eq!(names(&d.0), ["a.bin", "sub"]);
    }

    const DEVICES: &[&str] = &[
        "CON", "con", "Prn", "aux", "NUL", "COM0", "com9", "COM¹", "LPT0", "lpt9", "LPT³", "CONIN$", "conout$",
        "CON.txt", "nul.tar.gz", "AUX .x", "com1 ", "Lpt1\t.b c",
    ];
    const NOT_DEVICES: &[&str] = &["CONSOLE", "COM10", "COM", "LPT", "LPTA", "xCON", "NULL", "a", "a.CON", " CON", "COM-1", "COM¹¹"];

    #[test]
    fn windowsDeviceMatching() {
        for n in DEVICES {
            assert!(windowsDevice(n), "{n:?}");
        }
        for n in NOT_DEVICES {
            assert!(!windowsDevice(n), "{n:?}");
        }
    }

    #[cfg(not(windows))]
    #[test]
    fn deviceNamesAllowedOffWindows() {
        for n in ["CON", "nul", "COM1", "LPT9"] {
            assert!(safeName(n), "{n}");
        }
        for n in DEVICES {
            assert!(deletableName(n), "{n:?}");
        }
    }

    #[cfg(windows)]
    #[test]
    fn windowsRejectsDevicesAndPathChars() {
        for n in DEVICES {
            assert!(!safeName(n), "{n:?}");
            assert!(!deletableName(n), "{n:?}");
        }
        for n in ["CONSOLE", "COM10", "NULL", "a"] {
            assert!(safeName(n), "{n}");
            assert!(deletableName(n), "{n}");
        }
        for n in ["a\\b", "C:a", "a:s"] {
            assert!(!deletableName(n), "{n:?}");
        }
        let d = TestDir::new();
        assert!(matches!(writeVault(&d.0, "nul", &vault(1), ""), Err(WriteError::BadName)));
        assert!(matches!(deleteVault(&d.0, "CON.x", ""), Err(WriteError::BadName)));
        assert!(names(&d.0).is_empty());
    }

    #[test]
    fn deleteDamagedChecksDigest() {
        let d = TestDir::new();
        fs::write(d.0.join("a.bin"), vault(1)).unwrap();
        fs::write(d.0.join("a.bin.damaged"), b"broken").unwrap();
        assert!(matches!(deleteDamaged(&d.0, "a", &digestHex(b"other")), Err(WriteError::Changed)));
        assert!(d.0.join("a.bin.damaged").exists());
        deleteDamaged(&d.0, "a", &digestHex(b"broken")).unwrap();
        assert_eq!(names(&d.0), ["a.bin"]);
        assert!(matches!(deleteDamaged(&d.0, "a", &digestHex(b"broken")), Err(WriteError::Changed)));
    }
}
