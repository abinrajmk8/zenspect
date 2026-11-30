# React Source Preview and Stage 3 Audits

## Intent

Extend the existing inspector with useful context from React source files and page-wide Colors, Fonts, and Assets audits.

## Goals

- Show a short source excerpt around each React call-tree file and emphasize the source line.
- Provide a full-file view in a new tab with that line highlighted when source text is available; report clearly when it cannot be retrieved.
- Add page-wide Colors, Fonts, and Assets views with a rescan action.
- Colors groups unique colors by background, text, and border roles, with counts and copyable values.
- Fonts lists families and counts, with preview text and sizes/weights in use.
- Assets covers images, CSS background images, and inline SVG, including preview, dimensions or URL, and copy actions where applicable.
- Keep the extension build-free and use page-visible data only; do not request new host permissions.

## Implementation choices

- Read source text from a same-origin source URL or from accessible source maps; show an unavailable state when neither exposes source content.
- Keep audits read-only and scan the current document when opened or rescanned.
- Add Colors, Fonts, and Assets as panel views that use the existing panel navigation and styling system.

## Non-goals

- Opening local filesystem paths directly from the extension.
- Editing project source files, uploading audit data, or persisting scan results.
- Recovering source content from inaccessible or production assets that omit it.
