(() => {
  window.__ZenSpect = window.__ZenSpect || {};

  const num = (v) => parseFloat(v) || 0;
  const fmtPx = (n) => (Number.isInteger(n) ? `${n}` : n.toFixed(1).replace(/\.0$/, ""));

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
    const declarations = new Map();
    const readRules = (rules) => {
      for (const rule of rules) {
        if (rule.cssRules) {
          try { readRules(rule.cssRules); } catch (_) { /* inaccessible nested rules */ }
          continue;
        }
        if (!rule.selectorText || !rule.style) continue;
        let matches = false;
        try { matches = el.matches(rule.selectorText); } catch (_) { /* unsupported selector */ }
        if (!matches) continue;
        for (const property of rule.style) {
          declarations.set(property, rule.style.getPropertyValue(property).trim());
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try { readRules(sheet.cssRules); } catch (_) { /* cross-origin stylesheet */ }
    }
    for (const property of el.style) {
      declarations.set(property, el.style.getPropertyValue(property).trim());
    }

    const authored = (property, fallback) => declarations.get(property) || fallback;
    const colorHex = rgbToHex(cs.color);
    const bgHex = rgbToHex(cs.backgroundColor);
    const lines = [
      ["width", authored("width", `${fmtPx(r.width)}px`)],
      ["height", authored("height", `${fmtPx(r.height)}px`)],
      ["padding", authored("padding", cs.padding)],
      ["margin", authored("margin", cs.margin)],
      ["font-family", authored("font-family", cs.fontFamily)],
      ["font-size", authored("font-size", cs.fontSize)],
      ["font-weight", authored("font-weight", cs.fontWeight)],
      ["line-height", authored("line-height", cs.lineHeight)],
      ["display", authored("display", cs.display)],
      ["gap", authored("gap", cs.gap)],
      ["color", authored("color", colorHex)],
      ...(bgHex !== "transparent" ? [["background-color", authored("background-color", bgHex)]] : []),
      ["border-radius", authored("border-radius", cs.borderRadius)],
      ...(cs.boxShadow !== "none" ? [["box-shadow", authored("box-shadow", cs.boxShadow)]] : [])
    ];
    const included = new Set(lines.map(([property]) => property));
    for (const property of modifiedProperties) {
      if (included.has(property)) continue;
      const value = authored(property, cs.getPropertyValue(property));
      if (!value) continue;
      lines.push([property, value]);
      included.add(property);
    }
    return `${selector} {\n${lines.map(([property, value]) => `  ${property}: ${value};`).join("\n")}\n}`;
  };

  const escapeHtml = (value) => value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  const highlightCss = (snippet, el) => {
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
        const units = escapeHtml(value).replace(/(-?\d*\.?\d+)(rem|em)\b/g, (token, amount, unit) => {
          const px = Number(amount) * (unit === "rem" ? rootFont : fontSizeBase);
          const tooltip = `${token} = ${fmtPx(px)}px`;
          return `<span class="css-unit" title="${escapeHtml(tooltip)}">${token}</span>`;
        });
        const editAttr = editable.has(property) ? ` data-css-edit="${escapeHtml(property)}" title="Click to edit"` : "";
        content = `${escapeHtml(indent)}<span class="css-property">${escapeHtml(property)}</span><span class="css-punctuation">${escapeHtml(separator)}</span><span class="css-value"${editAttr}>${units}</span>${escapeHtml(semicolon)}`;
      }
      return `<span class="css-line"><span class="css-line-content">${content}</span><button class="css-line-copy" data-copy-css-line="${escapeHtml(line.trim())}" title="Copy this CSS line" aria-label="Copy CSS line">⧉</button></span>`;
    }).join("");
  };

  window.__ZenSpect.utils = {
    num,
    fmtPx,
    rgbToHex,
    getContrast,
    getSelector,
    getTooltipRows,
    colorsToHex,
    getReactComponent,
    getReactDetails,
    buildCssSnippet,
    highlightCss
  };
})();
