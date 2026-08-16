use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PowerShellRunRequest {
    pub script: String,
    pub working_directory: Option<String>,
    pub confirmed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PowerShellRunResult {
    pub exit_code: i32,
    pub stdout: String,
    pub stderr: String,
    pub shell_path: String,
    pub shell_kind: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PowerShellInfo {
    pub shell_path: String,
    pub shell_kind: String,
    pub version_output: String,
}

fn pwsh_candidates() -> Vec<PathBuf> {
    vec![
        PathBuf::from(r"C:\Program Files\PowerShell\7\pwsh.exe"),
        PathBuf::from(r"C:\Program Files (x86)\PowerShell\7\pwsh.exe"),
    ]
}

pub fn resolve_powershell() -> (PathBuf, &'static str) {
    for candidate in pwsh_candidates() {
        if candidate.exists() {
            return (candidate, "pwsh");
        }
    }
    (
        PathBuf::from(r"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe"),
        "powershell",
    )
}

pub fn get_powershell_info() -> Result<PowerShellInfo, String> {
    let (shell_path, shell_kind) = resolve_powershell();
    let output = Command::new(&shell_path)
        .args(["-NoProfile", "-Command", "$PSVersionTable.PSVersion.ToString()"])
        .output()
        .map_err(|e| format!("Failed to start PowerShell: {e}"))?;

    let version_output = String::from_utf8_lossy(&output.stdout).trim().to_string();

    Ok(PowerShellInfo {
        shell_path: shell_path.to_string_lossy().to_string(),
        shell_kind: shell_kind.to_string(),
        version_output,
    })
}

pub fn run_powershell(request: PowerShellRunRequest) -> Result<PowerShellRunResult, String> {
    if !request.confirmed {
        return Err(
            "Execution blocked: user confirmation is required before running PowerShell."
                .to_string(),
        );
    }

    if request.script.trim().is_empty() {
        return Err("Script is empty.".to_string());
    }

    let (shell_path, shell_kind) = resolve_powershell();
    let mut command = Command::new(&shell_path);
    command.args([
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        &request.script,
    ]);
    command.stdout(Stdio::piped()).stderr(Stdio::piped());

    if let Some(dir) = request.working_directory {
        if !dir.trim().is_empty() {
            command.current_dir(dir);
        }
    }

    let mut child = command
        .spawn()
        .map_err(|e| format!("Failed to start PowerShell: {e}"))?;

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    let stdout_buf: Arc<Mutex<String>> = Arc::new(Mutex::new(String::new()));
    let stderr_buf: Arc<Mutex<String>> = Arc::new(Mutex::new(String::new()));
    let stderr_buf_clone = Arc::clone(&stderr_buf);

    let stdout_handle = if let Some(out) = stdout {
        let buf = Arc::clone(&stdout_buf);
        Some(thread::spawn(move || {
            let reader = BufReader::new(out);
            for line in reader.lines().map_while(Result::ok) {
                let mut guard = buf.lock().unwrap();
                guard.push_str(&line);
                guard.push('\n');
            }
        }))
    } else {
        None
    };

    let stderr_handle = if let Some(err) = stderr {
        Some(thread::spawn(move || {
            let reader = BufReader::new(err);
            for line in reader.lines().map_while(Result::ok) {
                let mut guard = stderr_buf_clone.lock().unwrap();
                guard.push_str(&line);
                guard.push('\n');
            }
        }))
    } else {
        None
    };

    if let Some(handle) = stdout_handle {
        let _ = handle.join();
    }
    if let Some(handle) = stderr_handle {
        let _ = handle.join();
    }

    let status = child
        .wait()
        .map_err(|e| format!("Failed waiting for PowerShell: {e}"))?;

    let stdout = stdout_buf.lock().unwrap().clone();
    let stderr = stderr_buf.lock().unwrap().clone();

    Ok(PowerShellRunResult {
        exit_code: status.code().unwrap_or(-1),
        stdout,
        stderr,
        shell_path: shell_path.to_string_lossy().to_string(),
        shell_kind: shell_kind.to_string(),
    })
}

pub fn escape_ps_single_quoted(value: &str) -> String {
    value.replace('\'', "''")
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PsParserError {
    pub line: u32,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PsParserValidationResult {
    pub ok: bool,
    pub parser_available: bool,
    pub errors: Vec<PsParserError>,
}

/// Validate a PowerShell script with the language parser
/// (`[System.Management.Automation.Language.Parser]::ParseFile`). Returns the
/// list of parser errors with line numbers. If PowerShell cannot be invoked,
/// `parser_available` is false and `ok` is true (the JS-side checks still run).
pub fn validate_powershell_script(script: &str) -> PsParserValidationResult {
    let mut temp = std::env::temp_dir();
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    temp.push(format!("psadt-studio-validate-{}-{}.ps1", std::process::id(), stamp));

    if std::fs::write(&temp, script).is_err() {
        return PsParserValidationResult { ok: true, parser_available: false, errors: vec![] };
    }

    let escaped = escape_ps_single_quoted(&temp.to_string_lossy());
    let command = format!(
        "$errors = $null; $tokens = $null; \
         [System.Management.Automation.Language.Parser]::ParseFile('{escaped}', [ref]$tokens, [ref]$errors) | Out-Null; \
         if ($errors) {{ $errors | ForEach-Object {{ '{{0}}|{{1}}' -f $_.Extent.StartLineNumber, ($_.Message -replace '\\r?\\n', ' ') }} }}"
    );

    let (shell_path, _kind) = resolve_powershell();
    let output = Command::new(&shell_path)
        .args(["-NoProfile", "-NonInteractive", "-Command", &command])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output();

    let _ = std::fs::remove_file(&temp);

    let output = match output {
        Ok(o) => o,
        Err(_) => {
            return PsParserValidationResult { ok: true, parser_available: false, errors: vec![] }
        }
    };

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut errors = Vec::new();
    for line in stdout.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        if let Some((num, msg)) = line.split_once('|') {
            errors.push(PsParserError {
                line: num.trim().parse().unwrap_or(0),
                message: msg.trim().to_string(),
            });
        } else {
            errors.push(PsParserError { line: 0, message: line.to_string() });
        }
    }

    PsParserValidationResult { ok: errors.is_empty(), parser_available: true, errors }
}

pub fn write_text_file(path: &Path, contents: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("Create directory failed: {e}"))?;
    }
    std::fs::write(path, contents).map_err(|e| format!("Write file failed: {e}"))
}

pub fn copy_file_to_dir(source: &Path, dest_dir: &Path) -> Result<PathBuf, String> {
    std::fs::create_dir_all(dest_dir).map_err(|e| format!("Create directory failed: {e}"))?;
    let file_name = source
        .file_name()
        .ok_or_else(|| "Source path has no file name.".to_string())?;
    let dest = dest_dir.join(file_name);
    std::fs::copy(source, &dest).map_err(|e| format!("Copy failed: {e}"))?;
    Ok(dest)
}
