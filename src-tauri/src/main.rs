#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod game_startup;
mod native;
mod pipe;
mod runtime;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    io::{BufRead, BufReader, Read, Write},
    os::windows::process::CommandExt,
    process::{Child, ChildStdin, Command, Stdio},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Mutex,
    },
    time::Duration,
};
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

#[derive(Clone, Copy, Deserialize, Serialize)]
struct Rect {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}
impl Rect {
    fn valid(&self) -> bool {
        [self.x, self.y, self.width, self.height]
            .iter()
            .all(|v| v.is_finite() && v.abs() <= 100_000.0)
            && self.width > 0.0
            && self.height > 0.0
    }
    fn contains(&self, x: f64, y: f64) -> bool {
        x >= self.x && y >= self.y && x < self.x + self.width && y < self.y + self.height
    }
}
type Reply = tokio::sync::oneshot::Sender<Result<Value, String>>;
#[derive(Default)]
struct Backend {
    input: Mutex<Option<ChildStdin>>,
    child: Mutex<Option<Child>>,
    pending: Mutex<HashMap<u64, Reply>>,
    next: AtomicU64,
    ready: AtomicBool,
    active: Mutex<HashMap<String, bool>>,
    scale: Mutex<f64>,
    shortcuts: Mutex<HashMap<u32, String>>,
    regions: Mutex<Vec<Rect>>,
    drag: AtomicBool,
    ignored: AtomicBool,
    quitting: AtomicBool,
    root: Mutex<String>,
    user_data: Mutex<String>,
}
fn send(app: &tauri::AppHandle, value: Value) -> Result<(), String> {
    let state = app.state::<Backend>();
    let mut guard = state.input.lock().map_err(|_| "Bridge unavailable")?;
    let pipe = guard.as_mut().ok_or("Service unavailable")?;
    let mut bytes = serde_json::to_vec(&value).map_err(|e| e.to_string())?;
    bytes.push(b'\n');
    pipe.write_all(&bytes).map_err(|e| e.to_string())
}
fn window_event(app: &tauri::AppHandle, label: &str, event: &str) {
    let _ = send(
        app,
        json!({"kind":"window-event", "label":label, "event":event}),
    );
}
#[tauri::command]
async fn backend_ready(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Result<(), String> {
    if !matches!(window.label(), "overlay" | "settings") {
        return Err("Unknown window".into());
    }
    loop {
        {
            let state = app.state::<Backend>();
            if state.quitting.load(Ordering::Relaxed) {
                return Err("Service stopped".into());
            }
            if state.ready.load(Ordering::Relaxed)
                && *state
                    .active
                    .lock()
                    .map_err(|_| "Window unavailable")?
                    .get(window.label())
                    .unwrap_or(&false)
            {
                return Ok(());
            }
        }
        tokio::time::sleep(Duration::from_millis(25)).await;
    }
}
#[tauri::command]
fn renderer_ready(app: tauri::AppHandle, window: tauri::WebviewWindow) {
    window_event(&app, window.label(), "ready");
}
#[tauri::command]
async fn application_call(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    channel: String,
    args: Vec<Value>,
) -> Result<Value, String> {
    if !matches!(window.label(), "overlay" | "settings")
        || channel.len() > 128
        || args.len() > 8
        || serde_json::to_vec(&args).map_err(|e| e.to_string())?.len() > 512_000
    {
        return Err("Invalid application request".into());
    }
    let (id, receiver) = {
        let state = app.state::<Backend>();
        let mut pending = state.pending.lock().map_err(|_| "Service unavailable")?;
        if pending.len() >= 128 {
            return Err("Too many application requests".into());
        }
        let id = state.next.fetch_add(1, Ordering::Relaxed);
        let (sender, receiver) = tokio::sync::oneshot::channel();
        pending.insert(id, sender);
        (id, receiver)
    };
    if let Err(error) = send(
        &app,
        json!({"kind":"call", "id":id, "sender":window.label(), "channel":channel, "args":args}),
    ) {
        app.state::<Backend>().pending.lock().unwrap().remove(&id);
        return Err(error);
    }
    let result = tokio::time::timeout(Duration::from_secs(1900), receiver).await;
    app.state::<Backend>().pending.lock().unwrap().remove(&id);
    result
        .map_err(|_| "Application request timed out")?
        .map_err(|_| "Service disconnected")?
}
#[tauri::command]
fn interactive_regions(
    window: tauri::WebviewWindow,
    state: tauri::State<Backend>,
    regions: Vec<Rect>,
) -> Result<(), String> {
    if window.label() != "overlay" || regions.len() > 64 || regions.iter().any(|r| !r.valid()) {
        return Err("Invalid regions".into());
    }
    *state.regions.lock().map_err(|_| "Overlay unavailable")? = regions;
    Ok(())
}
#[tauri::command]
fn drag_capture(
    window: tauri::WebviewWindow,
    state: tauri::State<Backend>,
    active: bool,
) -> Result<(), String> {
    if window.label() != "overlay" {
        return Err("Overlay only".into());
    }
    state.drag.store(active, Ordering::Relaxed);
    Ok(())
}
fn shortcut(raw: &str) -> Result<tauri_plugin_global_shortcut::Shortcut, String> {
    raw.replace("CommandOrControl", "Control")
        .parse()
        .map_err(|e| format!("Invalid shortcut: {e}"))
}
fn number(args: &Value, key: &str) -> Result<f64, String> {
    args[key]
        .as_f64()
        .filter(|v| v.is_finite())
        .ok_or_else(|| format!("Invalid {key}"))
}
fn desktop(app: &tauri::AppHandle) -> Result<Value, String> {
    let window = app
        .get_webview_window("overlay")
        .ok_or("Overlay unavailable")?;
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    let game = native::game_geometry();
    let scale = game
        .as_ref()
        .and_then(|g| {
            monitors.iter().find(|m| {
                let p = m.position();
                let s = m.size();
                g.x as i64 >= p.x as i64
                    && g.y as i64 >= p.y as i64
                    && (g.x as i64) < p.x as i64 + s.width as i64
                    && (g.y as i64) < p.y as i64 + s.height as i64
            })
        })
        .or_else(|| monitors.first())
        .map(|m| m.scale_factor())
        .unwrap_or(1.0);
    *app.state::<Backend>()
        .scale
        .lock()
        .map_err(|_| "Display unavailable")? = scale;
    let displays: Vec<Value> = monitors.iter().map(|m| { let p = m.position(); let s = m.size(); let area = m.work_area();
        json!({"bounds":{"x":p.x,"y":p.y,"width":s.width,"height":s.height},"workArea":{"x":area.position.x,"y":area.position.y,"width":area.size.width,"height":area.size.height},"scaleFactor":m.scale_factor()})
    }).collect();
    let (x, y) = native::cursor().unwrap_or((0, 0));
    Ok(json!({"displays":displays,"cursor":{"x":x,"y":y},"scale":scale}))
}
fn window_operation(app: &tauri::AppHandle, args: &Value) -> Result<Value, String> {
    let label = args["label"].as_str().ok_or("Missing window")?;
    if !matches!(label, "settings" | "overlay") {
        return Err("Unknown window".into());
    }
    let window = app.get_webview_window(label).ok_or("Window unavailable")?;
    let action = args["action"].as_str().ok_or("Missing window operation")?;
    let owned = window
        .hwnd()
        .map(|h| h.0 as usize == native::foreground())
        .unwrap_or(false);
    let scale = if label == "overlay" {
        *app.state::<Backend>().scale.lock().unwrap()
    } else {
        window.scale_factor().map_err(|e| e.to_string())?
    };
    let flag = args["value"].as_bool().unwrap_or(false);
    match action {
        "configure" | "bounds" => {
            let bounds = &args["bounds"];
            let width = number(bounds, "width")?;
            let height = number(bounds, "height")?;
            let x = bounds["x"].as_f64();
            let y = bounds["y"].as_f64();
            if width <= 0.0
                || height <= 0.0
                || width > 100_000.0
                || height > 100_000.0
                || x.is_some_and(|v| !v.is_finite() || v.abs() > 100_000.0)
                || y.is_some_and(|v| !v.is_finite() || v.abs() > 100_000.0)
            {
                return Err("Invalid window bounds".into());
            }
            window
                .set_size(tauri::PhysicalSize::new(
                    (width * scale).round() as u32,
                    (height * scale).round() as u32,
                ))
                .map_err(|e| e.to_string())?;
            if let (Some(x), Some(y)) = (x, y) {
                window
                    .set_position(tauri::PhysicalPosition::new(
                        (x * scale).round() as i32,
                        (y * scale).round() as i32,
                    ))
                    .map_err(|e| e.to_string())?;
            }
            if action == "configure" {
                app.state::<Backend>()
                    .active
                    .lock()
                    .unwrap()
                    .insert(label.into(), true);
            }
        }
        "show" => {
            window.show().map_err(|e| e.to_string())?;
            if label == "settings" {
                window.set_focus().map_err(|e| e.to_string())?;
            }
        }
        "showInactive" => {
            window.set_focusable(false).map_err(|e| e.to_string())?;
            window.show().map_err(|e| e.to_string())?;
        }
        "hide" => {
            window.hide().map_err(|e| e.to_string())?;
            if label == "overlay" {
                app.state::<Backend>().drag.store(false, Ordering::Relaxed);
                if owned {
                    native::restore_game_focus();
                }
            }
        }
        "focus" => {
            window.set_focus().map_err(|e| e.to_string())?;
        }
        "blur" => {
            if owned && label == "overlay" {
                native::restore_game_focus();
            }
        }
        "restore" => {
            window.unminimize().map_err(|e| e.to_string())?;
        }
        "focusable" => {
            window.set_focusable(flag).map_err(|e| e.to_string())?;
            if !flag && owned && label == "overlay" {
                native::restore_game_focus();
            }
        }
        "ignore" => {
            if label == "overlay" {
                app.state::<Backend>()
                    .ignored
                    .store(flag, Ordering::Relaxed);
            }
            window
                .set_ignore_cursor_events(flag)
                .map_err(|e| e.to_string())?;
        }
        "top" => {
            window.set_always_on_top(flag).map_err(|e| e.to_string())?;
        }
        "load" | "state" => {}
        _ => return Err("Unknown window operation".into()),
    }
    let p = window.inner_position().map_err(|e| e.to_string())?;
    let s = window.inner_size().map_err(|e| e.to_string())?;
    Ok(
        json!({"bounds":{"x":p.x as f64/scale,"y":p.y as f64/scale,"width":s.width as f64/scale,"height":s.height as f64/scale},"visible":window.is_visible().unwrap_or(false),"focused":window.is_focused().unwrap_or(false),"minimized":window.is_minimized().unwrap_or(false)}),
    )
}
fn dispatch(app: &tauri::AppHandle, request: Value) -> Result<Value, String> {
    let op = request["op"].as_str().ok_or("Missing operation")?;
    let args = &request["args"];
    match op {
        "bootstrap" => Ok(
            json!({"userData":*app.state::<Backend>().user_data.lock().unwrap(),"documents":app.path().document_dir().ok(),"appRoot":*app.state::<Backend>().root.lock().unwrap(),"locale":native::locale(),"packaged":!cfg!(debug_assertions)}),
        ),
        "desktop" => desktop(app),
        "window" => window_operation(app, args),
        "emit" => {
            let label = args["label"].as_str().ok_or("Missing window")?;
            if !matches!(label, "settings" | "overlay") {
                return Err("Unknown window".into());
            }
            app.emit_to(
                label,
                "application-message",
                json!({"channel":args["channel"],"payload":args["payload"]}),
            )
            .map_err(|e| e.to_string())?;
            Ok(Value::Null)
        }
        "shortcut-register" => {
            let raw = args["accelerator"].as_str().ok_or("Missing shortcut")?;
            let key = shortcut(raw)?;
            if app.global_shortcut().is_registered(key) {
                return Ok(json!(false));
            }
            let id = key.id();
            let registered = app.global_shortcut().register(key).is_ok();
            if registered {
                app.state::<Backend>()
                    .shortcuts
                    .lock()
                    .unwrap()
                    .insert(id, raw.into());
            }
            Ok(json!(registered))
        }
        "shortcut-unregister" => {
            let key = shortcut(args["accelerator"].as_str().ok_or("Missing shortcut")?)?;
            app.global_shortcut()
                .unregister(key)
                .map_err(|e| e.to_string())?;
            app.state::<Backend>()
                .shortcuts
                .lock()
                .unwrap()
                .remove(&key.id());
            Ok(Value::Null)
        }
        "shortcuts-clear" => {
            app.global_shortcut()
                .unregister_all()
                .map_err(|e| e.to_string())?;
            app.state::<Backend>().shortcuts.lock().unwrap().clear();
            Ok(Value::Null)
        }
        "tray-language" => {
            use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
            let settings = args["settings"]
                .as_str()
                .filter(|v| v.len() <= 64)
                .ok_or("Invalid tray text")?;
            let quit = args["quit"]
                .as_str()
                .filter(|v| v.len() <= 64)
                .ok_or("Invalid tray text")?;
            let settings = MenuItem::with_id(app, "settings", settings, true, None::<&str>)
                .map_err(|e| e.to_string())?;
            let quit = MenuItem::with_id(app, "quit", quit, true, None::<&str>)
                .map_err(|e| e.to_string())?;
            let separator = PredefinedMenuItem::separator(app).map_err(|e| e.to_string())?;
            let menu = Menu::with_items(app, &[&settings, &separator, &quit])
                .map_err(|e| e.to_string())?;
            app.tray_by_id("main")
                .ok_or("Tray unavailable")?
                .set_menu(Some(menu))
                .map_err(|e| e.to_string())?;
            Ok(Value::Null)
        }
        "pick-directory" => {
            let id = args["id"].as_u64().ok_or("Invalid dialog id")?;
            let default_path = args["defaultPath"].as_str().filter(|v| v.len() < 32000 && !v.contains('\0')).map(str::to_owned);
            let title = args["title"].as_str().filter(|v| v.len() < 500 && !v.contains('\0')).map(str::to_owned);
            let owner = app
                .get_webview_window("settings")
                .and_then(|w| w.hwnd().ok())
                .map(|h| h.0 as usize)
                .unwrap_or(0);
            let handle = app.clone();
            std::thread::spawn(move || {
                let path = native::pick_directory(owner, default_path.as_deref(), title.as_deref());
                let _ = send(&handle, json!({"kind":"dialog-answer","id":id,"path":path}));
            });
            Ok(Value::Null)
        }
        "support" => {
            if !matches!(
                args["url"].as_str(),
                Some(
                    "https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2"
                        | "https://github.com/KenSnyderCode/Path-of-Filter"
                        | "https://discord.gg/9kdv7sntmn"
                        | "https://github.com/Nicolayka/Exile-Compass/releases/latest"
                )
            ) {
                return Err("Unknown support URL".into());
            }
            native::open_external(args["url"].as_str().ok_or("Missing URL")?)?;
            Ok(Value::Null)
        }
        _ => Err("Unknown native operation".into()),
    }
}
fn start_backend(app: &tauri::AppHandle) -> Result<(), String> {
    let user_data = app
        .path()
        .data_dir()
        .map_err(|e| e.to_string())?
        .join("ExileCompass");
    let root = runtime::install(&user_data)?;
    *app.state::<Backend>().user_data.lock().unwrap() = user_data.to_string_lossy().into();
    *app.state::<Backend>().root.lock().unwrap() = if cfg!(debug_assertions) {
        std::env::var("MR_APP_ROOT").map_err(|_| "Missing development app root")?
    } else {
        root.to_string_lossy().into()
    };
    let (pipe_name, pipe) = pipe::create()?;
    let node = if cfg!(debug_assertions) {
        std::path::PathBuf::from(
            std::env::var("MR_NODE_EXE").map_err(|_| "Missing development Node")?,
        )
    } else {
        root.join("node.exe")
    };
    let mut command = Command::new(node);
    command
        .arg(root.join("service.cjs"))
        .current_dir(&root)
        .env("MR_NATIVE_PIPE", pipe_name)
        .env(
            "PORTABLE_EXECUTABLE_FILE",
            std::env::current_exe().map_err(|e| e.to_string())?,
        )
        .env_remove("NODE_OPTIONS")
        .env_remove("NODE_PATH")
        .env_remove("ELECTRON_RUN_AS_NODE")
        .env_remove("MR_SMOKE")
        .env_remove("MR_SMOKE_PRICE")
        .creation_flags(0x08000000)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = command.spawn().map_err(|e| e.to_string())?;
    let pid = child.id();
    let stdout = child.stdout.take().ok_or("Missing service output")?;
    let stderr = child.stderr.take().ok_or("Missing service errors")?;
    *app.state::<Backend>().input.lock().unwrap() = child.stdin.take();
    *app.state::<Backend>().child.lock().unwrap() = Some(child);
    let handle = app.clone();
    std::thread::spawn(move || {
        let _ = pipe::serve(pipe, pid, |request| dispatch(&handle, request));
    });
    let handle = app.clone();
    std::thread::spawn(move || {
        let mut reader = BufReader::new(stdout);
        loop {
            let line = match read_service_line(&mut reader) {
                Ok(Some(line)) => line,
                _ => break,
            };
            let Ok(value) = serde_json::from_slice::<Value>(&line) else {
                continue;
            };
            match value["kind"].as_str() {
                Some("controller-ready") => handle
                    .state::<Backend>()
                    .ready
                    .store(true, Ordering::Relaxed),
                Some("answer") => {
                    if let Some(id) = value["id"].as_u64() {
                        if let Some(sender) = handle
                            .state::<Backend>()
                            .pending
                            .lock()
                            .unwrap()
                            .remove(&id)
                        {
                            let result = match value["error"].as_str() {
                                Some(e) => Err(e.into()),
                                None => Ok(value["result"].clone()),
                            };
                            let _ = sender.send(result);
                        }
                    }
                }
                Some("exit") => {
                    handle
                        .state::<Backend>()
                        .quitting
                        .store(true, Ordering::Relaxed);
                    handle.exit(0);
                    return;
                }
                _ => {}
            }
        }
        handle
            .state::<Backend>()
            .quitting
            .store(true, Ordering::Relaxed);
        for (_, pending) in handle.state::<Backend>().pending.lock().unwrap().drain() {
            let _ = pending.send(Err("Application service stopped".into()));
        }
        // A dead backend must not leave an invisible overlay/tray running.
        handle.exit(1);
    });
    // Error output is bounded and kept local; personal game data is never bundled.
    std::thread::spawn(move || {
        use std::io::Read;
        let mut reader = stderr;
        let mut sink = [0; 4096];
        let mut recent = Vec::new();
        loop {
            let count = reader.read(&mut sink).unwrap_or(0);
            if count == 0 {
                break;
            }
            recent.extend_from_slice(&sink[..count]);
            if recent.len() > 65536 {
                recent.drain(..recent.len() - 65536);
            }
            let profile = std::fs::read(user_data.join("game-storage.json"))
                .ok()
                .and_then(|bytes| serde_json::from_slice::<Value>(&bytes).ok())
                .and_then(|value| value["installDir"].as_str().map(std::path::PathBuf::from))
                .filter(|dir| dir.is_absolute())
                .and_then(|dir| [dir.join("ExileCompass"), dir.join("MarketRitual")].into_iter().find(|profile| profile.is_dir()));
            let write_log = |directory: &std::path::Path| {
                let logs = directory.join("logs");
                std::fs::create_dir_all(&logs)?;
                std::fs::write(logs.join("tauri-service.log"), &recent)
            };
            if !profile.as_deref().is_some_and(|directory| write_log(directory).is_ok()) {
                let _ = write_log(&user_data);
            }
        }
    });
    Ok(())
}
// Screenshot answers can exceed 4 MB; retain a bounded 8 MB frame limit.
fn read_service_line<R: BufRead>(reader: &mut R) -> Result<Option<Vec<u8>>, String> {
    let mut line = Vec::new();
    let count = Read::by_ref(reader).take(8_000_001).read_until(b'\n', &mut line).map_err(|e| e.to_string())?;
    if count == 0 { return Ok(None); }
    if line.len() > 8_000_000 || !line.ends_with(b"\n") { return Err("Service frame exceeds limit or is incomplete".into()); }
    Ok(Some(line))
}
fn main() {
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--watch-game")) {
        let skip_current_game =
            std::env::args_os().nth(2).as_deref() == Some(std::ffi::OsStr::new("--from-app"));
        game_startup::watch_game(skip_current_game);
        return;
    }
    if !pipe::single_instance() {
        return;
    }
    tauri::Builder::default()
        .manage(Backend {
            scale: Mutex::new(1.0),
            ..Default::default()
        })
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        if let Some(raw) = app
                            .state::<Backend>()
                            .shortcuts
                            .lock()
                            .unwrap()
                            .get(&shortcut.id())
                        {
                            let _ = send(app, json!({"kind":"shortcut","accelerator":raw}));
                        }
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            backend_ready,
            renderer_ready,
            application_call,
            interactive_regions,
            drag_capture
        ])
        .on_window_event(|window, event| {
            let app = window.app_handle();
            match event {
                tauri::WindowEvent::CloseRequested { api, .. } => {
                    api.prevent_close();
                    let _ = window.hide();
                    if window.label() == "settings" {
                        app.state::<Backend>()
                            .active
                            .lock()
                            .unwrap()
                            .insert("settings".into(), false);
                        window_event(app, "settings", "closed");
                        if let Some(webview) = app.get_webview_window("settings") {
                            let _ = webview.eval("window.location.reload()");
                        }
                    } else {
                        window_event(app, window.label(), "close");
                    }
                }
                tauri::WindowEvent::Focused(focused) => {
                    if !focused {
                        app.state::<Backend>().drag.store(false, Ordering::Relaxed);
                    }
                    window_event(app, window.label(), if *focused { "focus" } else { "blur" });
                }
                _ => {}
            }
        })
        .setup(|app| {
            if let Some(window) = app.get_webview_window("settings") {
                window.set_title(&format!("Exile Compass | v. {}", app.package_info().version))?;
            }
            use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
            use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
            let settings = MenuItem::with_id(app, "settings", "Параметры", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Выйти", true, None::<&str>)?;
            let separator = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(app, &[&settings, &separator, &quit])?;
            TrayIconBuilder::with_id("main")
                .icon(
                    app.default_window_icon()
                        .ok_or("Missing application icon")?
                        .clone(),
                )
                .tooltip("Exile Compass")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| {
                    let _ = send(app, json!({"kind":"tray","action":event.id().as_ref()}));
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::DoubleClick {
                        button: MouseButton::Left,
                        ..
                    } = event
                    {
                        let _ = send(
                            tray.app_handle(),
                            json!({"kind":"tray","action":"double-click"}),
                        );
                    } else if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                    }
                })
                .build(app)?;
            start_backend(app.handle()).map_err(std::io::Error::other)?;
            let handle = app.handle().clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(Duration::from_millis(25));
                let state = handle.state::<Backend>();
                if state.quitting.load(Ordering::Relaxed) {
                    break;
                }
                let Some(window) = handle.get_webview_window("overlay") else {
                    break;
                };
                if !window.is_visible().unwrap_or(false) {
                    continue;
                }
                let scale = window.scale_factor().unwrap_or(1.0);
                let hit = match (native::cursor(), window.inner_position()) {
                    (Some((x, y)), Ok(origin)) => state.regions.lock().unwrap().iter().any(|r| {
                        r.contains((x - origin.x) as f64 / scale, (y - origin.y) as f64 / scale)
                    }),
                    _ => false,
                };
                let ignore = !(hit || state.drag.load(Ordering::Relaxed));
                if ignore != state.ignored.swap(ignore, Ordering::Relaxed) {
                    let _ = window.set_ignore_cursor_events(ignore);
                }
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Could not build Exile Compass")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                let state = app.state::<Backend>();
                state.quitting.store(true, Ordering::Relaxed);
                let _ = send(app, json!({"kind":"shutdown"}));
                let child = state.child.lock().unwrap().take();
                if let Some(mut child) = child {
                    for _ in 0..20 {
                        if child.try_wait().ok().flatten().is_some() {
                            return;
                        }
                        std::thread::sleep(Duration::from_millis(25));
                    }
                    let _ = child.kill();
                    let _ = child.wait();
                }
            }
        });
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn screenshot_response_above_four_megabytes_is_supported() {
        let answer=json!({"kind":"answer","result":"A".repeat(4_500_000)}).to_string()+"\n";
        let mut reader=std::io::Cursor::new(answer.as_bytes());
        let line=read_service_line(&mut reader).unwrap().unwrap();
        let value:Value=serde_json::from_slice(&line).unwrap();
        assert_eq!(value["result"].as_str().unwrap().len(),4_500_000);
        assert!(read_service_line(&mut reader).unwrap().is_none());
    }
    #[test]
    fn oversized_service_frames_remain_rejected() {
        let mut reader=std::io::Cursor::new(vec![b'A';8_000_001]);
        assert!(read_service_line(&mut reader).is_err());
    }

    #[test]
    fn hit_regions_are_bounded() {
        assert!(Rect {
            x: 0.,
            y: 0.,
            width: 100.,
            height: 100.
        }
        .contains(99., 99.));
        assert!(!Rect {
            x: 0.,
            y: 0.,
            width: 100.,
            height: 100.
        }
        .contains(100., 50.));
        assert!(!Rect {
            x: 0.,
            y: 0.,
            width: f64::NAN,
            height: 1.
        }
        .valid());
    }
    #[test]
    fn accelerators_are_normalized() {
        assert!(shortcut("CommandOrControl+Shift+F11").is_ok());
        assert!(shortcut("arbitrary-invalid-key").is_err());
    }
}
