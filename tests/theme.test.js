const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/styles.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context);
const css = context.window.__ZenSpect.CSS;

test("Light+ palette uses VS Code light editor and chrome colors", () => {
  assert.match(css, /:host\s*\{[\s\S]*--bg:\s*#ffffff;/);
  assert.match(css, /:host\s*\{[\s\S]*--bg-subtle:\s*#f3f3f3;/);
  assert.match(css, /:host\s*\{[\s\S]*--text:\s*#333333;/);
  assert.match(css, /:host\s*\{[\s\S]*--accent:\s*#007acc;/);
});

test("Dark+ palette themes the panel, controls, code, tooltips, and toasts", () => {
  const darkTheme = css.match(/:host\(\[data-theme="black"\]\)\s*\{([\s\S]*?)\n\s*\}/)?.[1];
  assert.ok(darkTheme, "dark theme token block exists");
  for (const token of [
    "--bg: #1e1e1e",
    "--bg-solid: #252526",
    "--bg-subtle: #2d2d30",
    "--text: #cccccc",
    "--accent: #007acc",
    "--code-bg: #1e1e1e",
    "--tip-bg: #252526",
    "--toast-bg: #252526"
  ]) assert.ok(darkTheme.includes(token), `dark theme includes ${token}`);
});

test("inspector syntax colors read from theme tokens in both modes", () => {
  assert.match(css, /\.css-selector\s*\{\s*color:\s*var\(--syntax-selector\);/);
  assert.match(css, /\.css-property\s*\{\s*color:\s*var\(--syntax-property\);/);
  assert.match(css, /\.css-value\s*\{\s*color:\s*var\(--syntax-value\);/);
  assert.match(css, /\.tree-file\s*\{\s*color:\s*var\(--syntax-tree-file\);/);
});
