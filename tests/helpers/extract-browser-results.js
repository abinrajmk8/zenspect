const assert = require("node:assert/strict");
const fs = require("node:fs");

const [, , htmlPath, jsonPath] = process.argv;
const ocrText = fs.readFileSync(htmlPath, "utf8");
const titles = [
  "Inspector content loads and shows initial readout",
  "Saved page overrides restore on page load",
  "Hover renders the selected element readout",
  "Click pins a React element and shows component metadata",
  "React File Tree shows source path, props, and source preview behavior",
  "Parent traversal selects the containing element",
  "Escape unpins the selected element",
  "Pause control suspends and resumes inspection",
  "Continuous inspect control toggles its accessibility state",
  "Theme button changes the host theme",
  "Dock and side buttons update panel layout state",
  "Dragging the panel header moves the floating panel",
  "Minimize and floating restore button work",
  "Settings controls update and persist font size, overlay opacity, and pinned outline",
  "Forced pseudo-state control marks and clears the selected element",
  "Colors, fonts, assets, accessibility, and CSS overview views open",
  "Accessibility audit issue click selects and inspects the affected element",
  "Copy CSS button reports completion",
  "CSS editor applies changes and reset restores the original value",
  "Changes view saves a page-scoped CSS override",
  "Changes view removes a saved page override",
  "Animation controls pause, resume, reverse, and change playback rate",
  "Close button removes the inspector and tears down its host"
];
const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const lines = ocrText.split(/\r?\n/);
const results = titles.map((title) => {
  const wanted = normalize(title);
  const line = lines.find((candidate) => normalize(candidate).includes(wanted));
  assert.ok(line, `Browser screenshot did not report case: ${title}\nOCR output:\n${ocrText}`);
  const pass = /^\s*pass\b/i.test(line);
  const fail = /^\s*fail\b/i.test(line);
  assert.ok(pass || fail, `Could not read case status for ${title}: ${line}`);
  return { title, pass, error: fail ? line.replace(/^\s*FAIL\s*/i, "") : "" };
});
fs.writeFileSync(jsonPath, JSON.stringify(results));
