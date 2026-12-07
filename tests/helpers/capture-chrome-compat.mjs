#!/usr/bin/env node
// Runs the Chrome compatibility/sanitizer probe in headless Chrome with both
// the native Sanitizer API and the DOM fallback used by older Chromium builds.
//
//   node tests/helpers/capture-chrome-compat.mjs /tmp/zenspect-chrome-compat.json
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const chromeBin = process.env.CHROME_BIN || "google-chrome";
const outPath = process.argv[2];
if (!outPath) {
  console.error("Usage: node tests/helpers/capture-chrome-compat.mjs <output.json>");
  process.exit(1);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const fixture = path.join(root, "tests/fixtures/compat-probe.html");

const runMode = (query, label) => {
  const profile = mkdtempSync(path.join(tmpdir(), `zenspect-compat-${label}-`));
  const url = `file://${fixture}${query}`;
  const result = spawnSync(chromeBin, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--allow-file-access-from-files",
    "--no-first-run",
    "--no-default-browser-check",
    `--user-data-dir=${profile}`,
    "--virtual-time-budget=10000",
    "--dump-dom",
    url
  ], { encoding: "utf8", timeout: 60000 });
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.message || result.stderr || `Chrome exited with ${result.status}`);
  }
  const marker = result.stdout.indexOf('id="compat-results"');
  if (marker < 0) throw new Error(`Chrome did not render the ${label} results container.`);
  const section = result.stdout.slice(marker);
  const cases = [];
  for (const match of section.matchAll(/(?:^|>)(PASS|FAIL)  ([^<]+)</g)) {
    const [, status, text] = match;
    cases.push({ title: text.split(" — ")[0].trim(), pass: status === "PASS", error: status === "FAIL" ? text.trim() : "" });
  }
  if (!cases.length) throw new Error(`No ${label} probe results were parsed from Chrome output.`);
  return cases;
};

const output = {
  fallback: runMode("", "fallback"),
  native: runMode("?native=1", "native")
};
writeFileSync(outPath, JSON.stringify(output, null, 2));
console.log(`Wrote ${output.fallback.length} fallback + ${output.native.length} native Chrome probe results to ${outPath}`);
