(() => {
  window.__ZenSpect = window.__ZenSpect || {};
  window.__ZenSpect.getClickAction = (pinnedEl, hit) => {
    if (!pinnedEl) return "pin";
    if (pinnedEl === hit) return "keep-pinned";
    return pinnedEl.contains(hit) ? "pin-descendant" : "unpin-and-hover";
  };
})();
