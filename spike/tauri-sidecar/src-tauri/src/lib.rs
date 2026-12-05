//! Phase 1 spike: run the NCNN engine as a Tauri sidecar, stream progress to
//! the page over a typed channel, and cancel it.
//!
//! The page never gets shell access: it can only call `upscale`, `cancel`,
//! `autorun_config` and `finish_autorun`. The sidecar is spawned from Rust.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Instant;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};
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
    Done { output: String, elapsed_ms: u128 },
    Cancelled { kill_to_exit_ms: u128 },
    Failed { message: String },
}

#[derive(Default)]
struct Job {
    child: Mutex<Option<CommandChild>>,
    cancelled: AtomicBool,
    cancel_requested_at: Mutex<Option<Instant>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpscaleRequest {
    input: String,
    output: String,
    model: String,
    /// `None` lets the engine pick. A bad id simulates a machine without a usable GPU.
    gpu_id: Option<u32>,
}

/// Plain Windows path for the engine (no "\\?\" prefix).
fn engine_path(p: &str) -> String {
    dunce::simplified(std::path::Path::new(p)).to_string_lossy().into_owned()
}

/// The engine prints "NN.NN%" (sometimes without the "%") for progress.
fn parse_percent(line: &str) -> Option<f32> {
    let t = line.trim().trim_end_matches('%');
    if t.is_empty() || !t.chars().all(|c| c.is_ascii_digit() || c == '.') {
        return None;
    }
    t.parse().ok()
}

#[tauri::command]
async fn upscale(
    app: AppHandle,
    job: State<'_, Job>,
    request: UpscaleRequest,
    on_event: Channel<JobEvent>,
) -> Result<(), String> {
    if job.child.lock().unwrap().is_some() {
        return Err("A job is already running".into());
    }
    // The engine resolves a relative -m against its own folder, so pass absolute
    // paths. It also treats "\\?\D:\..." as relative, and Tauri returns that
    // form on Windows: strip it.
    let models: PathBuf = dunce::simplified(
        &app.path().resource_dir().map_err(|e| e.to_string())?.join("models"),
    )
    .to_path_buf();
    let input = engine_path(&request.input);
    let output = engine_path(&request.output);

    let mut args = vec![
        "-i".to_string(), input,
        "-o".to_string(), output,
        "-m".to_string(), models.to_string_lossy().into_owned(),
        "-n".to_string(), request.model.clone(),
        "-s".to_string(), "4".to_string(),
        "-f".to_string(), "png".to_string(),
    ];
    if let Some(gpu) = request.gpu_id {
        args.extend(["-g".to_string(), gpu.to_string()]);
    }

    // An existing file would make a failed run look successful.
    let _ = std::fs::remove_file(&request.output);

    let (mut rx, child) = app
        .shell()
        .sidecar("upscayl-bin")
        .map_err(|e| e.to_string())?
        .args(args)
        .spawn()
        .map_err(|e| format!("Could not start the engine: {e}"))?;

    let started = Instant::now();
    let _ = on_event.send(JobEvent::Started { pid: child.pid() });
    job.cancelled.store(false, Ordering::SeqCst);
    *job.cancel_requested_at.lock().unwrap() = None;
    *job.child.lock().unwrap() = Some(child);

    // The exit code alone is not trustworthy: a missing input exits 0.
    // A run succeeds only with exit 0, no "Error" line, and an output file.
    let mut error_line: Option<String> = None;
    let mut tail: Vec<String> = Vec::new();
    let mut exit_code: Option<i32> = None;

    while let Some(event) = rx.recv().await {
        match event {
            CommandEvent::Stderr(bytes) | CommandEvent::Stdout(bytes) => {
                let line = String::from_utf8_lossy(&bytes).trim().to_string();
                if let Some(p) = parse_percent(&line) {
                    let _ = on_event.send(JobEvent::Progress { percent: p });
                } else if line.contains("Resizing") {
                    let _ = on_event.send(JobEvent::Stage { name: "resizing".into() });
                } else if line.contains("Error") {
                    error_line.get_or_insert(line.clone());
                }
                if !line.is_empty() {
                    tail.push(line);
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

    if job.cancelled.load(Ordering::SeqCst) {
        let since = job
            .cancel_requested_at
            .lock()
            .unwrap()
            .map(|t| t.elapsed().as_millis())
            .unwrap_or(0);
        let _ = std::fs::remove_file(&request.output);
        let _ = on_event.send(JobEvent::Cancelled { kill_to_exit_ms: since });
        return Ok(());
    }

    let produced = std::path::Path::new(&request.output).exists();
    if exit_code == Some(0) && error_line.is_none() && produced {
        let _ = on_event.send(JobEvent::Done {
            output: request.output,
            elapsed_ms: started.elapsed().as_millis(),
        });
    } else {
        let message = friendly_error(error_line.as_deref(), exit_code, &tail);
        let _ = on_event.send(JobEvent::Failed { message });
    }
    Ok(())
}

/// Turns engine output into a sentence a user can act on.
fn friendly_error(error_line: Option<&str>, code: Option<i32>, tail: &[String]) -> String {
    let raw = error_line.map(str::to_string).unwrap_or_else(|| tail.join(" | "));
    let lower = raw.to_lowercase();
    if lower.contains("invalid gpu") || lower.contains("vkcreateinstance") || lower.contains("vulkan") {
        "No usable GPU was found. Sharpen Studio needs a graphics card with Vulkan support \
         and an up-to-date driver. Try another GPU in Settings, or update your graphics driver."
            .into()
    } else if lower.contains("couldn't read the image") {
        "The image could not be opened. It may have been moved, or it is not a PNG, JPG or WebP file.".into()
    } else if lower.contains("failed to open") && lower.contains(".param") {
        "The selected model is missing or damaged. Reinstall Sharpen Studio or pick another model.".into()
    } else {
        format!("The upscale failed (engine exit code {code:?}). Details: {raw}")
    }
}

#[tauri::command]
fn cancel(job: State<'_, Job>) -> bool {
    let child = job.child.lock().unwrap().take();
    match child {
        Some(child) => {
            job.cancelled.store(true, Ordering::SeqCst);
            *job.cancel_requested_at.lock().unwrap() = Some(Instant::now());
            child.kill().is_ok()
        }
        None => false,
    }
}

/// Test hook: `SPIKE_AUTORUN` holds a JSON scenario the page runs on load.
#[tauri::command]
fn autorun_config() -> Option<serde_json::Value> {
    std::env::var("SPIKE_AUTORUN")
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
}

/// Test hook: writes the page's measurements to `path` and quits.
#[tauri::command]
fn finish_autorun(app: AppHandle, path: String, report: serde_json::Value) -> Result<(), String> {
    let body = serde_json::to_string_pretty(&report).map_err(|e| e.to_string())?;
    std::fs::write(&path, body).map_err(|e| e.to_string())?;
    app.exit(0);
    Ok(())
}

/// Test hook: quits while a job may still be running, to check for orphans.
#[tauri::command]
fn exit_now(app: AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(Job::default())
        .invoke_handler(tauri::generate_handler![
            upscale,
            cancel,
            autorun_config,
            finish_autorun,
            exit_now
        ])
        .build(tauri::generate_context!())
        .expect("error while building the spike")
        .run(|app, event| {
            // Never leave the engine running after the window is gone.
            if let tauri::RunEvent::Exit = event {
                if let Some(child) = app.state::<Job>().child.lock().unwrap().take() {
                    let _ = child.kill();
                }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_progress_lines() {
        assert_eq!(parse_percent("12.50%"), Some(12.5));
        assert_eq!(parse_percent("100.00"), Some(100.0));
        assert_eq!(parse_percent("0.00%\r"), Some(0.0));
        assert_eq!(parse_percent("[0 NVIDIA GeForce RTX 4080]"), None);
        assert_eq!(parse_percent(""), None);
    }

    #[test]
    fn strips_verbatim_prefix() {
        let bs = char::from(92u8); // a backslash, written so no tool can unescape it
        let verbatim = format!("{bs}{bs}?{bs}D:{bs}img.png");
        let plain = format!("D:{bs}img.png");
        assert_eq!(engine_path(&verbatim), plain);
        assert_eq!(engine_path(&plain), plain);
    }

    #[test]
    fn explains_gpu_failure() {
        let m = friendly_error(Some("🚨 Error: Invalid GPU Device"), Some(127), &[]);
        assert!(m.starts_with("No usable GPU"));
    }

    #[test]
    fn explains_missing_input() {
        let m = friendly_error(Some("🚨 Error: Couldn't read the image 'x.png'!"), Some(0), &[]);
        assert!(m.starts_with("The image could not be opened"));
    }
}
