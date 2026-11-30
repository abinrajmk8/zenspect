(() => {
  window.__ZenSpect = window.__ZenSpect || {};

  window.__ZenSpect.CSS = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    :host {
      --font-ui: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      --font-mono: ui-monospace, "SFMono-Regular", Consolas, "Liberation Mono", monospace;
      color-scheme: light;
      --bg: #ffffff;
      --bg-solid: #ffffff;
      --bg-subtle: #f3f3f3;
      --border: #d4d4d4;
      --border-subtle: #e5e5e5;
      --text: #333333;
      --text-muted: #616161;
      --accent: #007acc;
      --accent-fg: #ffffff;
      --accent-soft: #cce8ff;
      --btn-hover: rgba(0, 122, 204, 0.10);
      --code-bg: #ffffff;
      --code-fg: #333333;
      --syntax-selector: #800000;
      --syntax-property: #e50000;
      --syntax-punctuation: #333333;
      --syntax-value: #0451a5;
      --syntax-tree-root: #0451a5;
      --syntax-tree-folder: #795e26;
      --syntax-tree-file: #008000;
      --syntax-tree-line: #795e26;
      --ring: 0 0 0 2px rgba(0, 122, 204, 0.35);
      --shadow: 0 16px 40px rgba(0, 0, 0, 0.2);
      --tip-bg: #ffffff;
      --tip-fg: #333333;
      --tip-muted: #616161;
      --tip-border: #d4d4d4;
      --toast-bg: #ffffff;
      --toast-fg: #333333;
      font-family: var(--font-ui);
      font-size: 12.5px;
      line-height: 1.5;
      color: var(--text);
      font-variant-numeric: tabular-nums;
      -webkit-font-smoothing: antialiased;
    }

    /* VS Code Dark+ palette. */
    :host([data-theme="black"]) {
      color-scheme: dark;
      --bg: #1e1e1e;
      --bg-solid: #252526;
      --bg-subtle: #2d2d30;
      --border: #3e3e42;
      --border-subtle: #333337;
      --text: #cccccc;
      --text-muted: #9d9d9d;
      --accent: #007acc;
      --accent-fg: #ffffff;
      --accent-soft: #264f78;
      --btn-hover: rgba(255, 255, 255, 0.08);
      --code-bg: #1e1e1e;
      --code-fg: #d4d4d4;
      --syntax-selector: #d7ba7d;
      --syntax-property: #9cdcfe;
      --syntax-punctuation: #d4d4d4;
      --syntax-value: #ce9178;
      --syntax-tree-root: #4fc1ff;
      --syntax-tree-folder: #dcb67a;
      --syntax-tree-file: #4ec9b0;
      --syntax-tree-line: #b5cea8;
      --ring: 0 0 0 2px rgba(0, 122, 204, 0.55);
      --shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
      --tip-bg: #252526;
      --tip-fg: #cccccc;
      --tip-muted: #9d9d9d;
      --tip-border: #3e3e42;
      --toast-bg: #252526;
      --toast-fg: #cccccc;
    }

    #panel[data-theme="black"] {
      color-scheme: dark;
    }

    /* Box model overlays */
    .box-layer { position: fixed; pointer-events: none; display: none; }
    #ov-margin { background: rgba(246, 178, 107, var(--box-opacity, .10)); }
    #ov-border { background: rgba(255, 229, 153, var(--box-opacity, .10)); }
    #ov-padding { background: rgba(147, 196, 125, var(--box-opacity, .10)); }
    #ov-content { background: rgba(59, 130, 246, var(--box-opacity, .10)); }
    :host([data-locked="true"]) .box-layer { display: none !important; }
    #ov-outline { position: fixed; pointer-events: none; border: 1.5px solid #3b82f6; display: none; }
    #ov-outline.locked { border: 1px solid rgba(255,255,255,.92); box-shadow: 0 0 0 1px rgba(20,24,28,.7); }
    #measure-guides { position: fixed; inset: 0; width: 100vw; height: 100vh; display: block; overflow: visible; pointer-events: none; z-index: 9; }
    #measure-guides:empty { display: none; }
    #measure-guides line { stroke: #f43f5e; stroke-width: 1; stroke-dasharray: 3 2; }
    #measure-guides text { fill: #be123c; font: 11px ui-monospace, monospace; paint-order: stroke; stroke: white; stroke-width: 3px; stroke-linejoin: round; }
    #layout-overlay { position: fixed; inset: 0; pointer-events: none; z-index: 8; }
    .layout-item-marker { position: fixed; box-sizing: border-box; border: 1px dashed rgba(124,58,237,.9); background: rgba(124,58,237,.05); color: #6d28d9; font: 10px ui-monospace,monospace; padding: 2px; }

    /* DevTools-style hover tooltip: header chip + property card */
    #hover-pill {
      position: fixed;
      display: none;
      flex-direction: column;
      gap: 8px;
      width: max-content;
      max-width: min(460px, calc(100vw - 16px));
      font-family: var(--font-mono);
      pointer-events: none;
      z-index: 10;
    }
    .tip-head {
      position: relative;
      align-self: flex-start;
      display: flex; flex-direction: column; gap: 2px;
      padding: 8px 14px 7px;
      background: var(--tip-bg);
      color: var(--tip-fg);
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
      font-size: 12.5px; font-weight: 700;
      max-width: 100%;
    }
    .tip-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tip-tag, .tip-cls { color: var(--tip-fg); }
    .tip-dim { font-size: 10.5px; font-weight: 500; color: var(--tip-muted); }
    .tip-dim i { font-style: normal; color: var(--syntax-selector); }
    .tip-head::after {
      content: ""; position: absolute; left: 20px; top: -4px;
      width: 9px; height: 9px; background: var(--tip-bg); transform: rotate(45deg); border-radius: 2px;
    }
    #hover-pill.above .tip-head::after { top: auto; bottom: -4px; }
    .tip-card {
      display: flex; flex-direction: column; gap: 5px;
      padding: 14px 16px;
      background: var(--tip-bg);
      color: var(--tip-fg);
      border-radius: 16px;
      box-shadow: 0 14px 40px rgba(0, 0, 0, 0.35), 0 0 0 1px var(--tip-border);
      font-size: 12px; line-height: 1.55;
    }
    .tip-row { display: flex; align-items: center; justify-content: space-between; gap: 20px; min-width: 0; }
    .tip-k { color: var(--syntax-property); flex-shrink: 0; }
    .tip-k::after { content: ":"; color: var(--tip-muted); }
    .tip-v { display: flex; align-items: center; justify-content: flex-end; gap: 7px; min-width: 0; text-align: right; }
    .tip-v span.txt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
    .tip-sw { width: 12px; height: 12px; border-radius: 3px; flex-shrink: 0; border: 1px solid rgba(255, 255, 255, 0.35); }
    .tip-a11y { margin-top: 4px; padding-top: 9px; border-top: 1px solid var(--tip-border); }
    .tip-box-model { margin-top: 3px; padding-top: 7px; border-top: 1px solid var(--tip-border); display: grid; gap: 3px; }
    .tip-box-model div { display: flex; justify-content: space-between; gap: 16px; }
    .tip-box-model span { color: var(--tip-muted); }
    .tip-box-model b { color: var(--tip-fg); font-weight: 500; }
    .tip-ok { color: #81c995; } .tip-bad { color: #f28b82; }

    /* Floating Panel */
    #panel {
      position: fixed;
      top: 16px;
      right: 16px;
      width: min(368px, calc(100vw - 16px));
      max-width: calc(100vw - 16px);
      max-height: calc(100vh - 32px);
      background: var(--bg);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 14px;
      box-shadow: var(--shadow);
      display: flex;
      flex-direction: column;
      pointer-events: auto;
      overflow: hidden;
      z-index: 20;
    }
    #panel.left { right: auto; left: 16px; }
    #panel.docked { top: 0 !important; bottom: 0; right: 0; left: auto; width: 58px !important; height: 100vh !important; max-height: 100vh !important; border-radius: 0; overflow: visible; }
    #panel.docked.left { right: auto; left: 0; }
    #panel.docked .rz { display: none; }
    #panel.docked .topbar { flex-direction: column; justify-content: flex-start; gap: 8px; padding: 8px 4px; cursor: default; }
    #panel.docked .brand, #panel.docked #body, #panel.docked .footer { display: none; }
    #panel.docked .win-btns { flex-direction: column; gap: 4px; }
    #panel.docked .icon-btn { width: 42px; height: 42px; font-size: 16px; }
    #panel.minimized { display: none; }
    #mini-toggle { position: fixed; right: 18px; bottom: 18px; display: none; place-items: center; width: 50px; height: 50px; padding: 0; border: 1px solid var(--border); border-radius: 50%; background: var(--bg-solid); color: var(--text); box-shadow: 0 8px 24px rgba(0,0,0,.3); font: 700 14px var(--font-ui); cursor: grab; pointer-events: auto; touch-action: none; z-index: 2147483647; }
    #mini-toggle:active { cursor: grabbing; }
    .mini-logo { display: block; width: 27px; height: 27px; border-radius: 8px; pointer-events: none; }
    #mini-toggle:hover { transform: scale(1.06); }

    /* Resize handles */
    .rz { position: absolute; z-index: 5; touch-action: none; }
    .rz-w, .rz-e { top: 16px; bottom: 16px; width: 8px; cursor: ew-resize; }
    .rz-w { left: 0; } .rz-e { right: 0; }
    .rz-s { left: 16px; right: 16px; bottom: 0; height: 8px; cursor: ns-resize; }
    .rz-sw, .rz-se { bottom: 0; width: 18px; height: 18px; }
    .rz-sw { left: 0; cursor: nesw-resize; }
    .rz-se { right: 0; cursor: nwse-resize; }
    .rz-se::after {
      content: ""; position: absolute; right: 4px; bottom: 4px; width: 8px; height: 8px;
      border-right: 2px solid var(--text-muted); border-bottom: 2px solid var(--text-muted);
      border-bottom-right-radius: 3px; opacity: 0.55;
    }
    .rz:hover::before, #panel.resizing .rz::before { opacity: 1; }
    .rz-w::before, .rz-e::before, .rz-s::before {
      content: ""; position: absolute; background: var(--accent); opacity: 0; transition: opacity 120ms; border-radius: 2px;
    }
    .rz-w::before { left: 0; top: 0; bottom: 0; width: 2px; }
    .rz-e::before { right: 0; top: 0; bottom: 0; width: 2px; }
    .rz-s::before { left: 0; right: 0; bottom: 0; height: 2px; }
    #panel.resizing { user-select: none; box-shadow: var(--shadow), var(--ring); }

    /* Header (Draggable) */
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-subtle);
      cursor: grab;
      user-select: none;
    }
    .topbar:active { cursor: grabbing; }
    .brand { display: flex; align-items: center; gap: 9px; font-weight: 650; font-size: 13.5px; letter-spacing: -0.015em; }
    .stage-badge {
      font-size: 10px; font-weight: 600; padding: 1px 7px;
      border-radius: 99px; background: var(--accent-soft);
      color: var(--accent);
    }

    .win-btns { display: flex; align-items: center; gap: 2px; }
    .icon-btn {
      background: transparent; border: none; cursor: pointer;
      width: 28px; height: 28px; border-radius: 8px;
      display: flex; align-items: center; justify-content: center;
      color: var(--text-muted); font-size: 14px; transition: background 140ms, color 140ms, transform 140ms;
    }
    .icon-btn:hover { background: var(--btn-hover); color: var(--text); }
    .icon-btn:active { transform: scale(0.92); }
    .icon-btn.active { background: var(--accent); color: var(--accent-fg); }

    /* Body */
    #body {
      padding: 16px;
      overflow-y: auto;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 20px;
      scrollbar-width: thin;
      scrollbar-color: var(--border) transparent;
    }

    .empty-state {
      text-align: center;
      padding: 40px 16px;
      color: var(--text-muted);
      line-height: 1.7;
    }

    .selector-title {
      font-family: var(--font-mono);
      font-size: 12.5px; font-weight: 600; color: var(--text); word-break: break-all; line-height: 1.5;
    }
    .sub-dim { font-size: 11.5px; color: var(--text-muted); margin-top: 4px; display: flex; align-items: center; gap: 8px; }
    .pin-chip {
      font-size: 10px; font-weight: 650; padding: 1px 8px; border-radius: 99px;
      background: var(--accent-soft); color: var(--accent);
    }
    .react-pill {
      display: inline-flex; align-items: center; gap: 5px; margin-top: 8px; padding: 3px 9px;
      background: rgba(14, 165, 233, 0.12); color: #0ea5e9;
      border: 1px solid rgba(14, 165, 233, 0.28);
      border-radius: 99px; font-family: var(--font-mono); font-size: 11px; font-weight: 600;
    }
    .react-source { margin-top: 10px; padding: 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--bg-subtle); }
    .source-title { display: flex; justify-content: space-between; align-items: center; font-size: 10px; font-weight: 700; letter-spacing: 0.06em; color: var(--text-muted); text-transform: uppercase; margin-bottom: 8px; }
    .source-title span { font-size: 9.5px; font-weight: 500; letter-spacing: 0; text-transform: none; }
    .source-tree { list-style: none; min-width: 0; margin-left: 3px; padding-left: 10px; border-left: 1px solid var(--border); }
    .source-tree-node { min-width: 0; }
    .source-tree-child { list-style: none; min-width: 0; margin-left: 7px; padding-left: 8px; border-left: 1px solid var(--border); }
    .source-tree-entry { display: flex; align-items: center; gap: 5px; min-width: 0; padding: 4px 0; }
    .tree-branch { flex: 0 0 auto; color: var(--text-muted); font-family: var(--font-mono); font-size: 11px; }
    .tree-location { display: block; flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-mono); font-size: 10.5px; }
    .tree-root { color: var(--syntax-tree-root); }
    .tree-folder { color: var(--syntax-tree-folder); }
    .tree-separator { color: var(--text-muted); }
    .tree-file { color: var(--syntax-tree-file); font-weight: 600; }
    .tree-line-number { color: var(--syntax-tree-line); }
    .tree-current { flex: 0 0 auto; color: var(--text-muted); border: 1px solid var(--border); border-radius: 4px; padding: 1px 4px; font-size: 8px; text-transform: uppercase; letter-spacing: .04em; }
    .source-copy, .source-open { display: inline-flex; flex: 0 0 22px; align-items: center; justify-content: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 5px; color: var(--text-muted); background: transparent; cursor: pointer; text-decoration: none; }
    .source-copy:hover { color: var(--accent); background: var(--btn-hover); }
    .source-copy svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
    .source-open:hover { background: var(--btn-hover); }
    .source-open svg { width: 16px; height: 16px; fill: #007acc; }
    .source-open:hover svg { fill: var(--accent); }
    .source-preview-trigger { flex: 0 0 auto; padding: 3px 5px; border: 1px solid var(--border); border-radius: 4px; color: var(--text-muted); background: var(--bg-solid); font: 9px var(--font-ui); cursor: pointer; }
    .source-preview-trigger:hover { color: var(--text); border-color: var(--accent); }
    .source-empty { color: var(--text-muted); font-size: 11px; line-height: 1.6; }
    .settings-view { display: flex; flex-direction: column; gap: 16px; }
    .settings-field { display: flex; flex-direction: column; gap: 6px; color: var(--text); font-size: 12px; }
    .settings-field select { padding: 7px 8px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg-solid); color: var(--text); font: inherit; }
    .settings-outline-group { display: flex; flex-direction: column; gap: 10px; padding: 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-subtle); }
    .settings-check { display: flex; align-items: center; gap: 8px; color: var(--text); font-size: 12px; }
    .settings-field input[type="range"] { width: 100%; accent-color: var(--accent); }
    .settings-field input[type="color"] { width: 42px; height: 28px; padding: 2px; border: 1px solid var(--border); border-radius: 5px; background: var(--bg-solid); cursor: pointer; }
    .props-peek { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .prop-chip { color: var(--text-muted); background: var(--bg-solid); border: 1px solid var(--border); border-radius: 6px; padding: 2px 7px; font: 10px var(--font-mono); }
    .prop-chip b { color: var(--text); }
    .file-tree-view { display: flex; flex-direction: column; gap: 12px; }
    .file-tree-toolbar { display: flex; align-items: center; gap: 10px; color: var(--text-muted); font-size: 11.5px; font-weight: 600; }
    .file-tree-toolbar > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .file-tree-toolbar > button:last-child { margin-left: auto; }
    .source-preview-panel, .audit-view { min-width: 0; }
    .source-preview-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 2px 0 6px; color: var(--text-muted); font-size: 10px; }
    .source-preview-heading code { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-mono); }
    .source-snippet { max-height: 190px; overflow: auto; padding: 7px 0; border: 1px solid var(--border); border-radius: 7px; background: var(--code-bg); color: var(--code-fg); font: 10px/1.6 var(--font-mono); }
    .source-snippet-line, .full-source-line { display: flex; min-width: max-content; padding-right: 8px; }
    .source-snippet-line.current, .full-source-line.current { background: rgba(250, 204, 21, .2); }
    .source-snippet-number { flex: 0 0 42px; padding-right: 9px; color: var(--text-muted); text-align: right; user-select: none; }
    .source-snippet-line code { white-space: pre; }
    .audit-view { display: flex; flex-direction: column; gap: 10px; }
    .audit-summary { color: var(--text-muted); font-size: 10px; }
    .audit-group { min-width: 0; padding: 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-solid); }
    .audit-group h3 { margin-bottom: 7px; color: var(--text-muted); font-size: 10px; font-weight: 650; text-transform: uppercase; letter-spacing: .04em; }
    .audit-color-list { display: flex; flex-direction: column; gap: 4px; }
    .audit-color { display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; align-items: center; gap: 8px; width: 100%; padding: 4px; border: 0; border-radius: 5px; color: var(--text); background: transparent; text-align: left; cursor: copy; }
    .audit-color:hover { background: var(--btn-hover); }
    .audit-swatch { width: 16px; height: 16px; border: 1px solid var(--border); border-radius: 4px; }
    .audit-color code, .audit-asset-info code { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 10px var(--font-mono); }
    .audit-color small, .audit-font-heading span, .audit-font-combos small { color: var(--text-muted); font-size: 9px; }
    .audit-font-card, .audit-asset-card { min-width: 0; padding: 9px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-solid); }
    .audit-font-card { display: flex; flex-direction: column; gap: 6px; }
    .audit-font-heading { display: flex; justify-content: space-between; gap: 8px; color: var(--text); font-size: 10px; }
    .audit-font-heading strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .audit-font-preview { overflow: hidden; color: var(--text); font-size: 20px; text-overflow: ellipsis; white-space: nowrap; }
    .audit-font-combos { display: flex; flex-wrap: wrap; gap: 5px; }
    .audit-font-combos > span { padding: 2px 5px; border-radius: 4px; background: var(--bg-subtle); color: var(--text-muted); font-size: 9px; }
    .audit-assets { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
    .audit-asset-card { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 9px; }
    .asset-preview { width: 76px; height: 66px; object-fit: contain; border: 1px solid var(--border-subtle); border-radius: 5px; background: var(--bg-subtle); }
    .asset-preview-empty { display: grid; place-items: center; color: var(--text-muted); font-size: 8px; }
    .audit-asset-info { display: flex; flex-direction: column; gap: 4px; min-width: 0; color: var(--text-muted); font-size: 9px; }
    .audit-asset-info strong { color: var(--text); font-size: 10px; }
    .audit-asset-actions { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 3px; }
    .audit-asset-actions .btn-secondary { padding: 3px 6px; font-size: 9px; }
    .audit-issues, .change-list, .animation-list { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .audit-issue, .change-entry, .animation-card { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 8px; border: 1px solid var(--border); border-radius: 7px; color: var(--text); background: var(--bg-solid); text-align: left; }
    button.audit-issue { width: 100%; cursor: pointer; }
    button.audit-issue:hover { border-color: var(--accent); background: var(--bg-subtle); }
    .audit-issue code, .change-entry code { overflow-wrap: anywhere; font: 10px/1.45 var(--font-mono); }
    .audit-issue span, .change-entry small { color: var(--text-muted); font-size: 9px; }
    .audit-issue .issue-type { color: var(--accent); font-weight: 700; }
    .audit-issue small { overflow: hidden; color: var(--text-muted); text-overflow: ellipsis; white-space: nowrap; }
    .audit-overview-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(58px, 1fr)); gap: 6px; }
    .audit-overview-stats > div { display: flex; flex-direction: column; gap: 2px; padding: 8px; border: 1px solid var(--border); border-radius: 7px; background: var(--bg-solid); }
    .audit-overview-stats strong { color: var(--text); font-size: 16px; }
    .audit-overview-stats span { color: var(--text-muted); font-size: 8px; }
    .audit-actions { display: flex; flex-wrap: wrap; gap: 6px; }
    .forced-state-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
    .forced-state-list label { display: flex; align-items: center; gap: 5px; padding: 6px; border: 1px solid var(--border); border-radius: 6px; color: var(--text); background: var(--bg-solid); font: 10px var(--font-mono); }
    .forced-state-list input { accent-color: var(--accent); }
    .animation-rate { display: flex; align-items: center; gap: 8px; color: var(--text-muted); font-size: 10px; }
    .animation-rate select { padding: 3px 6px; border: 1px solid var(--border); border-radius: 5px; color: var(--text); background: var(--bg-solid); }

    .action-row { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
    .audit-nav { margin-top: 7px; }
    .primary-actions { margin-top: 12px; }
    .tool-group { margin-top: 8px; border-top: 1px solid var(--border-subtle); }
    .tool-group summary { display: flex; align-items: center; justify-content: space-between; padding: 8px 2px 5px; color: var(--text-muted); cursor: pointer; font-size: 11px; font-weight: 600; list-style: none; }
    .tool-group summary::-webkit-details-marker { display: none; }
    .tool-group summary::after { content: "+"; color: var(--text-muted); font-size: 14px; font-weight: 400; }
    .tool-group[open] summary::after { content: "−"; }
    .tool-group .action-row { margin: 2px 0 10px; gap: 6px; }
    .tool-group .btn-secondary { font-size: 11px; padding: 5px 8px; }
    .tool-group-title { padding: 8px 2px 5px; color: var(--text-muted); font-size: 11px; font-weight: 600; }
    .element-tool-group { min-width: 0; }
    .element-tools-row { flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; margin: 2px 0 10px; padding: 2px 2px 8px; gap: 6px; scrollbar-width: thin; scrollbar-color: var(--border) transparent; }
    .element-tools-row > button { flex: 0 0 auto; white-space: nowrap; }
    .element-tools-row::-webkit-scrollbar { height: 6px; }
    .element-tools-row::-webkit-scrollbar-thumb { background: var(--border); border-radius: 6px; }
    .btn-primary {
      background: var(--accent); color: var(--accent-fg); border: none; border-radius: 9px;
      padding: 7px 14px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer;
      transition: transform 120ms, box-shadow 120ms, opacity 120ms;
    }
    .btn-primary:hover { opacity: 0.92; box-shadow: var(--ring); }
    .btn-primary:active { transform: scale(0.97); }
    .btn-secondary {
      background: transparent; color: var(--text); border: 1px solid var(--border); border-radius: 9px;
      padding: 6px 12px; font: inherit; font-size: 12px; font-weight: 500; cursor: pointer;
      transition: background 120ms, border-color 120ms;
    }
    .btn-secondary:hover:not(:disabled) { background: var(--btn-hover); border-color: var(--accent); }
    .btn-secondary:disabled { opacity: 0.4; cursor: not-allowed; }
    button:focus-visible, summary:focus-visible, a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

    .sec-title {
      display: flex; align-items: center; gap: 8px;
      font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em;
      color: var(--text-muted); text-transform: uppercase; margin-bottom: 10px;
    }
    .sec, .sec-body { min-width: 0; }
    .sec-title::before { content: ""; width: 3px; height: 11px; border-radius: 2px; background: var(--accent); }
    .kv-grid { display: grid; grid-template-columns: 84px 1fr; gap: 9px 12px; align-items: center; font-size: 12px; }
    .kv-k { color: var(--text-muted); }
    .kv-v { color: var(--text); font-weight: 500; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .kv-v code { font-family: var(--font-mono); font-size: 11.5px; }
    .swatch { width: 14px; height: 14px; border-radius: 5px; border: 1px solid var(--border); display: inline-block; flex-shrink: 0; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.15); }
    .badge-aa {
      font-size: 10px; font-weight: 700; padding: 1px 7px; border-radius: 99px;
      background: rgba(34, 197, 94, 0.14); color: #16a34a;
    }
    .badge-fail { background: rgba(239, 68, 68, 0.14); color: #ef4444; }

    /* Collapsible sections, specimen, contrast meter, click-to-copy */
    .sec-toggle {
      width: 100%; background: transparent; border: 0; cursor: pointer; font-family: inherit;
      justify-content: space-between; padding: 0; text-align: left;
    }
    .sec-toggle > span:first-child { display: flex; align-items: center; gap: 8px; }
    .sec-toggle > span:first-child::before { content: ""; width: 3px; height: 11px; border-radius: 2px; background: var(--accent); }
    .sec-toggle.sec-title::before { display: none; }
    .sec-toggle:hover { color: var(--text); }
    .chev { transition: transform 160ms; font-size: 11px; }
    .sec.collapsed .chev { transform: rotate(-90deg); }
    .sec.collapsed .sec-body { display: none; }
    .sec.collapsed .sec-title { margin-bottom: 0; }
    .specimen-row {
      display: flex; align-items: center; gap: 14px; margin-bottom: 14px; padding: 12px 14px;
      border: 1px solid var(--border); border-radius: 12px; background: var(--bg-subtle);
    }
    .specimen { font-size: 34px; line-height: 1; min-width: 52px; text-align: center; }
    .specimen-meta { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .specimen-meta strong { font-size: 13px; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .specimen-meta span, .muted-sm { color: var(--text-muted); font-size: 11px; font-weight: 400; }
    .contrast-cell { flex-direction: column; align-items: stretch; gap: 6px; }
    .meter { position: relative; height: 5px; border-radius: 99px; background: var(--border); overflow: hidden; }
    .meter i { position: absolute; inset: 0 auto 0 0; border-radius: 99px; background: #16a34a; }
    .meter i.bad { background: #ef4444; }
    .meter b { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--bg-solid); opacity: 0.9; }
    .copyable { cursor: copy; border-radius: 6px; padding: 1px 4px; margin: -1px -4px; transition: background 120ms; }
    .copyable:hover { background: var(--btn-hover); }

    /* Box Model Diagram */
    .bm-margin {
      background: rgba(246, 178, 107, 0.25); border: 1px solid rgba(217, 119, 6, 0.45);
      padding: 8px 12px; border-radius: 10px; text-align: center;
      font-size: 10.5px; font-family: var(--font-mono); position: relative; color: var(--text);
    }
    .bm-label { position: absolute; left: 5px; top: 3px; font-size: 8.5px; opacity: 0.7; }
    .bm-border {
      background: rgba(255, 229, 153, 0.30); border: 1px solid rgba(202, 138, 4, 0.45);
      padding: 8px 12px; margin-top: 4px; border-radius: 8px; position: relative;
    }
    .bm-padding {
      background: rgba(147, 196, 125, 0.30); border: 1px solid rgba(22, 163, 74, 0.45);
      padding: 8px 12px; margin-top: 4px; border-radius: 7px; position: relative;
    }
    .bm-content {
      background: rgba(59, 130, 246, 0.22); border: 1px solid rgba(59, 130, 246, 0.55);
      padding: 6px; margin-top: 4px; border-radius: 6px; font-weight: 600;
    }
    .bm-mid { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
    .bm-value { display: inline-flex; align-items: center; border-radius: 3px; padding: 0 2px; cursor: text; font: inherit; font-variant-numeric: tabular-nums; text-decoration: underline dotted var(--text-muted); text-underline-offset: 3px; }
    .bm-value:hover { color: var(--accent); background: var(--btn-hover); }
    .bm-value:focus-visible, .css-value[data-css-edit]:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 3px; }

    .layout-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 9px; }
    .layout-kind { padding: 2px 7px; border: 1px solid var(--border); border-radius: 99px; color: var(--accent); font-size: 10px; font-weight: 650; }
    .layout-toolbar label { display: flex; align-items: center; gap: 6px; color: var(--text-muted); font-size: 10px; }
    .layout-toolbar select { max-width: 150px; padding: 4px 6px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg-solid); color: var(--text); font: 11px var(--font-mono); }
    .layout-fields { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
    .layout-field { display: flex; flex-direction: column; gap: 3px; min-width: 0; color: var(--text-muted); font-size: 9.5px; }
    .layout-field input { min-width: 0; width: 100%; padding: 5px 6px; border: 1px solid var(--border); border-radius: 5px; outline: 0; background: var(--bg-solid); color: var(--text); font: 10px var(--font-mono); }
    .layout-field input:focus, .layout-toolbar select:focus { border-color: var(--accent); box-shadow: var(--ring); }
    .layout-field input.invalid { border-color: #b3261e; }

    .matched-rules { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
    .matched-rules-note, .matched-rule-origin { color: var(--text-muted); font-size: 9.5px; line-height: 1.45; }
    .matched-rule { min-width: 0; overflow: hidden; border: 1px solid var(--border); border-radius: 7px; background: var(--bg-solid); }
    .matched-rule-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; padding: 6px 8px; }
    .matched-rule-header code { min-width: 0; overflow: hidden; color: var(--text); font: 10px var(--font-mono); text-overflow: ellipsis; white-space: nowrap; }
    .rule-effect { flex: 0 0 auto; padding: 2px 5px; border-radius: 99px; font-size: 8px; font-weight: 650; }
    .rule-effect.true { color: #137333; background: #e6f4ea; }
    .rule-effect.false { color: #b3261e; background: #fce8e6; }
    .rule-effect.empty { color: var(--text-muted); background: var(--bg-subtle); }
    .inline-fallback-chip { flex: 0 0 auto; padding: 2px 5px; border: 1px solid #f0b429; border-radius: 99px; color: #8a5a00; background: #fff8e1; font-size: 8px; }
    #panel[data-theme="black"] .inline-fallback-chip { color: #fcd34d; background: #29200a; border-color: #6b4f12; }
    #panel[data-theme="black"] .rule-effect.true { color: #bbf7d0; background: #12301d; }
    #panel[data-theme="black"] .rule-effect.false { color: #fecaca; background: #351515; }
    .matched-rule-states { display: flex; flex-wrap: wrap; gap: 4px; padding: 0 8px 5px; }
    .rule-chip { padding: 1px 5px; border: 1px solid var(--border); border-radius: 99px; color: var(--text-muted); font-size: 8px; }
    .rule-chip.inactive { color: #b3261e; border-color: #f1b8b5; }
    .matched-rule-origin { overflow: hidden; padding: 5px 8px; border-bottom: 1px solid var(--border-subtle); text-overflow: ellipsis; white-space: nowrap; }
    .matched-code { min-width: 0; max-height: 180px; overflow: auto; padding: 8px; background: var(--code-bg); color: var(--code-fg); font: 10px/1.65 var(--font-mono); white-space: pre-wrap; overflow-wrap: anywhere; }
    .matched-code code { display: block; min-width: 0; }
    .matched-view { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
    .matched-filters { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
    .matched-filters > input, .matched-filter-row select { min-width: 0; width: 100%; padding: 7px 8px; border: 1px solid var(--border); border-radius: 6px; outline: 0; background: var(--bg-solid); color: var(--text); font: 10px var(--font-ui); }
    .matched-filters > input:focus, .matched-filter-row select:focus { border-color: var(--accent); box-shadow: var(--ring); }
    .matched-filter-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 7px; }
    .matched-filter-row label { display: flex; flex-direction: column; gap: 3px; min-width: 0; color: var(--text-muted); font-size: 9px; }
    .state-filter, .category-filter { min-width: 0; border: 1px solid var(--border); border-radius: 6px; padding: 6px 8px; }
    .state-filter summary, .category-filter summary { color: var(--text); cursor: pointer; font-size: 10px; font-weight: 600; }
    .state-filter summary span, .category-filter summary span { color: var(--text-muted); font-weight: 400; }
    .state-options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; max-height: 120px; overflow: auto; padding-top: 8px; }
    .state-options label, .category-options label { display: flex; align-items: center; gap: 4px; min-width: 0; color: var(--text-muted); font-size: 9px; }
    .state-options input, .category-options input { flex: 0 0 auto; width: 12px; height: 12px; margin: 0; accent-color: var(--accent); }
    .category-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; padding-top: 8px; }
    .category-options label.selected { color: var(--text); text-decoration: underline; text-decoration-color: var(--accent); text-underline-offset: 3px; }
    .search-hit { padding: 0 1px; border-radius: 2px; background: #ffe58f; color: #202124; }
    #panel[data-theme="black"] .search-hit { background: #664d03; color: #fff7cc; }
    .matched-result-count { color: var(--text-muted); font-size: 9px; }

    /* Code box */
    .code-box {
      background: var(--code-bg); color: var(--code-fg);
      padding: 14px; border-radius: 8px; border: 1px solid var(--border);
      font-family: var(--font-mono);
      font-size: 11.5px; line-height: 1.8; white-space: pre-wrap; overflow-wrap: anywhere;
      width: 100%; min-width: 160px; max-width: 100%; height: 200px; min-height: 100px; max-height: 60vh;
      resize: both; scrollbar-width: thin; overflow: auto;
    }
    .code-box code { display: block; min-width: 0; }
    .css-line { position: relative; display: flex; align-items: flex-start; min-width: 0; padding-right: 22px; }
    .css-line-content { min-width: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .css-line-copy { position: absolute; top: 0; right: 0; width: 20px; height: 22px; padding: 0; border: 0; border-radius: 4px; background: var(--code-bg); color: var(--text-muted); font: 12px var(--font-ui); cursor: pointer; opacity: .5; }
    .css-line-copy:hover, .css-line-copy:focus-visible { color: var(--text); background: var(--btn-hover); opacity: 1; }
    .css-panel-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-width: 0; margin-bottom: 6px; color: var(--text-muted); font-size: 10px; }
    .css-panel-toolbar > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .css-panel-toolbar button { flex: 0 0 auto; border: 1px solid var(--border); border-radius: 6px; padding: 3px 7px; color: var(--text); background: var(--bg-subtle); font: inherit; cursor: pointer; }
    .css-selector { color: var(--syntax-selector); }
    .css-property { color: var(--syntax-property); }
    .css-punctuation { color: var(--syntax-punctuation); }
    .css-value { color: var(--syntax-value); }
    .css-value[data-css-edit] { cursor: pointer; border-radius: 2px; text-decoration: underline dotted currentColor; text-underline-offset: 3px; }
    .css-value[data-css-edit]:hover { background: rgba(96, 165, 250, 0.16); }
    #panel[data-theme="black"] .css-value[data-css-edit]:hover { background: rgba(255, 255, 255, 0.12); }
    .css-unit {
      text-decoration: underline dotted rgba(253, 224, 71, 0.8);
      text-underline-offset: 3px;
      cursor: help;
    }
    .css-important { color: var(--text-muted); font-size: .9em; }
    .matched-code .css-value[data-css-edit] { cursor: text; border-radius: 2px; }
    .matched-code .css-value[data-css-edit]:hover { outline: 1px solid var(--accent); outline-offset: 1px; }
    .css-editor.invalid { border-color: #ef4444; }
    .css-editor { width: min(190px, 100%); padding: 2px 4px; border: 1px solid var(--accent); border-radius: 3px; background: var(--code-bg); color: var(--code-fg); font: inherit; }
    .css-edit-actions { display: flex; gap: 8px; margin-top: 10px; }
    .css-edit-actions button { background: transparent; border: 1px solid var(--border); color: var(--text); border-radius: 8px; padding: 5px 10px; font: inherit; font-size: 11px; cursor: pointer; }
    .css-edit-actions button:disabled { opacity: .45; cursor: default; }
    .override-scope { margin: 8px 0 12px; color: var(--text-muted); font-size: 10px; line-height: 1.5; overflow-wrap: anywhere; }
    .override-scope code { color: var(--text); font: 10px var(--font-mono); }
    .new-rule-form { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 9px; }
    .new-rule-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; color: var(--text-muted); font-size: 10px; }
    .new-rule-field input { width: 100%; min-width: 0; padding: 7px 8px; border: 1px solid var(--border); border-radius: 6px; outline: 0; background: var(--bg-solid); color: var(--text); font: 11px var(--font-mono); }
    .new-rule-field input:focus { border-color: var(--accent); box-shadow: var(--ring); }
    .new-rule-actions { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; }
    .new-rule-error { min-width: 0; color: #b3261e; font-size: 10px; }

    @media (max-width: 380px) {
      #panel { width: calc(100vw - 16px); }
      .topbar { padding: 8px; }
      .win-btns { gap: 0; }
      .icon-btn { width: 25px; }
      #body { padding: 10px; gap: 12px; }
      .react-source { padding: 9px; }
      .source-tree { padding-left: 7px; }
      .source-tree-child { margin-left: 5px; padding-left: 5px; }
      .source-tree-entry { gap: 3px; }
      .source-copy, .source-open { font-size: 9px; }
      .matched-filter-row { grid-template-columns: minmax(0, 1fr); }
      .state-options { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .category-options { grid-template-columns: minmax(0, 1fr); }
      .code-box { padding: 9px; font-size: 10px; min-width: 0; }
      .new-rule-form { grid-template-columns: minmax(0, 1fr); }
      .new-rule-actions { grid-column: 1; }
      .layout-fields { grid-template-columns: minmax(0, 1fr); }
    }
    @media (hover: none) {
      .css-line-copy { opacity: 1; }
    }

    /* Footer */
    .footer {
      padding: 10px 14px;
      border-top: 1px solid var(--border);
      background: var(--bg-subtle);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 11px;
      color: var(--text-muted);
    }
    #status-txt { min-width: 0; overflow-wrap: anywhere; }
    .footer-links { display: inline-flex; align-items: center; gap: 10px; flex: 0 0 auto; }
    .repo-link { color: inherit; text-decoration: none; }
    .repo-link:hover { color: var(--text); text-decoration: underline; }
    .sponsor-link { display: inline-flex; align-items: center; gap: 4px; padding: 3px 6px; border: 1px solid var(--border); border-radius: 6px; color: var(--text); text-decoration: none; white-space: nowrap; }
    .sponsor-link:hover { border-color: var(--accent); color: var(--accent); background: var(--btn-hover); }
    .sponsor-link:focus-visible, .repo-link:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }

    /* Toast */
    .toast {
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
      background: var(--toast-bg); color: var(--toast-fg); padding: 9px 16px; border-radius: 6px;
      border: 1px solid var(--border);
      font-family: var(--font-ui); font-size: 12px; font-weight: 500; box-shadow: 0 10px 30px rgba(0,0,0,0.35);
      display: none; z-index: 30;
    }

    /* Precision inspector refinements */
    #panel { --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-6: 24px; }
    #panel ::selection { background: var(--accent-soft); color: var(--text); }
    #panel :focus-visible, #mini-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; box-shadow: var(--ring); }
    .icon-btn { width: 30px; height: 30px; border-radius: 7px; }
    .icon-btn svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.65; stroke-linecap: round; stroke-linejoin: round; }
    .topbar { padding: 10px 12px; }
    .brand { font-size: 13px; letter-spacing: -.02em; }
    #body { padding: 14px; gap: 16px; }
    #panel.docked .icon-btn { width: 42px; height: 42px; }
    .repo-link { color: var(--text-muted); }
    .tool-group { border-color: var(--border-subtle); }
    .tool-group > summary { min-height: 38px; font-weight: 600; color: var(--text); }
    .btn-primary, .btn-secondary, .action-row button, .css-edit-actions button { min-height: 34px; border-radius: 7px; font-weight: 550; }
    .btn-primary { box-shadow: none; }
    .btn-secondary, .action-row button, .css-edit-actions button { border-color: var(--border); }
    .btn-secondary:hover, .action-row button:hover, .css-edit-actions button:not(:disabled):hover { border-color: var(--accent); color: var(--accent); }
    .selector-title { font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
    .react-mark { display: inline-grid; place-items: center; width: 16px; height: 16px; margin-right: 3px; border: 1px solid currentColor; border-radius: 4px; font-size: 9px; font-weight: 700; }
    .section-title { letter-spacing: -.01em; }
    .code-box, .matched-code, .source-tree, .react-source { border-radius: 8px; }
    .new-rule-field input, .layout-toolbar select, .matched-filter-row input { min-height: 34px; }
    #body::-webkit-scrollbar { width: 8px; }
    #body::-webkit-scrollbar-thumb { background: var(--border); border: 2px solid var(--bg); border-radius: 8px; }
    #body::-webkit-scrollbar-thumb:hover { background: var(--text-muted); }
    @media (max-width: 380px) {
      #panel { width: calc(100vw - 12px); max-height: calc(100vh - 12px); }
      .topbar { padding: 8px 6px; }
      .win-btns { gap: 1px; }
      .icon-btn { width: 26px; height: 30px; }
      #body { padding: 12px; }
    }
    @media (prefers-reduced-motion: reduce) {
      #panel *, #mini-toggle { scroll-behavior: auto !important; transition-duration: .01ms !important; animation-duration: .01ms !important; }
    }
  `;
})();
