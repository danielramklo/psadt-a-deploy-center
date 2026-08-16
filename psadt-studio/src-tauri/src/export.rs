use crate::powershell::{copy_file_to_dir, write_text_file};
use crate::template::{copy_template_to, validate_psadt_package};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

const INTUNE_INSTALL_COMMAND: &str = "%SystemRoot%\\sysnative\\WindowsPowerShell\\v1.0\\powershell.exe -ExecutionPolicy Bypass -File .\\Invoke-AppDeployToolkit.ps1 -DeploymentType Install -DeployMode Silent";
const INTUNE_UNINSTALL_COMMAND: &str = "%SystemRoot%\\sysnative\\WindowsPowerShell\\v1.0\\powershell.exe -ExecutionPolicy Bypass -File .\\Invoke-AppDeployToolkit.ps1 -DeploymentType Uninstall -DeployMode Silent";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrandingAssetCopy {
    pub source_path: String,
    pub target_file_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportPackageRequest {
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
    pub client_log_path: String,
    pub package_documentation: Option<String>,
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
    pub confirmed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportPackageResult {
    pub deployment_path: String,
    pub files_folder: String,
    pub package_json_path: String,
    pub client_log_path: String,
    pub log: String,
}

fn sanitize_folder_name(name: &str) -> String {
    let invalid = ['<', '>', ':', '"', '/', '\\', '|', '?', '*'];
    let mut cleaned: String = name
        .chars()
        .map(|c| if invalid.contains(&c) { '_' } else { c })
        .collect();
    if cleaned.trim().is_empty() {
        cleaned = "PSADT-Deployment".to_string();
    }
    cleaned.trim().to_string()
}

fn sanitize_file_stem(name: &str) -> String {
    sanitize_folder_name(name).replace(' ', "_")
}

pub fn finalize_deployment(
    final_deployment_path: &Path,
    request: &ExportPackageRequest,
    log: &mut String,
) -> Result<ExportPackageResult, String> {
    let files_folder = final_deployment_path.join("Files");
    std::fs::create_dir_all(&files_folder).map_err(|e| format!("Cannot create Files folder: {e}"))?;

    for source in &request.source_file_paths {
        let source_path = PathBuf::from(source);
        if source_path.exists() {
            let copied = copy_file_to_dir(&source_path, &files_folder)?;
            log.push_str(&format!("Copied: {}\n", copied.display()));
        } else {
            log.push_str(&format!("Skipped missing file: {source}\n"));
        }
    }

    let assets_folder = final_deployment_path.join("Assets");
    std::fs::create_dir_all(&assets_folder).map_err(|e| format!("Cannot create Assets folder: {e}"))?;
    for asset in &request.branding_assets {
        let source_path = PathBuf::from(&asset.source_path);
        if !source_path.exists() {
            log.push_str(&format!("Skipped missing branding asset: {}\n", asset.source_path));
            continue;
        }
        let dest = assets_folder.join(&asset.target_file_name);
        std::fs::copy(&source_path, &dest)
            .map_err(|e| format!("Branding copy failed: {e}"))?;
        log.push_str(&format!("Branding asset: {}\n", dest.display()));
    }

    write_text_file(
        &final_deployment_path.join("Invoke-AppDeployToolkit.ps1"),
        &request.invoke_app_deploy_script,
    )?;
    log.push_str("Updated Invoke-AppDeployToolkit.ps1\n");

    if let Some(config) = &request.config_psd1_content {
        let config_path = final_deployment_path.join("Config").join("config.psd1");
        if config_path.parent().is_some() {
            write_text_file(&config_path, config)?;
            log.push_str("Updated Config\\config.psd1\n");
        }
    }

    let support_folder = final_deployment_path.join("SupportFiles");
    std::fs::create_dir_all(&support_folder)
        .map_err(|e| format!("Cannot create SupportFiles folder: {e}"))?;

    let package_json_path = support_folder.join("deploycenter.json");
    write_text_file(&package_json_path, &request.package_json)?;
    write_text_file(&final_deployment_path.join("deploycenter.json"), &request.package_json)?;

    if let Some(detection) = &request.detection_script {
        write_text_file(&support_folder.join("Detection-Intune.ps1"), detection)?;
        write_text_file(&support_folder.join("Detection-SCCM.ps1"), detection)?;
        log.push_str("Wrote detection scripts to SupportFiles\\\n");
    }

    if let Some(registry_detection) = &request.registry_detection_script {
        write_text_file(&support_folder.join("Detection.ps1"), registry_detection)?;
        log.push_str("Wrote SupportFiles\\Detection.ps1\n");
    }

    if let Some(sccm_detection) = &request.sccm_detection_script {
        write_text_file(&support_folder.join("SCCM-Detection.ps1"), sccm_detection)?;
        log.push_str("Wrote SupportFiles\\SCCM-Detection.ps1\n");
    }

    let intune_folder = final_deployment_path.join("IntuneWin");
    std::fs::create_dir_all(&intune_folder)
        .map_err(|e| format!("Cannot create Intune folder: {e}"))?;

    if let Some(info) = &request.intune_info {
        write_text_file(&intune_folder.join("Intune-Install-Info.txt"), info)?;
        log.push_str("Wrote IntuneWin\\Intune-Install-Info.txt\n");
    }

    if let Some(portal_desc) = &request.company_portal_description {
        write_text_file(&intune_folder.join("CompanyPortal-Description.md"), portal_desc)?;
        log.push_str("Wrote IntuneWin\\CompanyPortal-Description.md\n");
    }

    if let Some(dossier) = &request.dossier_html {
        write_text_file(&final_deployment_path.join("Package-Dossier.html"), dossier)?;
        log.push_str("Wrote Package-Dossier.html\n");
    }

    if let Some(doc) = &request.package_documentation {
        write_text_file(&support_folder.join("Package-Documentation.md"), doc)?;
        log.push_str("Wrote Package-Documentation.md\n");
    }

    if let Some(readme) = &request.readme_content {
        write_text_file(&final_deployment_path.join("README.md"), readme)?;
        log.push_str("Wrote README.md\n");
    }

    let detection_file_name = format!(
        "Detection_{}.ps1",
        sanitize_file_stem(&request.deployment_name)
    );
    let detection_at_root = final_deployment_path.join(&detection_file_name);
    if let Some(registry_detection) = &request.registry_detection_script {
        write_text_file(&detection_at_root, registry_detection)?;
        log.push_str(&format!("Wrote {}\n", detection_file_name));
    } else if let Some(detection) = &request.detection_script {
        write_text_file(&detection_at_root, detection)?;
        log.push_str(&format!("Wrote {}\n", detection_file_name));
    }

    write_text_file(
        &final_deployment_path.join("IntuneInstallCommand.txt"),
        INTUNE_INSTALL_COMMAND,
    )?;
    write_text_file(
        &final_deployment_path.join("IntuneUninstallCommand.txt"),
        INTUNE_UNINSTALL_COMMAND,
    )?;
    let readme_intune = [
        format!("App name: {}", request.deployment_name),
        "Installer type: PSADT package".to_string(),
        "Installer file: Invoke-AppDeployToolkit.exe".to_string(),
        String::new(),
        "Install command:".to_string(),
        INTUNE_INSTALL_COMMAND.to_string(),
        String::new(),
        "Uninstall command:".to_string(),
        INTUNE_UNINSTALL_COMMAND.to_string(),
        String::new(),
        format!("Detection script filename: {}", detection_file_name),
        "Detection settings:".to_string(),
        "- Use custom detection script".to_string(),
        "- Run script as 32-bit process: No".to_string(),
        "- Enforce script signature check: No (unless signed)".to_string(),
        String::new(),
        "Recommended Intune assignment notes: Start with pilot group before production.".to_string(),
        format!("Output path: {}", final_deployment_path.to_string_lossy()),
        format!("Build date: {}", chrono::Local::now().format("%Y-%m-%d %H:%M:%S")),
    ]
    .join("\n");
    write_text_file(&final_deployment_path.join("README_Intune.txt"), &readme_intune)?;
    log.push_str("Wrote IntuneInstallCommand.txt / IntuneUninstallCommand.txt / README_Intune.txt\n");

    if let (Some(icon_path), Some(icon_name)) = (
        request.portal_icon_path.as_ref(),
        request.portal_icon_file_name.as_ref(),
    ) {
        let source = PathBuf::from(icon_path);
        if source.exists() {
            let dest = support_folder.join(icon_name);
            std::fs::copy(&source, &dest).map_err(|e| format!("Portal icon copy failed: {e}"))?;
            log.push_str(&format!("Portal icon: {}\n", dest.display()));
        }
    }

    validate_psadt_package(final_deployment_path)?;

    log.push_str(&format!(
        "Deployment exported to: {}\n",
        final_deployment_path.display()
    ));

    Ok(ExportPackageResult {
        deployment_path: final_deployment_path.to_string_lossy().to_string(),
        files_folder: files_folder.to_string_lossy().to_string(),
        package_json_path: package_json_path.to_string_lossy().to_string(),
        client_log_path: request.client_log_path.clone(),
        log: log.clone(),
    })
}

pub fn export_package(request: ExportPackageRequest) -> Result<ExportPackageResult, String> {
    if !request.confirmed {
        return Err("Export blocked: user confirmation is required.".to_string());
    }

    let output_root = PathBuf::from(&request.output_folder);
    if request.output_folder.trim().is_empty() {
        return Err("Output folder is required.".to_string());
    }

    std::fs::create_dir_all(&output_root).map_err(|e| format!("Cannot create output folder: {e}"))?;

    let deployment_name = sanitize_folder_name(&request.deployment_name);
    let final_deployment_path = output_root.join(&deployment_name);

    let mut log = String::new();
    log.push_str("Copying PSADT v4 template...\n");
    copy_template_to(&final_deployment_path)?;

    finalize_deployment(&final_deployment_path, &request, &mut log)
}

pub fn ensure_psadt_template_cmd() -> Result<String, String> {
    let path = crate::template::ensure_psadt_template()?;
    Ok(path.to_string_lossy().to_string())
}
