# ZenSpect (Stage 2 — v1.0.0)

Clean, open-source CSS, box-model & React component inspector for **Zen Browser** (Firefox Manifest V3). Zero tracking, zero network requests, zero build step.

## Stage 1 Features
- **Modern Light & Dark UI** (`☀`/`☾` toggle, auto-detects system preference)
- **Draggable & Dockable Panel** (drag header anywhere or snap Left/Right with `⇄`)
- **Pause Mode (`⏸`)** to interact with menus/modals without closing ZenSpect
- **Hover Pill & 4-Layer Box Model Overlay** (Margin, Border, Padding, Content)
- **Click-to-Pin + `↑ Parent` traversal** + Two-stage `Esc` (unpin -> close)
- **Inspect Readout**: Selector, dimensions, **React component name (`⚛`)**, Typography, WCAG Contrast (`AAA`/`AA`), Colors, Visual Box Model Diagram, and one-click **Copy CSS**
- **React Source Tree**: Up to three project-owned React render owners, with relative paths, line numbers, props peek, path copy, and VS Code links when local paths are available
- **Live CSS Editing**: Click supported CSS values to edit them, use arrow keys (`Shift` for 10-unit steps), copy only changes, or reset the selected element

## How to Load in Zen Browser
1. Extract this ZIP folder.
2. Open Zen Browser and navigate to `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on...** and select `manifest.json`.
4. Press **`Alt + Shift + S`** (or click the ZenSpect toolbar icon) on any tab.

## Stage 3 Features
- **Editable matched CSS rules** with live updates, value suggestions, change history, and reset controls.
- **React source previews** with same-origin/source-map loading and full-file views when source is available.
- **Page-wide Colors, Fonts, and Assets audits**, including copying asset URLs and inline SVG markup.

## Stage 4 Features
- **Alt-hover distance guides** for spacing between an element and its parent.
- **Flex/Grid item overlays** with child indexes, computed gap, and layout properties in the inspector.
- **Z-index and stacking-context readout** in the hover details.

## DevTools-Inspired Tools
- **Accessibility audit** for low-contrast text, missing image alt text or control names, and small interactive targets; results highlight and select the affected element.
- **CSS overview** with stylesheet rule counts, unmatched static selectors, and media-query usage.
- **Forced pseudo-state preview** for common states such as `:hover`, `:focus`, and `:active` using accessible page stylesheets.
- **Animation inspector** to pause, play, reverse, and change the speed of Web Animations API animations.
- **Changes view** with a readable list of live CSS edits, reset controls, and optional page-scoped overrides saved in extension storage.
- **Draggable floating restore button** when the panel is minimized.
- **Pinned outline settings** for color, thickness, opacity, and visibility.

Saved overrides are stored locally by page path and applied as inline styles on future visits. They do not modify application source files. Accessibility checks and forced state previews are best-effort page-level diagnostics, not full replacements for browser DevTools or assistive-technology testing.
