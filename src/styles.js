(() => {
  window.__ZenSpect = window.__ZenSpect || {};

  window.__ZenSpect.CSS = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    :host {
      --bg: #ffffff;
      --bg-subtle: #fafafa;
      --border: #e4e4e7;
      --border-subtle: #f4f4f5;
      --text: #09090b;
      --text-muted: #71717a;
      --accent: #09090b;
      --accent-fg: #ffffff;
      --btn-hover: #f4f4f5;
      --code-bg: #111113;
      --code-fg: #e4e4e7;
      --shadow: 0 12px 36px rgba(0, 0, 0, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.04);
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      font-size: 12px;
      color: var(--text);
      font-variant-numeric: tabular-nums;
    }

    #panel.dark {
      --bg: #111113;
      --bg-subtle: #18181b;
      --border: #27272a;
      --border-subtle: #1f1f23;
      --text: #fafafa;
      --text-muted: #a1a1aa;
      --accent: #fafafa;
      --accent-fg: #09090b;
      --btn-hover: #27272a;
      --code-bg: #09090b;
      --code-fg: #e4e4e7;
      --shadow: 0 16px 40px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.08);
    }

    /* Box model overlays */
    .box-layer { position: fixed; pointer-events: none; display: none; }
    #ov-margin { background: rgba(246, 178, 107, 0.24); }
    #ov-border { background: rgba(255, 229, 153, 0.28); }
    #ov-padding { background: rgba(147, 196, 125, 0.30); }
    #ov-content { background: rgba(59, 130, 246, 0.26); }
    #ov-outline { position: fixed; pointer-events: none; border: 1.5px solid #3b82f6; display: none; }

    /* Compact hover pill */
    #hover-pill {
      position: fixed;
      display: none;
      align-items: center;
      gap: 7px;
      background: #111113;
      color: #fafafa;
      padding: 5px 9px;
      border-radius: 6px;
      border: 1px solid rgba(255,255,255,0.12);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      box-shadow: 0 6px 20px rgba(0,0,0,0.35);
      pointer-events: none;
      white-space: nowrap;
      z-index: 10;
    }
    .pill-tag { color: #ffffff; font-weight: 600; }
    .pill-dim { color: #a1a1aa; }
    .pill-font { color: #93c5fd; }
    .pill-swatch { width: 10px; height: 10px; border-radius: 2px; border: 1px solid rgba(255,255,255,0.35); display: inline-block; }

    /* Floating Panel */
    #panel {
      position: fixed;
      top: 16px;
      right: 16px;
      width: 316px;
      max-height: calc(100vh - 32px);
      background: var(--bg);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 12px;
      box-shadow: var(--shadow);
      display: flex;
      flex-direction: column;
      pointer-events: auto;
      overflow: hidden;
      z-index: 20;
    }
    #panel.left { right: auto; left: 16px; }

    /* Header (Draggable) */
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-subtle);
      cursor: grab;
      user-select: none;
    }
    .topbar:active { cursor: grabbing; }
    .brand { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 13px; letter-spacing: -0.01em; }
    .brand-mark {
      width: 14px; height: 14px; border-radius: 4px;
      background: var(--accent); color: var(--accent-fg);
      display: flex; align-items: center; justify-content: center;
      font-size: 9px; font-weight: 800;
    }
    .stage-badge {
      font-size: 9.5px; font-weight: 600; padding: 1px 5px;
      border-radius: 4px; border: 1px solid var(--border);
      color: var(--text-muted);
    }

    .win-btns { display: flex; align-items: center; gap: 3px; }
    .icon-btn {
      background: transparent; border: none; cursor: pointer;
      width: 26px; height: 26px; border-radius: 6px;
      display: flex; align-items: center; justify-content: center;
      color: var(--text-muted); font-size: 13px; transition: background 120ms, color 120ms;
    }
    .icon-btn:hover { background: var(--btn-hover); color: var(--text); }
    .icon-btn.active { background: #ef4444; color: #ffffff; }

    /* Body */
    #body {
      padding: 12px;
      overflow-y: auto;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .empty-state {
      text-align: center;
      padding: 28px 12px;
      color: var(--text-muted);
      line-height: 1.5;
    }

    .selector-title {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px; font-weight: 600; color: var(--text); word-break: break-all;
    }
    .sub-dim { font-size: 11px; color: var(--text-muted); margin-top: 3px; display: flex; align-items: center; gap: 6px; }
    .pin-chip {
      font-size: 10px; font-weight: 600; padding: 1px 6px; border-radius: 99px;
      background: rgba(59, 130, 246, 0.14); color: #3b82f6;
    }
    .react-pill {
      display: inline-flex; align-items: center; gap: 4px; margin-top: 6px; padding: 2px 7px;
      background: rgba(14, 165, 233, 0.12); color: #0ea5e9;
      border: 1px solid rgba(14, 165, 233, 0.28);
      border-radius: 5px; font-family: monospace; font-size: 11px; font-weight: 600;
    }
    .react-source { margin-top: 8px; padding: 8px; border: 1px solid var(--border); border-radius: 7px; background: var(--bg-subtle); }
    .source-title { display: flex; justify-content: space-between; align-items: center; font-size: 10px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; margin-bottom: 5px; }
    .source-title span { font-size: 9px; font-weight: 500; text-transform: none; }
    .source-list { list-style: none; display: flex; flex-direction: column; gap: 4px; }
    .source-list li { display: flex; align-items: center; gap: 5px; min-width: 0; }
    .source-list code { flex: 1; min-width: 0; color: var(--text); font-size: 10px; overflow-wrap: anywhere; }
    .source-copy, .source-open { color: #60a5fa; background: transparent; border: 0; font: inherit; font-size: 9px; cursor: pointer; text-decoration: none; }
    .source-copy:hover, .source-open:hover { text-decoration: underline; }
    .source-empty { color: var(--text-muted); font-size: 10px; }
    .props-peek { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
    .prop-chip { color: var(--text-muted); background: var(--bg); border: 1px solid var(--border); border-radius: 4px; padding: 2px 5px; font: 9px ui-monospace, monospace; }
    .prop-chip b { color: var(--text); }
    .file-tree-view { display: flex; flex-direction: column; gap: 10px; }
    .file-tree-toolbar { display: flex; align-items: center; gap: 10px; color: var(--text-muted); font-size: 11px; font-weight: 600; }

    .action-row { display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
    .btn-primary {
      background: var(--accent); color: var(--accent-fg); border: none; border-radius: 6px;
      padding: 6px 11px; font-size: 11.5px; font-weight: 600; cursor: pointer;
    }
    .btn-primary:hover { opacity: 0.88; }
    .btn-secondary {
      background: transparent; color: var(--text); border: 1px solid var(--border); border-radius: 6px;
      padding: 5px 9px; font-size: 11.5px; font-weight: 500; cursor: pointer;
    }
    .btn-secondary:hover:not(:disabled) { background: var(--btn-hover); }
    .btn-secondary:disabled { opacity: 0.4; cursor: not-allowed; }

    .sec-title {
      font-size: 10px; font-weight: 700; letter-spacing: 0.06em;
      color: var(--text-muted); text-transform: uppercase; margin-bottom: 7px;
    }
    .kv-grid { display: grid; grid-template-columns: 76px 1fr; gap: 6px 8px; align-items: center; font-size: 11.5px; }
    .kv-k { color: var(--text-muted); }
    .kv-v { color: var(--text); font-weight: 500; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .swatch { width: 12px; height: 12px; border-radius: 3px; border: 1px solid var(--border); display: inline-block; flex-shrink: 0; }
    .badge-aa {
      font-size: 10px; font-weight: 700; padding: 1px 5px; border-radius: 4px;
      background: rgba(34, 197, 94, 0.14); color: #16a34a;
    }
    .badge-fail { background: rgba(239, 68, 68, 0.14); color: #ef4444; }

    /* Box Model Diagram */
    .bm-margin {
      background: rgba(246, 178, 107, 0.25); border: 1px solid rgba(217, 119, 6, 0.45);
      padding: 6px 10px; border-radius: 6px; text-align: center;
      font-size: 10px; font-family: monospace; position: relative; color: var(--text);
    }
    .bm-label { position: absolute; left: 5px; top: 3px; font-size: 8.5px; opacity: 0.7; }
    .bm-border {
      background: rgba(255, 229, 153, 0.30); border: 1px solid rgba(202, 138, 4, 0.45);
      padding: 6px 10px; margin-top: 3px; border-radius: 4px; position: relative;
    }
    .bm-padding {
      background: rgba(147, 196, 125, 0.30); border: 1px solid rgba(22, 163, 74, 0.45);
      padding: 6px 10px; margin-top: 3px; border-radius: 4px; position: relative;
    }
    .bm-content {
      background: rgba(59, 130, 246, 0.22); border: 1px solid rgba(59, 130, 246, 0.55);
      padding: 5px; margin-top: 3px; border-radius: 3px; font-weight: 600;
    }
    .bm-mid { display: flex; align-items: center; justify-content: space-between; gap: 4px; }

    /* Code box */
    .code-box {
      background: var(--code-bg); color: var(--code-fg);
      padding: 10px; border-radius: 8px; border: 1px solid var(--border);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px; line-height: 1.75; white-space: pre-wrap; overflow-wrap: anywhere;
      max-height: 165px; overflow-y: auto;
    }
    .css-selector { color: #c4b5fd; }
    .css-property { color: #93c5fd; }
    .css-punctuation { color: #a1a1aa; }
    .css-value { color: #86efac; }
    .css-value[data-css-edit] { cursor: pointer; border-radius: 2px; }
    .css-value[data-css-edit]:hover { background: rgba(96, 165, 250, 0.16); }
    .css-unit {
      text-decoration: underline dotted rgba(253, 224, 71, 0.8);
      text-underline-offset: 3px;
      cursor: help;
    }
    .css-editor { width: min(190px, 100%); padding: 2px 4px; border: 1px solid #60a5fa; border-radius: 3px; background: #18181b; color: #f4f4f5; font: inherit; }
    .css-edit-actions { display: flex; gap: 6px; margin-top: 7px; }
    .css-edit-actions button { background: transparent; border: 1px solid var(--border); color: var(--text); border-radius: 5px; padding: 4px 7px; font: inherit; font-size: 10px; cursor: pointer; }
    .css-edit-actions button:disabled { opacity: .45; cursor: default; }

    /* Footer */
    .footer {
      padding: 8px 12px;
      border-top: 1px solid var(--border);
      background: var(--bg-subtle);
      display: flex;
      justify-content: space-between;
      font-size: 10.5px;
      color: var(--text-muted);
    }

    /* Toast */
    .toast {
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
      background: #111113; color: #fafafa; padding: 7px 14px; border-radius: 8px;
      border: 1px solid rgba(255,255,255,0.12);
      font-size: 11.5px; font-weight: 500; box-shadow: 0 8px 24px rgba(0,0,0,0.3);
      display: none; z-index: 30;
    }
  `;
})();
