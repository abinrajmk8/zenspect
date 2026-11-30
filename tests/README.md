# ZenSpect tests

## Node tests

Run the deterministic state, React Fiber parsing, utility, audit, overlay, and manifest/background injection tests with:

```sh
node --test tests/background.test.js tests/content.test.js tests/inspector-state.test.js tests/overlay.test.js tests/react-source.test.js tests/styles.test.js tests/utils.test.js
```

## Browser UI and User Experience (UX) tests

ZenSpect is implemented with injected vanilla JavaScript rather than React components. The browser fixtures load the actual extension scripts, attach React Fiber-shaped metadata to a page element, and click real DOM controls with `.click()`.

The fixtures need Zen headless mode and Tesseract OCR. They render their case results into a screenshot so they can be collected in restricted environments where WebDriver ports cannot bind.

1. Capture the browser UI fixture:

   ```sh
   mkdir -p /tmp/zenspect-test-profile
   XDG_RUNTIME_DIR=/tmp timeout 12 zen --headless --no-remote --profile /tmp/zenspect-test-profile \
     --screenshot=/tmp/zenspect-ui.png --window-size 1600,1200 \
     "file:///absolute/path/to/zenspect/tests/fixtures/inspection-page.html"
   ```

2. Convert the screenshot results and run them as named Node tests:

   ```sh
   tesseract /tmp/zenspect-ui.png stdout --psm 6 > /tmp/zenspect-ui.txt
   node tests/helpers/extract-browser-results.js /tmp/zenspect-ui.txt /tmp/zenspect-ui.json
   ZENSPECT_BROWSER_RESULTS=/tmp/zenspect-ui.json node --test --test-reporter=spec tests/browser-ui.test.js
   ```

3. Capture and run the User Experience (UX) browser suite (`tests/fixtures/ux-page.html` + `tests/ux-browser.test.js`):

   ```sh
   mkdir -p /tmp/zenspect-ux-profile
   XDG_RUNTIME_DIR=/tmp timeout 12 zen --headless --no-remote --profile /tmp/zenspect-ux-profile \
     --screenshot=/tmp/zenspect-ux.png --window-size 1600,1200 \
     "file:///absolute/path/to/zenspect/tests/fixtures/ux-page.html"
   tesseract /tmp/zenspect-ux.png stdout --psm 6 > /tmp/zenspect-ux.txt
   node tests/helpers/extract-ux-results.js /tmp/zenspect-ux.txt /tmp/zenspect-ux.json
   ZENSPECT_UX_RESULTS=/tmp/zenspect-ux.json node --test --test-reporter=spec tests/ux-browser.test.js
   ```

Use a fresh profile and screenshot path for each run. The browser UI and UX suites cover onboarding, hover/pin/Escape flows, viewport pill clamping, React component/source map preview, parent traversal, panel click/drag/resize/minimize-drag, settings, pseudo states, box-model zone hover, layout & CSS rule editing/filtering, audits, saved overrides, animations, and teardown.
