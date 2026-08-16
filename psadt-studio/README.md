# PSADT Studio

Desktop packaging tool for **PSAppDeployToolkit v4.1.x** (ADT-prefixed cmdlets only — no v3 `Deploy-Application.ps1` patterns).

Built with **Tauri 2**, **React**, and **TypeScript**. PowerShell 7 is preferred; Windows PowerShell 5.1 is used as fallback.

## MVP features

- Enterprise-style UI with left navigation (Overview, Package Info, Source Files, Install/Uninstall Actions, Detection, Preview, Build, Logs, Settings)
- Visual action builder for MSI, EXE, registry, file copy, and custom PowerShell (PSADT v4 codegen)
- `package.psadtstudio.json` project format
- Code preview using `Start-ADTMsiProcess`, `Start-ADTProcess`, `Set-ADTRegistryKey`, `Copy-ADTFile`, `Write-ADTLogEntry`, etc.
- Export runs `New-ADTTemplate` and writes `PSADTStudio/Generated-Install.ps1` + `Generated-Uninstall.ps1`
- Sample 7-Zip package loaded on first start
- PowerShell runner with mandatory confirmation before execution

## Prerequisites

- [Node.js](https://nodejs.org/) 20+
- [Rust](https://www.rust-lang.org/tools/install) (for Tauri desktop builds)
- [Visual Studio Build Tools](https://tauri.app/start/prerequisites/) (Windows)
- PSAppDeployToolkit **v4.1.x** module installed locally

## Användardokumentation (svenska)

Se **[docs/ANVANDARGUIDE.md](docs/ANVANDARGUIDE.md)** för:

- Dashboard och paketbibliotek
- **Analyze installer** (filväljare → rapport → skapa paket)
- Portalikon och **Fixa ikon** från biblioteket
- Wizard steg-för-steg och felsökning

## Wizard-flöde (standard)

1. **Start** — välj MSI / EXE / avancerat, eller dra in fil
2. **Importera app** — MSI analyseras via Windows Installer COM; **Analyze installer** öppnar filväljare
3. **Appinformation** — auto-ifylld ProductName, version, publisher, ProductCode
4. **Installation** — föreslagen `Start-ADTMsiProcess` install/uninstall
5. **Anpassningar** — valfria extra ADT-steg
6. **Detection** — registry `InstallStatus` (obligatoriskt för build)
7. **Portalikon** — Intune/SCCM-portal (global PSADT-branding under Inställningar)
8. **Granska** — sammanfattning + “Klart att bygga”
9. **Bygg** — checklista med grön/gul/röd status

**Avancerat läge** (knapp uppe till höger) visar den tekniska vyn med action builder, preview och loggar.

## Development

Requires **Rust/Cargo** ([rustup](https://rustup.rs)) and **Visual Studio Build Tools** (C++ workload) on Windows.

```powershell
cd psadt-studio
npm install
npm run tauri:dev
```

If `cargo` was installed while the terminal was open, use `npm run tauri:dev` (refreshes PATH) or **close and reopen** the terminal, then `npm run tauri dev`.

### Troubleshooting: `program not found` (cargo)

Rust is often already installed at `%USERPROFILE%\.cargo\bin` but not visible until PATH reloads:

```powershell
# Quick check
& "$env:USERPROFILE\.cargo\bin\cargo.exe" --version

# Refresh PATH in current session
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
cargo --version
```

Install if missing:

```powershell
winget install Rustlang.Rustup
winget install Microsoft.VisualStudio.2022.BuildTools
```

## Production build (.exe)

```powershell
npm run tauri build
```

Installer output is under `src-tauri/target/release/bundle/`.

## Configure before export

1. Open **Settings** and set the path to `PSAppDeployToolkit.psd1`.
2. Set **Output folder** on the package (or default in Settings).
3. Review generated code on **Preview**.
4. Use **Build → Generate PSADT Package** and confirm the operation.

## Project layout

| Area | Path |
|------|------|
| UI | `src/pages`, `src/components` |
| Package model | `src/types`, `src/core/packageFactory.ts` |
| Code generator | `src/core/codeGenerator.ts` |
| Validation | `src/core/validation.ts` |
| PowerShell / export | `src-tauri/src/powershell.rs`, `export.rs` |

## Documentation

- [PSADT v4.1 functions](https://psappdeploytoolkit.com/docs/4.1.x/category/functions)
- [Creating a deployment](https://psappdeploytoolkit.com/docs/4.1.x/getting-started/creating-a-new-deployment)

## License

MIT (adjust as needed for your organization).
