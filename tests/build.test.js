const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const root = path.join(__dirname, "..");
const build = (args, outDir) => {
  const result = spawnSync(process.execPath, [path.join(root, "scripts/build.mjs"), ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, ZENSPECT_DIST: outDir },
    timeout: 60000
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result;
};
const tempDist = () => fs.mkdtempSync(path.join(os.tmpdir(), "zenspect-build-"));

test("build script produces a Chrome package with the service worker manifest", () => {
  const out = tempDist();
  const result = build(["chrome"], out);
  assert.match(result.stdout, /Built chrome extension/);

  const chromeDir = path.join(out, "chrome");
  const manifest = JSON.parse(fs.readFileSync(path.join(chromeDir, "manifest.json"), "utf8"));
  assert.equal(manifest.background.service_worker, "background.js");
  assert.equal(manifest.browser_specific_settings, undefined);
  for (const file of ["background.js", "src/browser-compat.js", "src/utils.js", "src/content.js", "icons/icon-128.png", "LICENSE"]) {
    assert.ok(fs.existsSync(path.join(chromeDir, file)), `Chrome build is missing ${file}`);
  }
  assert.equal(fs.existsSync(path.join(out, "firefox")), false, "chrome-only build created a Firefox package");
});

test("build script produces a Firefox package with Gecko manifest and background scripts", () => {
  const out = tempDist();
  build(["firefox"], out);

  const firefoxDir = path.join(out, "firefox");
  const manifest = JSON.parse(fs.readFileSync(path.join(firefoxDir, "manifest.json"), "utf8"));
  assert.deepEqual(manifest.background.scripts, ["background.js"]);
  assert.equal(manifest.background.service_worker, undefined);
  assert.ok(manifest.browser_specific_settings.gecko.id);
  for (const file of ["background.js", "src/browser-compat.js", "src/content.js", "icons/icon-128.png", "LICENSE"]) {
    assert.ok(fs.existsSync(path.join(firefoxDir, file)), `Firefox build is missing ${file}`);
  }
  assert.equal(fs.existsSync(path.join(out, "chrome")), false, "firefox-only build created a Chrome package");
});

test("build script builds both targets by default", () => {
  const out = tempDist();
  build([], out);
  const chromeManifest = JSON.parse(fs.readFileSync(path.join(out, "chrome/manifest.json"), "utf8"));
  const firefoxManifest = JSON.parse(fs.readFileSync(path.join(out, "firefox/manifest.json"), "utf8"));
  assert.equal(chromeManifest.background.service_worker, "background.js");
  assert.deepEqual(firefoxManifest.background.scripts, ["background.js"]);
  assert.equal(chromeManifest.version, firefoxManifest.version);
});

test("build script rejects unknown targets", () => {
  const out = tempDist();
  const result = spawnSync(process.execPath, [path.join(root, "scripts/build.mjs"), "safari"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, ZENSPECT_DIST: out },
    timeout: 60000
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unknown target/);
});
