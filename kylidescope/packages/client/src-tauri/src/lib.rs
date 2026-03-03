use std::sync::Mutex;
use tauri::{Emitter, Manager};
use tauri_plugin_shell::ShellExt;

struct ServerState {
    child: Option<tauri_plugin_shell::process::CommandChild>,
}

#[tauri::command]
async fn start_server(app: tauri::AppHandle) -> Result<String, String> {
    // Don't start if already running
    {
        let state = app.state::<Mutex<ServerState>>();
        let guard = state.lock().map_err(|e| e.to_string())?;
        if guard.child.is_some() {
            return Ok("Server already running".into());
        }
    }

    // In dev mode, the server runs separately via `npm run dev:server`
    if cfg!(debug_assertions) {
        log::info!("Dev mode: expecting server to be running on port 3001");
        return Ok("Dev mode: server managed externally".into());
    }

    let resource_dir = app.path().resource_dir().map_err(|e| e.to_string())?;
    let server_script = resource_dir.join("dist").join("index.js");

    if !server_script.exists() {
        return Err(format!(
            "Server bundle not found at: {}",
            server_script.display()
        ));
    }

    log::info!("Starting server sidecar: {:?}", server_script);

    let (mut rx, child) = app
        .shell()
        .sidecar("node")
        .map_err(|e| format!("Sidecar error: {}", e))?
        .args([server_script.to_string_lossy().to_string()])
        .spawn()
        .map_err(|e| format!("Spawn error: {}", e))?;

    // Store handle for cleanup
    {
        let state = app.state::<Mutex<ServerState>>();
        let mut guard = state.lock().map_err(|e| e.to_string())?;
        guard.child = Some(child);
    }

    // Forward server stdout/stderr to Tauri logs
    let app_handle = app.clone();
    tauri::async_runtime::spawn(async move {
        use tauri_plugin_shell::process::CommandEvent;
        while let Some(event) = rx.recv().await {
            match event {
                CommandEvent::Stdout(line) => {
                    let text = String::from_utf8_lossy(&line);
                    log::info!("[server] {}", text.trim());
                    let _ = app_handle.emit("server-log", text.to_string());
                }
                CommandEvent::Stderr(line) => {
                    let text = String::from_utf8_lossy(&line);
                    log::warn!("[server] {}", text.trim());
                    let _ = app_handle.emit("server-log", text.to_string());
                }
                CommandEvent::Terminated(payload) => {
                    log::info!("[server] process exited: {:?}", payload);
                    let _ = app_handle.emit("server-exit", format!("{:?}", payload));
                    break;
                }
                CommandEvent::Error(err) => {
                    log::error!("[server] error: {}", err);
                    let _ = app_handle.emit("server-error", err);
                    break;
                }
                _ => {}
            }
        }
    });

    Ok("Server started on port 3001".into())
}

#[tauri::command]
async fn stop_server(app: tauri::AppHandle) -> Result<String, String> {
    let state = app.state::<Mutex<ServerState>>();
    let mut guard = state.lock().map_err(|e| e.to_string())?;
    if let Some(child) = guard.child.take() {
        child.kill().map_err(|e| e.to_string())?;
        Ok("Server stopped".into())
    } else {
        Ok("Server was not running".into())
    }
}

#[tauri::command]
fn server_status(app: tauri::AppHandle) -> String {
    let state = app.state::<Mutex<ServerState>>();
    let guard = state.lock().unwrap();
    if guard.child.is_some() {
        "running".into()
    } else if cfg!(debug_assertions) {
        "dev-external".into()
    } else {
        "stopped".into()
    }
}

fn kill_server(app: &tauri::AppHandle) {
    let state: tauri::State<'_, Mutex<ServerState>> = app.state();
    if let Ok(mut guard) = state.lock() {
        if let Some(child) = guard.child.take() {
            log::info!("Shutting down server sidecar...");
            let _ = child.kill();
        }
    };
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .manage(Mutex::new(ServerState { child: None }))
        .invoke_handler(tauri::generate_handler![
            start_server,
            stop_server,
            server_status
        ])
        .setup(|app| {
            // Auto-start server in production
            if !cfg!(debug_assertions) {
                let handle = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    match start_server(handle).await {
                        Ok(msg) => log::info!("Server: {}", msg),
                        Err(e) => log::error!("Server start failed: {}", e),
                    }
                });
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                kill_server(window.app_handle());
            }
        })
        .run(tauri::generate_context!())
        .expect("error running KYLIDESCOPE");
}
