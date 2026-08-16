# PSADT Studio — testchecklista (end-to-end)

Kör från `psadt-studio`:

```powershell
npm run tauri:dev
```

## 1. Dashboard & import

- [ ] Startsidan (Dashboard) visar statistik och paketlista
- [ ] **Nytt MSI-paket** → import-steg
- [ ] Dra in MSI (eller Bläddra) — metadata visas
- [ ] **Analyze installer**-rapport visas
- [ ] Klick **Använd rekommendationer** — toast + ifyllda steg (install/uninstall/detection)

## 2. Wizard

- [ ] Appinformation: beskrivning redigerbar, **Hämta bättre beskrivning online**
- [ ] Installation: förhandsvisning av MSI/EXE-kommandon
- [ ] Anpassningar: "Visa meddelande efter installation" av som standard
- [ ] Detection: registry-nyckel och värden visas; standard = ta bort nyckel vid avinstall
- [ ] Portalikon: föreslå från MSI/EXE (lokal eller online-fallback)
- [ ] Granska: output-sökväg, registry, klientloggar

## 3. Build & output

- [ ] **Bygg PSADT v4-paket** slutförs utan fel
- [ ] **Gå till ditt färdiga paket** öppnar rätt mapp i Utforskaren
- [ ] Paketet innehåller **inte** mappen `PSADTStudio` eller `Generated`
- [ ] `Invoke-AppDeployToolkit.ps1`:
  - [ ] `AppScriptDate` = dagens datum (yyyy-MM-dd)
  - [ ] **Ingen** `if ($adtSession.UseDefaultMsi)`-block
  - [ ] **Ingen** standard `Show-ADTInstallationPrompt` (om du inte aktiverat den)
  - [ ] Post-install: `Set-ADTRegistryKey` med `InstallStatus = Installed`
  - [ ] Post-uninstall: `Remove-ADTRegistryKey` (standard)
- [ ] `SupportFiles\package.psadtstudio.json` finns
- [ ] Bibliotek uppdaterat: `%ProgramData%\PSADT Studio\Library\packages.json`

## 4. Inställningar

- [ ] PSADT Branding (global) under Inställningar
- [ ] Ladda hem PSADT v4-mall (4.1.8) om mall saknas

## 5. EXE (valfritt)

- [ ] Nytt EXE-paket, importera setup.exe
- [ ] Använd rekommendationer — silent switch från analys (Inno/NSIS/generic)
- [ ] Build och validera `Start-ADTProcess` i genererat script
