# ZenSpect

**Inspect, understand, and tune the page in front of you.** ZenSpect is a lightweight developer-tools extension for [Zen Browser](https://zen-browser.app/), Firefox, and Chrome. Explore an element's structure, styles, layout, and accessibility without leaving the page.

![Version 1.1.0](https://img.shields.io/badge/version-1.1.0-007acc)
![Firefox WebExtension](https://img.shields.io/badge/platform-Firefox%20WebExtension-ff7139)
![Chrome Extension](https://img.shields.io/badge/platform-Chrome%20Extension-4285f4)

Enjoying ZenSpect? [Sponsor its development on GitHub](https://github.com/sponsors/abinrajmk8).

## What you can do

### Inspect elements

Hover to inspect an element's selector, dimensions, typography, colors, and box model. Click to pin it, then move through its ancestors with **Parent**. Hold **Alt** to compare spacing with distance guides.

### Work with CSS and layout

- Edit supported CSS values live and copy the resulting rule.
- Review matched rules, filter by property or state, and preview common pseudo states such as `:hover` and `:focus`.
- Inspect flex and grid children, gaps, stacking contexts, and `z-index` values.
- Review temporary edits in **Changes**, reset them, or save page-specific overrides in this browser.

### Explore components and audit a page

- Trace React render owners and preview source when the page exposes development metadata or source maps.
- Audit accessibility basics, colors, fonts, assets, stylesheet usage, and Web Animations.
- Select audit results to locate the relevant element on the page.

### Make the inspector yours

- Choose VS Code **Light+** or **Dark+**; the initial theme follows the system color preference.
- Dock or move the floating panel, resize it, pause inspection, or minimize it to a movable restore button.
- Customize a pinned outline's color, thickness, opacity, and visibility.

## Quick use

1. Open ZenSpect with **Alt+Shift+Z** or the browser toolbar button.
2. Hover an element to inspect it; click to pin it.
3. Press **Esc** once to unpin, or again to close the inspector.
4. Use **Pause** when you need to interact with the page while keeping the panel open.

## Availability

ZenSpect does not yet have public store listings or signed downloads. Until release packages are available, load a local build as described in the [development guide](docs/DEVELOPMENT.md). Release packages will be linked from [GitHub Releases](https://github.com/abinrajmk8/zenspect/releases).

## Privacy and permissions

ZenSpect inspects the active page locally. It does not include analytics or telemetry. React source previews may request source files from the inspected page's own origin when you open a preview. Optional settings and saved CSS overrides are kept in browser extension storage on your device.

The extension requests:

- `activeTab` to inspect the tab you activate it on.
- `scripting` to add and remove the inspector in that tab.
- `storage` to keep your settings and optional page overrides.

## Guides

- [User guide](docs/USER_GUIDE.md) — inspection controls, settings, saved overrides, and limitations.
- [Development and release guide](docs/DEVELOPMENT.md) — tests, packaging, and Mozilla signing.

## Compatibility and limitations

ZenSpect is a Manifest V3 extension for Chrome, Firefox, and Zen Browser. Firefox uses the standard background script entry point; Chrome uses a Manifest V3 service worker. The shared source uses a small compatibility layer so both browsers run the same inspector code. React source discovery depends on the debug information exposed by the inspected page; production pages may not provide enough data. Accessibility and pseudo-state checks are best-effort diagnostics and do not replace browser DevTools or assistive-technology testing.

Chrome's extension shortcut settings live at `chrome://extensions/shortcuts`; Firefox's live under `about:addons → Manage Extension Shortcuts`.

## Development

The extension has no runtime dependencies. Run the automated tests with Node.js:

```sh
node --test
```

Build browser-specific folders for local loading or packaging:

```sh
node scripts/build.mjs          # dist/firefox + dist/chrome
node scripts/build.mjs chrome   # only dist/chrome
```

## License

ZenSpect is licensed under the [MIT License](LICENSE).
