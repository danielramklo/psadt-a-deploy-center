use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackageLibraryEntry {
    pub id: String,
    pub application_name: String,
    pub publisher: String,
    pub current_version: String,
    pub previous_versions: Vec<String>,
    pub product_code: String,
    pub upgrade_code: String,
    pub source_installer_path: String,
    pub output_path: String,
    pub last_build_date: String,
    pub last_build_status: String,
    pub detection_method: String,
    #[serde(default)]
    pub detection_status: String,
    pub icon_path: String,
    pub description: String,
    pub package_project_path: String,
    #[serde(default)]
    pub repository_tag: String,
    #[serde(default)]
    pub installer_type: String,
    #[serde(default)]
    pub intune_win_path: String,
    #[serde(default)]
    pub last_build_duration_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PackageLibrary {
    pub packages: Vec<PackageLibraryEntry>,
}

pub fn library_root() -> PathBuf {
    let program_data = std::env::var("ProgramData").unwrap_or_else(|_| r"C:\ProgramData".into());
    PathBuf::from(program_data)
        .join("DeployCenter")
        .join("Library")
}

fn legacy_package_forge_library_path() -> PathBuf {
    let program_data = std::env::var("ProgramData").unwrap_or_else(|_| r"C:\ProgramData".into());
    PathBuf::from(program_data)
        .join("PackageForge")
        .join("Library")
        .join("packages.json")
}

pub fn library_file_path() -> PathBuf {
    library_root().join("packages.json")
}

/// Legacy path used by the previous "PSADT Studio" branding. We migrate from
/// it transparently so existing libraries are not lost after the rename.
fn legacy_library_file_path() -> PathBuf {
    let program_data = std::env::var("ProgramData").unwrap_or_else(|_| r"C:\ProgramData".into());
    PathBuf::from(program_data)
        .join("PSADT Studio")
        .join("Library")
        .join("packages.json")
}

pub fn load_library() -> Result<PackageLibrary, String> {
    let path = library_file_path();
    if !path.exists() {
        // Migrate from PackageForge, then PSADT Studio.
        for legacy in [
            legacy_package_forge_library_path(),
            legacy_library_file_path(),
        ] {
            if legacy.exists() {
                if let Ok(raw) = std::fs::read_to_string(&legacy) {
                    if let Ok(lib) = serde_json::from_str::<PackageLibrary>(&raw) {
                        let _ = save_library(&lib);
                        return Ok(lib);
                    }
                }
            }
        }
        return Ok(PackageLibrary::default());
    }
    let raw = std::fs::read_to_string(&path).map_err(|e| format!("Read library: {e}"))?;
    serde_json::from_str(&raw).map_err(|e| format!("Parse library: {e}"))
}

pub fn save_library(library: &PackageLibrary) -> Result<(), String> {
    let dir = library_root();
    std::fs::create_dir_all(&dir).map_err(|e| format!("Create library dir: {e}"))?;
    let raw = serde_json::to_string_pretty(library).map_err(|e| format!("Serialize: {e}"))?;
    std::fs::write(library_file_path(), raw).map_err(|e| format!("Write library: {e}"))
}

pub fn upsert_library_entry(entry: PackageLibraryEntry) -> Result<PackageLibrary, String> {
    let mut library = load_library()?;
    if let Some(existing) = library
        .packages
        .iter_mut()
        .find(|p| p.id == entry.id || (p.application_name == entry.application_name && p.publisher == entry.publisher))
    {
        if !existing.current_version.is_empty()
            && existing.current_version != entry.current_version
            && !existing.previous_versions.contains(&existing.current_version)
        {
            existing.previous_versions.push(existing.current_version.clone());
        }
        *existing = entry;
    } else {
        library.packages.push(entry);
    }
    library.packages.sort_by(|a, b| b.last_build_date.cmp(&a.last_build_date));
    save_library(&library)?;
    Ok(library)
}

pub fn remove_library_entry(id: String) -> Result<PackageLibrary, String> {
    let mut library = load_library()?;
    library.packages.retain(|p| p.id != id);
    save_library(&library)?;
    Ok(library)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveredPackage {
    pub repository_tag: String,
    pub vendor: String,
    pub application: String,
    pub version: String,
    pub publisher: String,
    pub folder_path: String,
    pub package_root: String,
    pub has_deploy_center_json: bool,
    pub deploy_center_json_path: String,
    #[serde(default)]
    pub has_package_forge_json: bool,
    #[serde(default)]
    pub package_forge_json_path: String,
    pub installer_files: Vec<String>,
    pub has_intune_win: bool,
    pub in_library: bool,
    #[serde(default)]
    pub needs_metadata_repair: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RepositoryScanSummary {
    pub valid_packages: usize,
    pub in_library: usize,
    pub missing_deploy_center_json: usize,
    pub with_intune_win: usize,
    pub needs_metadata_repair: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RepositoryScanResult {
    pub root: String,
    pub packages: Vec<DiscoveredPackage>,
    pub summary: RepositoryScanSummary,
    pub message: String,
}

fn slugify_tag(name: &str) -> String {
    name.chars()
        .filter(|c| c.is_alphanumeric())
        .collect::<String>()
        .to_lowercase()
}

pub fn is_psadt_package_root(dir: &std::path::Path) -> bool {
    let has_invoke = dir.join("Invoke-AppDeployToolkit.ps1").is_file()
        || dir.join("Invoke-AppDeployToolkit.exe").is_file();
    has_invoke
        && dir.join("Files").is_dir()
        && dir.join("SupportFiles").is_dir()
        && dir.join("PSAppDeployToolkit").is_dir()
        && dir.join("Config").is_dir()
}

fn read_json_field(raw: &str, keys: &[&str]) -> String {
    for key in keys {
        let needle = format!("\"{key}\"");
        if let Some(idx) = raw.find(&needle) {
            let tail = &raw[idx + needle.len()..];
            if let Some(colon) = tail.find(':') {
                let rest = tail[colon + 1..].trim_start();
                if let Some(stripped) = rest.strip_prefix('"') {
                    if let Some(end) = stripped.find('"') {
                        return stripped[..end].trim().to_string();
                    }
                }
            }
        }
    }
    String::new()
}

fn read_invoke_metadata(invoke_path: &std::path::Path) -> (String, String, String) {
    let Ok(raw) = std::fs::read_to_string(invoke_path) else {
        return (String::new(), String::new(), String::new());
    };
    let mut app = String::new();
    let mut version = String::new();
    let mut publisher = String::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with("$AppName") {
            app = trimmed
                .split('=')
                .nth(1)
                .unwrap_or("")
                .trim()
                .trim_matches('"')
                .trim_matches('\'')
                .to_string();
        } else if trimmed.starts_with("$AppVersion") {
            version = trimmed
                .split('=')
                .nth(1)
                .unwrap_or("")
                .trim()
                .trim_matches('"')
                .trim_matches('\'')
                .to_string();
        } else if trimmed.starts_with("$AppVendor") || trimmed.starts_with("$AppPublisher") {
            publisher = trimmed
                .split('=')
                .nth(1)
                .unwrap_or("")
                .trim()
                .trim_matches('"')
                .trim_matches('\'')
                .to_string();
        }
    }
    (app, version, publisher)
}

fn collect_installer_files(dir: &std::path::Path) -> Vec<String> {
    let mut files = Vec::new();
    let files_dir = dir.join("Files");
    if files_dir.is_dir() {
        if let Ok(entries) = std::fs::read_dir(&files_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if !path.is_file() {
                    continue;
                }
                let name = entry.file_name().to_string_lossy().to_string();
                let lower = name.to_lowercase();
                if lower.ends_with(".msi")
                    || lower.ends_with(".exe")
                    || lower.ends_with(".msix")
                    || lower.ends_with(".msp")
                {
                    files.push(name);
                }
            }
        }
    }
    files.sort();
    files
}

fn has_intune_win(dir: &std::path::Path) -> bool {
    let intune_dir = dir.join("IntuneWin");
    if !intune_dir.is_dir() {
        return false;
    }
    if let Ok(entries) = std::fs::read_dir(&intune_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_lowercase();
            if name.ends_with(".intunewin") {
                return true;
            }
        }
    }
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_lowercase();
            if name.ends_with(".intunewin") {
                return true;
            }
        }
    }
    false
}

fn infer_application_name(root: &std::path::Path) -> String {
    let folder = root
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    folder
        .replace("-Deployment", "")
        .replace("_Deployment", "")
        .trim()
        .to_string()
}

fn discover_package_at_root(
    root: &std::path::Path,
    known_paths: &[String],
) -> DiscoveredPackage {
    let folder_str = root
        .canonicalize()
        .unwrap_or_else(|_| root.to_path_buf())
        .to_string_lossy()
        .to_string();

    let mut has_dc_json = false;
    let mut dc_json_path = String::new();
    let mut has_pf_json = false;
    let mut pf_json_path = String::new();
    let mut application = String::new();
    let mut version = String::new();
    let mut publisher = String::new();
    let mut repository_tag = String::new();

    let dc_root = root.join("deploycenter.json");
    let dc_support = root.join("SupportFiles").join("deploycenter.json");
    let pf_root = root.join("packageforge.json");
    if dc_root.is_file() {
        has_dc_json = true;
        dc_json_path = dc_root.to_string_lossy().to_string();
        if let Ok(raw) = std::fs::read_to_string(&dc_root) {
            application = read_json_field(&raw, &["applicationName", "ApplicationName"]);
            version = read_json_field(&raw, &["version", "Version"]);
            publisher = read_json_field(&raw, &["publisher", "Publisher"]);
            repository_tag = read_json_field(&raw, &["repositoryTag", "RepositoryTag"]);
        }
    } else if dc_support.is_file() {
        has_dc_json = true;
        dc_json_path = dc_support.to_string_lossy().to_string();
        if let Ok(raw) = std::fs::read_to_string(&dc_support) {
            application = read_json_field(&raw, &["applicationName", "ApplicationName"]);
            version = read_json_field(&raw, &["version", "Version"]);
            publisher = read_json_field(&raw, &["publisher", "Publisher"]);
            repository_tag = read_json_field(&raw, &["repositoryTag", "RepositoryTag"]);
        }
    } else if pf_root.is_file() {
        has_pf_json = true;
        pf_json_path = pf_root.to_string_lossy().to_string();
        if let Ok(raw) = std::fs::read_to_string(&pf_root) {
            application = read_json_field(&raw, &["applicationName", "ApplicationName"]);
            version = read_json_field(&raw, &["version", "Version"]);
            publisher = read_json_field(&raw, &["publisher", "Publisher"]);
            repository_tag = read_json_field(&raw, &["repositoryTag", "RepositoryTag"]);
        }
    }

    let invoke = if root.join("Invoke-AppDeployToolkit.ps1").is_file() {
        root.join("Invoke-AppDeployToolkit.ps1")
    } else {
        root.join("Invoke-AppDeployToolkit.exe")
    };
    if application.is_empty() || version.is_empty() || publisher.is_empty() {
        let (invoke_app, invoke_version, invoke_publisher) = read_invoke_metadata(&invoke);
        if application.is_empty() {
            application = invoke_app;
        }
        if version.is_empty() {
            version = invoke_version;
        }
        if publisher.is_empty() {
            publisher = invoke_publisher;
        }
    }

    if application.is_empty() {
        application = infer_application_name(root);
    }

    if repository_tag.is_empty() {
        repository_tag = slugify_tag(&application);
    }

    let installer_files = collect_installer_files(root);
    let in_library = known_paths.iter().any(|p| {
        !p.is_empty()
            && (folder_str.to_lowercase().starts_with(p)
                || p.starts_with(&folder_str.to_lowercase()))
    });
    let needs_metadata_repair =
        application.trim().is_empty() || version.trim().is_empty() || publisher.trim().is_empty();

    DiscoveredPackage {
        repository_tag,
        vendor: publisher.clone(),
        application,
        version,
        publisher,
        folder_path: folder_str.clone(),
        package_root: folder_str,
        has_deploy_center_json: has_dc_json,
        deploy_center_json_path: dc_json_path,
        has_package_forge_json: has_pf_json,
        package_forge_json_path: pf_json_path,
        installer_files,
        has_intune_win: has_intune_win(root),
        in_library,
        needs_metadata_repair,
    }
}

fn collect_package_roots(root: &std::path::Path, found: &mut Vec<std::path::PathBuf>) {
    if is_psadt_package_root(root) {
        found.push(root.to_path_buf());
        return;
    }
    let Ok(entries) = std::fs::read_dir(root) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        if found.iter().any(|existing| path.starts_with(existing)) {
            continue;
        }
        collect_package_roots(&path, found);
    }
}

/// Recursively scan a repository tree for valid PSADT v4 package roots.
pub fn scan_repository(root: String) -> Result<RepositoryScanResult, String> {
    let root_path = std::path::PathBuf::from(&root);
    if !root_path.is_dir() {
        return Err(format!("Repository folder does not exist: {root}"));
    }
    let library = load_library().unwrap_or_default();
    let known_paths: Vec<String> = library
        .packages
        .iter()
        .map(|p| p.output_path.to_lowercase())
        .collect();

    let mut roots: Vec<std::path::PathBuf> = Vec::new();
    collect_package_roots(&root_path, &mut roots);

    let mut packages: Vec<DiscoveredPackage> = roots
        .iter()
        .map(|path| discover_package_at_root(path, &known_paths))
        .collect();

    packages.sort_by(|a, b| {
        a.application
            .to_lowercase()
            .cmp(&b.application.to_lowercase())
            .then(a.version.cmp(&b.version))
    });

    let summary = RepositoryScanSummary {
        valid_packages: packages.len(),
        in_library: packages.iter().filter(|p| p.in_library).count(),
        missing_deploy_center_json: packages
            .iter()
            .filter(|p| !p.has_deploy_center_json && !p.has_package_forge_json)
            .count(),
        with_intune_win: packages.iter().filter(|p| p.has_intune_win).count(),
        needs_metadata_repair: packages.iter().filter(|p| p.needs_metadata_repair).count(),
    };

    let message = format!(
        "Found {} valid PSADT package{} in {}",
        packages.len(),
        if packages.len() == 1 { "" } else { "s" },
        root
    );
    Ok(RepositoryScanResult {
        root,
        packages,
        summary,
        message,
    })
}

pub fn analyze_psadt_package_folder(folder: String) -> Result<DiscoveredPackage, String> {
    let path = std::path::PathBuf::from(&folder);
    if !path.is_dir() {
        return Err(format!("Folder does not exist: {folder}"));
    }
    if !is_psadt_package_root(&path) {
        return Err(
            "Selected folder is not a valid PSADT v4 package root. Expected Invoke-AppDeployToolkit.ps1/exe plus Files, SupportFiles, PSAppDeployToolkit and Config."
                .to_string(),
        );
    }
    let library = load_library().unwrap_or_default();
    let known_paths: Vec<String> = library
        .packages
        .iter()
        .map(|p| p.output_path.to_lowercase())
        .collect();
    Ok(discover_package_at_root(&path, &known_paths))
}
