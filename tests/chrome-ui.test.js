const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { findChrome, runChromeCapture } = require("./helpers/chrome-path");

const resultsPath = process.env.ZENSPECT_CHROME_UX_RESULTS;
const chromeBinary = resultsPath ? null : findChrome();
const skip = !resultsPath && !chromeBinary
  ? "Chrome/Chromium not available; install it or set CHROME_BIN"
  : false;

test("ZenSpect Chrome UX flows", { skip }, async (t) => {
  const cases = resultsPath
    ? JSON.parse(fs.readFileSync(resultsPath, "utf8"))
    : runChromeCapture(path.join(__dirname, "helpers/capture-chrome-ux.mjs"), chromeBinary);
  assert.ok(cases.length > 0, "Chrome UX fixture emitted no cases");
  for (const item of cases) {
    await t.test(item.title, () => {
      assert.equal(item.pass, true, item.error || "Chrome UX behavior failed");
    });
  }
});
