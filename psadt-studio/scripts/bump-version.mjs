#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Single-command semantic version bump for PSADT - A Deploy Center.
//
// Usage:
//   node ./scripts/bump-version.mjs <patch|minor|major>
//   npm run version:patch | version:minor | version:major
//
// Updates, in sync:
//   - package.json
//   - src-tauri/tauri.conf.json
//   - src-tauri/Cargo.toml   ([package] version)
//   - CHANGELOG.md           (inserts a dated placeholder entry)
//
// The frontend reads the version from package.json at build time
// (see vite.config.ts), so src/version.ts never needs manual edits.
// ---------------------------------------------------------------------------

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const kind = (process.argv[2] || "").toLowerCase();
if (!["patch", "minor", "major"].includes(kind)) {
  console.error("Usage: node ./scripts/bump-version.mjs <patch|minor|major>");
  process.exit(1);
}

const pkgPath = join(root, "package.json");
const tauriPath = join(root, "src-tauri", "tauri.conf.json");
const cargoPath = join(root, "src-tauri", "Cargo.toml");
const changelogPath = join(root, "CHANGELOG.md");

const pkgRaw = readFileSync(pkgPath, "utf-8");
const pkg = JSON.parse(pkgRaw);
const current = pkg.version;

const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(current);
if (!match) {
  console.error(`Current version "${current}" is not semantic (Major.Minor.Patch).`);
  process.exit(1);
}

let [major, minor, patch] = match.slice(1).map(Number);
if (kind === "major") {
  major += 1;
  minor = 0;
  patch = 0;
} else if (kind === "minor") {
  minor += 1;
  patch = 0;
} else {
  patch += 1;
}
const next = `${major}.${minor}.${patch}`;
const today = new Date().toISOString().slice(0, 10);

// --- package.json ---------------------------------------------------------
pkg.version = next;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

// --- tauri.conf.json ------------------------------------------------------
const tauriRaw = readFileSync(tauriPath, "utf-8");
const tauriNext = tauriRaw.replace(
  /("version":\s*")\d+\.\d+\.\d+(")/,
  `$1${next}$2`,
);
writeFileSync(tauriPath, tauriNext);

// --- Cargo.toml ([package] version only) ----------------------------------
const cargoRaw = readFileSync(cargoPath, "utf-8");
let seenPackage = false;
const cargoNext = cargoRaw
  .split("\n")
  .map((line) => {
    if (line.trim() === "[package]") seenPackage = true;
    else if (line.trim().startsWith("[")) seenPackage = false;
    if (seenPackage && /^version\s*=\s*"\d+\.\d+\.\d+"/.test(line.trim())) {
      return line.replace(/"\d+\.\d+\.\d+"/, `"${next}"`);
    }
    return line;
  })
  .join("\n");
writeFileSync(cargoPath, cargoNext);

// --- CHANGELOG.md placeholder ---------------------------------------------
const changelogRaw = readFileSync(changelogPath, "utf-8");
const placeholder = `## [${next}] – ${today}

### Added
- _Describe new features here._

### Changed
- _Describe changes here._

### Fixed
- _Describe bug fixes here._

### Known Issues
- _List known issues here, or remove this section._

`;

// Insert the new entry above the first existing "## [" heading.
const firstEntry = changelogRaw.search(/^## \[/m);
const changelogNext =
  firstEntry === -1
    ? changelogRaw + "\n" + placeholder
    : changelogRaw.slice(0, firstEntry) + placeholder + changelogRaw.slice(firstEntry);
writeFileSync(changelogPath, changelogNext);

console.log(`Version bumped: ${current} -> ${next} (${kind})`);
console.log("Updated: package.json, tauri.conf.json, Cargo.toml, CHANGELOG.md");
console.log("Fill in the new CHANGELOG.md entry before committing.");
