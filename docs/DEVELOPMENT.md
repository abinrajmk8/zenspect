# Development and Release

## Local development

ZenSpect is a no-build WebExtension whose source is shared by Firefox and Chrome. Build browser-specific folders with Node.js (no dependencies required):

```sh
node scripts/build.mjs            # builds dist/firefox and dist/chrome
node scripts/build.mjs chrome     # builds only dist/chrome
node scripts/build.mjs firefox    # builds only dist/firefox
```

### Firefox / Zen Browser

Load `manifest.json` temporarily from `about:debugging#/runtime/this-firefox` in Zen Browser or Firefox, or load `dist/firefox/manifest.json` from the same page.

### Chrome / Chromium

1. Run `node scripts/build.mjs chrome`.
2. Open `chrome://extensions`.
3. Enable **Developer mode**.
4. Choose **Load unpacked** and select `dist/chrome`.

The Chrome manifest uses a Manifest V3 service worker instead of the Firefox background script entry point. Both manifests request only `activeTab`, `scripting`, and `storage`.

Run all automated tests with Node.js:

```sh
node --test
```

## Package the extension

Build the target folder first, then archive it while excluding repository documentation and tests. For Firefox, Mozilla's `web-ext` can also build directly from the source directory:

```sh
web-ext build --source-dir . --artifacts-dir ./web-ext-artifacts \
  --ignore-files 'tests/**' 'docs/**' 'design-system/**' '.agents/**' 'dist/**' 'scripts/**' 'manifest.chrome.json' 'README.md'
```

For Chrome, zip the contents of `dist/chrome` (not the folder itself) so `manifest.json` is at the archive root:

```sh
cd dist/chrome && zip -r ../../web-ext-artifacts/zenspect-chrome-1.1.0.zip .
```

Inspect the resulting archive before submission. It should contain `manifest.json`, `background.js`, the runtime files under `src/`, and `icons/`; it should not contain tests, internal planning documents, or design references.

## Mozilla signing and AMO publication

The Firefox manifest includes a Gecko extension ID. Signing requires an AMO API issuer key and secret; keep both in environment variables and never commit them:

```sh
export WEB_EXT_API_KEY='your AMO JWT issuer'
export WEB_EXT_API_SECRET='your AMO JWT secret'
```

For a signed self-distribution package, run:

```sh
web-ext sign --source-dir . --channel unlisted \
  --ignore-files 'tests/**' 'docs/**' 'design-system/**' '.agents/**' 'dist/**' 'scripts/**' 'manifest.chrome.json' 'README.md'
```

For a public AMO listing, submit with `--channel listed`. A first listing needs an AMO metadata JSON file with an English summary, a Firefox extension category, and the project's license (`MIT`). Mozilla reviews submissions, so a signed package does not mean a public listing is already approved.

## Chrome Web Store publication

Build `dist/chrome`, zip its contents, and upload the archive in the Chrome Web Store developer dashboard. The store listing needs a description, screenshots, and the same privacy disclosures as the Firefox listing. Chrome source is loaded directly from the uploaded package; no signing command is required for self-hosted ZIPs, but store distribution requires a developer account and review.

Create release tags only after the release commits are on `main`. The manifest version is the extension package version; use a tag such as `v1.1.0` to identify the first cross-browser release line.
