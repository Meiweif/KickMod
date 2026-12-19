# KickMod 1.2.0

## Using the new header

Click KickMod immediately to the left of **Replay 2026** to open settings. The window stays open as you use the page. Drag its title bar to move it. Press Escape or use the close button to dismiss it.

On layouts without Replay, KickMod uses the available space at the start of the header actions. When the navigation takes up that space, the button uses the next free gap. On pages without a usable header, open **Settings** from the extension popup.

## Changes since 1.1.3

- The popup includes a master switch, a language picker and a shortcut to searchable settings. The settings window can also open in a separate tab.
- Added chat character counts, configurable command replies and bulk moderation controls.
- Added viewer counts for streams that hide the number, a player audio compressor and recording download controls.
- Updated the launcher, rewards hub countdown, Events and Drops cards, account detection, chat toolbar, session statistics, moderation counter and playback controls for Kick's redesigned layout.
- Hiding Pin or Delete now removes the empty hover toolbar when no actions remain. The inline moderation controls stay available.
- Narrow settings windows open with a compact navigation rail. The popup language list supports keyboard focus and Escape.

## Local installation

Use the folder containing `manifest.json` in `unpacked/v1.2.0`. Load the Chromium or Opera folder from the browser's extension developer mode. In Firefox, use **This Firefox** in `about:debugging` and load the Firefox manifest as a temporary add-on. The ZIP files are unsigned store packages. Existing preferences belong to the installed extension ID. Updating the same installation keeps that ID. A separate unpacked copy may use separate storage.

The three ZIP files share the version in the root manifest. Run `powershell -ExecutionPolicy Bypass -File scripts/build-release.ps1` to rebuild them and the versioned checksum file. See [the compatibility audit](QA_1.2.0.md) for runtime coverage and limitations.
