#!/usr/bin/env node
// End-to-end Chrome test: builds the Chrome package, loads it as an unpacked
// extension through the DevTools Extensions domain, triggers the toolbar
// action on a real HTTP page, and verifies that the background service worker
// injects and boots the inspector.
//
// This needs Chrome/Chromium 126+ because it uses the experimental
// Extensions.loadUnpacked / Extensions.triggerAction CDP commands over
// --remote-debugging-pipe. Branded Chrome 137+ ignores --load-extension.
//
//   node tests/helpers/chrome-extension-e2e.mjs /tmp/zenspect-chrome-e2e.json
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const chromeBin = process.env.CHROME_BIN || "google-chrome";
const outPath = process.argv[2];
if (!outPath) {
  console.error("Usage: node tests/helpers/chrome-extension-e2e.mjs <output.json>");
  process.exit(1);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const chromeVersion = spawnSync(chromeBin, ["--version"], { encoding: "utf8" });
if (chromeVersion.error || chromeVersion.status !== 0) {
  console.error(`Chrome is not runnable (${chromeBin}). Set CHROME_BIN to its executable.`);
  process.exit(1);
}
const major = Number((chromeVersion.stdout.match(/(\d+)\./) || [])[1] || 0);
if (major < 126) {
  console.error(`Chrome ${major} is too old for Extensions.loadUnpacked; need Chrome 126+.`);
  process.exit(1);
}

// Build into a throwaway folder so the test never mutates the working tree.
const distRoot = mkdtempSync(path.join(tmpdir(), "zenspect-e2e-dist-"));
const build = spawnSync(process.execPath, [path.join(root, "scripts/build.mjs"), "chrome"], {
  cwd: root,
  encoding: "utf8",
  env: { ...process.env, ZENSPECT_DIST: distRoot },
  timeout: 60000
});
if (build.status !== 0) {
  console.error(build.stderr || build.stdout || "Chrome build failed");
  process.exit(1);
}
const extensionDir = path.join(distRoot, "chrome");

const server = createServer((_request, response) => {
  response.setHeader("content-type", "text/html; charset=utf-8");
  response.end("<!doctype html><title>ZenSpect Chrome E2E</title>"
    + "<body><main id=app><button id=target type=button>Inspect me</button></main></body>");
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const pageUrl = `http://127.0.0.1:${server.address().port}/`;

const profile = mkdtempSync(path.join(tmpdir(), "zenspect-e2e-profile-"));
const chrome = spawn(chromeBin, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--disable-dev-shm-usage",
  "--no-first-run",
  "--no-default-browser-check",
  "--remote-debugging-pipe",
  "--enable-unsafe-extension-debugging",
  `--user-data-dir=${profile}`,
  "about:blank"
], { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] });

let stderr = "";
chrome.stderr.on("data", (chunk) => { stderr += chunk.toString("utf8"); });

const input = chrome.stdio[3];
const output = chrome.stdio[4];
const pending = new Map();
const events = [];
let buffer = "";
let nextId = 1;

output.on("data", (chunk) => {
  buffer += chunk.toString("utf8");
  let separator;
  while ((separator = buffer.indexOf("\0")) >= 0) {
    const raw = buffer.slice(0, separator);
    buffer = buffer.slice(separator + 1);
    if (!raw) continue;
    const message = JSON.parse(raw);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`));
      else resolve(message.result);
    } else if (message.method) {
      events.push(message);
    }
  }
});

const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = nextId++;
  const timer = setTimeout(() => {
    pending.delete(id);
    reject(new Error(`CDP timeout: ${method}`));
  }, 15000);
  pending.set(id, {
    resolve: (value) => { clearTimeout(timer); resolve(value); },
    reject: (error) => { clearTimeout(timer); reject(error); }
  });
  input.write(`${JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
});

const targetList = async () => (await send("Target.getTargets", {
  filter: [{ type: "tab", exclude: false }, { type: "page", exclude: false }, { type: "service_worker", exclude: false }]
})).targetInfos;

const evaluate = async (sessionId, expression, contextId) => {
  const result = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
    ...(contextId ? { contextId } : {})
  }, sessionId);
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  }
  return result.result.value;
};

const diagnostics = () => {
  const lines = events
    .filter((event) => event.method === "Runtime.exceptionThrown" || event.method === "Runtime.consoleAPICalled" || event.method === "Log.entryAdded")
    .map((event) => {
      if (event.method === "Runtime.exceptionThrown") return `exception: ${event.params.exceptionDetails.exception?.description || event.params.exceptionDetails.text}`;
      if (event.method === "Runtime.consoleAPICalled") return `console.${event.params.type}: ${event.params.args?.map((arg) => arg.value ?? arg.description).join(" ")}`;
      return `log.${event.params.entry.level}: ${event.params.entry.text}`;
    });
  return [...lines, stderr.trim()].filter(Boolean).join("\n");
};

let exitCode = 0;
try {
  // Wait for the browser-level CDP pipe to come up.
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      await send("Browser.getVersion");
      break;
    } catch {
      await sleep(250);
    }
  }

  const before = await send("Extensions.getExtensions");
  if (before.extensions.length !== 0) {
    throw new Error(`Expected a clean profile, found ${before.extensions.length} unpacked extension(s)`);
  }

  const loaded = await send("Extensions.loadUnpacked", { path: extensionDir });
  if (!loaded?.id) throw new Error("Extensions.loadUnpacked returned no extension id");

  const installed = await send("Extensions.getExtensions");
  const extension = installed.extensions.find((item) => item.id === loaded.id);
  if (!extension) throw new Error("Loaded extension is missing from Extensions.getExtensions");
  if (extension.name !== "ZenSpect") throw new Error(`Unexpected extension name: ${extension.name}`);
  if (extension.enabled !== true) throw new Error("Extension is not enabled");
  if (path.resolve(extension.path) !== path.resolve(extensionDir)) {
    throw new Error(`Extension path mismatch: ${extension.path}`);
  }

  await send("Target.createTarget", { url: pageUrl });
  const pageTarget = (await targetList()).find((target) => target.type === "page" && target.url === pageUrl);
  if (!pageTarget) throw new Error("Chrome did not open the E2E page");
  const pageSession = await send("Target.attachToTarget", { targetId: pageTarget.targetId, flatten: true });
  await send("Runtime.enable", {}, pageSession.sessionId);
  await send("Log.enable", {}, pageSession.sessionId).catch(() => {});

  for (let attempt = 0; attempt < 40; attempt++) {
    if (await evaluate(pageSession.sessionId, "document.readyState") === "complete") break;
    await sleep(100);
  }

  const tabTarget = (await targetList()).find((target) => target.type === "tab" && target.url === pageUrl);
  if (!tabTarget) throw new Error("Chrome did not expose a tab target for the E2E page");

  // The first trigger starts the MV3 service worker and can race the page;
  // retry until the inspector host appears.
  let hostReady = false;
  for (let attempt = 0; attempt < 8 && !hostReady; attempt++) {
    await send("Extensions.triggerAction", { id: loaded.id, targetId: tabTarget.targetId });
    for (let poll = 0; poll < 20 && !hostReady; poll++) {
      await sleep(150);
      hostReady = await evaluate(pageSession.sessionId, "Boolean(document.getElementById('zenspect-root')?.shadowRoot)");
    }
  }
  if (!hostReady) {
    throw new Error(`ZenSpect did not inject into the page.\n${diagnostics()}`);
  }

  const workerTarget = (await targetList()).find((target) => target.type === "service_worker" && target.url.includes(loaded.id));
  if (!workerTarget) throw new Error("The Chrome background service worker did not start");
  const workerSession = await send("Target.attachToTarget", { targetId: workerTarget.targetId, flatten: true });
  await send("Runtime.enable", {}, workerSession.sessionId);

  // Content scripts run in an isolated world. Re-enable Runtime so Chrome
  // re-emits the current execution contexts, then evaluate compatibility
  // checks in the isolated world where `window.__ZenSpect` is visible.
  await send("Runtime.disable", {}, pageSession.sessionId);
  await send("Runtime.enable", {}, pageSession.sessionId);
  await sleep(100);
  const extensionContext = events
    .filter((event) => event.method === "Runtime.executionContextCreated")
    .map((event) => event.params.context)
    .filter((context) => String(context.origin || "").startsWith(`chrome-extension://${loaded.id}`))
    .pop();
  if (process.env.ZENSPECT_DEBUG) {
    console.error("extension id:", loaded.id);
    console.error("contexts:", JSON.stringify(events
      .filter((event) => event.method === "Runtime.executionContextCreated")
      .map((event) => event.params.context), null, 1));
  }
  if (!extensionContext) throw new Error("The content script isolated world was not created");

  const workerManifest = JSON.parse(await evaluate(workerSession.sessionId, "JSON.stringify(chrome.runtime.getManifest())"));
  if (workerManifest.background?.service_worker !== "background.js") {
    throw new Error(`Service worker manifest is wrong: ${JSON.stringify(workerManifest.background)}`);
  }

  const pageState = JSON.parse(await evaluate(pageSession.sessionId, `(() => {
    const host = document.getElementById("zenspect-root");
    const shadow = host?.shadowRoot;
    const env = window.__ZenSpect?.env || {};
    return JSON.stringify({
      host: Boolean(host),
      shadow: Boolean(shadow),
      panel: Boolean(shadow?.getElementById("panel")),
      themeButton: Boolean(shadow?.getElementById("btn-theme")),
      status: shadow?.getElementById("status-txt")?.textContent || "",
      envName: env.name,
      isChrome: env.isChrome,
      isFirefox: env.isFirefox,
      shortcut: env.shortcutSettingsHint,
      browserType: typeof browser,
      sameApi: browser === chrome
    });
  })()`, extensionContext.id));

  if (!pageState.host || !pageState.shadow) throw new Error("Inspector host or shadow root missing");
  if (!pageState.panel) throw new Error("Inspector panel missing");
  if (!pageState.themeButton) throw new Error("Inspector theme control missing");
  if (pageState.envName !== "chrome" || pageState.isChrome !== true || pageState.isFirefox !== false) {
    throw new Error(`Wrong compatibility environment: ${JSON.stringify(pageState)}`);
  }
  if (pageState.shortcut !== "chrome://extensions/shortcuts") {
    throw new Error(`Wrong Chrome shortcut hint: ${pageState.shortcut}`);
  }
  if (pageState.browserType !== "object") throw new Error("browser compatibility namespace was not installed");
  if (pageState.sameApi !== true) throw new Error("browser namespace is not backed by chrome");

  // Click the target with real coordinates so the inspector's
  // document.elementFromPoint hit testing selects the button.
  const targetRect = JSON.parse(await evaluate(pageSession.sessionId,
    "JSON.stringify(document.getElementById('target').getBoundingClientRect())"));
  const clickX = Math.round(targetRect.left + targetRect.width / 2);
  const clickY = Math.round(targetRect.top + targetRect.height / 2);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: clickX, y: clickY }, pageSession.sessionId);
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: clickX, y: clickY, button: "left", clickCount: 1 }, pageSession.sessionId);
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: clickX, y: clickY, button: "left", clickCount: 1 }, pageSession.sessionId);
  await sleep(250);

  const pinned = JSON.parse(await evaluate(pageSession.sessionId, `(() => {
    const shadow = document.getElementById("zenspect-root").shadowRoot;
    return JSON.stringify({
      status: shadow.getElementById("status-txt")?.textContent || "",
      selector: shadow.querySelector(".selector-title")?.textContent || "",
      sections: shadow.querySelectorAll(".sec").length,
      overlay: Boolean(shadow.getElementById("ov-margin"))
    });
  })()`));
  if (!pinned.status.includes("Element pinned")) throw new Error(`Pin failed: ${pinned.status}`);
  if (!pinned.selector.includes("#target")) throw new Error(`Selecting the target failed: ${pinned.selector}`);
  if (pinned.sections < 5) throw new Error(`Panel sections missing: ${pinned.sections}`);
  if (!pinned.overlay) throw new Error("Overlay layer missing");

  const result = {
    chrome: chromeVersion.stdout.trim(),
    extension: {
      id: extension.id,
      name: extension.name,
      version: extension.version,
      path: extension.path,
      enabled: extension.enabled
    },
    manifest: workerManifest.background,
    page: pageState,
    pinned,
    console: diagnostics()
  };
  writeFileSync(outPath, JSON.stringify(result, null, 2));
  console.log(`Chrome E2E passed for ${extension.name} ${extension.version} (${extension.id})`);
} catch (error) {
  exitCode = 1;
  console.error(error.message);
  const details = diagnostics();
  if (details) console.error(details);
} finally {
  chrome.kill("SIGKILL");
  server.close();
  process.exit(exitCode);
}
