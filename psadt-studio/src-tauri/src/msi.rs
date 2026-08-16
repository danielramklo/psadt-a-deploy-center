use crate::powershell::{escape_ps_single_quoted, run_powershell, PowerShellRunRequest};
use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MsiMetadata {
    pub product_name: String,
    pub product_version: String,
    pub manufacturer: String,
    pub product_code: String,
    pub upgrade_code: String,
    pub file_name: String,
    pub file_path: String,
    pub comments: String,
    pub subject: String,
    pub description: String,
}

pub fn read_msi_metadata(file_path: &str) -> Result<MsiMetadata, String> {
    let path = Path::new(file_path);
    if !path.exists() {
        return Err(format!("MSI file not found: {file_path}"));
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();
    if ext != "msi" && ext != "msp" {
        return Err("File is not an MSI or MSP package.".to_string());
    }

    let escaped = escape_ps_single_quoted(file_path);
    let script = format!(
        r#"
$ErrorActionPreference = 'Stop'
$msiPath = '{escaped}'
$installer = New-Object -ComObject WindowsInstaller.Installer
$msiOpenModeReadOnly = 0
$database = $installer.GetType().InvokeMember('OpenDatabase', 'InvokeMethod', $null, $installer, @($msiPath, $msiOpenModeReadOnly))
$query = "SELECT Property, Value FROM Property"
$view = $database.GetType().InvokeMember('OpenView', 'InvokeMethod', $null, $database, @($query))
$view.GetType().InvokeMember('Execute', 'InvokeMethod', $null, $view, $null) | Out-Null
$props = @{{}}
while ($true) {{
    $record = $view.GetType().InvokeMember('Fetch', 'InvokeMethod', $null, $view, $null)
    if (-not $record) {{ break }}
    $name = $record.StringData(1)
    $value = $record.StringData(2)
    if ($name) {{ $props[$name] = $value }}
}}
function Get-Prop($keys) {{
    foreach ($k in $keys) {{
        if ($props.ContainsKey($k) -and $props[$k]) {{ return $props[$k] }}
    }}
    return ''
}}
$result = [ordered]@{{
    productName = Get-Prop @('ProductName','DisplayName')
    productVersion = Get-Prop @('ProductVersion','DisplayVersion')
    manufacturer = Get-Prop @('Manufacturer','Publisher')
    productCode = Get-Prop @('ProductCode')
    upgradeCode = Get-Prop @('UpgradeCode')
    comments = Get-Prop @('Comments','ARPCOMMENTS')
    subject = Get-Prop @('Subject')
    description = Get-Prop @('Description')
    fileName = [System.IO.Path]::GetFileName($msiPath)
    filePath = $msiPath
}}
$result | ConvertTo-Json -Compress
"#,
        escaped = escaped
    );

    let ps_result = run_powershell(PowerShellRunRequest {
        script,
        working_directory: None,
        confirmed: true,
    })?;

    if ps_result.exit_code != 0 {
        return Err(format!(
            "Failed to read MSI metadata:\n{}",
            ps_result.stderr.trim()
        ));
    }

    let json = ps_result.stdout.trim();
    if json.is_empty() {
        return Err("MSI metadata reader returned empty output.".to_string());
    }

    serde_json::from_str(json).map_err(|e| format!("Invalid MSI metadata JSON: {e}\nRaw: {json}"))
}

pub fn extract_file_icon(file_path: &str, output_path: &str) -> Result<String, String> {
    let escaped_file = escape_ps_single_quoted(file_path);
    let escaped_out = escape_ps_single_quoted(output_path);
    let script = format!(
        r#"
$ErrorActionPreference = 'Stop'
$src = '{escaped_file}'
$out = '{escaped_out}'
$dir = Split-Path -Parent $out
if (-not (Test-Path $dir)) {{ New-Item -ItemType Directory -Path $dir -Force | Out-Null }}
Add-Type -AssemblyName System.Drawing
$icon = [System.Drawing.Icon]::ExtractAssociatedIcon($src)
if (-not $icon) {{ throw 'ExtractAssociatedIcon returned null.' }}
$size = 512
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::Transparent)
$g.DrawIcon($icon, (New-Object System.Drawing.Rectangle 0, 0 $size $size))
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$icon.Dispose()
$bmp.Dispose()
$g.Dispose()
$out
"#,
        escaped_file = escaped_file,
        escaped_out = escaped_out,
    );

    let ps_result = run_powershell(PowerShellRunRequest {
        script,
        working_directory: None,
        confirmed: true,
    })?;

    if ps_result.exit_code != 0 {
        return Err(ps_result.stderr.trim().to_string());
    }
    Ok(ps_result
        .stdout
        .lines()
        .last()
        .unwrap_or(output_path)
        .trim()
        .to_string())
}

/// Converts PNG/JPEG/ICO/GIF/WebP on disk to a square PNG preview (for portal icon UI).
pub fn normalize_image_to_png(file_path: &str, output_path: &str, max_size: u32) -> Result<String, String> {
    let escaped_file = escape_ps_single_quoted(file_path);
    let escaped_out = escape_ps_single_quoted(output_path);
    let size = max_size.max(64);
    let script = format!(
        r#"
$ErrorActionPreference = 'Stop'
$src = '{escaped_file}'
$out = '{escaped_out}'
if (-not (Test-Path $src)) {{ throw 'Source image not found.' }}
$dir = Split-Path -Parent $out
if (-not (Test-Path $dir)) {{ New-Item -ItemType Directory -Path $dir -Force | Out-Null }}
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile($src)
try {{
  $target = {size}
  $bmp = New-Object System.Drawing.Bitmap $target, $target
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  try {{
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    $ratio = [Math]::Min($target / $img.Width, $target / $img.Height)
    $w = [int]($img.Width * $ratio)
    $h = [int]($img.Height * $ratio)
    $x = [int](($target - $w) / 2)
    $y = [int](($target - $h) / 2)
    $g.DrawImage($img, $x, $y, $w, $h)
    $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  }} finally {{
    $g.Dispose()
    $bmp.Dispose()
  }}
}} finally {{
  $img.Dispose()
}}
$out
"#,
        escaped_file = escaped_file,
        escaped_out = escaped_out,
        size = size,
    );

    let ps_result = run_powershell(PowerShellRunRequest {
        script,
        working_directory: None,
        confirmed: true,
    })?;

    if ps_result.exit_code != 0 {
        return Err(ps_result.stderr.trim().to_string());
    }
    Ok(ps_result
        .stdout
        .lines()
        .last()
        .unwrap_or(output_path)
        .trim()
        .to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExeMetadata {
    pub file_name: String,
    pub file_path: String,
    pub product_name: String,
    pub product_version: String,
    pub company_name: String,
    pub file_description: String,
    pub original_file_name: String,
}

pub fn read_exe_metadata(file_path: &str) -> Result<ExeMetadata, String> {
    let escaped = escape_ps_single_quoted(file_path);
    let script = format!(
        r#"
$ErrorActionPreference = 'Stop'
$path = '{escaped}'
$vi = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($path)
$result = [ordered]@{{
    fileName = [System.IO.Path]::GetFileName($path)
    filePath = $path
    productName = if ($vi.ProductName) {{ $vi.ProductName }} else {{ [System.IO.Path]::GetFileNameWithoutExtension($path) }}
    productVersion = if ($vi.ProductVersion) {{ $vi.ProductVersion }} else {{ '1.0.0' }}
    companyName = if ($vi.CompanyName) {{ $vi.CompanyName }} else {{ '' }}
    fileDescription = if ($vi.FileDescription) {{ $vi.FileDescription }} else {{ '' }}
    originalFileName = if ($vi.OriginalFilename) {{ $vi.OriginalFilename }} else {{ '' }}
}}
$result | ConvertTo-Json -Compress
"#,
        escaped = escaped
    );

    let ps_result = run_powershell(PowerShellRunRequest {
        script,
        working_directory: None,
        confirmed: true,
    })?;

    if ps_result.exit_code != 0 {
        return Err(ps_result.stderr.trim().to_string());
    }
    serde_json::from_str(ps_result.stdout.trim())
        .map_err(|e| format!("Invalid EXE metadata JSON: {e}"))
}
