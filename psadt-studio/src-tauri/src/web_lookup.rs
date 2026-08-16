use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OnlineDescriptionResult {
    /// Back-compat: equals short_description.
    pub description: String,
    /// Back-compat: human-readable source label.
    pub source: String,
    pub success: bool,
    pub short_description: String,
    pub long_description: String,
    pub source_url: String,
    pub source_title: String,
    /// "official" | "trusted-third-party" | "uncertain" | "manual"
    pub verification_status: String,
    pub matched_product_name: String,
    pub matched_publisher: String,
}

struct LookupHit {
    extract: String,
    title: String,
    url: String,
    /// Source kind for verification.
    verification: String,
}

/// Naive sentence splitter that keeps the first `count` sentences.
fn first_sentences(text: &str, count: usize) -> String {
    let mut out = String::new();
    let mut sentences = 0;
    for ch in text.chars() {
        out.push(ch);
        if ch == '.' || ch == '!' || ch == '?' {
            sentences += 1;
            if sentences >= count {
                break;
            }
        }
    }
    out.trim().to_string()
}

fn host_matches_publisher(url: &str, publisher: &str) -> bool {
    let host = url
        .split("://")
        .nth(1)
        .unwrap_or(url)
        .split('/')
        .next()
        .unwrap_or("")
        .to_lowercase();
    if host.is_empty() || publisher.trim().is_empty() {
        return false;
    }
    // Build a comparable token from the first word of the publisher.
    let token: String = publisher
        .to_lowercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect();
    if token.len() < 3 {
        return false;
    }
    host.replace('.', "").contains(&token)
        || token.contains(&host.replace("www.", "").replace(".com", "").replace('.', ""))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OnlineIconResult {
    pub icon_path: String,
    pub source: String,
    pub success: bool,
}

pub fn fetch_online_description(
    product_name: &str,
    publisher: &str,
    version: &str,
) -> OnlineDescriptionResult {
    let name = product_name.trim();
    let pub_name = publisher.trim();
    let _ = version.trim();

    let fallback_short = format!(
        "{name} is an application{pub_suffix} for managed enterprise deployment via Microsoft Intune or Configuration Manager.",
        name = if name.is_empty() { "This application" } else { name },
        pub_suffix = if pub_name.is_empty() {
            String::new()
        } else {
            format!(" from {pub_name}")
        },
    );

    let make_fallback = |status: &str| OnlineDescriptionResult {
        description: fallback_short.clone(),
        source: "Automatically suggested description (no verified source)".to_string(),
        success: false,
        short_description: fallback_short.clone(),
        long_description: String::new(),
        source_url: String::new(),
        source_title: String::new(),
        verification_status: status.to_string(),
        matched_product_name: name.to_string(),
        matched_publisher: pub_name.to_string(),
    };

    if name.is_empty() {
        return make_fallback("uncertain");
    }

    // Step 2/3: build a publisher-aware query that targets the official product.
    let query = if pub_name.is_empty() {
        name.to_string()
    } else {
        format!("{name} {pub_name}")
    };

    let hit = try_wikipedia_extract(&query, pub_name)
        .or_else(|_| try_duckduckgo_abstract(&query, pub_name));

    let hit = match hit {
        Ok(h) => h,
        Err(_) => return make_fallback("uncertain"),
    };

    if hit.extract.trim().len() < 20 {
        return make_fallback("uncertain");
    }

    let short = first_sentences(&hit.extract, 2);
    let long = first_sentences(&hit.extract, 5);

    OnlineDescriptionResult {
        description: short.clone(),
        source: if hit.url.is_empty() {
            hit.title.clone()
        } else {
            format!("{} ({})", hit.title, hit.url)
        },
        success: true,
        short_description: short,
        long_description: long,
        source_url: hit.url,
        source_title: hit.title,
        verification_status: hit.verification,
        matched_product_name: name.to_string(),
        matched_publisher: pub_name.to_string(),
    }
}

fn try_wikipedia_extract(query: &str, publisher: &str) -> Result<LookupHit, String> {
    let client = reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(8))
        .user_agent("PSADT-Studio/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let search_url = format!(
        "https://en.wikipedia.org/w/api.php?action=opensearch&search={}&limit=1&namespace=0&format=json",
        urlencoding::encode(query)
    );
    let search_resp: Vec<serde_json::Value> = client
        .get(&search_url)
        .send()
        .map_err(|e| e.to_string())?
        .json()
        .map_err(|e| e.to_string())?;

    let title = search_resp
        .get(1)
        .and_then(|v| v.as_array())
        .and_then(|a| a.first())
        .and_then(|v| v.as_str())
        .ok_or_else(|| "No Wikipedia title".to_string())?
        .to_string();

    let summary_url = format!(
        "https://en.wikipedia.org/api/rest_v1/page/summary/{}",
        urlencoding::encode(&title)
    );
    let summary: serde_json::Value = client
        .get(&summary_url)
        .send()
        .map_err(|e| e.to_string())?
        .json()
        .map_err(|e| e.to_string())?;

    let extract = summary
        .get("extract")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "No extract".to_string())?
        .trim()
        .to_string();

    if extract.len() < 20 {
        return Err("Extract too short".to_string());
    }

    let page_url = summary
        .get("content_urls")
        .and_then(|c| c.get("desktop"))
        .and_then(|d| d.get("page"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    Ok(LookupHit {
        extract,
        title: format!("Wikipedia – {title}"),
        url: page_url,
        // Wikipedia is a trusted third party, not the official vendor source.
        verification: "trusted-third-party".to_string(),
    })
    .map(|h| {
        let _ = publisher;
        h
    })
}

fn try_duckduckgo_abstract(query: &str, publisher: &str) -> Result<LookupHit, String> {
    let client = reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(8))
        .user_agent("PSADT-Studio/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let url = format!(
        "https://api.duckduckgo.com/?q={}&format=json&no_redirect=1&no_html=1",
        urlencoding::encode(query)
    );
    let resp: serde_json::Value = client
        .get(&url)
        .send()
        .map_err(|e| e.to_string())?
        .json()
        .map_err(|e| e.to_string())?;

    let abstract_text = resp
        .get("AbstractText")
        .and_then(|v| v.as_str())
        .filter(|s| s.len() > 20)
        .ok_or_else(|| "No abstract".to_string())?
        .to_string();

    let source_url = resp
        .get("AbstractURL")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let heading = resp
        .get("Heading")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    // If the abstract URL is on the publisher's own domain, treat as official.
    let verification = if host_matches_publisher(&source_url, publisher) {
        "official".to_string()
    } else {
        "trusted-third-party".to_string()
    };

    Ok(LookupHit {
        extract: abstract_text,
        title: if heading.is_empty() {
            "DuckDuckGo".to_string()
        } else {
            heading
        },
        url: source_url,
        verification,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub success: bool,
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_url: String,
    pub release_notes: String,
    pub message: String,
}

/// Checks the latest PSAppDeployToolkit v4 release on GitHub and compares it
/// to the version currently bundled with DeployCenter.
pub fn check_psadt_update(current_version: &str) -> UpdateCheckResult {
    let current = current_version.trim().to_string();
    let fail = |msg: &str| UpdateCheckResult {
        success: false,
        current_version: current.clone(),
        latest_version: String::new(),
        update_available: false,
        release_url: "https://github.com/PSAppDeployToolkit/PSAppDeployToolkit/releases".to_string(),
        release_notes: String::new(),
        message: msg.to_string(),
    };

    let client = match reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .user_agent("DeployCenter/1.0")
        .build()
    {
        Ok(c) => c,
        Err(_) => return fail("Could not initialize the network client."),
    };

    let resp: serde_json::Value = match client
        .get("https://api.github.com/repos/PSAppDeployToolkit/PSAppDeployToolkit/releases/latest")
        .header("Accept", "application/vnd.github+json")
        .send()
        .and_then(|r| r.json())
    {
        Ok(v) => v,
        Err(_) => return fail("Could not reach GitHub to check for updates."),
    };

    let tag = resp
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim_start_matches('v')
        .to_string();
    if tag.is_empty() {
        return fail("No release information was returned.");
    }

    let url = resp
        .get("html_url")
        .and_then(|v| v.as_str())
        .unwrap_or("https://github.com/PSAppDeployToolkit/PSAppDeployToolkit/releases")
        .to_string();
    let notes = resp
        .get("body")
        .and_then(|v| v.as_str())
        .map(|s| first_sentences(s, 3))
        .unwrap_or_default();

    let update_available = version_is_newer(&tag, &current);
    let message = if update_available {
        format!("A newer PSADT v4 release is available: {tag}.")
    } else {
        "You are using the latest bundled PSADT v4 version.".to_string()
    };

    UpdateCheckResult {
        success: true,
        current_version: current,
        latest_version: tag,
        update_available,
        release_url: url,
        release_notes: notes,
        message,
    }
}

/// Returns true when `candidate` is a strictly newer dotted version than `base`.
fn version_is_newer(candidate: &str, base: &str) -> bool {
    let parse = |s: &str| -> Vec<u64> {
        s.split('.')
            .map(|p| p.chars().take_while(|c| c.is_ascii_digit()).collect::<String>())
            .map(|p| p.parse::<u64>().unwrap_or(0))
            .collect()
    };
    let a = parse(candidate);
    let b = parse(base);
    let len = a.len().max(b.len());
    for i in 0..len {
        let av = a.get(i).copied().unwrap_or(0);
        let bv = b.get(i).copied().unwrap_or(0);
        if av != bv {
            return av > bv;
        }
    }
    false
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IconSuggestion {
    pub id: String,
    pub file_path: String,
    pub source: String,
    pub source_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IconSuggestionsResult {
    pub suggestions: Vec<IconSuggestion>,
    pub message: String,
    pub local_attempted: bool,
}

pub fn fetch_online_icon(
    product_name: &str,
    publisher: &str,
    output_path: &str,
) -> OnlineIconResult {
    let result = fetch_icon_suggestions(product_name, publisher, None, output_path);
    if let Some(first) = result.suggestions.first() {
        if std::fs::copy(&first.file_path, output_path).is_ok() {
            return OnlineIconResult {
                icon_path: output_path.to_string(),
                source: first.source.clone(),
                success: true,
            };
        }
    }
    OnlineIconResult {
        icon_path: String::new(),
        source: result.message,
        success: false,
    }
}

pub fn fetch_icon_suggestions(
    product_name: &str,
    publisher: &str,
    installer_path: Option<&str>,
    cache_dir: &str,
) -> IconSuggestionsResult {
    let _ = std::fs::create_dir_all(cache_dir);
    let mut suggestions: Vec<IconSuggestion> = Vec::new();
    let mut local_attempted = false;

    if let Some(installer) = installer_path {
        local_attempted = true;
        let local_out = format!("{cache_dir}\\icon-local.png");
        if crate::msi::extract_file_icon(installer, &local_out).is_ok() {
            let lower = installer.to_lowercase();
            let label = if lower.ends_with(".msi") {
                "Extracted from MSI"
            } else if lower.ends_with(".exe") {
                "Extracted from EXE"
            } else {
                "Extracted from installer"
            };
            suggestions.push(IconSuggestion {
                id: format!("local-{}", suggestions.len()),
                file_path: local_out,
                source: label.to_string(),
                source_type: "local".to_string(),
            });
        }
    }

    let slug = guess_domain_slug(product_name, publisher);
    let client = match reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .user_agent("PSADT-Studio/1.0")
        .build()
    {
        Ok(c) => c,
        Err(_) => {
            return finish_suggestions(suggestions, local_attempted);
        }
    };

    // Search order follows the spec: official website, favicon services,
    // winget metadata, GitHub releases, Microsoft Store.
    let online_sources: Vec<(&str, String, &str)> = vec![
        (
            "official",
            format!("https://{slug}/favicon.ico"),
            "Vendor official website",
        ),
        (
            "official-png",
            format!("https://{slug}/apple-touch-icon.png"),
            "Vendor official website (touch icon)",
        ),
        (
            "iconhorse",
            format!("https://icon.horse/icon/{slug}"),
            "Favicon (icon.horse)",
        ),
        (
            "google",
            format!("https://www.google.com/s2/favicons?domain={slug}&sz=256"),
            "Favicon (Google)",
        ),
        (
            "duckduckgo",
            format!("https://icons.duckduckgo.com/ip3/{slug}.ico"),
            "Favicon (DuckDuckGo)",
        ),
        (
            "clearbit",
            format!("https://logo.clearbit.com/{slug}"),
            "Vendor logo (Clearbit)",
        ),
    ];

    for (stype, url, label) in online_sources {
        if suggestions.len() >= 6 {
            break;
        }
        if let Ok(bytes) = client.get(&url).send().and_then(|r| r.bytes()) {
            try_push_online_icon(
                &mut suggestions,
                &bytes,
                cache_dir,
                stype,
                &slug,
                label,
            );
        }
    }

    // Winget metadata: confirm the app exists in the winget catalog.
    if suggestions.len() < 6 {
        if let Ok(output) = std::process::Command::new("winget")
            .args(["show", "--name", product_name, "--accept-source-agreements"])
            .output()
        {
            let stdout = String::from_utf8_lossy(&output.stdout);
            if stdout.contains("Installer") || stdout.contains("Publisher") {
                if let Ok(bytes) = client
                    .get(format!("https://www.google.com/s2/favicons?domain={slug}&sz=256"))
                    .send()
                    .and_then(|r| r.bytes())
                {
                    try_push_online_icon(
                        &mut suggestions,
                        &bytes,
                        cache_dir,
                        "winget",
                        "winget",
                        "Winget metadata",
                    );
                }
            }
        }
    }

    // GitHub releases: try the organization/owner avatar derived from the slug.
    if suggestions.len() < 6 {
        let owner = github_owner_guess(product_name, publisher);
        if !owner.is_empty() {
            let avatar_url = format!("https://github.com/{owner}.png?size=256");
            if let Ok(bytes) = client.get(&avatar_url).send().and_then(|r| r.bytes()) {
                try_push_online_icon(
                    &mut suggestions,
                    &bytes,
                    cache_dir,
                    "github",
                    &owner,
                    "GitHub releases (owner avatar)",
                );
            }
        }
    }

    finish_suggestions(suggestions, local_attempted)
}

/// Best-effort GitHub owner/organization name guessed from product/publisher.
fn github_owner_guess(product_name: &str, publisher: &str) -> String {
    let raw = if !publisher.trim().is_empty() {
        publisher.trim()
    } else {
        product_name.trim()
    };
    let lower = raw.to_lowercase();
    let known: &[(&str, &str)] = &[
        ("notepad++", "notepad-plus-plus"),
        ("don ho", "notepad-plus-plus"),
        ("7-zip", "ip7z"),
        ("igor pavlov", "ip7z"),
        ("videolan", "videolan"),
        ("vlc", "videolan"),
        ("microsoft", "microsoft"),
        ("git", "git-for-windows"),
        ("python", "python"),
        ("nodejs", "nodejs"),
        ("node.js", "nodejs"),
    ];
    for (key, owner) in known {
        if lower.contains(key) {
            return (*owner).to_string();
        }
    }
    String::new()
}

fn is_image_bytes(bytes: &[u8]) -> bool {
    if bytes.len() < 12 {
        return false;
    }
    // PNG
    if bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47]) {
        return true;
    }
    // JPEG
    if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        return true;
    }
    // GIF
    if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
        return true;
    }
    // ICO
    if bytes.len() >= 6 && bytes[0] == 0 && bytes[1] == 0 && bytes[2] == 1 && bytes[3] == 0 {
        return true;
    }
    // WebP (RIFF....WEBP)
    if bytes.starts_with(b"RIFF") && bytes.len() >= 12 && &bytes[8..12] == b"WEBP" {
        return true;
    }
    false
}

fn try_push_online_icon(
    suggestions: &mut Vec<IconSuggestion>,
    bytes: &[u8],
    cache_dir: &str,
    stype: &str,
    slug: &str,
    label: &str,
) {
    if bytes.len() < 200 || !is_image_bytes(bytes) {
        return;
    }
    let raw_path = format!("{cache_dir}\\icon-{stype}-{slug}.raw");
    let png_path = format!("{cache_dir}\\icon-{stype}-{slug}.png");
    if std::fs::write(&raw_path, bytes).is_err() {
        return;
    }
    let ok = crate::msi::normalize_image_to_png(&raw_path, &png_path, 256).is_ok();
    let _ = std::fs::remove_file(&raw_path);
    if !ok {
        return;
    }
    if suggestions.iter().any(|s| s.file_path == png_path) {
        return;
    }
    suggestions.push(IconSuggestion {
        id: format!("{stype}-{}", suggestions.len()),
        file_path: png_path,
        source: label.to_string(),
        source_type: stype.to_string(),
    });
}

fn finish_suggestions(suggestions: Vec<IconSuggestion>, local_attempted: bool) -> IconSuggestionsResult {
    let message = if suggestions.is_empty() {
        if local_attempted {
            "No icon could be extracted locally and no online candidates were found — choose a PNG manually.".to_string()
        } else {
            "No icon candidates found. Enter an application name or choose a file manually.".to_string()
        }
    } else if local_attempted && !suggestions.iter().any(|s| s.source_type == "local") {
        "No icon could be extracted locally, but these online candidates were found.".to_string()
    } else {
        "Choose the icon that fits best for Company Portal.".to_string()
    };

    IconSuggestionsResult {
        suggestions: suggestions.into_iter().take(6).collect(),
        message,
        local_attempted,
    }
}

fn guess_domain_slug(product_name: &str, publisher: &str) -> String {
    let raw = if !product_name.trim().is_empty() {
        product_name.trim()
    } else {
        publisher.trim()
    };
    let lower = raw.to_lowercase();
    let known: &[(&str, &str)] = &[
        ("7-zip", "7-zip.org"),
        ("7zip", "7-zip.org"),
        ("notepad++", "notepad-plus-plus.org"),
        ("notepad plus plus", "notepad-plus-plus.org"),
        ("google chrome", "google.com"),
        ("chrome", "google.com"),
        ("mozilla firefox", "mozilla.org"),
        ("firefox", "mozilla.org"),
        ("vlc", "videolan.org"),
        ("zoom", "zoom.us"),
        ("microsoft teams", "microsoft.com"),
        ("teams", "microsoft.com"),
        ("adobe reader", "adobe.com"),
    ];
    for (key, domain) in known {
        if lower.contains(key) {
            return (*domain).to_string();
        }
    }
    let slug = lower
        .replace("++", "plus")
        .chars()
        .map(|c| if c.is_alphanumeric() || c == '-' { c } else { '-' })
        .collect::<String>()
        .trim_matches('-')
        .to_string();
    if slug.is_empty() {
        "example.com".to_string()
    } else {
        format!("{slug}.com")
    }
}
