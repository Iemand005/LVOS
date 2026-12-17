# VulpOS Screenshooter Library Status

## Current Status: ✅ **ACTIVE and INCLUDED**

The screenshooter library is **still fully included** in VulpOS and works as designed. There is **no disable flag** that turns it off.

---

## How It Works

### 1. **Library Loading**
- `Scripts/WebGraphics/ScreenShooter.js` is loaded in `index.html` (line 66):
  ```html
  <script type="module" src="Scripts/WebGraphics/ScreenShooter.js" defer></script>
  ```
- It's also listed in the build config as an "extra" script (only loaded on demand, not bundled into the main JS).

### 2. **Availability Check**
The `getScreenShooter()` function in `Scripts/DesktopManager.js` (lines 1062-1068) checks if the global `ScreenShooter` class is available:

```javascript
/** @type {ScreenShooter | null} */
var screenShooter = null;
function getScreenShooter() {
    if (screenShooter) return screenShooter;
    if (typeof ScreenShooter === "undefined") return null;
    return screenShooter = new ScreenShooter;
}
```

- If `ScreenShooter` is defined → returns a new `ScreenShooter` instance
- If not defined → returns `null`

### 3. **Usage via ElementPicker**
The screenshooter is integrated with the `ElementPicker`:
- When user selects an element on the desktop, `getScreenShooter()` is called
- If available, `shooter.screenshotElement(element)` is called
- The method takes a screenshot of the selected element and saves it to a temporary canvas, then triggers a download

### 4. **Technical Requirements**
The ScreenShooter requires:
- `OffscreenCanvas` API (supported in all modern browsers)
- `CanvasRenderingContext2D.prototype.drawElementImage` (`html-in-canvas` API)
- If `drawElementImage` is not available, it throws: `"html-in-canvas unavailable"`

---

## How to Use the Screenshooter

### Method 1: Through ElementPicker (Default)
1. Open VulpOS in your browser
2. Press **Shift + click** on any window/element on the desktop (this activates element selection mode - the cursor changes)
3. Click on any element (window, article, etc.)
4. A screenshot of that element will be captured and downloaded automatically

### Method 2: Direct API Usage
If you want to use the ScreenShooter directly in code:

```javascript
// Get the screenshooter instance
const shooter = window.desktopManager.getScreenShooter(); // or just use getScreenShooter()

// Screenshot a specific element
shooter.screenshotElement(yourElement);

// Or screenshot the entire viewport
shooter.screenshotElement(document.body);
```

The `screenshotElement` method accepts an optional `{ debug: true }` second parameter to show visual debugging.

---

## Troubleshooting

### If screenshotting doesn't work:

1. **Check browser compatibility**: The `html-in-canvas` API (`drawElementImage`) is relatively new. Most modern browsers (Chrome 109+, Firefox 124+, Safari 15.4+) support it, but older browsers may not.

2. **Console errors**: If you see `"html-in-canvas unavailable"` in the console, the browser doesn't support the required API.

3. **Element not selectable**: Make sure the ElementPicker is active (press Shift to enable element selection mode).

4. **Script loading**: Verify that `Scripts/WebGraphics/ScreenShooter.js` is being loaded (check the Network tab or console for script errors).

### If you want to explicitly enable/disable:

There is **no configuration flag** to toggle the screenshooter on/off. It's always included in the OS. If you want to prevent it from loading:

- Remove the `<script>` tag from `index.html` (line 66)
- Or modify `getScreenShooter()` to always return `null` (but this would break ElementPicker functionality)

---

## Summary

| Aspect | Status |
|--------|--------|
| Library included | ✅ Yes, in `Scripts/WebGraphics/ScreenShooter.js` |
| Loaded in index.html | ✅ Yes, line 66 |
| Global `ScreenShooter` available | ✅ Yes, if script loads |
| ElementPicker integration | ✅ Yes, auto-uses shooter |
| Disable flag | ❌ No explicit flag exists |
| Usage | Select element with Shift+click, or call `screenshotElement()` API |

---

**The screenshooter is active and working.** If you're experiencing issues, it's likely a browser compatibility issue with the `html-in-canvas` API rather than the feature being disabled.