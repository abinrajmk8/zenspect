const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/utils.js"), "utf8");

function loadDetails(element) {
  const window = {};
  vm.runInNewContext(source, { window });
  return window.__ZenSpect.utils.getReactDetails(element);
}

function reactElement(hostFiber, testId = "") {
  return {
    __reactFiber$test: hostFiber,
    getAttribute(name) {
      return name === "data-testid" ? testId : null;
    }
  };
}

test("reads React's fileName debug source and component props", () => {
  const app = {
    type: { name: "SubmitButton" },
    _debugSource: { fileName: "/work/shop/src/components/SubmitButton.tsx", lineNumber: 24 },
    memoizedProps: { variant: "primary", disabled: false, size: "large" },
    _debugOwner: null
  };
  const details = loadDetails(reactElement({ type: "button", _debugOwner: app }));

  assert.equal(details.sources[0]?.path, "components/SubmitButton.tsx");
  assert.equal(details.sources[0]?.line, 24);
  assert.equal(details.componentName, "SubmitButton");
  assert.equal(details.props.variant, "primary");
  assert.equal(details.props.disabled, "false");
  assert.equal(details.props.size, "large");
});

test("finds source locations in webpack development stacks", () => {
  const app = {
    type: { name: "FormPage" },
    _debugStack: { stack: "Error\n    at FormPage (webpack-internal:///(app-pages-browser)/./src/pages/FormPage.jsx:42:9)" },
    _debugOwner: null
  };
  const details = loadDetails(reactElement({ type: "form", _debugOwner: app }));

  assert.equal(details.sources[0]?.path, "pages/FormPage.jsx");
  assert.equal(details.sources[0]?.line, 42);
});

test("skips library sources but continues to project owners and caps the tree at three files", () => {
  const page = { _debugSource: { fileName: "/work/app/src/pages/Form.jsx", lineNumber: 42 }, _debugOwner: null };
  const table = { _debugSource: { fileName: "/work/app/src/pages/FormTable.jsx", lineNumber: 18 }, _debugOwner: page };
  const button = { _debugSource: { fileName: "/work/app/node_modules/ui/Button.jsx", lineNumber: 7 }, _debugOwner: table };
  const host = { _debugSource: { fileName: "/work/app/src/components/NewButton.jsx", lineNumber: 11 }, _debugOwner: button };
  const details = loadDetails(reactElement(host));

  assert.deepEqual(Array.from(details.sources, (entry) => entry.path), [
    "components/NewButton.jsx",
    "pages/FormTable.jsx",
    "pages/Form.jsx"
  ]);
  assert.equal(details.sources.length, 3);
});

test("reports React fibers without usable source metadata", () => {
  const details = loadDetails(reactElement({ type: "div", _debugOwner: null }, "empty-state"));

  assert.equal(details.fiberFound, true);
  assert.equal(details.sources.length, 0);
  assert.equal(details.testId, "empty-state");
});

test("reports elements without React fibers", () => {
  const details = loadDetails({ getAttribute: () => null });

  assert.equal(details.fiberFound, false);
  assert.equal(details.sources.length, 0);
});

// ---- Firefox / real-world regression tests ----

// Simulates Firefox Xray: the content-script view of the node has NO page expandos
// (Object.keys finds nothing); the real object is only reachable via wrappedJSObject.
function xrayElement(hostFiber, testId = "") {
  const pageNode = { __reactFiber$abc123: hostFiber };
  return {
    wrappedJSObject: pageNode,
    getAttribute(name) {
      return name === "data-testid" ? testId : null;
    }
  };
}

test("finds the Fiber through Firefox Xray wrappers (wrappedJSObject)", () => {
  const app = {
    type: { name: "Checkout" },
    _debugSource: { fileName: "/work/shop/src/Checkout.tsx", lineNumber: 9 },
    _debugOwner: null
  };
  const details = loadDetails(xrayElement({ type: "div", _debugOwner: app }));

  assert.equal(details.fiberFound, true);
  assert.equal(details.status, "ok");
  assert.equal(details.sources[0]?.path, "Checkout.tsx");
});

test("component name also resolves through Xray", () => {
  const window = {};
  vm.runInNewContext(source, { window });
  const app = { type: { name: "Checkout" }, _debugOwner: null };
  assert.equal(window.__ZenSpect.utils.getReactComponent(xrayElement({ type: "div", _debugOwner: app })), "Checkout");
});

test("parses React 19 Error _debugStack in Firefox format (Vite, with ?t= query)", () => {
  const app = {
    type: { name: "Card" },
    _debugStack: new (class extends Error {})("react-stack-top-frame"),
    _debugOwner: null
  };
  app._debugStack.stack = [
    "jsxDEV@http://localhost:5173/node_modules/.vite/deps/react_jsx-dev-runtime.js?v=1a2b:250:30",
    "App@http://localhost:5173/src/components/Card.tsx?t=1732700000:17:7",
    "renderWithHooks@http://localhost:5173/node_modules/.vite/deps/react-dom_client.js?v=1a2b:11548:26"
  ].join("\n");
  const details = loadDetails(xrayElement({ type: "div", _debugOwner: app }));

  assert.equal(details.sources[0]?.path, "components/Card.tsx");
  assert.equal(details.sources[0]?.line, 17);
});

test("parses Chrome-format stacks with no /src/ prefix and .mjs/.ts files", () => {
  const app = {
    type: { name: "Nav" },
    _debugStack: { stack: "Error: react-stack-top-frame\n    at Nav (http://localhost:3000/app/layout/Nav.ts:5:3)" },
    _debugOwner: null
  };
  const details = loadDetails(reactElement({ type: "nav", _debugOwner: app }));
  assert.equal(details.sources[0]?.line, 5);
});

test("falls back to the parent chain when _debugOwner is missing", () => {
  const parent = { type: { name: "Layout" }, _debugSource: { fileName: "/w/src/Layout.jsx", lineNumber: 3 }, return: null };
  const details = loadDetails(reactElement({ type: "div", _debugOwner: null, return: parent }));
  assert.equal(details.sources[0]?.path, "Layout.jsx");
});

test("classifies production builds vs missing React vs library-only", () => {
  assert.equal(loadDetails(reactElement({ type: "div", _debugOwner: null })).status, "no-debug-data");
  assert.equal(loadDetails({ getAttribute: () => null }).status, "no-fiber");
  const lib = { type: { name: "Btn" }, _debugSource: { fileName: "/a/node_modules/ui/Btn.jsx", lineNumber: 1 }, _debugOwner: null };
  assert.equal(loadDetails(reactElement({ type: "b", _debugOwner: lib })).status, "library-only");
});
