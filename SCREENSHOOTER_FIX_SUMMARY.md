# VulpOS Screenshooter Fix Summary

## Problem
The screenshooter was not working even though the library was included. 
- `screenShooter` was `null`
- Shift+click on desktop elements did nothing
- `getScreenShooter()` returned `null`

## Root Cause
The `ScreenShooter` class was defined in `Scripts/WebGraphics/ScreenShooter.js` but was **never attached to the global `window` object`. 

In strict mode (VulpOS uses `"use strict"`), a class declaration stays in module scope and doesn't automatically become a global variable. The `getScreenShooter()` function in `DesktopManager.js` checks `typeof ScreenShooter`, which was `undefined`, causing it to return `null`.

## Fix
Added `window.ScreenShooter = ScreenShooter;` to the ScreenShooter source file, so the class is available globally.

### Files Modified
1. `Scripts/WebGraphics/ScreenShooter.js` - line 8: `window.ScreenShooter = ScreenShooter;`
2. `Dist/Scripts/WebGraphics/ScreenShooter.js` - line 7: same fix (dist version)
3. `Applications/StereogramMaker/WebGraphics/ScreenShooter.js` - line 6: same fix
4. `Applications/RenderDonkey/WebGraphics/ScreenShooter.js` - line 6: same fix

## How It Works Now
When the ScreenShooter script loads, it sets `window.ScreenShooter`. When `DesktopManager.getScreenShooter()` runs, `typeof ScreenShooter` is now `"function"`, so it returns a new `ScreenShooter` instance.

## Usage (After Fix)
1. Open VulpOS in browser
2. Press and hold **Shift** - cursor changes to selection mode
3. Click on any desktop window/element
4. Screenshot is captured and automatically downloaded

## Browser Compatibility
The screenshooter requires the `html-in-canvas` API (`drawElementImage`):
- Chrome: 109+
- Firefox: 124+  
- Safari: 15.4+

If you see "html-in-canvas unavailable", update your browser or check compatibility.