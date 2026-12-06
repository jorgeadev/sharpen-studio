//! Sharpen Studio's Tauri backend.
//!
//! The UI (renderer/lib/api/tauri.ts) can only call the commands registered
//! below; it has no shell or file-system access of its own. The engine runs as
//! a sidecar spawned from Rust (jobs.rs), and progress streams back over a
//! Channel.
//!
//! Local images reach the page through the asset protocol, whose scope starts
//! empty: only files the user picked, dropped or pasted, and the outputs, are
//! allowed.

mod engine;
mod gpu;
mod jobs;
mod system;
mod toast;
mod updater;

use engine::{BatchRequest, ImageRequest, Pass};
use jobs::{Line, Outcome, Runner};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Instant;
use tauri::ipc::{Channel, InvokeBody, Request};
use tauri::{AppHandle, DragDropEvent, Emitter, Manager, State, WindowEvent};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

/// Everything the page hears about a job, in order.
#[derive(Clone, Serialize)]
// rename_all only renames the variants; the fields need rename_all_fields.
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum JobEvent {
    /// Overall progress of the job, 0–100.
    Progress { percent: f32 },
    /// Double upscale: pass 1 or 2 is starting.
    Pass { number: u8 },
    /// Batch: image `index` (1-based) of `total` is starting.
    File { index: usize, total: usize, name: String },
    /// Batch: image `index` was written to `output`.
    FileDone { index: usize, output: String },
    /// Batch: image `index` could not be upscaled; the batch goes on.
    FileFailed { index: usize, message: String },
    /// The engine finished the tiles and is resizing / writing the file.
    Stage { name: String },
    Log { line: String },
    Warning { message: String },
    MetadataError { message: String },
    /// `output` is the image, or the output folder for a batch.
    Done { output: String, elapsed_ms: u128 },
    Cancelled,
    Failed { message: String },
}

/// Folders the user picked or dropped. Only these can be listed for the
/// batch queue, so the page cannot read the names in any other folder.
#[derive(Default)]
struct PickedFolders(Mutex<std::collections::HashSet<PathBuf>>);

/// The GPU check's answer, kept for the session (it costs about 1.5 s).
#[derive(Default)]
struct GpuState(tauri::async_runtime::Mutex<Option<gpu::GpuCheck>>);

/// The custom models folder the UI last chose (it sends it at startup).
#[derive(Default)]
struct CustomModels(Mutex<Option<PathBuf>>);

fn bundled_models(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().resource_dir().map_err(|e| e.to_string())?.join("models");
    Ok(dunce::simplified(&dir).to_path_buf())
}

fn models_for(app: &AppHandle, custom: &CustomModels, model: &str) -> Result<PathBuf, String> {
    let custom = custom.0.lock().unwrap().clone();
    engine::find_model(model, &bundled_models(app)?, custom.as_deref())
}

/// Lets the page show this file (or the files in this folder).
fn allow(app: &AppHandle, path: &Path) {
    let scope = app.asset_protocol_scope();
    if path.is_dir() {
        app.state::<PickedFolders>().0.lock().unwrap().insert(path.to_path_buf());
        let _ = scope.allow_directory(path, false);
    } else {
        let _ = scope.allow_file(path);
    }
}

fn send(channel: &Channel<JobEvent>, event: JobEvent) {
    let _ = channel.send(event);
}

fn notify(app: &AppHandle, title: &str, body: &str) {
    toast::show(app, title, body);
}

/// Copies EXIF data from `from` to `to`. Images without EXIF are left alone.
fn copy_metadata(from: &Path, to: &Path) -> Result<(), String> {
    let metadata = match little_exif::metadata::Metadata::new_from_path(from) {
        Ok(m) => m,
        Err(_) => return Ok(()), // nothing to copy
    };
    if (&metadata).into_iter().next().is_none() {
        return Ok(());
    }
    metadata
        .write_to_file(to)
        .map_err(|e| format!("Could not copy the metadata of {}: {e}", from.display()))
}

fn picked(app: &AppHandle, path: Option<tauri_plugin_dialog::FilePath>) -> Option<String> {
    let path = path?.into_path().ok()?;
    let path = dunce::simplified(&path).to_path_buf();
    allow(app, &path);
    Some(path.to_string_lossy().into_owned())
}

// ---------------------------------------------------------------- pickers --

#[tauri::command]
async fn select_image(app: AppHandle) -> Option<String> {
    // Debug builds only: lets the end-to-end tests pick without the dialog.
    #[cfg(debug_assertions)]
    if let Ok(path) = std::env::var("SHARPEN_TEST_PICK_IMAGE") {
        return picked(&app, Some(tauri_plugin_dialog::FilePath::Path(PathBuf::from(path))));
    }
    let file = app
        .dialog()
        .file()
        .set_title("Select an image")
        .add_filter("Images", &engine::INPUT_FORMATS)
        .blocking_pick_file();
    picked(&app, file)
}

#[tauri::command]
async fn select_folder(app: AppHandle) -> Option<String> {
    // Debug builds only: lets the end-to-end tests pick without the dialog.
    #[cfg(debug_assertions)]
    if let Ok(path) = std::env::var("SHARPEN_TEST_PICK") {
        return picked(&app, Some(tauri_plugin_dialog::FilePath::Path(PathBuf::from(path))));
    }
    let folder = app.dialog().file().set_title("Select a folder").blocking_pick_folder();
    picked(&app, folder)
}

/// Can this machine upscale? Runs the engine once on a tiny image; `again`
/// runs it anew (after the user updated the driver).
#[tauri::command]
async fn gpu_check(app: AppHandle, state: State<'_, GpuState>, again: Option<bool>) -> Result<gpu::GpuCheck, String> {
    let mut cached = state.0.lock().await;
    if let (Some(check), false) = (cached.as_ref(), again.unwrap_or(false)) {
        return Ok(check.clone());
    }
    let check = gpu::probe(&app, &bundled_models(&app)?).await;
    *cached = Some(check.clone());
    Ok(check)
}

/// The images a batch of `folder` would upscale, in order (file names only).
#[tauri::command]
fn list_batch_inputs(picked: State<'_, PickedFolders>, folder: String) -> Result<Vec<String>, String> {
    let dir = dunce::simplified(Path::new(&folder)).to_path_buf();
    if !picked.0.lock().unwrap().contains(&dir) {
        return Err("Only a folder you picked or dropped can be listed.".into());
    }
    Ok(engine::batch_inputs(&dir)?
        .iter()
        .filter_map(|p| p.file_name().map(|n| n.to_string_lossy().into_owned()))
        .collect())
}

#[tauri::command]
async fn select_custom_models_folder(app: AppHandle) -> Option<String> {
    let folder = app.dialog().file().set_title("Select your custom models folder").blocking_pick_folder();
    let path = folder?.into_path().ok()?;
    Some(dunce::simplified(&path).to_string_lossy().into_owned())
}

/// Lists the models in `folder` and remembers it for later upscales.
#[tauri::command]
fn list_custom_models(custom: State<'_, CustomModels>, folder: String) -> Result<Vec<String>, String> {
    let dir = dunce::simplified(Path::new(&folder)).to_path_buf();
    if !dir.is_dir() {
        *custom.0.lock().unwrap() = None;
        return Err("The custom models folder no longer exists. Choose it again in Settings.".into());
    }
    let models = engine::list_models(&dir)?;
    *custom.0.lock().unwrap() = Some(dir);
    Ok(models)
}

// ------------------------------------------------------------------ other --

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
    let gpus = system::gpus();
    serde_json::json!({
        "platform": std::env::consts::OS,
        "release": system::os_release(),
        "arch": std::env::consts::ARCH,
        "cpuCount": std::thread::available_parallelism().map(|n| n.get()).unwrap_or(0),
        "gpu": if gpus.is_empty() { "unknown".to_string() } else { gpus.join("; ") },
        "shell": "tauri",
    })
}

/// Saves a pasted image. The bytes arrive as the raw request body; the file
/// name and folder as URL-encoded headers.
#[tauri::command]
fn paste_image(app: AppHandle, request: Request<'_>) -> Result<String, String> {
    let header = |name: &str| -> Result<String, String> {
        let raw = request.headers().get(name).and_then(|v| v.to_str().ok()).ok_or("The pasted image is incomplete.")?;
        Ok(percent_encoding::percent_decode_str(raw).decode_utf8_lossy().into_owned())
    };
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("The pasted image is incomplete.".into());
    };
    let folder = PathBuf::from(header("x-folder")?);
    let target = engine::paste_target(&folder, &header("x-name")?)?;
    std::fs::write(&target, bytes).map_err(|e| format!("Could not save the pasted image: {e}"))?;
    allow(&app, &target);
    Ok(target.to_string_lossy().into_owned())
}

// ------------------------------------------------------------------- jobs --

#[tauri::command]
async fn upscale_image(
    app: AppHandle,
    runner: State<'_, Runner>,
    custom: State<'_, CustomModels>,
    request: ImageRequest,
    on_event: Channel<JobEvent>,
) -> Result<(), String> {
    request.validate()?;
    let models = models_for(&app, &custom, &request.settings.model)?;
    let input = PathBuf::from(&request.image_path);
    let output = request.output_file();
    let _busy = runner.begin()?;

    // As in the Electron build: an existing result is reused unless the user
    // asked to overwrite it.
    if output.is_file() && !request.overwrite {
        allow(&app, &output);
        send(&on_event, JobEvent::Log { line: format!("Already upscaled: {}", output.display()) });
        send(&on_event, JobEvent::Done { output: output.to_string_lossy().into_owned(), elapsed_ms: 0 });
        return Ok(());
    }

    let started = Instant::now();
    let args = request.settings.engine_args(&input, &output, &models, Pass::Single);
    let outcome = runner
        .run(&app, &args, &output, |line| match line {
            Line::Percent(p) => send(&on_event, JobEvent::Progress { percent: p }),
            Line::Resizing => send(&on_event, JobEvent::Stage { name: "resizing".into() }),
            Line::Text(t) => send(&on_event, JobEvent::Log { line: t.into() }),
        })
        .await;
    finish_one(&app, &on_event, outcome, &request, &output, started);
    Ok(())
}

#[tauri::command]
async fn upscale_double(
    app: AppHandle,
    runner: State<'_, Runner>,
    custom: State<'_, CustomModels>,
    request: ImageRequest,
    on_event: Channel<JobEvent>,
) -> Result<(), String> {
    request.validate()?;
    let models = models_for(&app, &custom, &request.settings.model)?;
    let input = PathBuf::from(&request.image_path);
    let output = request.output_file();
    let _busy = runner.begin()?;
    let started = Instant::now();

    let mut outcome = Outcome::Done;
    for (number, pass, from) in [(1u8, Pass::DoubleFirst, &input), (2, Pass::DoubleSecond, &output)] {
        send(&on_event, JobEvent::Pass { number });
        let args = request.settings.engine_args(from, &output, &models, pass);
        outcome = runner
            .run(&app, &args, &output, |line| match line {
                // Each pass reports 0–100 on its own; the UI shows "pass n" beside it.
                Line::Percent(p) => send(&on_event, JobEvent::Progress { percent: p }),
                Line::Resizing => send(&on_event, JobEvent::Stage { name: "resizing".into() }),
                Line::Text(t) => send(&on_event, JobEvent::Log { line: t.into() }),
            })
            .await;
        if !matches!(outcome, Outcome::Done) {
            break;
        }
    }
    finish_one(&app, &on_event, outcome, &request, &output, started);
    Ok(())
}

/// The end of a single or double upscale.
fn finish_one(app: &AppHandle, on_event: &Channel<JobEvent>, outcome: Outcome, request: &ImageRequest, output: &Path, started: Instant) {
    match outcome {
        Outcome::Done => {
            if request.settings.copy_metadata {
                if let Err(message) = copy_metadata(Path::new(&request.image_path), output) {
                    send(on_event, JobEvent::MetadataError { message });
                }
            }
            allow(app, output);
            log::info!("done in {} ms: {}", started.elapsed().as_millis(), output.display());
            send(on_event, JobEvent::Done { output: output.to_string_lossy().into_owned(), elapsed_ms: started.elapsed().as_millis() });
            notify(app, "Upscale complete", "Image upscaled successfully.");
        }
        Outcome::Cancelled => send(on_event, JobEvent::Cancelled),
        Outcome::Failed(message) => send(on_event, JobEvent::Failed { message }),
    }
}

/// Upscales every image in a folder, one at a time. A failed image is
/// reported and skipped; stopping ends the whole batch.
#[tauri::command]
async fn upscale_folder(
    app: AppHandle,
    runner: State<'_, Runner>,
    custom: State<'_, CustomModels>,
    request: BatchRequest,
    on_event: Channel<JobEvent>,
) -> Result<(), String> {
    request.validate()?;
    let models = models_for(&app, &custom, &request.settings.model)?;
    let inputs = engine::batch_inputs(Path::new(&request.batch_folder_path))?;
    let folder = request.output_folder();
    std::fs::create_dir_all(&folder).map_err(|e| format!("Could not create the output folder: {e}"))?;
    let _busy = runner.begin()?;
    let started = Instant::now();
    let total = inputs.len();
    let mut failed: Vec<String> = Vec::new();

    for (i, input) in inputs.iter().enumerate() {
        let name = input.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        send(&on_event, JobEvent::File { index: i + 1, total, name: name.clone() });
        let output = match request.output_for(input) {
            Ok(o) => o,
            Err(message) => {
                send(&on_event, JobEvent::FileFailed { index: i + 1, message: message.clone() });
                failed.push(format!("{name}: {message}"));
                continue;
            }
        };
        let args = request.settings.engine_args(input, &output, &models, Pass::Single);
        let outcome = runner
            .run(&app, &args, &output, |line| match line {
                Line::Percent(p) => send(&on_event, JobEvent::Progress { percent: (i as f32 * 100.0 + p) / total as f32 }),
                Line::Resizing => send(&on_event, JobEvent::Stage { name: "resizing".into() }),
                Line::Text(t) => send(&on_event, JobEvent::Log { line: t.into() }),
            })
            .await;
        match outcome {
            Outcome::Done => {
                if request.settings.copy_metadata {
                    if let Err(message) = copy_metadata(input, &output) {
                        send(&on_event, JobEvent::MetadataError { message });
                    }
                }
                send(&on_event, JobEvent::FileDone { index: i + 1, output: output.to_string_lossy().into_owned() });
            }
            Outcome::Cancelled => {
                log::info!("batch stopped after {i} of {total} images");
                send(&on_event, JobEvent::Cancelled);
                return Ok(());
            }
            Outcome::Failed(message) => {
                send(&on_event, JobEvent::Log { line: format!("{name}: {message}") });
                send(&on_event, JobEvent::FileFailed { index: i + 1, message: message.clone() });
                failed.push(format!("{name}: {message}"));
            }
        }
    }

    if failed.len() == total {
        send(&on_event, JobEvent::Failed { message: format!("No image could be upscaled. First error: {}", failed[0]) });
        return Ok(());
    }
    allow(&app, &folder);
    if failed.is_empty() {
        notify(&app, "Upscale complete", "Images upscaled successfully.");
    } else {
        send(&on_event, JobEvent::Warning {
            message: format!("{} of {total} images could not be upscaled. First error: {}", failed.len(), failed[0]),
        });
        notify(&app, "Upscale finished with errors", "Some images could not be upscaled. Check the logs.");
    }
    log::info!("batch done in {} ms: {} of {total} images", started.elapsed().as_millis(), total - failed.len());
    send(&on_event, JobEvent::Done { output: folder.to_string_lossy().into_owned(), elapsed_ms: started.elapsed().as_millis() });
    Ok(())
}

/// Stops the running job, if any.
#[tauri::command]
fn stop(runner: State<'_, Runner>) -> bool {
    runner.cancel()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            // A log file in %LOCALAPPDATA%\com.jorgeadev.sharpenstudio\logs, for bug reports.
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .max_file_size(2_000_000)
                .rotation_strategy(tauri_plugin_log::RotationStrategy::KeepOne)
                .build(),
        )
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Runner::default())
        .manage(CustomModels::default())
        .manage(PickedFolders::default())
        .manage(GpuState::default())
        .manage(updater::PendingUpdate::default())
        .setup(|app| {
            // Notifications under Sharpen Studio's own name and icon (see toast.rs).
            if let Err(e) = toast::register(app.handle()) {
                log::warn!("Could not register for notifications: {e}");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            select_image,
            select_folder,
            select_custom_models_folder,
            list_custom_models,
            list_batch_inputs,
            gpu_check,
            updater::check_update,
            updater::install_update,
            open_folder,
            open_url,
            system_info,
            paste_image,
            upscale_image,
            upscale_double,
            upscale_folder,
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
                app.state::<Runner>().cancel();
            }
        });
}
