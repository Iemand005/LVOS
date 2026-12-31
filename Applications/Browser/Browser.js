
var HOME_URL = "https://www.google.com/webhp?igu=1";

var browserWindow = (window.windows && window.windows.browser) ? window.windows.browser : null;
var browser = browserWindow ? browserWindow.target : document.body;
var browserform = document.getElementById("browserform");
var browserframe = document.getElementById("browserframe");
var addressInput = document.getElementById("browseraddress");
var tabTitle = document.getElementById("tabtitle");

var backBtn = document.getElementById("btn-back");
var forwardBtn = document.getElementById("btn-forward");
var reloadBtn = document.getElementById("btn-reload");
var homeBtn = document.getElementById("btn-home");
var externalBtn = document.getElementById("btn-open-external");

function isBrowserAppUrl(href) {
    return typeof href === "string" && href.indexOf("Applications/Browser/") !== -1;
}

// Keep VulpOS dock integration when running inside the desktop.
if (browserWindow && typeof browserWindow.createOpenButton === "function" && typeof dockapplist !== "undefined" && dockapplist) {
    if (!browserWindow._dockButtonAdded) {
        dockapplist.appendChild(browserWindow.createOpenButton());
        browserWindow._dockButtonAdded = true;
    }
    if (window.windows && window.windows.console && !window.windows.console._dockButtonAdded && typeof window.windows.console.createOpenButton === "function") {
        dockapplist.appendChild(window.windows.console.createOpenButton());
        window.windows.console._dockButtonAdded = true;
    }
}

function normalizeUrl(input) {
    var url = (input || "").trim();
    if (!url) return HOME_URL;

    // If it looks like a search query (no dot and no scheme), send to Google.
    var hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url);
    var looksLikeHost = url.indexOf(".") !== -1 || url.indexOf("localhost") === 0 || url.indexOf(":/") !== -1;
    if (!hasScheme && !looksLikeHost) {
        return "https://www.google.com/search?igu=1&q=" + encodeURIComponent(url);
    }

    if (!/^https?:\/\//i.test(url) && !hasScheme) {
        url = "https://" + url;
    }
    return url;
}

function getDisplayTitle(urlString) {
    try {
        var u = new URL(urlString, window.location.href);
        if (isBrowserAppUrl(u.href)) return "New Tab";
        return u.hostname || "New Tab";
    } catch (e) {
        return "New Tab";
    }
}

function setAddress(urlString) {
    if (!addressInput) return;
    try {
        var u = new URL(urlString, window.location.href);
        if (isBrowserAppUrl(u.href)) {
            addressInput.value = "";
            return;
        }
        addressInput.value = u.href;
    } catch (e) {
        addressInput.value = urlString || "";
    }
}

function updateTab(urlString) {
    if (tabTitle) tabTitle.textContent = getDisplayTitle(urlString);
    setAddress(urlString);
}

function navigate(input) {
    var target = normalizeUrl(input);
    var url;
    try {
        url = new URL(target);
    } catch (e) {
        // Fallback: treat as search
        url = new URL("https://www.google.com/search?igu=1&q=" + encodeURIComponent(String(input || "")));
    }

    console.log("The browser is navigating to '" + url.href + "'");

    // Preserve existing YouTube handoff behavior.
    try {
        if (url.hostname.indexOf("youtube") !== -1 && url.pathname === "/watch") {
            if (typeof windowManager !== "undefined" && windowManager.windows && windowManager.windows.video && typeof windowManager.windows.video.openUrl === "function") {
                windowManager.windows.video.openUrl(url.href);
                return;
            }
        }
    } catch (ytErr) {
        // ignore and continue with normal navigation
    }

    browserframe.src = url.href;
    updateTab(url.href);
}

if (browserform) {
    browserform.addEventListener("submit", function (event) {
        event.preventDefault();
        var value = addressInput ? addressInput.value : "";
        navigate(value);
    });
}

if (backBtn) {
    backBtn.addEventListener("click", function () {
        try {
            browserframe.contentWindow.history.back();
        } catch (e) {
            // Cross-origin history access can fail in some contexts; ignore.
            console.warn("Back navigation unavailable:", e.message);
        }
    });
}

if (forwardBtn) {
    forwardBtn.addEventListener("click", function () {
        try {
            browserframe.contentWindow.history.forward();
        } catch (e) {
            console.warn("Forward navigation unavailable:", e.message);
        }
    });
}

if (reloadBtn) {
    reloadBtn.addEventListener("click", function () {
        try {
            browserframe.contentWindow.location.reload();
        } catch (e) {
            // Cross-origin reload fallback
            if (browserframe.src) browserframe.src = browserframe.src;
        }
    });
}

if (homeBtn) {
    homeBtn.addEventListener("click", function () {
        navigate(HOME_URL);
    });
}

if (externalBtn) {
    externalBtn.addEventListener("click", function () {
        var current = (addressInput && addressInput.value) ? addressInput.value : HOME_URL;
        var target = normalizeUrl(current);
        window.open(target, "_blank");
    });
}

// When the iframe loads, update the tab/address to the known src (cross-origin prevents reading location).
if (browserframe) {
    browserframe.addEventListener("load", function () {
        var current = browserframe.getAttribute("src") || HOME_URL;
        // Don't show internal error page URL as a "normal" address unless that's what we navigated to.
        updateTab(current);
    });
}

// Initial navigation/state.
(function initBrowser() {
    var initial = HOME_URL;
    if (browserframe) {
        var existing = browserframe.getAttribute("src");
        // If the HTML already points at home, keep it; otherwise force home.
        if (!existing || isBrowserAppUrl(existing) || existing === "about:blank") {
            browserframe.src = initial;
        } else {
            initial = existing;
        }
    }
    updateTab(initial);
})();
