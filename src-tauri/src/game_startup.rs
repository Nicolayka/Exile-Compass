use serde::Deserialize;
use std::{
    ffi::c_void,
    os::windows::process::CommandExt,
    path::PathBuf,
    process::{Command, Stdio},
    time::Duration,
};

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
type Handle = *mut c_void;

#[link(name = "user32")]
extern "system" {
    fn FindWindowW(class_name: *const u16, title: *const u16) -> Handle;
    fn IsWindowVisible(window: Handle) -> i32;
    fn GetWindowThreadProcessId(window: Handle, pid: *mut u32) -> u32;
}

#[link(name = "kernel32")]
extern "system" {
    fn CreateMutexW(attributes: *const c_void, initial_owner: i32, name: *const u16) -> Handle;
    fn WaitForSingleObject(handle: Handle, milliseconds: u32) -> u32;
    fn CloseHandle(handle: Handle) -> i32;
    fn ReleaseMutex(handle: Handle) -> i32;
    fn OpenProcess(access: u32, inherit: i32, pid: u32) -> Handle;
    fn QueryFullProcessImageNameW(
        process: Handle,
        flags: u32,
        buffer: *mut u16,
        size: *mut u32,
    ) -> i32;
}

struct WatcherLock(Handle);
impl Drop for WatcherLock {
    fn drop(&mut self) {
        unsafe {
            ReleaseMutex(self.0);
            CloseHandle(self.0);
        }
    }
}

fn watcher_lock() -> Option<WatcherLock> {
    let name: Vec<_> = "Local\\MarketRitual.GameLauncher\0"
        .encode_utf16()
        .collect();
    unsafe {
        let handle = CreateMutexW(std::ptr::null(), 0, name.as_ptr());
        if handle.is_null() {
            return None;
        }
        if matches!(WaitForSingleObject(handle, 0), 0 | 0x80) {
            Some(WatcherLock(handle))
        } else {
            CloseHandle(handle);
            None
        }
    }
}

fn game_process(title: &[u16]) -> Option<u32> {
    let mut pid = 0;
    let mut image = vec![0u16; 32_768];
    let mut size = image.len() as u32;
    unsafe {
        let window = FindWindowW(std::ptr::null(), title.as_ptr());
        if window.is_null() || IsWindowVisible(window) == 0 {
            return None;
        }
        GetWindowThreadProcessId(window, &mut pid);
        let process = OpenProcess(0x1000, 0, pid);
        if process.is_null() {
            return None;
        }
        let found = QueryFullProcessImageNameW(process, 0, image.as_mut_ptr(), &mut size);
        CloseHandle(process);
        if found == 0 {
            return None;
        }
    }
    let image = String::from_utf16_lossy(&image[..size as usize]);
    let name = image.rsplit('\\').next()?.to_ascii_lowercase();
    (name.starts_with("pathofexile") && name.ends_with(".exe")).then_some(pid)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WatcherSettings {
    enabled: bool,
    exe_path: PathBuf,
}

pub fn watch_game(skip_current_game: bool) {
    let Some(_lock) = watcher_lock() else { return };
    let Some(app_data) = std::env::var_os("APPDATA") else {
        return;
    };
    let config_file = PathBuf::from(&app_data).join("ExileCompass/startup/game-launcher.json");
    let legacy_config = PathBuf::from(app_data).join("MarketRitual/startup/game-launcher.json");
    let title: Vec<_> = "Path of Exile 2\0".encode_utf16().collect();
    let mut started_pid = if skip_current_game {
        game_process(&title)
    } else {
        None
    };
    loop {
        let Ok(raw) = std::fs::read(if config_file.exists() { &config_file } else { &legacy_config }) else {
            return;
        };
        let Ok(settings) = serde_json::from_slice::<WatcherSettings>(&raw) else {
            return;
        };
        if !settings.enabled {
            return;
        }
        if let Some(pid) = game_process(&title) {
            if started_pid != Some(pid)
                && settings.exe_path.is_absolute()
                && settings.exe_path.is_file()
            {
                let mut launch = Command::new(&settings.exe_path);
                if let Some(directory) = settings.exe_path.parent() {
                    launch.current_dir(directory);
                }
                if launch
                    .creation_flags(CREATE_NO_WINDOW)
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn()
                    .is_ok()
                {
                    started_pid = Some(pid);
                }
            }
        }
        std::thread::sleep(Duration::from_secs(2));
    }
}
