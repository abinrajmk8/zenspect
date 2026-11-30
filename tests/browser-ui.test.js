const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");

const resultsPath = process.env.ZENSPECT_BROWSER_RESULTS;

test("ZenSpect real-browser UI behavior", { skip: !resultsPath }, async (t) => {
  const cases = JSON.parse(fs.readFileSync(resultsPath, "utf8"));
  assert.ok(cases.length > 0, "Browser fixture emitted no UI cases");
  for (const item of cases) {
    await t.test(item.title, () => {
      assert.equal(item.pass, true, item.error || "UI behavior failed");
    });
  }
});
