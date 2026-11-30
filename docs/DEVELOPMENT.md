# Development and Release

## Local development

ZenSpect is a no-build Firefox WebExtension. Load `manifest.json` temporarily from `about:debugging#/runtime/this-firefox` in Zen Browser to try changes.

Run all automated tests with Node.js:

```sh
node --test
```

## Package the extension

Install Mozilla's `web-ext` command line tool, then build a package while excluding repository documentation and tests:

```sh
web-ext build --source-dir . --artifacts-dir ./web-ext-artifacts \
  --ignore-files 'tests/**' 'docs/**' 'design-system/**' '.agents/**' 'README.md'
```

Inspect the resulting archive before submission. It should contain `manifest.json`, `background.js`, the runtime files under `src/`, and `icons/`; it should not contain tests, internal planning documents, or design references.

## Mozilla signing and AMO publication

The manifest includes a Gecko extension ID. Signing requires an AMO API issuer key and secret; keep both in environment variables and never commit them:

```sh
export WEB_EXT_API_KEY='your AMO JWT issuer'
export WEB_EXT_API_SECRET='your AMO JWT secret'
```

For a signed self-distribution package, run:

```sh
web-ext sign --source-dir . --channel unlisted \
  --ignore-files 'tests/**' 'docs/**' 'design-system/**' '.agents/**' 'README.md'
```

For a public AMO listing, submit with `--channel listed`. A first listing needs an AMO metadata JSON file with an English summary, a Firefox extension category, and a declared license. Choose and document the project's license before creating that metadata or submitting the listing. Mozilla reviews submissions, so a signed package does not mean a public listing is already approved.

Create release tags only after the release commits are on `main`. The manifest version is the extension package version; use a tag such as `v1` to identify the first release line.
