use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Instant;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IntuneWinBuildRequest {
    /// Full path to IntuneWinAppUtil.exe (Microsoft Win32 Content Prep Tool).
    pub util_path: String,
    /// The finished PSADT package folder (= PackageOutputFolder).
    pub package_folder: String,
    /// Setup file inside the package folder, e.g. Invoke-AppDeployToolkit.exe.
    pub setup_file: String,
    /// Desired final name (without extension), e.g. "7-Zip_26.01".
    pub desired_name: String,
    // Documentation fields written to Intune-Install-Info.txt:
    pub application_name: String,
    pub version: String,
    pub publisher: String,
    pub install_command: String,
    pub uninstall_command: String,
    pub detection_rule: String,
    pub restart_behavior: String,
    pub install_behavior: String,
    pub log_path: String,
    pub registry_key: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VerificationCheck {
    pub label: String,
    pub passed: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IntuneWinBuildResult {
    pub success: bool,
    pub intune_win_path: String,
    pub output_folder: String,
    pub file_size: u64,
    pub build_time_ms: u64,
    pub command: String,
    pub log: String,
    pub error: String,
    pub exit_code: i32,
    pub info_file_path: String,
    pub recommendation: String,
    #[serde(default)]
    pub verified: bool,
    #[serde(default)]
    pub verification: Vec<VerificationCheck>,
}

fn verify_intunewin_output(
    package: &Path,
    output_folder: &Path,
    intune_win_path: &str,
    file_size: u64,
    setup_file: &str,
) -> (bool, Vec<VerificationCheck>) {
    let mut checks: Vec<VerificationCheck> = Vec::new();
    let exists = Path::new(intune_win_path).is_file();
    checks.push(VerificationCheck {
        label: ".intunewin exists".into(),
        passed: exists,
        detail: intune_win_path.to_string(),
    });
    checks.push(VerificationCheck {
        label: "File size > 0".into(),
        passed: file_size > 0,
        detail: format!("{file_size} bytes"),
    });
    let setup_ok = package.join(setup_file).is_file();
    checks.push(VerificationCheck {
        label: "Correct setup file".into(),
        passed: setup_ok,
        detail: setup_file.to_string(),
    });
    let info_ok = output_folder.join("Intune-Install-Info.txt").is_file();
    checks.push(VerificationCheck {
        label: "Intune-Install-Info.txt exists".into(),
        passed: info_ok,
        detail: "Intune\\Intune-Install-Info.txt".into(),
    });
    let readme_ok = package.join("README.md").is_file();
    checks.push(VerificationCheck {
        label: "README exists".into(),
        passed: readme_ok,
        detail: "README.md".into(),
    });
    let detection_ok = package.join("SupportFiles").join("Detection.ps1").is_file();
    let root_detection_ok = std::fs::read_dir(package)
        .ok()
        .map(|entries| {
            entries
                .flatten()
                .any(|e| {
                    let name = e.file_name().to_string_lossy().to_string();
                    name.starts_with("Detection_") && name.to_ascii_lowercase().ends_with(".ps1")
                })
        })
        .unwrap_or(false);
    checks.push(VerificationCheck {
        label: "Detection_*.ps1 exists".into(),
        passed: root_detection_ok,
        detail: "Detection_<Vendor>_<AppName>_<Version>.ps1".into(),
    });
    checks.push(VerificationCheck {
        label: "Detection.ps1 exists".into(),
        passed: detection_ok,
        detail: "SupportFiles\\Detection.ps1".into(),
    });
    let verified = checks.iter().all(|c| c.passed);
    (verified, checks)
}

fn sanitize_file_name(name: &str) -> String {
    name.chars()
        .map(|c| if "<>:\"/\\|?*".contains(c) { '_' } else { c })
        .collect::<String>()
        .trim()
        .to_string()
}

/// Recursively copy `src` into `dst`, skipping any top-level entry named
/// `exclude_top` (case-insensitive). Used to exclude the Intune output folder
/// so IntuneWinAppUtil never packages a previous .intunewin into the new one.
fn copy_dir_excluding(src: &Path, dst: &Path, exclude_top: &str) -> std::io::Result<()> {
    std::fs::create_dir_all(dst)?;
    for entry in std::fs::read_dir(src)? {
        let entry = entry?;
        let name = entry.file_name();
        let name_str = name.to_string_lossy().to_string();
        if name_str.eq_ignore_ascii_case(exclude_top) {
            continue;
        }
        let from = entry.path();
        let to = dst.join(&name);
        if from.is_dir() {
            copy_dir_all(&from, &to)?;
        } else {
            std::fs::copy(&from, &to)?;
        }
    }
    Ok(())
}

fn copy_dir_all(src: &Path, dst: &Path) -> std::io::Result<()> {
    std::fs::create_dir_all(dst)?;
    for entry in std::fs::read_dir(src)? {
        let entry = entry?;
        let from = entry.path();
        let to = dst.join(entry.file_name());
        if from.is_dir() {
            copy_dir_all(&from, &to)?;
        } else {
            std::fs::copy(&from, &to)?;
        }
    }
    Ok(())
}

fn build_info_file(req: &IntuneWinBuildRequest, intune_win_path: &str, file_size: u64) -> String {
    format!(
        "PSADT - A Deploy Center – Intune install info\n\
=================================\n\n\
Application name:    {app}\n\
Version:             {version}\n\
Publisher:           {publisher}\n\
IntuneWin file:      {file}\n\
File size:           {size} bytes\n\n\
Install command:     {install}\n\
Uninstall command:   {uninstall}\n\n\
Detection rule:      {detection}\n\
Restart behavior:    {restart}\n\
Install behavior:    {install_behavior}\n\
Log path:            {log}\n\
Registry tracking:   {registry}\n",
        app = req.application_name,
        version = req.version,
        publisher = req.publisher,
        file = intune_win_path,
        size = file_size,
        install = req.install_command,
        uninstall = req.uninstall_command,
        detection = req.detection_rule,
        restart = req.restart_behavior,
        install_behavior = req.install_behavior,
        log = req.log_path,
        registry = req.registry_key,
    )
}

fn fail_result(
    command: String,
    log: String,
    error: String,
    exit_code: i32,
    started: Instant,
) -> IntuneWinBuildResult {
    IntuneWinBuildResult {
        success: false,
        intune_win_path: String::new(),
        output_folder: String::new(),
        file_size: 0,
        build_time_ms: started.elapsed().as_millis() as u64,
        command,
        log,
        error,
        exit_code,
        info_file_path: String::new(),
        recommendation: "Verify that IntuneWinAppUtil.exe is the correct tool, that the source \
folder contains Invoke-AppDeployToolkit.exe, and that you have write access to the output folder."
            .to_string(),
        verified: false,
        verification: Vec::new(),
    }
}

pub fn build_intunewin(req: IntuneWinBuildRequest) -> Result<IntuneWinBuildResult, String> {
    let started = Instant::now();

    let util = PathBuf::from(&req.util_path);
    if req.util_path.trim().is_empty() || !util.is_file() {
        return Err(format!(
            "IntuneWinAppUtil.exe not found: {}. Set the correct path in Settings.",
            req.util_path
        ));
    }
    let package = PathBuf::from(&req.package_folder);
    if !package.is_dir() {
        return Err(format!("Package folder does not exist: {}", req.package_folder));
    }
    let setup_path = package.join(&req.setup_file);
    if !setup_path.is_file() {
        return Err(format!(
            "Setup file not found in package folder: {}\\{}",
            req.package_folder, req.setup_file
        ));
    }

    // Real output folder = <PackageOutputFolder>\IntuneWin
    let output_folder = package.join("IntuneWin");
    if let Err(e) = std::fs::create_dir_all(&output_folder) {
        return Err(format!("Could not create IntuneWin folder: {e}"));
    }

    // Staging copy that excludes the Intune folder, so the tool never packages
    // a prior .intunewin (or the output folder) into itself.
    let stamp = chrono::Local::now().format("%Y%m%d%H%M%S%3f");
    let staging = std::env::temp_dir().join(format!("deploycenter-stage-{stamp}"));
    let _ = std::fs::remove_dir_all(&staging);
    if let Err(e) = copy_dir_excluding(&package, &staging, "IntuneWin") {
        return Err(format!("Could not create staging copy: {e}"));
    }

    let command = format!(
        "IntuneWinAppUtil.exe -c \"{}\" -s \"{}\" -o \"{}\" -q",
        staging.to_string_lossy(),
        req.setup_file,
        output_folder.to_string_lossy()
    );

    let out = match Command::new(&util)
        .arg("-c")
        .arg(&staging)
        .arg("-s")
        .arg(&req.setup_file)
        .arg("-o")
        .arg(&output_folder)
        .arg("-q")
        .output()
    {
        Ok(o) => o,
        Err(e) => {
            let _ = std::fs::remove_dir_all(&staging);
            return Err(format!("Could not start IntuneWinAppUtil.exe: {e}"));
        }
    };

    let mut log = String::new();
    log.push_str("> ");
    log.push_str(&command);
    log.push_str("\n\n");
    log.push_str(&String::from_utf8_lossy(&out.stdout));
    log.push_str(&String::from_utf8_lossy(&out.stderr));

    if !out.status.success() {
        let _ = std::fs::remove_dir_all(&staging);
        let exit = out.status.code().unwrap_or(-1);
        return Ok(fail_result(
            command,
            log,
            format!("IntuneWinAppUtil.exe failed (exit {exit})."),
            exit,
            started,
        ));
    }

    // The tool names the output after the setup file: <setupStem>.intunewin
    let setup_stem = Path::new(&req.setup_file)
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "Setup".to_string());
    let produced = output_folder.join(format!("{setup_stem}.intunewin"));
    if !produced.is_file() {
        let _ = std::fs::remove_dir_all(&staging);
        return Ok(fail_result(
            command,
            log,
            format!(
                "IntuneWinAppUtil reported success but {} was not found.",
                produced.to_string_lossy()
            ),
            0,
            started,
        ));
    }

    // Rename to the desired friendly name.
    let mut final_path = produced.clone();
    let desired = sanitize_file_name(&req.desired_name);
    if !desired.is_empty() && desired != setup_stem {
        let target = output_folder.join(format!("{desired}.intunewin"));
        let _ = std::fs::remove_file(&target);
        if std::fs::rename(&produced, &target).is_ok() {
            final_path = target;
        }
    }

    let file_size = std::fs::metadata(&final_path).map(|m| m.len()).unwrap_or(0);
    let final_path_str = final_path.to_string_lossy().to_string();

    // Write Intune-Install-Info.txt next to the .intunewin
    let info_path = output_folder.join("Intune-Install-Info.txt");
    let info_content = build_info_file(&req, &final_path_str, file_size);
    let _ = std::fs::write(&info_path, info_content);

    let _ = std::fs::remove_dir_all(&staging);

    let (verified, verification) = verify_intunewin_output(
        &package,
        &output_folder,
        &final_path_str,
        file_size,
        &req.setup_file,
    );

    log.push_str(&format!("\nDone: {final_path_str}\n"));
    log.push_str(if verified {
        "IntuneWin package verified.\n"
    } else {
        "IntuneWin package built, but some verification checks did not pass.\n"
    });

    Ok(IntuneWinBuildResult {
        success: true,
        intune_win_path: final_path_str,
        output_folder: output_folder.to_string_lossy().to_string(),
        file_size,
        build_time_ms: started.elapsed().as_millis() as u64,
        command,
        log,
        error: String::new(),
        exit_code: 0,
        info_file_path: info_path.to_string_lossy().to_string(),
        recommendation: String::new(),
        verified,
        verification,
    })
}
