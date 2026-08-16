# Changelog

Alla viktiga ändringar i PackageForge dokumenteras i den här filen.

Formatet följer [Keep a Changelog](https://keepachangelog.com/sv/1.1.0/)
och projektet använder [semantisk versionshantering](https://semver.org/lang/sv/).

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
