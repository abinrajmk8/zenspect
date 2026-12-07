const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function createContentHarness(options = {}) {
  const docListeners = new Map();
  const winListeners = new Map();
  const forcedCalls = [];
  const drawCalls = [];
  let hideCalls = 0;
  let renderInspectCalls = [];
  let statusHistory = [];
  let toastHistory = [];
  let panelCleanupCalls = 0;
  let hostRemoved = false;
  let observerCallback = null;
  let observerDisconnected = false;
  let pinnedOutlineSettings = null;

  const makeBtn = (id) => {
    const listeners = new Map();
    const classes = new Set();
    const attrs = new Map();
    return {
      id,
      textContent: "",
      style: {},
      classList: {
        toggle(name, force) {
          const next = force === undefined ? !classes.has(name) : Boolean(force);
          if (next) classes.add(name);
          else classes.delete(name);
          return next;
        },
        add(name) { classes.add(name); },
        remove(name) { classes.delete(name); },
        contains(name) { return classes.has(name); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      setHTML(markup) { this.innerHTML = markup; },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      click() {
        for (const fn of listeners.get("click") || []) fn({ preventDefault() {}, stopPropagation() {} });
      },
      querySelector() { return { src: "", remove() {} }; },
      getBoundingClientRect() { return { left: 100, top: 100, width: 50, height: 50 }; },
      setPointerCapture() {},
      releasePointerCapture() {}
    };
  };

  const panelNode = makeBtn("panel");
  panelNode.dataset = { theme: "light" };
  const shadowNodes = {
    "btn-theme": makeBtn("btn-theme"),
    "btn-pause": makeBtn("btn-pause"),
    "btn-continuous": makeBtn("btn-continuous"),
    "btn-dock": makeBtn("btn-dock"),
    "btn-side": makeBtn("btn-side"),
    "btn-close": makeBtn("btn-close"),
    "btn-settings": makeBtn("btn-settings"),
    "btn-minimize": makeBtn("btn-minimize"),
    "mini-toggle": makeBtn("mini-toggle")
  };

  const host = {
    id: "zenspect-root",
    dataset: {},
    style: {},
    contains: (node) => node === host,
    attachShadow: () => ({
      innerHTML: "",
      setHTML(markup) { this.innerHTML = markup; },
      appendChild() {},
      getElementById: (id) => shadowNodes[id] || makeBtn(id)
    }),
    remove: () => { hostRemoved = true; }
  };

  const parentEl = {
    tagName: "SECTION",
    parentElement: null,
    style: { setProperty() {} }
  };
  const childEl = {
    tagName: "SPAN",
    parentElement: null,
    isConnected: true,
    contains: (n) => n === childEl,
    style: { setProperty() {} }
  };
  const targetEl = {
    tagName: "BUTTON",
    isConnected: true,
    parentElement: parentEl,
    contains: (n) => n === targetEl || n === childEl,
    style: { setProperty() {} }
  };
  childEl.parentElement = targetEl;
  const otherEl = {
    tagName: "DIV",
    isConnected: true,
    parentElement: parentEl,
    contains: (n) => n === otherEl,
    style: { setProperty() {} }
  };

  let pointTarget = targetEl;
  let existingHost = null;
  let dynamicTarget = null;
  const storageData = options.storageData || {};

  const document = {
    documentElement: { append() {}, appendChild() {} },
    body: { tagName: "BODY" },
    getElementById: (id) => (id === "zenspect-root" ? existingHost : null),
    createElement: (tagName) => {
      if (tagName === "style") return { textContent: "" };
      existingHost = host;
      return host;
    },
    elementFromPoint: () => pointTarget,
    querySelector: (selector) => (selector === "#dynamic-el" ? dynamicTarget : null),
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = docListeners.get(type) || [];
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
  };

  const window = {
    innerWidth: 1200,
    innerHeight: 800,
    matchMedia: () => ({ matches: options.prefersDark === true }),
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = winListeners.get(type) || [];
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
  };

  let panelHandlers = null;
  window.__ZenSpect = {
    CSS: "",
    env: { isChrome: false, shortcutSettingsHint: "about:addons → Manage Extension Shortcuts" },
    utils: {
      forcePseudoStates: (el, states) => forcedCalls.push({ el, states }),
      setSafeMarkup: (target, markup) => target.setHTML(markup)
    },
    createOverlay: () => ({
      draw: (el, opts) => drawCalls.push({ el, opts }),
      setPinnedOutline: (settings) => { pinnedOutlineSettings = settings; },
      hide: () => { hideCalls++; }
    }),
    createPanel: (_shadow, handlers) => {
      panelHandlers = handlers;
      return {
        panel: panelNode,
        renderInspect: (el, isPinned) => renderInspectCalls.push({ el, isPinned }),
        renderSettings: () => {},
        setStatus: (msg) => statusHistory.push(msg),
        showToast: (msg) => toastHistory.push(msg),
        cleanup: () => { panelCleanupCalls++; }
      };
    }
  };

  const stateSource = fs.readFileSync(path.join(__dirname, "../src/inspector-state.js"), "utf8");
  const contentSource = fs.readFileSync(path.join(__dirname, "../src/content.js"), "utf8");

  class MutationObserver {
    constructor(cb) { observerCallback = cb; }
    observe() {}
    disconnect() { observerDisconnected = true; }
  }

  const context = {
    window,
    document,
    location: { origin: "http://example.test", pathname: "/app" },
    browser: {
      runtime: { getURL: (p) => p },
      storage: { local: { get: async () => storageData } }
    },
    MutationObserver,
    Sanitizer: class Sanitizer { constructor(config) { this.config = config; } },
    setTimeout: () => 1,
    clearTimeout() {}
  };
  vm.runInNewContext(stateSource, context);
  vm.runInNewContext(contentSource, context);

  return {
    context,
    document,
    window,
    host,
    panelNode,
    shadowNodes,
    targetEl,
    childEl,
    otherEl,
    parentEl,
    forcedCalls,
    drawCalls,
    renderInspectCalls,
    statusHistory,
    toastHistory,
    get panelHandlers() { return panelHandlers; },
    get hideCalls() { return hideCalls; },
    get panelCleanupCalls() { return panelCleanupCalls; },
    get hostRemoved() { return hostRemoved; },
    get pinnedOutlineSettings() { return pinnedOutlineSettings; },
    setPointTarget(el) { pointTarget = el; },
    setDynamicTarget(el) { dynamicTarget = el; },
    triggerMutation() { observerCallback?.(); },
    get observerDisconnected() { return observerDisconnected; },
    dispatchDoc(type, event) {
      for (const fn of [...(docListeners.get(type) || [])]) fn(event);
    },
    dispatchWin(type, event) {
      for (const fn of [...(winListeners.get(type) || [])]) fn(event);
    },
    reinject() {
      vm.runInNewContext(contentSource, context);
    }
  };
}

test("theme toggle switches between VS Code Light+ and Dark+", () => {
  const h = createContentHarness();
  assert.equal(h.host.dataset.theme, "light");

  h.shadowNodes["btn-theme"].click();
  assert.equal(h.host.dataset.theme, "black");
  assert.equal(h.panelNode.dataset.theme, "black");
  assert.match(h.toastHistory.at(-1), /VS Code Dark\+/);

  h.shadowNodes["btn-theme"].click();
  assert.equal(h.host.dataset.theme, "light");
  assert.equal(h.panelNode.dataset.theme, "light");
  assert.match(h.toastHistory.at(-1), /VS Code Light\+/);
});

test("initial theme follows the system dark-mode preference", () => {
  const h = createContentHarness({ prefersDark: true });
  assert.equal(h.host.dataset.theme, "black");
});

test("re-injecting content script toggles off and destroys an active inspector", () => {
  const h = createContentHarness();
  assert.ok(h.window.__ZenSpect);
  h.reinject();
  assert.equal(h.hostRemoved, true);
  assert.equal(h.panelCleanupCalls, 1);
  assert.equal(h.window.__ZenSpect, undefined);
});

test("click-to-pin, descendant pin, outside unpin, and two-stage Escape work end-to-end", () => {
  const h = createContentHarness();
  const makeEvent = (target) => ({
    target,
    clientX: 10,
    clientY: 10,
    composedPath: () => [target],
    preventDefault() {},
    stopPropagation() {}
  });

  // Pin targetEl
  h.setPointTarget(h.targetEl);
  h.dispatchDoc("click", makeEvent(h.targetEl));
  assert.equal(h.renderInspectCalls.at(-1).isPinned, true);
  assert.equal(h.renderInspectCalls.at(-1).el, h.targetEl);

  // Clicking pinned element itself keeps it pinned
  h.dispatchDoc("click", makeEvent(h.targetEl));
  assert.equal(h.renderInspectCalls.at(-1).isPinned, true);

  // Clicking descendant pins descendant
  h.setPointTarget(h.childEl);
  h.dispatchDoc("click", makeEvent(h.childEl));
  assert.equal(h.renderInspectCalls.at(-1).el, h.childEl);
  assert.equal(h.renderInspectCalls.at(-1).isPinned, true);

  // Clicking outside unpins and enters hover mode
  h.setPointTarget(h.otherEl);
  h.dispatchDoc("click", makeEvent(h.otherEl));
  assert.equal(h.renderInspectCalls.at(-1).el, h.otherEl);
  assert.equal(h.renderInspectCalls.at(-1).isPinned, false);

  // Pin again, then two-stage Escape: unpin -> close
  h.setPointTarget(h.targetEl);
  h.dispatchDoc("click", makeEvent(h.targetEl));
  h.dispatchDoc("keydown", { key: "Escape" });
  assert.equal(h.hostRemoved, false);
  assert.equal(h.renderInspectCalls.at(-1).isPinned, false);
  h.dispatchDoc("keydown", { key: "Escape" });
  assert.equal(h.hostRemoved, true);
});

test("pinned outline setting changes apply immediately to the selected element", () => {
  const h = createContentHarness();
  h.setPointTarget(h.targetEl);
  h.dispatchDoc("click", {
    target: h.targetEl,
    clientX: 5,
    clientY: 5,
    composedPath: () => [h.targetEl],
    preventDefault() {},
    stopPropagation() {}
  });

  const settings = { enabled: true, color: "#12abef", thickness: 3, opacity: 45 };
  h.panelHandlers.onPinnedOutlineChange(settings);

  assert.equal(h.pinnedOutlineSettings, settings);
  assert.equal(h.drawCalls.at(-1).el, h.targetEl);
  assert.equal(h.drawCalls.at(-1).opts.isPinned, true);
});

test("restores saved pinned outline settings into the overlay", async () => {
  const settings = { enabled: false, color: "#12abef", thickness: 3, opacity: 45 };
  const h = createContentHarness({ storageData: { zenspectPinnedOutline: settings } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(h.pinnedOutlineSettings, settings);
});

test("Alt key shows guides when held and clears them on keyup and window blur", () => {
  const h = createContentHarness();
  h.setPointTarget(h.targetEl);
  h.dispatchDoc("click", { target: h.targetEl, clientX: 5, clientY: 5, composedPath: () => [h.targetEl], preventDefault() {}, stopPropagation() {} });
  h.dispatchDoc("keydown", { key: "Alt" });
  assert.equal(h.drawCalls.at(-1).opts.showGuides, true);
  h.dispatchWin("blur", {});
  assert.equal(h.drawCalls.at(-1).opts.showGuides, undefined);

  h.dispatchDoc("keydown", { key: "Alt" });
  h.dispatchDoc("keyup", { key: "Alt" });
  assert.equal(h.drawCalls.at(-1).opts.showGuides, false);
});

test("Alt key shows guides immediately for the current hover without pointer movement", () => {
  const h = createContentHarness();
  h.setPointTarget(h.targetEl);
  h.dispatchDoc("mousemove", {
    clientX: 20,
    clientY: 20,
    composedPath: () => [h.targetEl]
  });

  h.dispatchDoc("keydown", { key: "Alt" });

  assert.equal(h.drawCalls.at(-1).el, h.targetEl);
  assert.equal(h.drawCalls.at(-1).opts.isPinned, false);
  assert.equal(h.drawCalls.at(-1).opts.showGuides, true);
});

test("continuous inspect and pause controls manage hover and overlay visibility", () => {
  const h = createContentHarness();
  h.setPointTarget(h.targetEl);
  h.dispatchDoc("click", { target: h.targetEl, clientX: 5, clientY: 5, composedPath: () => [h.targetEl], preventDefault() {}, stopPropagation() {} });

  h.shadowNodes["btn-continuous"].click();
  assert.equal(h.shadowNodes["btn-continuous"].getAttribute("aria-pressed"), "true");
  assert.equal(h.statusHistory.at(-1), "Continuous inspection on. Hover to inspect.");

  h.setPointTarget(h.otherEl);
  h.dispatchDoc("mousemove", { clientX: 20, clientY: 20, composedPath: () => [h.otherEl] });
  assert.equal(h.renderInspectCalls.at(-1).el, h.otherEl);
  assert.equal(h.renderInspectCalls.at(-1).isPinned, false);

  h.shadowNodes["btn-pause"].click();
  assert.equal(h.hideCalls, 1);
  assert.equal(h.statusHistory.at(-1), "Paused — interact with page freely.");
});

test("restoreSavedOverrides waits via MutationObserver and applies styles when node mounts", async () => {
  const dynamicNode = {
    applied: [],
    style: {
      setProperty(prop, val, prio) {
        dynamicNode.applied.push({ prop, val, prio });
      }
    }
  };
  const h = createContentHarness({
    storageData: {
      zenspectSavedOverrides: {
        "http://example.test/app": [
          { selector: "#dynamic-el", styles: { color: "rgb(1, 2, 3)" } }
        ]
      }
    }
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(dynamicNode.applied.length, 0);
  h.setDynamicTarget(dynamicNode);
  h.triggerMutation();
  assert.deepEqual(Array.from(dynamicNode.applied, (item) => ({ ...item })), [{ prop: "color", val: "rgb(1, 2, 3)", prio: "important" }]);
  assert.equal(h.observerDisconnected, true);
});
