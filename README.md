# ZenSpect

ZenSpect is a lightweight inspector extension for Zen Browser. Inspect page elements, understand their CSS and layout, and make temporary style edits without leaving the page.

## Features

- Hover inspection, click to pin, and parent traversal
- Box model and distance overlays, plus flex and grid item markers
- Live CSS editing, matched-rule inspection, change history, and saved page overrides
- React component source discovery and previews when source information is available
- Accessibility, color, font, asset, stylesheet, and animation audits
- VS Code Light+ and Dark+ interface themes, following the system preference on startup
- Pinned outline controls for color, thickness, opacity, and visibility

## Install for development

1. Open `about:debugging#/runtime/this-firefox` in Zen Browser.
2. Choose **Load Temporary Add-on...** and select this repository's `manifest.json`.
3. Open a page and press **Alt+Shift+Z**, or use the ZenSpect toolbar button.

See the [user guide](docs/USER_GUIDE.md) for inspector controls and settings. See the [development and release guide](docs/DEVELOPMENT.md) for tests and packaging.

## Tests

Run the test suite with Node.js:

```sh
node --test
```

ZenSpect has no build step or runtime dependencies.
