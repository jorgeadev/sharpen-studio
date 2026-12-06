//! App updates from GitHub Releases (endpoint and public key in
//! tauri.conf.json). The page can only ask "is there an update?" and
//! "install it"; the download, signature check and install happen here.
//! This is the app's only network access.

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::{Update, UpdaterExt};

/// The update found by the last check, kept so "install" installs exactly it.
#[derive(Default)]
pub struct PendingUpdate(tauri::async_runtime::Mutex<Option<Update>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    version: String,
    current_version: String,
    notes: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Progress {
    downloaded: u64,
    total: Option<u64>,
}

/// Asks GitHub whether a newer version exists.
#[tauri::command]
pub async fn check_update(app: AppHandle, pending: State<'_, PendingUpdate>) -> Result<Option<UpdateInfo>, String> {
    // Errors are codes the page translates (UPDATES.ERRORS.<code>), not English sentences.
    let update = match app.updater().map_err(|e| e.to_string())?.check().await {
        Ok(update) => update,
        // No release published yet (the update file is a 404): nothing newer exists.
        Err(tauri_plugin_updater::Error::ReleaseNotFound) => {
            log::info!("Update check: no release published yet");
            None
        }
        Err(e @ (tauri_plugin_updater::Error::Reqwest(_) | tauri_plugin_updater::Error::Network(_))) => {
            log::warn!("Update check failed: {e}");
            return Err("OFFLINE".into());
        }
        Err(e) => {
            log::warn!("Update check failed: {e}");
            return Err("FAILED".into());
        }
    };
    let info = update.as_ref().map(|u| UpdateInfo {
        version: u.version.clone(),
        current_version: u.current_version.clone(),
        notes: u.body.clone(),
    });
    log::info!("Update check: {}", info.as_ref().map_or("up to date".into(), |i| format!("{} available", i.version)));
    *pending.0.lock().await = update;
    Ok(info)
}

/// Downloads the update found by `check_update`, verifies its signature and
/// runs the installer. On Windows the app closes while the installer runs
/// and restarts on the new version.
#[tauri::command]
pub async fn install_update(app: AppHandle, pending: State<'_, PendingUpdate>, runner: State<'_, crate::jobs::Runner>) -> Result<(), String> {
    if runner.is_busy() {
        return Err("Wait for the current upscale to finish, or stop it, before updating.".into());
    }
    let Some(update) = pending.0.lock().await.take() else {
        return Err("No update to install. Check for updates first.".into());
    };
    let mut downloaded = 0u64;
    let progress = app.clone();
    update
        .download_and_install(
            move |chunk, total| {
                downloaded += chunk as u64;
                let _ = progress.emit("update-progress", Progress { downloaded, total });
            },
            || log::info!("Update downloaded; starting the installer"),
        )
        .await
        .map_err(|e| {
            log::error!("Update failed: {e}");
            format!("The update could not be installed: {e}")
        })
}
