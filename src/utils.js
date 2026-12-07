(() => {
  window.__ZenSpect = window.__ZenSpect || {};

  const num = (v) => parseFloat(v) || 0;
  const fmtPx = (n) => (Number.isInteger(n) ? `${n}` : n.toFixed(1).replace(/\.0$/, ""));

  // Markup used by the inspector UI is sanitized with the HTML Sanitizer API
  // where available (Firefox 148+, recent Chrome). Older Chromium builds do
  // not expose `Sanitizer`, so keep an allowlist-based fallback that builds
  // trusted DOM nodes from the same configuration.
  const MARKUP_SVG_NS = "http://www.w3.org/2000/svg";
  const MARKUP_ELEMENT_CONFIG = [
    "a", "article", "b", "br", "button", "code", "details", "div", "h3", "header", "i", "img",
    "input", "label", "li", "option", "output", "pre", "section", "select", "small", "span",
    "strong", "summary", "ul",
    { name: "svg", namespace: MARKUP_SVG_NS, attributes: ["viewBox"] },
    { name: "path", namespace: MARKUP_SVG_NS, attributes: ["d"] },
    { name: "circle", namespace: MARKUP_SVG_NS, attributes: ["cx", "cy", "r"] },
    { name: "rect", namespace: MARKUP_SVG_NS, attributes: ["x", "y", "rx"] }
  ];
  const MARKUP_ATTRIBUTE_CONFIG = [
    "alt", "aria-atomic", "aria-expanded", "aria-hidden", "aria-label", "aria-live", "aria-pressed",
    "autocomplete", "charset", "checked", "class", "cx", "cy", "d", "disabled", "height", "href", "id", "loading",
    "max", "min", "name", "open", "placeholder", "r", "referrerpolicy", "rel", "role", "rx", "selected", "spellcheck",
    "src", "step", "style", "tabindex", "target", "title", "type", "value", "viewbox", "width", "x", "y"
  ];
  const MARKUP_ALLOWED_ELEMENTS = new Set(
    MARKUP_ELEMENT_CONFIG.map((entry) => (typeof entry === "string" ? entry : entry.name))
  );
  const MARKUP_ALLOWED_ATTRIBUTES = new Set(MARKUP_ATTRIBUTE_CONFIG);
  const MARKUP_URL_ATTRIBUTES = new Set(["href", "src"]);
  const isSafeMarkupUrl = (value) => {
    const url = String(value).trim();
    if (!url) return true;
    if (/^data:image\//i.test(url)) return true;
    if (/^data:/i.test(url)) return false;
    return !/^(?:javascript|vbscript|file):/i.test(url);
  };
  const safeStyleAttribute = (value) => String(value)
    .replace(/javascript\s*:/gi, "")
    .replace(/expression\s*\(/gi, "")
    .replace(/url\s*\(\s*['"]?\s*(?:javascript|vbscript|data:text\/html)/gi, "url(");

  let markupSanitizer;
  const getMarkupSanitizer = () => {
    if (markupSanitizer !== undefined) return markupSanitizer;
    try {
      markupSanitizer = typeof Sanitizer === "function"
        ? new Sanitizer({ elements: MARKUP_ELEMENT_CONFIG, attributes: MARKUP_ATTRIBUTE_CONFIG })
        : null;
    } catch (_) {
      markupSanitizer = null;
    }
    return markupSanitizer;
  };

  const sanitizeMarkupNode = (node, doc, inSvg = false) => {
    if (node.nodeType === 3) return doc.createTextNode(node.nodeValue);
    if (node.nodeType !== 1) return null;
    const tag = String(node.localName || node.nodeName).toLowerCase();
    if (!MARKUP_ALLOWED_ELEMENTS.has(tag)) return null;
    const isSvg = inSvg || node.namespaceURI === MARKUP_SVG_NS || tag === "svg";
    const clone = isSvg ? doc.createElementNS(MARKUP_SVG_NS, node.localName || tag) : doc.createElement(tag);
    for (const attribute of Array.from(node.attributes || [])) {
      const name = attribute.name.toLowerCase();
      // data-* drives panel behavior and aria-* carries accessibility state;
      // neither can execute script, so the native sanitizer keeps them too.
      if (!MARKUP_ALLOWED_ATTRIBUTES.has(name) && !name.startsWith("data-") && !name.startsWith("aria-")) continue;
      if (MARKUP_URL_ATTRIBUTES.has(name) && !isSafeMarkupUrl(attribute.value)) continue;
      clone.setAttribute(attribute.name, name === "style" ? safeStyleAttribute(attribute.value) : attribute.value);
    }
    for (const child of Array.from(node.childNodes || [])) {
      const safeChild = sanitizeMarkupNode(child, doc, isSvg);
      if (safeChild) clone.appendChild(safeChild);
    }
    return clone;
  };

  // The native sanitizer enforces element/attribute allowlists but does not
  // inspect CSS declaration values. Harden style and URL attributes after it
  // runs so native and fallback paths enforce the same rules.
  const hardenSanitizedMarkup = (target) => {
    if (typeof target.querySelectorAll !== "function") return target;
    for (const node of Array.from(target.querySelectorAll("[style]"))) {
      const current = node.getAttribute("style") || "";
      const safe = safeStyleAttribute(current);
      if (safe !== current) node.setAttribute("style", safe);
    }
    for (const node of Array.from(target.querySelectorAll("a[href], img[src]"))) {
      for (const name of MARKUP_URL_ATTRIBUTES) {
        const value = node.getAttribute(name);
        if (value !== null && !isSafeMarkupUrl(value)) node.removeAttribute(name);
      }
    }
    return target;
  };

  const setSafeMarkup = (target, markup) => {
    if (!target) return target;
    const text = String(markup);
    const sanitizer = getMarkupSanitizer();
    // Only use setHTML when we can pass our own allowlist. Without it the
    // browser's default sanitizer may drop UI elements such as <button>.
    if (sanitizer && typeof target.setHTML === "function") {
      try {
        target.setHTML(text, { sanitizer });
        return hardenSanitizedMarkup(target);
      } catch (_) {
        // Fall through to the DOM-based sanitizer for older engines.
      }
    }
    const doc = target.ownerDocument || document;
    const template = doc.createElement("template");
    template.innerHTML = text;
    const fragment = doc.createDocumentFragment();
    for (const child of Array.from(template.content.childNodes)) {
      const safeChild = sanitizeMarkupNode(child, doc);
      if (safeChild) fragment.appendChild(safeChild);
    }
    target.replaceChildren(fragment);
    return target;
  };

  const normalizePinnedOutlineSettings = (settings = {}) => {
    if (!settings || typeof settings !== "object") settings = {};
    const thickness = Number(settings.thickness);
    const opacity = Number(settings.opacity);
    const color = typeof settings.color === "string" && /^#[\da-f]{6}$/i.test(settings.color)
      ? settings.color.toLowerCase()
      : "#ffffff";
    return {
      enabled: settings.enabled !== false,
      color,
      thickness: Number.isFinite(thickness) ? Math.min(8, Math.max(0.5, thickness)) : 1,
      opacity: Number.isFinite(opacity) ? Math.min(100, Math.max(0, opacity)) : 92
    };
  };

  const parseRgb = (str) => {
    const m = str?.match(/[\d.]+/g);
    if (!m) return null;
    const [r, g, b, a = 1] = m.map(Number);
    return { r, g, b, a };
  };

  const rgbToHex = (str) => {
    const c = parseRgb(str);
    if (!c || c.a === 0) return "transparent";
    const hex = "#" + [c.r, c.g, c.b].map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
    return c.a < 1 ? hex + Math.round(c.a * 255).toString(16).padStart(2, "0") : hex;
  };

  const luminance = ({ r, g, b }) => {
    const a = [r, g, b].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  };

  const getEffectiveBg = (el) => {
    let cur = el;
    while (cur && cur !== document.documentElement) {
      const bg = parseRgb(getComputedStyle(cur).backgroundColor);
      if (bg && bg.a > 0.1) return bg;
      cur = cur.parentElement;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };

  const getContrast = (fgStr, el) => {
    const fg = parseRgb(fgStr) || { r: 0, g: 0, b: 0, a: 1 };
    const bg = getEffectiveBg(el);
    const l1 = luminance(fg);
    const l2 = luminance(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const level = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA Large" : "Low";
    return {
      ratio: ratio.toFixed(2),
      level,
      bgHex: rgbToHex(`rgb(${bg.r},${bg.g},${bg.b})`)
    };
  };

  // Replace rgb()/rgba() in a computed value with hex (#0000001f style, like DevTools).
  const colorsToHex = (value) => value.replace(/rgba?\([^)]*\)/g, (m) => rgbToHex(m));

  const truncate = (text, max = 38) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

  // Rows for the hover tooltip: only properties that carry information for this element.
  const getTooltipRows = (el, cs) => {
    const rows = [];
    const add = (key, value, swatch = "") => {
      const full = colorsToHex(String(value));
      rows.push({ key, text: truncate(full), full, swatch });
    };
    const zeroBox = (v) => v.split(" ").every((p) => parseFloat(p) === 0);

    const bgColor = rgbToHex(cs.backgroundColor);
    if (bgColor !== "transparent") add("background-color", bgColor, cs.backgroundColor);
    if (cs.backgroundImage && cs.backgroundImage !== "none") add("background-image", cs.backgroundImage, cs.backgroundImage);
    if (!zeroBox(cs.borderRadius)) add("border-radius", cs.borderRadius);
    if (cs.boxShadow && cs.boxShadow !== "none") add("box-shadow", cs.boxShadow);
    add("color", rgbToHex(cs.color), cs.color);
    add("display", cs.display);
    if (/flex/.test(cs.display)) add("flex-direction", cs.flexDirection);
    if (/grid/.test(cs.display) && cs.gridTemplateColumns !== "none") add("grid-template-columns", cs.gridTemplateColumns);
    add("font-family", cs.fontFamily.split(",")[0].replace(/['"]/g, "").trim());
    add("font-size", `${cs.fontSize} / ${cs.fontWeight}`);
    add("line-height", cs.lineHeight);
    if (!zeroBox(cs.padding)) add("padding", cs.padding);
    if (!zeroBox(cs.margin)) add("margin", cs.margin);
    return rows;
  };

  const getSelector = (el) => {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : "";
    const cls =
      typeof el.className === "string" && el.className.trim()
        ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".")
        : "";
    return `${tag}${id}${cls}`;
  };

  const getUniqueSelector = (el) => {
    if (!el?.tagName) return "";
    if (el.id) {
      const byId = `#${CSS.escape(el.id)}`;
      if (document.querySelectorAll(byId).length === 1) return byId;
    }
    const parts = [];
    let current = el;
    while (current?.nodeType === 1 && current !== document.documentElement) {
      let part = current.tagName.toLowerCase();
      if (current.id) {
        part = `#${CSS.escape(current.id)}`;
        parts.unshift(part);
        break;
      }
      const siblings = current.parentElement
        ? [...current.parentElement.children].filter((sibling) => sibling.tagName === current.tagName)
        : [];
      if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(current) + 1})`;
      parts.unshift(part);
      current = current.parentElement;
    }
    return parts.join(" > ");
  };

  const forcePseudoStates = (el, states = []) => {
    const styleId = "zenspect-forced-states";
    document.getElementById(styleId)?.remove();
    document.querySelectorAll("[data-zenspect-force-state]").forEach((node) => node.removeAttribute("data-zenspect-force-state"));
    if (!el || !states.length) return;
    const allowed = new Set(["hover", "active", "focus", "focus-visible", "focus-within", "checked", "disabled", "enabled", "required", "valid", "invalid"]);
    const active = states.filter((state) => allowed.has(state));
    if (!active.length) return;
    const marker = (state) => `[data-zenspect-force-state~="${state}"]`;
    for (const state of active) {
      let node = el;
      while (node && node !== document.documentElement) {
        if (node !== el && !["hover", "active", "focus-within"].includes(state)) break;
        const current = (node.getAttribute("data-zenspect-force-state") || "").split(/\s+/).filter(Boolean);
        if (!current.includes(state)) current.push(state);
        node.setAttribute("data-zenspect-force-state", current.join(" "));
        if (!["hover", "active", "focus-within"].includes(state)) break;
        node = node.parentElement;
      }
    }
    const chunks = [];
    const scan = (rules, conditions = []) => {
      for (const rule of rules) {
        if (rule.selectorText && rule.style) {
          const selector = rule.selectorText.replace(/:(hover|active|focus-visible|focus-within|focus|checked|disabled|enabled|required|valid|invalid)\b/gi, (pseudo) => {
            const state = pseudo.slice(1).toLowerCase();
            return active.includes(state) ? marker(state) : pseudo;
          });
          if (selector !== rule.selectorText) {
            let css = `${selector}{${rule.style.cssText}}`;
            for (const condition of conditions.slice().reverse()) css = `${condition}{${css}}`;
            chunks.push(css);
          }
        }
        const nested = (() => { try { return rule.cssRules; } catch (_) { return null; } })();
        if (!nested) continue;
        const header = (() => { try { return rule.cssText.split("{")[0].trim(); } catch (_) { return ""; } })();
        const next = header.startsWith("@") ? [...conditions, header] : conditions;
        try { scan(nested, next); } catch (_) { /* inaccessible nested rules */ }
      }
    };
    for (const sheet of document.styleSheets) {
      try { scan(sheet.cssRules); } catch (_) { /* skip cross-origin stylesheets */ }
    }
    if (chunks.length) {
      const style = document.createElement("style");
      style.id = styleId;
      style.dataset.zenspect = "forced-states";
      style.textContent = chunks.join("\n");
      (document.head || document.documentElement).append(style);
    }
  };

  // Firefox content scripts see DOM nodes through Xray wrappers, which HIDE
  // expando properties the page added (e.g. React's `__reactFiber$xxxx`).
  // `wrappedJSObject` gives the page's real object. Fall back to `el` so the
  // code (and unit tests) still works where no Xray wrapper exists.
  const pageObject = (value) => {
    try { return (value && value.wrappedJSObject) || value; } catch (_) { return value; }
  };

  const safe = (fn, fallback = undefined) => {
    try { return fn(); } catch (_) { return fallback; }
  };

  const FIBER_PREFIXES = ["__reactFiber$", "__reactInternalInstance$"];

  const findFiber = (el) => {
    const target = pageObject(el);
    if (!target) return { key: null, fiber: null, target };
    const keys = safe(() => Object.getOwnPropertyNames(target), []);
    const key = keys.find((k) => FIBER_PREFIXES.some((p) => k.startsWith(p)));
    return { key: key || null, fiber: key ? safe(() => target[key], null) : null, target };
  };

  const componentNameOf = (fiber) => {
    const t = safe(() => fiber.type);
    if (typeof t !== "function" && !(typeof t === "object" && t !== null)) return null;
    // memo/forwardRef wrap the real component in `.type` / `.render`.
    const name = safe(() => t.displayName || t.name || t.render?.displayName || t.render?.name || t.type?.displayName || t.type?.name);
    return name && !name.startsWith("Styled") && name !== "Box" ? name : null;
  };

  const getReactComponent = (el) => {
    const { fiber } = findFiber(el);
    let cur = fiber ? safe(() => fiber._debugOwner, null) : null;
    while (cur) {
      const name = componentNameOf(cur);
      if (name) return name;
      cur = safe(() => cur._debugOwner, null) || safe(() => cur.return, null);
    }
    return null;
  };

  const getReactDetails = (el) => {
    const { key, fiber: hostFiber, target } = findFiber(el);
    const sources = [];
    const seen = new Set();
    const diag = {
      fiberFound: Boolean(hostFiber),
      xray: Boolean(safe(() => el && el.wrappedJSObject)),
      sawDebugOwner: false,
      sawDebugSource: false,
      sawDebugStack: false,
      stackUnparsed: false,
      reactContainerFound: false
    };
    let componentName = null;
    let props = null;

    const appendSource = (source) => {
      if (!source) return;
      const file = source.file || source.fileName || source.filename;
      const line = Number(source.lineNumber || source.line);
      if (typeof file !== "string" || !line || /node_modules/i.test(file)) return;
      const normalized = file.replace(/\\/g, "/").replace(/\?.*$/, "");
      const srcIndex = normalized.toLowerCase().lastIndexOf("/src/");
      const relativePath = srcIndex >= 0
        ? normalized.slice(srcIndex + 5)
        : normalized.replace(/^src\//i, "").replace(/^.*\/(?:app|pages|components)\//i, (prefix) => prefix.split("/").slice(-2).join("/") + "/");
      const identity = `${relativePath}:${line}`;
      if (!seen.has(identity) && sources.length < 3) {
        seen.add(identity);
        sources.push({ path: relativePath, file: normalized, line });
      }
    };

    // Chrome: "at Fn (http://host/src/A.jsx?t=1:12:5)"
    // Firefox: "Fn@http://host/src/A.jsx?t=1:12:5"
    // webpack-internal:///(app-pages-browser)/./src/A.jsx:42:9, file:///..., C:\..., /abs/path
    const STACK_PATTERN = /((?:[a-z]:[\\/]|\/|https?:\/\/)[^\s()@]+?\.(?:[cm]?[jt]sx?))(?:\?[^:\s()]*)?:(\d+)(?::\d+)?/gi;

    const sourceFromStack = (stackText) => {
      if (typeof stackText !== "string" || !stackText) return null;
      STACK_PATTERN.lastIndex = 0;
      let match;
      while ((match = STACK_PATTERN.exec(stackText))) {
        if (!/node_modules|react-jsx|jsx-dev-runtime|react-dom/i.test(match[1])) {
          return { file: match[1], lineNumber: Number(match[2]) };
        }
      }
      diag.stackUnparsed = true;
      return null;
    };

    const sourceForFiber = (candidate) => {
      // React <= 18 (needs babel/SWC jsx-source transform in dev builds)
      const debugSource = safe(() => candidate._debugSource) || safe(() => candidate._source);
      if (debugSource) diag.sawDebugSource = true;
      const file = debugSource && safe(() => debugSource.file || debugSource.fileName || debugSource.filename);
      const line = debugSource && safe(() => debugSource.lineNumber || debugSource.line);
      if (file && line) return { file, lineNumber: line };
      // React 19+ dev builds: `_debugStack` is an Error created at the JSX call site
      const stack = safe(() => candidate._debugStack);
      if (stack) {
        diag.sawDebugStack = true;
        const stackText = typeof stack === "string" ? stack : safe(() => stack.stack);
        return sourceFromStack(stackText);
      }
      return null;
    };

    const visit = (fiber) => {
      const name = componentNameOf(fiber);
      if (!componentName && name) componentName = name;
      if (!props && fiber !== hostFiber) {
        props = safe(() => fiber.memoizedProps || fiber.pendingProps, null);
      }
      appendSource(sourceForFiber(fiber));
    };

    // 1) React's own owner chain (who rendered whom)
    let fiber = hostFiber;
    let guard = 0;
    while (fiber && sources.length < 3 && guard++ < 200) {
      visit(fiber);
      const owner = safe(() => fiber._debugOwner, null);
      if (owner) diag.sawDebugOwner = true;
      fiber = owner;
    }
    // 2) Fallback: owner chain was empty/stripped, so walk the parent chain
    if (!sources.length && hostFiber) {
      fiber = safe(() => hostFiber.return, null);
      guard = 0;
      while (fiber && sources.length < 3 && guard++ < 200) {
        visit(fiber);
        fiber = safe(() => fiber.return, null);
      }
    }

    if (!hostFiber && target) {
      diag.reactContainerFound = safe(() => Object.getOwnPropertyNames(target).some((k) => k.startsWith("__reactContainer$")), false);
    }

    // Classify why (or why not) we have sources, so the UI can say something true.
    let status;
    if (sources.length) status = "ok";
    else if (!hostFiber) status = diag.reactContainerFound ? "container-only" : "no-fiber";
    else if (diag.sawDebugSource || diag.sawDebugStack) status = diag.stackUnparsed ? "stack-unparsed" : "library-only";
    else status = "no-debug-data"; // production build, or dev build without source transform

    const peek = {};
    for (const keyName of ["variant", "disabled", "size"]) {
      const value = props && safe(() => props[keyName]);
      if (["string", "number", "boolean"].includes(typeof value)) peek[keyName] = String(value);
    }
    return {
      fiberFound: Boolean(hostFiber),
      status,
      diagnostics: diag,
      componentName,
      sources,
      props: peek,
      testId: (el.getAttribute && el.getAttribute("data-testid")) || ""
    };
  };

  const buildCssSnippet = (el, r, cs, modifiedProperties = []) => {
    const selector = getSelector(el);
    const backgroundColor = rgbToHex(cs.backgroundColor) === "transparent" ? "" : cs.backgroundColor;
    const lines = [
      ["width", cs.width || `${fmtPx(r.width)}px`],
      ["height", cs.height || `${fmtPx(r.height)}px`],
      ["padding", cs.padding],
      ["margin", cs.margin],
      ["font-family", cs.fontFamily],
      ["font-size", cs.fontSize],
      ["font-weight", cs.fontWeight],
      ["line-height", cs.lineHeight],
      ["display", cs.display],
      ["gap", cs.gap],
      ["color", cs.color],
      ...(backgroundColor ? [["background-color", backgroundColor]] : []),
      ...(cs.backgroundImage !== "none" ? [["background-image", cs.backgroundImage]] : []),
      ["border-radius", cs.borderRadius],
      ...(cs.boxShadow !== "none" ? [["box-shadow", cs.boxShadow]] : [])
    ];
    const included = new Set(lines.map(([property]) => property));
    for (const property of modifiedProperties) {
      if (included.has(property)) continue;
      const value = cs.getPropertyValue(property) || el.style.getPropertyValue(property);
      if (!value) continue;
      lines.push([property, value]);
      included.add(property);
    }
    return `${selector} {\n${lines.map(([property, value]) => `  ${property}: ${value};`).join("\n")}\n}`;
  };

  const splitDeclarations = (cssText) => {
    const declarations = [];
    let start = 0, depth = 0, quote = "", escaped = false;
    for (let i = 0; i < cssText.length; i++) {
      const char = cssText[i];
      if (escaped) { escaped = false; continue; }
      if (char === "\\") { escaped = true; continue; }
      if (quote) { if (char === quote) quote = ""; continue; }
      if (char === "'" || char === '"') { quote = char; continue; }
      if (char === "(" || char === "[" || char === "{") depth++;
      else if (char === ")" || char === "]" || char === "}") depth = Math.max(0, depth - 1);
      else if (char === ";" && depth === 0) {
        const declaration = cssText.slice(start, i).trim();
        if (declaration) declarations.push(declaration);
        start = i + 1;
      }
    }
    const last = cssText.slice(start).trim();
    if (last) declarations.push(last);
    return declarations;
  };

  const statePseudos = /:(hover|active|focus-visible|focus-within|focus|visited|checked|disabled|enabled|required|optional|valid|invalid|read-only|read-write|placeholder-shown|target|link|any-link|open)\b/gi;
  const selectorSpecificity = (selector) => {
    const ids = (selector.match(/#[\w-]+/g) || []).length;
    const pseudoElements = (selector.match(/::[\w-]+/g) || []).length;
    const pseudoClasses = (selector.match(/:(?!:)[\w-]+(?:\([^)]*\))?/g) || []).length;
    const classes = (selector.match(/\.[\w-]+/g) || []).length;
    const attributes = (selector.match(/\[[^\]]+\]/g) || []).length;
    const withoutNonTypes = selector.replace(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|:{1,2}[\w-]+(?:\([^)]*\))?/g, " ");
    const types = (withoutNonTypes.match(/(?:^|[\s>+~,])([a-z][\w-]*)/gi) || []).length;
    return [ids, classes + attributes + pseudoClasses, types + pseudoElements];
  };

  const compareSpecificity = (left, right) => {
    for (let i = 0; i < left.length; i++) {
      if (left[i] !== right[i]) return left[i] - right[i];
    }
    return 0;
  };

  const getMatchedCssRules = (el) => {
    const rules = [];
    const inaccessibleStylesheets = new Set();
    const root = safe(() => el.getRootNode(), document);
    const sheets = new Set([
      ...Array.from(document.styleSheets),
      ...safe(() => Array.from(document.adoptedStyleSheets || []), []),
      ...safe(() => Array.from(root.styleSheets || []), []),
      ...safe(() => Array.from(root.adoptedStyleSheets || []), [])
    ]);
    const readRules = (ruleList, owner, source, conditions = []) => {
      for (const rule of ruleList) {
        const constructorName = safe(() => rule.constructor.name, "");
        const conditionText = safe(() => rule.conditionText, "");
        if (conditionText && constructorName === "CSSMediaRule") {
          try { if (!window.matchMedia(conditionText).matches) continue; } catch (_) { /* show unknown conditions */ }
        }
        if (conditionText && constructorName === "CSSSupportsRule") {
          try { if (!CSS.supports(conditionText)) continue; } catch (_) { /* show unknown conditions */ }
        }

        if (rule.selectorText && rule.style) {
          let matches = false;
          let inactiveState = false;
          try { matches = owner.matches(rule.selectorText); } catch (_) { /* unsupported selector */ }
          if (!matches) {
            const withoutState = rule.selectorText.replace(statePseudos, "");
            statePseudos.lastIndex = 0;
            if (withoutState !== rule.selectorText) {
              try { matches = owner.matches(withoutState); inactiveState = matches; } catch (_) { /* unsupported selector */ }
            }
          }
          const declarations = splitDeclarations(safe(() => rule.style.cssText, ""));
          if (matches && declarations.length) {
            rules.push({
              selector: rule.selectorText,
              style: rule.style,
              declarations,
              conditions,
              source,
              inheritedFrom: owner === el ? "" : getSelector(owner),
              inactiveState,
              states: Array.from(new Set(Array.from(rule.selectorText.matchAll(statePseudos), (match) => match[1].toLowerCase()))),
              active: !inactiveState,
              specificity: selectorSpecificity(rule.selectorText),
              effective: false,
              owner
            });
          }
        }

        const nested = safe(() => rule.cssRules, null);
        if (nested) {
          const header = safe(() => rule.cssText.split("{")[0].trim(), "");
          const nextConditions = header.startsWith("@") ? [...conditions, header] : conditions;
          try { readRules(nested, owner, source, nextConditions); } catch (_) { /* inaccessible nested rules */ }
        }
      }
    };

    for (let owner = el; owner; owner = owner.parentElement) {
      if (owner === el || owner.style?.length) {
        rules.push({
          selector: "element.style",
          style: owner.style,
          declarations: splitDeclarations(owner.style.cssText),
          conditions: [],
          source: "",
          inheritedFrom: owner === el ? "" : getSelector(owner),
          inactiveState: false,
          states: [],
          active: true,
          specificity: [Number.MAX_SAFE_INTEGER, 0, 0],
          effective: false,
          owner
        });
      }
      for (const sheet of sheets) {
        try { readRules(sheet.cssRules, owner, sheet.href || "<style>"); }
        catch (_) { inaccessibleStylesheets.add(sheet); }
      }
    }

    const owners = new Set(rules.map((rule) => rule.owner));
    for (const owner of owners) {
      const winners = new Map();
      const ownerRules = rules.filter((rule) => rule.owner === owner && rule.active);
      ownerRules.forEach((rule, sourceOrder) => {
        for (const text of rule.declarations) {
          const colon = text.indexOf(":");
          if (colon < 1) continue;
          const rawProperty = text.slice(0, colon).trim();
          const property = rawProperty.startsWith("--") ? rawProperty : rawProperty.toLowerCase();
          const rawValue = text.slice(colon + 1).trim();
          const important = /!important\s*$/i.test(rawValue);
          const previous = winners.get(property);
          const specificity = compareSpecificity(rule.specificity, previous?.rule.specificity || [0, 0, 0]);
          const wins = !previous
            || Number(important) > Number(previous.important)
            || (important === previous.important && specificity > 0)
            || (important === previous.important && specificity === 0 && sourceOrder >= previous.sourceOrder);
          if (wins) winners.set(property, { rule, important, sourceOrder });
        }
      });
      for (const winner of winners.values()) winner.rule.effective = true;
    }
    rules.forEach((rule) => { delete rule.owner; delete rule.active; delete rule.specificity; });
    return { rules, inaccessibleStylesheets: inaccessibleStylesheets.size };
  };

  const escapeHtml = (value) => value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  const highlightCss = (snippet, el, options = {}) => {
    const editable = new Set(["padding", "margin", "font-size", "color", "gap", "border-radius", "display"]);
    const rootFont = num(getComputedStyle(document.documentElement).fontSize) || 16;
    const elementFont = num(getComputedStyle(el).fontSize) || rootFont;
    return snippet.split("\n").map((line) => {
      const match = line.match(/^(\s*)([\w-]+)(:\s*)(.*)(;?)$/);
      let content;
      if (!match) {
        content = `<span class="css-selector">${escapeHtml(line)}</span>`;
      } else {
        const [, indent, property, separator, value, semicolon] = match;
        const fontSizeBase = property === "font-size" && el.parentElement
          ? num(getComputedStyle(el.parentElement).fontSize) || elementFont
          : elementFont;
        const important = /\s*!important\s*$/i.test(value);
        const editableValue = important ? value.replace(/\s*!important\s*$/i, "") : value;
        const units = escapeHtml(editableValue).replace(/(-?\d*\.?\d+)(rem|em)\b/g, (token, amount, unit) => {
          const px = Number(amount) * (unit === "rem" ? rootFont : fontSizeBase);
          const tooltip = `${token} = ${fmtPx(px)}px`;
          return `<span class="css-unit" title="${escapeHtml(tooltip)}">${token}</span>`;
        });
        const canEdit = options.editAll || editable.has(property);
        const ruleAttr = options.ruleIndex === undefined ? "" : ` data-css-rule-index="${options.ruleIndex}"`;
        const editAttr = canEdit ? ` data-css-edit="${escapeHtml(property)}"${ruleAttr} role="button" tabindex="0" aria-label="Edit ${escapeHtml(property)}, currently ${escapeHtml(editableValue.trim())}" title="Edit ${escapeHtml(property)}"` : "";
        content = `${escapeHtml(indent)}<span class="css-property">${escapeHtml(property)}</span><span class="css-punctuation">${escapeHtml(separator)}</span><span class="css-value"${editAttr}>${units}</span>${important ? `<span class="css-important"> !important</span>` : ""}${escapeHtml(semicolon)}`;
      }
      return `<span class="css-line"><span class="css-line-content">${content}</span><button class="css-line-copy" data-copy-css-line="${escapeHtml(line.trim())}" title="Copy this CSS line" aria-label="Copy CSS line">⧉</button></span>`;
    }).join("");
  };

  const getCssValueSuggestions = (property) => {
    const common = {
      display: ["block", "inline", "inline-block", "flex", "inline-flex", "grid", "inline-grid", "none"],
      position: ["static", "relative", "absolute", "fixed", "sticky"],
      "font-weight": ["normal", "bold", "lighter", "bolder", "100", "200", "300", "400", "500", "600", "700", "800", "900"],
      "text-align": ["start", "end", "left", "right", "center", "justify"],
      "flex-direction": ["row", "row-reverse", "column", "column-reverse"],
      "flex-wrap": ["nowrap", "wrap", "wrap-reverse"],
      "justify-content": ["normal", "start", "end", "center", "space-between", "space-around", "space-evenly"],
      "align-items": ["normal", "start", "end", "center", "stretch", "baseline"],
      overflow: ["visible", "hidden", "clip", "scroll", "auto"],
      "box-sizing": ["content-box", "border-box"],
      "background-color": ["transparent", "currentColor", "black", "white", "red", "blue"],
      color: ["currentColor", "transparent", "black", "white", "red", "blue"],
      width: ["auto", "100%", "fit-content", "min-content", "max-content", "0", "1rem", "1em"],
      height: ["auto", "100%", "fit-content", "min-content", "max-content", "0", "1rem", "1em"],
      gap: ["0", "4px", "8px", "12px", "16px", "1rem"],
      "border-style": ["none", "solid", "dashed", "dotted", "double"],
      "text-decoration": ["none", "underline", "overline", "line-through"]
    };
    const values = new Set(common[property] || []);
    const elements = safe(() => Array.from(document.querySelectorAll("body *")), []).slice(0, 3000);
    for (const element of elements) {
      try {
        const value = getComputedStyle(element).getPropertyValue(property).trim();
        if (value && value !== "initial" && value !== "inherit" && value !== "unset") values.add(value);
      } catch (_) { /* skip unreadable elements */ }
    }
    return [...values].filter((value) => property.startsWith("--") || CSS.supports(property, value)).slice(0, 30);
  };

  const getPageAudit = (kind) => {
    const elements = document.body ? [document.body, ...Array.from(document.body.querySelectorAll("*"))] : [];
    if (kind === "accessibility") {
      const issues = [];
      for (const element of elements) {
        if (element.closest?.("#zenspect-root") || element.hidden || element.getAttribute("aria-hidden") === "true") continue;
        const rect = safe(() => element.getBoundingClientRect());
        if (!rect || !rect.width || !rect.height) continue;
        const tag = element.tagName.toLowerCase();
        const addIssue = (type, message) => issues.push({ type, message, element, selector: getSelector(element), text: (element.innerText || element.getAttribute("alt") || "").trim().slice(0, 90) });
        if (tag === "img" && !element.hasAttribute("alt")) addIssue("Missing image text", "Image has no alt attribute.");
        const interactive = /^(button|a|input|select|textarea|summary)$/.test(tag) || /^(button|link|checkbox|switch|tab)$/.test(element.getAttribute("role") || "");
        const labelledBy = (element.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(" ");
        const labelText = element.labels ? [...element.labels].map((label) => label.innerText?.trim()).filter(Boolean).join(" ") : "";
        const name = element.getAttribute("aria-label")?.trim() || labelledBy || element.getAttribute("title")?.trim() || labelText || element.getAttribute("placeholder")?.trim() || element.innerText?.trim();
        if (interactive && !name && !(tag === "input" && ["hidden", "submit", "reset"].includes(element.type))) addIssue("Missing accessible name", "Interactive control has no visible or ARIA label.");
        if (interactive && Math.min(rect.width, rect.height) < 44) addIssue("Small target", `${Math.round(rect.width)} × ${Math.round(rect.height)} px; recommended target is at least 44 × 44 px.`);
        const hasText = [...element.childNodes].some((node) => node.nodeType === 3 && node.nodeValue.trim());
        if (hasText) {
          const style = safe(() => getComputedStyle(element));
          if (style) {
            const contrast = getContrast(style.color, element);
            const fontWeight = style.fontWeight === "bold" ? 700 : Number(style.fontWeight);
            const largeText = num(style.fontSize) >= 24 || (num(style.fontSize) >= 18.66 && fontWeight >= 700);
            const minimum = largeText ? 3 : 4.5;
            if (Number(contrast.ratio) < minimum) addIssue("Low contrast", `${contrast.ratio}:1 contrast; WCAG AA target is ${minimum}:1.`);
          }
        }
      }
      return issues.sort((a, b) => a.type.localeCompare(b.type));
    }
    if (kind === "overview") {
      let styleRuleCount = 0;
      const unusedRules = [];
      const ineffectiveDeclarations = [];
      const mediaQueries = new Map();
      let inaccessibleStylesheets = 0;
      const scan = (rules, source, conditions = []) => {
        for (const rule of rules) {
          if (styleRuleCount >= 3000) return;
          const inKeyframes = conditions.some((condition) => /^@(?:-webkit-)?keyframes\b/i.test(condition));
          if (!inKeyframes && rule.selectorText && rule.style) {
            styleRuleCount++;
            const dynamic = /:(hover|active|focus|focus-visible|focus-within|checked|disabled|visited|target)\b/i.test(rule.selectorText);
            const inactive = conditions.some((condition) => {
              if (condition.startsWith("@media")) {
                try { return !matchMedia(condition.slice(6).trim()).matches; } catch (_) { return false; }
              }
              if (condition.startsWith("@supports")) {
                try { return !CSS.supports(condition.slice(9).trim()); } catch (_) { return false; }
              }
              return false;
            });
            let count = 0;
            if (!dynamic && !inactive) {
              let matchedElements = [];
              try { matchedElements = [...document.querySelectorAll(rule.selectorText)].filter((element) => !element.closest?.("#zenspect-root")); count = matchedElements.length; } catch (_) { count = 1; }
              if (!count) unusedRules.push({ selector: rule.selectorText, declarations: rule.style.length, source });
              else {
                const declarations = splitDeclarations(rule.style.cssText).map((declaration) => {
                  const colon = declaration.indexOf(":");
                  return colon > 0 ? [declaration.slice(0, colon).trim().toLowerCase(), declaration.slice(colon + 1).replace(/\s*!important\s*$/i, "").trim()] : ["", ""];
                });
                for (const element of matchedElements.slice(0, 30)) {
                  const computed = safe(() => getComputedStyle(element));
                  if (!computed) continue;
                  for (const [property, value] of declarations) {
                    let reason = "";
                    const parentDisplay = element.parentElement ? safe(() => getComputedStyle(element.parentElement).display, "") : "";
                    if (/^(width|height|min-width|min-height|max-width|max-height)$/.test(property) && computed.display === "inline" && !/^(img|input|select|textarea|button|iframe|canvas|video|audio|svg)$/.test(element.tagName.toLowerCase())) reason = "Dimension has no effect on a non-replaced inline element.";
                    else if (/^(flex|flex-grow|flex-shrink|flex-basis)$/.test(property) && !/^(inline-)?flex$/.test(parentDisplay)) reason = "Flex item property is outside a flex container.";
                    else if (property === "order" && !/^(inline-)?(flex|grid)$/.test(parentDisplay)) reason = "order only affects flex and grid items.";
                    else if (/^(grid-area|grid-row|grid-column|grid-area|justify-self)$/.test(property) && !/^(inline-)?grid$/.test(parentDisplay)) reason = "Grid item property is outside a grid container.";
                    else if (/^(gap|row-gap|column-gap)$/.test(property) && !/^(inline-)?(flex|grid)$/.test(computed.display) && computed.columnCount === "auto") reason = "Gap only applies to flex, grid, or multi-column layout.";
                    else if (/^(top|right|bottom|left|inset(?:-.*)?)$/.test(property) && computed.position === "static") reason = "Inset has no effect while position is static.";
                    else if (property === "z-index" && computed.position === "static" && !/^(inline-)?(flex|grid)$/.test(parentDisplay)) reason = "z-index generally requires positioning or a flex/grid item.";
                    else if (property === "vertical-align" && !/^(inline|inline-block|table-cell)$/.test(computed.display)) reason = "vertical-align has no effect on this display type.";
                    if (reason && !ineffectiveDeclarations.some((item) => item.selector === rule.selectorText && item.property === property && item.element === element)) {
                      ineffectiveDeclarations.push({ selector: rule.selectorText, property, value, reason, element, source });
                      if (ineffectiveDeclarations.length >= 250) break;
                    }
                  }
                  if (ineffectiveDeclarations.length >= 250) break;
                }
              }
            }
          }
          const condition = (() => { try { return rule.conditionText; } catch (_) { return ""; } })();
          if (condition && rule.constructor?.name === "CSSMediaRule") {
            const item = mediaQueries.get(condition) || { condition, count: 0 };
            item.count++;
            mediaQueries.set(condition, item);
          }
          let nested;
          try { nested = rule.cssRules; } catch (_) { continue; }
          if (nested) {
            const header = (() => { try { return rule.cssText.split("{")[0].trim(); } catch (_) { return ""; } })();
            const next = header.startsWith("@") ? [...conditions, header] : conditions;
            try { scan(nested, source, next); } catch (_) { /* ignore unreadable nested rules */ }
          }
        }
      };
      for (const sheet of document.styleSheets) {
        try { scan(sheet.cssRules, sheet.href || "<style>"); }
        catch (_) { inaccessibleStylesheets++; }
      }
      return {
        styleRuleCount,
        unusedRules: unusedRules.slice(0, 250),
        ineffectiveDeclarations,
        mediaQueries: [...mediaQueries.values()].sort((a, b) => b.count - a.count),
        inaccessibleStylesheets,
        truncated: styleRuleCount >= 3000
      };
    }
    if (kind === "colors") {
      const roles = { background: new Map(), text: new Map(), border: new Map() };
      const add = (role, value) => {
        const hex = rgbToHex(value);
        if (!hex || hex === "transparent") return;
        const entry = roles[role].get(hex) || { value: hex, count: 0 };
        entry.count++;
        roles[role].set(hex, entry);
      };
      for (const element of elements) {
        if (element.closest?.("#zenspect-root")) continue;
        const style = safe(() => getComputedStyle(element));
        if (!style) continue;
        add("background", style.backgroundColor);
        add("text", style.color);
        const borderColors = new Set();
        for (const side of ["Top", "Right", "Bottom", "Left"]) {
          if (num(style[`border${side}Width`]) > 0 && style[`border${side}Style`] !== "none") borderColors.add(style[`border${side}Color`]);
        }
        borderColors.forEach((color) => add("border", color));
      }
      return Object.fromEntries(Object.entries(roles).map(([role, values]) => [role, [...values.values()].sort((a, b) => b.count - a.count)]));
    }

    if (kind === "fonts") {
      const families = new Map();
      for (const element of elements) {
        if (element.closest?.("#zenspect-root")) continue;
        const style = safe(() => getComputedStyle(element));
        if (!style) continue;
        const names = [];
        let current = "", quote = "";
        for (const char of style.fontFamily) {
          if ((char === "'" || char === '"') && !quote) { quote = char; current += char; continue; }
          if (char === quote) { quote = ""; current += char; continue; }
          if (char === "," && !quote) { names.push(current.trim().replace(/^['"]|['"]$/g, "")); current = ""; }
          else current += char;
        }
        if (current.trim()) names.push(current.trim().replace(/^['"]|['"]$/g, ""));
        for (const name of new Set(names.filter(Boolean))) {
          const record = families.get(name) || { name, count: 0, combinations: new Map() };
          record.count++;
          const combo = `${style.fontSize} / ${style.lineHeight} · ${style.fontWeight}`;
          record.combinations.set(combo, (record.combinations.get(combo) || 0) + 1);
          families.set(name, record);
        }
      }
      return [...families.values()].map((family) => ({
        ...family,
        combinations: [...family.combinations].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count)
      })).sort((a, b) => b.count - a.count);
    }

    if (kind === "assets") {
      const images = [...document.images].filter((image) => !image.closest?.("#zenspect-root")).map((image) => ({
        type: "image", url: image.currentSrc || image.src, width: image.naturalWidth, height: image.naturalHeight,
        alt: image.alt || "", count: 1
      }));
      const backgrounds = new Map();
      for (const element of elements) {
        if (element.closest?.("#zenspect-root")) continue;
        const background = safe(() => getComputedStyle(element).backgroundImage, "none");
        const urls = background.matchAll(/url\(["']?(.*?)["']?\)/g);
        for (const match of urls) {
          let url;
          try { url = new URL(match[1], document.baseURI).href; } catch (_) { continue; }
          const asset = backgrounds.get(url) || { type: "background", url, width: 0, height: 0, alt: "", count: 0 };
          asset.count++;
          backgrounds.set(url, asset);
        }
      }
      const svgs = [...document.querySelectorAll("svg")].filter((svg) => !svg.closest?.("#zenspect-root")).map((svg) => ({
        type: "svg", url: "", width: svg.viewBox?.baseVal?.width || Math.round(svg.getBoundingClientRect().width),
        height: svg.viewBox?.baseVal?.height || Math.round(svg.getBoundingClientRect().height),
        markup: svg.outerHTML, label: svg.getAttribute("aria-label") || svg.getAttribute("role") || "Inline SVG", count: 1
      }));
      return [...images, ...backgrounds.values(), ...svgs];
    }
    return [];
  };

  const sourceContentCache = new Map();
  const loadSourceFileContent = async (source) => {
    if (!source?.path) return null;
    const relative = source.path.replace(/\\/g, "/").replace(/^\/+/, "");
    const normalize = (value) => {
      let normalized = String(value || "").replace(/\\/g, "/").replace(/\?.*$/, "");
      try { normalized = decodeURIComponent(normalized); } catch (_) { /* keep a literal percent in paths */ }
      return normalized.replace(/^webpack:\/\//, "").replace(/^.*?\/(?:\.\/)?src\//, "src/").replace(/^\.\//, "");
    };
    const wanted = normalize(`src/${relative}`);
    const matchesSource = (candidate) => {
      const normalized = normalize(candidate);
      return normalized === wanted || normalized.endsWith(`/${wanted}`) || normalized.endsWith(`/${relative}`);
    };
    const readText = async (url) => {
      try {
        const parsed = new URL(url, document.baseURI);
        if (parsed.origin !== location.origin) return null;
        const response = await fetch(parsed.href, { credentials: "same-origin" });
        if (!response.ok) return null;
        const text = await response.text();
        if (/^\s*<!doctype html|^\s*<html/i.test(text)) return null;
        return text;
      } catch (_) { return null; }
    };
    const directUrls = [];
    if (/^https?:\/\//i.test(source.file || "")) directUrls.push(source.file);
    directUrls.push(new URL(`/src/${relative}`, location.origin).href, new URL(`/lxp/src/${relative}`, location.origin).href);
    for (const url of directUrls) {
      const content = await readText(url);
      if (content) return { content, url };
    }

    const parseMap = (text) => {
      try { return JSON.parse(text); } catch (_) { return null; }
    };
    const findInMap = (map) => {
      if (map?.sections) {
        for (const section of map.sections) {
          const found = findInMap(section.map);
          if (found) return found;
        }
      }
      const index = map?.sources?.findIndex(matchesSource) ?? -1;
      return index >= 0 && map.sourcesContent?.[index] != null ? map.sourcesContent[index] : null;
    };
    const decodeBase64 = (encoded) => {
      const binary = atob(encoded);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    };
    const scripts = [...document.scripts].filter((script) => {
      if (!script.src) return true;
      try { return new URL(script.src, document.baseURI).origin === location.origin; } catch (_) { return false; }
    }).slice(0, 24);
    for (const script of scripts) {
      const scriptUrl = script.src ? new URL(script.src, document.baseURI).href : document.baseURI;
      const scriptText = script.src ? await readText(scriptUrl) : script.textContent;
      if (!scriptText) continue;
      const inlineMaps = scriptText.matchAll(/sourceMappingURL=data:application\/json[^,]*;base64,([A-Za-z0-9+/=]+)/g);
      for (const match of inlineMaps) {
        try {
          const content = findInMap(parseMap(decodeBase64(match[1])));
          if (content != null) return { content, url: source.file || source.path };
        } catch (_) { /* try the next available map */ }
      }
      const sourceMapRef = scriptText.match(/sourceMappingURL=([^\s*]+)/)?.[1];
      if (sourceMapRef && !sourceMapRef.startsWith("data:")) {
        try {
          const mapText = await readText(new URL(sourceMapRef, scriptUrl).href);
          const content = mapText && findInMap(parseMap(mapText));
          if (content != null) return { content, url: source.file || source.path };
        } catch (_) { /* ignore malformed source map links */ }
      }
    }
    return null;
  };
  const getSourceFileContent = (source) => {
    const cacheKey = `${source?.file || ""}:${source?.path || ""}`;
    if (!sourceContentCache.has(cacheKey)) sourceContentCache.set(cacheKey, loadSourceFileContent(source).catch(() => null));
    return sourceContentCache.get(cacheKey);
  };

  window.__ZenSpect.utils = {
    num,
    fmtPx,
    setSafeMarkup,
    normalizePinnedOutlineSettings,
    rgbToHex,
    getContrast,
    getSelector,
    getUniqueSelector,
    getTooltipRows,
    forcePseudoStates,
    colorsToHex,
    getReactComponent,
    getReactDetails,
    buildCssSnippet,
    getMatchedCssRules,
    highlightCss,
    getCssValueSuggestions,
    getPageAudit,
    getSourceFileContent
  };
})();
