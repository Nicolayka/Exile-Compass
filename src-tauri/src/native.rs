use serde::Serialize;
use std::{ffi::c_void, ptr::null};

#[repr(C)]
struct BrowseInfo {
    owner: *mut c_void,
    root: *const c_void,
    display: *mut u16,
    title: *const u16,
    flags: u32,
    callback: *const c_void,
    param: isize,
    image: i32,
}
#[link(name = "shell32")]
extern "system" {
    fn SHBrowseForFolderW(info: *mut BrowseInfo) -> *mut c_void;
    fn SHGetPathFromIDListW(item: *const c_void, path: *mut u16) -> i32;
    fn ShellExecuteW(
        owner: *mut c_void,
        operation: *const u16,
        file: *const u16,
        params: *const u16,
        directory: *const u16,
        show: i32,
    ) -> isize;
}
#[link(name = "ole32")]
extern "system" {
    fn CoInitializeEx(reserved: *mut c_void, mode: u32) -> i32;
    fn CoUninitialize();
    fn CoTaskMemFree(memory: *mut c_void);
}
#[link(name = "kernel32")]
extern "system" {
    fn GetUserDefaultLocaleName(buffer: *mut u16, count: i32) -> i32;
}
pub fn locale() -> String {
    let mut buffer = [0u16; 85];
    let length = unsafe { GetUserDefaultLocaleName(buffer.as_mut_ptr(), buffer.len() as i32) };
    if length <= 1 {
        "en-US".into()
    } else {
        String::from_utf16_lossy(&buffer[..length as usize - 1])
    }
}
#[link(name = "user32")]
extern "system" {
    fn SendMessageW(window: *mut c_void, message: u32, wparam: usize, lparam: isize) -> isize;
}
unsafe extern "system" fn browse_initialized(window: *mut c_void, message: u32, _value: isize, initial: isize) -> i32 {
    if message == 1 && initial != 0 {
        // BFFM_INITIALIZED -> BFFM_SETSELECTIONW, with a UTF-16 filesystem path.
        SendMessageW(window, 0x467, 1, initial);
    }
    0
}
pub fn pick_directory(owner: usize, default_path: Option<&str>, dialog_title: Option<&str>) -> Option<String> {
    unsafe {
        if CoInitializeEx(std::ptr::null_mut(), 2) < 0 {
            return None;
        }
        let mut display = [0u16; 260];
        let mut path = [0u16; 260];
        let title: Vec<u16> = dialog_title.unwrap_or("Папка Path of Exile 2").encode_utf16().chain(Some(0)).collect();
        let initial: Vec<u16> = default_path.unwrap_or("").encode_utf16().chain(Some(0)).collect();
        let mut info = BrowseInfo {
            owner: owner as *mut c_void,
            root: null(),
            display: display.as_mut_ptr(),
            title: title.as_ptr(),
            flags: 0x41,
            callback: browse_initialized as *const c_void,
            param: if default_path.is_some() { initial.as_ptr() as isize } else { 0 },
            image: 0,
        };
        let item = SHBrowseForFolderW(&mut info);
        let result = if !item.is_null() && SHGetPathFromIDListW(item, path.as_mut_ptr()) != 0 {
            let length = path.iter().position(|v| *v == 0).unwrap_or(path.len());
            Some(String::from_utf16_lossy(&path[..length]))
        } else {
            None
        };
        if !item.is_null() {
            CoTaskMemFree(item);
        }
        CoUninitialize();
        result
    }
}
pub fn open_external(address: &str) -> Result<(), String> {
    if !matches!(
        address,
        "https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2"
                        | "https://github.com/KenSnyderCode/Path-of-Filter"
            | "https://discord.gg/9kdv7sntmn"
            | "https://github.com/Nicolayka/Exile-Compass/releases/latest"
    ) {
        return Err("Unsupported URL".into());
    }

    let operation: Vec<u16> = "open\0".encode_utf16().collect();
    let url: Vec<u16> = address.encode_utf16().chain(Some(0)).collect();
    if unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            operation.as_ptr(),
            url.as_ptr(),
            null(),
            null(),
            1,
        )
    } > 32
    {
        Ok(())
    } else {
        Err("Could not open support link".into())
    }
}

#[repr(C)]
#[derive(Default)]
struct Rect {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}
#[repr(C)]
#[derive(Default)]
struct Point {
    x: i32,
    y: i32,
}
#[link(name = "user32")]
extern "system" {
    fn FindWindowW(class: *const u16, title: *const u16) -> *mut c_void;
    fn IsWindowVisible(hwnd: *mut c_void) -> i32;
    fn IsIconic(hwnd: *mut c_void) -> i32;
    fn GetClientRect(hwnd: *mut c_void, rect: *mut Rect) -> i32;
    fn ClientToScreen(hwnd: *mut c_void, point: *mut Point) -> i32;
    fn GetForegroundWindow() -> *mut c_void;
    fn GetWindowThreadProcessId(hwnd: *mut c_void, pid: *mut u32) -> u32;
    fn GetCursorPos(point: *mut Point) -> i32;
    fn SetForegroundWindow(hwnd: *mut c_void) -> i32;
}
#[link(name = "kernel32")]
extern "system" {
    fn OpenProcess(access: u32, inherit: i32, pid: u32) -> *mut c_void;
    fn QueryFullProcessImageNameW(
        process: *mut c_void,
        flags: u32,
        name: *mut u16,
        size: *mut u32,
    ) -> i32;
    fn CloseHandle(handle: *mut c_void) -> i32;
}

#[derive(Clone, Debug, Serialize)]
pub struct GameGeometry {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub foreground: bool,
    #[serde(skip)]
    pub handle: usize,
}

pub fn foreground() -> usize {
    unsafe { GetForegroundWindow() as usize }
}
pub fn game_geometry() -> Option<GameGeometry> {
    let title: Vec<u16> = "Path of Exile 2\0".encode_utf16().collect();
    unsafe {
        let hwnd = FindWindowW(null(), title.as_ptr());
        if hwnd.is_null() || IsWindowVisible(hwnd) == 0 || IsIconic(hwnd) != 0 {
            return None;
        }
        let mut pid = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        let process = OpenProcess(0x1000, 0, pid);
        if process.is_null() {
            return None;
        }
        let mut name = vec![0u16; 32768];
        let mut size = name.len() as u32;
        let valid = QueryFullProcessImageNameW(process, 0, name.as_mut_ptr(), &mut size) != 0;
        CloseHandle(process);
        if !valid {
            return None;
        }
        let path = String::from_utf16_lossy(&name[..size as usize]).to_ascii_lowercase();
        let file = path.rsplit('\\').next().unwrap_or("");
        if !file.starts_with("pathofexile") || !file.ends_with(".exe") {
            return None;
        }
        let mut rect = Rect::default();
        let mut point = Point::default();
        if GetClientRect(hwnd, &mut rect) == 0
            || ClientToScreen(hwnd, &mut point) == 0
            || rect.right <= rect.left
            || rect.bottom <= rect.top
        {
            return None;
        }
        Some(GameGeometry {
            x: point.x,
            y: point.y,
            width: (rect.right - rect.left) as u32,
            height: (rect.bottom - rect.top) as u32,
            foreground: GetForegroundWindow() == hwnd,
            handle: hwnd as usize,
        })
    }
}
pub fn cursor() -> Option<(i32, i32)> {
    let mut point = Point::default();
    if unsafe { GetCursorPos(&mut point) } != 0 {
        Some((point.x, point.y))
    } else {
        None
    }
}
pub fn restore_game_focus() {
    if let Some(game) = game_geometry() {
        unsafe {
            SetForegroundWindow(game.handle as *mut c_void);
        }
    }
}
