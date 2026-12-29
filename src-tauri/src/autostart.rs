//! Start on login (Settings → General) for installed builds.
//!
//! The login entry (`~/.config/autostart/Burrow.desktop`) stores the path of
//! the binary that wrote it, so an entry written by a dev build or by an old
//! version mid-upgrade can point at the wrong file, and Burrow silently stops
//! coming back after a reboot. So on every start of an installed build:
//! - the first time, turn it on (a launcher with clipboard history should be
//!   running after login); the user can turn it off in Settings;
//! - after that, if it's on, rewrite the entry with this binary's path.
//!
//! The entry runs `burrow --autostart`. A dev build started that way (an entry
//! left over from `npm run app:dev`) quits at once instead of showing "Could
//! not connect to localhost" with no dev server running; see `lib.rs`.
//! Shortcuts saved by a dev build are repointed the same way
//! (`hotkeys::refresh_commands`).

use tauri::{AppHandle, Manager};
use tauri_plugin_autostart::ManagerExt;

/// The argument the login entry starts Burrow with.
pub const ARG: &str = "--autostart";

/// Name of the login entry (`~/.config/autostart/Burrow.desktop`).
pub const ENTRY_NAME: &str = "Burrow";

/// Marks that the first-run default was applied, so turning it off sticks.
const MARKER: &str = "autostart-default-applied";

pub fn refresh(app: &AppHandle) {
    if cfg!(debug_assertions) {
        return; // never register a dev build to start on login
    }
    let launcher = app.autolaunch();
    let Ok(dir) = app.path().app_data_dir() else { return };
    let marker = dir.join(MARKER);
    if !marker.exists() {
        let _ = launcher.enable();
        let _ = std::fs::create_dir_all(&dir).and_then(|()| std::fs::write(&marker, ""));
    } else if launcher.is_enabled().unwrap_or(false) {
        let _ = launcher.enable();
    }
    // gsettings is a subprocess per call: keep it off the startup path.
    std::thread::spawn(crate::commands::hotkeys::refresh_commands);
}

/// A dev build started by the login entry: it has no dev server to load.
pub fn is_stray_dev_start() -> bool {
    cfg!(debug_assertions) && std::env::args().any(|a| a == ARG)
}

#[cfg(test)]
mod tests {
    /// Ubuntu universe ships an unrelated `burrow` (Kafka lag checker, 1.2.1). If our
    /// .deb is also called `burrow`, unattended-upgrades "upgrades" it to theirs and
    /// /usr/bin/burrow disappears after the next boot. The bundler names the package
    /// after productName (kebab-case), so keep that unique and the binary `burrow`.
    #[test]
    fn deb_package_name_does_not_clash_with_ubuntu_burrow() {
        let conf: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let product = conf["productName"].as_str().unwrap();
        let package = product.to_lowercase().replace(' ', "-");
        assert_ne!(package, "burrow");
        assert_eq!(conf["mainBinaryName"], "burrow");
    }
}
