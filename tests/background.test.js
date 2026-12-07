const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadBackground(options = {}) {
  const listeners = {};
  const injections = [];
  const errors = [];
  const api = {
    action: { onClicked: { addListener: (listener) => { listeners.action = listener; } } },
    commands: { onCommand: { addListener: (listener) => { listeners.command = listener; } } },
    scripting: {
      executeScript: async (details) => {
        if (options.rejectWith) throw options.rejectWith;
        injections.push(details);
      }
    }
  };
  const source = fs.readFileSync(path.join(__dirname, "../background.js"), "utf8");
  const context = { console: { error: (...args) => errors.push(args) } };
  context[options.apiName || "browser"] = api;
  vm.runInNewContext(source, context);
  return { listeners, injections, errors };
}

const EXPECTED_FILES = [
  "src/browser-compat.js", "src/utils.js", "src/styles.js", "src/overlay.js", "src/panel.js", "src/inspector-state.js", "src/content.js"
];

test("toolbar click injects the inspector into the active tab", async () => {
  const { listeners, injections } = loadBackground();
  await listeners.action({ id: 17 });
  assert.equal(injections.length, 1);
  assert.equal(injections[0].target.tabId, 17);
  assert.deepEqual(Array.from(injections[0].files), EXPECTED_FILES);
});

test("toolbar click without a tab id does not inject scripts", async () => {
  const { listeners, injections } = loadBackground();
  await listeners.action({});
  assert.equal(injections.length, 0);
});

test("the configured inspector shortcut injects the same script sequence", async () => {
  const { listeners, injections } = loadBackground();
  await listeners.command("toggle-inspector", { id: 21 });
  assert.equal(injections.length, 1);
  assert.equal(injections[0].target.tabId, 21);
  assert.deepEqual(Array.from(injections[0].files), EXPECTED_FILES);
});

test("unknown commands and commands without a tab do not inject scripts", async () => {
  const { listeners, injections } = loadBackground();
  await listeners.command("some-other-command", { id: 22 });
  await listeners.command("toggle-inspector", {});
  assert.equal(injections.length, 0);
});

test("uses the chrome namespace in Chromium-based browsers", async () => {
  const { listeners, injections } = loadBackground({ apiName: "chrome" });
  await listeners.action({ id: 31 });
  assert.equal(injections.length, 1);
  assert.equal(injections[0].target.tabId, 31);
  assert.deepEqual(Array.from(injections[0].files), EXPECTED_FILES);
});

test("chrome namespace shortcut injects the same script sequence", async () => {
  const { listeners, injections } = loadBackground({ apiName: "chrome" });
  await listeners.command("toggle-inspector", { id: 32 });
  assert.equal(injections.length, 1);
  assert.equal(injections[0].target.tabId, 32);
  assert.deepEqual(Array.from(injections[0].files), EXPECTED_FILES);
});

test("chrome namespace catches and logs injection failures", async () => {
  const boom = new Error("Cannot access chrome:// page");
  const { listeners, errors } = loadBackground({ apiName: "chrome", rejectWith: boom });
  await listeners.action({ id: 33 });
  await listeners.command("toggle-inspector", { id: 34 });
  assert.equal(errors.length, 2);
  assert.equal(errors[0][1], boom);
  assert.equal(errors[1][1], boom);
});

test("injection sequence loads the compat layer first and content last", () => {
  assert.equal(EXPECTED_FILES[0], "src/browser-compat.js");
  assert.equal(EXPECTED_FILES.at(-1), "src/content.js");
  for (const file of EXPECTED_FILES) {
    assert.ok(fs.existsSync(path.join(__dirname, "..", file)), `Missing injected file: ${file}`);
  }
});

test("manifest declares the supported Firefox version, permissions, toolbar action, and shortcut", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "../manifest.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.permissions.includes("activeTab"));
  assert.ok(manifest.permissions.includes("scripting"));
  assert.ok(manifest.permissions.includes("storage"));
  assert.ok(manifest.action);
  assert.ok(manifest.commands["toggle-inspector"]);
  assert.ok(manifest.browser_specific_settings.gecko.strict_min_version);
  assert.equal(manifest.background.scripts[0], "background.js");
});

test("chrome manifest uses a service worker, raster icons, and no Firefox-only keys", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "../manifest.chrome.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(Array.from(manifest.permissions), ["activeTab", "scripting", "storage"]);
  assert.equal(manifest.background.service_worker, "background.js");
  assert.equal(manifest.browser_specific_settings, undefined);
  assert.ok(manifest.minimum_chrome_version);
  for (const iconPath of Object.values(manifest.icons)) {
    assert.match(iconPath, /\.png$/);
    assert.ok(fs.existsSync(path.join(__dirname, "..", iconPath)), `Missing icon: ${iconPath}`);
  }
});

test("toolbar click and shortcut command catch and log executeScript failures", async () => {
  const boom = new Error("Restricted page");
  const { listeners, errors } = loadBackground({ rejectWith: boom });
  await listeners.action({ id: 99 });
  await listeners.command("toggle-inspector", { id: 100 });
  assert.equal(errors.length, 2);
  assert.equal(errors[0][1], boom);
  assert.equal(errors[1][1], boom);
});

test("manifest icon files exist on disk", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "../manifest.json"), "utf8"));
  for (const iconPath of Object.values(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(__dirname, "..", iconPath)), `Missing icon: ${iconPath}`);
  }
});
