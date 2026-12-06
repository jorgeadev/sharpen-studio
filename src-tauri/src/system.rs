//! What Settings → System info and "Copy diagnostics" show about the machine.
//! Read from the registry: cheap, and no need to start the engine.

/// One line per graphics adapter: "NVIDIA GeForce RTX 4080 (driver 32.0.15.6094)".
#[cfg(windows)]
pub fn gpus() -> Vec<String> {
    use winreg::enums::HKEY_LOCAL_MACHINE;
    use winreg::RegKey;
    // The display adapter device class.
    const DISPLAY: &str = r"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}";
    let Ok(class) = RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey(DISPLAY) else {
        return Vec::new();
    };
    let mut found: Vec<String> = class
        .enum_keys()
        .filter_map(Result::ok)
        .filter(|k| k.chars().all(|c| c.is_ascii_digit()))
        .filter_map(|k| class.open_subkey(k).ok())
        .filter_map(|key| {
            let name: String = key.get_value("DriverDesc").ok()?;
            let driver: Option<String> = key.get_value("DriverVersion").ok();
            Some(match driver {
                Some(d) => format!("{} (driver {d})", name.trim()),
                None => name.trim().to_string(),
            })
        })
        // Remote-desktop and other virtual adapters are not useful here.
        .filter(|g| !g.starts_with("Microsoft Basic") && !g.contains("Remote Display"))
        .collect();
    found.sort();
    found.dedup();
    found
}

/// "Windows 11 24H2 (build 26100)".
#[cfg(windows)]
pub fn os_release() -> String {
    use winreg::enums::HKEY_LOCAL_MACHINE;
    use winreg::RegKey;
    let Ok(key) = RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion") else {
        return "Windows".into();
    };
    let build: String = key.get_value("CurrentBuildNumber").unwrap_or_default();
    let display: String = key.get_value("DisplayVersion").unwrap_or_default();
    // ProductName still says "Windows 10" on Windows 11; the build number tells them apart.
    let name = if build.parse::<u32>().map_or(false, |b| b >= 22000) { "Windows 11" } else { "Windows 10" };
    format!("{name} {display} (build {build})").replace("  ", " ")
}

#[cfg(not(windows))]
pub fn gpus() -> Vec<String> {
    Vec::new()
}

#[cfg(not(windows))]
pub fn os_release() -> String {
    std::env::consts::OS.into()
}
