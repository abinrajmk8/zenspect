// Chrome/Chromium expose `chrome`; Firefox exposes `browser`. Both return
// promises for these Manifest V3 APIs, so pick whichever namespace exists.
const extensionApi = typeof browser !== "undefined" ? browser : globalThis.chrome;

// browser-compat must run before the other content scripts so `browser`
// resolves to the native extension API in Chrome and Chromium browsers.
const INJECTION_FILES = [
  "src/browser-compat.js",
  "src/utils.js",
  "src/styles.js",
  "src/overlay.js",
  "src/panel.js",
  "src/inspector-state.js",
  "src/content.js"
];

const injectInspector = async (tab) => {
  if (!tab?.id) return;
  try {
    await extensionApi.scripting.executeScript({
      target: { tabId: tab.id },
      files: INJECTION_FILES
    });
  } catch (err) {
    console.error("[ZenSpect] Failed to inject:", err);
  }
};

extensionApi.action.onClicked.addListener(injectInspector);

extensionApi.commands.onCommand.addListener(async (command, tab) => {
  if (command !== "toggle-inspector") return;
  await injectInspector(tab);
});
