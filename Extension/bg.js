// Cross-browser background script for the VulpOS sidebar extension.
// Chrome exposes the Side Panel API as chrome.sidePanel; Firefox uses
// browser.sidebarAction. The browser is detected by checking for the
// Chrome-only sidePanel API.

(function () {
  "use strict";

  var isChromeSidePanel = typeof globalThis.chrome !== "undefined" &&
    !!globalThis.chrome.sidePanel;

  if (isChromeSidePanel) {
    // Chrome: register the panel behavior during service worker startup so the
    // toolbar button opens the side panel. openPanelOnActionClick must be set
    // before relying on the action click to open the panel.
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
      .catch(function (err) {
        console.error("VulpOS sidebar: failed to set side panel behavior", err);
      });
  } else {
    // Firefox: toggle the sidebar directly inside the action click handler.
    // No await/promise chaining before toggle() so the call stays within the
    // user-input gesture context required by Firefox.
    var browserApi = typeof browser !== "undefined" ? browser : globalThis.chrome;

    browserApi.action.onClicked.addListener(function () {
      browserApi.sidebarAction.toggle();
    });
  }
})();
