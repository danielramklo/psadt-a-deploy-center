# Refreshes PATH (picks up Rust/Cargo after install) and starts Tauri dev.
$env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" +
  [System.Environment]::GetEnvironmentVariable("Path", "User")

if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) {
  Write-Host "ERROR: 'cargo' not found in PATH." -ForegroundColor Red
  Write-Host ""
  Write-Host "Install Rust, then open a NEW terminal:"
  Write-Host "  winget install Rustlang.Rustup"
  Write-Host "  https://rustup.rs"
  Write-Host ""
  Write-Host "Cargo should be at: $env:USERPROFILE\.cargo\bin"
  exit 1
}

Write-Host "Using cargo: $(Get-Command cargo | Select-Object -ExpandProperty Source)" -ForegroundColor DarkGray
Set-Location (Split-Path $PSScriptRoot -Parent)
npm run tauri dev
