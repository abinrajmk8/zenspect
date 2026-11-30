const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/inspector-state.js"), "utf8");
const state = {};
vm.runInNewContext(source, { window: { __ZenSpect: state } });

test("clicking the pinned element keeps it pinned", () => {
  const pinned = { contains: () => true };
  assert.equal(state.getClickAction(pinned, pinned), "keep-pinned");
});

test("clicking a descendant of the pinned element pins that descendant", () => {
  const child = {};
  const pinned = { contains: (el) => el === child };
  assert.equal(state.getClickAction(pinned, child), "pin-descendant");
});

test("clicking outside a pinned element returns to hover mode", () => {
  const pinned = { contains: () => false };
  assert.equal(state.getClickAction(pinned, {}), "unpin-and-hover");
});

test("clicking with no pinned element pins the hovered target", () => {
  assert.equal(state.getClickAction(null, {}), "pin");
});

test("clicking a deeply nested descendant pins that descendant", () => {
  const grandchild = {};
  const pinned = { contains: (el) => el === grandchild };
  assert.equal(state.getClickAction(pinned, grandchild), "pin-descendant");
});

test("loading inspector-state preserves existing __ZenSpect properties", () => {
  const existing = { utils: { marker: 1 } };
  vm.runInNewContext(source, { window: { __ZenSpect: existing } });
  assert.equal(existing.utils.marker, 1);
  assert.equal(typeof existing.getClickAction, "function");
});
