# CSS Editing, Source Preview, and Stage 3 Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement inline. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add DevTools-style editing and suggestions to matched CSS declarations, source previews and full-file opening to the React tree, and page-wide Colors, Fonts, and Assets views.

**Architecture:** Keep the extension build-free. `utils.js` will retain editable CSS rule handles and collect page/source data; `panel.js` will render and coordinate editors, source previews, and audits; `styles.js` will style the new interactions. Existing content callbacks refresh the overlay after style changes.

**Tech Stack:** Firefox Manifest V3, plain JavaScript, Shadow DOM, CSSOM, `fetch`, and source maps already exposed by the inspected page.

**Spec:** `docs/superpowers/specs/2026-11-27-devtools-style-css-editing.md` and `docs/superpowers/specs/2026-11-27-source-preview-and-stage-3.md`.

## Global Constraints

- Keep the extension build-free and dependency-free.
- CSS edits are temporary to the current page and resettable; never write to application source files.
- Shared CSS rule edits affect every element matching the rule; read-only rules fall back to a marked inline override on the pinned element.
- Source text comes only from same-origin URLs or accessible source-map contents; otherwise report it unavailable.
- Page-wide audit results are read-only and are rescanned on demand.
- Do not add permissions or send page data outside the browser.
- Per developer instruction, do not add or run tests; use syntax and diff checks only.

## Review Focus

- CSS custom properties and vendor-prefixed declarations remain editable.
- Read-only or cross-origin rules fall back without breaking the inspector.
- Repeated edits and Reset restore the original declaration and priority.
- Source paths that cannot be fetched or found in a map show a clear unavailable message.
- Assets without dimensions, SVG without an image URL, and empty audit categories render safely.

### Task 1: Matched CSS declaration editor and suggestions

**Files:**
- Modify: `src/utils.js`
- Modify: `src/panel.js`
- Modify: `src/styles.js`

**Deliverable:** Keep each matched declaration's CSSStyleDeclaration reference; let every property value enter a validated editor; show common and page-observed datalist suggestions; apply rule edits live, visibly fall back to inline style when rule mutation fails, and support Copy Changes and Reset for the edits.

### Task 2: React source excerpts and full-file view

**Files:**
- Modify: `src/utils.js`
- Modify: `src/panel.js`
- Modify: `src/styles.js`

**Deliverable:** Load source through an available source URL or source map, show a short excerpt around each tree entry, let the user choose the previewed entry, and open the complete file in a new tab with the source line highlighted. Show a clear unavailable state if source text is absent.

### Task 3: Colors and Fonts audits

**Files:**
- Modify: `src/utils.js`
- Modify: `src/panel.js`
- Modify: `src/styles.js`

**Deliverable:** Add page-wide Colors and Fonts views with role/family counts, copyable colors, font specimen previews, sizes and weights, and rescan controls.

### Task 4: Assets audit

**Files:**
- Modify: `src/utils.js`
- Modify: `src/panel.js`
- Modify: `src/styles.js`

**Deliverable:** List image elements, CSS background images, and inline SVG with previews and available dimensions; copy image URLs and SVG markup; support rescanning.

### Task 5: Integration review

**Files:**
- Review: `src/utils.js`, `src/panel.js`, `src/styles.js`

- [ ] Run `node --check` on each changed JavaScript file.
- [ ] Run `git diff --check` and inspect the full diff for the four deliverables and safe empty states.
