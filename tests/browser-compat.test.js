const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/browser-compat.js"), "utf8");

function load(scope) {
  const context = { ...scope };
  context.globalThis = context;
  vm.runInNewContext(source, context);
  return context;
}

test("maps chrome to browser in Chromium-based browsers", () => {
  const chrome = { runtime: { id: "abc" }, storage: { local: {} } };
  const context = load({ chrome });
  assert.equal(context.browser, chrome);
  assert.equal(context.__ZenSpect.env.api, chrome);
  assert.equal(context.__ZenSpect.env.isChrome, true);
  assert.equal(context.__ZenSpect.env.isFirefox, false);
  assert.equal(context.__ZenSpect.env.shortcutSettingsHint, "chrome://extensions/shortcuts");
});

test("keeps the native browser namespace in Firefox", () => {
  const browser = { runtime: { id: "abc" }, storage: { local: {} } };
  const context = load({ browser });
  assert.equal(context.browser, browser);
  assert.equal(context.__ZenSpect.env.isChrome, false);
  assert.equal(context.__ZenSpect.env.isFirefox, true);
  assert.match(context.__ZenSpect.env.shortcutSettingsHint, /about:addons/);
});

test("does not replace an existing browser namespace with chrome", () => {
  const browser = { runtime: { id: "firefox" }, storage: { local: {} } };
  const chrome = { runtime: { id: "chrome" }, storage: { local: {} } };
  const context = load({ browser, chrome });
  assert.equal(context.browser, browser);
  assert.equal(context.__ZenSpect.env.isChrome, false);
});

test("compat layer tolerates a page without extension APIs", () => {
  const context = load({});
  assert.equal(context.browser, undefined);
  assert.equal(context.__ZenSpect.env.api, null);
  assert.equal(context.__ZenSpect.env.isChrome, false);
});

test("compat layer ignores page-level chrome objects without extension APIs", () => {
  const context = load({ chrome: { loadTimes() {}, csi() {} } });
  assert.equal(context.browser, undefined);
  assert.equal(context.__ZenSpect.env.api, null);
  assert.equal(context.__ZenSpect.env.isChrome, false);
  assert.equal(context.__ZenSpect.env.isFirefox, true);
  assert.match(context.__ZenSpect.env.shortcutSettingsHint, /about:addons/);
});

test("compat layer is idempotent when content scripts are reinjected", () => {
  const chrome = { runtime: { id: "abc" }, storage: { local: {} } };
  const context = load({ chrome });
  const firstApi = context.__ZenSpect.env.api;
  vm.runInNewContext(source, context);
  assert.equal(context.browser, chrome);
  assert.equal(context.__ZenSpect.env.api, firstApi);
  assert.equal(context.__ZenSpect.env.isChrome, true);
  assert.equal(context.__ZenSpect.env.shortcutSettingsHint, "chrome://extensions/shortcuts");
});

test("compat layer works when globalThis is the only available scope", () => {
  const chrome = { runtime: { id: "worker" }, storage: { local: {} } };
  const context = { chrome };
  context.globalThis = context;
  vm.runInNewContext(source, context);
  assert.equal(context.browser, chrome);
  assert.equal(context.__ZenSpect.env.name, "chrome");
});

test("detects Chrome 148's browser alias via chrome-extension URLs", () => {
  const chrome = {
    runtime: { id: "abc", getURL: (value) => `chrome-extension://abc/${value}` },
    storage: { local: {} }
  };
  const browser = {
    runtime: { id: "abc", getURL: (value) => `chrome-extension://abc/${value}` },
    storage: { local: {} }
  };
  const context = load({ browser, chrome });
  assert.equal(context.__ZenSpect.env.isChrome, true);
  assert.equal(context.__ZenSpect.env.isFirefox, false);
  assert.equal(context.browser, chrome, "Chrome should use the canonical chrome namespace");
  assert.equal(context.__ZenSpect.env.api, chrome);
});

test("detects Firefox via moz-extension URLs even when chrome exists", () => {
  const browser = {
    runtime: { id: "abc", getURL: (value) => `moz-extension://abc/${value}` },
    storage: { local: {} }
  };
  const chrome = {
    runtime: { id: "abc", getURL: (value) => `moz-extension://abc/${value}` },
    storage: { local: {} }
  };
  const context = load({ browser, chrome });
  assert.equal(context.browser, browser);
  assert.equal(context.__ZenSpect.env.api, browser);
  assert.equal(context.__ZenSpect.env.isChrome, false);
  assert.equal(context.__ZenSpect.env.isFirefox, true);
  assert.match(context.__ZenSpect.env.shortcutSettingsHint, /about:addons/);
});

test("treats runtime.getBrowserInfo as a Firefox signal", () => {
  const browser = {
    runtime: { id: "abc", getBrowserInfo: async () => ({ name: "Firefox" }) },
    storage: { local: {} }
  };
  const context = load({ browser });
  assert.equal(context.__ZenSpect.env.isChrome, false);
  assert.equal(context.__ZenSpect.env.isFirefox, true);
});

test("falls back to namespace detection when getURL throws", () => {
  const chrome = {
    runtime: { id: "abc", getURL: () => { throw new Error("not allowed"); } },
    storage: { local: {} }
  };
  const context = load({ chrome });
  assert.equal(context.__ZenSpect.env.isChrome, true);
  assert.equal(context.browser, chrome);
});
