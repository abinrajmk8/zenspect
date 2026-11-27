browser.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  try {
    await browser.scripting.executeScript({
      target: { tabId: tab.id },
      files: [
        "src/utils.js",
        "src/styles.js",
        "src/overlay.js",
        "src/panel.js",
        "src/content.js"
      ]
    });
  } catch (err) {
    console.error("[ZenSpect] Failed to inject:", err);
  }
});
