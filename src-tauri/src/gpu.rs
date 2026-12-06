//! The startup GPU check: is Vulkan installed, and can the engine actually
//! upscale on this machine? It upscales an 8×8 image once (about 1.5 s) and
//! keeps the answer for the session.

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;

#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(tag = "status", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum GpuCheck {
    /// The engine ran; `devices` are the Vulkan GPUs it saw, in GPU ID order.
    Ok { devices: Vec<String> },
    /// No Vulkan loader on the system: the graphics driver is missing or very old.
    NoVulkan,
    /// Vulkan is there but the engine could not upscale.
    Failed { message: String, devices: Vec<String> },
}

/// The GPUs the engine prints at start, "[0 NVIDIA GeForce RTX 4080]  queueC=…",
/// once each, in order.
pub fn parse_devices(output: &str) -> Vec<String> {
    let mut devices: Vec<(u32, String)> = Vec::new();
    for line in output.lines() {
        let Some(rest) = line.trim_start().strip_prefix('[') else { continue };
        let Some(end) = rest.find(']') else { continue };
        let inside = &rest[..end];
        let Some((id, name)) = inside.split_once(' ') else { continue };
        let Ok(id) = id.parse::<u32>() else { continue };
        if !devices.iter().any(|(d, _)| *d == id) {
            devices.push((id, name.trim().to_string()));
        }
    }
    devices.sort_by_key(|(id, _)| *id);
    devices.into_iter().map(|(id, name)| format!("{id}: {name}")).collect()
}

/// Whether the Vulkan loader is installed (it comes with every current GPU driver).
pub fn vulkan_installed() -> bool {
    #[cfg(windows)]
    {
        let root = std::env::var_os("SystemRoot").map(PathBuf::from).unwrap_or_else(|| PathBuf::from(r"C:\Windows"));
        root.join("System32").join("vulkan-1.dll").is_file()
    }
    #[cfg(not(windows))]
    {
        true
    }
}

/// An 8×8 grey PNG, written without an image library.
fn tiny_png() -> Vec<u8> {
    fn crc32(data: &[u8]) -> u32 {
        let mut crc = 0xFFFF_FFFFu32;
        for &b in data {
            crc ^= b as u32;
            for _ in 0..8 {
                crc = if crc & 1 != 0 { (crc >> 1) ^ 0xEDB8_8320 } else { crc >> 1 };
            }
        }
        !crc
    }
    fn adler32(data: &[u8]) -> u32 {
        let (mut a, mut b) = (1u32, 0u32);
        for &d in data {
            a = (a + d as u32) % 65521;
            b = (b + a) % 65521;
        }
        (b << 16) | a
    }
    fn chunk(out: &mut Vec<u8>, kind: &[u8], data: &[u8]) {
        out.extend((data.len() as u32).to_be_bytes());
        let mut body = kind.to_vec();
        body.extend(data);
        out.extend(&body);
        out.extend(crc32(&body).to_be_bytes());
    }
    let (w, h) = (8u32, 8u32);
    let mut raw = Vec::new();
    for _ in 0..h {
        raw.push(0); // no filter
        raw.extend(std::iter::repeat([128u8, 128, 128]).take(w as usize).flatten());
    }
    // zlib with one stored (uncompressed) block.
    let mut z = vec![0x78, 0x01, 0x01];
    z.extend((raw.len() as u16).to_le_bytes());
    z.extend((!(raw.len() as u16)).to_le_bytes());
    z.extend(&raw);
    z.extend(adler32(&raw).to_be_bytes());

    let mut png = b"\x89PNG\r\n\x1a\n".to_vec();
    let mut ihdr = Vec::new();
    ihdr.extend(w.to_be_bytes());
    ihdr.extend(h.to_be_bytes());
    ihdr.extend([8, 2, 0, 0, 0]); // 8-bit RGB
    chunk(&mut png, b"IHDR", &ihdr);
    chunk(&mut png, b"IDAT", &z);
    chunk(&mut png, b"IEND", &[]);
    png
}

/// Runs the engine once on a tiny image.
pub async fn probe(app: &AppHandle, models: &Path) -> GpuCheck {
    // Debug builds only: lets the tests see both failure screens on a working GPU.
    #[cfg(debug_assertions)]
    let forced = std::env::var("SHARPEN_TEST_GPU").unwrap_or_default();
    #[cfg(not(debug_assertions))]
    let forced = String::new();
    if forced == "noVulkan" || !vulkan_installed() {
        return GpuCheck::NoVulkan;
    }
    let dir = match app.path().app_cache_dir() {
        Ok(d) => d.join("gpu-check"),
        Err(e) => return GpuCheck::Failed { message: e.to_string(), devices: vec![] },
    };
    let input = dir.join("probe.png");
    let output = dir.join("probe-out.png");
    if let Err(e) = std::fs::create_dir_all(&dir).and_then(|_| std::fs::write(&input, tiny_png())) {
        return GpuCheck::Failed { message: format!("Could not write the test image: {e}"), devices: vec![] };
    }
    let _ = std::fs::remove_file(&output);
    let path = |p: &Path| dunce::simplified(p).to_string_lossy().into_owned();
    let mut args: Vec<String> = vec![
        "-i".into(), path(&input),
        "-o".into(), path(&output),
        "-m".into(), path(models),
        "-n".into(), "upscayl-lite-4x".into(),
        "-s".into(), "4".into(),
        "-f".into(), "png".into(),
        "-t".into(), "32".into(),
    ];
    if forced == "fail" {
        args.extend(["-g".into(), "9".into()]); // no such GPU: a real engine error
    }
    let command = match app.shell().sidecar("upscayl-bin") {
        Ok(c) => c.args(args),
        Err(e) => return GpuCheck::Failed { message: e.to_string(), devices: vec![] },
    };
    // A driver that hangs must not hold the app: give up after 30 s.
    let result = tokio::time::timeout(Duration::from_secs(30), command.output()).await;
    let _ = std::fs::remove_file(&output);
    let out = match result {
        Err(_) => return GpuCheck::Failed { message: "The graphics driver did not respond within 30 seconds.".into(), devices: vec![] },
        Ok(Err(e)) => return GpuCheck::Failed { message: e.to_string(), devices: vec![] },
        Ok(Ok(out)) => out,
    };
    let text = format!("{}{}", String::from_utf8_lossy(&out.stdout), String::from_utf8_lossy(&out.stderr));
    let devices = parse_devices(&text);
    let ok = out.status.success() && text.contains("Successfully") && !text.contains("Error");
    log::info!("GPU check: ok={ok}, devices={devices:?}");
    if ok {
        GpuCheck::Ok { devices }
    } else {
        let message = text
            .lines()
            .map(str::trim)
            .find(|l| l.contains("Error") || l.contains("failed") || l.contains("vk"))
            .unwrap_or("The engine could not use the graphics card.")
            .trim_start_matches(|c: char| !c.is_ascii_alphanumeric())
            .to_string();
        GpuCheck::Failed { message, devices }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_devices_once_each_in_order() {
        let out = "[1 Intel(R) UHD Graphics]  queueC=0[1]\n\
                   [0 NVIDIA GeForce RTX 4080]  queueC=2[8]  queueG=0[16]\n\
                   [0 NVIDIA GeForce RTX 4080]  fp16-p/s/a=1/1/1\n\
                   0.00%\n[not a device] x\n";
        assert_eq!(parse_devices(out), vec!["0: NVIDIA GeForce RTX 4080", "1: Intel(R) UHD Graphics"]);
    }

    #[test]
    fn no_devices_in_an_error() {
        assert!(parse_devices("vkCreateInstance failed -9\n🚨 Error: invalid gpu device").is_empty());
    }

    #[test]
    fn tiny_png_is_a_png() {
        let png = tiny_png();
        assert_eq!(&png[..8], b"\x89PNG\r\n\x1a\n");
        assert_eq!(&png[12..16], b"IHDR");
        assert!(png.ends_with(&[0xAE, 0x42, 0x60, 0x82])); // IEND's CRC
    }
}
