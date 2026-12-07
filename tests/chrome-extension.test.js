const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const test = require("node:test");
const { findChrome } = require("./helpers/chrome-path");

const root = path.join(__dirname, "..");
const firefoxManifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
const chromeBinary = findChrome();
const version = chromeBinary
  ? spawnSync(chromeBinary, ["--version"], { encoding: "utf8", timeout: 10000 }).stdout || ""
  : "";
const chromeMajor = Number((version.match(/(\d+)\./) || [])[1] || 0);
const skip = !chromeBinary
  ? "Chrome/Chromium not available; install it or set CHROME_BIN"
  : chromeMajor < 126
    ? `Chrome ${chromeMajor || "unknown"} is too old for Extensions.loadUnpacked (need 126+)`
    : false;

test("Chrome loads the built extension and injects the inspector", { skip, timeout: 120000 }, () => {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), "zenspect-chrome-e2e-"));
  const outputPath = path.join(outputDir, "result.json");
  execFileSync(process.execPath, [path.join(__dirname, "helpers/chrome-extension-e2e.mjs"), outputPath], {
    cwd: root,
    encoding: "utf8",
    timeout: 120000,
    env: { ...process.env, CHROME_BIN: chromeBinary },
    stdio: "pipe"
  });

  const result = JSON.parse(fs.readFileSync(outputPath, "utf8"));

  assert.match(result.chrome, /Chrome\s+\d+\./);
  assert.equal(result.extension.name, "ZenSpect");
  assert.equal(result.extension.version, firefoxManifest.version);
  assert.equal(result.extension.enabled, true);
  assert.equal(result.manifest.service_worker, "background.js");
  assert.equal(result.manifest.scripts, undefined, "Chrome service worker must not use background.scripts");

  assert.equal(result.page.host, true);
  assert.equal(result.page.shadow, true);
  assert.equal(result.page.panel, true);
  assert.equal(result.page.themeButton, true);
  assert.equal(result.page.envName, "chrome");
  assert.equal(result.page.isChrome, true);
  assert.equal(result.page.isFirefox, false);
  assert.equal(result.page.shortcut, "chrome://extensions/shortcuts");
  assert.equal(result.page.browserType, "object");
  assert.equal(result.page.sameApi, true, "browser should be backed by the chrome namespace");

  assert.match(result.pinned.status, /Element pinned/);
  assert.match(result.pinned.selector, /#target/);
  assert.ok(result.pinned.sections >= 5, `expected panel sections, got ${result.pinned.sections}`);
  assert.equal(result.pinned.overlay, true);
  assert.doesNotMatch(result.console, /exception:/i, result.console);
});
