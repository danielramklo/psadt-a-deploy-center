use std::path::{Component, Path, PathBuf};

/// Strip Windows extended-length `\\?\` / `\\?\UNC\` prefixes for display and validation.
pub fn strip_verbatim_prefix(path: &Path) -> PathBuf {
    let s = path.to_string_lossy();
    if let Some(rest) = s.strip_prefix(r"\\?\UNC\") {
        return PathBuf::from(format!(r"\\{rest}"));
    }
    if let Some(rest) = s.strip_prefix(r"\\?\") {
        return PathBuf::from(rest);
    }
    path.to_path_buf()
}

pub fn path_to_user_string(path: &Path) -> String {
    let canonical = path.canonicalize().unwrap_or_else(|_| path.to_path_buf());
    strip_verbatim_prefix(&canonical)
        .to_string_lossy()
        .to_string()
}

pub fn is_windows_drive_absolute(path: &Path) -> bool {
    let normalized = strip_verbatim_prefix(path);
    match normalized.components().next() {
        Some(Component::Prefix(prefix)) => {
            let text = prefix.as_os_str().to_string_lossy();
            text.len() >= 2 && text.as_bytes().get(1) == Some(&b':')
        }
        Some(Component::RootDir) => normalized.components().nth(1).is_some(), // UNC \\server\share
        _ => false,
    }
}
