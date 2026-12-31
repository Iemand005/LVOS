
var HOME_URL = "https://www.google.com/webhp?igu=1";

var browserWindow = (window.windows && window.windows.browser) ? window.windows.browser : null;
var browserform = document.getElementById("browserform");
var addressInput = document.getElementById("browseraddress");
var tabsContainer = document.getElementById("browsertabs");
var framesContainer = document.getElementById("browserframes");

var backBtn = document.getElementById("btn-back");
var forwardBtn = document.getElementById("btn-forward");
var reloadBtn = document.getElementById("btn-reload");
var homeBtn = document.getElementById("btn-home");
var externalBtn = document.getElementById("btn-open-external");
var newTabBtn = document.getElementById("btn-newtab");

var tabs = [];
var activeTabId = null;
var tabCounter = 0;

function isBrowserAppUrl(href) {
    return typeof href === "string" && href.indexOf("Applications/Browser/") !== -1;
}

// Keep VulpOS dock integration when running inside the desktop.
if (browserWindow && typeof browserWindow.createOpenButton === "function" && typeof dockapplist !== "undefined" && dockapplist) {
    if (!browserWindow._dockButtonAdded) {
        dockapplist.appendChild(browserWindow.createOpenButton());
        browserWindow._dockButtonAdded = true;
    }
}

function normalizeUrl(input) {
    var url = (input || "").trim();
    if (!url) return HOME_URL;

    var hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url);
    var looksLikeHost = url.indexOf(".") !== -1 || url.indexOf("localhost") === 0 || url.indexOf(":/") !== -1 || url.indexOf(":") === 0;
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
        if (u.hostname === "www.google.com" && (u.pathname === "/webhp" || u.pathname === "/search")) return "Google";
        return u.hostname || "New Tab";
    } catch (e) {
        return "New Tab";
    }
}

function getDisplayUrl(urlString) {
    try {
        var u = new URL(urlString, window.location.href);
        if (isBrowserAppUrl(u.href)) return "";
        return u.href;
    } catch (e) {
        return urlString || "";
    }
}

function getActiveTab() {
    for (var i = 0; i < tabs.length; i++) {
        if (tabs[i].id === activeTabId) return tabs[i];
    }
    return null;
}

function updateAddressBar(tab) {
    if (!addressInput) return;
    addressInput.value = tab ? getDisplayUrl(tab.url) : "";
}

function updateTabElement(tab) {
    if (!tab || !tab.tabEl) return;
    var titleEl = tab.tabEl.querySelector(".browser-tab-title");
    if (titleEl) titleEl.textContent = tab.title || "New Tab";
    tab.tabEl.title = tab.title || "New Tab";
}

function setActiveTab(id) {
    activeTabId = id;
    for (var i = 0; i < tabs.length; i++) {
        var tab = tabs[i];
        var isActive = tab.id === id;
        if (tab.tabEl) {
            if (isActive) tab.tabEl.classList.add("active");
            else tab.tabEl.classList.remove("active");
        }
        if (tab.iframeEl) {
            tab.iframeEl.style.display = isActive ? "block" : "none";
        }
    }
    updateAddressBar(getActiveTab());
}

function navigateTab(tab, input) {
    if (!tab) return;
    var target = normalizeUrl(input);
    var url;
    try {
        url = new URL(target);
    } catch (e) {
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

    tab.url = url.href;
    tab.title = getDisplayTitle(url.href);
    updateTabElement(tab);
    if (tab.iframeEl) tab.iframeEl.src = url.href;
    if (tab.id === activeTabId) updateAddressBar(tab);
}

function closeTab(id) {
    var index = -1;
    for (var i = 0; i < tabs.length; i++) {
        if (tabs[i].id === id) { index = i; break; }
    }
    if (index === -1) return;

    var tab = tabs[index];
    var wasActive = tab.id === activeTabId;

    if (tab.iframeEl && tab.iframeEl.parentNode) tab.iframeEl.parentNode.removeChild(tab.iframeEl);
    if (tab.tabEl && tab.tabEl.parentNode) tab.tabEl.parentNode.removeChild(tab.tabEl);
    tabs.splice(index, 1);

    if (!tabs.length) {
        createTab(HOME_URL, true);
        return;
    }

    if (wasActive) {
        var next = tabs[index] || tabs[index - 1] || tabs[0];
        setActiveTab(next.id);
    }
}

function createTab(url, makeActive) {
    tabCounter += 1;
    var id = "tab-" + tabCounter + "-" + Date.now();
    var initialUrl = normalizeUrl(url || HOME_URL);

    var tabEl = document.createElement("div");
    tabEl.className = "browser-tab";
    tabEl.setAttribute("role", "button");
    tabEl.setAttribute("tabindex", "0");

    var icon = document.createElement("span");
    icon.className = "browser-tab-favicon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.2"/><ellipse cx="8" cy="8" rx="2.8" ry="6.5" fill="none" stroke="currentColor" stroke-width="1"/><line x1="1.5" y1="8" x2="14.5" y2="8" stroke="currentColor" stroke-width="1"/></svg>';

    var title = document.createElement("span");
    title.className = "browser-tab-title";
    title.textContent = "New Tab";

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "tab-close";
    closeBtn.title = "Close tab";
    closeBtn.setAttribute("aria-label", "Close tab");
    closeBtn.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 4l8 8M12 4 4 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

    tabEl.appendChild(icon);
    tabEl.appendChild(title);
    tabEl.appendChild(closeBtn);

    var iframeEl = document.createElement("iframe");
    iframeEl.className = "browser-frame";
    iframeEl.setAttribute("title", "Browser content");
    iframeEl.setAttribute("allow", "fullscreen; clipboard-read; clipboard-write");
    iframeEl.src = initialUrl;

    var tab = {
        id: id,
        url: initialUrl,
        title: getDisplayTitle(initialUrl),
        tabEl: tabEl,
        iframeEl: iframeEl
    };

    tabEl.addEventListener("click", function (e) {
        if (e.target && e.target.closest && e.target.closest(".tab-close")) return;
        setActiveTab(tab.id);
    });
    tabEl.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setActiveTab(tab.id);
        }
    });
    closeBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        closeTab(tab.id);
    });

    iframeEl.addEventListener("load", function () {
        // Cross-origin pages can't be inspected; keep the last known navigated URL/title.
        tab.title = getDisplayTitle(tab.url);
        updateTabElement(tab);
        if (tab.id === activeTabId) updateAddressBar(tab);
    });

    tabsContainer.appendChild(tabEl);
    framesContainer.appendChild(iframeEl);
    tabs.push(tab);
    updateTabElement(tab);

    if (makeActive || !activeTabId) {
        setActiveTab(tab.id);
    } else {
        iframeEl.style.display = "none";
    }

    return tab;
}

function navigateActive(input) {
    var tab = getActiveTab();
    if (!tab) {
        tab = createTab(HOME_URL, true);
    }
    navigateTab(tab, input);
}

if (browserform) {
    browserform.addEventListener("submit", function (event) {
        event.preventDefault();
        var value = addressInput ? addressInput.value : "";
        navigateActive(value);
    });
}

if (backBtn) {
    backBtn.addEventListener("click", function () {
        var tab = getActiveTab();
        if (!tab || !tab.iframeEl) return;
        try {
            tab.iframeEl.contentWindow.history.back();
        } catch (e) {
            console.warn("Back navigation unavailable:", e.message);
        }
    });
}

if (forwardBtn) {
    forwardBtn.addEventListener("click", function () {
        var tab = getActiveTab();
        if (!tab || !tab.iframeEl) return;
        try {
            tab.iframeEl.contentWindow.history.forward();
        } catch (e) {
            console.warn("Forward navigation unavailable:", e.message);
        }
    });
}

if (reloadBtn) {
    reloadBtn.addEventListener("click", function () {
        var tab = getActiveTab();
        if (!tab || !tab.iframeEl) return;
        try {
            tab.iframeEl.contentWindow.location.reload();
        } catch (e) {
            if (tab.iframeEl.src) tab.iframeEl.src = tab.iframeEl.src;
        }
    });
}

if (homeBtn) {
    homeBtn.addEventListener("click", function () {
        navigateActive(HOME_URL);
    });
}

if (externalBtn) {
    externalBtn.addEventListener("click", function () {
        var tab = getActiveTab();
        var current = (tab && tab.url) ? tab.url : ((addressInput && addressInput.value) ? addressInput.value : HOME_URL);
        window.open(normalizeUrl(current), "_blank");
    });
}

if (newTabBtn) {
    newTabBtn.addEventListener("click", function () {
        var tab = createTab(HOME_URL, true);
        if (addressInput) {
            addressInput.focus();
            addressInput.select();
        }
        return tab;
    });
}

// Initial tab.
createTab(HOME_URL, true);
