//! Everything about talking to the NCNN engine (upscayl-bin) that does not
//! need a window: the request the UI sends, the engine's arguments, the output
//! file name, progress parsing and error messages. Kept pure so it can be
//! unit-tested.

use serde::Deserialize;
use std::path::{Path, PathBuf};

/// The single-image request, as the UI sends it (ImageUpscaylPayload in
/// common/types/types.d.ts). Unknown fields are ignored.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageRequest {
    pub image_path: String,
    pub output_path: String,
    pub scale: String,
    pub model: String,
    #[serde(default)]
    pub gpu_id: Option<String>,
    pub save_image_as: String,
    #[serde(default)]
    pub overwrite: bool,
    #[serde(default)]
    pub compression: Option<String>,
    #[serde(default)]
    pub custom_width: Option<String>,
    #[serde(default)]
    pub use_custom_width: bool,
    #[serde(default)]
    pub tile_size: Option<u32>,
    #[serde(default)]
    pub tta_mode: bool,
}

/// Formats the engine can write.
const FORMATS: [&str; 4] = ["png", "jpg", "jpeg", "webp"];

/// Windows' classic path limit; the engine cannot write longer paths.
const MAX_PATH: usize = 255;

/// Plain Windows path for the engine. Tauri can hand out "\\?\D:\..." paths,
/// which the engine treats as relative.
pub fn engine_path(p: &str) -> String {
    dunce::simplified(Path::new(p)).to_string_lossy().into_owned()
}

/// The scale a model produces on its own, read from its name ("…-2x").
pub fn model_scale(model: &str) -> &'static str {
    let m = model.to_lowercase();
    if m.contains("x2") || m.contains("2x") {
        "2"
    } else if m.contains("x3") || m.contains("3x") {
        "3"
    } else {
        "4"
    }
}

/// A model name may only name a file in the models folder.
fn is_safe_model_name(model: &str) -> bool {
    !model.is_empty()
        && model.len() <= 128
        && model.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
        && !model.contains("..")
}

/// Positive whole number, or nothing.
fn number(value: &Option<String>) -> Option<String> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty() && v.chars().all(|c| c.is_ascii_digit()) && v.parse::<u64>().map_or(false, |n| n > 0))
        .map(str::to_string)
}

impl ImageRequest {
    /// The custom width, when the user turned it on and gave a number.
    fn width(&self) -> Option<String> {
        if self.use_custom_width {
            number(&self.custom_width)
        } else {
            None
        }
    }

    /// Checks everything the engine would otherwise misread.
    pub fn validate(&self, models_dir: &Path) -> Result<(), String> {
        if !is_safe_model_name(&self.model) {
            return Err(format!("Unknown model \"{}\".", self.model));
        }
        if !models_dir.join(format!("{}.param", self.model)).is_file() {
            return Err(format!(
                "The model \"{}\" is not installed. Pick another model.",
                self.model
            ));
        }
        if !FORMATS.contains(&self.save_image_as.as_str()) {
            return Err(format!("Cannot save as \"{}\". Use PNG, JPG or WebP.", self.save_image_as));
        }
        if !matches!(self.scale.as_str(), "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "11" | "12" | "13" | "14" | "15" | "16") {
            return Err(format!("Unsupported scale \"{}\".", self.scale));
        }
        if let Some(gpu) = self.gpu_id.as_deref().filter(|g| !g.is_empty()) {
            if !gpu.split(',').all(|g| !g.is_empty() && g.chars().all(|c| c.is_ascii_digit())) {
                return Err(format!("GPU ID \"{gpu}\" is not valid. Use a number such as 0, or 0,1."));
            }
        }
        if !Path::new(&self.image_path).is_file() {
            return Err("The image could not be found. It may have been moved or deleted.".into());
        }
        if !Path::new(&self.output_path).is_dir() {
            return Err("The output folder does not exist. Pick another folder.".into());
        }
        Ok(())
    }

    /// `<output>\<name>_upscayl_<4x|1920px>_<model>.<ext>`, the same name the
    /// Electron build writes, so existing outputs are recognised.
    pub fn output_file(&self) -> PathBuf {
        let stem = Path::new(&self.image_path)
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| "image".into());
        let size = match self.width() {
            Some(w) => format!("{w}px"),
            None => format!("{}x", self.scale),
        };
        Path::new(&engine_path(&self.output_path)).join(format!(
            "{stem}_upscayl_{size}_{}.{}",
            self.model, self.save_image_as
        ))
    }

    /// Fails when Windows could not write the output path.
    pub fn check_output_length(&self) -> Result<(), String> {
        if self.output_file().as_os_str().len() >= MAX_PATH {
            return Err("The output path is longer than Windows allows. Shorten the file name or pick a folder closer to the drive root.".into());
        }
        Ok(())
    }

    /// The engine's arguments, matching the Electron build's
    /// getSingleImageArguments (electron/utils/get-arguments.ts).
    pub fn engine_args(&self, models_dir: &Path) -> Vec<String> {
        let width = self.width();
        let mut args = vec![
            "-i".into(),
            engine_path(&self.image_path),
            "-o".into(),
            self.output_file().to_string_lossy().into_owned(),
        ];
        if model_scale(&self.model) != self.scale && width.is_none() {
            args.extend(["-s".into(), self.scale.clone()]);
        }
        args.extend([
            "-m".into(),
            dunce::simplified(models_dir).to_string_lossy().into_owned(),
            "-n".into(),
            self.model.clone(),
        ]);
        if let Some(gpu) = self.gpu_id.as_deref().filter(|g| !g.is_empty()) {
            args.extend(["-g".into(), gpu.to_string()]);
        }
        args.extend(["-f".into(), self.save_image_as.clone()]);
        if let Some(w) = width {
            args.extend(["-w".into(), w]);
        }
        let compression = self
            .compression
            .as_deref()
            .map(str::trim)
            .filter(|c| c.chars().all(|ch| ch.is_ascii_digit()) && c.parse::<u32>().map_or(false, |n| n <= 100))
            .unwrap_or("0");
        args.extend(["-c".into(), compression.to_string()]);
        if let Some(t) = self.tile_size.filter(|t| *t > 0) {
            args.extend(["-t".into(), t.to_string()]);
        }
        if self.tta_mode {
            args.push("-x".into());
        }
        args
    }
}

/// The engine prints "NN.NN%" (sometimes without the "%") for progress.
pub fn parse_percent(line: &str) -> Option<f32> {
    let t = line.trim().trim_end_matches('%');
    if t.is_empty() || !t.chars().all(|c| c.is_ascii_digit() || c == '.') {
        return None;
    }
    t.parse().ok()
}

/// Turns engine output into a sentence a user can act on.
pub fn friendly_error(error_line: Option<&str>, code: Option<i32>, tail: &[String]) -> String {
    let raw = error_line.map(str::to_string).unwrap_or_else(|| tail.join(" | "));
    let lower = raw.to_lowercase();
    if lower.contains("invalid gpu") || lower.contains("vkcreateinstance") || lower.contains("vulkan") {
        "No usable GPU was found. Sharpen Studio needs a graphics card with Vulkan support \
         and an up-to-date driver. Try another GPU ID in Settings, or update your graphics driver."
            .into()
    } else if lower.contains("couldn't read the image") {
        "The image could not be opened. It may have been moved, or it is not a PNG, JPG or WebP file.".into()
    } else if lower.contains("failed to open") && lower.contains(".param") {
        "The selected model is missing or damaged. Reinstall Sharpen Studio or pick another model.".into()
    } else if lower.contains("tile size") {
        "The tile size is too large for this GPU. Lower it in Settings and try again.".into()
    } else {
        format!("The upscale failed (engine exit code {code:?}). Details: {raw}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn bs() -> char {
        char::from(92u8) // a backslash, written so no tool can unescape it
    }

    fn request(dir: &Path) -> ImageRequest {
        ImageRequest {
            image_path: dir.join("photo.jpg").to_string_lossy().into_owned(),
            output_path: dir.to_string_lossy().into_owned(),
            scale: "4".into(),
            model: "upscayl-standard-4x".into(),
            gpu_id: None,
            save_image_as: "png".into(),
            overwrite: false,
            compression: Some("0".into()),
            custom_width: None,
            use_custom_width: false,
            tile_size: Some(0),
            tta_mode: false,
        }
    }

    /// A temp folder with an input image and one installed model.
    fn fixture(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("sharpen-engine-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join("models")).unwrap();
        fs::write(dir.join("photo.jpg"), b"x").unwrap();
        fs::write(dir.join("models").join("upscayl-standard-4x.param"), b"x").unwrap();
        dir
    }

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
        let b = bs();
        assert_eq!(engine_path(&format!("{b}{b}?{b}D:{b}img.png")), format!("D:{b}img.png"));
        assert_eq!(engine_path(&format!("D:{b}img.png")), format!("D:{b}img.png"));
    }

    #[test]
    fn reads_model_scale_from_name() {
        assert_eq!(model_scale("upscayl-standard-4x"), "4");
        assert_eq!(model_scale("RealESRGAN_x2plus"), "2");
        assert_eq!(model_scale("some-3x-model"), "3");
    }

    #[test]
    fn names_output_like_electron() {
        let dir = fixture("name");
        let mut r = request(&dir);
        assert_eq!(r.output_file(), dir.join("photo_upscayl_4x_upscayl-standard-4x.png"));
        r.use_custom_width = true;
        r.custom_width = Some("1920".into());
        assert_eq!(r.output_file(), dir.join("photo_upscayl_1920px_upscayl-standard-4x.png"));
        // A width typed but switched off is ignored.
        r.use_custom_width = false;
        assert_eq!(r.output_file(), dir.join("photo_upscayl_4x_upscayl-standard-4x.png"));
    }

    #[test]
    fn builds_arguments_like_electron() {
        let dir = fixture("args");
        let models = dir.join("models");
        let mut r = request(&dir);

        // The model's own scale: no -s, compression always passed.
        let a = r.engine_args(&models);
        assert!(!a.contains(&"-s".to_string()));
        assert!(a.windows(2).any(|w| w == ["-n", "upscayl-standard-4x"]));
        assert!(a.windows(2).any(|w| w == ["-f", "png"]));
        assert!(a.windows(2).any(|w| w == ["-c", "0"]));
        assert!(!a.contains(&"-t".to_string()) && !a.contains(&"-x".to_string()));

        // Another scale, GPU, tile size and TTA.
        r.scale = "2".into();
        r.gpu_id = Some("1".into());
        r.tile_size = Some(256);
        r.tta_mode = true;
        let a = r.engine_args(&models);
        assert!(a.windows(2).any(|w| w == ["-s", "2"]));
        assert!(a.windows(2).any(|w| w == ["-g", "1"]));
        assert!(a.windows(2).any(|w| w == ["-t", "256"]));
        assert_eq!(a.last().unwrap(), "-x");

        // A custom width replaces the scale.
        r.use_custom_width = true;
        r.custom_width = Some("1920".into());
        let a = r.engine_args(&models);
        assert!(!a.contains(&"-s".to_string()));
        assert!(a.windows(2).any(|w| w == ["-w", "1920"]));
    }

    #[test]
    fn rejects_bad_requests() {
        let dir = fixture("validate");
        let models = dir.join("models");
        assert!(request(&dir).validate(&models).is_ok());

        let mut r = request(&dir);
        r.model = format!("..{}evil", bs());
        assert!(r.validate(&models).unwrap_err().starts_with("Unknown model"));

        let mut r = request(&dir);
        r.model = "remacri-4x".into();
        assert!(r.validate(&models).unwrap_err().contains("not installed"));

        let mut r = request(&dir);
        r.save_image_as = "exe".into();
        assert!(r.validate(&models).is_err());

        let mut r = request(&dir);
        r.gpu_id = Some("0; del".into());
        assert!(r.validate(&models).is_err());

        let mut r = request(&dir);
        r.image_path = dir.join("missing.png").to_string_lossy().into_owned();
        assert!(r.validate(&models).unwrap_err().contains("could not be found"));
    }

    #[test]
    fn explains_engine_failures() {
        assert!(friendly_error(Some("🚨 Error: Invalid GPU Device"), Some(127), &[]).starts_with("No usable GPU"));
        assert!(friendly_error(Some("🚨 Error: Couldn't read the image 'x.png'!"), Some(0), &[])
            .starts_with("The image could not be opened"));
    }
}
