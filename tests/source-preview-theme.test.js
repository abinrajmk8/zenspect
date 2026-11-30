const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../src/panel.js"), "utf8");

test("full source preview selects the active Light+ or Dark+ palette", () => {
  assert.match(source, /shadow\.host\.dataset\.theme\s*===\s*"black"/);
  assert.match(source, /bg:\s*"#1e1e1e"[\s\S]*header:\s*"#252526"/);
  assert.match(source, /bg:\s*"#ffffff"[\s\S]*header:\s*"#f3f3f3"/);
});

test("full source preview applies its selected palette to the page and current line", () => {
  assert.match(source, /background:\$\{sourceTheme\.bg\}/);
  assert.match(source, /background:\$\{sourceTheme\.header\}/);
  assert.match(source, /\.full-source-line\.current\{background:\$\{sourceTheme\.selection\}/);
});
