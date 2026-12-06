//! System notifications with Sharpen Studio's own name and icon.
//!
//! A Windows toast shows the name and icon of the AppUserModelID it is sent under. The
//! notification plugin sends as Windows PowerShell whenever the app runs from `target/` (every
//! dev build), and an installed app's ID only gets its icon if Windows knows it. So on Windows we
//! register the ID ourselves, for the current user, the way unpackaged apps are meant to:
//! `HKCU\Software\Classes\AppUserModelId\<identifier>` with `DisplayName` and `IconUri`, and
//! always send under it. The uninstaller removes the key (windows/hooks.nsh).

use tauri::{AppHandle, Manager};

/// Writes the icon next to the app's data and registers the app ID. Safe to call on every
/// start: values are only rewritten, never duplicated.
#[cfg(windows)]
pub fn register(app: &AppHandle) -> Result<(), String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    // The 256 px app icon: Windows scales it down for the toast header and Action Center.
    const ICON: &[u8] = include_bytes!("../icons/128x128@2x.png");

    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let icon = dir.join("notification-icon.png");
    if std::fs::read(&icon).ok().as_deref() != Some(ICON) {
        std::fs::write(&icon, ICON).map_err(|e| e.to_string())?;
    }

    let config = app.config();
    let name = config.product_name.clone().unwrap_or_else(|| "Sharpen Studio".into());
    let path = format!(r"Software\Classes\AppUserModelId\{}", config.identifier);
    let (key, _) = RegKey::predef(HKEY_CURRENT_USER).create_subkey(&path).map_err(|e| e.to_string())?;
    key.set_value("DisplayName", &name).map_err(|e| e.to_string())?;
    key.set_value("IconUri", &icon.to_string_lossy().to_string()).map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(not(windows))]
pub fn register(_app: &AppHandle) -> Result<(), String> {
    Ok(())
}

/// Shows a notification. Failures are logged, never shown: a toast is a courtesy.
pub fn show(app: &AppHandle, title: &str, body: &str) {
    #[cfg(windows)]
    {
        let result = notify_rust::Notification::new()
            .app_id(&app.config().identifier)
            .summary(title)
            .body(body)
            .show();
        if let Err(e) = result {
            log::warn!("Notification failed: {e}");
        }
    }
    #[cfg(not(windows))]
    {
        use tauri_plugin_notification::NotificationExt;
        if let Err(e) = app.notification().builder().title(title).body(body).show() {
            log::warn!("Notification failed: {e}");
        }
    }
}
