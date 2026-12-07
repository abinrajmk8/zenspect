#!/usr/bin/env node
// Build browser-specific extension folders without external dependencies.
//
//   node scripts/build.mjs            # builds dist/firefox and dist/chrome
//   node scripts/build.mjs chrome     # builds only dist/chrome
//   node scripts/build.mjs firefox    # builds only dist/firefox
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distRoot = process.env.ZENSPECT_DIST ? path.resolve(process.env.ZENSPECT_DIST) : path.join(root, "dist");
const targets = {
  firefox: "manifest.json",
  chrome: "manifest.chrome.json"
};
const runtimeFiles = ["background.js", "src", "icons", "LICENSE"];

const requested = process.argv.slice(2);
const selected = requested.length ? requested : Object.keys(targets);
for (const target of selected) {
  if (!targets[target]) {
    console.error(`Unknown target "${target}". Use one of: ${Object.keys(targets).join(", ")}`);
    process.exit(1);
  }
}

for (const target of selected) {
  const outDir = path.join(distRoot, target);
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  for (const entry of runtimeFiles) {
    await cp(path.join(root, entry), path.join(outDir, entry), { recursive: true });
  }
  const manifest = JSON.parse(await readFile(path.join(root, targets[target]), "utf8"));
  await writeFile(path.join(outDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Built ${target} extension: ${outDir}/`);
}
