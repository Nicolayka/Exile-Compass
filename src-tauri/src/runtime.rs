#[cfg(not(debug_assertions))]
use flate2::read::GzDecoder;
use std::path::{Path, PathBuf};
#[cfg(any(test, not(debug_assertions)))]
use std::{
    fs,
    io::{self, Read},
    path::Component,
};

#[cfg(not(debug_assertions))]
pub const ARCHIVE: &[u8] = include_bytes!("../../dist/tauri-runtime.pack.gz");
#[cfg(not(debug_assertions))]
pub const ID: &str = include_str!("../../dist/tauri-runtime.id");
#[cfg(any(test, not(debug_assertions)))]
pub fn safe_path(root: &Path, name: &str) -> Result<PathBuf, String> {
    let path = Path::new(name);
    if path
        .components()
        .any(|c| !matches!(c, Component::Normal(_)))
        || name.contains('\\')
        || name.is_empty()
    {
        return Err("Invalid runtime archive path".into());
    }
    Ok(root.join(path))
}
#[cfg(any(test, not(debug_assertions)))]
pub fn unpack<R: Read>(mut source: R, root: &Path) -> Result<(), String> {
    let mut total = 0u64;
    for _ in 0..2048 {
        let mut size = [0u8; 4];
        source.read_exact(&mut size).map_err(|e| e.to_string())?;
        let length = u32::from_le_bytes(size) as usize;
        if length == 0 {
            return Ok(());
        }
        if length > 1024 {
            return Err("Runtime filename too long".into());
        }
        let mut size = [0u8; 8];
        source.read_exact(&mut size).map_err(|e| e.to_string())?;
        let bytes = u64::from_le_bytes(size);
        total += bytes;
        if total > 160 * 1024 * 1024 {
            return Err("Runtime archive too large".into());
        }
        let mut name = vec![0; length];
        source.read_exact(&mut name).map_err(|e| e.to_string())?;
        let path = safe_path(root, std::str::from_utf8(&name).map_err(|e| e.to_string())?)?;
        fs::create_dir_all(path.parent().ok_or("Missing runtime directory")?)
            .map_err(|e| e.to_string())?;
        let mut output = fs::File::create(path).map_err(|e| e.to_string())?;
        let count =
            io::copy(&mut source.by_ref().take(bytes), &mut output).map_err(|e| e.to_string())?;
        if count != bytes {
            return Err("Truncated runtime archive".into());
        }
    }
    Err("Too many runtime files".into())
}
#[cfg(debug_assertions)]
pub fn install(_user_data: &Path) -> Result<PathBuf, String> {
    let root = PathBuf::from(
        std::env::var("MR_SERVICE_ROOT").map_err(|_| "Start development with npm start")?,
    );
    if !root.join("service.cjs").is_file() {
        return Err("Development service is missing".into());
    }
    Ok(root)
}
#[cfg(not(debug_assertions))]
pub fn install(user_data: &Path) -> Result<PathBuf, String> {
    let root = user_data.join("runtime").join(ID.trim());
    if root.join(".complete").exists() {
        return Ok(root);
    }
    let temporary = root.with_extension(format!("tmp-{}", std::process::id()));
    fs::create_dir_all(&temporary).map_err(|e| e.to_string())?;
    unpack(GzDecoder::new(ARCHIVE), &temporary)?;
    fs::write(temporary.join(".complete"), ID).map_err(|e| e.to_string())?;
    fs::rename(&temporary, &root).map_err(|e| e.to_string())?;
    Ok(root)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn traversal_is_rejected() {
        for name in [
            "../settings.json",
            "/etc/passwd",
            "C:/Windows/file",
            "a\\..\\file",
            "",
        ] {
            assert!(safe_path(Path::new("runtime"), name).is_err());
        }
        assert!(safe_path(Path::new("runtime"), "assets/game-launcher.ps1").is_ok());
    }
    #[test]
    fn truncated_archive_is_rejected() {
        let mut input = Vec::new();
        input.extend(4u32.to_le_bytes());
        input.extend(20u64.to_le_bytes());
        input.extend(b"file");
        let directory =
            std::env::temp_dir().join(format!("mr-runtime-test-{}", std::process::id()));
        std::fs::create_dir_all(&directory).unwrap();
        assert!(unpack(&input[..], &directory).is_err());
        std::fs::remove_file(directory.join("file")).unwrap();
        std::fs::remove_dir(directory).unwrap();
    }
}
