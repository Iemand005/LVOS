# VulpOS Sidebar Extension

A minimal Manifest V3 browser extension that opens https://vulpos.pages.dev in the browser sidebar. One `manifest.json` is used for both Chrome and Firefox.

## Files

- `manifest.json` — Extension manifest (Manifest V3, cross-browser).
- `panel.html` — Sidebar page containing a full-height, borderless iframe.
- `bg.js` — Background script that wires the toolbar button to the sidebar.
- `README.md` — This file.

## How it works

- **Chrome** uses the Side Panel API (`side_panel` + `sidePanel` permission). On startup, `bg.js` calls `chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })` so the toolbar button opens the side panel.
- **Firefox** uses the Sidebar Action API (`sidebar_action`). `bg.js` listens for `action.onClicked` and calls `browser.sidebarAction.toggle()` directly inside the click handler (no `await` before it, to preserve the user-gesture context Firefox requires).
- The browser is detected at runtime with `globalThis.chrome?.sidePanel`.

## Load locally (Chrome)

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Select this `extension/` folder.
5. Click the extension's toolbar button (pin it from the puzzle-piece menu if needed). The VulpOS side panel should open.

## Load locally (Firefox)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select the `manifest.json` file inside this `extension/` folder.
4. Click the extension's toolbar button. The VulpOS sidebar should toggle open/closed.

> Note: Temporary add-ons in Firefox are removed when Firefox closes.

## Package

### Chrome (`.zip` for the Chrome Web Store / manual install)

1. From the repository root, create a zip containing only the extension files:
   - **PowerShell:** `Compress-Archive -Path extension\manifest.json,extension\panel.html,extension\bg.js -DestinationPath vulpos-sidebar-chrome.zip`
   - **macOS/Linux:** `cd extension && zip ../vulpos-sidebar-chrome.zip manifest.json panel.html bg.js`
2. Upload the zip to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole), or keep it for manual distribution.

### Firefox (`.zip` / `.xpi` for AMO or manual install)

1. Create a zip with the files at the archive root (not inside a nested folder):
   - **PowerShell:** `Compress-Archive -Path extension\manifest.json,extension\panel.html,extension\bg.js -DestinationPath vulpos-sidebar-firefox.zip`
   - **macOS/Linux:** `cd extension && zip ../vulpos-sidebar-firefox.zip manifest.json panel.html bg.js`
2. For local/manual install, rename to `.xpi` if desired: `vulpos-sidebar-firefox.xpi`.
3. For distribution, submit the zip to [addons.mozilla.org](https://addons.mozilla.org/developers/). Firefox requires extensions to be signed for permanent installation (temporary loading via `about:debugging` does not).

## Manual test checklist

### Chrome

1. Load the unpacked extension from `chrome://extensions`.
2. Confirm the extension loads without manifest errors.
3. Pin the extension and click its toolbar button.
4. Verify the side panel opens and shows VulpOS (https://vulpos.pages.dev) in an iframe.
5. Close and reopen the side panel via the toolbar button to confirm it reopens.
6. Open DevTools for the service worker (`chrome://extensions` → extension details → "service worker") and confirm there are no console errors.

### Firefox

1. Load the temporary add-on from `about:debugging#/runtime/this-firefox` by selecting `manifest.json`.
2. Confirm the add-on loads without manifest errors.
3. Click the toolbar button.
4. Verify the sidebar opens and shows VulpOS (https://vulpos.pages.dev) in an iframe.
5. Click the toolbar button again and verify the sidebar toggles closed (and reopens on the next click).
6. Open the add-on's Inspect console from `about:debugging` and confirm there are no console errors.

## Notes / constraints

- No inline scripts, no remotely hosted scripts, no host permissions, no content scripts, no frameworks, no build step.
- The embedded site is loaded inside an iframe; its own behavior is governed by that site.
- `browser_specific_settings.gecko.data_collection_permissions.required` is set to `["none"]` as requested. If Firefox rejects this key in your target Firefox version, confirm the current AMO/manifest requirements for that version (this field is part of Firefox's newer extension metadata requirements).
- The manifest includes both `background.service_worker` (Chrome) and `background.scripts` (Firefox) for cross-browser MV3 compatibility. `side_panel` is a Chrome key and `sidebar_action` is a Firefox key; each browser uses the one it supports and ignores the other.
