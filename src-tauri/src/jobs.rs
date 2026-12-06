//! Runs the engine, one GPU job at a time.
//!
//! A job (one image, a double upscale, or a whole batch) holds the `Runner`
//! for its whole length through a `Busy` guard, so a second job is refused
//! instead of fighting for the GPU. `cancel` stops the current engine process
//! and every run after it in the same job.

use crate::engine::{friendly_error, parse_percent};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::AppHandle;
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

#[derive(Default)]
pub struct Runner {
    busy: AtomicBool,
    cancelled: AtomicBool,
    child: Mutex<Option<CommandChild>>,
}

/// Held for the length of one job; frees the runner when dropped.
pub struct Busy<'a>(&'a Runner);

impl Drop for Busy<'_> {
    fn drop(&mut self) {
        self.0.busy.store(false, Ordering::SeqCst);
    }
}

/// What one engine run reported, line by line.
pub enum Line<'a> {
    Percent(f32),
    Resizing,
    Text(&'a str),
}

pub enum Outcome {
    Done,
    Cancelled,
    Failed(String),
}

impl Runner {
    pub fn begin(&self) -> Result<Busy<'_>, String> {
        if self.busy.swap(true, Ordering::SeqCst) {
            return Err("An upscale is already running. Wait for it or stop it first.".into());
        }
        self.cancelled.store(false, Ordering::SeqCst);
        Ok(Busy(self))
    }

    /// Whether a job is running.
    pub fn is_busy(&self) -> bool {
        self.busy.load(Ordering::SeqCst)
    }

    pub fn is_cancelled(&self) -> bool {
        self.cancelled.load(Ordering::SeqCst)
    }

    /// Stops the current job. Returns false when nothing was running.
    pub fn cancel(&self) -> bool {
        if !self.busy.load(Ordering::SeqCst) {
            return false;
        }
        self.cancelled.store(true, Ordering::SeqCst);
        if let Some(child) = self.child.lock().unwrap().take() {
            let _ = child.kill();
        }
        true
    }

    /// Runs the engine once and waits for it. Success needs all three of exit
    /// code 0, no "Error" line, and the output file: the exit code alone lies
    /// (a missing input exits 0).
    pub async fn run(&self, app: &AppHandle, args: &[String], output: &Path, mut on_line: impl FnMut(Line)) -> Outcome {
        if self.is_cancelled() {
            return Outcome::Cancelled;
        }
        // A leftover file would make a failed run look successful.
        if args.first().map(String::as_str) == Some("-i") && args.get(1).map(Path::new) != Some(output) {
            let _ = std::fs::remove_file(output);
        }
        let spawned = app
            .shell()
            .sidecar("upscayl-bin")
            .map(|cmd| cmd.args(args))
            .and_then(|cmd| cmd.spawn());
        let (mut rx, child) = match spawned {
            Ok(pair) => pair,
            Err(e) => return Outcome::Failed(format!("Could not start the engine: {e}")),
        };
        log::info!("engine {} started: {}", child.pid(), args.join(" "));
        *self.child.lock().unwrap() = Some(child);
        // Cancel may have landed between the check above and storing the child.
        if self.is_cancelled() {
            if let Some(child) = self.child.lock().unwrap().take() {
                let _ = child.kill();
            }
        }

        let mut error_line: Option<String> = None;
        let mut tail: Vec<String> = Vec::new();
        let mut exit_code: Option<i32> = None;
        while let Some(event) = rx.recv().await {
            match event {
                CommandEvent::Stderr(bytes) | CommandEvent::Stdout(bytes) => {
                    for line in String::from_utf8_lossy(&bytes).lines() {
                        let line = plain_text(line);
                        let line = line.as_str();
                        if line.is_empty() {
                            continue;
                        }
                        if let Some(p) = parse_percent(line) {
                            on_line(Line::Percent(p));
                            continue;
                        }
                        if line.contains("Resizing") {
                            on_line(Line::Resizing);
                        } else if line.contains("Error") || line.contains("failed") {
                            error_line.get_or_insert(line.to_string());
                        }
                        on_line(Line::Text(line));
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
        self.child.lock().unwrap().take();

        if self.is_cancelled() {
            let _ = std::fs::remove_file(output);
            return Outcome::Cancelled;
        }
        if exit_code == Some(0) && error_line.is_none() && output.is_file() {
            Outcome::Done
        } else {
            let message = friendly_error(error_line.as_deref(), exit_code, &tail);
            log::warn!("engine failed ({exit_code:?}): {message}");
            Outcome::Failed(message)
        }
    }
}

/// The engine decorates its lines with emoji ("🚨 Error: ..."). Logs and diagnostics are plain
/// text: drop pictographs and symbols (and the joiners that hold them together), squeeze spaces.
pub fn plain_text(line: &str) -> String {
    let kept: String = line
        .chars()
        .filter(|&c| {
            let n = c as u32;
            !((0x1F000..=0x1FFFF).contains(&n)
                || (0x2600..=0x27BF).contains(&n)
                || (0x2B00..=0x2BFF).contains(&n)
                || (0x2190..=0x21FF).contains(&n)
                || (0x2900..=0x297F).contains(&n)
                || n == 0xFE0F
                || n == 0x200D)
        })
        .collect();
    kept.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::plain_text;

    #[test]
    fn plain_text_drops_emoji() {
        assert_eq!(plain_text("🚨 Error: Invalid GPU Device"), "Error: Invalid GPU Device");
        assert_eq!(plain_text("  🏷️ Copying metadata... "), "Copying metadata...");
        assert_eq!(plain_text("42.00%"), "42.00%");
    }
}
