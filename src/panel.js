(() => {
  window.__ZenSpect = window.__ZenSpect || {};

  window.__ZenSpect.createPanel = (shadow, handlers) => {
    const { num, fmtPx, rgbToHex, getContrast, getSelector, getUniqueSelector, getReactComponent, getReactDetails, buildCssSnippet, getMatchedCssRules, highlightCss, getCssValueSuggestions, getPageAudit, getSourceFileContent, normalizePinnedOutlineSettings } =
      window.__ZenSpect.utils;

    const panel = shadow.getElementById("panel");
    const topbar = shadow.getElementById("topbar");
    const bodyEl = shadow.getElementById("body");
    const statusTxt = shadow.getElementById("status-txt");
    const toastEl = shadow.getElementById("toast");
    const editHistory = new WeakMap();
    const ruleEditHistory = new WeakMap();
    let viewMode = "inspect";
    let fileTreeElement = null;
    let cssBoxHeight = 200;
    let cssBoxObserver = null;
    let lastInspect = { el: null, isPinned: false };
    let forcedPseudoStates = new Set();
    const SAVED_OVERRIDES_KEY = "zenspectSavedOverrides";
    const createMarkupSanitizer = () => new Sanitizer({
          elements: [
            "a", "article", "b", "br", "button", "code", "details", "div", "h3", "header", "i", "img",
            "input", "label", "li", "option", "output", "pre", "section", "select", "small", "span",
            "strong", "style", "summary", "ul",
            { name: "svg", namespace: "http://www.w3.org/2000/svg", attributes: ["viewBox", "aria-hidden"] },
            { name: "path", namespace: "http://www.w3.org/2000/svg", attributes: ["d"] },
            { name: "circle", namespace: "http://www.w3.org/2000/svg", attributes: ["cx", "cy", "r"] },
            { name: "rect", namespace: "http://www.w3.org/2000/svg", attributes: ["x", "y", "width", "height", "rx"] }
          ],
          attributes: [
            "alt", "aria-atomic", "aria-expanded", "aria-hidden", "aria-label", "aria-live", "aria-pressed",
            "autocomplete", "charset", "checked", "class", "disabled", "height", "href", "id", "loading",
            "max", "min", "name", "placeholder", "referrerpolicy", "rel", "role", "selected", "spellcheck",
            "src", "step", "style", "tabindex", "target", "title", "type", "value", "width",
            "data-animation-action", "data-animation-index", "data-animation-rate", "data-asset-dimensions-index",
            "data-asset-preview-index", "data-audit-copy", "data-audit-index", "data-box-zone", "data-category",
            "data-copy", "data-copy-audit-url", "data-copy-source", "data-copy-svg-index", "data-css-edit", "data-dir",
            "data-effective", "data-font-family", "data-ineffective-index", "data-layout-property", "data-rule-card-index",
            "data-search", "data-sec", "data-source-index", "data-states", "data-svg-preview", "data-theme", "data-toggle"
          ]
        });
    const markupSanitizer = createMarkupSanitizer();
    const setMarkup = (target, markup) => target.setHTML(markup, { sanitizer: markupSanitizer });
    const renderSettings = async () => {
      viewMode = "settings";
      const store = (typeof browser !== "undefined" && browser.storage && browser.storage.local) || null;
      const settings = await store?.get(["zenspectFontSize", "zenspectOverlayOpacity", "zenspectPinnedOutline"]).catch(() => ({})) || {};
      const size = Number(settings.zenspectFontSize) || 12.5;
      const opacity = Number(settings.zenspectOverlayOpacity) || 0.08;
      const pinnedOutline = normalizePinnedOutlineSettings(settings.zenspectPinnedOutline);
      setMarkup(bodyEl, `<div class="settings-view">
        <div class="file-tree-toolbar"><button id="settings-back" class="btn-secondary">← Inspect</button><span>Settings</span></div>
        <label class="settings-field"><span>Interface font size</span><select id="settings-font-size">
          ${[[11, "Small"], [12.5, "Default"], [14, "Large"], [16, "Extra large"]].map(([value, label]) => `<option value="${value}" ${size === value ? "selected" : ""}>${label}</option>`).join("")}
        </select></label>
        <label class="settings-field"><span>Hover overlay opacity <output id="settings-opacity-value">${Math.round(opacity * 100)}%</output></span><input id="settings-opacity" type="range" min="0.02" max="0.18" step="0.01" value="${opacity}"></label>
        <div class="settings-outline-group">
          <div class="settings-field"><span>Pinned element outline</span></div>
          <label class="settings-check"><input id="settings-outline-enabled" type="checkbox" ${pinnedOutline.enabled ? "checked" : ""}><span>Show outline</span></label>
          <label class="settings-field"><span>Color</span><input id="settings-outline-color" type="color" value="${pinnedOutline.color}"></label>
          <label class="settings-field"><span>Thickness <output id="settings-outline-thickness-value">${fmtPx(pinnedOutline.thickness)}px</output></span><input id="settings-outline-thickness" type="range" min="0.5" max="8" step="0.5" value="${pinnedOutline.thickness}"></label>
          <label class="settings-field"><span>Opacity <output id="settings-outline-opacity-value">${pinnedOutline.opacity}%</output></span><input id="settings-outline-opacity" type="range" min="0" max="100" step="1" value="${pinnedOutline.opacity}"></label>
        </div>
        <div class="settings-field"><span>Toggle shortcut</span><button id="settings-shortcut" class="btn-secondary">Customize in browser settings</button></div>
        <div class="source-empty">Shortcut: Alt+Shift+Z by default. Change it in Firefox’s extension shortcut settings.</div>
      </div>`);
      bodyEl.querySelector("#settings-back")?.addEventListener("click", () => { viewMode = "inspect"; renderInspect(lastInspect.el, lastInspect.isPinned); });
      bodyEl.querySelector("#settings-font-size")?.addEventListener("change", async (event) => {
        const value = Number(event.target.value);
        panel.style.fontSize = `${value}px`;
        await store?.set({ zenspectFontSize: value });
      });
      bodyEl.querySelector("#settings-opacity")?.addEventListener("input", async (event) => {
        const value = Number(event.target.value);
        shadow.host.style.setProperty("--box-opacity", value);
        bodyEl.querySelector("#settings-opacity-value").textContent = `${Math.round(value * 100)}%`;
        await store?.set({ zenspectOverlayOpacity: value });
      });
      const outlineControls = [
        bodyEl.querySelector("#settings-outline-enabled"),
        bodyEl.querySelector("#settings-outline-color"),
        bodyEl.querySelector("#settings-outline-thickness"),
        bodyEl.querySelector("#settings-outline-opacity")
      ].filter(Boolean);
      const updatePinnedOutline = async (persist) => {
        const current = normalizePinnedOutlineSettings({
          enabled: bodyEl.querySelector("#settings-outline-enabled").checked,
          color: bodyEl.querySelector("#settings-outline-color").value,
          thickness: bodyEl.querySelector("#settings-outline-thickness").value,
          opacity: bodyEl.querySelector("#settings-outline-opacity").value
        });
        bodyEl.querySelector("#settings-outline-thickness-value").textContent = `${fmtPx(current.thickness)}px`;
        bodyEl.querySelector("#settings-outline-opacity-value").textContent = `${current.opacity}%`;
        handlers.onPinnedOutlineChange?.(current);
        if (persist) await store?.set({ zenspectPinnedOutline: current });
      };
      outlineControls.forEach((control) => {
        control.addEventListener("input", () => updatePinnedOutline(false));
        control.addEventListener("change", () => updatePinnedOutline(true));
      });
      bodyEl.querySelector("#settings-shortcut")?.addEventListener("click", async () => {
        try { await browser.commands.openShortcutSettings(); }
        catch { showToast("Open about:addons → Manage Extension Shortcuts"); }
      });
    };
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

    const getRuleChanges = (el) => {
      let changes = ruleEditHistory.get(el);
      if (!changes) {
        changes = new Map();
        ruleEditHistory.set(el, changes);
      }
      return changes;
    };

    const sourceMarkup = (details, alwaysShow = false) => {
      if (!alwaysShow && !details.sources.length && !details.testId && !Object.keys(details.props).length) return "";
      const renderSourceNode = (sources, index = 0) => {
        const source = sources[index];
        const sourceIndex = details.sources.indexOf(source);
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
            <button class="source-preview-trigger" data-source-index="${sourceIndex}" title="Preview this source file">Preview</button>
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

    const renderStateView = (el, isPinned) => {
      const states = ["hover", "active", "focus", "focus-visible", "focus-within", "checked", "disabled", "enabled", "required", "valid", "invalid"];
      if (!isPinned && forcedPseudoStates.size) {
        forcedPseudoStates.clear();
        handlers.onForcedStatesChange?.(el, []);
      }
      setMarkup(bodyEl, `<div class="audit-view"><div class="file-tree-toolbar"><button id="act-back-inspect" class="btn-secondary">← Inspect</button><span>Force element states</span></div><div class="audit-summary">Emulates common pseudo states by replaying accessible CSS rules. Some browser-native states may not be fully reproducible.</div>${isPinned ? `<div class="forced-state-list">${states.map((state) => `<label><input type="checkbox" value="${state}" ${forcedPseudoStates.has(state) ? "checked" : ""}>:${state}</label>`).join("")}</div><button id="act-clear-states" class="btn-secondary">Clear forced states</button>` : `<div class="source-empty">Pin an element first to preview its pseudo states.</div>`}</div>`);
      shadow.getElementById("act-back-inspect")?.addEventListener("click", () => { viewMode = "inspect"; renderInspect(el, isPinned); });
      bodyEl.querySelectorAll(".forced-state-list input").forEach((input) => input.addEventListener("change", () => {
        if (input.checked) forcedPseudoStates.add(input.value); else forcedPseudoStates.delete(input.value);
        handlers.onForcedStatesChange?.(el, [...forcedPseudoStates]);
      }));
      shadow.getElementById("act-clear-states")?.addEventListener("click", () => {
        forcedPseudoStates.clear();
        handlers.onForcedStatesChange?.(el, []);
        renderStateView(el, isPinned);
      });
    };

    const renderChangesView = (el, isPinned) => {
      const inline = getChanges(el);
      const matched = getRuleChanges(el);
      const entries = [
        ...[...inline].map(([property, edit]) => ({ property, value: edit.value, source: "Inline preview" })),
        ...[...matched.values()].map((edit) => ({ property: edit.property, value: edit.value, source: edit.fallback ? "Inline override" : edit.selector }))
      ];
      const scope = `${location.origin}${location.pathname}`;
      setMarkup(bodyEl, `<div class="audit-view"><div class="file-tree-toolbar"><button id="act-back-inspect" class="btn-secondary">← Inspect</button><span>Changes</span></div><div class="audit-summary">Temporary CSS edits for ${escapeHtml(el ? getSelector(el) : "the selected element")}.</div><div class="override-scope">Saved overrides apply to <code>${escapeHtml(scope)}</code> on future visits and stay in this browser.</div>${entries.length ? `<div class="change-list">${entries.map((entry) => `<div class="change-entry"><code>${escapeHtml(entry.property)}: ${escapeHtml(entry.value)};</code><small>${escapeHtml(entry.source)}</small></div>`).join("")}</div><div class="audit-actions"><button id="act-save-overrides" class="btn-primary">Save for this page</button><button id="act-reset-all-changes" class="btn-secondary">Reset changes</button><button id="act-remove-saved-overrides" class="btn-secondary">Remove saved overrides</button></div>` : `<div class="source-empty">No CSS edits have been made for this element yet.</div><div class="audit-actions"><button id="act-remove-saved-overrides" class="btn-secondary">Remove saved overrides</button></div>`}</div>`);
      shadow.getElementById("act-back-inspect")?.addEventListener("click", () => { viewMode = "inspect"; renderInspect(el, isPinned); });
      const store = (typeof browser !== "undefined" && browser.storage?.local) || null;
      const selector = el ? getUniqueSelector(el) : "";
      shadow.getElementById("act-save-overrides")?.addEventListener("click", async () => {
        if (!store || !el || !selector) { showToast("Extension storage is unavailable."); return; }
        const styles = {};
        for (const [property, edit] of inline) styles[property] = edit.value;
        for (const edit of matched.values()) styles[edit.property] = edit.value;
        const originalStyles = {};
        for (const property of Object.keys(styles)) {
          const inlineEdit = inline.get(property);
          const ruleEdit = [...matched.values()].find((edit) => edit.property === property);
          const original = inlineEdit?.originalDeclarations?.find((entry) => entry.name === property);
          originalStyles[property] = {
            value: ruleEdit?.fallback ? ruleEdit.fallbackOriginalValue : original?.value ?? el.style.getPropertyValue(property),
            priority: ruleEdit?.fallback ? ruleEdit.fallbackOriginalPriority : original?.priority ?? el.style.getPropertyPriority(property)
          };
        }
        let saved;
        try {
          saved = await store.get(SAVED_OVERRIDES_KEY);
        } catch {
          showToast("Could not read saved overrides. Try again.");
          return;
        }
        const all = saved[SAVED_OVERRIDES_KEY] || {};
        const pageRules = (all[scope] || []).filter((entry) => entry.selector !== selector);
        pageRules.push({ selector, styles, originalStyles });
        all[scope] = pageRules;
        try {
          await store.set({ [SAVED_OVERRIDES_KEY]: all });
          showToast(`Overrides saved for ${location.pathname}.`);
        } catch {
          showToast("Could not save overrides. Try again.");
        }
      });
      shadow.getElementById("act-remove-saved-overrides")?.addEventListener("click", async () => {
        if (!store || !selector) { showToast("Extension storage is unavailable."); return; }
        let saved;
        try {
          saved = await store.get(SAVED_OVERRIDES_KEY);
        } catch {
          showToast("Could not read saved overrides. Try again.");
          return;
        }
        const all = saved[SAVED_OVERRIDES_KEY] || {};
        const entry = (all[scope] || []).find((item) => item.selector === selector);
        for (const [property, original] of Object.entries(entry?.originalStyles || {})) {
          if (original.value) el.style.setProperty(property, original.value, original.priority || "");
          else el.style.removeProperty(property);
        }
        all[scope] = (all[scope] || []).filter((entry) => entry.selector !== selector);
        handlers.onStyleChange?.(el);
        try {
          await store.set({ [SAVED_OVERRIDES_KEY]: all });
          showToast("Saved overrides removed.");
        } catch {
          showToast("Could not remove saved overrides. Try again.");
        }
      });
      shadow.getElementById("act-reset-all-changes")?.addEventListener("click", () => {
        for (const edit of inline.values()) {
          for (const original of edit.originalDeclarations || []) {
            if (original.value) el.style.setProperty(original.name, original.value, original.priority || "");
            else el.style.removeProperty(original.name);
          }
        }
        for (const edit of matched.values()) {
          try { if (edit.originalValue) edit.style.setProperty(edit.property, edit.originalValue, edit.originalPriority || ""); else edit.style.removeProperty(edit.property); } catch (_) { /* read-only rule */ }
          if (edit.fallback) {
            if (edit.fallbackOriginalValue) el.style.setProperty(edit.property, edit.fallbackOriginalValue, edit.fallbackOriginalPriority || "");
            else el.style.removeProperty(edit.property);
          }
        }
        inline.clear(); matched.clear();
        handlers.onStyleChange?.(el);
        renderChangesView(el, isPinned);
      });
    };

    const renderFileTree = (el, isPinned) => {
      fileTreeElement = el;
      cssBoxObserver?.disconnect();
      cssBoxObserver = null;
      const details = getReactDetails(el);
      setMarkup(bodyEl, `
        <div class="file-tree-view">
          <div class="file-tree-toolbar">
            <button id="act-back-inspect" class="btn-secondary">← Inspect</button>
            <span>${details.componentName ? escapeHtml(details.componentName) : "File tree"}</span>
          </div>
          ${sourceMarkup(details, true)}
          <div id="source-preview" class="source-preview-panel"><div class="source-empty">Choose a file in the tree to preview its source.</div></div>
          ${isPinned ? `<div class="sub-dim">Pinned element</div>` : ""}
        </div>
      `);
      shadow.getElementById("act-back-inspect")?.addEventListener("click", () => {
        viewMode = "inspect";
        renderInspect(el, isPinned);
      });
      attachSourceCopyHandlers();
      const preview = shadow.getElementById("source-preview");
      let requestId = 0;
      const showPreview = async (source) => {
        const currentRequest = ++requestId;
        setMarkup(preview, `<div class="source-empty">Loading ${escapeHtml(source.path)}…</div>`);
        const result = await getSourceFileContent(source);
        if (currentRequest !== requestId) return;
        if (!result) {
          setMarkup(preview, `<div class="source-empty">Source text is unavailable for ${escapeHtml(source.path)}. The page did not expose this file or an accessible source map.</div>`);
          return;
        }
        const lines = result.content.split(/\r?\n/);
        const start = Math.max(1, source.line - 2);
        const end = Math.min(lines.length, source.line + 2);
        const excerpt = lines.slice(start - 1, end).map((line, index) => {
          const lineNumber = start + index;
          return `<span class="source-snippet-line${lineNumber === source.line ? " current" : ""}"><span class="source-snippet-number">${lineNumber}</span><code>${escapeHtml(line) || " "}</code></span>`;
        }).join("");
        setMarkup(preview, `<div class="source-preview-heading"><code>${escapeHtml(source.path)}:${source.line}</code><button class="btn-secondary" id="act-view-full-source">View full file</button></div><pre class="source-snippet">${excerpt}</pre>`);
        preview.querySelector("#act-view-full-source")?.addEventListener("click", () => {
          const tab = window.open("about:blank", "_blank");
          if (!tab) { showToast("Allow pop-ups to open the source preview."); return; }
          const fullLines = result.content.split(/\r?\n/).map((line, index) => {
            const lineNumber = index + 1;
            return `<span id="line-${lineNumber}" class="full-source-line${lineNumber === source.line ? " current" : ""}"><span>${lineNumber}</span><code>${escapeHtml(line) || " "}</code></span>`;
          }).join("");
          const sourceTheme = shadow.host.dataset.theme === "black"
            ? { bg: "#1e1e1e", fg: "#d4d4d4", header: "#252526", border: "#3e3e42", muted: "#858585", selection: "#264f78" }
            : { bg: "#ffffff", fg: "#333333", header: "#f3f3f3", border: "#d4d4d4", muted: "#616161", selection: "#add6ff" };
          const sourceDocument = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(source.path)}:${source.line}</title><style>body{margin:0;background:${sourceTheme.bg};color:${sourceTheme.fg};font:13px/1.6 ui-monospace,monospace}header{position:sticky;top:0;padding:10px 16px;background:${sourceTheme.header};border-bottom:1px solid ${sourceTheme.border}}pre{margin:0;padding:12px 0;overflow:auto}.full-source-line{display:flex;min-height:1.6em}.full-source-line>span{width:5em;flex:0 0 5em;padding-right:1em;text-align:right;color:${sourceTheme.muted};user-select:none}.full-source-line code{white-space:pre}.full-source-line.current{background:${sourceTheme.selection};color:${sourceTheme.fg}}#line-${source.line}{scroll-margin-top:52px}</style></head><body><header>${escapeHtml(source.path)} · line ${source.line}</header><pre>${fullLines}</pre></body></html>`;
          const sourceUrl = URL.createObjectURL(new Blob([sourceDocument], { type: "text/html" }));
          tab.location.replace(`${sourceUrl}#line-${source.line}`);
          tab.addEventListener("load", () => URL.revokeObjectURL(sourceUrl), { once: true });
        });
      };
      bodyEl.querySelectorAll("[data-source-index]").forEach((button) => button.addEventListener("click", () => {
        const source = details.sources[Number(button.dataset.sourceIndex)];
        if (source) showPreview(source);
      }));
      if (details.sources.length) showPreview(details.sources[0]);
    };

    const renderAuditView = (kind, el, isPinned) => {
      cssBoxObserver?.disconnect();
      cssBoxObserver = null;
      const data = kind === "animations" ? (document.getAnimations?.() || []) : getPageAudit(kind);
      const labels = { colors: "Colors", fonts: "Fonts", assets: "Assets", accessibility: "Accessibility", overview: "CSS overview", animations: "Animations" };
      const toolbar = `<div class="file-tree-toolbar"><button id="act-back-inspect" class="btn-secondary">← Inspect</button><span>Page ${labels[kind]} audit</span><button id="act-rescan-audit" class="btn-secondary">Rescan</button></div>`;
      let markup = "";
      if (kind === "colors") {
        const roleLabels = { background: "Backgrounds", text: "Text", border: "Borders" };
        markup = Object.entries(data).map(([role, colors]) => `<section class="audit-group"><h3>${roleLabels[role]}</h3>${colors.length ? `<div class="audit-color-list">${colors.map((item) => `<button class="audit-color" data-audit-copy="${item.value}" title="Copy ${item.value}"><span class="audit-swatch" style="background:${item.value}"></span><code>${escapeHtml(item.value)}</code><small>${item.count} element${item.count === 1 ? "" : "s"}</small></button>`).join("")}</div>` : `<div class="source-empty">No ${roleLabels[role].toLowerCase()} colors found.</div>`}</section>`).join("");
      } else if (kind === "fonts") {
        markup = data.length ? data.map((font, index) => `<article class="audit-font-card"><div class="audit-font-heading"><strong>${escapeHtml(font.name)}</strong><span>${font.count} element${font.count === 1 ? "" : "s"}</span></div><div class="audit-font-preview" data-font-family="${escapeHtml(font.name)}">The quick brown fox 0123</div><div class="audit-font-combos">${font.combinations.slice(0, 8).map((combo) => `<span>${escapeHtml(combo.label)} <small>×${combo.count}</small></span>`).join("")}</div></article>`).join("") : `<div class="source-empty">No fonts found on this page.</div>`;
      } else if (kind === "accessibility") {
        markup = data.length ? `<div class="audit-issues">${data.map((issue, index) => `<button class="audit-issue" data-audit-index="${index}"><span class="issue-type">${escapeHtml(issue.type)}</span><code>${escapeHtml(issue.selector)}</code><span>${escapeHtml(issue.message)}</span>${issue.text ? `<small>${escapeHtml(issue.text)}</small>` : ""}</button>`).join("")}</div>` : `<div class="source-empty">No issues found by these automated checks.</div>`;
      } else if (kind === "overview") {
        markup = `<div class="audit-overview-stats"><div><strong>${data.styleRuleCount}${data.truncated ? "+" : ""}</strong><span>CSS rules scanned</span></div><div><strong>${data.unusedRules.length}</strong><span>unmatched selectors</span></div><div><strong>${data.ineffectiveDeclarations.length}</strong><span>likely ineffective</span></div><div><strong>${data.mediaQueries.length}</strong><span>media queries</span></div></div><section class="audit-group"><h3>Likely ineffective declarations</h3>${data.ineffectiveDeclarations.length ? `<div class="audit-issues">${data.ineffectiveDeclarations.map((item, index) => `<button class="audit-issue" data-ineffective-index="${index}"><span class="issue-type">${escapeHtml(item.property)}: ${escapeHtml(item.value)}</span><code>${escapeHtml(item.selector)}</code><span>${escapeHtml(item.reason)}</span><small>${escapeHtml(item.source)}</small></button>`).join("")}</div>` : `<div class="source-empty">No common layout-context issues found.</div>`}</section><section class="audit-group"><h3>Selectors with no matching elements</h3>${data.unusedRules.length ? `<div class="audit-issues">${data.unusedRules.map((rule) => `<div class="audit-issue"><code>${escapeHtml(rule.selector)}</code><span>${rule.declarations} declarations · ${escapeHtml(rule.source)}</span></div>`).join("")}</div>` : `<div class="source-empty">No unmatched static selectors found.</div>`}</section><section class="audit-group"><h3>Media queries</h3>${data.mediaQueries.length ? `<div class="audit-issues">${data.mediaQueries.map((query) => `<div class="audit-issue"><code>${escapeHtml(query.condition)}</code><span>${query.count} rule${query.count === 1 ? "" : "s"}</span></div>`).join("")}</div>` : `<div class="source-empty">No media queries found.</div>`}</section>${data.inaccessibleStylesheets ? `<div class="source-empty">${data.inaccessibleStylesheets} cross-origin stylesheet(s) could not be scanned.</div>` : ""}${data.truncated ? `<div class="source-empty">Scan stopped at 3,000 rules to keep the page responsive.</div>` : ""}<div class="source-empty">Findings are heuristics. Unmatched selectors can be used in dynamic states; layout warnings cover common cases and may need manual review.</div>`;
      } else if (kind === "animations") {
        markup = data.length ? `<div class="animation-list">${data.map((animation, index) => {
          const target = animation.effect?.target;
          const timing = animation.effect?.getComputedTiming?.() || {};
          return `<article class="animation-card" data-animation-index="${index}"><div class="audit-font-heading"><strong>${escapeHtml(target ? getSelector(target) : "Document animation")}</strong><span>${escapeHtml(animation.playState)}</span></div><div class="audit-summary">${escapeHtml(animation.effect?.constructor?.name || "Animation")} · ${escapeHtml(String(timing.duration ?? "auto"))} ms</div><label class="animation-rate">Speed<select data-animation-rate="${index}">${[0.25, 0.5, 1, 2, 4].map((rate) => `<option value="${rate}" ${animation.playbackRate === rate ? "selected" : ""}>${rate}×</option>`).join("")}</select></label><div class="audit-asset-actions"><button class="btn-secondary" data-animation-action="toggle" data-animation-index="${index}">${animation.playState === "running" ? "Pause" : "Play"}</button><button class="btn-secondary" data-animation-action="reverse" data-animation-index="${index}">Reverse</button></div></article>`;
        }).join("")}</div>` : `<div class="source-empty">No active Web Animations API animations found.</div>`;
      } else {
        markup = data.length ? `<div class="audit-assets">${data.map((asset, index) => {
          const preview = asset.type === "svg"
            ? `<img class="asset-preview asset-svg-preview" data-svg-preview="${index}" alt="">`
            : /^(?:https?:|data:image\/)/i.test(asset.url) ? `<img class="asset-preview" data-asset-preview-index="${index}" src="${escapeHtml(asset.url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div class="asset-preview asset-preview-empty">No preview</div>`;
          const dimensions = asset.width && asset.height ? `${asset.width} × ${asset.height}px` : "Dimensions unavailable";
          return `<article class="audit-asset-card">${preview}<div class="audit-asset-info"><strong>${asset.type === "svg" ? escapeHtml(asset.label) : asset.type === "background" ? "CSS background image" : escapeHtml(asset.alt || "Image")}</strong><span data-asset-dimensions-index="${index}">${escapeHtml(dimensions)}${asset.count > 1 ? ` · ${asset.count} uses` : ""}</span><code title="${escapeHtml(asset.url || "Inline SVG")}">${escapeHtml(asset.url || "Inline SVG")}</code><div class="audit-asset-actions">${asset.url ? `<button class="btn-secondary" data-copy-audit-url="${escapeHtml(asset.url)}">Copy URL</button>` : ""}${asset.type === "svg" ? `<button class="btn-secondary" data-copy-svg-index="${index}">Copy SVG</button>` : ""}</div></div></article>`;
        }).join("")}</div>` : `<div class="source-empty">No images, CSS background images, or inline SVG assets found.</div>`;
      }
      const summary = kind === "colors" ? "Colors are counted by element and grouped by use." : kind === "fonts" ? `${data.length} font famil${data.length === 1 ? "y" : "ies"} found.` : kind === "assets" ? `${data.length} asset${data.length === 1 ? "" : "s"} found.` : kind === "accessibility" ? `${data.length} potential accessibility issue${data.length === 1 ? "" : "s"}. These checks are automated hints, not a complete accessibility audit.` : kind === "overview" ? "Static stylesheet overview for the current document." : `${data.length} animation${data.length === 1 ? "" : "s"} detected.`;
      setMarkup(bodyEl, `<div class="audit-view">${toolbar}<div class="audit-summary">${summary}</div>${markup}</div>`);
      shadow.getElementById("act-back-inspect")?.addEventListener("click", () => {
        viewMode = "inspect";
        renderInspect(el, isPinned);
      });
      shadow.getElementById("act-rescan-audit")?.addEventListener("click", () => renderAuditView(kind, el, isPinned));
      bodyEl.querySelectorAll("[data-audit-copy]").forEach((button) => button.addEventListener("click", () => copyText(button.dataset.auditCopy, `${button.dataset.auditCopy} copied!`)));
      bodyEl.querySelectorAll("[data-font-family]").forEach((preview) => { preview.style.fontFamily = preview.dataset.fontFamily; });
      bodyEl.querySelectorAll("[data-copy-audit-url]").forEach((button) => button.addEventListener("click", () => copyText(button.dataset.copyAuditUrl, "Asset URL copied!")));
      bodyEl.querySelectorAll("[data-copy-svg-index]").forEach((button) => button.addEventListener("click", () => {
        const asset = data[Number(button.dataset.copySvgIndex)];
        if (asset?.markup) copyText(asset.markup, "SVG markup copied!");
      }));
      bodyEl.querySelectorAll("[data-svg-preview]").forEach((image) => {
        const markup = data[Number(image.dataset.svgPreview)]?.markup;
        if (markup) image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
      });
      bodyEl.querySelectorAll("[data-audit-index]").forEach((row) => {
        const issue = data[Number(row.dataset.auditIndex)];
        row.addEventListener("mouseenter", () => handlers.onAuditHighlight?.(issue?.element, true));
        row.addEventListener("mouseleave", () => handlers.onAuditHighlight?.(issue?.element, false));
        row.addEventListener("click", () => {
          if (!issue?.element) return;
          viewMode = "inspect";
          handlers.onAuditSelect?.(issue.element);
        });
      });
      bodyEl.querySelectorAll("[data-ineffective-index]").forEach((row) => {
        const item = data.ineffectiveDeclarations[Number(row.dataset.ineffectiveIndex)];
        row.addEventListener("mouseenter", () => handlers.onAuditHighlight?.(item?.element, true));
        row.addEventListener("mouseleave", () => handlers.onAuditHighlight?.(item?.element, false));
        row.addEventListener("click", () => {
          if (!item?.element) return;
          viewMode = "inspect";
          handlers.onAuditSelect?.(item.element);
        });
      });
      bodyEl.querySelectorAll("[data-animation-action]").forEach((button) => button.addEventListener("click", () => {
        const animation = data[Number(button.dataset.animationIndex)];
        if (!animation) return;
        if (button.dataset.animationAction === "reverse") animation.reverse();
        else if (animation.playState === "running") animation.pause(); else animation.play();
        button.textContent = animation.playState === "running" ? "Pause" : "Play";
        button.closest(".animation-card")?.querySelector(".audit-font-heading span")?.replaceChildren(document.createTextNode(animation.playState));
      }));
      bodyEl.querySelectorAll("[data-animation-rate]").forEach((select) => select.addEventListener("change", () => {
        const animation = data[Number(select.dataset.animationRate)];
        if (animation) animation.updatePlaybackRate(Number(select.value));
      }));
      bodyEl.querySelectorAll("[data-asset-preview-index]").forEach((image) => {
        const asset = data[Number(image.dataset.assetPreviewIndex)];
        const dimensions = bodyEl.querySelector(`[data-asset-dimensions-index="${image.dataset.assetPreviewIndex}"]`);
        const displayDimensions = () => {
          if (image.naturalWidth && image.naturalHeight && asset?.type === "background") dimensions.textContent = `${image.naturalWidth} × ${image.naturalHeight}px${asset.count > 1 ? ` · ${asset.count} uses` : ""}`;
        };
        image.addEventListener("load", displayDimensions, { once: true });
        if (image.complete) displayDimensions();
      });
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
      const ruleChanges = canLoadRules ? getRuleChanges(el) : new Map();
      const states = ["hover", "active", "focus", "focus-visible", "focus-within", "checked", "disabled", "enabled", "required", "optional", "valid", "invalid", "read-only", "read-write", "placeholder-shown", "visited", "selected", "target", "link", "any-link", "open"];
      const stateLabel = (state) => state === "active" ? "Pressed" : state.replace(/-([a-z])/g, (_, char) => char.toUpperCase()).replace(/^./, (char) => char.toUpperCase());
      const rulesMarkup = result.rules.length
        ? result.rules.map((rule, ruleIndex) => {
          const categories = Array.from(new Set(rule.declarations.map((declaration) => ruleCategory(declaration.split(":", 1)[0].trim().toLowerCase()))));
          const stateNames = rule.states.length ? rule.states : ["base"];
          const searchText = [rule.selector, ...rule.declarations, rule.inheritedFrom, rule.source, ...rule.conditions, ...rule.states].join(" ").toLowerCase();
          const statesMarkup = rule.states.map((state) => `<span class="rule-chip">${stateLabel(state)}</span>`).join("");
          const effect = rule.declarations.length ? String(rule.effective) : "empty";
          const effectLabel = effect === "true" ? "Effective" : effect === "false" ? "Not affecting" : "Empty rule";
          const metadata = [rule.inheritedFrom ? `Inherited from ${rule.inheritedFrom}` : "Selected element", rule.source, ...rule.conditions].filter(Boolean);
          return `<article class="matched-rule" data-rule-card-index="${ruleIndex}" data-effective="${effect}" data-category="${categories.join(" ")}" data-states="${stateNames.join(" ")}" data-search="${escapeHtml(searchText)}">
            <div class="matched-rule-header"><code>${escapeHtml(rule.selector)}</code><span class="rule-effect ${effect}">${effectLabel}</span></div>
            <div class="matched-rule-origin" title="${escapeHtml(metadata.join(" · "))}">${escapeHtml(metadata.join(" · "))}</div>
            ${statesMarkup || rule.inactiveState ? `<div class="matched-rule-states">${statesMarkup}${rule.inactiveState ? `<span class="rule-chip inactive">Inactive state</span>` : ""}</div>` : ""}
            <pre class="matched-code"><code>${highlightCss(matchedRuleSnippet(rule), el, { editAll: true, ruleIndex })}</code></pre>
          </article>`;
        }).join("")
        : `<div class="source-empty">${canLoadRules ? "No matching rules were found in accessible stylesheets." : "Pin an element to load and filter its matched CSS rules."}</div>`;

      setMarkup(bodyEl, `<div class="matched-view">
        <div class="file-tree-toolbar"><button id="act-back-inspect" class="btn-secondary">← Inspect</button><span>${el ? escapeHtml(getSelector(el)) : "Matched CSS Rules"}${isPinned ? " · pinned" : ""}</span></div>
        ${canLoadRules ? `<div class="matched-filters">
          <input id="matched-search" type="search" placeholder="Search selectors, properties, values…" aria-label="Search matched CSS rules">
          <div class="matched-filter-row">
            <label>Rule status<select id="matched-impact"><option value="all">All rules</option><option value="true">Affects element</option><option value="false">Overridden or inactive</option></select></label>
            <details class="category-filter"><summary>Categories <span>(select any)</span></summary><div class="category-options">${[["fonts", "Fonts & text"], ["layout", "Layout"], ["colors", "Colors"], ["spacing", "Spacing & sizing"], ["effects", "Borders & effects"], ["other", "Other"]].map(([value, label]) => `<label><input type="checkbox" value="${value}">${label}</label>`).join("")}</div></details>
          </div>
          <details class="state-filter"><summary>States <span>(select any)</span></summary><div class="state-options"><label><input type="checkbox" value="base">Base</label>${states.map((state) => `<label><input type="checkbox" value="${state}">${stateLabel(state)}</label>`).join("")}</div></details>
          <div class="matched-result-count" id="matched-result-count"></div>
        </div>
        <div class="matched-rules-note">Rule status is estimated from active styles, importance, specificity, and source order.</div>
        <div class="css-edit-actions"><button id="act-copy-rule-changes" ${ruleChanges.size ? "" : "disabled"}>Copy Changes</button><button id="act-reset-rule-changes" ${ruleChanges.size ? "" : "disabled"}>Reset</button></div>
        <div class="matched-rules" id="matched-rules">${rulesMarkup}</div>
        ${result.inaccessibleStylesheets ? `<div class="source-empty">${result.inaccessibleStylesheets} stylesheet(s) are inaccessible to this extension.</div>` : ""}` : `<div class="source-empty">${el ? "Pin this element to load its CSS rules and filters." : "Inspect or pin an element first to see its matched CSS rules."}</div>`}
      </div>`);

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

      const copyRuleChanges = shadow.getElementById("act-copy-rule-changes");
      const resetRuleChanges = shadow.getElementById("act-reset-rule-changes");
      const refreshRuleActions = () => {
        if (!copyRuleChanges || !resetRuleChanges) return;
        copyRuleChanges.disabled = ruleChanges.size === 0;
        resetRuleChanges.disabled = ruleChanges.size === 0;
      };
      const restoreValue = (style, property, value, priority) => {
        if (value) style.setProperty(property, value, priority || "");
        else style.removeProperty(property);
      };
      const updateCopyLine = (input, property, value, priority) => {
        const copyButton = input.closest(".css-line")?.querySelector(".css-line-copy");
        if (copyButton) copyButton.dataset.copyCssLine = `${property}: ${value}${priority ? " !important" : ""};`;
      };
      const updateFallbackChip = (ruleIndex) => {
        const card = bodyEl.querySelector(`[data-rule-card-index="${ruleIndex}"]`);
        if (!card) return;
        const hasFallback = [...ruleChanges.values()].some((edit) => edit.ruleIndex === ruleIndex && edit.fallback);
        let chip = card.querySelector(".inline-fallback-chip");
        if (hasFallback && !chip) {
          chip = document.createElement("span");
          chip.className = "inline-fallback-chip";
          chip.textContent = "Inline override";
          card.querySelector(".matched-rule-header")?.append(chip);
        } else if (!hasFallback) chip?.remove();
      };
      const renderValue = (input, property, value, priority, ruleIndex) => {
        const line = input.closest(".css-line");
        line?.querySelector(".css-important")?.remove();
        const output = document.createElement("span");
        output.className = "css-value";
        output.dataset.cssEdit = property;
        output.dataset.cssRuleIndex = String(ruleIndex);
        output.setAttribute("role", "button");
        output.setAttribute("tabindex", "0");
        output.setAttribute("aria-label", `Edit ${property}, currently ${value}`);
        output.title = `Edit ${property}`;
        output.textContent = value;
        input.replaceWith(output);
        if (priority) {
          const important = document.createElement("span");
          important.className = "css-important";
          important.textContent = " !important";
          output.after(important);
        } else {
          line?.querySelector(".css-important")?.remove();
        }
        output.addEventListener("click", () => startRuleEdit(output));
        output.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            startRuleEdit(output);
          }
        });
      };
      const startRuleEdit = (valueEl) => {
        const property = valueEl.dataset.cssEdit;
        const ruleIndex = Number(valueEl.dataset.cssRuleIndex);
        const rule = result.rules[ruleIndex];
        if (!rule?.style) return;
        const key = `${ruleIndex}:${property}`;
        const priorRecord = ruleChanges.get(key);
        const initialStyle = priorRecord?.fallback ? el.style : rule.style;
        const initialValue = initialStyle.getPropertyValue(property) || valueEl.textContent.trim();
        const initialPriority = initialStyle.getPropertyPriority(property);
        const initialInlineValue = el.style.getPropertyValue(property);
        const initialInlinePriority = el.style.getPropertyPriority(property);
        const input = document.createElement("input");
        const datalist = document.createElement("datalist");
        const listId = `css-suggestions-${ruleIndex}-${Math.random().toString(36).slice(2)}`;
        input.type = "text";
        input.className = "css-editor";
        input.value = initialValue;
        input.setAttribute("aria-label", `Edit ${property}`);
        input.setAttribute("list", listId);
        datalist.id = listId;
        getCssValueSuggestions(property).forEach((suggestion) => {
          const option = document.createElement("option");
          option.value = suggestion;
          datalist.append(option);
        });
        valueEl.after(datalist);
        valueEl.replaceWith(input);
        let record = priorRecord || null;
        let hadInlineOriginal = false;
        let inlineOriginalValue = "";
        let inlineOriginalPriority = "";
        let finished = false;
        const applyValue = () => {
          const value = input.value.trim();
          const valid = value && (property.startsWith("--") || CSS.supports(property, value));
          if (!valid) { input.classList.add("invalid"); input.setAttribute("aria-invalid", "true"); return false; }
          input.classList.remove("invalid");
          input.setAttribute("aria-invalid", "false");
          if (!record) {
            record = {
              selector: rule.selector,
              ruleIndex,
              source: rule.source,
              conditions: rule.conditions.slice(),
              property,
              style: rule.style,
              originalValue: rule.style.getPropertyValue(property),
              originalPriority: rule.style.getPropertyPriority(property),
              value,
              priority: rule.style.getPropertyPriority(property),
              fallback: false
            };
            ruleChanges.set(key, record);
          }
          try {
            if (record.fallback) {
              el.style.setProperty(property, value, "important");
            } else {
              const previousRuleValue = rule.style.getPropertyValue(property);
              rule.style.setProperty(property, value, record.originalPriority);
              const updatedRuleValue = rule.style.getPropertyValue(property);
              if (!updatedRuleValue || (updatedRuleValue === previousRuleValue && value !== previousRuleValue)) {
                throw new Error("CSS rule is read-only");
              }
            }
          } catch (_) {
            if (!hadInlineOriginal) {
              inlineOriginalValue = el.style.getPropertyValue(property);
              inlineOriginalPriority = el.style.getPropertyPriority(property);
              hadInlineOriginal = true;
            }
            record.fallback = true;
            record.fallbackOriginalValue ??= inlineOriginalValue;
            record.fallbackOriginalPriority ??= inlineOriginalPriority;
            el.style.setProperty(property, value, "important");
            record.priority = "important";
          }
          record.value = record.fallback ? el.style.getPropertyValue(property) : rule.style.getPropertyValue(property);
          updateFallbackChip(ruleIndex);
          refreshRuleActions();
          updateCopyLine(input, property, record.value, record.fallback ? "important" : record.priority);
          handlers.onStyleChange?.(el);
          return true;
        };
        input.addEventListener("input", applyValue);
        input.addEventListener("keydown", (event) => {
          if (event.key === "Enter") { event.preventDefault(); input.blur(); }
          if (event.key === "Escape") {
            event.preventDefault();
            finished = true;
            if (record) {
              if (priorRecord) {
                if (initialStyle === el.style) restoreValue(el.style, property, initialValue, initialPriority);
                else {
                  restoreValue(rule.style, property, initialValue, initialPriority);
                  if (priorRecord.fallback) {
                    restoreValue(el.style, property, initialInlineValue, initialInlinePriority);
                    priorRecord.fallback = false;
                  }
                }
                priorRecord.value = initialValue;
                priorRecord.priority = initialPriority;
              } else {
                restoreValue(rule.style, property, record.originalValue, record.originalPriority);
                if (record.fallback) restoreValue(el.style, property, record.fallbackOriginalValue, record.fallbackOriginalPriority);
                ruleChanges.delete(key);
                refreshRuleActions();
              }
              updateFallbackChip(ruleIndex);
              handlers.onStyleChange?.(el);
            }
            renderValue(input, property, initialValue, initialPriority, ruleIndex);
            datalist.remove();
          }
        });
        input.addEventListener("blur", () => {
          if (finished) return;
          finished = true;
          if (input.classList.contains("invalid")) {
            input.value = record?.value || initialValue;
            setStatus(`Invalid value for ${property}. The previous valid value was kept.`);
          } else {
            setStatus("CSS preview updated. Open Changes to save it for future visits or reset it.");
          }
          const current = ruleChanges.get(key);
          const finalValue = current?.fallback ? el.style.getPropertyValue(property) : current?.style.getPropertyValue(property);
          const finalPriority = current?.fallback ? el.style.getPropertyPriority(property) : current?.style.getPropertyPriority(property);
          renderValue(input, property, finalValue || input.value.trim(), finalPriority, ruleIndex);
          datalist.remove();
        }, { once: true });
        input.focus();
        input.select();
      };
      bodyEl.querySelectorAll(".matched-code [data-css-rule-index]").forEach((valueEl) => {
        valueEl.addEventListener("click", () => startRuleEdit(valueEl));
        valueEl.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            startRuleEdit(valueEl);
          }
        });
      });
      copyRuleChanges?.addEventListener("mousedown", (event) => event.preventDefault());
      resetRuleChanges?.addEventListener("mousedown", (event) => event.preventDefault());
      copyRuleChanges?.addEventListener("click", () => {
        const groups = new Map();
        for (const [key, edit] of ruleChanges) {
          const groupKey = edit.fallback ? `inline:${key}` : `${edit.conditions.join("|")}:${edit.selector}:${key.split(":")[0]}`;
          const group = groups.get(groupKey) || { selector: edit.fallback ? getSelector(el) : edit.selector, conditions: edit.fallback ? [] : edit.conditions, fallback: edit.fallback, declarations: [] };
          group.declarations.push(`  ${edit.property}: ${edit.value}${edit.fallback || edit.priority ? " !important" : ""};`);
          groups.set(groupKey, group);
        }
        const blocks = [...groups.values()].map((group) => {
          let block = `${group.selector} {\n${group.declarations.join("\n")}\n}`;
          for (const condition of group.conditions.slice().reverse()) block = `${condition} {\n${block.split("\n").map((line) => `  ${line}`).join("\n")}\n}`;
          return `${group.fallback ? "/* Inline fallback for selected element */\n" : ""}${block}`;
        });
        if (blocks.length) copyText(blocks.join("\n\n"), "CSS changes copied!");
      });
      resetRuleChanges?.addEventListener("click", () => {
        for (const edit of ruleChanges.values()) {
          try { restoreValue(edit.style, edit.property, edit.originalValue, edit.originalPriority); } catch (_) { /* rule is read-only */ }
          if (edit.fallback) restoreValue(el.style, edit.property, edit.fallbackOriginalValue, edit.fallbackOriginalPriority);
        }
        ruleChanges.clear();
        handlers.onStyleChange?.(el);
        renderMatchedCssRules(el, isPinned);
      });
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
      if (lastInspect.el && el !== lastInspect.el && forcedPseudoStates.size) {
        forcedPseudoStates.clear();
        handlers.onForcedStatesChange?.(lastInspect.el, []);
      }
      lastInspect = { el, isPinned };
      cssBoxObserver?.disconnect();
      cssBoxObserver = null;
      if (!el) {
        setMarkup(bodyEl, `<div class="empty-state">Hover over any element to inspect its styles.<br/>Click an element to pin it.</div>`);
        return;
      }
      if (viewMode === "files") {
        if (fileTreeElement !== el) renderFileTree(el, isPinned);
        return;
      }
      if (viewMode === "rules") {
        renderMatchedCssRules(el, isPinned);
        return;
      }
      if (viewMode === "states") { renderStateView(el, isPinned); return; }
      if (viewMode === "changes") { renderChangesView(el, isPinned); return; }
      if (viewMode.startsWith("audit-")) return;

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
      const boxValue = (property, value) => `<span class="bm-value" data-css-edit="${property}" role="button" tabindex="0" aria-label="Edit ${property}, currently ${value} pixels" title="Edit ${property}">${value}px</span>`;

      setMarkup(bodyEl, `
        <div>
          <div class="selector-title">${escapeHtml(selector)}</div>
          <div class="sub-dim">
            <span>${fmtPx(r.width)} × ${fmtPx(r.height)} px</span>
            ${isPinned ? `<span class="pin-chip">Pinned</span>` : ""}
          </div>
          ${reactName ? `<div class="react-pill"><span class="react-mark" aria-hidden="true">R</span> ${escapeHtml(reactName)}</div>` : ""}
          <div class="action-row primary-actions">
            <button id="act-copy-css" class="btn-primary">Copy CSS</button>
            <button id="act-parent" class="btn-secondary" ${!canParent ? "disabled" : ""}>↑ Parent</button>
            ${isPinned ? `<button id="act-unpin" class="btn-secondary">Unpin</button>` : ""}
          </div>
          <section class="tool-group element-tool-group" aria-label="Element tools">
            <div class="tool-group-title">Element tools</div>
            <div class="action-row element-tools-row" role="group" aria-label="Element tools">
              <button id="act-file-tree" class="btn-secondary">Component source</button>
              <button id="act-matched-css" class="btn-secondary">Matched CSS</button>
              <button id="act-changes" class="btn-secondary">Changes</button>
              <button id="act-forced-states" class="btn-secondary">Element states</button>
            </div>
          </section>
          <details class="tool-group">
            <summary>Page audits</summary>
            <div class="action-row">
              <button id="act-audit-colors" class="btn-secondary">Colors</button>
              <button id="act-audit-fonts" class="btn-secondary">Fonts</button>
              <button id="act-audit-assets" class="btn-secondary">Assets</button>
              <button id="act-audit-accessibility" class="btn-secondary">Accessibility</button>
              <button id="act-audit-overview" class="btn-secondary">CSS overview</button>
              <button id="act-audit-animations" class="btn-secondary">Animations</button>
            </div>
          </details>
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
      `);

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
      shadow.getElementById("act-changes")?.addEventListener("click", () => { viewMode = "changes"; renderChangesView(el, isPinned); });
      shadow.getElementById("act-forced-states")?.addEventListener("click", () => { viewMode = "states"; renderStateView(el, isPinned); });
      [["act-audit-colors", "colors"], ["act-audit-fonts", "fonts"], ["act-audit-assets", "assets"], ["act-audit-accessibility", "accessibility"], ["act-audit-overview", "overview"], ["act-audit-animations", "animations"]].forEach(([id, kind]) => {
        shadow.getElementById(id)?.addEventListener("click", () => {
          viewMode = `audit-${kind}`;
          renderAuditView(kind, el, isPinned);
        });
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
          input.setAttribute("aria-invalid", "true");
          return;
        }
        input.classList.remove("invalid");
        input.setAttribute("aria-invalid", "false");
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
        const startEdit = () => {
          if (valueEl.querySelector("input")) return;
          const input = document.createElement("input");
          input.type = "text";
          input.className = "css-editor";
          input.value = valueEl.textContent.trim();
          input.dataset.editProperty = valueEl.dataset.cssEdit;
          input.setAttribute("aria-label", `Edit ${valueEl.dataset.cssEdit}`);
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
            if (input.classList.contains("invalid")) {
              setStatus(`Invalid value for ${input.dataset.editProperty}. The previous valid value was kept.`);
            } else {
              setStatus("CSS preview updated. Open Changes to save it for future visits or reset it.");
            }
            renderInspect(el, isPinned);
          });
          input.focus();
          input.select();
        };
        valueEl.addEventListener("click", startEdit);
        valueEl.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            startEdit();
          }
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

    store?.get("zenspectFontSize").then((res) => { if (res.zenspectFontSize) panel.style.fontSize = `${res.zenspectFontSize}px`; }).catch(() => {});
    store?.get("zenspectOverlayOpacity").then((res) => { if (res.zenspectOverlayOpacity) shadow.host.style.setProperty("--box-opacity", res.zenspectOverlayOpacity); }).catch(() => {});
    return { panel, renderInspect, renderSettings, setStatus, showToast, cleanup };
  };
})();
