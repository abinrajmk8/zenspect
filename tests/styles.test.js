const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/styles.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context);
const css = context.window.__ZenSpect.CSS;

test("styles define both default light theme and Zen Black theme tokens", () => {
  assert.match(css, /:host\s*\{[\s\S]*--bg:\s*#ffffff;/);
  assert.match(css, /#panel\[data-theme="black"\]\s*\{[\s\S]*--bg:\s*#000000;/);
  assert.match(css, /:host\(\[data-theme="black"\]\)\s+#hover-pill/);
});

test("styles isolate box overlays when locked and hide non-essential chrome when docked", () => {
  assert.match(css, /:host\(\[data-locked="true"\]\)\s+\.box-layer\s*\{\s*display:\s*none\s*!important;/);
  assert.match(css, /#panel\.docked\s+\.brand,\s*#panel\.docked\s+#body,\s*#panel\.docked\s+\.footer\s*\{\s*display:\s*none;/);
  assert.match(css, /#panel\.minimized\s*\{\s*display:\s*none;/);
});

test("styles include responsive narrow-viewport rules and touch copy affordance", () => {
  assert.match(css, /@media\s*\(max-width:\s*380px\)/);
  assert.match(css, /@media\s*\(hover:\s*none\)[\s\S]*\.css-line-copy\s*\{\s*opacity:\s*1;/);
});
