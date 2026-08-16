use serde::{Deserialize, Serialize};
use std::path::Path;
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrerequisiteStatus {
    pub id: String,
    pub name: String,
    /// "ready" | "missing" | "outdated" | "updateAvailable"
    pub status: String,
    pub detail: String,
    pub version: String,
    pub required: bool,
    pub fix_available: bool,
    pub fix_label: String,
    pub path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrerequisiteReport {
    pub items: Vec<PrerequisiteStatus>,
    pub all_required_ready: bool,
}

const RECOMMENDED_PSADT: &str = "4.1.8";

/// Resolve a command on PATH using `where.exe`, returning its first path.
fn which(cmd: &str) -> Option<String> {
    let output = Command::new("where").arg(cmd).output().ok()?;
    if !output.status.success() {
        return None;
    }
    let stdout = String::from_utf8_lossy(&output.stdout);
    stdout.lines().next().map(|s| s.trim().to_string())
}

fn psadt_module_version() -> Option<String> {
    let (shell, _) = crate::powershell::resolve_powershell();
    let output = Command::new(shell)
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            "(Get-Module -ListAvailable PSAppDeployToolkit | Sort-Object Version -Descending | Select-Object -First 1).Version.ToString()",
        ])
        .output()
        .ok()?;
    let v = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if v.is_empty() {
        None
    } else {
        Some(v)
    }
}

fn version_is_older(installed: &str, recommended: &str) -> bool {
    let parse = |s: &str| -> Vec<u64> {
        s.split('.')
            .map(|p| p.chars().take_while(|c| c.is_ascii_digit()).collect::<String>())
            .map(|p| p.parse::<u64>().unwrap_or(0))
            .collect()
    };
    let a = parse(installed);
    let b = parse(recommended);
    let len = a.len().max(b.len());
    for i in 0..len {
        let av = a.get(i).copied().unwrap_or(0);
        let bv = b.get(i).copied().unwrap_or(0);
        if av != bv {
            return av < bv;
        }
    }
    false
}

pub fn check_prerequisites(intune_util_path: &str) -> PrerequisiteReport {
    let mut items: Vec<PrerequisiteStatus> = Vec::new();

    // PSAppDeployToolkit module
    match psadt_module_version() {
        Some(v) => {
            let outdated = version_is_older(&v, RECOMMENDED_PSADT);
            items.push(PrerequisiteStatus {
                id: "psadt_module".into(),
                name: "PSAppDeployToolkit module".into(),
                status: if outdated { "outdated".into() } else { "ready".into() },
                detail: if outdated {
                    format!("Installed {v}. Recommended {RECOMMENDED_PSADT}.")
                } else {
                    format!("Installed version {v}.")
                },
                version: v,
                required: false,
                fix_available: true,
                fix_label: "Install/Update from PowerShell Gallery".into(),
                path: String::new(),
            });
        }
        None => items.push(PrerequisiteStatus {
            id: "psadt_module".into(),
            name: "PSAppDeployToolkit module".into(),
            status: "missing".into(),
            detail: "Module not found. Optional — the bundled template is used for builds.".into(),
            version: String::new(),
            required: false,
            fix_available: true,
            fix_label: "Install from PowerShell Gallery".into(),
            path: String::new(),
        }),
    }

    // PSADT v4 template
    let template_dir = crate::template::program_data_template_dir();
    let template_script = template_dir.join("Invoke-AppDeployToolkit.ps1");
    if template_script.exists() {
        items.push(PrerequisiteStatus {
            id: "psadt_template".into(),
            name: "PSADT v4 template".into(),
            status: "ready".into(),
            detail: format!("Template ready ({RECOMMENDED_PSADT})."),
            version: RECOMMENDED_PSADT.into(),
            required: true,
            fix_available: false,
            fix_label: String::new(),
            path: template_dir.to_string_lossy().to_string(),
        });
    } else {
        items.push(PrerequisiteStatus {
            id: "psadt_template".into(),
            name: "PSADT v4 template".into(),
            status: "missing".into(),
            detail: "Official PSADT v4.1.8 template not downloaded yet.".into(),
            version: String::new(),
            required: true,
            fix_available: true,
            fix_label: "Download PSADT v4.1.8 template".into(),
            path: String::new(),
        });
    }

    // IntuneWinAppUtil.exe
    let util_ok = !intune_util_path.trim().is_empty() && Path::new(intune_util_path.trim()).exists();
    items.push(PrerequisiteStatus {
        id: "intunewinapputil".into(),
        name: "IntuneWinAppUtil.exe".into(),
        status: if util_ok { "ready".into() } else { "missing".into() },
        detail: if util_ok {
            "Microsoft Win32 Content Prep Tool configured.".into()
        } else {
            "Not configured. Required to build .intunewin packages.".into()
        },
        version: String::new(),
        required: false,
        fix_available: !util_ok,
        fix_label: "Download Win32 Content Prep Tool".into(),
        path: if util_ok { intune_util_path.trim().to_string() } else { String::new() },
    });

    let winget_ok = which("winget").is_some();

    // PowerShell 7 (optional)
    let pwsh = which("pwsh");
    let pwsh_missing = pwsh.is_none();
    items.push(PrerequisiteStatus {
        id: "pwsh7".into(),
        name: "PowerShell 7".into(),
        status: if pwsh.is_some() { "ready".into() } else { "missing".into() },
        detail: if pwsh.is_some() {
            "PowerShell 7 detected.".into()
        } else if winget_ok {
            "Optional. Install via Winget (Microsoft.PowerShell).".into()
        } else {
            "Optional. Windows PowerShell 5.1 is used as fallback.".into()
        },
        version: String::new(),
        required: false,
        fix_available: pwsh_missing && winget_ok,
        fix_label: "Install PowerShell 7".into(),
        path: pwsh.unwrap_or_default(),
    });

    // Optional tools
    for (id, name, cmd, hint, winget_id, fix_label) in [
        (
            "winget",
            "Winget",
            "winget",
            "Used for metadata lookups and optional tool installs.",
            "",
            "",
        ),
        (
            "git",
            "Git",
            "git",
            "Optional for repository versioning.",
            "Git.Git",
            "Install Git",
        ),
        (
            "sevenzip",
            "7-Zip",
            "7z",
            "Optional for archive handling.",
            "7zip.7zip",
            "Install 7-Zip",
        ),
    ] {
        let found = which(cmd);
        let missing = found.is_none();
        let can_install = missing && winget_ok && !winget_id.is_empty();
        items.push(PrerequisiteStatus {
            id: id.into(),
            name: name.into(),
            status: if found.is_some() { "ready".into() } else { "missing".into() },
            detail: if found.is_some() {
                format!("{name} detected.")
            } else if can_install {
                format!("Optional. Install via Winget ({winget_id}).")
            } else {
                format!("Optional. {hint}")
            },
            version: String::new(),
            required: false,
            fix_available: can_install,
            fix_label: fix_label.into(),
            path: found.unwrap_or_default(),
        });
    }

    let all_required_ready = items
        .iter()
        .filter(|i| i.required)
        .all(|i| i.status == "ready");

    PrerequisiteReport {
        items,
        all_required_ready,
    }
}

/// Install / update the PSAppDeployToolkit module from the PowerShell Gallery.
/// Uses CurrentUser scope (no admin) and bootstraps NuGet + PSGallery trust.
pub fn install_psadt_module() -> crate::powershell::PowerShellRunResult {
    let script = r#"
$ErrorActionPreference = 'Stop'
try {
    if (-not (Get-PackageProvider -Name NuGet -ListAvailable -ErrorAction SilentlyContinue)) {
        Install-PackageProvider -Name NuGet -MinimumVersion 2.8.5.201 -Force -Scope CurrentUser
    }
    $repo = Get-PSRepository -Name PSGallery -ErrorAction SilentlyContinue
    if ($repo -and $repo.InstallationPolicy -ne 'Trusted') {
        Set-PSRepository -Name PSGallery -InstallationPolicy Trusted
    }
    $params = @{
        Name              = 'PSAppDeployToolkit'
        Scope             = 'CurrentUser'
        Force             = $true
        AllowClobber      = $true
        SkipPublisherCheck = $true
        Repository        = 'PSGallery'
        ErrorAction       = 'Stop'
    }
    Install-Module @params
    $v = (Get-Module -ListAvailable PSAppDeployToolkit | Sort-Object Version -Descending | Select-Object -First 1).Version
    if (-not $v) { throw 'Module not visible after install.' }
    Write-Output "OK|$v"
} catch {
    Write-Error $_.Exception.Message
    exit 1
}
"#;
    let request = crate::powershell::PowerShellRunRequest {
        script: script.to_string(),
        working_directory: None,
        confirmed: true,
    };
    crate::powershell::run_powershell(request).unwrap_or_else(|e| {
        crate::powershell::PowerShellRunResult {
            exit_code: -1,
            stdout: String::new(),
            stderr: e,
            shell_path: String::new(),
            shell_kind: String::new(),
        }
    })
}

/// Winget package IDs for optional prerequisites.
fn winget_package_id(prereq_id: &str) -> Option<&'static str> {
    match prereq_id {
        "pwsh7" => Some("Microsoft.PowerShell"),
        "sevenzip" => Some("7zip.7zip"),
        "git" => Some("Git.Git"),
        _ => None,
    }
}

fn winget_install_succeeded(exit_code: i32, stdout: &str, stderr: &str) -> bool {
    if exit_code == 0 {
        return true;
    }
    let combined = format!("{stdout}\n{stderr}").to_lowercase();
    combined.contains("already installed")
        || combined.contains("no available upgrade")
        || combined.contains("no newer package versions")
}

/// Install an optional prerequisite via Winget (PowerShell 7, 7-Zip, Git).
pub fn install_prerequisite(prereq_id: &str) -> ToolDownloadResult {
    let Some(package_id) = winget_package_id(prereq_id) else {
        return ToolDownloadResult {
            success: false,
            path: String::new(),
            message: format!("No installer available for '{prereq_id}'."),
        };
    };

    if which("winget").is_none() {
        return ToolDownloadResult {
            success: false,
            path: String::new(),
            message: "Winget is not available. Install App Installer from the Microsoft Store first."
                .into(),
        };
    }

    let output = match Command::new("winget")
        .args([
            "install",
            "--id",
            package_id,
            "-e",
            "--accept-source-agreements",
            "--accept-package-agreements",
            "--disable-interactivity",
        ])
        .output()
    {
        Ok(o) => o,
        Err(e) => {
            return ToolDownloadResult {
                success: false,
                path: String::new(),
                message: format!("Could not start winget: {e}"),
            };
        }
    };

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    let exit = output.status.code().unwrap_or(-1);

    if winget_install_succeeded(exit, &stdout, &stderr) {
        let path = match prereq_id {
            "pwsh7" => which("pwsh").unwrap_or_default(),
            "sevenzip" => which("7z").unwrap_or_default(),
            "git" => which("git").unwrap_or_default(),
            _ => String::new(),
        };
        return ToolDownloadResult {
            success: true,
            path,
            message: format!("{package_id} installed successfully."),
        };
    }

    let detail = if !stderr.trim().is_empty() {
        stderr.trim().to_string()
    } else if !stdout.trim().is_empty() {
        stdout.trim().to_string()
    } else {
        format!("winget exited with code {exit}")
    };

    ToolDownloadResult {
        success: false,
        path: String::new(),
        message: detail,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolDownloadResult {
    pub success: bool,
    pub path: String,
    pub message: String,
}

/// Download Microsoft Win32 Content Prep Tool (IntuneWinAppUtil.exe) to
/// %ProgramData%\DeployCenter\Tools.
pub fn download_intunewin_tool() -> ToolDownloadResult {
    let dir = crate::config::config_dir().join("Tools");
    if let Err(e) = std::fs::create_dir_all(&dir) {
        return ToolDownloadResult {
            success: false,
            path: String::new(),
            message: format!("Cannot create tools directory: {e}"),
        };
    }
    let out = dir.join("IntuneWinAppUtil.exe");
    let url = "https://raw.githubusercontent.com/microsoft/Microsoft-Win32-Content-Prep-Tool/master/IntuneWinAppUtil.exe";

    let client = match reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(60))
        .user_agent("DeployCenter/1.0")
        .build()
    {
        Ok(c) => c,
        Err(e) => {
            return ToolDownloadResult {
                success: false,
                path: String::new(),
                message: format!("Network client error: {e}"),
            }
        }
    };

    match client.get(url).send().and_then(|r| r.bytes()) {
        Ok(bytes) if bytes.len() > 1000 => {
            if let Err(e) = std::fs::write(&out, &bytes) {
                return ToolDownloadResult {
                    success: false,
                    path: String::new(),
                    message: format!("Cannot write tool: {e}"),
                };
            }
            ToolDownloadResult {
                success: true,
                path: out.to_string_lossy().to_string(),
                message: "Win32 Content Prep Tool downloaded.".into(),
            }
        }
        Ok(_) => ToolDownloadResult {
            success: false,
            path: String::new(),
            message: "Downloaded file was too small — download may have failed.".into(),
        },
        Err(e) => ToolDownloadResult {
            success: false,
            path: String::new(),
            message: format!("Download failed: {e}"),
        },
    }
}
