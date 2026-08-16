use serde::{Deserialize, Serialize};
use std::path::PathBuf;

/// Machine-wide DeployCenter configuration stored at
/// %ProgramData%\PSADT-A-Deploy-Center\config.json
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    #[serde(default)]
    pub company_name: String,
    #[serde(default)]
    pub author_name: String,
    #[serde(default)]
    pub default_repository_path: String,
    #[serde(default)]
    pub default_output_path: String,
    #[serde(default = "default_psadt_version")]
    pub psadt_version_preference: String,
    #[serde(default)]
    pub intune_win_app_util_path: String,
    #[serde(default = "default_language")]
    pub language: String,
    #[serde(default = "default_detection_mode")]
    pub default_detection_mode: String,
    #[serde(default = "default_log_root")]
    pub default_log_root: String,
    #[serde(default = "default_install_behavior")]
    pub default_install_behavior: String,
    #[serde(default = "default_restart_behavior")]
    pub default_restart_behavior: String,
    #[serde(default = "default_appearance")]
    pub appearance: String,
    #[serde(default = "default_accent_mode")]
    pub accent_mode: String,
    #[serde(default = "default_custom_accent")]
    pub custom_accent: String,
    #[serde(default = "default_true")]
    pub accent_on_title_bar: bool,
    #[serde(default)]
    pub compact_mode: bool,
    #[serde(default)]
    pub last_seen_version: String,
    #[serde(default)]
    pub update_channel: String,
    #[serde(default)]
    pub setup_complete: bool,
}

fn default_psadt_version() -> String {
    "4.1.8".to_string()
}
fn default_language() -> String {
    "English".to_string()
}
fn default_detection_mode() -> String {
    "Registry Tracking + Exact Version".to_string()
}
fn default_log_root() -> String {
    r"C:\ProgramData\Logs\Software".to_string()
}
fn default_install_behavior() -> String {
    "System".to_string()
}
fn default_restart_behavior() -> String {
    "Suppress".to_string()
}
fn default_appearance() -> String {
    "system".to_string()
}
fn default_accent_mode() -> String {
    "windows".to_string()
}
fn default_custom_accent() -> String {
    "#28A9E0".to_string()
}
fn default_true() -> bool {
    true
}

impl Default for AppConfig {
    fn default() -> Self {
        AppConfig {
            company_name: String::new(),
            author_name: String::new(),
            default_repository_path: String::new(),
            default_output_path: String::new(),
            psadt_version_preference: default_psadt_version(),
            intune_win_app_util_path: String::new(),
            language: default_language(),
            default_detection_mode: default_detection_mode(),
            default_log_root: default_log_root(),
            default_install_behavior: default_install_behavior(),
            default_restart_behavior: default_restart_behavior(),
            appearance: default_appearance(),
            accent_mode: default_accent_mode(),
            custom_accent: default_custom_accent(),
            accent_on_title_bar: true,
            compact_mode: false,
            last_seen_version: String::new(),
            update_channel: "Stable".to_string(),
            setup_complete: false,
        }
    }
}

fn legacy_config_dirs() -> Vec<PathBuf> {
    let program_data = std::env::var("ProgramData").unwrap_or_else(|_| r"C:\ProgramData".into());
    vec![
        PathBuf::from(&program_data).join("DeployCenter"),
        PathBuf::from(&program_data).join("PackageForge"),
        PathBuf::from(&program_data).join("PSADT Studio"),
    ]
}

pub fn config_dir() -> PathBuf {
    let program_data = std::env::var("ProgramData").unwrap_or_else(|_| r"C:\ProgramData".into());
    let new_dir = PathBuf::from(program_data).join("PSADT-A-Deploy-Center");
    let new_config = new_dir.join("config.json");
    if !new_config.exists() {
        let _ = std::fs::create_dir_all(&new_dir);
        for legacy_dir in legacy_config_dirs() {
            let legacy_config = legacy_dir.join("config.json");
            if legacy_config.exists() {
                let _ = std::fs::copy(&legacy_config, &new_config);
                break;
            }
        }
    }
    new_dir
}

pub fn config_path() -> PathBuf {
    config_dir().join("config.json")
}

pub fn load_config() -> AppConfig {
    let path = config_path();
    match std::fs::read_to_string(&path) {
        Ok(text) => serde_json::from_str::<AppConfig>(&text).unwrap_or_default(),
        Err(_) => AppConfig::default(),
    }
}

pub fn save_config(config: &AppConfig) -> Result<String, String> {
    let dir = config_dir();
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Cannot create config directory: {e}"))?;
    let path = config_path();
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Cannot serialize config: {e}"))?;
    std::fs::write(&path, json).map_err(|e| format!("Cannot write config: {e}"))?;
    Ok(path.to_string_lossy().to_string())
}
