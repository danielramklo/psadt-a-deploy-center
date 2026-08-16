use crate::export::{finalize_deployment, BrandingAssetCopy, ExportPackageRequest};
use crate::path_utils::{is_windows_drive_absolute, path_to_user_string};
use crate::template::write_build_log;
use crate::template::{copy_template_to, validate_psadt_package};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Instant;
use tauri::{AppHandle, Emitter};

static BUILD_CANCEL_REQUESTED: AtomicBool = AtomicBool::new(false);

fn rollback_deployment(path: &PathBuf) {
    if path.exists() {
        let _ = std::fs::remove_dir_all(path);
    }
}

pub fn request_build_cancel() {
    BUILD_CANCEL_REQUESTED.store(true, Ordering::SeqCst);
}

pub fn reset_build_cancel() {
    BUILD_CANCEL_REQUESTED.store(false, Ordering::SeqCst);
}

fn check_cancelled(
    app: &AppHandle,
    rollback_path: Option<&PathBuf>,
) -> Result<(), BuildErrorInfo> {
    if BUILD_CANCEL_REQUESTED.load(Ordering::SeqCst) {
        if let Some(path) = rollback_path {
            rollback_deployment(path);
        }
        let err = cancelled_error("cancelled", "Build cancelled");
        let _ = app.emit(
            "build-complete",
            BuildCompleteEvent {
                success: false,
                result: None,
                error: Some(err.clone()),
            },
        );
        return Err(err);
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildPipelineRequest {
    pub package_json: String,
    pub invoke_app_deploy_script: String,
    pub config_psd1_content: Option<String>,
    pub detection_script: Option<String>,
    pub output_folder: String,
    pub deployment_name: String,
    pub source_file_paths: Vec<String>,
    pub branding_assets: Vec<BrandingAssetCopy>,
    pub portal_icon_path: Option<String>,
    pub portal_icon_file_name: Option<String>,
    pub application_name: String,
    pub application_version: String,
    pub detection_type: String,
    pub client_log_path: String,
    pub package_documentation: Option<String>,
    pub build_intune_win: bool,
    pub intune_win_app_util_path: Option<String>,
    pub readme_content: Option<String>,
    pub registry_detection_script: Option<String>,
    #[serde(default)]
    pub sccm_detection_script: Option<String>,
    #[serde(default)]
    pub company_portal_description: Option<String>,
    #[serde(default)]
    pub dossier_html: Option<String>,
    #[serde(default)]
    pub intune_info: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildPipelineResult {
    pub deployment_path: String,
    pub project_root_path: String,
    pub package_build_path: String,
    pub package_folder: String,
    pub intune_folder: String,
    pub intune_win_output_path: String,
    pub intune_win_file_path: String,
    pub detection_script_path: String,
    pub invoke_app_deploy_toolkit_path: String,
    pub readme_path: String,
    pub documentation_path: String,
    pub dossier_path: String,
    pub intune_install_info_path: String,
    pub readme_intune_path: String,
    pub intune_install_command_file_path: String,
    pub intune_uninstall_command_file_path: String,
    pub client_log_path: String,
    pub package_name: String,
    pub version: String,
    pub build_time_ms: u64,
    pub detection_type: String,
    pub psadt_version: String,
    pub log: String,
}

fn absolute_existing_path(path: &Path, must_be_file: bool) -> String {
    #[cfg(windows)]
    if !is_windows_drive_absolute(path) {
        return String::new();
    }
    #[cfg(not(windows))]
    if !path.is_absolute() {
        return String::new();
    }
    if !path.exists() {
        return String::new();
    }
    if must_be_file {
        if !path.is_file() {
            return String::new();
        }
    } else if !path.is_dir() {
        return String::new();
    }
    path_to_user_string(path)
}

fn resolve_detection_script_path(deployment_path: &Path) -> String {
    let support_detection = deployment_path.join("SupportFiles").join("Detection.ps1");
    if support_detection.is_file() {
        return absolute_existing_path(&support_detection, true);
    }
    if let Ok(entries) = std::fs::read_dir(deployment_path) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with("Detection_") && name.to_ascii_lowercase().ends_with(".ps1") {
                return absolute_existing_path(&path, true);
            }
        }
    }
    String::new()
}

fn resolve_build_artifact_paths(deployment_path: &PathBuf) -> BuildPipelineResult {
    let mut package_folder = absolute_existing_path(deployment_path, false);
    if package_folder.is_empty() && deployment_path.exists() && deployment_path.is_dir() {
        package_folder = path_to_user_string(deployment_path);
    }
    let intune_folder = absolute_existing_path(&deployment_path.join("IntuneWin"), false);
    BuildPipelineResult {
        deployment_path: package_folder.clone(),
        project_root_path: package_folder.clone(),
        package_build_path: package_folder.clone(),
        package_folder: package_folder.clone(),
        intune_folder: intune_folder.clone(),
        intune_win_output_path: intune_folder,
        intune_win_file_path: String::new(),
        detection_script_path: resolve_detection_script_path(deployment_path),
        invoke_app_deploy_toolkit_path: absolute_existing_path(
            &deployment_path.join("Invoke-AppDeployToolkit.ps1"),
            true,
        ),
        readme_path: absolute_existing_path(&deployment_path.join("README.md"), true),
        documentation_path: absolute_existing_path(&deployment_path.join("README.md"), true),
        dossier_path: absolute_existing_path(&deployment_path.join("Package-Dossier.html"), true),
        intune_install_info_path: absolute_existing_path(
            &deployment_path.join("IntuneWin").join("Intune-Install-Info.txt"),
            true,
        ),
        readme_intune_path: absolute_existing_path(
            &deployment_path.join("README_Intune.txt"),
            true,
        ),
        intune_install_command_file_path: absolute_existing_path(
            &deployment_path.join("IntuneInstallCommand.txt"),
            true,
        ),
        intune_uninstall_command_file_path: absolute_existing_path(
            &deployment_path.join("IntuneUninstallCommand.txt"),
            true,
        ),
        client_log_path: String::new(),
        package_name: String::new(),
        version: String::new(),
        build_time_ms: 0,
        detection_type: String::new(),
        psadt_version: String::new(),
        log: String::new(),
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildProgressEvent {
    pub step_id: String,
    pub step_label: String,
    pub step_status: String,
    pub percent: u8,
    pub message: String,
    pub log_line: Option<String>,
    pub eta_seconds: Option<u32>,
    pub phase: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildCompleteEvent {
    pub success: bool,
    pub result: Option<BuildPipelineResult>,
    pub error: Option<BuildErrorInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildErrorInfo {
    pub step_id: String,
    pub step_label: String,
    pub message: String,
    pub recommendation: String,
}

struct PipelineContext<'a> {
    app: &'a AppHandle,
    started: Instant,
    step_index: usize,
    total_steps: usize,
    log_buffer: String,
}

impl<'a> PipelineContext<'a> {
    fn new(app: &'a AppHandle, total_steps: usize) -> Self {
        Self {
            app,
            started: Instant::now(),
            step_index: 0,
            total_steps,
            log_buffer: String::new(),
        }
    }

    fn eta_seconds(&self) -> u32 {
        let elapsed = self.started.elapsed().as_secs_f64();
        if self.step_index == 0 {
            return 30;
        }
        let per_step = elapsed / self.step_index as f64;
        let remaining = per_step * (self.total_steps - self.step_index) as f64;
        remaining.ceil().max(1.0) as u32
    }

    fn append_log(&mut self, line: &str) {
        let stamp = chrono::Local::now().format("%H:%M:%S");
        let formatted = format!("[{stamp}] {line}");
        self.log_buffer.push_str(&formatted);
        self.log_buffer.push('\n');
        let _ = self.app.emit(
            "build-progress",
            BuildProgressEvent {
                step_id: String::new(),
                step_label: String::new(),
                step_status: String::new(),
                percent: self.percent(),
                message: String::new(),
                log_line: Some(formatted),
                eta_seconds: Some(self.eta_seconds()),
                phase: "running".to_string(),
            },
        );
    }

    fn percent(&self) -> u8 {
        if self.total_steps == 0 {
            return 0;
        }
        ((self.step_index as f32 / self.total_steps as f32) * 100.0)
            .round()
            .min(100.0) as u8
    }

    fn emit_step(
        &mut self,
        step_id: &str,
        step_label: &str,
        step_status: &str,
        message: &str,
    ) {
        let _ = self.app.emit(
            "build-progress",
            BuildProgressEvent {
                step_id: step_id.to_string(),
                step_label: step_label.to_string(),
                step_status: step_status.to_string(),
                percent: self.percent(),
                message: message.to_string(),
                log_line: None,
                eta_seconds: Some(self.eta_seconds()),
                phase: "running".to_string(),
            },
        );
    }

    fn begin_step(&mut self, step_id: &str, step_label: &str, message: &str) {
        self.emit_step(step_id, step_label, "running", message);
        self.append_log(message);
    }

    fn complete_step(&mut self, step_id: &str, step_label: &str, message: &str) {
        self.step_index += 1;
        self.emit_step(step_id, step_label, "done", message);
        self.append_log(message);
    }

    fn fail_step(&mut self, step_id: &str, step_label: &str, message: &str) {
        self.emit_step(step_id, step_label, "error", message);
        self.append_log(&format!("ERROR: {message}"));
    }
}

const STEPS: [(&str, &str); 10] = [
    ("validate_config", "Preparing package"),
    ("ensure_template", "Preparing PSADT v4 template"),
    ("read_metadata", "Reading package metadata"),
    ("copy_template", "Generating PSADT script"),
    ("generate_scripts", "Writing registry tracking"),
    ("apply_branding", "Applying branding"),
    ("generate_detection", "Generating detection script"),
    ("finalize_package", "Creating package & documentation"),
    ("final_validation", "Validating package"),
    ("complete", "Finalizing"),
];

pub fn run_build_pipeline(
    app: &AppHandle,
    request: BuildPipelineRequest,
) -> Result<BuildPipelineResult, BuildErrorInfo> {
    reset_build_cancel();
    let started = Instant::now();
    let mut ctx = PipelineContext::new(app, STEPS.len());
    let psadt_version = String::from("4.1.8");

    ctx.append_log("Starting build...");
    let _ = app.emit(
        "build-progress",
        BuildProgressEvent {
            step_id: String::new(),
            step_label: String::new(),
            step_status: String::new(),
            percent: 0,
            message: "Starting build...".to_string(),
            log_line: Some("[--:--:--] Starting build...".to_string()),
            eta_seconds: Some(30),
            phase: "running".to_string(),
        },
    );

    ctx.begin_step(
        STEPS[0].0,
        STEPS[0].1,
        "Analyzing package configuration...",
    );
    if let Err(e) = validate_config(&request) {
        return fail_build(app, &mut ctx, STEPS[0].0, STEPS[0].1, &e);
    }
    if let Err(e) = check_cancelled(app, None) {
        return Err(e);
    }
    ctx.complete_step(STEPS[0].0, STEPS[0].1, "Package configuration validated.");

    ctx.begin_step(STEPS[1].0, STEPS[1].1, "Checking PSADT v4 template...");
    if let Err(e) = crate::template::ensure_psadt_template() {
        return fail_build(app, &mut ctx, STEPS[1].0, STEPS[1].1, &e);
    }
    if let Err(e) = check_cancelled(app, None) {
        return Err(e);
    }
    ctx.complete_step(STEPS[1].0, STEPS[1].1, "PSADT v4 template ready.");

    ctx.begin_step(STEPS[2].0, STEPS[2].1, "Reading package metadata...");
    ctx.append_log(&format!(
        "Package: {} v{}",
        request.application_name, request.application_version
    ));
    if let Err(e) = check_cancelled(app, None) {
        return Err(e);
    }
    ctx.complete_step(STEPS[2].0, STEPS[2].1, "Package metadata loaded.");

    let output_root = PathBuf::from(&request.output_folder);
    let deployment_name = sanitize_name(&request.deployment_name);
    let mut deployment_path = output_root.join(&deployment_name);

    if let Err(e) = std::fs::create_dir_all(&output_root) {
        return fail_build(
            app,
            &mut ctx,
            STEPS[3].0,
            STEPS[3].1,
            &format!("Cannot create output folder: {e}"),
        );
    }

    ctx.begin_step(STEPS[3].0, STEPS[3].1, "Copying PSADT v4 template...");
    if let Err(e) = copy_template_to(&deployment_path) {
        return fail_build(app, &mut ctx, STEPS[3].0, STEPS[3].1, &e);
    }
    if let Err(e) = check_cancelled(app, Some(&deployment_path)) {
        return Err(e);
    }
    ctx.complete_step(STEPS[3].0, STEPS[3].1, "Template copied.");

    ctx.begin_step(STEPS[4].0, STEPS[4].1, "Writing registry tracking values...");
    if request.invoke_app_deploy_script.trim().is_empty() {
        return fail_build(
            app,
            &mut ctx,
            STEPS[4].0,
            STEPS[4].1,
            "Invoke-AppDeployToolkit.ps1 content is empty.",
        );
    }
    if let Err(e) = check_cancelled(app, Some(&deployment_path)) {
        return Err(e);
    }
    ctx.complete_step(STEPS[4].0, STEPS[4].1, "Deployment script ready.");

    ctx.begin_step(STEPS[5].0, STEPS[5].1, "Applying global PSADT branding...");
    if let Err(e) = check_cancelled(app, Some(&deployment_path)) {
        return Err(e);
    }
    ctx.complete_step(
        STEPS[5].0,
        STEPS[5].1,
        &format!("{} branding asset(s) queued.", request.branding_assets.len()),
    );

    ctx.begin_step(STEPS[6].0, STEPS[6].1, "Creating detection scripts...");
    if let Err(e) = check_cancelled(app, Some(&deployment_path)) {
        return Err(e);
    }
    ctx.complete_step(
        STEPS[6].0,
        STEPS[6].1,
        &format!("Detection type: {}", request.detection_type),
    );

    ctx.begin_step(STEPS[7].0, STEPS[7].1, "Finalizing package...");
    let export_req = ExportPackageRequest {
        package_json: request.package_json.clone(),
        invoke_app_deploy_script: request.invoke_app_deploy_script.clone(),
        config_psd1_content: request.config_psd1_content.clone(),
        detection_script: request.detection_script.clone(),
        output_folder: request.output_folder.clone(),
        deployment_name: request.deployment_name.clone(),
        source_file_paths: request.source_file_paths.clone(),
        branding_assets: request.branding_assets.clone(),
        portal_icon_path: request.portal_icon_path.clone(),
        portal_icon_file_name: request.portal_icon_file_name.clone(),
        client_log_path: request.client_log_path.clone(),
        package_documentation: request.package_documentation.clone(),
        readme_content: request.readme_content.clone(),
        registry_detection_script: request.registry_detection_script.clone(),
        sccm_detection_script: request.sccm_detection_script.clone(),
        company_portal_description: request.company_portal_description.clone(),
        dossier_html: request.dossier_html.clone(),
        intune_info: request.intune_info.clone(),
        confirmed: true,
    };

    let mut finalize_log = String::new();
    match finalize_deployment(&deployment_path, &export_req, &mut finalize_log) {
        Ok(r) => {
            deployment_path = PathBuf::from(&r.deployment_path);
            ctx.log_buffer.push_str(&finalize_log);
        }
        Err(e) => return fail_build(app, &mut ctx, STEPS[7].0, STEPS[7].1, &e),
    }
    // Always provide an IntuneWin output folder in the finished package.
    let _ = std::fs::create_dir_all(deployment_path.join("IntuneWin"));
    if let Err(e) = check_cancelled(app, Some(&deployment_path)) {
        return Err(e);
    }
    ctx.complete_step(STEPS[7].0, STEPS[7].1, "Package finalized.");

    ctx.begin_step(STEPS[8].0, STEPS[8].1, "Final validation...");
    if let Err(e) = validate_psadt_package(&deployment_path) {
        return fail_build(app, &mut ctx, STEPS[8].0, STEPS[8].1, &e);
    }
    if let Err(e) = check_cancelled(app, Some(&deployment_path)) {
        return Err(e);
    }
    ctx.complete_step(STEPS[8].0, STEPS[8].1, "PSADT v4 structure validated.");

    ctx.begin_step(STEPS[9].0, STEPS[9].1, "Finalizing...");
    let _ = write_build_log(&deployment_path, &ctx.log_buffer);
    let build_time_ms = started.elapsed().as_millis() as u64;

    let deployment_path = deployment_path
        .canonicalize()
        .unwrap_or(deployment_path);
    let mut result = resolve_build_artifact_paths(&deployment_path);
    result.client_log_path = request.client_log_path.clone();
    result.package_name = request.application_name.clone();
    result.version = request.application_version.clone();
    result.build_time_ms = build_time_ms;
    result.detection_type = request.detection_type.clone();
    result.psadt_version = psadt_version;
    result.log = ctx.log_buffer.clone();

    ctx.complete_step(STEPS[9].0, STEPS[9].1, "Packaging complete.");
    ctx.append_log("Packaging complete.");

    let _ = app.emit(
        "build-progress",
        BuildProgressEvent {
            step_id: "complete".to_string(),
            step_label: "Complete".to_string(),
            step_status: "done".to_string(),
            percent: 100,
            message: "Build completed successfully.".to_string(),
            log_line: None,
            eta_seconds: Some(0),
            phase: "success".to_string(),
        },
    );

    let _ = app.emit(
        "build-complete",
        BuildCompleteEvent {
            success: true,
            result: Some(result.clone()),
            error: None,
        },
    );

    Ok(result)
}

fn sanitize_name(name: &str) -> String {
    let invalid = ['<', '>', ':', '"', '/', '\\', '|', '?', '*'];
    name.chars()
        .map(|c| if invalid.contains(&c) { '_' } else { c })
        .collect::<String>()
        .trim()
        .to_string()
}

fn validate_config(req: &BuildPipelineRequest) -> Result<(), String> {
    if req.output_folder.trim().is_empty() {
        return Err("Output folder is required.".to_string());
    }
    if req.application_name.trim().is_empty() {
        return Err("Application name is required.".to_string());
    }
    if req.invoke_app_deploy_script.trim().is_empty() {
        return Err("Invoke-AppDeployToolkit.ps1 content is required.".to_string());
    }
    Ok(())
}

fn cancelled_error(step_id: &str, step_label: &str) -> BuildErrorInfo {
    BuildErrorInfo {
        step_id: step_id.to_string(),
        step_label: step_label.to_string(),
        message: "Build cancelled by user.".to_string(),
        recommendation: "Restart the build when you are ready.".to_string(),
    }
}

fn fail_build(
    app: &AppHandle,
    ctx: &mut PipelineContext,
    step_id: &str,
    step_label: &str,
    message: &str,
) -> Result<BuildPipelineResult, BuildErrorInfo> {
    ctx.fail_step(step_id, step_label, message);
    let recommendation = recommendation_for_error(message);
    let err = BuildErrorInfo {
        step_id: step_id.to_string(),
        step_label: step_label.to_string(),
        message: message.to_string(),
        recommendation,
    };
    let _ = app.emit(
        "build-complete",
        BuildCompleteEvent {
            success: false,
            result: None,
            error: Some(err.clone()),
        },
    );
    let _ = app.emit(
        "build-progress",
        BuildProgressEvent {
            step_id: step_id.to_string(),
            step_label: step_label.to_string(),
            step_status: "error".to_string(),
            percent: ctx.percent(),
            message: message.to_string(),
            log_line: None,
            eta_seconds: Some(0),
            phase: "error".to_string(),
        },
    );
    Err(err)
}

fn recommendation_for_error(message: &str) -> String {
    let lower = message.to_lowercase();
    if lower.contains("output folder") {
        return "Select an output folder under App Information or the Build step.".to_string();
    }
    if lower.contains("template") || lower.contains("download") {
        return "Check your internet connection and try again. The template downloads to %ProgramData%\\DeployCenter\\Templates.".to_string();
    }
    if lower.contains("forbidden") || lower.contains("invalid package") {
        return "Report the error — the package must not contain DeployCenter or Generated folders.".to_string();
    }
    if lower.contains("cancelled") {
        return "Restart the build when you are ready.".to_string();
    }
    "Check the log, fix the error and try again.".to_string()
}
