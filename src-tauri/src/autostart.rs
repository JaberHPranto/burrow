//! Start on login (Settings → General) for installed builds.
//!
//! The login entry (`~/.config/autostart/Burrow.desktop`) stores the path of
//! the binary that wrote it, so an entry written by a dev build or by an old
//! version mid-upgrade can point at the wrong file, and Burrow silently stops
//! coming back after a reboot. So on every start of an installed build:
//! - the first time, turn it on (a launcher with clipboard history should be
//!   running after login); the user can turn it off in Settings;
//! - after that, if it's on, rewrite the entry with this binary's path.

use tauri::{AppHandle, Manager};
use tauri_plugin_autostart::ManagerExt;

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
}
