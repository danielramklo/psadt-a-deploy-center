mod path_utils;
mod windows_theme;
mod build_pipeline;
mod config;
mod export;
mod installer_detect;
mod intune;
mod library;
mod msi;
mod powershell;
mod prereq;
mod security;
mod template;
mod web_lookup;
mod winget;

use tauri_plugin_opener::OpenerExt;
use path_utils::{is_windows_drive_absolute, path_to_user_string, strip_verbatim_prefix};
use build_pipeline::{
    request_build_cancel, run_build_pipeline, reset_build_cancel, BuildPipelineRequest,
    BuildPipelineResult,
};
use export::{ensure_psadt_template_cmd, export_package, ExportPackageRequest, ExportPackageResult};
use template::{download_latest_psadt_template, TemplateDownloadResult};
use intune::{build_intunewin, IntuneWinBuildRequest, IntuneWinBuildResult};
use library::{
    load_library, remove_library_entry, scan_repository, upsert_library_entry, analyze_psadt_package_folder,
    PackageLibrary,
    PackageLibraryEntry, DiscoveredPackage, RepositoryScanResult,
};
use msi::{extract_file_icon, read_exe_metadata, read_msi_metadata, ExeMetadata, MsiMetadata};
use installer_detect::{
    detect_installer_framework, test_silent_install, verify_silent_switch_web,
    InstallerDetectionResult, SilentTestRunResult, WebSilentVerifyResult,
};
use web_lookup::{
    check_psadt_update, fetch_icon_suggestions, fetch_online_description, fetch_online_icon,
    IconSuggestionsResult, OnlineDescriptionResult, OnlineIconResult, UpdateCheckResult,
};
use config::{load_config, save_config, AppConfig};
use prereq::{
    check_prerequisites, download_intunewin_tool, install_prerequisite, install_psadt_module,
    PrerequisiteReport, ToolDownloadResult,
};
use security::{analyze_executable_signature, read_asr_events, AsrEventsResult, ExeSignatureInfo};
use winget::{winget_lookup, WingetPackage};
use tauri::AppHandle;
use powershell::{
    get_powershell_info, run_powershell, validate_powershell_script, PowerShellInfo,
    PowerShellRunRequest, PowerShellRunResult, PsParserValidationResult,
};

#[tauri::command]
fn get_powershell_info_cmd() -> Result<PowerShellInfo, String> {
    get_powershell_info()
}

#[tauri::command]
fn run_powershell_cmd(request: PowerShellRunRequest) -> Result<PowerShellRunResult, String> {
    run_powershell(request)
}

#[tauri::command]
fn validate_powershell_script_cmd(script: String) -> PsParserValidationResult {
    validate_powershell_script(&script)
}

#[tauri::command]
fn analyze_executable_signature_cmd(file_path: String) -> ExeSignatureInfo {
    analyze_executable_signature(&file_path)
}

#[tauri::command]
fn read_asr_events_cmd() -> AsrEventsResult {
    read_asr_events()
}

#[tauri::command]
fn export_package_cmd(request: ExportPackageRequest) -> Result<ExportPackageResult, String> {
    export_package(request)
}

#[tauri::command]
fn ensure_psadt_template_cmd_handler() -> Result<String, String> {
    ensure_psadt_template_cmd()
}

#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| format!("Read failed: {e}"))
}

#[tauri::command]
async fn run_build_pipeline_cmd(
    app: AppHandle,
    request: BuildPipelineRequest,
) -> Result<BuildPipelineResult, String> {
    tauri::async_runtime::spawn_blocking(move || run_build_pipeline(&app, request))
        .await
        .map_err(|e| format!("Build task failed: {e}"))?
        .map_err(|e| format!("{}|{}", e.message, e.recommendation))
}

#[tauri::command]
fn cancel_build_cmd() {
    request_build_cancel();
}

#[tauri::command]
fn reset_build_cancel_cmd() {
    reset_build_cancel();
}

#[tauri::command]
fn read_msi_metadata_cmd(file_path: String) -> Result<MsiMetadata, String> {
    read_msi_metadata(&file_path)
}

#[tauri::command]
fn extract_file_icon_cmd(file_path: String, output_path: String) -> Result<String, String> {
    extract_file_icon(&file_path, &output_path)
}

#[tauri::command]
fn fetch_online_description_cmd(
    product_name: String,
    publisher: String,
    version: String,
) -> OnlineDescriptionResult {
    fetch_online_description(&product_name, &publisher, &version)
}

#[tauri::command]
fn fetch_online_icon_cmd(
    product_name: String,
    publisher: String,
    output_path: String,
) -> OnlineIconResult {
    fetch_online_icon(&product_name, &publisher, &output_path)
}

#[tauri::command]
fn detect_installer_framework_cmd(
    file_path: String,
    file_name: String,
) -> InstallerDetectionResult {
    detect_installer_framework(&file_path, &file_name)
}

#[tauri::command]
fn verify_silent_switch_web_cmd(
    product_name: String,
    original_file_name: String,
    local_switch: String,
) -> WebSilentVerifyResult {
    verify_silent_switch_web(&product_name, &original_file_name, &local_switch)
}

#[tauri::command]
fn test_silent_install_cmd(
    file_path: String,
    switches: String,
    timeout_secs: Option<u32>,
) -> SilentTestRunResult {
    test_silent_install(&file_path, &switches, timeout_secs.unwrap_or(45))
}

#[tauri::command]
fn fetch_icon_suggestions_cmd(
    product_name: String,
    publisher: String,
    installer_path: Option<String>,
    cache_dir: String,
) -> IconSuggestionsResult {
    fetch_icon_suggestions(
        &product_name,
        &publisher,
        installer_path.as_deref(),
        &cache_dir,
    )
}

#[tauri::command]
async fn check_psadt_update_cmd(current_version: String) -> UpdateCheckResult {
    tauri::async_runtime::spawn_blocking(move || check_psadt_update(&current_version))
        .await
        .unwrap_or_else(|_| UpdateCheckResult {
            success: false,
            current_version: String::new(),
            latest_version: String::new(),
            update_available: false,
            release_url: String::new(),
            release_notes: String::new(),
            message: "Update check failed to run.".to_string(),
        })
}

#[tauri::command]
fn load_app_config_cmd() -> AppConfig {
    load_config()
}

#[tauri::command]
fn save_app_config_cmd(config: AppConfig) -> Result<String, String> {
    save_config(&config)
}

#[tauri::command]
fn get_windows_theme_cmd() -> windows_theme::WindowsThemeInfo {
    windows_theme::get_windows_theme()
}

#[tauri::command]
async fn check_prerequisites_cmd(intune_util_path: String) -> PrerequisiteReport {
    tauri::async_runtime::spawn_blocking(move || check_prerequisites(&intune_util_path))
        .await
        .unwrap_or_else(|_| PrerequisiteReport {
            items: Vec::new(),
            all_required_ready: false,
        })
}

#[tauri::command]
async fn install_psadt_module_cmd() -> PowerShellRunResult {
    tauri::async_runtime::spawn_blocking(install_psadt_module)
        .await
        .unwrap_or_else(|_| PowerShellRunResult {
            exit_code: -1,
            stdout: String::new(),
            stderr: "Install task failed to run.".into(),
            shell_path: String::new(),
            shell_kind: String::new(),
        })
}

#[tauri::command]
async fn install_prerequisite_cmd(prereq_id: String) -> ToolDownloadResult {
    tauri::async_runtime::spawn_blocking(move || install_prerequisite(&prereq_id))
        .await
        .unwrap_or_else(|_| ToolDownloadResult {
            success: false,
            path: String::new(),
            message: "Install task failed to run.".into(),
        })
}

#[tauri::command]
async fn download_latest_psadt_template_cmd() -> TemplateDownloadResult {
    tauri::async_runtime::spawn_blocking(download_latest_psadt_template)
        .await
        .unwrap_or_else(|_| TemplateDownloadResult {
            success: false,
            version: String::new(),
            path: String::new(),
            message: "Template download task failed to run.".into(),
        })
}

#[tauri::command]
async fn winget_lookup_cmd(name: String, publisher: String) -> WingetPackage {
    tauri::async_runtime::spawn_blocking(move || winget_lookup(name, publisher))
        .await
        .unwrap_or_else(|_| WingetPackage {
            found: false,
            message: "Winget lookup task failed to run.".into(),
            ..Default::default()
        })
}

#[tauri::command]
async fn download_intunewin_tool_cmd() -> ToolDownloadResult {
    tauri::async_runtime::spawn_blocking(download_intunewin_tool)
        .await
        .unwrap_or_else(|_| ToolDownloadResult {
            success: false,
            path: String::new(),
            message: "Download task failed to run.".into(),
        })
}

#[tauri::command]
fn load_package_library_cmd() -> Result<PackageLibrary, String> {
    load_library()
}

#[tauri::command]
fn save_package_library_entry_cmd(entry: PackageLibraryEntry) -> Result<PackageLibrary, String> {
    upsert_library_entry(entry)
}

#[tauri::command]
fn remove_package_library_entry_cmd(id: String) -> Result<PackageLibrary, String> {
    remove_library_entry(id)
}

#[tauri::command]
fn scan_repository_cmd(root: String) -> Result<RepositoryScanResult, String> {
    scan_repository(root)
}

#[tauri::command]
fn analyze_psadt_package_folder_cmd(folder: String) -> Result<DiscoveredPackage, String> {
    analyze_psadt_package_folder(folder)
}

#[tauri::command]
fn delete_package_folder_cmd(path: String) -> Result<(), String> {
    let target = std::path::PathBuf::from(&path);
    if !target.exists() {
        return Ok(());
    }
    if !target.is_dir() {
        return Err(format!("Sökvägen är inte en mapp: {path}"));
    }
    // Basic guardrail: never delete a drive root or extremely short paths.
    let depth = target.components().count();
    if depth < 3 {
        return Err(format!("Vägrar ta bort en mapp så nära roten: {path}"));
    }
    std::fs::remove_dir_all(&target).map_err(|e| format!("Kunde inte ta bort mappen: {e}"))
}

#[tauri::command]
async fn build_intunewin_cmd(
    request: IntuneWinBuildRequest,
) -> Result<IntuneWinBuildResult, String> {
    tauri::async_runtime::spawn_blocking(move || build_intunewin(request))
        .await
        .map_err(|e| format!("IntuneWin-bygge misslyckades: {e}"))?
}

#[tauri::command]
fn read_exe_metadata_cmd(file_path: String) -> Result<ExeMetadata, String> {
    read_exe_metadata(&file_path)
}

#[tauri::command]
fn write_text_file_cmd(path: String, contents: String) -> Result<(), String> {
    let path = std::path::PathBuf::from(path);
    powershell::write_text_file(&path, &contents)
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct OpenPathResult {
    requested_path: String,
    resolved_path: String,
    exists: bool,
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct PathInspectionResult {
    requested_path: String,
    resolved_path: String,
    is_absolute: bool,
    exists: bool,
    is_file: bool,
    is_directory: bool,
    reason: String,
}

fn inspect_path_internal(requested: String) -> PathInspectionResult {
    if requested.is_empty() {
        return PathInspectionResult {
            requested_path: requested,
            resolved_path: String::new(),
            is_absolute: false,
            exists: false,
            is_file: false,
            is_directory: false,
            reason: "Path is empty.".to_string(),
        };
    }

    let input = strip_verbatim_prefix(&std::path::PathBuf::from(&requested));
    #[cfg(windows)]
    let is_absolute = is_windows_drive_absolute(&input);
    #[cfg(not(windows))]
    let is_absolute = input.is_absolute();

    if !is_absolute {
        return PathInspectionResult {
            requested_path: requested,
            resolved_path: String::new(),
            is_absolute: false,
            exists: false,
            is_file: false,
            is_directory: false,
            reason: "Path is not an absolute Windows path with drive letter.".to_string(),
        };
    }

    let exists = input.exists();
    let canonical = if exists {
        input.canonicalize().unwrap_or_else(|_| input.clone())
    } else {
        input.clone()
    };
    let display_path = path_to_user_string(&canonical);
    let is_file = canonical.is_file();
    let is_directory = canonical.is_dir();
    let reason = if !exists {
        "Path does not exist.".to_string()
    } else {
        String::new()
    };

    PathInspectionResult {
        requested_path: requested,
        resolved_path: display_path,
        is_absolute,
        exists,
        is_file,
        is_directory,
        reason,
    }
}

#[tauri::command]
fn inspect_path(path: String) -> Result<PathInspectionResult, String> {
    Ok(inspect_path_internal(path.trim().to_string()))
}

#[tauri::command]
fn open_path_safely(
    app: tauri::AppHandle,
    path: String,
    kind: String,
) -> Result<PathInspectionResult, String> {
    let inspected = inspect_path_internal(path.trim().to_string());
    let want_file = kind.eq_ignore_ascii_case("file");
    let want_folder = kind.eq_ignore_ascii_case("folder");

    let mut reason = inspected.reason.clone();
    if reason.is_empty() {
        if !inspected.is_absolute {
            reason = "Path is not an absolute Windows path with drive letter.".to_string();
        } else if !inspected.exists {
            reason = "Path does not exist.".to_string();
        } else if want_folder && !inspected.is_directory {
            reason = "Path is not a folder.".to_string();
        } else if want_file && !inspected.is_file {
            reason = "Path is not a file.".to_string();
        }
    }

    if !reason.is_empty() {
        return Ok(PathInspectionResult {
            reason,
            ..inspected
        });
    }

    app.opener()
        .open_path(&inspected.resolved_path, None::<&str>)
        .map_err(|e| format!("Failed to open path: {e}"))?;

    Ok(PathInspectionResult {
        reason: String::new(),
        ..inspected
    })
}

#[tauri::command]
fn open_path_in_explorer(app: tauri::AppHandle, path: String) -> Result<OpenPathResult, String> {
    let inspected = inspect_path_internal(path.trim().to_string());
    if !inspected.reason.is_empty() {
        return Err(format!(
            "{}\nRequested: {}\nResolved: {}",
            inspected.reason, inspected.requested_path, inspected.resolved_path
        ));
    }

    app.opener()
        .open_path(&inspected.resolved_path, None::<&str>)
        .map_err(|e| format!("Failed to open path: {e}"))?;

    Ok(OpenPathResult {
        requested_path: inspected.requested_path,
        resolved_path: inspected.resolved_path,
        exists: true,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            get_powershell_info_cmd,
            run_powershell_cmd,
            validate_powershell_script_cmd,
            analyze_executable_signature_cmd,
            read_asr_events_cmd,
            export_package_cmd,
            ensure_psadt_template_cmd_handler,
            run_build_pipeline_cmd,
            cancel_build_cmd,
            reset_build_cancel_cmd,
            read_msi_metadata_cmd,
            extract_file_icon_cmd,
            fetch_online_description_cmd,
            fetch_online_icon_cmd,
            fetch_icon_suggestions_cmd,
            check_psadt_update_cmd,
            load_app_config_cmd,
            save_app_config_cmd,
            get_windows_theme_cmd,
            check_prerequisites_cmd,
            install_psadt_module_cmd,
            install_prerequisite_cmd,
            winget_lookup_cmd,
            download_intunewin_tool_cmd,
            download_latest_psadt_template_cmd,
            detect_installer_framework_cmd,
            verify_silent_switch_web_cmd,
            test_silent_install_cmd,
            load_package_library_cmd,
            save_package_library_entry_cmd,
            remove_package_library_entry_cmd,
            scan_repository_cmd,
            analyze_psadt_package_folder_cmd,
            delete_package_folder_cmd,
            build_intunewin_cmd,
            read_exe_metadata_cmd,
            read_text_file,
            write_text_file_cmd,
            inspect_path,
            open_path_in_explorer,
            open_path_safely,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
