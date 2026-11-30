const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const DEFAULT_STYLE = {
  backgroundColor: "rgba(0, 0, 0, 0)",
  backgroundImage: "none",
  borderTopWidth: "0px", borderRightWidth: "0px", borderBottomWidth: "0px", borderLeftWidth: "0px",
  borderTopStyle: "none", borderRightStyle: "none", borderBottomStyle: "none", borderLeftStyle: "none",
  borderTopColor: "rgb(0, 0, 0)", borderRightColor: "rgb(0, 0, 0)", borderBottomColor: "rgb(0, 0, 0)", borderLeftColor: "rgb(0, 0, 0)",
  color: "rgb(0, 0, 0)", display: "block", fontFamily: "Arial, sans-serif", fontSize: "16px",
  fontWeight: "400", lineHeight: "normal", position: "static", zIndex: "auto", opacity: "1", transform: "none", filter: "none", isolation: "auto", contain: "none", columnCount: "auto",
  marginTop: "0px", marginRight: "0px", marginBottom: "0px", marginLeft: "0px",
  paddingTop: "0px", paddingRight: "0px", paddingBottom: "0px", paddingLeft: "0px",
  borderRadius: "0px", boxShadow: "none", gap: "normal", gridTemplateColumns: "none"
};

function createElement(tagName, options = {}) {
  const attributes = new Map(Object.entries(options.attributes || {}));
  const styleValues = new Map(Object.entries(options.inlineStyle || {}));
  const node = {
    tagName: tagName.toUpperCase(),
    nodeType: 1,
    id: options.id || "",
    className: options.className || "",
    type: options.type || "",
    alt: options.attributes?.alt || "",
    hidden: Boolean(options.hidden),
    innerText: options.text || "",
    textContent: options.text || "",
    value: options.value || "",
    computed: { ...DEFAULT_STYLE, ...(options.computed || {}) },
    rect: { x: 0, y: 0, top: 0, left: 0, right: options.width || 100, bottom: options.height || 24, width: options.width ?? 100, height: options.height ?? 24 },
    children: [],
    childNodes: [],
    labels: options.labels,
    parentElement: null,
    style: {
      length: styleValues.size,
      get cssText() { return [...styleValues].map(([key, value]) => `${key}: ${value};`).join(" "); },
      getPropertyValue(name) { return styleValues.get(name) || ""; },
      getPropertyPriority() { return ""; },
      setProperty(name, value) { styleValues.set(name, value); this.length = styleValues.size; },
      removeProperty(name) { styleValues.delete(name); this.length = styleValues.size; }
    },
    append(child) { child.parentElement = this; this.children.push(child); this.childNodes.push(child); return child; },
    getBoundingClientRect() { return this.rect; },
    getAttribute(name) { return attributes.has(name) ? attributes.get(name) : null; },
    hasAttribute(name) { return attributes.has(name); },
    setAttribute(name, value) { attributes.set(name, String(value)); },
    removeAttribute(name) { attributes.delete(name); },
    closest(selector) {
      for (let current = this; current; current = current.parentElement) if (current.matches(selector)) return current;
      return null;
    },
    matches(selector) {
      selector = selector.trim();
      if (selector === "*") return true;
      if (selector.startsWith("#")) return this.id === selector.slice(1);
      if (selector.startsWith(".")) return this.className.split(/\s+/).includes(selector.slice(1));
      return this.tagName.toLowerCase() === selector.toLowerCase();
    },
    querySelectorAll(selector) {
      const all = descendants(this);
      return all.filter((child) => selector === "*" || child.matches(selector));
    }
  };
  if (options.text) node.childNodes = [{ nodeType: 3, nodeValue: options.text }];
  for (const child of options.children || []) node.append(child);
  return node;
}

function descendants(root) {
  return root.children.flatMap((child) => [child, ...descendants(child)]);
}

function createPage(elements = []) {
  const body = createElement("body", { children: elements });
  const documentElement = createElement("html", { children: [body], width: 1024, height: 768 });
  const document = {
    body,
    documentElement,
    styleSheets: [],
    adoptedStyleSheets: [],
    baseURI: "http://example.test/page",
    images: [],
    scripts: [],
    querySelectorAll(selector) {
      if (selector === "body *") return descendants(body);
      return descendants(documentElement).filter((element) => element.matches(selector));
    },
    getElementById(id) { return descendants(documentElement).find((element) => element.id === id) || null; }
  };
  const window = { matchMedia: () => ({ matches: true }) };
  const CSS = { supports: (property, value) => Boolean(property && value && !String(value).includes("invalid")), escape: (value) => String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&") };
  const context = {
    window, document, CSS, URL, Uint8Array, TextDecoder, atob: (text) => Buffer.from(text, "base64").toString("binary"),
    location: { origin: "http://example.test", pathname: "/page" },
    fetch: async () => ({ ok: true, text: async () => "<!doctype html><html></html>" }),
    getComputedStyle: (element) => ({ ...element.computed, getPropertyValue: (name) => element.computed[name] || element.style.getPropertyValue(name) || "" })
  };
  const source = fs.readFileSync(path.join(__dirname, "../../src/utils.js"), "utf8");
  vm.runInNewContext(source, context, { filename: "src/utils.js" });
  return { ...context, utils: window.__ZenSpect.utils, elements, body };
}

module.exports = { createElement, createPage, descendants };
