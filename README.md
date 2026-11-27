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

## Roadmap
- **Stage 3**: Page-wide **Colors**, **Fonts**, and **Assets** (IMG + inline SVG copy) tabs.
- **Stage 4**: `Alt`-hover **Distance & Alignment Guides**, Flex/Grid visualizers, and Z-index / stacking context inspection.
