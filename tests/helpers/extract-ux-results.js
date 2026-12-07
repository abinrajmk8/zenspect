const assert = require("node:assert/strict");
const fs = require("node:fs");

const [, , ocrPath, jsonPath] = process.argv;
const ocrText = fs.readFileSync(ocrPath, "utf8");
const titles = [
  "Empty state shows hover and pin onboarding guidance",
  "Theme toggle switches host and panel themes consistently",
  "Hover pill clamps inside viewport and flips above near bottom",
  "Inspector ignores pointer activity on its own panel",
  "Alt key hold reveals distance guides and blur clears them",
  "Grid container draws numbered layout child markers",
  "Box model diagram hover outlines matching overlay zone",
  "Collapsible sections persist aria-expanded across selections",
  "ArrowUp and Shift+ArrowUp step numeric CSS values cleanly",
  "Layout editor switches display mode and validates inputs",
  "Add CSS rule form applies custom properties and validates errors",
  "Matched CSS Rules filters rules and resets inline edits",
  "React File Tree renders call tree, props peek, and preview container",
  "Panel resize clamps width, persists size, and double-click resets",
  "Minimized floating button drags without triggering restore",
  "Settings shows the browser-specific shortcut location",
  "Audits exclude ZenSpect UI and overview row jumps to element",
  "Two-stage Escape unpins first then closes inspector"
];
const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const lines = ocrText.split(/\r?\n/);
const results = titles.map((title) => {
  const wanted = normalize(title);
  const line = lines.find((candidate) => normalize(candidate).includes(wanted));
  assert.ok(line, `UX screenshot did not report case: ${title}\nOCR output:\n${ocrText}`);
  const pass = /^\s*pass\b/i.test(line);
  const fail = /^\s*fail\b/i.test(line);
  assert.ok(pass || fail, `Could not read UX case status for ${title}: ${line}`);
  return { title, pass, error: fail ? line.replace(/^\s*FAIL\s*/i, "") : "" };
});
fs.writeFileSync(jsonPath, JSON.stringify(results));
