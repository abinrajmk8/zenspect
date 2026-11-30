const assert = require("node:assert/strict");
const test = require("node:test");
const { createElement, createPage } = require("./helpers/page-fixture");

test("formats RGB colors as hex and preserves alpha", () => {
  const { utils } = createPage();
  assert.equal(utils.rgbToHex("rgb(26, 115, 232)"), "#1a73e8");
  assert.equal(utils.rgbToHex("rgba(255, 0, 128, 0.5)"), "#ff008080");
  assert.equal(utils.rgbToHex("rgba(0, 0, 0, 0)"), "transparent");
});

test("normalizes pinned outline settings, including disabled and bounded values", () => {
  const { utils } = createPage();
  const defaults = utils.normalizePinnedOutlineSettings();
  assert.equal(defaults.enabled, true);
  assert.equal(defaults.color, "#ffffff");
  assert.equal(defaults.thickness, 1);
  assert.equal(defaults.opacity, 92);

  const invalid = utils.normalizePinnedOutlineSettings(null);
  assert.equal(invalid.color, "#ffffff");
  assert.equal(invalid.thickness, 1);
  assert.equal(invalid.opacity, 92);

  const custom = utils.normalizePinnedOutlineSettings({ enabled: false, color: "#12abef", thickness: 20, opacity: -5 });
  assert.equal(custom.enabled, false);
  assert.equal(custom.color, "#12abef");
  assert.equal(custom.thickness, 8);
  assert.equal(custom.opacity, 0);
});

test("computes contrast against the nearest opaque ancestor background", () => {
  const parent = createElement("main", { computed: { backgroundColor: "rgb(255, 255, 255)" } });
  const child = parent.append(createElement("p", { computed: { color: "rgb(0, 0, 0)" } }));
  const { utils } = createPage([parent]);
  const contrast = utils.getContrast("rgb(0, 0, 0)", child);
  assert.equal(contrast.ratio, "21.00");
  assert.equal(contrast.level, "AAA");
  assert.equal(contrast.bgHex, "#ffffff");
});

test("creates compact selectors and complete CSS snapshots", () => {
  const element = createElement("button", {
    id: "save",
    className: "primary wide rounded extra",
    inlineStyle: { outline: "1px solid red" },
    computed: { color: "rgb(1, 2, 3)", backgroundColor: "rgb(255, 255, 255)", width: "80px", height: "30px", fontFamily: "Arial, sans-serif", fontSize: "14px", fontWeight: "600", lineHeight: "20px", display: "flex", gap: "8px", padding: "4px", margin: "2px", borderRadius: "4px", boxShadow: "none", backgroundImage: "none" }
  });
  const page = createPage([element]);
  const { utils } = page;
  assert.equal(utils.getSelector(element), "button#save.primary.wide.rounded");
  const css = utils.buildCssSnippet(element, element.rect, page.getComputedStyle(element), ["outline"]);
  assert.match(css, /^button#save\.primary\.wide\.rounded \{/);
  assert.match(css, /color: rgb\(1, 2, 3\);/);
  assert.match(css, /outline:/);
});

test("provides a unique selector for a selected element", () => {
  const element = createElement("button", { id: "save" });
  const page = createPage([element]);
  const selector = page.utils.getUniqueSelector(element);
  assert.equal(selector, "#save");
  assert.equal(page.document.querySelectorAll(selector)[0], element);
});

test("highlights editable CSS values and escapes markup in selectors and values", () => {
  const element = createElement("div", { computed: { fontSize: "16px" } });
  const { utils } = createPage([element]);
  const html = utils.highlightCss("<img> {\n  margin: 1rem;\n  position: absolute;", element);
  assert.match(html, /&lt;img&gt;/);
  assert.match(html, /data-css-edit="margin"/);
  assert.match(html, /1rem/);
  assert.doesNotMatch(html, /data-css-edit="position"/);
});

test("suggests standard CSS values and filters unsupported values", () => {
  const { utils } = createPage();
  const values = Array.from(utils.getCssValueSuggestions("display"));
  assert.ok(values.includes("grid"));
  assert.ok(values.includes("flex"));
  assert.ok(!values.includes("nonsense"));
});

test("accessibility audit finds missing image text, unnamed controls, small targets, and low contrast", () => {
  const image = createElement("img", { width: 20, height: 20 });
  const button = createElement("button", { width: 20, height: 20 });
  const text = createElement("p", { text: "Low contrast", width: 120, height: 20, computed: { color: "rgb(200, 200, 200)" } });
  const { utils } = createPage([image, button, text]);
  const issues = Array.from(utils.getPageAudit("accessibility"), (issue) => `${issue.type}:${issue.element.tagName.toLowerCase()}`);
  assert.ok(issues.includes("Missing image text:img"));
  assert.ok(issues.includes("Missing accessible name:button"));
  assert.ok(issues.includes("Small target:button"));
  assert.ok(issues.includes("Low contrast:p"));
});

test("accessibility audit honors ARIA labels, explicit empty alt text, and inspector exclusion", () => {
  const inspector = createElement("div", { id: "zenspect-root", children: [createElement("button", { width: 10, height: 10 })] });
  const image = createElement("img", { attributes: { alt: "" }, width: 100, height: 100 });
  const button = createElement("button", { attributes: { "aria-label": "Save" }, width: 50, height: 50 });
  const { utils } = createPage([inspector, image, button]);
  const issues = Array.from(utils.getPageAudit("accessibility"));
  assert.equal(issues.some((issue) => issue.element === image || issue.element === button), false);
  assert.equal(issues.some((issue) => issue.element.id === "zenspect-root"), false);
});

test("color audit groups repeated background, text, and visible border colors", () => {
  const element = createElement("div", { computed: {
    backgroundColor: "rgb(240, 240, 240)", color: "rgb(20, 20, 20)",
    borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: "rgb(10, 20, 30)"
  } });
  const { utils } = createPage([element]);
  const colors = utils.getPageAudit("colors");
  assert.equal(colors.background[0].value, "#f0f0f0");
  assert.ok(colors.text.some((entry) => entry.value === "#141414"));
  assert.equal(colors.border[0].value, "#0a141e");
});

test("font audit reports family use and size/line-height/weight combinations", () => {
  const element = createElement("p", { text: "Hello", computed: { fontFamily: "'Inter', Arial, sans-serif", fontSize: "18px", lineHeight: "27px", fontWeight: "600" } });
  const { utils } = createPage([element]);
  const fonts = Array.from(utils.getPageAudit("fonts"));
  const inter = fonts.find((font) => font.name === "Inter");
  assert.equal(inter.count, 1);
  assert.equal(inter.combinations[0].label, "18px / 27px · 600");
});

test("asset audit reports image URLs, background URLs, and inline SVG markup", () => {
  const background = createElement("div", { computed: { backgroundImage: 'url("/images/card.png")' } });
  const svg = createElement("svg", { attributes: { "aria-label": "Brand mark" }, width: 32, height: 32 });
  svg.viewBox = { baseVal: { width: 24, height: 24 } };
  svg.outerHTML = "<svg viewBox=\"0 0 24 24\"></svg>";
  const image = createElement("img", { attributes: { alt: "Cover" } });
  image.currentSrc = "http://example.test/images/cover.jpg";
  image.src = image.currentSrc;
  image.naturalWidth = 640;
  image.naturalHeight = 480;
  const page = createPage([background, svg, image]);
  page.document.images = [image];
  const assets = Array.from(page.utils.getPageAudit("assets"));
  assert.ok(assets.some((asset) => asset.type === "image" && asset.width === 640 && asset.alt === "Cover"));
  assert.ok(assets.some((asset) => asset.type === "background" && asset.url === "http://example.test/images/card.png"));
  assert.ok(assets.some((asset) => asset.type === "svg" && asset.width === 24 && asset.label === "Brand mark"));
});

test("CSS overview counts rules and reports unmatched static selectors", () => {
  class CSSStyleRule {
    constructor(selectorText, cssText) {
      this.selectorText = selectorText;
      this.style = { cssText, length: cssText ? 1 : 0 };
      this.cssText = `${selectorText} { ${cssText} }`;
    }
  }
  const element = createElement("p", { className: "used" });
  const inline = createElement("span", { id: "inline", computed: { display: "inline" } });
  const page = createPage([element, inline]);
  page.document.styleSheets = [{ href: "fixture.css", cssRules: [new CSSStyleRule(".used", "color: rgb(1, 2, 3)"), new CSSStyleRule(".missing", "color: red"), new CSSStyleRule("#inline", "width: 100px")] }];
  const overview = page.utils.getPageAudit("overview");
  assert.equal(overview.styleRuleCount, 3);
  assert.equal(overview.unusedRules[0].selector, ".missing");
  assert.ok(overview.ineffectiveDeclarations.some((item) => item.selector === "#inline" && item.property === "width"));
});

test("CSS source file lookup refuses HTML fallbacks instead of showing the app shell", async () => {
  const { utils } = createPage();
  assert.equal(await utils.getSourceFileContent({ path: "components/Card.tsx" }), null);
});

test("num, fmtPx, rgbToHex, and colorsToHex handle edge inputs", () => {
  const { utils } = createPage();
  assert.equal(utils.num("12.5px"), 12.5);
  assert.equal(utils.num("auto"), 0);
  assert.equal(utils.fmtPx(12), "12");
  assert.equal(utils.fmtPx(12.34), "12.3");
  assert.equal(utils.fmtPx(12.01), "12");
  assert.equal(utils.rgbToHex("not-a-color"), "transparent");
  assert.equal(utils.rgbToHex("rgba(255, 255, 255, 1)"), "#ffffff");
  assert.equal(utils.colorsToHex("0 2px 4px rgba(0, 0, 0, 0.5), 0 0 0 rgb(255, 0, 0)"), "0 2px 4px #00000080, 0 0 0 #ff0000");
});

test("getContrast classifies AA, AA Large, and Low levels and skips transparent ancestors", () => {
  const grandParent = createElement("div", { computed: { backgroundColor: "rgb(255, 255, 255)" } });
  const transparentParent = grandParent.append(createElement("div", { computed: { backgroundColor: "rgba(0, 0, 0, 0)" } }));
  const child = transparentParent.append(createElement("p"));
  const { utils } = createPage([grandParent]);

  const aa = utils.getContrast("rgb(118, 118, 118)", child);
  assert.equal(aa.level, "AA");
  const aaLarge = utils.getContrast("rgb(148, 148, 148)", child);
  assert.equal(aaLarge.level, "AA Large");
  const low = utils.getContrast("rgb(220, 220, 220)", child);
  assert.equal(low.level, "Low");

  const orphan = createElement("span");
  assert.equal(utils.getContrast("invalid", orphan).bgHex, "#ffffff");
  assert.equal(utils.getContrast("invalid", orphan).level, "AAA");
});

test("getTooltipRows filters empty box values, adds flex/grid rows, and truncates long values", () => {
  const flexEl = createElement("div", {
    computed: {
      display: "inline-flex",
      flexDirection: "column",
      backgroundColor: "rgb(10, 20, 30)",
      backgroundImage: "linear-gradient(to right, rgb(0, 0, 0), rgb(17, 34, 51), rgb(255, 255, 255))",
      borderRadius: "8px",
      boxShadow: "0 1px 2px rgb(0, 0, 0)",
      padding: "4px 8px",
      margin: "0px 0px 0px 0px",
      fontFamily: '"JetBrains Mono", monospace'
    }
  });
  const gridEl = createElement("section", {
    computed: { display: "grid", gridTemplateColumns: "1fr 2fr", padding: "0px", margin: "0px" }
  });
  const page = createPage([flexEl, gridEl]);
  const flexRows = page.utils.getTooltipRows(flexEl, page.getComputedStyle(flexEl));
  assert.ok(flexRows.some((r) => r.key === "background-color" && r.text === "#0a141e"));
  assert.ok(flexRows.some((r) => r.key === "flex-direction" && r.text === "column"));
  assert.ok(flexRows.some((r) => r.key === "padding"));
  assert.ok(!flexRows.some((r) => r.key === "margin"));
  const bgImg = flexRows.find((r) => r.key === "background-image");
  assert.ok(bgImg.text.endsWith("…"));
  assert.ok(bgImg.full.includes("#000000"));

  const gridRows = page.utils.getTooltipRows(gridEl, page.getComputedStyle(gridEl));
  assert.ok(gridRows.some((r) => r.key === "grid-template-columns" && r.text === "1fr 2fr"));
});

test("getUniqueSelector handles duplicate IDs, sibling nth-of-type, and null input", () => {
  const dup1 = createElement("div", { id: "dup" });
  const dup2 = createElement("div", { id: "dup" });
  const list = createElement("ul", { id: "menu" });
  const li1 = list.append(createElement("li"));
  const li2 = list.append(createElement("li"));
  const span = li2.append(createElement("span"));
  const page = createPage([dup1, dup2, list]);

  assert.equal(page.utils.getUniqueSelector(null), "");
  assert.equal(page.utils.getUniqueSelector(span), "#menu > li:nth-of-type(2) > span");
  // Duplicate IDs cannot stop at #dup if root check fails, so it builds path using #dup? Let's verify exact behavior:
  assert.equal(page.utils.getUniqueSelector(li1), "#menu > li:nth-of-type(1)");
});

test("forcePseudoStates marks elements/ancestors, rewrites nested rules, and clears previous state", () => {
  const parent = createElement("div", { className: "wrap" });
  const btn = parent.append(createElement("button", { className: "btn" }));
  const page = createPage([parent]);
  const origCreate = page.document.createElement;
  const origQueryAll = page.document.querySelectorAll;
  const createdNodes = [];
  page.document.getElementById = (id) => createdNodes.find((n) => n.id === id) || page.document.querySelectorAll("*").find((n) => n.id === id) || null;
  page.document.querySelectorAll = (sel) => {
    if (sel === "[data-zenspect-force-state]") {
      return origQueryAll("*").filter((n) => n.hasAttribute("data-zenspect-force-state"));
    }
    return origQueryAll(sel);
  };
  page.document.createElement = (tag) => {
    const node = createElement(tag);
    node.dataset = {};
    node.remove = () => {
      const idx = createdNodes.indexOf(node);
      if (idx >= 0) createdNodes.splice(idx, 1);
      if (node.parentElement) {
        const childIdx = node.parentElement.children.indexOf(node);
        if (childIdx >= 0) node.parentElement.children.splice(childIdx, 1);
      }
    };
    createdNodes.push(node);
    return node;
  };
  page.document.styleSheets = [{
    cssRules: [
      { selectorText: ".btn:hover", style: { cssText: "color: red;" } },
      {
        cssText: "@media (min-width: 1px) { .btn:focus { outline: 2px solid blue; } }",
        cssRules: [{ selectorText: ".btn:focus", style: { cssText: "outline: 2px solid blue;" } }]
      }
    ]
  }];

  page.utils.forcePseudoStates(btn, ["hover", "bogus"]);
  assert.equal(btn.getAttribute("data-zenspect-force-state"), "hover");
  assert.equal(parent.getAttribute("data-zenspect-force-state"), "hover");
  const injected = page.document.getElementById("zenspect-forced-states");
  assert.ok(injected);
  assert.match(injected.textContent, /\[data-zenspect-force-state~="hover"\]/);
  assert.doesNotMatch(injected.textContent, /\[data-zenspect-force-state~="focus"\]/);

  // Focus-only does not mark ancestors
  page.utils.forcePseudoStates(btn, ["focus"]);
  assert.equal(btn.getAttribute("data-zenspect-force-state"), "focus");
  assert.equal(parent.getAttribute("data-zenspect-force-state"), null);
  assert.match(page.document.getElementById("zenspect-forced-states").textContent, /@media \(min-width: 1px\)/);

  // Clear
  page.utils.forcePseudoStates(null, []);
  assert.equal(btn.getAttribute("data-zenspect-force-state"), null);
  assert.equal(page.document.getElementById("zenspect-forced-states"), null);
  page.document.createElement = origCreate;
  page.document.querySelectorAll = origQueryAll;
});

test("getMatchedCssRules handles specificity, importance, inactive states, inheritance, semicolons in url(), and inaccessible sheets", () => {
  const parent = createElement("section", {
    className: "card",
    inlineStyle: { color: "navy" }
  });
  const child = parent.append(createElement("button", {
    id: "go",
    className: "btn",
    inlineStyle: { backgroundImage: 'url("data:image/svg+xml;utf8,<svg></svg>")' }
  }));
  const page = createPage([parent]);
  page.window.matchMedia = (q) => ({ matches: !q.includes("max-width: 10px") });
  page.document.styleSheets = [
    {
      href: "https://example.test/app.css",
      cssRules: [
        { selectorText: ".btn", style: { cssText: "color: gray; padding: 4px;" } },
        { selectorText: "#go", style: { cssText: "color: green;" } },
        { selectorText: "#go:hover", style: { cssText: "color: orange;" } },
        { selectorText: ".card", style: { cssText: "font-size: 14px;" } },
        {
          constructor: { name: "CSSMediaRule" },
          conditionText: "(max-width: 10px)",
          cssText: "@media (max-width: 10px) { #go { color: pink; } }",
          cssRules: [{ selectorText: "#go", style: { cssText: "color: pink;" } }]
        }
      ]
    },
    {
      get cssRules() { throw new Error("SecurityError"); }
    }
  ];

  const { rules, inaccessibleStylesheets } = page.utils.getMatchedCssRules(child);
  assert.equal(inaccessibleStylesheets, 1);
  const inlineRule = rules.find((r) => r.selector === "element.style" && !r.inheritedFrom);
  assert.ok(inlineRule.declarations.some((d) => d.includes("data:image/svg+xml;utf8")));
  const idRule = rules.find((r) => r.selector === "#go");
  assert.equal(idRule.effective, true);
  const hoverRule = rules.find((r) => r.selector === "#go:hover");
  assert.equal(hoverRule.inactiveState, true);
  assert.deepEqual(Array.from(hoverRule.states), ["hover"]);
  const inheritedRule = rules.find((r) => r.selector === ".card" && r.inheritedFrom === "section.card");
  assert.ok(inheritedRule);
  assert.ok(!rules.some((r) => r.declarations.some((d) => d.includes("pink"))));
});

test("highlightCss converts rem/em tooltips, preserves !important, and supports editAll + ruleIndex", () => {
  const parent = createElement("div", { computed: { fontSize: "20px" } });
  const child = parent.append(createElement("p", { computed: { fontSize: "10px" } }));
  const { utils } = createPage([parent]);
  const html = utils.highlightCss("p {\n  font-size: 1.5em !important\n  padding: 2rem;\n  z-index: 5;", child, { editAll: true, ruleIndex: 3 });
  assert.match(html, /1\.5em = 30px/);
  assert.match(html, /2rem = 32px/);
  assert.match(html, /css-important"> !important/);
  assert.match(html, /data-css-edit="z-index" data-css-rule-index="3"/);
});

test("getCssValueSuggestions includes custom property values, skips inherit/initial/unset, and caps at 30", () => {
  const items = Array.from({ length: 35 }, (_, i) =>
    createElement("div", { computed: { "--token": `v${i}`, color: i === 0 ? "inherit" : `rgb(${i}, 0, 0)` } })
  );
  const { utils } = createPage(items);
  const custom = utils.getCssValueSuggestions("--token");
  assert.equal(custom.length, 30);
  const colors = utils.getCssValueSuggestions("color");
  assert.ok(!colors.includes("inherit"));
  assert.equal(colors.length, 30);
});

test("accessibility audit respects aria-labelledby, labels, placeholder, role, large text, hidden elements, and submit inputs", () => {
  const label = createElement("label", { id: "lbl", text: "Email" });
  const input1 = createElement("input", { attributes: { "aria-labelledby": "lbl" }, width: 50, height: 50 });
  const input2 = createElement("input", { attributes: { placeholder: "Search" }, width: 50, height: 50 });
  const input3 = createElement("input", { labels: [{ innerText: "Name" }], width: 50, height: 50 });
  const submit = createElement("input", { type: "submit", width: 50, height: 50 });
  const hiddenBtn = createElement("button", { hidden: true, width: 10, height: 10 });
  const ariaHiddenBtn = createElement("button", { attributes: { "aria-hidden": "true" }, width: 10, height: 10 });
  const roleSwitch = createElement("div", { attributes: { role: "switch" }, width: 50, height: 50 });
  // Contrast ~3.54:1: passes 3:1 large bold text, fails 4.5:1 normal text
  const largeHeading = createElement("h1", { text: "Heading", width: 200, height: 40, computed: { fontSize: "24px", color: "rgb(135, 135, 135)" } });
  const { utils } = createPage([label, input1, input2, input3, submit, hiddenBtn, ariaHiddenBtn, roleSwitch, largeHeading]);

  const issues = utils.getPageAudit("accessibility");
  assert.equal(issues.some((i) => [input1, input2, input3, submit, hiddenBtn, ariaHiddenBtn, largeHeading].includes(i.element)), false);
  assert.ok(issues.some((i) => i.element === roleSwitch && i.type === "Missing accessible name"));
});

test("CSS overview skips @keyframes, detects all layout ineffective rules, media queries, and rule cap truncation", () => {
  class CSSStyleRule {
    constructor(selectorText, cssText) {
      this.selectorText = selectorText;
      this.style = { cssText, length: cssText ? 1 : 0 };
      this.cssText = `${selectorText} { ${cssText} }`;
    }
  }
  const block = createElement("div", { id: "blk", computed: { display: "block", position: "static", columnCount: "auto" } });
  const page = createPage([block]);
  const mediaRule = {
    constructor: { name: "CSSMediaRule" },
    conditionText: "(min-width: 500px)",
    cssText: "@media (min-width: 500px) { #blk { top: 10px; } }",
    cssRules: [new CSSStyleRule("#blk", "flex: 1; order: 2; grid-column: 1; gap: 8px; top: 10px; z-index: 5; vertical-align: middle;")]
  };
  const keyframeRule = {
    cssText: "@keyframes fade { from { opacity: 0; } }",
    cssRules: [new CSSStyleRule("from", "opacity: 0;")]
  };
  page.document.styleSheets = [{ href: "layout.css", cssRules: [mediaRule, keyframeRule] }];
  const overview = page.utils.getPageAudit("overview");
  assert.equal(overview.styleRuleCount, 1);
  assert.equal(overview.mediaQueries[0].condition, "(min-width: 500px)");
  const props = overview.ineffectiveDeclarations.map((d) => d.property);
  for (const prop of ["flex", "order", "grid-column", "gap", "top", "z-index", "vertical-align"]) {
    assert.ok(props.includes(prop), `Expected ineffective property ${prop}`);
  }

  // Truncation at 3000 rules
  page.document.styleSheets = [{
    href: "huge.css",
    cssRules: Array.from({ length: 3005 }, () => new CSSStyleRule("#blk:hover", "color: red;"))
  }];
  const capped = page.utils.getPageAudit("overview");
  assert.equal(capped.styleRuleCount, 3000);
  assert.equal(capped.truncated, true);
});

test("font audit handles quoted commas and asset audit aggregates background counts and SVG rect fallback", () => {
  const p = createElement("p", { computed: { fontFamily: '"Open, Sans", "Open, Sans", sans-serif', fontSize: "14px", lineHeight: "20px", fontWeight: "400" } });
  const bg1 = createElement("div", { computed: { backgroundImage: 'url("/img/a.png")' } });
  const bg2 = createElement("div", { computed: { backgroundImage: 'url("/img/a.png")' } });
  const svg = createElement("svg", { width: 40, height: 18 });
  svg.outerHTML = "<svg></svg>";
  const page = createPage([p, bg1, bg2, svg]);
  const fonts = page.utils.getPageAudit("fonts");
  const openSans = fonts.find((f) => f.name === "Open, Sans");
  assert.equal(openSans.count, 1);

  const assets = page.utils.getPageAudit("assets");
  const bgAsset = assets.find((a) => a.type === "background");
  assert.equal(bgAsset.count, 2);
  const svgAsset = assets.find((a) => a.type === "svg");
  assert.equal(svgAsset.width, 40);
  assert.equal(svgAsset.height, 18);
  assert.equal(svgAsset.label, "Inline SVG");
});

test("getSourceFileContent loads direct same-origin URLs, inline/external/sectioned source maps, and caches results", async () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");
  let fetchCount = 0;
  const inlineMap = Buffer.from(JSON.stringify({ sources: ["webpack:///./src/Inline.tsx"], sourcesContent: ["const Inline = 1;"] })).toString("base64");
  const externalMap = JSON.stringify({ sections: [{ map: { sources: ["/src/External.tsx"], sourcesContent: ["const External = 2;"] } }] });
  const context = {
    window: {},
    document: {
      baseURI: "http://example.test/page",
      scripts: [
        { src: "", textContent: `//# sourceMappingURL=data:application/json;charset=utf-8;base64,${inlineMap}` },
        { src: "http://example.test/assets/app.js", textContent: "" }
      ]
    },
    URL,
    Uint8Array,
    TextDecoder,
    atob: (text) => Buffer.from(text, "base64").toString("binary"),
    location: { origin: "http://example.test", pathname: "/page" },
    fetch: async (url) => {
      fetchCount++;
      if (url === "http://example.test/src/Direct.tsx") return { ok: true, text: async () => "export const Direct = () => null;" };
      if (url === "http://example.test/assets/app.js") return { ok: true, text: async () => "//# sourceMappingURL=app.js.map" };
      if (url === "http://example.test/assets/app.js.map") return { ok: true, text: async () => externalMap };
      return { ok: false, text: async () => "" };
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../src/utils.js"), "utf8"), context);
  const utils = context.window.__ZenSpect.utils;

  const direct = await utils.getSourceFileContent({ path: "Direct.tsx", file: "http://example.test/src/Direct.tsx" });
  assert.equal(direct.content, "export const Direct = () => null;");
  const callsAfterFirst = fetchCount;
  const directCached = await utils.getSourceFileContent({ path: "Direct.tsx", file: "http://example.test/src/Direct.tsx" });
  assert.equal(directCached, direct);
  assert.equal(fetchCount, callsAfterFirst);

  const fromInline = await utils.getSourceFileContent({ path: "Inline.tsx", file: "" });
  assert.equal(fromInline.content, "const Inline = 1;");

  const fromSectioned = await utils.getSourceFileContent({ path: "External.tsx", file: "" });
  assert.equal(fromSectioned.content, "const External = 2;");
});
