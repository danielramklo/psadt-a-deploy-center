use serde::{Deserialize, Serialize};

use crate::powershell::{escape_ps_single_quoted, run_powershell, PowerShellRunRequest};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExeSignatureInfo {
    pub exists: bool,
    pub file_path: String,
    pub file_name: String,
    pub file_type: String,
    pub signed: bool,
    pub signature_status: String,
    pub publisher: String,
    pub sha256: String,
    pub error: String,
}

/// Analyze a file's Authenticode signature and SHA-256 hash.
/// Honest: reports facts only; does not claim ASR will allow the file.
pub fn analyze_executable_signature(file_path: &str) -> ExeSignatureInfo {
    let path = std::path::Path::new(file_path);
    let file_name = path
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_default();
    let file_type = path
        .extension()
        .map(|s| s.to_string_lossy().to_uppercase())
        .unwrap_or_default();

    if !path.exists() {
        return ExeSignatureInfo {
            exists: false,
            file_path: file_path.to_string(),
            file_name,
            file_type,
            error: "Filen hittades inte.".to_string(),
            signature_status: "FileNotFound".to_string(),
            ..Default::default()
        };
    }

    let escaped = escape_ps_single_quoted(file_path);
    let script = format!(
        r#"
$ErrorActionPreference = 'Stop'
$p = '{escaped}'
$sig = Get-AuthenticodeSignature -LiteralPath $p
$hash = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash
$publisher = ''
if ($sig.SignerCertificate) {{ $publisher = $sig.SignerCertificate.Subject }}
[pscustomobject]@{{
  status = [string]$sig.Status
  publisher = $publisher
  sha256 = $hash
}} | ConvertTo-Json -Compress
"#,
        escaped = escaped
    );

    let result = run_powershell(PowerShellRunRequest {
        script,
        working_directory: None,
        confirmed: true,
    });

    let result = match result {
        Ok(r) => r,
        Err(e) => {
            return ExeSignatureInfo {
                exists: true,
                file_path: file_path.to_string(),
                file_name,
                file_type,
                error: e,
                signature_status: "Unknown".to_string(),
                ..Default::default()
            }
        }
    };

    if result.exit_code != 0 {
        return ExeSignatureInfo {
            exists: true,
            file_path: file_path.to_string(),
            file_name,
            file_type,
            error: result.stderr.trim().to_string(),
            signature_status: "Unknown".to_string(),
            ..Default::default()
        };
    }

    #[derive(Deserialize)]
    struct Raw {
        status: String,
        publisher: String,
        sha256: String,
    }

    match serde_json::from_str::<Raw>(result.stdout.trim()) {
        Ok(raw) => {
            let status = raw.status.trim().to_string();
            let signed = status.eq_ignore_ascii_case("Valid");
            ExeSignatureInfo {
                exists: true,
                file_path: file_path.to_string(),
                file_name,
                file_type,
                signed,
                signature_status: status,
                publisher: clean_subject(&raw.publisher),
                sha256: raw.sha256.trim().to_string(),
                error: String::new(),
            }
        }
        Err(e) => ExeSignatureInfo {
            exists: true,
            file_path: file_path.to_string(),
            file_name,
            file_type,
            error: format!("Kunde inte tolka signaturdata: {e}"),
            signature_status: "Unknown".to_string(),
            ..Default::default()
        },
    }
}

/// Extract a readable publisher (CN=...) from a certificate Subject string.
fn clean_subject(subject: &str) -> String {
    for part in subject.split(',') {
        let part = part.trim();
        if let Some(cn) = part.strip_prefix("CN=") {
            return cn.trim_matches('"').to_string();
        }
    }
    subject.trim().to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AsrEventsResult {
    pub available: bool,
    pub text: String,
    pub error: String,
}

/// Best-effort read of recent Defender ASR events. May require elevation;
/// failures are returned gracefully so the UI can fall back to manual paste.
pub fn read_asr_events() -> AsrEventsResult {
    let script = r#"
$ErrorActionPreference = 'Stop'
Get-WinEvent -LogName 'Microsoft-Windows-Windows Defender/Operational' -ErrorAction Stop |
    Where-Object { $_.Id -in 1121,1122,1125,1126 } |
    Select-Object -First 20 TimeCreated, Id, Message |
    Format-List
"#
    .to_string();

    match run_powershell(PowerShellRunRequest {
        script,
        working_directory: None,
        confirmed: true,
    }) {
        Ok(r) if r.exit_code == 0 => AsrEventsResult {
            available: true,
            text: r.stdout,
            error: String::new(),
        },
        Ok(r) => AsrEventsResult {
            available: false,
            text: r.stdout,
            error: if r.stderr.trim().is_empty() {
                "Kunde inte läsa Defender-loggen (kräver eventuellt administratörsrättigheter).".to_string()
            } else {
                r.stderr.trim().to_string()
            },
        },
        Err(e) => AsrEventsResult {
            available: false,
            text: String::new(),
            error: e,
        },
    }
}
