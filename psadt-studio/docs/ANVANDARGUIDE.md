# PSADT Studio — användarguide

PSADT Studio hjälper dig att bygga **PSAppDeployToolkit v4.1.8**-paket för Microsoft Intune och Configuration Manager, utan extra mappar som `PSADTStudio` eller `Generated` i det färdiga paketet.

## Kom igång

1. Installera förutsättningar (Node.js 20+, Rust, VS Build Tools, PSADT v4 lokalt).
2. Starta appen:

```powershell
cd psadt-studio
npm run tauri:dev
```

3. Öppna **Inställningar** (sidomeny eller wizard) och ange:
   - Sökväg till `PSAppDeployToolkit.psd1`
   - Standard **output-mapp** (valfritt)
   - **Företagsnamn** för registry-tracking (t.ex. `Ramklo`)

4. Ladda hem PSADT-mallen **4.1.8** från Inställningar om du uppmanas till det.

---

## Översikt (Dashboard)

Dashboard är startsidan.

| Område | Funktion |
|--------|----------|
| Statistik | Antal paket, klara, uppdateringar, misslyckade |
| Snabbstart | Nytt MSI, nytt EXE, **Analyze installer** |
| Paketbibliotek | Sparade paket efter lyckad build |
| Varningar | Klicka t.ex. *"saknar portalikon"* för att filtrera listan |

Biblioteket sparas i:

`%ProgramData%\PSADT Studio\Library\packages.json`

---

## Analyze installer

**Analyze installer** analyserar en MSI eller EXE *innan* du skapar ett helt paket. Det är inte samma sak som att bara gå till import-steget utan fil.

### Så här använder du det

1. På Dashboard: klicka **Analyze installer** (eller på import-steget: **Analyze installer…**).
2. Välj en `.msi`, `.msp` eller `.exe` i filväljaren.
3. Vänta medan appen läser metadata (MSI via Windows Installer COM).
4. Läs rapporten:
   - Installatörstyp (MSI, Inno, NSIS, …)
   - Föreslagna silent switches
   - Förhandsvisning av `Start-ADTMsiProcess` / `Start-ADTProcess`
   - Registry-detection
5. Välj:
   - **Skapa paket + rekommendationer** — fyller install/uninstall/repair, detection och registry
   - **Skapa paket (utan rekommendationer)** — bara importerad metadata
6. Du hamnar i guiden på **Importera app** — granska och klicka **Nästa**.

### Silent Switch Verification (EXE)

När du importerar en **EXE** körs automatiskt:

1. **Framework-detection** (PE-strängar, filnamn, version info)
2. **Lokala regler** (Inno, NSIS, InstallShield, …)
3. **knownInstallers.json** (cache)
4. **Web-verifiering** (SilentInstallHQ, Advanced Installer KB)

På steget **Installation** kan du:

- **Hitta ikon automatiskt** / verifiera på nytt
- **Validera silent switch** — kör EXE med valda argument (timeout 45s)
- **Prova alternativ** från webben
- **Visa källa** (öppnar URL)

Confidence: **Verified** / **Likely correct** / **Unverified** (manuell test rekommenderas).  
Build blockeras inte, men gul varning visas vid låg confidence.

### Om det “inte fungerar”

| Problem | Lösning |
|---------|---------|
| Inget händer vid klick | Kontrollera att filväljaren inte avbröts; välj en fil |
| Fel vid MSI | Kör appen på Windows; MSI kräver Windows Installer |
| Tom analys för EXE | EXE har ofta begränsad metadata — använd **Använd rekommendationer** efter import |
| Bara toast “släpp fil” | Använd **Analyze installer**-knappen (öppnar filväljare), inte bara wizard utan import |

### I guiden (efter import)

När en fil redan är importerad visas samma analys på import-steget. Klicka **Använd rekommendationer** för att tillämpa förslag på det aktiva paketet.

---

## Wizard — steg för steg

| Steg | Vad du gör |
|------|------------|
| 1. Start | Välj MSI/EXE eller öppna befintligt projekt |
| 2. Importera app | Dra/släpp eller bläddra; Analyze installer |
| 3. Appinformation | Namn, version, utgivare, beskrivning, output-mapp |
| 4. Installation | Granska install/uninstall/repair |
| 5. Anpassningar | Registry, filer, prerequisites, valfri prompt |
| 6. Detection | Registry `InstallStatus` (krävs för build) |
| 7. Portalikon | Ikon för Intune/SCCM-portalen (inte PSADT-dialog-branding) |
| 8. Granska | Sammanfattning, “Klart att bygga” |
| 9. Intune / SCCM | Export av kommandon, detection, TXT/JSON |
| 10. Bygg | Generera PSADT v4-paket |

Verktygsfältet högst upp (sticky) har alltid: **Tillbaka**, **Hoppa över**, **Spara**, **Bygg paket** och kontextuell **Fortsätt…**-knapp.

**Spara** sparar `package.psadtstudio.json`. **Öppna projekt** laddar samma fil.

Efter build:

- Inga mappar `PSADTStudio` / `Generated` i output
- `Invoke-AppDeployToolkit.ps1` med dagens `AppScriptDate`
- Registry post-install / post-uninstall enligt val
- Manifest: `SupportFiles\package.psadtstudio.json`

---

## Portalikon

Portalikonen visas i **Intune Företagsportal** och **Software Center**, inte i PSADT:s installationsdialog (det styrs under **Inställningar → PSADT Branding**).

### Lägga till ikon i guiden

1. Gå till steget **Portalikon**.
2. **Hitta ikon automatiskt** — extraherar från MSI/EXE, söker sedan online (upp till 5 förslag att välja).
3. Eller **Bläddra…** och välj PNG/JPG/ICO (512×512 rekommenderas).

### Fixa saknad ikon från Dashboard

1. Varningen *"X paket saknar portalikon"* — klicka för att filtrera.
2. I tabellen: **Fixa ikon** på raden.
3. Du öppnas på Portalikon-steget; appen försöker hämta ikon automatiskt.
4. Spara ikon — den uppdateras i biblioteket (bygg om paketet för att få ikonen i deployment-mappen).

Trasig bild i listan betyder ofta att filsökvägen inte längre finns — använd **Fixa ikon** och välj på nytt.

---

## Appinformation — online-beskrivning

Knappen **Hämta bättre beskrivning online** söker Wikipedia/DuckDuckGo. Det är separat från Analyze installer (som handlar om installation/detection).

---

## Avancerat läge

**Avancerat läge** i wizard-headern öppnar den tekniska vyn: action builder, preview, loggar, alla sidor.

---

## Testchecklista

Se `scripts/TESTCHECKLIST.md` för end-to-end-test efter ändringar.

---

## Felsökning

| Symptom | Åtgärd |
|---------|--------|
| Build blockeras | Saknas registry-detection, output-mapp eller PSADT-sökväg |
| `cargo` saknas | Installera Rust, starta om terminal |
| Winget-version | **Kontrollera** i biblioteket kräver winget i PATH |
| COM-fel vid MSI | Kör som vanlig användare på Windows med MSI installerad |

---

## Mer information

- [PSADT v4.1 functions](https://psappdeploytoolkit.com/docs/4.1.x/category/functions)
- [Creating a deployment](https://psappdeploytoolkit.com/docs/4.1.x/getting-started/creating-a-new-deployment)
