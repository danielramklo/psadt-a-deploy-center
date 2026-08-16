use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct WingetPackage {
    pub found: bool,
    pub package_identifier: String,
    pub package_name: String,
    pub publisher: String,
    pub version: String,
    pub moniker: String,
    pub homepage: String,
    pub license: String,
    pub release_notes_url: String,
    pub installer_url: String,
    pub installer_type: String,
    pub confidence_percent: u32,
    pub raw: String,
    pub message: String,
}

fn winget_available() -> bool {
    Command::new("where")
        .arg("winget")
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

/// Run a winget subcommand and capture stdout (winget prints to stdout).
fn run_winget(args: &[&str]) -> Option<String> {
    let output = Command::new("winget").args(args).output().ok()?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    // winget sometimes mixes progress glyphs; strip control chars.
    let cleaned: String = stdout
        .chars()
        .filter(|c| !c.is_control() || *c == '\n' || *c == '\r' || *c == '\t')
        .collect();
    Some(cleaned)
}

/// Parse a "Field: value" line, allowing leading whitespace.
fn field_value<'a>(text: &'a str, keys: &[&str]) -> Option<String> {
    for line in text.lines() {
        let trimmed = line.trim();
        for key in keys {
            let prefix = format!("{key}:");
            if trimmed.to_lowercase().starts_with(&prefix.to_lowercase()) {
                let value = trimmed[prefix.len()..].trim().to_string();
                if !value.is_empty() {
                    return Some(value);
                }
            }
        }
    }
    None
}

/// Try to find the best matching package id from `winget search`.
fn search_identifier(query: &str) -> Option<String> {
    let out = run_winget(&[
        "search",
        query,
        "--accept-source-agreements",
        "--disable-interactivity",
    ])?;

    // Output is a table: Name  Id  Version  ...
    // Find the header to locate the Id column, then read the first data row.
    let mut lines = out.lines().filter(|l| !l.trim().is_empty());
    let header = lines.find(|l| l.contains("Id") && (l.contains("Name") || l.contains("Version")))?;
    let id_col = header.find("Id")?;

    for line in lines {
        // Skip the separator row of dashes.
        if line.trim().chars().all(|c| c == '-' || c.is_whitespace()) {
            continue;
        }
        if line.len() <= id_col {
            continue;
        }
        let rest = &line[id_col..];
        let id = rest.split_whitespace().next().unwrap_or("").to_string();
        if id.contains('.') {
            return Some(id);
        }
    }
    None
}

fn show_by_id(id: &str) -> Option<String> {
    run_winget(&[
        "show",
        "--id",
        id,
        "--exact",
        "--accept-source-agreements",
        "--disable-interactivity",
    ])
}

/// Look up a package in Winget by product name and (optionally) publisher.
pub fn winget_lookup(name: String, publisher: String) -> WingetPackage {
    if !winget_available() {
        return WingetPackage {
            found: false,
            message: "Winget is not installed. Install App Installer from the Microsoft Store."
                .into(),
            ..Default::default()
        };
    }

    let query = if name.trim().is_empty() {
        publisher.trim().to_string()
    } else {
        name.trim().to_string()
    };
    if query.is_empty() {
        return WingetPackage {
            found: false,
            message: "No product name available to search Winget.".into(),
            ..Default::default()
        };
    }

    let id = match search_identifier(&query) {
        Some(id) => id,
        None => {
            return WingetPackage {
                found: false,
                message: format!("No Winget package matched \"{query}\"."),
                ..Default::default()
            }
        }
    };

    let show = match show_by_id(&id) {
        Some(s) => s,
        None => {
            return WingetPackage {
                found: false,
                package_identifier: id.clone(),
                message: format!("Found id {id} but winget show returned nothing."),
                ..Default::default()
            }
        }
    };

    // First line of `winget show` is typically "Found <Name> [<Id>]".
    let package_name = show
        .lines()
        .find(|l| l.to_lowercase().starts_with("found "))
        .map(|l| {
            let after = l.trim()[6..].trim();
            after.split('[').next().unwrap_or(after).trim().to_string()
        })
        .unwrap_or_else(|| query.clone());

    let publisher_out = field_value(&show, &["Publisher"]).unwrap_or(publisher);
    let version = field_value(&show, &["Version"]).unwrap_or_default();
    let moniker = field_value(&show, &["Moniker"]).unwrap_or_default();
    let homepage = field_value(&show, &["Homepage", "Publisher Url", "PublisherUrl"]).unwrap_or_default();
    let license = field_value(&show, &["License"]).unwrap_or_default();
    let release_notes_url =
        field_value(&show, &["Release Notes Url", "ReleaseNotesUrl"]).unwrap_or_default();
    let installer_url =
        field_value(&show, &["Installer Url", "InstallerUrl", "Download Url"]).unwrap_or_default();
    let installer_type =
        field_value(&show, &["Installer Type", "InstallerType"]).unwrap_or_default();

    // Confidence: exact id with a dot and a matching name token => high.
    let name_token = query.to_lowercase();
    let id_lower = id.to_lowercase();
    let confidence = if id_lower.contains(&name_token)
        || package_name.to_lowercase().contains(&name_token)
    {
        96
    } else {
        88
    };

    WingetPackage {
        found: true,
        package_identifier: id,
        package_name,
        publisher: publisher_out,
        version,
        moniker,
        homepage,
        license,
        release_notes_url,
        installer_url,
        installer_type,
        confidence_percent: confidence,
        raw: show,
        message: String::new(),
    }
}
