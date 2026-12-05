//! Everything about talking to the NCNN engine (upscayl-bin) that does not
//! need a window: the requests the UI sends, the engine's arguments, output
//! names, model lookup, progress parsing and error messages. Kept pure so it
//! can be unit-tested.
//!
//! Arguments and names match the Electron build (electron/utils/
//! get-arguments.ts and electron/commands/*), so results stay identical.

use serde::Deserialize;
use std::path::{Path, PathBuf};

/// Settings shared by every mode (the common fields of the payloads in
/// common/types/types.d.ts). Unknown fields are ignored.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub scale: String,
    pub model: String,
    #[serde(default)]
    pub gpu_id: Option<String>,
    pub save_image_as: String,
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
    #[serde(default)]
    pub copy_metadata: bool,
}

/// One image (single or double upscale).
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageRequest {
    pub image_path: String,
    pub output_path: String,
    /// Only single upscale sends it; double always runs.
    #[serde(default)]
    pub overwrite: bool,
    #[serde(flatten)]
    pub settings: Settings,
}

/// Every image in a folder.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchRequest {
    pub batch_folder_path: String,
    pub output_path: String,
    #[serde(flatten)]
    pub settings: Settings,
}

/// Which run the arguments are for. Double upscale's first pass skips the
/// width, compression and TTA settings, as in the Electron build.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Pass {
    Single,
    DoubleFirst,
    DoubleSecond,
}

/// Files the engine can read.
pub const INPUT_FORMATS: [&str; 5] = ["png", "jpg", "jpeg", "jfif", "webp"];
/// Formats the engine can write.
const OUTPUT_FORMATS: [&str; 4] = ["png", "jpg", "jpeg", "webp"];
/// Windows' classic path limit; the engine cannot write longer paths.
const MAX_PATH: usize = 255;

/// Plain Windows path for the engine. Tauri can hand out "\\?\D:\..." paths,
/// which the engine treats as relative.
pub fn engine_path(p: impl AsRef<Path>) -> String {
    dunce::simplified(p.as_ref()).to_string_lossy().into_owned()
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

/// A name that can only point at a file inside one folder.
fn is_plain_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 160
        && name.chars().all(|c| c.is_alphanumeric() || matches!(c, '-' | '_' | '.' | ' ' | '(' | ')'))
        && !name.contains("..")
        && !name.starts_with(' ')
}

fn extension_of(path: &Path) -> String {
    path.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default()
}

/// Positive whole number, or nothing.
fn number(value: &Option<String>) -> Option<String> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty() && v.chars().all(|c| c.is_ascii_digit()) && v.parse::<u64>().map_or(false, |n| n > 0))
        .map(str::to_string)
}

/// Finds the folder that holds `model`: the bundled models first, then the
/// user's custom models folder.
pub fn find_model(model: &str, bundled: &Path, custom: Option<&Path>) -> Result<PathBuf, String> {
    if !is_plain_name(model) {
        return Err(format!("Unknown model \"{model}\"."));
    }
    let has = |dir: &Path| dir.join(format!("{model}.param")).is_file() && dir.join(format!("{model}.bin")).is_file();
    if has(bundled) {
        return Ok(bundled.to_path_buf());
    }
    match custom {
        Some(dir) if has(dir) => Ok(dir.to_path_buf()),
        _ => Err(format!("The model \"{model}\" is not installed. Pick another model.")),
    }
}

/// Models in a folder: names that have both a .param and a .bin file.
pub fn list_models(dir: &Path) -> Result<Vec<String>, String> {
    // The engine refuses a model path without "models" in it ("Unknown model
    // dir type"), so say so now rather than at the first upscale.
    if !dir.to_string_lossy().to_lowercase().contains("models") {
        return Err("Put your custom models in a folder named \"models\" and choose that folder.".into());
    }
    let entries = std::fs::read_dir(dir).map_err(|_| "That folder could not be read.".to_string())?;
    let files: Vec<PathBuf> = entries.filter_map(|e| e.ok().map(|e| e.path())).collect();
    let mut models: Vec<String> = files
        .iter()
        .filter(|p| extension_of(p) == "param")
        .filter_map(|p| p.file_stem().map(|s| s.to_string_lossy().into_owned()))
        .filter(|stem| is_plain_name(stem))
        .filter(|stem| files.iter().any(|f| extension_of(f) == "bin" && f.file_stem().map_or(false, |s| s.to_string_lossy() == *stem)))
        .collect();
    models.sort_by_key(|m| m.to_lowercase());
    models.dedup();
    if models.is_empty() {
        return Err("This folder has no models. A model is a pair of files with the same name, one ending in .param and one in .bin.".into());
    }
    Ok(models)
}

/// The images a batch will upscale, in name order.
pub fn batch_inputs(dir: &Path) -> Result<Vec<PathBuf>, String> {
    let entries = std::fs::read_dir(dir).map_err(|_| "The batch folder could not be read.".to_string())?;
    let mut files: Vec<PathBuf> = entries
        .filter_map(|e| e.ok())
        .filter(|e| e.file_type().map_or(false, |t| t.is_file()))
        .map(|e| e.path())
        .filter(|p| INPUT_FORMATS.contains(&extension_of(p).as_str()))
        .collect();
    files.sort_by_key(|p| p.file_name().map(|n| n.to_string_lossy().to_lowercase()));
    if files.is_empty() {
        return Err("The folder has no PNG, JPG or WebP images.".into());
    }
    Ok(files)
}

/// Checks a pasted image's file name before it is written.
pub fn paste_target(folder: &Path, name: &str) -> Result<PathBuf, String> {
    if !is_plain_name(name) || !INPUT_FORMATS.contains(&extension_of(Path::new(name)).as_str()) {
        return Err("The pasted image has an unsupported name or format.".into());
    }
    if !folder.is_dir() {
        return Err("The output folder does not exist. Pick another folder.".into());
    }
    Ok(folder.join(name))
}

impl Settings {
    /// The custom width, when the user turned it on and gave a number.
    fn width(&self) -> Option<String> {
        if self.use_custom_width {
            number(&self.custom_width)
        } else {
            None
        }
    }

    /// "4x" or "1920px", as used in output names.
    fn size_label(&self) -> String {
        match self.width() {
            Some(w) => format!("{w}px"),
            None => format!("{}x", self.scale),
        }
    }

    /// Checks the values the engine would otherwise misread. The model is
    /// checked by `find_model`.
    pub fn validate(&self) -> Result<(), String> {
        if !OUTPUT_FORMATS.contains(&self.save_image_as.as_str()) {
            return Err(format!("Cannot save as \"{}\". Use PNG, JPG or WebP.", self.save_image_as));
        }
        if !self.scale.parse::<u32>().map_or(false, |s| (1..=16).contains(&s)) {
            return Err(format!("Unsupported scale \"{}\".", self.scale));
        }
        if let Some(gpu) = self.gpu_id.as_deref().filter(|g| !g.is_empty()) {
            if !gpu.split(',').all(|g| !g.is_empty() && g.chars().all(|c| c.is_ascii_digit())) {
                return Err(format!("GPU ID \"{gpu}\" is not valid. Use a number such as 0, or 0,1."));
            }
        }
        Ok(())
    }

    /// The engine's arguments for one run.
    pub fn engine_args(&self, input: &Path, output: &Path, models_dir: &Path, pass: Pass) -> Vec<String> {
        let width = self.width();
        let full = pass != Pass::DoubleFirst;
        let mut args = vec!["-i".into(), engine_path(input), "-o".into(), engine_path(output)];
        if model_scale(&self.model) != self.scale && width.is_none() {
            args.extend(["-s".into(), self.scale.clone()]);
        }
        args.extend(["-m".into(), engine_path(models_dir), "-n".into(), self.model.clone()]);
        if let Some(gpu) = self.gpu_id.as_deref().filter(|g| !g.is_empty()) {
            args.extend(["-g".into(), gpu.to_string()]);
        }
        args.extend(["-f".into(), self.save_image_as.clone()]);
        if full {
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
        }
        if let Some(t) = self.tile_size.filter(|t| *t > 0) {
            args.extend(["-t".into(), t.to_string()]);
        }
        if full && self.tta_mode {
            args.push("-x".into());
        }
        args
    }
}

fn too_long(path: &Path) -> Result<(), String> {
    if path.as_os_str().len() >= MAX_PATH {
        return Err("The output path is longer than Windows allows. Shorten the file name or pick a folder closer to the drive root.".into());
    }
    Ok(())
}

impl ImageRequest {
    pub fn validate(&self) -> Result<(), String> {
        self.settings.validate()?;
        if !Path::new(&self.image_path).is_file() {
            return Err("The image could not be found. It may have been moved or deleted.".into());
        }
        if !Path::new(&self.output_path).is_dir() {
            return Err("The output folder does not exist. Pick another folder.".into());
        }
        too_long(&self.output_file())
    }

    /// `<output>\<name>_upscayl_<4x|1920px>_<model>.<ext>`, the name the
    /// Electron build writes, so existing outputs are recognised.
    pub fn output_file(&self) -> PathBuf {
        let stem = Path::new(&self.image_path)
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_else(|| "image".into());
        let s = &self.settings;
        Path::new(&engine_path(&self.output_path))
            .join(format!("{stem}_upscayl_{}_{}.{}", s.size_label(), s.model, s.save_image_as))
    }
}

impl BatchRequest {
    pub fn validate(&self) -> Result<(), String> {
        self.settings.validate()?;
        if !Path::new(&self.batch_folder_path).is_dir() {
            return Err("The batch folder could not be found. It may have been moved or deleted.".into());
        }
        if !Path::new(&self.output_path).is_dir() {
            return Err("The output folder does not exist. Pick another folder.".into());
        }
        Ok(())
    }

    /// `<output>\upscayl_<ext>_<model>_<4x|1920px>`, as in the Electron build.
    pub fn output_folder(&self) -> PathBuf {
        let s = &self.settings;
        Path::new(&engine_path(&self.output_path))
            .join(format!("upscayl_{}_{}_{}", s.save_image_as, s.model, s.size_label()))
    }

    /// Where one input image goes: same name, new extension.
    pub fn output_for(&self, input: &Path) -> Result<PathBuf, String> {
        let stem = input.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| "image".into());
        let out = self.output_folder().join(format!("{stem}.{}", self.settings.save_image_as));
        too_long(&out)?;
        Ok(out)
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

    fn settings() -> Settings {
        Settings {
            scale: "4".into(),
            model: "upscayl-standard-4x".into(),
            gpu_id: None,
            save_image_as: "png".into(),
            compression: Some("0".into()),
            custom_width: None,
            use_custom_width: false,
            tile_size: Some(0),
            tta_mode: false,
            copy_metadata: false,
        }
    }

    fn request(dir: &Path) -> ImageRequest {
        ImageRequest {
            image_path: dir.join("photo.jpg").to_string_lossy().into_owned(),
            output_path: dir.to_string_lossy().into_owned(),
            overwrite: false,
            settings: settings(),
        }
    }

    /// A temp folder with two images, a stray file and one model.
    fn fixture(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("sharpen-engine-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join("models")).unwrap();
        for f in ["photo.jpg", "B.PNG", "notes.txt"] {
            fs::write(dir.join(f), b"x").unwrap();
        }
        for f in ["upscayl-standard-4x.param", "upscayl-standard-4x.bin", "half.param"] {
            fs::write(dir.join("models").join(f), b"x").unwrap();
        }
        dir
    }

    fn has(args: &[String], pair: [&str; 2]) -> bool {
        args.windows(2).any(|w| w == pair)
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
        assert_eq!(engine_path(format!("{b}{b}?{b}D:{b}img.png")), format!("D:{b}img.png"));
        assert_eq!(engine_path(format!("D:{b}img.png")), format!("D:{b}img.png"));
    }

    #[test]
    fn reads_model_scale_from_name() {
        assert_eq!(model_scale("upscayl-standard-4x"), "4");
        assert_eq!(model_scale("RealESRGAN_x2plus"), "2");
        assert_eq!(model_scale("some-3x-model"), "3");
    }

    #[test]
    fn names_outputs_like_electron() {
        let dir = fixture("name");
        let mut r = request(&dir);
        assert_eq!(r.output_file(), dir.join("photo_upscayl_4x_upscayl-standard-4x.png"));
        r.settings.use_custom_width = true;
        r.settings.custom_width = Some("1920".into());
        assert_eq!(r.output_file(), dir.join("photo_upscayl_1920px_upscayl-standard-4x.png"));
        // A width typed but switched off is ignored.
        r.settings.use_custom_width = false;
        assert_eq!(r.output_file(), dir.join("photo_upscayl_4x_upscayl-standard-4x.png"));

        let b = BatchRequest {
            batch_folder_path: dir.to_string_lossy().into_owned(),
            output_path: dir.to_string_lossy().into_owned(),
            settings: settings(),
        };
        assert_eq!(b.output_folder(), dir.join("upscayl_png_upscayl-standard-4x_4x"));
        assert_eq!(b.output_for(&dir.join("photo.jpg")).unwrap(), dir.join("upscayl_png_upscayl-standard-4x_4x").join("photo.png"));
    }

    #[test]
    fn builds_arguments_like_electron() {
        let dir = fixture("args");
        let (i, o, m) = (dir.join("a.png"), dir.join("b.png"), dir.join("models"));
        let mut s = settings();

        // The model's own scale: no -s, compression always passed.
        let a = s.engine_args(&i, &o, &m, Pass::Single);
        assert!(!a.contains(&"-s".to_string()));
        assert!(has(&a, ["-n", "upscayl-standard-4x"]) && has(&a, ["-f", "png"]) && has(&a, ["-c", "0"]));
        assert!(!a.contains(&"-t".to_string()) && !a.contains(&"-x".to_string()));

        // Another scale, GPU, tile size and TTA.
        s.scale = "2".into();
        s.gpu_id = Some("1".into());
        s.tile_size = Some(256);
        s.tta_mode = true;
        let a = s.engine_args(&i, &o, &m, Pass::Single);
        assert!(has(&a, ["-s", "2"]) && has(&a, ["-g", "1"]) && has(&a, ["-t", "256"]));
        assert_eq!(a.last().unwrap(), "-x");

        // Double upscale: the first pass leaves out width, compression and TTA.
        s.use_custom_width = true;
        s.custom_width = Some("1920".into());
        let first = s.engine_args(&i, &o, &m, Pass::DoubleFirst);
        assert!(!first.contains(&"-w".to_string()) && !first.contains(&"-c".to_string()) && !first.contains(&"-x".to_string()));
        assert!(has(&first, ["-t", "256"]));
        let second = s.engine_args(&o, &o, &m, Pass::DoubleSecond);
        assert!(has(&second, ["-w", "1920"]) && second.contains(&"-x".to_string()));
        // A custom width replaces the scale.
        assert!(!second.contains(&"-s".to_string()));
    }

    #[test]
    fn rejects_bad_requests() {
        let dir = fixture("validate");
        assert!(request(&dir).validate().is_ok());

        let mut r = request(&dir);
        r.settings.save_image_as = "exe".into();
        assert!(r.validate().is_err());
        let mut r = request(&dir);
        r.settings.scale = "99".into();
        assert!(r.validate().is_err());
        let mut r = request(&dir);
        r.settings.gpu_id = Some("0; del".into());
        assert!(r.validate().is_err());
        let mut r = request(&dir);
        r.image_path = dir.join("missing.png").to_string_lossy().into_owned();
        assert!(r.validate().unwrap_err().contains("could not be found"));
    }

    #[test]
    fn finds_bundled_and_custom_models() {
        let dir = fixture("lookup");
        let bundled = dir.join("models");
        let custom = dir.join("custom");
        fs::create_dir_all(&custom).unwrap();
        fs::write(custom.join("my-model-2x.param"), b"x").unwrap();
        fs::write(custom.join("my-model-2x.bin"), b"x").unwrap();

        assert_eq!(find_model("upscayl-standard-4x", &bundled, None).unwrap(), bundled);
        assert_eq!(find_model("my-model-2x", &bundled, Some(&custom)).unwrap(), custom);
        assert!(find_model("my-model-2x", &bundled, None).unwrap_err().contains("not installed"));
        // A .param without its .bin is not a model.
        assert!(find_model("half", &bundled, None).is_err());
        assert!(find_model(&format!("..{}evil", bs()), &bundled, Some(&custom)).unwrap_err().starts_with("Unknown model"));

        assert_eq!(list_models(&bundled).unwrap(), vec!["upscayl-standard-4x"]);
        assert!(list_models(&dir).is_err());
        // The engine needs "models" in the path.
        assert!(list_models(&custom).unwrap_err().contains("named \"models\""));
    }

    #[test]
    fn lists_batch_images_in_order() {
        let dir = fixture("batch");
        let names: Vec<String> = batch_inputs(&dir)
            .unwrap()
            .iter()
            .map(|p| p.file_name().unwrap().to_string_lossy().into_owned())
            .collect();
        assert_eq!(names, ["B.PNG", "photo.jpg"]);
        assert!(batch_inputs(&dir.join("models")).is_err());
    }

    #[test]
    fn checks_pasted_file_names() {
        let dir = fixture("paste");
        assert_eq!(paste_target(&dir, ".temp-12-30-05-image.png").unwrap(), dir.join(".temp-12-30-05-image.png"));
        assert!(paste_target(&dir, &format!("..{}x.png", bs())).is_err());
        assert!(paste_target(&dir, "x.exe").is_err());
        assert!(paste_target(&dir.join("nope"), "x.png").is_err());
    }

    #[test]
    fn explains_engine_failures() {
        assert!(friendly_error(Some("🚨 Error: Invalid GPU Device"), Some(127), &[]).starts_with("No usable GPU"));
        assert!(friendly_error(Some("🚨 Error: Couldn't read the image 'x.png'!"), Some(0), &[])
            .starts_with("The image could not be opened"));
    }
}
