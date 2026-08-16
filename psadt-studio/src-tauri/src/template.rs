use crate::powershell::{run_powershell, write_text_file, PowerShellRunRequest};
use std::path::{Path, PathBuf};

const TEMPLATE_URL: &str =
    "https://github.com/PSAppDeployToolkit/PSAppDeployToolkit/releases/download/4.1.8/PSAppDeployToolkit_Template_v4.zip";
const TEMPLATE_FOLDER: &str = "PSAppDeployToolkit_Template_v4";

pub fn program_data_template_dir() -> PathBuf {
    let program_data = std::env::var("ProgramData").unwrap_or_else(|_| r"C:\ProgramData".into());
    PathBuf::from(program_data)
        .join("PSADT Studio")
        .join("Templates")
        .join(TEMPLATE_FOLDER)
}

pub fn ensure_psadt_template() -> Result<PathBuf, String> {
    let template_dir = program_data_template_dir();
    let invoke_script = template_dir.join("Invoke-AppDeployToolkit.ps1");
    if invoke_script.exists() {
        return Ok(template_dir);
    }
    // Try the latest official release first; fall back to the pinned URL.
    if let Ok((_, url)) = latest_psadt_template_url() {
        if download_template_from_url(&url, &template_dir).is_ok() && invoke_script.exists() {
            return Ok(template_dir);
        }
    }
    download_template_from_url(TEMPLATE_URL, &template_dir)?;
    if !invoke_script.exists() {
        return Err("Template download completed but Invoke-AppDeployToolkit.ps1 is missing.".into());
    }
    Ok(template_dir)
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateDownloadResult {
    pub success: bool,
    pub version: String,
    pub path: String,
    pub message: String,
}

/// Query the GitHub API for the latest PSAppDeployToolkit release and return
/// (tag, download URL of the v4 template zip asset).
pub fn latest_psadt_template_url() -> Result<(String, String), String> {
    let client = reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .user_agent("DeployCenter/1.0")
        .build()
        .map_err(|e| format!("Network client error: {e}"))?;

    let resp = client
        .get("https://api.github.com/repos/PSAppDeployToolkit/PSAppDeployToolkit/releases/latest")
        .header("Accept", "application/vnd.github+json")
        .send()
        .map_err(|e| format!("GitHub request failed: {e}"))?;

    let json: serde_json::Value = resp
        .json()
        .map_err(|e| format!("Cannot parse GitHub response: {e}"))?;

    let tag = json
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim_start_matches('v')
        .to_string();

    let assets = json
        .get("assets")
        .and_then(|v| v.as_array())
        .ok_or_else(|| "No release assets found.".to_string())?;

    // Prefer the v4 template zip; otherwise any "Template*.zip".
    let mut chosen: Option<String> = None;
    for asset in assets {
        let name = asset.get("name").and_then(|v| v.as_str()).unwrap_or("");
        let url = asset
            .get("browser_download_url")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        if url.is_empty() {
            continue;
        }
        let lname = name.to_lowercase();
        if lname.contains("template") && lname.ends_with(".zip") {
            if lname.contains("v4") {
                chosen = Some(url.to_string());
                break;
            }
            chosen.get_or_insert_with(|| url.to_string());
        }
    }

    match chosen {
        Some(url) => Ok((tag, url)),
        None => Err("No PSADT template asset found in the latest release.".to_string()),
    }
}

/// Download and (re)install the latest official PSADT v4 template.
pub fn download_latest_psadt_template() -> TemplateDownloadResult {
    let template_dir = program_data_template_dir();
    let (tag, url) = match latest_psadt_template_url() {
        Ok(v) => v,
        Err(e) => {
            // Fall back to the pinned template URL.
            return match download_template_from_url(TEMPLATE_URL, &template_dir) {
                Ok(_) => TemplateDownloadResult {
                    success: true,
                    version: "4.1.8".into(),
                    path: template_dir.to_string_lossy().to_string(),
                    message: format!("Latest lookup failed ({e}); installed bundled v4.1.8 template."),
                },
                Err(e2) => TemplateDownloadResult {
                    success: false,
                    version: String::new(),
                    path: String::new(),
                    message: e2,
                },
            };
        }
    };

    match download_template_from_url(&url, &template_dir) {
        Ok(_) => TemplateDownloadResult {
            success: true,
            version: if tag.is_empty() { "latest".into() } else { tag },
            path: template_dir.to_string_lossy().to_string(),
            message: "Latest PSADT template installed.".into(),
        },
        Err(e) => TemplateDownloadResult {
            success: false,
            version: String::new(),
            path: String::new(),
            message: e,
        },
    }
}

/// Download a template zip from `url` and extract it into `template_dir`.
fn download_template_from_url(url: &str, template_dir: &Path) -> Result<PathBuf, String> {
    let invoke_script = template_dir.join("Invoke-AppDeployToolkit.ps1");

    std::fs::create_dir_all(template_dir)
        .map_err(|e| format!("Cannot create template directory: {e}"))?;

    let zip_path = template_dir
        .parent()
        .unwrap_or(template_dir)
        .join("PSAppDeployToolkit_Template_v4.zip");

    let escaped_zip = crate::powershell::escape_ps_single_quoted(&zip_path.to_string_lossy());
    let escaped_dest = crate::powershell::escape_ps_single_quoted(&template_dir.to_string_lossy());
    let escaped_url = crate::powershell::escape_ps_single_quoted(url);

    let script = format!(
        r#"
$ErrorActionPreference = 'Stop'
$url = '{escaped_url}'
$zip = '{escaped_zip}'
$dest = '{escaped_dest}'
$parent = Split-Path -Parent $dest
if (-not (Test-Path $parent)) {{ New-Item -ItemType Directory -Path $parent -Force | Out-Null }}
Write-Host "Downloading PSADT v4 template..."
Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
if (Test-Path $dest) {{ Remove-Item -LiteralPath $dest -Recurse -Force }}
New-Item -ItemType Directory -Path $dest -Force | Out-Null
Expand-Archive -LiteralPath $zip -DestinationPath $dest -Force
$inner = Get-ChildItem -LiteralPath $dest -Directory | Where-Object {{ $_.Name -like 'PSAppDeployToolkit*' -or (Test-Path (Join-Path $_.FullName 'Invoke-AppDeployToolkit.ps1')) }} | Select-Object -First 1
if ($inner -and (Test-Path (Join-Path $inner.FullName 'Invoke-AppDeployToolkit.ps1'))) {{
    Get-ChildItem -LiteralPath $inner.FullName -Force | ForEach-Object {{
        Move-Item -LiteralPath $_.FullName -Destination $dest -Force
    }}
    Remove-Item -LiteralPath $inner.FullName -Recurse -Force -ErrorAction SilentlyContinue
}}
if (-not (Test-Path (Join-Path $dest 'Invoke-AppDeployToolkit.ps1'))) {{
    throw 'Invoke-AppDeployToolkit.ps1 not found after template extraction.'
}}
"OK"
"#,
        escaped_url = escaped_url,
        escaped_zip = escaped_zip,
        escaped_dest = escaped_dest,
    );

    let result = run_powershell(PowerShellRunRequest {
        script,
        working_directory: None,
        confirmed: true,
    })?;

    if result.exit_code != 0 || !result.stdout.contains("OK") {
        return Err(format!(
            "Failed to download PSADT template:\n{}",
            result.stderr.trim()
        ));
    }

    if !invoke_script.exists() {
        return Err(
            "Template download completed but Invoke-AppDeployToolkit.ps1 is missing.".into(),
        );
    }

    Ok(template_dir.to_path_buf())
}

pub fn copy_template_to(destination: &Path) -> Result<(), String> {
    let template_dir = ensure_psadt_template()?;
    if destination.exists() {
        std::fs::remove_dir_all(destination)
            .map_err(|e| format!("Cannot reset deployment folder: {e}"))?;
    }
    copy_dir_recursive(&template_dir, destination)?;
    Ok(())
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    std::fs::create_dir_all(dst).map_err(|e| format!("Cannot create {}: {e}", dst.display()))?;
    for entry in std::fs::read_dir(src).map_err(|e| format!("Cannot read {}: {e}", src.display()))?
    {
        let entry = entry.map_err(|e| e.to_string())?;
        let file_type = entry.file_type().map_err(|e| e.to_string())?;
        let target = dst.join(entry.file_name());
        if file_type.is_dir() {
            copy_dir_recursive(&entry.path(), &target)?;
        } else {
            std::fs::copy(entry.path(), &target)
                .map_err(|e| format!("Copy failed {}: {e}", entry.path().display()))?;
        }
    }
    Ok(())
}

const FORBIDDEN_DIRS: [&str; 3] = ["PSADTStudio", "PSADTStudioData", "Generated"];

const REQUIRED_PATHS: [&str; 6] = [
    "Invoke-AppDeployToolkit.ps1",
    "Invoke-AppDeployToolkit.exe",
    "Files",
    "PSAppDeployToolkit",
    "Config",
    "Assets",
];

pub fn validate_psadt_package(deployment_path: &Path) -> Result<(), String> {
    for required in REQUIRED_PATHS {
        let path = deployment_path.join(required);
        if !path.exists() {
            return Err(format!("Missing required PSADT path: {required}"));
        }
    }

    for forbidden in FORBIDDEN_DIRS {
        if deployment_path.join(forbidden).exists() {
            return Err(format!(
                "Invalid package layout: forbidden folder '{forbidden}' must not exist in output."
            ));
        }
    }

    Ok(())
}

pub fn write_build_log(deployment_path: &Path, log: &str) -> Result<PathBuf, String> {
    let support = deployment_path.join("SupportFiles");
    std::fs::create_dir_all(&support)
        .map_err(|e| format!("Cannot create SupportFiles: {e}"))?;
    let log_path = support.join("BuildLog.txt");
    write_text_file(&log_path, log)?;
    Ok(log_path)
}
