use serde::{Deserialize, Serialize};

/// Snapshot of the user's current Windows 11 personalization settings.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct WindowsThemeInfo {
    /// True when Windows apps use light theme.
    pub apps_use_light_theme: bool,
    /// True when the Windows shell (taskbar/start) uses light theme.
    pub system_uses_light_theme: bool,
    /// Accent color as #RRGGBB derived from DWM.
    pub accent_color: String,
    /// True when "Show accent color on title bars and window borders" is on.
    pub color_prevalence: bool,
    /// True when the registry could be read successfully.
    pub available: bool,
}

const FALLBACK_ACCENT: &str = "#28A9E0";

#[cfg(windows)]
fn read_windows_theme() -> WindowsThemeInfo {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);

    let mut info = WindowsThemeInfo {
        apps_use_light_theme: true,
        system_uses_light_theme: true,
        accent_color: FALLBACK_ACCENT.to_string(),
        color_prevalence: false,
        available: false,
    };

    if let Ok(personalize) = hkcu.open_subkey(
        r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize",
    ) {
        if let Ok(value) = personalize.get_value::<u32, _>("AppsUseLightTheme") {
            info.apps_use_light_theme = value != 0;
            info.available = true;
        }
        if let Ok(value) = personalize.get_value::<u32, _>("SystemUsesLightTheme") {
            info.system_uses_light_theme = value != 0;
            info.available = true;
        }
    }

    if let Ok(dwm) = hkcu.open_subkey(r"Software\Microsoft\Windows\DWM") {
        // AccentColor is stored as 0xAABBGGRR (ABGR) in the registry.
        if let Ok(abgr) = dwm.get_value::<u32, _>("AccentColor") {
            let r = abgr & 0xFF;
            let g = (abgr >> 8) & 0xFF;
            let b = (abgr >> 16) & 0xFF;
            info.accent_color = format!("#{:02X}{:02X}{:02X}", r, g, b);
            info.available = true;
        }
        if let Ok(prevalence) = dwm.get_value::<u32, _>("ColorPrevalence") {
            info.color_prevalence = prevalence != 0;
        }
    }

    info
}

#[cfg(not(windows))]
fn read_windows_theme() -> WindowsThemeInfo {
    WindowsThemeInfo {
        apps_use_light_theme: true,
        system_uses_light_theme: true,
        accent_color: FALLBACK_ACCENT.to_string(),
        color_prevalence: false,
        available: false,
    }
}

pub fn get_windows_theme() -> WindowsThemeInfo {
    read_windows_theme()
}
