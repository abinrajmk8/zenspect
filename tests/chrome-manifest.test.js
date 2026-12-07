const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");
const readManifest = (name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
const firefox = readManifest("manifest.json");
const chrome = readManifest("manifest.chrome.json");

test("Chrome manifest keeps the shared extension identity", () => {
  assert.equal(chrome.manifest_version, 3);
  assert.equal(chrome.name, firefox.name);
  assert.equal(chrome.version, firefox.version);
  assert.equal(chrome.description, firefox.description);
  assert.equal(chrome.homepage_url, firefox.homepage_url);
  assert.deepEqual(chrome.permissions, firefox.permissions);
  assert.deepEqual(chrome.commands, firefox.commands);
  assert.equal(chrome.action.default_title, firefox.action.default_title);
});

test("Chrome manifest uses a service worker and avoids Firefox-only keys", () => {
  assert.equal(chrome.background.service_worker, "background.js");
  assert.equal(chrome.background.scripts, undefined);
  assert.equal(chrome.browser_specific_settings, undefined);
  assert.equal(chrome.sidebar_action, undefined);
  assert.match(String(chrome.minimum_chrome_version), /^\d+$/);
  assert.ok(Number(chrome.minimum_chrome_version) >= 109);
});

test("Chrome manifest declares raster icons for every action size", () => {
  const sizes = ["16", "32", "48", "128"];
  for (const size of sizes) {
    assert.match(chrome.icons[size], /\.png$/);
    assert.match(chrome.action.default_icon[size], /\.png$/);
    assert.equal(chrome.icons[size], chrome.action.default_icon[size]);
    assert.ok(fs.existsSync(path.join(root, chrome.icons[size])), `Missing Chrome icon: ${chrome.icons[size]}`);
  }
  for (const iconPath of Object.values(chrome.icons)) {
    assert.doesNotMatch(iconPath, /\.svg$/);
  }
});

test("Chrome manifest only references files that exist", () => {
  assert.ok(fs.existsSync(path.join(root, chrome.background.service_worker)), "Missing Chrome service worker");
  for (const iconPath of Object.values(chrome.icons)) {
    assert.ok(fs.existsSync(path.join(root, iconPath)), `Missing Chrome manifest file: ${iconPath}`);
  }
});

test("Firefox manifest still uses background scripts and Gecko settings", () => {
  assert.deepEqual(firefox.background.scripts, ["background.js"]);
  assert.equal(firefox.background.service_worker, undefined);
  assert.ok(firefox.browser_specific_settings.gecko.id);
  assert.ok(firefox.browser_specific_settings.gecko.strict_min_version);
  assert.deepEqual(firefox.browser_specific_settings.gecko.data_collection_permissions.required, ["none"]);
});
