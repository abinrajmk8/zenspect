const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { findChrome, runChromeCapture } = require("./helpers/chrome-path");

const resultsPath = process.env.ZENSPECT_CHROME_COMPAT_RESULTS;
const chromeBinary = resultsPath ? null : findChrome();
const skip = !resultsPath && !chromeBinary
  ? "Chrome/Chromium not available; install it or set CHROME_BIN"
  : false;

test("ZenSpect Chrome compatibility and sanitizer probe", { skip }, async (t) => {
  const results = resultsPath
    ? JSON.parse(fs.readFileSync(resultsPath, "utf8"))
    : runChromeCapture(path.join(__dirname, "helpers/capture-chrome-compat.mjs"), chromeBinary);

  for (const mode of ["fallback", "native"]) {
    const cases = results[mode];
    assert.ok(Array.isArray(cases) && cases.length > 0, `Chrome ${mode} probe emitted no cases`);
    for (const item of cases) {
      await t.test(`${mode}: ${item.title}`, () => {
        assert.equal(item.pass, true, item.error || "Chrome compatibility probe failed");
      });
    }
  }
});
