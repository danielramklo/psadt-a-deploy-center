# Changelog

Alla viktiga ändringar i DeployCenter dokumenteras i den här filen.

Formatet följer [Keep a Changelog](https://keepachangelog.com/sv/1.1.0/)
och projektet använder [semantisk versionshantering](https://semver.org/lang/sv/).

## [1.2.0] – 2026-06-29

### Added
- **Centralized versioning** — the app version now comes from a single source (`package.json`), injected into the UI at build time. The sidebar footer, Settings → About, the Help → Changelog page and the "What's new" dialog all read the same version, build date and build channel (Development / Stable).
- **Version bump scripts** — `npm run version:patch | version:minor | version:major` update `package.json`, `tauri.conf.json` and `Cargo.toml` in one step and insert a dated `CHANGELOG.md` placeholder. No more manual multi-file edits.
- **In-app Changelog** — Help → Changelog renders `CHANGELOG.md` with the current version, latest changes, previous versions and known issues.
- **"What's new" dialog** — after updating to a new version, a startup dialog summarizes what changed. The last seen version is stored in `config.json` (`lastSeenVersion`).
- **Help section** — a new top-level Help area with articles: Getting Started, Detection explained, Registry Tracking, Version-aware detection, IntuneWin build, Repository vs Package Library, Creating a new version, Troubleshooting, error-code lookup and FAQ.
- **Contextual help** — "Learn more" links in key areas (Detection, Arguments, Registry Tracking, IntuneWin) open the matching Help article in-app.
- **Settings → About** — product name, version, build date, build channel, author, company, repository path, PSADT version, IntuneWinAppUtil status and quick links to the Changelog, Help and PSAppDeployToolkit documentation.
- **Package release notes** — each package keeps a release history (package version, app version, build date, what changed, installer/detection/ProductCode/arguments changes, IntuneWin rebuilt). New versions auto-generate notes and write a `CHANGELOG-PACKAGE.md` into the package folder.
- **Intune Ready Score** — a 0–100 package health score (Ready / Review Needed / High Risk) with per-check breakdown and one-click Smart Fixes for common issues.
- **Backup & restore** — export configuration and package library to a single JSON file and import it back on another admin workstation.
- **Update readiness** — a "Check for updates" panel showing the current version and channel. Online update checking is clearly marked as not configured yet (no fake updates).

### Changed
- The Settings → General version box now links to the new About and Changelog pages.

### Fixed
- The app version no longer drifts between `package.json`, `tauri.conf.json`, `Cargo.toml` and the UI.

### Known Issues
- Online update checking is not implemented yet; "Check for updates" reports that it is not configured.
- Winget metadata lookup may not find all applications.

## [1.1.0] – 2026-06-10

### Added
- **Native Windows 11 theme integration** — the app now respects Windows personalization. A new `windows_theme` backend module reads `AppsUseLightTheme`/`SystemUsesLightTheme` (`…\Themes\Personalize`) and `AccentColor`/`ColorPrevalence` (`…\DWM`) from the registry, exposed via the `get_windows_theme_cmd` command. Falls back to PSADT blue `#28A9E0` when the registry can't be read.
- **Appearance settings** — Settings → Appearance now offers Theme (Use Windows setting / Light / Dark), Accent (Use Windows accent color / PSADT blue / Custom color picker), and toggles for "Use accent color on title bar and borders" and "Use compact mode". Preferences are stored in `%ProgramData%\PSADT-A-Deploy-Center\config.json` (`appearance`, `accentMode`, `customAccent`, `accentOnTitleBar`, `compactMode`).
- **Live theme updates** — the app polls the Windows theme/accent and applies light/dark mode and accent color without a restart. The native Windows 11 title bar is synced to the active theme via the window API.
- **Fluent Design token system** — centralized CSS variables (`--app-bg`, `--app-surface`, `--app-surface-elevated`, `--app-border`, `--app-text-primary/secondary`, `--app-accent`, `--app-accent-hover`, …). Legacy variables now alias these tokens so every page, dialog, table and control follows the same theme. Light mode mirrors Windows 11 Settings; dark mode matches Windows 11 / Windows Admin Center / the PSAppDeployToolkit site direction.
- **Compact mode** — tighter spacing and control sizing for dense workflows.

### Changed
- Accent-driven UI: focus rings, primary buttons, active navigation, progress indicators, selected steps/rows and toggles now use the shared accent token instead of hardcoded blues.

### Fixed
- **Open buttons no longer fail with "opener.open_path not allowed"** — file/folder opening is routed through the backend `open_path_safely` command (using the OS opener from Rust), which bypasses the IPC scope restriction that blocked the plugin's direct `openPath` call. Added `opener:allow-open-path`, `opener:allow-open-url`, `opener:allow-reveal-item-in-dir` and `core:window:allow-set-theme` capabilities as a safeguard. Buttons reliably open the correct path or show a clear error toast, never falling back to the Documents folder.

## [0.7.0] – 2026-06-06

### Added
- **First-run setup wizard** — one-time wizard captures machine-wide defaults (Company, Author, Repository/Output paths, PSADT version, IntuneWinAppUtil path, Language, Detection Mode, Log Root, Install/Restart Behavior) stored at `%ProgramData%\DeployCenter\config.json`. Editable later in Settings → General. A "Setup required" banner shows until setup is complete.
- **Self-healing prerequisites** — detects PSAppDeployToolkit module, PSADT v4 template, IntuneWinAppUtil.exe, PowerShell 7, Winget, Git and 7-Zip with Ready/Missing/Outdated/Update Available status. One-click fixes: install the PSADT module from the PowerShell Gallery, download the v4.1.8 template, and download the Microsoft Win32 Content Prep Tool. Surfaced in Settings → Advanced.
- **Pre-flight checks** — a blocking validation pass (PSADT v4 structure, script generation, PowerShell AST parse, no v3 cmdlets, no Zero-Config block, encoding, source files, uninstall command, repair validity, detection script, registry Version, unresolved placeholders/variables) with clear fix instructions. Available from the package action bar.
- **Deliverable dossier** — every build now also writes `SupportFiles\SCCM-Detection.ps1` (registry + version), `Intune\Intune-Install-Info.txt`, `Intune\CompanyPortal-Description.md` (Markdown, not HTML) and a self-contained `Package-Dossier.html` (summary, commands, detection, return codes, log paths, Intune/SCCM instructions, testing checklist, known risks, version history).
- **IntuneWin verification** — after building `.intunewin`, DeployCenter verifies the file exists, size > 0, correct setup file, plus `Intune-Install-Info.txt`, `README.md` and `Detection.ps1`, reporting "IntuneWin package verified."
- **Guided intake** — the New Package wizard now asks key questions up front with clickable options (installer type, install context, UI visibility, Company Portal uninstall, license/server, desktop/Start Menu shortcuts, keep desktop clean, prerequisites, update), pre-filled from installer analysis.
- **Troubleshooting assistant** — a per-package section that decodes MSI/PSADT exit codes and common Intune HRESULTs, with recommended fixes, detection-failure guidance and common Intune/PSADT/SCCM log paths.
- **Guided testing & staged rollout** — a Testing section with the recommended rollout stages (Local VM → Silent install/uninstall → Repair → SYSTEM context → Intune test → Pilot → Production), each markable as Not started/Passed/Failed/Skipped, saved in `deploycenter.json`.

### Changed
- IntuneWin build messages and remaining build/export error strings translated to English.
- **Prerequisites now install official, latest tooling** — the PSADT template fix downloads the **latest** official release from the PSAppDeployToolkit GitHub releases (with the bundled v4.1.8 as fallback), and IntuneWinAppUtil.exe is fetched from the official Microsoft Win32 Content Prep Tool repository.

### Fixed
- **Setup values are now actually used at build time** — machine-wide config (IntuneWinAppUtil path, Company Name, Output Path, Repository Path) saved in the first-run wizard / Settings is bridged into the packaging settings, so you no longer have to re-select the IntuneWinAppUtil path when packaging. Editing the path in Settings → Intune now also persists to `config.json`.

## [0.6.0] – 2026-06-06

### Tillagt
- **Company Portal Icon** — multi-source ikonsökning (MSI → EXE → leverantörens webbplats → favicon → Winget → GitHub releases → Microsoft Store) med engelska etiketter. Saknad ikon ger endast varning, blockerar aldrig bygget.
- **Installer Analysis** — utökad rapport: Installer Type, Publisher, Version, ProductCode, UpgradeCode, Silent Switch, Uninstall Method, Detection Method, Restart Behavior, Possible Prerequisites och Known Vendor Notes.
- **Silent Switch Verification** — tydlig status (Verified / Likely Correct / Unverified) med källa, confidence och lista över verifieringskällor (silentinstallhq.com, advancedinstaller.com, manageengine.com).
- **Update checker** — Settings → PSADT kan kontrollera senaste PSADT v4-release på GitHub mot den medföljande versionen (4.1.8).
- **Build result** — visar artefaktstatus (PSADT Package Ready, Detection Script Ready, README Ready, IntuneWin Ready) med knappar: Open Package, Open Intune Folder, Open Documentation, Create New Version.

### Ändrat
- Build-stegens etiketter följer specens flöde: Preparing package → Generating PSADT script → Writing registry tracking → Generating detection script → Creating package & documentation → Finalizing.
- Hela det aktiva gränssnittet (paketdetaljer, New Package-wizard, build-modal, Settings, Company Portal Icon, Analyze Installer, Silent Switch) är nu på engelska.
- Build-pipelinens meddelanden och felrekommendationer översatta till engelska och DeployCenter-branding.

## [0.5.0] – 2026-06-03

### Tillagt
- **DeployCenter** — fullständigt namnbyte från PackageForge.
- Projektformat **`deploycenter.json`** (med migrering från packageforge.json / package.psadtstudio.json).
- **Version management**: prompt vid import av ny MSI om Application Name + Publisher matchar befintligt paket.
- **Registry Tracking + Version** detection (InstallStatus + exakt Version) i `SupportFiles\Detection.ps1`.
- **Settings** uppdelade i kategorier: General, Repository, PSADT, Intune, Branding, Advanced.
- Paketdetalj med **section navigation** (sidebar) istället för horisontell tab bar.
- **Files & Actions**-sektion åter i paketdetaljvyn.

### Ändrat
- Windows 11 Fluent UI behålls; appnamn, branding och bibliotekssökvägar uppdaterade till DeployCenter.
- Registry tracking skriver InstallDate, InstallTime och PackageEngine = DeployCenter.
- Intune Detection Method inkluderar nu Version för korrekta app-uppdateringar.
- `deploycenter.json` skrivs till både SupportFiles och paketroten vid build.

## [0.4.0] – 2026-06-03

### Tillagt
- **README.md** genereras automatiskt i paketets root vid varje build.
- **SupportFiles\\Detection.ps1** med registry-tracking-detection (Intune/SCCM-format).
- **Company Portal Icon** som egen flik i paketdetaljvyn.
- Sticky action bar i New Package-wizard och paketdetalj (Back, Save, Next, Build).
- Förbättrad path resolution vid öppning i Explorer (requested/resolved path, canonicalize).

### Ändrat
- **Hela appen på engelska** med Microsoft Intune/SCCM/PSADT-terminologi.
- **Windows 11 Fluent UI**: ljust tema, Segoe UI Variable, inga gradients/neon — mer native desktop-känsla.
- **Intune borttagen från huvudmenyn**; Intune är nu en flik per paket.
- Huvudnavigation: Dashboard, Package Library, New Package, Repository, Settings, Logs.
- Paketdetalj-tabbar omstrukturerade (Overview, Installer, Arguments, Detection, Registry Tracking, Company Portal Icon, Intune, SCCM, History).
- Package Library utökad med Build, Build IntuneWin och förbättrad Delete-dialog.
- Borttagen nested scroll i detaljvyn; naturlig sidscroll.
- **Open Intune Folder** och **View Intune Instructions** fixade och kopplade till rätt sökvägar.

## [0.3.0] – 2026-05-31

### Tillagt
- **Versionsruta** i Inställningar som visar appnamn/version och senaste ändringar.
- IntuneWin-build skapar nu alltid en `Intune`-mapp i det färdiga paketet och lägger
  `<App>_<Version>.intunewin` där (`<PackageOutputFolder>\Intune\`).
- Tydligt resultat efter IntuneWin-build: fil, full sökväg, filstorlek och build time,
  med knappar för Gå till Intune-mappen, Kopiera sökväg, Kopiera install/uninstall command
  och Visa Intune-instruktioner.
- `Intune-Install-Info.txt` skapas automatiskt i Intune-mappen (appnamn, version, publisher,
  fil, install/uninstall, detection, restart/install behavior, log path, registry-nyckel).
- Intune-fliken visar status (Inte byggt / Byggt / Saknar IntuneWinAppUtil / Fel), sökväg
  och alla relevanta knappar.

### Ändrat
- IntuneWin byggs mot en temporär staging-kopia av paketet där `Intune`-mappen exkluderas,
  så att en tidigare `.intunewin` aldrig paketeras in i sig själv.
- Success-dialogens "Bygg IntuneWin" är nu kopplad: aktiv när IntuneWinAppUtil.exe finns,
  visar progress och resultat, annars tydlig uppmaning att välja verktyget i Inställningar.

### Felhantering
- Vid fel visas stderr/stdout, exit code, det körda kommandot och en rekommenderad åtgärd.
  Ingen knapp gör något tyst längre.

## [0.2.0] – 2026-05-31

Stor redesign och namnbyte från **PSADT Studio** till **PackageForge**.

### Tillagt
- Ny huvudnavigation: Dashboard, Paketbibliotek, Nytt paket, Repository,
  Intune-paket, Inställningar, Loggar.
- **Dashboard** med stat-cards (totalt, klara, saknar ikon, saknar detection,
  uppdateringar, misslyckade builds), snabbknappar och lista med senaste paket.
- **Paketbibliotek** som tabell med åtgärder (Öppna, Ny version, Öppna output,
  Ta bort). Ta bort erbjuder två val: endast biblioteket, eller även radera
  paketmappen från disk.
- **Paketdetaljvy** med sticky action bar och tabbar: Översikt, Installer,
  Argument, Detection, Registry tracking, Filer och actions, Intune, SCCM,
  Build-logg, Historik – samt högerpanel med "Nästa rekommenderade åtgärd".
- **Argument-tab** med install/uninstall/repair-argument och en variabelbyggare
  ({Name}, Secret-maskning, resolved-preview).
- **Repository**-sida: peka ut programkatalog, "Scan repository" som går igenom
  `<Vendor>\<Application>\<Version>\`, matchar via tagg och visar paket som
  finns på disk men inte i biblioteket.
- **Riktig IntuneWin-build**: kör IntuneWinAppUtil.exe mot den färdiga
  paketmappen och skapar `<App>_<Version>.intunewin`.
- **Build history** sparas per build (datum, version, status, tid, output,
  intunewin-sökväg, PSADT-version) och visas i Historik-tabben.
- Förenklad **6-stegswizard** för nytt paket: Välj fil → Analyze installer →
  Argument → Detection → Output & repository → Granska & bygg.
- `packageforge.json` som projektfilformat och `repositoryTag` på varje paket.
- Centraliserat versionsnummer (`src/version.ts`) som visas i sidomenyn.

### Ändrat
- Namnbyte överallt: produktnamn, fönstertitel och identifierare
  (`com.packageforge.app`).
- Bibliotekets lagring flyttad till `%ProgramData%\PackageForge\Library\`.
- Premium enterprise-tema med paketkort, statuspiller och sticky action bar.

### Migrering
- Biblioteket migreras automatiskt från `%ProgramData%\PSADT Studio\Library\`
  vid första start.
- Gamla `package.psadtstudio.json`-projekt går fortfarande att öppna.

## [0.1.0] – 2026-05-29

Första interna testbygget (under namnet PSADT Studio).

### Tillagt
- Generell PSADT v4.1.x-paketeringsgenerator (MSI/EXE).
- Manuell redigering av install/uninstall/repair.
- Installer-analys: silent switch-verifiering, MSI-metadata, ikon-extraktion.
- Build-pipeline som bygger ett komplett PSADT v4-paket.
- ASR-kompatibilitet: filanalys (signatur, SHA-256, ASR-risk), ASR-diagnostik,
  och blockering av automatiska Defender/ASR-undantag.
- Skript för kodsignering och release-preflight.
