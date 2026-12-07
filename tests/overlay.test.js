const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function makeNode(id = "") {
  const classes = new Set();
  return {
    id,
    style: {},
    attributes: {},
    children: [],
    innerHTML: "",
    textContent: "",
    offsetWidth: 320,
    offsetHeight: 180,
    classList: {
      toggle(name, value) { if (value) classes.add(name); else classes.delete(name); },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); }
    },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    toggleAttribute(name, value) { if (value) this.attributes[name] = ""; else delete this.attributes[name]; },
    setHTML(markup) { this.innerHTML = markup; },
    replaceChildren(...children) { this.children = children; },
    appendChild(child) { this.children.push(child); return child; }
  };
}

function createOverlay() {
  const ids = ["ov-margin", "ov-border", "ov-padding", "ov-content", "ov-outline", "hover-pill", "layout-overlay", "measure-guides"];
  const nodes = Object.fromEntries(ids.map((id) => [id, makeNode(id)]));
  const shadow = { host: makeNode("host"), getElementById: (id) => nodes[id] };
  const utils = {
    num: (value) => parseFloat(value) || 0,
    fmtPx: (value) => `${Number(value)}`,
    rgbToHex: () => "#000000",
    getSelector: () => "div.card",
    getContrast: () => ({ ratio: "7.00", level: "AAA" }),
    getTooltipRows: () => [{ key: "color", text: "#000000", full: "#000000", swatch: "" }],
    normalizePinnedOutlineSettings: (settings = {}) => ({ enabled: true, color: "#ffffff", thickness: 1, opacity: 92, ...settings }),
    setSafeMarkup: (target, markup) => target.setHTML(markup)
  };
  const context = {
    window: { innerWidth: 800, innerHeight: 600 },
    document: {
      documentElement: {},
      createElement: (tag) => ({ tagName: tag, style: {}, className: "", textContent: "" }),
      createElementNS: (_namespace, tag) => ({ tagName: tag, attributes: {}, setAttribute(name, value) { this.attributes[name] = String(value); }, textContent: "" })
    },
    Sanitizer: class Sanitizer { constructor(config) { this.config = config; } },
    getComputedStyle: (element) => element.computed
  };
  context.window.__ZenSpect = { utils };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../src/overlay.js"), "utf8"), context);
  const overlay = context.window.__ZenSpect.createOverlay(shadow);
  return { overlay, nodes, shadow };
}

function fixtureElement() {
  const child = { getBoundingClientRect: () => ({ top: 130, left: 80, width: 30, height: 20 }) };
  const element = {
    tagName: "DIV", className: "card", id: "", children: [child],
    parentElement: {
      getBoundingClientRect: () => ({ top: 50, left: 20, width: 500, height: 400 }),
      computed: { display: "block" }
    },
    getBoundingClientRect: () => ({ top: 100, left: 50, right: 150, bottom: 150, width: 100, height: 50 }),
    computed: {
      marginTop: "5px", marginRight: "6px", marginBottom: "7px", marginLeft: "8px",
      borderTopWidth: "1px", borderRightWidth: "2px", borderBottomWidth: "3px", borderLeftWidth: "4px",
      paddingTop: "10px", paddingRight: "11px", paddingBottom: "12px", paddingLeft: "13px",
      display: "flex", gap: "8px", zIndex: "4", opacity: "1", position: "relative", transform: "none", filter: "none", perspective: "none", mixBlendMode: "normal", isolation: "auto", contain: "none",
      color: "rgb(0, 0, 0)", backgroundColor: "rgb(255, 255, 255)", backgroundImage: "none", borderRadius: "0px", boxShadow: "none",
      borderTopColor: "rgb(0, 0, 0)", borderRightColor: "rgb(0, 0, 0)", borderBottomColor: "rgb(0, 0, 0)", borderLeftColor: "rgb(0, 0, 0)",
      borderTopStyle: "solid", borderRightStyle: "solid", borderBottomStyle: "solid", borderLeftStyle: "solid",
      fontFamily: "Arial, sans-serif", fontSize: "16px", fontWeight: "400", lineHeight: "normal",
      gridTemplateColumns: "none", margin: "5px 6px 7px 8px", padding: "10px 11px 12px 13px", borderTopWidth: "1px", borderRightWidth: "2px", borderBottomWidth: "3px", borderLeftWidth: "4px"
    }
  };
  child.parentElement = element;
  return element;
}

test("draws margin, border, padding, and content overlays from box metrics", () => {
  const { overlay, nodes } = createOverlay();
  overlay.draw(fixtureElement(), { showTooltip: false });
  assert.deepEqual({ top: nodes["ov-margin"].style.top, left: nodes["ov-margin"].style.left, width: nodes["ov-margin"].style.width, height: nodes["ov-margin"].style.height }, { top: "95px", left: "42px", width: "114px", height: "62px" });
  assert.deepEqual({ top: nodes["ov-padding"].style.top, left: nodes["ov-padding"].style.left, width: nodes["ov-padding"].style.width, height: nodes["ov-padding"].style.height }, { top: "101px", left: "54px", width: "94px", height: "46px" });
  assert.deepEqual({ top: nodes["ov-content"].style.top, left: nodes["ov-content"].style.left, width: nodes["ov-content"].style.width, height: nodes["ov-content"].style.height }, { top: "111px", left: "67px", width: "70px", height: "24px" });
});

test("draws layout child markers and Alt distance guides", () => {
  const { overlay, nodes } = createOverlay();
  overlay.draw(fixtureElement(), { showTooltip: false, showGuides: true });
  assert.equal(nodes["layout-overlay"].children.length, 1);
  assert.equal(nodes["layout-overlay"].children[0].textContent, "1");
  const guideLabels = nodes["measure-guides"].children.map((node) => node.textContent).join(" ");
  assert.match(guideLabels, /50px/);
  assert.match(guideLabels, /30px/);
});

test("shows selector, dimensions, z-index, layout, box metrics, and contrast in hover details", () => {
  const { overlay, nodes } = createOverlay();
  overlay.draw(fixtureElement(), { mouseEvent: {}, showBoxModel: false });
  const html = nodes["hover-pill"].innerHTML;
  assert.match(html, /div/);
  assert.match(html, /100<i>px<\/i> × 50<i>px/);
  assert.match(html, /z-index/);
  assert.match(html, /4 · stacking context/);
  assert.match(html, /flex · 1 items · gap 8px/);
  assert.match(html, /contrast/);
  assert.equal(nodes["hover-pill"].style.display, "flex");
});

test("pinned draw locks overlays and hide clears all visual layers", () => {
  const { overlay, nodes, shadow } = createOverlay();
  overlay.draw(fixtureElement(), { isPinned: true, showBoxModel: false, showTooltip: false });
  assert.equal(nodes["ov-outline"].classList.contains("locked"), true);
  assert.equal(shadow.host.attributes["data-locked"], "");
  overlay.hide();
  assert.equal(nodes["ov-outline"].style.display, "none");
  assert.deepEqual(nodes["layout-overlay"].children, []);
  assert.deepEqual(nodes["measure-guides"].children, []);
});

test("customizes the pinned outline and supports hiding it", () => {
  const { overlay, nodes } = createOverlay();
  const element = fixtureElement();
  overlay.setPinnedOutline({ enabled: true, color: "#12abef", thickness: 3, opacity: 45 });
  overlay.draw(element, { isPinned: true, showBoxModel: false, showTooltip: false });
  assert.equal(nodes["ov-outline"].style.display, "block");
  assert.equal(nodes["ov-outline"].style.border, "3px solid #12abef");
  assert.equal(nodes["ov-outline"].style.opacity, "0.45");

  overlay.setPinnedOutline({ enabled: false, color: "#12abef", thickness: 3, opacity: 45 });
  overlay.draw(element, { isPinned: true, showBoxModel: false, showTooltip: false });
  assert.equal(nodes["ov-outline"].style.display, "none");
});

test("draw(null) hides overlays and clears layout and guides", () => {
  const { overlay, nodes } = createOverlay();
  overlay.draw(fixtureElement(), { showTooltip: true, showGuides: true });
  overlay.draw(null);
  assert.equal(nodes["ov-margin"].style.display, "none");
  assert.equal(nodes["ov-outline"].style.display, "none");
  assert.equal(nodes["hover-pill"].style.display, "none");
  assert.deepEqual(nodes["layout-overlay"].children, []);
  assert.deepEqual(nodes["measure-guides"].children, []);
});

test("highlightZone dims non-selected layers and outlines the active zone", () => {
  const { overlay, nodes } = createOverlay();
  overlay.draw(fixtureElement(), { highlightZone: "padding", showTooltip: false });
  assert.equal(nodes["ov-padding"].style.opacity, "1");
  assert.equal(nodes["ov-padding"].style.outline, "2px solid #1a73e8");
  assert.equal(nodes["ov-margin"].style.opacity, "0.16");
  assert.equal(nodes["ov-border"].style.opacity, "0.16");
  assert.equal(nodes["ov-content"].style.opacity, "0.16");
});

test("clamps hover pill inside viewport and flips above near the bottom edge", () => {
  const { overlay, nodes } = createOverlay();
  const nearBottom = fixtureElement();
  nearBottom.getBoundingClientRect = () => ({ top: 520, left: 700, right: 780, bottom: 580, width: 80, height: 60 });
  overlay.draw(nearBottom, { mouseEvent: {} });
  assert.equal(nodes["hover-pill"].classList.contains("above"), true);
  assert.equal(nodes["hover-pill"].style.left, "472px");
  assert.equal(nodes["hover-pill"].style.top, "330px");
});

test("detects stacking context from the inspected element and flex/grid item z-index", () => {
  const checks = [
    { opacity: "0.9" },
    { transform: "translateX(1px)" },
    { filter: "blur(2px)" },
    { isolation: "isolate" },
    { contain: "layout paint" },
    { mixBlendMode: "multiply" },
    { perspective: "500px" },
    { position: "fixed" },
    { position: "sticky" }
  ];
  for (const override of checks) {
    const { overlay, nodes } = createOverlay();
    const el = fixtureElement();
    el.computed.zIndex = "auto";
    el.computed.position = "static";
    el.computed = { ...el.computed, ...override };
    overlay.draw(el, { mouseEvent: {}, showBoxModel: false });
    assert.match(nodes["hover-pill"].innerHTML, /auto · stacking context/);
  }

  const { overlay, nodes } = createOverlay();
  const child = fixtureElement();
  child.computed.position = "static";
  child.computed.zIndex = "2";
  child.parentElement.computed = { display: "flex" };
  overlay.draw(child, { mouseEvent: {}, showBoxModel: false });
  assert.match(nodes["hover-pill"].innerHTML, /2 · stacking context/);

  const { overlay: ancestorOverlay, nodes: ancestorNodes } = createOverlay();
  const nested = fixtureElement();
  nested.computed.position = "static";
  nested.computed.zIndex = "auto";
  nested.parentElement.computed = { display: "block", opacity: "0.8", transform: "translateX(1px)", filter: "blur(2px)", isolation: "isolate", contain: "layout" };
  ancestorOverlay.draw(nested, { mouseEvent: {}, showBoxModel: false });
  assert.doesNotMatch(ancestorNodes["hover-pill"].innerHTML, /auto · stacking context/);
});

test("renders grid child markers and grid layout summary, and skips markers when showBoxModel is false", () => {
  const { overlay, nodes } = createOverlay();
  const el = fixtureElement();
  el.computed.display = "inline-grid";
  overlay.draw(el, { mouseEvent: {}, showBoxModel: true });
  assert.equal(nodes["layout-overlay"].children.length, 1);
  assert.match(nodes["hover-pill"].innerHTML, /inline-grid · 1 items · gap 8px/);

  overlay.draw(el, { mouseEvent: {}, showBoxModel: false });
  assert.equal(nodes["ov-margin"].style.display, "none");
  assert.equal(nodes["layout-overlay"].children.length, 0);
});

test("clears measure guides when element has no parentElement", () => {
  const { overlay, nodes } = createOverlay();
  const el = fixtureElement();
  overlay.draw(el, { showTooltip: false, showGuides: true });
  assert.ok(nodes["measure-guides"].children.length > 0);
  el.parentElement = null;
  overlay.draw(el, { showTooltip: false, showGuides: true });
  assert.deepEqual(nodes["measure-guides"].children, []);
});
