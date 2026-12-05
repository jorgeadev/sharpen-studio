//! Sharpen Studio's Tauri backend.
//!
//! The UI (renderer/lib/api/tauri.ts) can only call the commands registered
//! below; it has no shell or file-system access of its own. The engine runs as
//! a sidecar spawned from Rust, and progress streams back over a Channel.
//!
//! Local images reach the page through the asset protocol, whose scope starts
//! empty: only files the user picked or dropped, and the outputs, are allowed.

mod engine;

use engine::{friendly_error, parse_percent, ImageRequest};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Instant;
use tauri::ipc::Channel;
use tauri::{AppHandle, DragDropEvent, Emitter, Manager, State, WindowEvent};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

/// Everything the page hears about a job, in order.
#[derive(Clone, Serialize)]
// rename_all only renames the variants; the fields need rename_all_fields.
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum JobEvent {
    Started { pid: u32 },
    Progress { percent: f32 },
    Stage { name: String },
    Log { line: String },
    Done { output: String, elapsed_ms: u128 },
    Cancelled,
    Failed { message: String },
}

/// The one engine job that may run at a time (one GPU job).
#[derive(Default)]
struct Job {
    child: Mutex<Option<CommandChild>>,
    cancelled: AtomicBool,
}

fn models_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().resource_dir().map_err(|e| e.to_string())?.join("models");
    Ok(dunce::simplified(&dir).to_path_buf())
}

/// Lets the page show this file (or folder) through the asset protocol.
fn allow(app: &AppHandle, path: &Path) {
    let scope = app.asset_protocol_scope();
    let _ = if path.is_dir() {
        scope.allow_directory(path, false)
    } else {
        scope.allow_file(path)
    };
}

fn picked(app: &AppHandle, path: Option<tauri_plugin_dialog::FilePath>) -> Option<String> {
    let path = path?.into_path().ok()?;
    let path = dunce::simplified(&path).to_path_buf();
    allow(app, &path);
    Some(path.to_string_lossy().into_owned())
}

#[tauri::command]
async fn select_image(app: AppHandle) -> Option<String> {
    let file = app
        .dialog()
        .file()
        .set_title("Select an image")
        .add_filter("Images", &["png", "jpg", "jpeg", "jfif", "webp"])
        .blocking_pick_file();
    picked(&app, file)
}

#[tauri::command]
async fn select_folder(app: AppHandle) -> Option<String> {
    let folder = app.dialog().file().set_title("Select a folder").blocking_pick_folder();
    picked(&app, folder)
}

#[tauri::command]
fn open_folder(app: AppHandle, path: String) -> Result<(), String> {
    let path = dunce::simplified(Path::new(&path)).to_path_buf();
    if !path.is_dir() {
        return Err("That folder no longer exists.".into());
    }
    app.opener().open_path(path.to_string_lossy(), None::<&str>).map_err(|e| e.to_string())
}

/// Opens a web link in the user's browser. Only http(s).
#[tauri::command]
fn open_url(app: AppHandle, url: String) -> Result<(), String> {
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return Err("Only web links can be opened.".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[tauri::command]
fn system_info() -> serde_json::Value {
    serde_json::json!({
        "platform": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "cpuCount": std::thread::available_parallelism().map(|n| n.get()).unwrap_or(0),
        "shell": "tauri",
    })
}

#[tauri::command]
async fn upscale_image(
    app: AppHandle,
    job: State<'_, Job>,
    request: ImageRequest,
    on_event: Channel<JobEvent>,
) -> Result<(), String> {
    let models = models_dir(&app)?;
    request.validate(&models)?;
    request.check_output_length()?;
    let output = request.output_file();

    // Same as the Electron build: an existing result is reused unless the
    // user asked to overwrite it.
    if output.is_file() && !request.overwrite {
        allow(&app, &output);
        let _ = on_event.send(JobEvent::Log { line: format!("Already upscaled: {}", output.display()) });
        let _ = on_event.send(JobEvent::Done { output: output.to_string_lossy().into_owned(), elapsed_ms: 0 });
        return Ok(());
    }

    let args = request.engine_args(&models);
    // Holding the lock across the check and the spawn keeps it one job at a
    // time. The block ends before the first await (the guard is not Send).
    let mut rx = {
        let mut slot = job.child.lock().unwrap();
        if slot.is_some() {
            return Err("An upscale is already running. Wait for it or stop it first.".into());
        }
        // A leftover file would make a failed run look successful.
        let _ = std::fs::remove_file(&output);
        let (rx, child) = app
            .shell()
            .sidecar("upscayl-bin")
            .map_err(|e| e.to_string())?
            .args(&args)
            .spawn()
            .map_err(|e| format!("Could not start the engine: {e}"))?;
        let _ = on_event.send(JobEvent::Started { pid: child.pid() });
        let _ = on_event.send(JobEvent::Log { line: format!("Engine arguments: {}", args.join(" ")) });
        job.cancelled.store(false, Ordering::SeqCst);
        *slot = Some(child);
        rx
    };
    let started = Instant::now();

    // The exit code alone is not trustworthy: a missing input exits 0.
    // A run succeeds only with exit 0, no "Error" line, and an output file.
    let mut error_line: Option<String> = None;
    let mut tail: Vec<String> = Vec::new();
    let mut exit_code: Option<i32> = None;

    while let Some(event) = rx.recv().await {
        match event {
            CommandEvent::Stderr(bytes) | CommandEvent::Stdout(bytes) => {
                for line in String::from_utf8_lossy(&bytes).lines() {
                    let line = line.trim();
                    if line.is_empty() {
                        continue;
                    }
                    if let Some(p) = parse_percent(line) {
                        let _ = on_event.send(JobEvent::Progress { percent: p });
                        continue;
                    }
                    if line.contains("Resizing") {
                        let _ = on_event.send(JobEvent::Stage { name: "resizing".into() });
                    } else if line.contains("Error") || line.contains("failed") {
                        error_line.get_or_insert(line.to_string());
                    }
                    let _ = on_event.send(JobEvent::Log { line: line.to_string() });
                    tail.push(line.to_string());
                    if tail.len() > 8 {
                        tail.remove(0);
                    }
                }
            }
            CommandEvent::Terminated(payload) => {
                exit_code = payload.code;
                break;
            }
            CommandEvent::Error(e) => {
                error_line.get_or_insert(e);
            }
            _ => {}
        }
    }
    job.child.lock().unwrap().take();

    if job.cancelled.swap(false, Ordering::SeqCst) {
        let _ = std::fs::remove_file(&output);
        let _ = on_event.send(JobEvent::Cancelled);
        return Ok(());
    }
    if exit_code == Some(0) && error_line.is_none() && output.is_file() {
        allow(&app, &output);
        let _ = on_event.send(JobEvent::Done {
            output: output.to_string_lossy().into_owned(),
            elapsed_ms: started.elapsed().as_millis(),
        });
    } else {
        let _ = on_event.send(JobEvent::Failed { message: friendly_error(error_line.as_deref(), exit_code, &tail) });
    }
    Ok(())
}

/// Stops the running job, if any.
#[tauri::command]
fn stop(job: State<'_, Job>) -> bool {
    match job.child.lock().unwrap().take() {
        Some(child) => {
            job.cancelled.store(true, Ordering::SeqCst);
            child.kill().is_ok()
        }
        None => false,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(Job::default())
        .invoke_handler(tauri::generate_handler![
            select_image,
            select_folder,
            open_folder,
            open_url,
            system_info,
            upscale_image,
            stop
        ])
        .on_window_event(|window, event| {
            // Handle drops here so the file can be allowed for the image
            // viewer, then tell the page which file it was.
            if let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = event {
                if let Some(path) = paths.first() {
                    let path = dunce::simplified(path).to_path_buf();
                    allow(window.app_handle(), &path);
                    let _ = window.emit("file-dropped", path.to_string_lossy());
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building Sharpen Studio")
        .run(|app, event| {
            // Never leave the engine running after the window is gone.
            if let tauri::RunEvent::Exit = event {
                if let Some(child) = app.state::<Job>().child.lock().unwrap().take() {
                    let _ = child.kill();
                }
            }
        });
}
