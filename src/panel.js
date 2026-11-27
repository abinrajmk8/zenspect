(() => {
  window.__ZenSpect = window.__ZenSpect || {};

  window.__ZenSpect.createPanel = (shadow, handlers) => {
    const { num, fmtPx, rgbToHex, getContrast, getSelector, getReactComponent, getReactDetails, buildCssSnippet, getMatchedCssRules, highlightCss } =
      window.__ZenSpect.utils;

    const panel = shadow.getElementById("panel");
    const topbar = shadow.getElementById("topbar");
    const bodyEl = shadow.getElementById("body");
    const statusTxt = shadow.getElementById("status-txt");
    const toastEl = shadow.getElementById("toast");
    const editHistory = new WeakMap();
    let viewMode = "inspect";
    let cssBoxHeight = 200;
    let cssBoxObserver = null;
    const collapsed = new Set();
    const section = (id, title, content) => `
      <div class="sec ${collapsed.has(id) ? "collapsed" : ""}" data-sec="${id}">
        <button class="sec-title sec-toggle" data-toggle="${id}" aria-expanded="${!collapsed.has(id)}">
          <span>${title}</span><span class="chev">▾</span>
        </button>
        <div class="sec-body">${content}</div>
      </div>`;

    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);

    const matchedRuleSnippet = (rule) => {
      const lines = [];
      let depth = 0;
      for (const condition of rule.conditions) lines.push(`${"  ".repeat(depth++)}${condition} {`);
      const indent = "  ".repeat(depth);
      lines.push(`${indent}${rule.selector} {`);
      for (const declaration of rule.declarations) lines.push(`${indent}  ${declaration};`);
      lines.push(`${indent}}`);
      while (depth > 0) lines.push(`${"  ".repeat(--depth)}}`);
      return lines.join("\n");
    };

    const getChanges = (el) => {
      let changes = editHistory.get(el);
      if (!changes) {
        changes = new Map();
        editHistory.set(el, changes);
      }
      return changes;
    };

    const sourceMarkup = (details, alwaysShow = false) => {
      if (!alwaysShow && !details.sources.length && !details.testId && !Object.keys(details.props).length) return "";
      const renderSourceNode = (sources, index = 0) => {
        const source = sources[index];
        const parts = source.path.split("/");
        const file = parts.pop();
        const folders = parts.map((folder) => `<span class="tree-folder">${escapeHtml(folder)}</span><span class="tree-separator">/</span>`).join("");
        const openable = source.file.startsWith("/") || /^[a-z]:\//i.test(source.file);
        const vscodeHref = openable
          ? `vscode://file/${encodeURI(source.file.replace(/^\/+/, ""))}:${source.line}`
          : "";
        const isSelected = index === sources.length - 1;
        return `<li class="source-tree-node">
          <div class="source-tree-entry">
            <span class="tree-branch">└──</span>
            <code class="tree-location" title="src/${escapeHtml(source.path)}:${source.line}"><span class="tree-root">src</span><span class="tree-separator">/</span>${folders}<span class="tree-file">${escapeHtml(file)}</span><span class="tree-line-number">:${source.line}</span></code>
            ${isSelected ? `<span class="tree-current">selected</span>` : ""}
            <button class="source-copy" data-copy-source="${escapeHtml(source.path)}:${source.line}" title="Copy relative path" aria-label="Copy source path"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="2.5" width="8" height="10" rx="1.5"></rect><path d="M3 5v8.5A1.5 1.5 0 0 0 4.5 15H11"></path></svg></button>
            ${openable ? `<a class="source-open" href="${escapeHtml(vscodeHref)}" title="Open in VS Code" aria-label="Open source in VS Code"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.8 1.1 9.6 8.6 4.3 4.5 1 6.1v11.8l3.3 1.6 5.3-4.1 8.2 7.5L23 20V4l-5.2-2.9ZM17.8 6v11.8l-5-5.9 5-5.9ZM4.4 9.1l3.9 2.9-3.9 2.9V9.1Z"></path></svg></a>` : ""}
          </div>
          ${index < sources.length - 1 ? `<ul class="source-tree-child">${renderSourceNode(sources, index + 1)}</ul>` : ""}
        </li>`;
      };
      const callerFirst = details.sources.slice().reverse();
      const files = callerFirst.length
        ? `<ul class="source-tree">${renderSourceNode(callerFirst)}</ul>`
        : `<div class="source-empty">${escapeHtml(({
          "no-fiber": "No React Fiber was found on this element. Select an element rendered by a React app (or the page is not using React).",
          "container-only": "React root found, but this element has no Fiber (it was not rendered by React, e.g. portal/third-party DOM).",
          "no-debug-data": "React Fiber found, but it carries no source info. This is a production build, or a dev build without JSX source/stack support. Run the dev server (e.g. `vite`, `next dev`, `react-scripts start`) to see files.",
          "stack-unparsed": "React debug stacks were found but no project file could be parsed from them (all frames were library code or an unknown URL format).",
          "library-only": "React debug info was found, but every source was inside node_modules."
        })[details.status] || "No React source file was detected.")}</div>`;
      const props = Object.entries(details.props).map(([name, value]) => `<span class="prop-chip"><b>${escapeHtml(name)}</b> ${escapeHtml(value)}</span>`).join("");
      const testId = details.testId ? `<span class="prop-chip"><b>data-testid</b> ${escapeHtml(details.testId)}</span>` : "";
      return `<div class="react-source"><div class="source-title">React call tree <span>caller → selected element</span></div>${files}${props || testId ? `<div class="props-peek">${props}${testId}</div>` : ""}</div>`;
    };

    const attachSourceCopyHandlers = () => {
      bodyEl.querySelectorAll("[data-copy-source]").forEach((button) => {
        button.addEventListener("click", () => copyText(button.dataset.copySource, "Source path copied!"));
      });
    };

    const renderFileTree = (el, isPinned) => {
      cssBoxObserver?.disconnect();
      cssBoxObserver = null;
      const details = getReactDetails(el);
      bodyEl.innerHTML = `
        <div class="file-tree-view">
          <div class="file-tree-toolbar">
            <button id="act-back-inspect" class="btn-secondary">← Inspect</button>
            <span>${details.componentName ? escapeHtml(details.componentName) : "File tree"}</span>
          </div>
          ${sourceMarkup(details, true)}
          ${isPinned ? `<div class="sub-dim">Pinned element</div>` : ""}
        </div>
      `;
      shadow.getElementById("act-back-inspect")?.addEventListener("click", () => {
        viewMode = "inspect";
        renderInspect(el, isPinned);
      });
      attachSourceCopyHandlers();
    };

    const ruleCategory = (property) => {
      if (/^(font|text|letter|word|line-height|white-space|writing-mode)/.test(property)) return "fonts";
      if (/^(display|flex|grid|gap|align|justify|place|order|position|top|right|bottom|left|z-index|overflow|float|clear|box-sizing)/.test(property)) return "layout";
      if (/^(color|background|fill|stroke|opacity|caret-color|accent-color)/.test(property)) return "colors";
      if (/^(margin|padding|gap|width|height|min-|max-|inset)/.test(property)) return "spacing";
      if (/^(border|outline|box-shadow|text-shadow|transform|transition|filter|animation)/.test(property)) return "effects";
      return "other";
    };

    const renderMatchedCssRules = (el, isPinned) => {
      cssBoxObserver?.disconnect();
      cssBoxObserver = null;
      const canLoadRules = Boolean(el && isPinned);
      const result = canLoadRules ? getMatchedCssRules(el) : { rules: [], inaccessibleStylesheets: 0 };
      const states = ["hover", "active", "focus", "focus-visible", "focus-within", "checked", "disabled", "enabled", "required", "optional", "valid", "invalid", "read-only", "read-write", "placeholder-shown", "visited", "selected", "target", "link", "any-link", "open"];
      const stateLabel = (state) => state === "active" ? "Pressed" : state.replace(/-([a-z])/g, (_, char) => char.toUpperCase()).replace(/^./, (char) => char.toUpperCase());
      const rulesMarkup = result.rules.length
        ? result.rules.map((rule) => {
          const categories = Array.from(new Set(rule.declarations.map((declaration) => ruleCategory(declaration.split(":", 1)[0].trim().toLowerCase()))));
          const stateNames = rule.states.length ? rule.states : ["base"];
          const searchText = [rule.selector, ...rule.declarations, rule.inheritedFrom, rule.source, ...rule.conditions, ...rule.states].join(" ").toLowerCase();
          const statesMarkup = rule.states.map((state) => `<span class="rule-chip">${stateLabel(state)}</span>`).join("");
          const effect = rule.declarations.length ? String(rule.effective) : "empty";
          const effectLabel = effect === "true" ? "Effective" : effect === "false" ? "Not affecting" : "Empty rule";
          const metadata = [rule.inheritedFrom ? `Inherited from ${rule.inheritedFrom}` : "Selected element", rule.source, ...rule.conditions].filter(Boolean);
          return `<article class="matched-rule" data-effective="${effect}" data-category="${categories.join(" ")}" data-states="${stateNames.join(" ")}" data-search="${escapeHtml(searchText)}">
            <div class="matched-rule-header"><code>${escapeHtml(rule.selector)}</code><span class="rule-effect ${effect}">${effectLabel}</span></div>
            <div class="matched-rule-origin" title="${escapeHtml(metadata.join(" · "))}">${escapeHtml(metadata.join(" · "))}</div>
            ${statesMarkup || rule.inactiveState ? `<div class="matched-rule-states">${statesMarkup}${rule.inactiveState ? `<span class="rule-chip inactive">Inactive state</span>` : ""}</div>` : ""}
            <pre class="matched-code"><code>${highlightCss(matchedRuleSnippet(rule), el)}</code></pre>
          </article>`;
        }).join("")
        : `<div class="source-empty">${canLoadRules ? "No matching rules were found in accessible stylesheets." : "Pin an element to load and filter its matched CSS rules."}</div>`;

      bodyEl.innerHTML = `<div class="matched-view">
        <div class="file-tree-toolbar"><button id="act-back-inspect" class="btn-secondary">← Inspect</button><span>${el ? escapeHtml(getSelector(el)) : "Matched CSS Rules"}${isPinned ? " · pinned" : ""}</span></div>
        ${canLoadRules ? `<div class="matched-filters">
          <input id="matched-search" type="search" placeholder="Search selectors, properties, values…" aria-label="Search matched CSS rules">
          <div class="matched-filter-row">
            <label>Impact<select id="matched-impact"><option value="all">All rules</option><option value="true">Effective</option><option value="false">Not affecting</option></select></label>
            <details class="category-filter"><summary>Categories <span>(select any)</span></summary><div class="category-options">${[["fonts", "Fonts & text"], ["layout", "Layout"], ["colors", "Colors"], ["spacing", "Spacing & sizing"], ["effects", "Borders & effects"], ["other", "Other"]].map(([value, label]) => `<label><input type="checkbox" value="${value}">${label}</label>`).join("")}</div></details>
          </div>
          <details class="state-filter"><summary>States <span>(select any)</span></summary><div class="state-options"><label><input type="checkbox" value="base">Base</label>${states.map((state) => `<label><input type="checkbox" value="${state}">${stateLabel(state)}</label>`).join("")}</div></details>
          <div class="matched-result-count" id="matched-result-count"></div>
        </div>
        <div class="matched-rules-note">Effective status is estimated from active matches, importance, specificity, and source order.</div>
        <div class="matched-rules" id="matched-rules">${rulesMarkup}</div>
        ${result.inaccessibleStylesheets ? `<div class="source-empty">${result.inaccessibleStylesheets} stylesheet(s) are inaccessible to this extension.</div>` : ""}` : `<div class="source-empty">${el ? "Pin this element to load its CSS rules and filters." : "Inspect or pin an element first to see its matched CSS rules."}</div>`}
      </div>`;

      shadow.getElementById("act-back-inspect")?.addEventListener("click", () => {
        viewMode = "inspect";
        renderInspect(el, isPinned);
      });
      bodyEl.querySelectorAll("[data-copy-css-line]").forEach((button) => button.addEventListener("click", () => {
        copyText(button.dataset.copyCssLine, "CSS line copied!");
      }));

      const search = shadow.getElementById("matched-search");
      const impact = shadow.getElementById("matched-impact");
      const cards = [...bodyEl.querySelectorAll(".matched-rule")];
      const count = shadow.getElementById("matched-result-count");
      const stateInputs = [...bodyEl.querySelectorAll(".state-options input")];
      const categoryInputs = [...bodyEl.querySelectorAll(".category-options input")];
      const clearHighlights = (root) => root.querySelectorAll("mark.search-hit").forEach((mark) => {
        const parent = mark.parentNode;
        mark.replaceWith(document.createTextNode(mark.textContent));
        parent?.normalize();
      });
      const highlightMatches = (root, query) => {
        if (!query) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (node.parentElement?.closest(".css-line-copy, mark.search-hit")) continue;
          if (node.nodeValue.toLowerCase().includes(query)) textNodes.push(node);
        }
        const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const matcher = new RegExp(escaped, "gi");
        textNodes.forEach((node) => {
          const fragment = document.createDocumentFragment();
          let last = 0;
          for (const match of node.nodeValue.matchAll(matcher)) {
            fragment.append(document.createTextNode(node.nodeValue.slice(last, match.index)));
            const mark = document.createElement("mark");
            mark.className = "search-hit";
            mark.textContent = match[0];
            fragment.append(mark);
            last = match.index + match[0].length;
          }
          fragment.append(document.createTextNode(node.nodeValue.slice(last)));
          node.replaceWith(fragment);
        });
      };
      const applyFilters = () => {
        const query = search.value.trim().toLowerCase();
        const selectedStates = stateInputs.filter((input) => input.checked).map((input) => input.value);
        const selectedCategories = categoryInputs.filter((input) => input.checked).map((input) => input.value);
        let visible = 0;
        cards.forEach((card) => {
          const cardStates = card.dataset.states.split(" ");
          const cardCategories = card.dataset.category.split(" ");
          const matches = (!query || card.dataset.search.includes(query))
            && (impact.value === "all" || card.dataset.effective === impact.value)
            && (!selectedCategories.length || selectedCategories.some((category) => cardCategories.includes(category)))
            && (!selectedStates.length || selectedStates.some((state) => cardStates.includes(state)));
          card.hidden = !matches;
          clearHighlights(card);
          if (matches) {
            visible++;
            highlightMatches(card, query);
          }
        });
        categoryInputs.forEach((input) => input.closest("label")?.classList.toggle("selected", input.checked));
        count.textContent = `${visible} of ${cards.length} rules`;
      };
      if (search && impact && count) {
        [search, impact, ...stateInputs, ...categoryInputs].forEach((control) => control.addEventListener("input", applyFilters));
        applyFilters();
      }
    };

    const showToast = (msg) => {
      toastEl.textContent = msg;
      toastEl.style.display = "block";
      clearTimeout(showToast._t);
      showToast._t = setTimeout(() => {
        toastEl.style.display = "none";
      }, 1600);
    };

    const copyText = (text, label = "Copied!") => {
      navigator.clipboard?.writeText(text);
      showToast(label);
    };

    // Drag-to-move header
    let dragging = false, offsetX = 0, offsetY = 0;
    topbar.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) return;
      dragging = true;
      const rect = panel.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      panel.style.right = "auto";
      panel.style.left = `${rect.left}px`;
      panel.style.top = `${rect.top}px`;
    });

    const onDragMove = (e) => {
      if (!dragging) return;
      const x = Math.max(8, Math.min(window.innerWidth - panel.offsetWidth - 8, e.clientX - offsetX));
      const y = Math.max(8, Math.min(window.innerHeight - 60, e.clientY - offsetY));
      panel.style.left = `${x}px`;
      panel.style.top = `${y}px`;
    };
    const onDragUp = () => { dragging = false; };
    window.addEventListener("mousemove", onDragMove, true);
    window.addEventListener("mouseup", onDragUp, true);

    // Resizable panel: edges (w / e / s) and corners (sw / se). Size persists via storage.local.
    const MIN_W = 300, MAX_W = 720, MIN_H = 260;
    const store = (typeof browser !== "undefined" && browser.storage && browser.storage.local) || null;
    const saveSize = () => {
      if (!store) return;
      store.set({ zenspectSize: { w: panel.offsetWidth, h: panel.style.height ? panel.offsetHeight : null } }).catch(() => {});
    };
    const applySize = (size) => {
      if (!size) return;
      panel.style.width = `${Math.min(MAX_W, Math.max(MIN_W, size.w))}px`;
      if (size.h) panel.style.height = `${Math.min(window.innerHeight - 32, Math.max(MIN_H, size.h))}px`;
    };
    store?.get("zenspectSize").then((res) => applySize(res.zenspectSize)).catch(() => {});

    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    shadow.querySelectorAll(".rz").forEach((handle) => {
      handle.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        handle.setPointerCapture(e.pointerId);
        const dir = handle.dataset.dir;
        const start = panel.getBoundingClientRect();
        const sx = e.clientX, sy = e.clientY;
        // Switch to explicit left/top so any edge can move independently of docking.
        Object.assign(panel.style, {
          right: "auto", left: `${start.left}px`, top: `${start.top}px`,
          width: `${start.width}px`, height: `${start.height}px`, maxHeight: "none"
        });
        panel.classList.add("resizing");

        const onMove = (ev) => {
          const dx = ev.clientX - sx, dy = ev.clientY - sy;
          let { left, width, height } = { left: start.left, width: start.width, height: start.height };
          if (dir.includes("e")) width = clamp(start.width + dx, MIN_W, Math.min(MAX_W, window.innerWidth - start.left - 8));
          if (dir.includes("w")) {
            width = clamp(start.width - dx, MIN_W, Math.min(MAX_W, start.right - 8));
            left = start.right - width;
          }
          if (dir.includes("s")) height = clamp(start.height + dy, MIN_H, window.innerHeight - start.top - 8);
          Object.assign(panel.style, { left: `${left}px`, width: `${width}px`, height: `${height}px` });
        };
        const onUp = (ev) => {
          handle.releasePointerCapture?.(ev.pointerId);
          handle.removeEventListener("pointermove", onMove);
          handle.removeEventListener("pointerup", onUp);
          handle.removeEventListener("pointercancel", onUp);
          panel.classList.remove("resizing");
          saveSize();
        };
        handle.addEventListener("pointermove", onMove);
        handle.addEventListener("pointerup", onUp);
        handle.addEventListener("pointercancel", onUp);
      });
      handle.addEventListener("dblclick", () => {
        panel.style.width = "";
        panel.style.height = "";
        panel.style.maxHeight = "";
        store?.remove("zenspectSize").catch(() => {});
        showToast("Panel size reset");
      });
    });

    const renderInspect = (el, isPinned) => {
      cssBoxObserver?.disconnect();
      cssBoxObserver = null;
      if (!el) {
        bodyEl.innerHTML = `<div class="empty-state">Hover over any element to inspect its styles.<br/>Click an element to pin it.</div>`;
        return;
      }
      if (viewMode === "files") {
        renderFileTree(el, isPinned);
        return;
      }
      if (viewMode === "rules") {
        renderMatchedCssRules(el, isPinned);
        return;
      }

      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const selector = getSelector(el);
      const reactDetails = getReactDetails(el);
      const reactName = reactDetails.componentName || getReactComponent(el);
      const fontPrimary = cs.fontFamily.split(",")[0].replace(/['"]/g, "");
      const fontFallback = cs.fontFamily.split(",").slice(1).join(",").trim();
      const colorHex = rgbToHex(cs.color);
      const bgHex = rgbToHex(cs.backgroundColor);
      const contrast = getContrast(cs.color, el);

      const mt = fmtPx(num(cs.marginTop)), mr = fmtPx(num(cs.marginRight)), mb = fmtPx(num(cs.marginBottom)), ml = fmtPx(num(cs.marginLeft));
      const bt = fmtPx(num(cs.borderTopWidth)), br = fmtPx(num(cs.borderRightWidth)), bb = fmtPx(num(cs.borderBottomWidth)), bl = fmtPx(num(cs.borderLeftWidth));
      const pt = fmtPx(num(cs.paddingTop)), pr = fmtPx(num(cs.paddingRight)), pb = fmtPx(num(cs.paddingBottom)), pl = fmtPx(num(cs.paddingLeft));

      const cw = fmtPx(Math.max(0, r.width - num(cs.borderLeftWidth) - num(cs.borderRightWidth) - num(cs.paddingLeft) - num(cs.paddingRight)));
      const ch = fmtPx(Math.max(0, r.height - num(cs.borderTopWidth) - num(cs.borderBottomWidth) - num(cs.paddingTop) - num(cs.paddingBottom)));

      const changes = getChanges(el);
      const cssBlock = buildCssSnippet(el, r, cs, Array.from(changes.keys()));
      const canParent = el.parentElement && el.parentElement !== document.documentElement;
      const isFlexLayout = cs.display === "flex" || cs.display === "inline-flex";
      const isGridLayout = cs.display === "grid" || cs.display === "inline-grid";
      const layoutProperties = isFlexLayout
        ? ["gap", "row-gap", "column-gap", "flex-direction", "flex-wrap", "justify-content", "align-items"]
        : isGridLayout
          ? ["gap", "row-gap", "column-gap", "grid-template-columns", "grid-template-rows", "grid-auto-flow", "justify-items", "align-items", "justify-content", "align-content"]
          : [];
      const layoutMode = isFlexLayout ? "Flex" : isGridLayout ? "Grid" : "No flex or grid layout";
      const layoutMarkup = layoutProperties.length
        ? `<div class="layout-fields">${layoutProperties.map((property) => `<label class="layout-field"><span>${escapeHtml(property)}</span><input data-layout-property="${property}" value="${escapeHtml(cs.getPropertyValue(property))}" spellcheck="false" aria-label="${escapeHtml(property)}"></label>`).join("")}</div>`
        : `<div class="source-empty">Set display to flex or grid to inspect and edit its layout properties.</div>`;
      const displayOptions = ["block", "inline", "flex", "inline-flex", "grid", "inline-grid"];
      if (!displayOptions.includes(cs.display)) displayOptions.push(cs.display);
      const displayMarkup = displayOptions.map((value) => `<option value="${value}" ${value === cs.display ? "selected" : ""}>${value}</option>`).join("");
      const boxValue = (property, value) => `<span class="bm-value" data-css-edit="${property}" title="Click to edit">${value}px</span>`;

      bodyEl.innerHTML = `
        <div>
          <div class="selector-title">${selector}</div>
          <div class="sub-dim">
            <span>${fmtPx(r.width)} × ${fmtPx(r.height)} px</span>
            ${isPinned ? `<span class="pin-chip">Pinned</span>` : ""}
          </div>
          ${reactName ? `<div class="react-pill">⚛ ${escapeHtml(reactName)}</div>` : ""}
          <div class="action-row">
            <button id="act-copy-css" class="btn-primary">Copy CSS</button>
            <button id="act-parent" class="btn-secondary" ${!canParent ? "disabled" : ""}>↑ Parent</button>
            <button id="act-file-tree" class="btn-secondary">File Tree</button>
            <button id="act-matched-css" class="btn-secondary">CSS Rules</button>
            ${isPinned ? `<button id="act-unpin" class="btn-secondary">Unpin</button>` : ""}
          </div>
        </div>

        ${section("typography", "Typography", `
          <div class="specimen-row">
            <div class="specimen" style="font-family:${escapeHtml(cs.fontFamily)};font-weight:${escapeHtml(cs.fontWeight)};color:${escapeHtml(cs.color)}">Aa</div>
            <div class="specimen-meta">
              <strong>${escapeHtml(fontPrimary)}</strong>
              <span>${cs.fontSize} / ${cs.lineHeight} · ${cs.fontWeight}</span>
            </div>
          </div>
          <div class="kv-grid">
            <div class="kv-k">Fallbacks</div>
            <div class="kv-v"><span class="muted-sm">${escapeHtml(fontFallback) || "—"}</span></div>
            <div class="kv-k">Color</div>
            <div class="kv-v copyable" data-copy="${colorHex}" title="Click to copy"><span class="swatch" style="background:${cs.color}"></span><code>${colorHex}</code></div>
            <div class="kv-k">Contrast</div>
            <div class="kv-v contrast-cell">
              <span>${contrast.ratio}:1 <span class="badge-aa ${contrast.level === "Low" ? "badge-fail" : ""}">${contrast.level}</span></span>
              <div class="meter" title="AA = 4.5, AAA = 7"><i class="${contrast.level === "Low" ? "bad" : ""}" style="width:${Math.min(100, (Number(contrast.ratio) / 10) * 100)}%"></i><b style="left:45%"></b><b style="left:70%"></b></div>
            </div>
          </div>`)}

        ${section("colors", "Colors", `
          <div class="kv-grid">
            <div class="kv-k">Background</div>
            <div class="kv-v copyable" data-copy="${bgHex}" title="Click to copy"><span class="swatch" style="background:${cs.backgroundColor}"></span><code>${bgHex}</code></div>
          </div>`)}

        ${section("box", "Box Model", `
          <div class="bm-diagram">
          <div class="bm-margin" data-box-zone="margin">
            <span class="bm-label">margin</span>
            <div>${boxValue("margin-top", mt)}</div>
            <div class="bm-mid">
              ${boxValue("margin-left", ml)}
              <div class="bm-border" data-box-zone="border" style="flex:1">
                <span class="bm-label">border</span>
                <div>${boxValue("border-top-width", bt)}</div>
                <div class="bm-mid">
                  ${boxValue("border-left-width", bl)}
                  <div class="bm-padding" data-box-zone="padding" style="flex:1">
                    <span class="bm-label">padding</span>
                    <div>${boxValue("padding-top", pt)}</div>
                    <div class="bm-mid">
                      ${boxValue("padding-left", pl)}
                      <div class="bm-content" data-box-zone="content" style="flex:1">${boxValue("width", cw)} × ${boxValue("height", ch)}</div>
                      ${boxValue("padding-right", pr)}
                    </div>
                    <div>${boxValue("padding-bottom", pb)}</div>
                  </div>
                  ${boxValue("border-right-width", br)}
                </div>
                <div>${boxValue("border-bottom-width", bb)}</div>
              </div>
              ${boxValue("margin-right", mr)}
            </div>
            <div>${boxValue("margin-bottom", mb)}</div>
          </div>
          </div>
          <div class="kv-grid" style="margin-top:8px;">
            <div class="kv-k">Margin</div><div class="kv-v">${mt} ${mr} ${mb} ${ml}</div>
            <div class="kv-k">Padding</div><div class="kv-v">${pt} ${pr} ${pb} ${pl}</div>
            <div class="kv-k">Radius</div><div class="kv-v">${cs.borderRadius}</div>
            ${cs.boxShadow !== "none" ? `<div class="kv-k">Shadow</div><div class="kv-v" style="font-size:10.5px;word-break:break-all;">${cs.boxShadow}</div>` : ""}
          </div>`)}

        ${section("layout", "Layout", `
          <div class="layout-toolbar"><span class="layout-kind">${layoutMode}</span><label>display<select id="layout-display">${displayMarkup}</select></label></div>
          ${layoutMarkup}`)}

        ${section("css", "CSS", `
          <div class="css-panel-toolbar"><span>Quick snapshot · selected values</span><button id="act-copy-css-panel" title="Copy complete CSS snapshot">Copy CSS</button></div>
          <pre class="code-box" style="height:${cssBoxHeight}px" title="Drag the lower-right corner to resize"><code>${highlightCss(cssBlock, el)}</code></pre>
          <div class="css-edit-actions">
            <button id="act-copy-changes" ${changes.size ? "" : "disabled"}>Copy Changes</button>
            <button id="act-reset-css" ${changes.size ? "" : "disabled"}>Reset</button>
          </div>`)}
        ${section("new-rule", "Add CSS rule", `
          <div class="new-rule-form">
            <label class="new-rule-field">Property<input id="new-css-property" type="text" placeholder="e.g. border-color" autocomplete="off" spellcheck="false"></label>
            <label class="new-rule-field">Value<input id="new-css-value" type="text" placeholder="e.g. #1a73e8" autocomplete="off" spellcheck="false"></label>
            <div class="new-rule-actions"><button id="act-add-css-rule" class="btn-secondary">Add rule</button><span id="new-css-error" class="new-rule-error" role="status"></span></div>
          </div>`)}
      `;

      const cssBox = bodyEl.querySelector(".code-box");
      if (cssBox && typeof ResizeObserver !== "undefined") {
        cssBoxObserver = new ResizeObserver(() => { cssBoxHeight = cssBox.offsetHeight; });
        cssBoxObserver.observe(cssBox);
      }

      bodyEl.querySelectorAll("[data-toggle]").forEach((btn) => btn.addEventListener("click", () => {
        const id = btn.dataset.toggle;
        if (collapsed.has(id)) collapsed.delete(id); else collapsed.add(id);
        btn.closest(".sec").classList.toggle("collapsed", collapsed.has(id));
        btn.setAttribute("aria-expanded", String(!collapsed.has(id)));
      }));
      bodyEl.querySelectorAll("[data-copy]").forEach((node) => node.addEventListener("click", () => copyText(node.dataset.copy, `${node.dataset.copy} copied!`)));

      shadow.getElementById("act-copy-css")?.addEventListener("click", () => copyText(cssBlock, "CSS copied!"));
      shadow.getElementById("act-copy-css-panel")?.addEventListener("click", () => copyText(cssBlock, "CSS copied!"));
      bodyEl.querySelectorAll("[data-copy-css-line]").forEach((button) => button.addEventListener("click", () => {
        copyText(button.dataset.copyCssLine, "CSS line copied!");
      }));
      shadow.getElementById("act-add-css-rule")?.addEventListener("click", () => {
        const property = shadow.getElementById("new-css-property").value.trim();
        const value = shadow.getElementById("new-css-value").value.trim();
        const error = shadow.getElementById("new-css-error");
        const validProperty = /^(?:--[\w-]+|[a-z][a-z-]*)$/i.test(property);
        const validValue = value && (property.startsWith("--") || CSS.supports(property, value));
        if (!validProperty || !validValue) {
          error.textContent = "Enter a valid CSS property and value.";
          return;
        }

        let edit = changes.get(property);
        if (!edit) {
          edit = {
            originalDeclarations: [{
              name: property,
              value: el.style.getPropertyValue(property),
              priority: el.style.getPropertyPriority(property)
            }],
            value
          };
          changes.set(property, edit);
        } else {
          edit.value = value;
        }
        el.style.setProperty(property, value, "important");
        edit.value = el.style.getPropertyValue(property) || value;
        handlers.onStyleChange?.(el);
        renderInspect(el, isPinned);
      });
      shadow.getElementById("act-parent")?.addEventListener("click", () => handlers.onSelectParent());
      shadow.getElementById("act-file-tree")?.addEventListener("click", () => {
        viewMode = "files";
        renderFileTree(el, isPinned);
      });
      shadow.getElementById("act-matched-css")?.addEventListener("click", () => {
        viewMode = "rules";
        renderMatchedCssRules(el, isPinned);
      });
      shadow.getElementById("act-unpin")?.addEventListener("click", () => handlers.onUnpin());

      const copyChangesBtn = shadow.getElementById("act-copy-changes");
      const resetCssBtn = shadow.getElementById("act-reset-css");
      const refreshEditActions = () => {
        copyChangesBtn.disabled = changes.size === 0;
        resetCssBtn.disabled = changes.size === 0;
      };
      const applyLayoutChange = (property, value, control) => {
        if (!value || !CSS.supports(property, value)) {
          control.classList.add("invalid");
          return;
        }
        control.classList.remove("invalid");
        let edit = changes.get(property);
        if (!edit) {
          edit = {
            originalDeclarations: [{
              name: property,
              value: el.style.getPropertyValue(property),
              priority: el.style.getPropertyPriority(property)
            }],
            value
          };
          changes.set(property, edit);
        } else {
          edit.value = value;
        }
        el.style.setProperty(property, value, "important");
        edit.value = el.style.getPropertyValue(property) || value;
        handlers.onStyleChange?.(el);
        renderInspect(el, isPinned);
      };
      shadow.getElementById("layout-display")?.addEventListener("change", (event) => {
        applyLayoutChange("display", event.currentTarget.value, event.currentTarget);
      });
      bodyEl.querySelectorAll("[data-layout-property]").forEach((input) => input.addEventListener("change", () => {
        applyLayoutChange(input.dataset.layoutProperty, input.value.trim(), input);
      }));

      const boxDiagram = bodyEl.querySelector(".bm-diagram");
      boxDiagram?.addEventListener("pointerover", (event) => {
        const zone = event.target.closest("[data-box-zone]")?.dataset.boxZone;
        if (zone) handlers.onBoxModelHover?.(el, zone);
      });
      boxDiagram?.addEventListener("pointerout", (event) => {
        const next = event.relatedTarget?.closest?.("[data-box-zone]");
        handlers.onBoxModelHover?.(el, next?.dataset.boxZone || null);
      });
      const applyEdit = (input) => {
        const property = input.dataset.editProperty;
        const value = input.value.trim();
        if (!value || !CSS.supports(property, value)) {
          input.classList.add("invalid");
          return;
        }
        input.classList.remove("invalid");
        let edit = changes.get(property);
        if (!edit) {
          const inlineProperties = property === "padding" || property === "margin"
            ? ["top", "right", "bottom", "left"].map((side) => `${property}-${side}`)
            : [property];
          edit = {
            originalDeclarations: inlineProperties.map((name) => ({
              name,
              value: el.style.getPropertyValue(name),
              priority: el.style.getPropertyPriority(name)
            })),
            value
          };
          changes.set(property, edit);
        } else {
          edit.value = value;
        }
        el.style.setProperty(property, value, "important");
        edit.value = el.style.getPropertyValue(property) || value;
        refreshEditActions();
        handlers.onStyleChange?.(el);
      };

      bodyEl.querySelectorAll("[data-css-edit]").forEach((valueEl) => {
        valueEl.addEventListener("click", () => {
          if (valueEl.querySelector("input")) return;
          const input = document.createElement("input");
          input.type = "text";
          input.className = "css-editor";
          input.value = valueEl.textContent.trim();
          input.dataset.editProperty = valueEl.dataset.cssEdit;
          valueEl.replaceWith(input);
          input.addEventListener("input", () => applyEdit(input));
          input.addEventListener("keydown", (event) => {
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              const match = input.value.match(/^(\s*)(-?(?:\d+\.?\d*|\.\d+))([a-z%]*)(.*)$/i);
              if (!match) return;
              event.preventDefault();
              const direction = event.key === "ArrowUp" ? 1 : -1;
              const amount = Number(match[2]) + direction * (event.shiftKey ? 10 : 1);
              input.value = `${match[1]}${amount}${match[3]}${match[4]}`;
              input.dispatchEvent(new Event("input", { bubbles: true }));
            } else if (event.key === "Enter") {
              input.blur();
            }
          });
          input.addEventListener("blur", () => {
            renderInspect(el, isPinned);
          });
          input.focus();
          input.select();
        });
      });

      [copyChangesBtn, resetCssBtn].forEach((button) => button.addEventListener("mousedown", (event) => event.preventDefault()));
      copyChangesBtn.addEventListener("click", () => {
        const diff = Array.from(changes, ([property, edit]) => `  ${property}: ${edit.value} !important;`).join("\n");
        if (diff) copyText(`${selector} {\n${diff}\n}`, "CSS changes copied!");
      });
      resetCssBtn.addEventListener("click", () => {
        for (const [property, edit] of changes) {
          for (const declaration of edit.originalDeclarations) {
            if (declaration.value) el.style.setProperty(declaration.name, declaration.value, declaration.priority);
            else el.style.removeProperty(declaration.name);
          }
        }
        changes.clear();
        handlers.onStyleChange?.(el);
        renderInspect(el, isPinned);
      });
    };

    const setStatus = (msg) => { statusTxt.textContent = msg; };

    const cleanup = () => {
      cssBoxObserver?.disconnect();
      window.removeEventListener("mousemove", onDragMove, true);
      window.removeEventListener("mouseup", onDragUp, true);
    };

    return { panel, renderInspect, setStatus, showToast, cleanup };
  };
})();
