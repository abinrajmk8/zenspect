const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CANDIDATES = [
  process.env.CHROME_BIN,
  "google-chrome",
  "google-chrome-stable",
  "chromium",
  "chromium-browser",
  "chrome"
].filter(Boolean);

function findChrome() {
  for (const binary of CANDIDATES) {
    const result = spawnSync(binary, ["--version"], { encoding: "utf8", timeout: 10000 });
    if (!result.error && result.status === 0) return binary;
  }
  return null;
}

function runChromeCapture(helper, chromeBinary) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "zenspect-chrome-test-"));
  const output = path.join(directory, "results.json");
  execFileSync(process.execPath, [helper, output], {
    encoding: "utf8",
    timeout: 120000,
    env: { ...process.env, CHROME_BIN: chromeBinary },
    stdio: "pipe"
  });
  return JSON.parse(fs.readFileSync(output, "utf8"));
}

module.exports = { findChrome, runChromeCapture };
