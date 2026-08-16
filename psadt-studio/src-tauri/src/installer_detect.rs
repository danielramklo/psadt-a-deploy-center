use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallerDetectionResult {
    pub installer_type: String,
    pub confidence: String,
    pub signals: Vec<String>,
    pub pe_strings: Vec<String>,
}

const PE_MARKERS: &[(&str, &str, &str)] = &[
    ("Inno Setup Setup Version", "Inno Setup", "High"),
    ("Inno Setup", "Inno Setup", "Medium"),
    ("Nullsoft Install System", "NSIS", "High"),
    ("NSIS", "NSIS", "Medium"),
    ("InstallShield", "InstallShield", "High"),
    ("ISSetup", "InstallShield", "Medium"),
    ("WiX Toolset", "WiX Burn", "High"),
    ("burnengine", "WiX Burn", "Medium"),
    ("Squirrel", "Squirrel", "High"),
    ("AdvancedInstaller", "Advanced Installer", "High"),
    ("ClickOnce", "ClickOnce", "High"),
    ("Windows Installer", "MSI wrapper", "Medium"),
    ("MsiWrapper", "MSI wrapper", "Medium"),
];

fn read_ascii_chunks(data: &[u8], min_len: usize) -> Vec<String> {
    let mut chunks = Vec::new();
    let mut current = String::new();
    for &b in data {
        if (32..=126).contains(&b) {
            current.push(b as char);
        } else if !current.is_empty() {
            if current.len() >= min_len {
                chunks.push(current.clone());
            }
            current.clear();
        }
    }
    if current.len() >= min_len {
        chunks.push(current);
    }
    chunks
}

pub fn detect_installer_framework(file_path: &str, file_name: &str) -> InstallerDetectionResult {
    let mut signals = Vec::new();
    let mut pe_hits: Vec<String> = Vec::new();
    let mut best_type = "Unknown".to_string();
    let mut best_conf = "Low".to_string();

    let lower_name = file_name.to_lowercase();
    if lower_name.contains("innosetup") || lower_name.contains("inno_setup") {
        signals.push(format!("Filename suggests Inno Setup: {file_name}"));
        best_type = "Inno Setup".to_string();
        best_conf = "Medium".to_string();
    } else if lower_name.contains("nsis") {
        signals.push(format!("Filename suggests NSIS: {file_name}"));
        best_type = "NSIS".to_string();
        best_conf = "Medium".to_string();
    } else if lower_name.contains("burn") || lower_name.contains("bootstrap") {
        signals.push(format!("Filename suggests WiX Burn: {file_name}"));
        best_type = "WiX Burn".to_string();
        best_conf = "Medium".to_string();
    }

    if let Ok(data) = fs::read(Path::new(file_path)) {
        let scan_len = data.len().min(8 * 1024 * 1024);
        let sample = &data[..scan_len];
        let ascii = read_ascii_chunks(sample, 8);
        for chunk in &ascii {
            for (marker, inst_type, conf) in PE_MARKERS {
                if chunk.contains(marker) {
                    pe_hits.push(chunk.chars().take(120).collect());
                    signals.push(format!("PE string match: {marker}"));
                    if *conf == "High" || (best_conf != "High" && *conf == "Medium") {
                        best_type = (*inst_type).to_string();
                        best_conf = (*conf).to_string();
                    }
                }
            }
        }
        if sample.windows(4).any(|w| w == b"MSI ") || ascii.iter().any(|s| s.contains("Installer.Database")) {
            if best_type == "Unknown" {
                best_type = "MSI wrapper".to_string();
                best_conf = "Medium".to_string();
                signals.push("Possible embedded MSI database signature.".to_string());
            }
        }
    } else {
        signals.push("Could not read file for PE inspection.".to_string());
    }

    if signals.is_empty() {
        signals.push("No strong installer framework markers found.".to_string());
    }

    InstallerDetectionResult {
        installer_type: best_type,
        confidence: best_conf,
        signals,
        pe_strings: pe_hits.into_iter().take(8).collect(),
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebSilentVerifyResult {
    pub matched: bool,
    pub extracted_switches: Vec<String>,
    pub source: String,
    pub source_url: String,
    pub matches_local: bool,
    pub confidence_percent: u8,
    pub notes: String,
}

fn push_token(found: &mut Vec<String>, token: &str) {
    let t = token.trim().to_string();
    if t.len() >= 2 && t.len() <= 120 && !found.contains(&t) {
        found.push(t);
    }
}

fn extract_switch_candidates(html: &str) -> Vec<String> {
    let lower = html.to_lowercase();
    let mut found = Vec::new();
    for needle in [
        "/verysilent",
        "/silent",
        "/suppressmsgboxes",
        "/norestart",
        "/quiet",
        "/qn",
        "--silent",
        "/s ",
        "/s\"",
        "/s /v",
    ] {
        let mut start = 0usize;
        while let Some(idx) = lower[start..].find(needle) {
            let i = start + idx;
            let mut end = i;
            while end < html.len() && !html.is_char_boundary(end) {
                end += 1;
            }
            while end < html.len() {
                let ch = html.as_bytes()[end];
                if ch.is_ascii_alphanumeric() || ch == b'/' || ch == b'-' || ch == b' ' || ch == b'"' {
                    end += 1;
                    if !html.is_char_boundary(end) {
                        break;
                    }
                } else {
                    break;
                }
            }
            if html.is_char_boundary(end) {
                push_token(&mut found, &html[i..end.min(i + 80)]);
            }
            start = i + needle.len();
            if found.len() >= 12 {
                break;
            }
        }
    }
    found
}

fn normalize_switch(s: &str) -> String {
    s.to_lowercase().replace(['"', '\''], "").split_whitespace().collect::<Vec<_>>().join(" ")
}

pub fn verify_silent_switch_web(
    product_name: &str,
    original_file_name: &str,
    local_switch: &str,
) -> WebSilentVerifyResult {
    let query = if !product_name.trim().is_empty() {
        product_name.trim().to_string()
    } else {
        original_file_name
            .replace(".exe", "")
            .replace('_', " ")
            .trim()
            .to_string()
    };

    if query.is_empty() {
        return WebSilentVerifyResult {
            matched: false,
            extracted_switches: vec![],
            source: "Web".to_string(),
            source_url: String::new(),
            matches_local: false,
            confidence_percent: 0,
            notes: "No product name for web search.".to_string(),
        };
    }

    let client = match reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(12))
        .user_agent("PSADT-Studio/1.0")
        .build()
    {
        Ok(c) => c,
        Err(e) => {
            return WebSilentVerifyResult {
                matched: false,
                extracted_switches: vec![],
                source: "Web".to_string(),
                source_url: String::new(),
                matches_local: false,
                confidence_percent: 0,
                notes: e.to_string(),
            };
        }
    };

    let mut all_switches = Vec::new();
    let mut source = "Web search".to_string();
    let mut source_url = String::new();

    let sihq_url = format!(
        "https://silentinstallhq.com/?s={}",
        urlencoding::encode(&query)
    );
    if let Ok(resp) = client.get(&sihq_url).send() {
        if let Ok(body) = resp.text() {
            source = "SilentInstallHQ".to_string();
            source_url = sihq_url.clone();
            all_switches.extend(extract_switch_candidates(&body));
        }
    }

    if all_switches.is_empty() {
        let ai_url = format!(
            "https://www.advancedinstaller.com/silent-install-exe-msi-applications.html"
        );
        if let Ok(resp) = client.get(&ai_url).send() {
            if let Ok(body) = resp.text() {
                if body.to_lowercase().contains(&query.to_lowercase()) {
                    source = "Advanced Installer KB".to_string();
                    source_url = ai_url.clone();
                    all_switches.extend(extract_switch_candidates(&body));
                }
            }
        }
    }

    all_switches.sort();
    all_switches.dedup();
    let local_norm = normalize_switch(local_switch);
    let matches_local = all_switches.iter().any(|s| {
        let n = normalize_switch(s);
        !local_norm.is_empty() && (n == local_norm || n.contains(&local_norm) || local_norm.contains(&n))
    });

    let matched = !all_switches.is_empty();
    let confidence_percent = if matches_local {
        92
    } else if matched {
        55
    } else {
        0
    };

    let notes = if matches_local {
        format!("Web source agrees with local suggestion for \"{query}\".")
    } else if matched {
        format!(
            "Found {} candidate switch(es) online; manual comparison recommended.",
            all_switches.len()
        )
    } else {
        "No silent switch found on SilentInstallHQ / Advanced Installer pages.".to_string()
    };

    WebSilentVerifyResult {
        matched,
        extracted_switches: all_switches.into_iter().take(6).collect(),
        source,
        source_url,
        matches_local,
        confidence_percent,
        notes,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SilentTestRunResult {
    pub outcome: String,
    pub message: String,
    pub exit_code: Option<i32>,
    pub ran_seconds: u32,
    pub interaction_detected: bool,
}

pub fn test_silent_install(
    file_path: &str,
    switches: &str,
    timeout_secs: u32,
) -> SilentTestRunResult {
    let escaped_path = file_path.replace('\'', "''");
    let escaped_sw = switches.replace('\'', "''");
    let timeout = timeout_secs.max(15).min(120);

    let script = format!(
        r#"
$ErrorActionPreference = 'Stop'
$exe = '{escaped_path}'
$args = '{escaped_sw}'
if (-not (Test-Path -LiteralPath $exe)) {{ throw 'EXE not found' }}
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $exe
$psi.Arguments = $args
$psi.UseShellExecute = $false
$psi.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Hidden
$psi.CreateNoWindow = $true
$p = [System.Diagnostics.Process]::Start($psi)
if (-not $p) {{ throw 'Failed to start process' }}
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$interaction = $false
while (-not $p.HasExited -and $sw.Elapsed.TotalSeconds -lt {timeout}) {{
    Start-Sleep -Milliseconds 400
    try {{
        $p.Refresh()
        if ($p.MainWindowHandle -ne [IntPtr]::Zero -and $p.MainWindowTitle) {{
            $interaction = $true
        }}
    }} catch {{}}
}}
$ran = [int]$sw.Elapsed.TotalSeconds
if (-not $p.HasExited) {{
    try {{ $p.Kill($true) }} catch {{}}
    $result = [ordered]@{{
        outcome = 'Warning'
        message = 'Installer still running after timeout — possible UI or long install.'
        exitCode = $null
        ranSeconds = $ran
        interactionDetected = $interaction
    }}
}} else {{
    $code = $p.ExitCode
    if ($interaction) {{
        $result = [ordered]@{{
            outcome = 'Warning'
            message = 'Process exited but a window title was detected during run.'
            exitCode = $code
            ranSeconds = $ran
            interactionDetected = $true
        }}
    }} elseif ($code -eq 0) {{
        $result = [ordered]@{{
            outcome = 'Success'
            message = 'Silent switch verified — exit code 0, no UI detected.'
            exitCode = $code
            ranSeconds = $ran
            interactionDetected = $false
        }}
    }} else {{
        $result = [ordered]@{{
            outcome = 'Failed'
            message = "Installer exited with code $code — switch may be invalid."
            exitCode = $code
            ranSeconds = $ran
            interactionDetected = $false
        }}
    }}
}}
$result | ConvertTo-Json -Compress
"#,
        escaped_path = escaped_path,
        escaped_sw = escaped_sw,
        timeout = timeout,
    );

    match crate::powershell::run_powershell(crate::powershell::PowerShellRunRequest {
        script,
        working_directory: None,
        confirmed: true,
    }) {
        Ok(r) if r.exit_code == 0 => serde_json::from_str(r.stdout.trim()).unwrap_or(SilentTestRunResult {
            outcome: "Warning".to_string(),
            message: "Test completed but output could not be parsed.".to_string(),
            exit_code: None,
            ran_seconds: 0,
            interaction_detected: false,
        }),
        Ok(r) => SilentTestRunResult {
            outcome: "Failed".to_string(),
            message: r.stderr.trim().to_string(),
            exit_code: Some(r.exit_code),
            ran_seconds: 0,
            interaction_detected: false,
        },
        Err(e) => SilentTestRunResult {
            outcome: "Failed".to_string(),
            message: e,
            exit_code: None,
            ran_seconds: 0,
            interaction_detected: false,
        },
    }
}
