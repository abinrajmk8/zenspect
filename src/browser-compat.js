(() => {
  const scope = typeof globalThis !== "undefined" ? globalThis : window;
  const nativeBrowser = scope.browser;
  const chromeApi = scope.chrome;
  const hasChromeExtensionApi = Boolean(chromeApi?.runtime && chromeApi?.storage);
  const api = nativeBrowser || chromeApi || null;

  // Chrome 148+ exposes a `browser` alias that is distinct from `chrome`, so
  // identity checks alone cannot tell it apart from Firefox. Ask the runtime
  // for an extension URL: Chrome returns chrome-extension:// and Firefox
  // returns moz-extension://.
  let chromeUrl = false;
  let firefoxUrl = false;
  try {
    const extensionUrl = api?.runtime?.getURL?.("__zenspect_probe__");
    chromeUrl = typeof extensionUrl === "string" && extensionUrl.startsWith("chrome-extension://");
    firefoxUrl = typeof extensionUrl === "string" && extensionUrl.startsWith("moz-extension://");
  } catch (_) {
    // Ignore and fall back to namespace detection below.
  }
  const hasFirefoxRuntime = typeof nativeBrowser?.runtime?.getBrowserInfo === "function";
  const isChromeFamily = chromeUrl || (!firefoxUrl && !hasFirefoxRuntime && hasChromeExtensionApi
    && (!nativeBrowser || nativeBrowser === chromeApi));

  // Provide one canonical promise-based namespace to the rest of the
  // extension. In Chrome prefer `chrome` over the newer `browser` alias so
  // every API surface is available.
  if (isChromeFamily) scope.browser = chromeApi;

  scope.__ZenSpect = scope.__ZenSpect || {};
  scope.__ZenSpect.env = {
    api: scope.browser || (hasChromeExtensionApi ? chromeApi : null),
    isChrome: isChromeFamily,
    isFirefox: !isChromeFamily,
    name: isChromeFamily ? "chrome" : "firefox",
    shortcutSettingsHint: isChromeFamily
      ? "chrome://extensions/shortcuts"
      : "about:addons → Manage Extension Shortcuts"
  };
})();
