# ZenSpect User Guide

ZenSpect is a page inspector for Chrome, Firefox, and Zen Browser. It runs in the current tab and adds a floating panel above the page. It does not send page contents or inspection data to a server.

## Start and stop

Use **Alt+Shift+Z** or the ZenSpect toolbar button to open or close the inspector. The first press starts hover inspection. Click an element to pin it; press **Esc** once to unpin it and again to close the inspector.

## Inspect elements

- Hover an element to see its selector, size, styles, and box model.
- Click to pin an element. Use **Parent** to move up the DOM tree.
- Use **Pause** to interact with the page while keeping the inspector open.
- Hold **Alt** to show distance guides. Flex and grid layouts also show item markers and layout details.
- Click supported CSS values to edit them temporarily. Use the Changes view to reset edits or save page-scoped overrides in local extension storage.
- Use the element tools to inspect matched CSS, force common pseudo states, preview React source, and review temporary changes.
- Use page audits to inspect accessibility issues, colors, fonts, assets, stylesheets, and animations. Audit results are best-effort diagnostics.

## Themes and settings

The interface starts in VS Code Light+ or Dark+ according to the browser's system color preference. Use the sun/moon button to switch themes for the current inspector session.

Settings include interface font size, hover overlay opacity, and pinned outline visibility, color, thickness, and opacity. The default keyboard shortcut can be changed in the browser's extension shortcut settings: `about:addons → Manage Extension Shortcuts` in Firefox/Zen Browser or `chrome://extensions/shortcuts` in Chrome.

## Local data

ZenSpect uses extension local storage for display settings and optional saved CSS overrides. Overrides are keyed by page origin and path and reapply to matching elements on later visits. They change page styles in the browser only; they do not edit a site's source files. Remove saved overrides from the Changes view.

The extension requests `activeTab`, `scripting`, and `storage` permissions. Inspection data is kept in the current browser session unless saved as an override.

## Limitations

- React source paths depend on debug information or accessible source maps from the inspected page.
- Cross-origin files and pages that do not expose source text cannot be previewed.
- Pseudo-state emulation replays accessible CSS rules and may not reproduce browser-native behavior exactly.
- Accessibility checks report common issues and are not a replacement for assistive technology testing.
