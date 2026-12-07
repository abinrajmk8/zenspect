#!/usr/bin/env node
// Runs the UX fixture in headless Chrome and writes the PASS/FAIL results as
// JSON. Uses the fallback markup sanitizer and the chrome.* compatibility
// namespace so it exercises the non-Firefox code paths.
//
//   node tests/helpers/capture-chrome-ux.mjs /tmp/zenspect-chrome-ux.json
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const chromeBin = process.env.CHROME_BIN || "google-chrome";
const outPath = process.argv[2];
if (!outPath) {
  console.error("Usage: node tests/helpers/capture-chrome-ux.mjs <output.json>");
  process.exit(1);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const fixture = path.join(root, "tests/fixtures/ux-page.html");
const url = `file://${fixture}?chrome&no-native-sanitizer`;
const profile = mkdtempSync(path.join(tmpdir(), "zenspect-ux-chrome-"));
const result = spawnSync(chromeBin, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--disable-dev-shm-usage",
  "--allow-file-access-from-files",
  "--no-first-run",
  "--no-default-browser-check",
  // Match the documented Firefox fixture viewport so viewport-dependent
  // checks (hover pill flipping, panel clamping) behave the same.
  "--window-size=1600,1200",
  `--user-data-dir=${profile}`,
  "--virtual-time-budget=15000",
  "--dump-dom",
  url
], { encoding: "utf8", timeout: 60000 });

if (result.error || result.status !== 0) {
  console.error(result.error?.message || result.stderr || `Chrome exited with ${result.status}`);
  console.error("Install Chrome/Chromium or set CHROME_BIN to its executable.");
  process.exit(1);
}

const marker = result.stdout.indexOf('id="ux-results"');
if (marker < 0) {
  console.error("Chrome did not render the UX results container.");
  process.exit(1);
}
const section = result.stdout.slice(marker);
const cases = [];
for (const match of section.matchAll(/(?:^|>)(PASS|FAIL)  ([^<]+)</g)) {
  const [, status, text] = match;
  const title = text.split(" — ")[0].trim();
  cases.push({ title, pass: status === "PASS", error: status === "FAIL" ? text.trim() : "" });
}
if (!cases.length) {
  console.error("No UX results were parsed from Chrome output.");
  process.exit(1);
}
writeFileSync(outPath, JSON.stringify(cases, null, 2));
console.log(`Wrote ${cases.length} Chrome UX results to ${outPath}`);
