(() => {
  const HOST_ID = "zenspect-root";
  if (document.getElementById(HOST_ID)) {
    window.__ZenSpect?.destroy?.();
    return;
  }

  let pinnedEl = null;
  let hoveredEl = null;
  let activeEl = null;
  let paused = false;
  let altHeld = false;
  let continuousInspect = false;
  let dockSide = "right";
  const THEMES = ["light", "black"];
  const THEME_ICONS = { light: "☀", black: "☾" };
  const THEME_NAMES = { light: "White", black: "Zen Black" };
  let themeIdx = window.matchMedia?.("(prefers-color-scheme: dark)").matches ? 1 : 0;

  const host = document.createElement("div");
  host.id = HOST_ID;
  host.dataset.theme = THEMES[themeIdx];
  Object.assign(host.style, {
    position: "fixed",
    inset: "0",
    pointerEvents: "none",
    zIndex: "2147483647"
  });
  document.documentElement.appendChild(host);
  const shadow = host.attachShadow({ mode: "open" });

  shadow.innerHTML = `
    <style>${window.__ZenSpect.CSS}</style>
    <div id="ov-margin" class="box-layer"></div>
    <div id="ov-border" class="box-layer"></div>
    <div id="ov-padding" class="box-layer"></div>
    <div id="ov-content" class="box-layer"></div>
    <div id="ov-outline"></div>
    <svg id="measure-guides" aria-hidden="true"></svg>
    <div id="layout-overlay" aria-hidden="true"></div>
    <div id="hover-pill"></div>

    <div id="panel" data-theme="${THEMES[themeIdx]}">
      <div id="topbar" class="topbar">
        <div class="brand">
          <span>ZenSpect</span>
          <span class="stage-badge">v1</span>
        </div>
        <div class="win-btns">
          <button id="btn-theme" class="icon-btn" title="Switch between White and Zen Black themes">${THEME_ICONS[THEMES[themeIdx]]}</button>
          <button id="btn-settings" class="icon-btn" title="Settings">⚙</button>
          <button id="btn-minimize" class="icon-btn" title="Minimize to floating button">−</button>
          <button id="btn-pause" class="icon-btn" title="Pause inspection to interact with page">⏸</button>
          <button id="btn-continuous" class="icon-btn" title="Keep inspecting while hovering after pinning" aria-label="Continuous inspection" aria-pressed="false">⟳</button>
          <button id="btn-dock" class="icon-btn" title="Dock panel to screen edge">▣</button>
          <button id="btn-side" class="icon-btn" title="Move panel to opposite side">↔</button>
          <button id="btn-close" class="icon-btn" title="Close (Esc)">✕</button>
        </div>
      </div>
      <div id="body"></div>
      <div class="footer">
        <span id="status-txt" role="status" aria-live="polite" aria-atomic="true">Hover to inspect, click to pin.</span>
        <a class="repo-link" href="https://github.com/abinrajmk8/zenspect" target="_blank" rel="noreferrer" title="ZenSpect repository on GitHub">abinrajmk8/</a>
      </div>
      <div class="rz rz-w" data-dir="w"></div>
      <div class="rz rz-e" data-dir="e"></div>
      <div class="rz rz-s" data-dir="s"></div>
      <div class="rz rz-sw" data-dir="sw"></div>
      <div class="rz rz-se" data-dir="se" title="Drag to resize · double-click to reset"></div>
    </div>
    <button id="mini-toggle" aria-label="Restore ZenSpect" title="Restore ZenSpect"><img class="mini-logo" alt="" /></button>
    <div id="toast" class="toast" role="status" aria-live="polite" aria-atomic="true"></div>
  `;

  const overlay = window.__ZenSpect.createOverlay(shadow);
  const panelCtrl = window.__ZenSpect.createPanel(shadow, {
    onStyleChange: (el) => {
      if (!paused) overlay.draw(el, { isPinned: Boolean(pinnedEl), showBoxModel: !pinnedEl, showTooltip: !pinnedEl });
    },
    onPinnedOutlineChange: (settings) => {
      overlay.setPinnedOutline(settings);
      if (pinnedEl?.isConnected && !paused) overlay.draw(pinnedEl, { isPinned: true, showBoxModel: false, showTooltip: false });
    },
    onBoxModelHover: (el, zone) => {
      if (!paused) overlay.draw(el, { isPinned: Boolean(pinnedEl), highlightZone: zone, showBoxModel: !pinnedEl, showTooltip: !pinnedEl });
    },
    onSelectParent: () => {
      if (activeEl?.parentElement && activeEl.parentElement !== document.documentElement) {
        window.__ZenSpect.utils.forcePseudoStates(null, []);
        pinnedEl = activeEl.parentElement;
        activeEl = pinnedEl;
        overlay.draw(activeEl, { isPinned: true, showBoxModel: false, showTooltip: false });
        panelCtrl.renderInspect(activeEl, true);
        panelCtrl.setStatus("Pinned parent. Esc to unpin.");
      }
    },
    onUnpin: () => {
      window.__ZenSpect.utils.forcePseudoStates(null, []);
      pinnedEl = null;
      if (activeEl && !paused) overlay.draw(activeEl, { showBoxModel: true });
      panelCtrl.setStatus("Hover to inspect, click to pin.");
      panelCtrl.renderInspect(activeEl, false);
    },
    onForcedStatesChange: (el, states) => {
      window.__ZenSpect.utils.forcePseudoStates(el, states);
    },
    onAuditHighlight: (el, enabled) => {
      if (enabled && el?.isConnected) overlay.draw(el, { showBoxModel: false, showTooltip: false });
      else if (pinnedEl?.isConnected) overlay.draw(pinnedEl, { isPinned: true, showBoxModel: false, showTooltip: false });
      else overlay.hide();
    },
    onAuditSelect: (el) => {
      if (!el?.isConnected) return;
      window.__ZenSpect.utils.forcePseudoStates(null, []);
      pinnedEl = activeEl = hoveredEl = el;
      panelCtrl.renderInspect(el, true);
      panelCtrl.setStatus("Audit element selected. Esc to unpin.");
      overlay.draw(el, { isPinned: true, showBoxModel: false, showTooltip: false });
    }
  });

  const restorePinnedOutlineSettings = async () => {
    try {
      const saved = await browser.storage.local.get("zenspectPinnedOutline");
      overlay.setPinnedOutline(saved?.zenspectPinnedOutline);
    } catch (_) { /* storage may be unavailable in restricted pages */ }
  };
  restorePinnedOutlineSettings();

  const btnTheme = shadow.getElementById("btn-theme");
  const btnPause = shadow.getElementById("btn-pause");
  const btnContinuous = shadow.getElementById("btn-continuous");
  const btnDock = shadow.getElementById("btn-dock");
  const btnSide = shadow.getElementById("btn-side");
  const btnClose = shadow.getElementById("btn-close");
  const btnSettings = shadow.getElementById("btn-settings");
  const btnMinimize = shadow.getElementById("btn-minimize");
  const miniToggle = shadow.getElementById("mini-toggle");
  const miniLogo = miniToggle.querySelector("img");
  try { miniLogo.src = browser.runtime.getURL("icons/icon.svg"); } catch (_) { miniLogo.remove(); miniToggle.textContent = "◉"; }

  const onMouseMove = (e) => {
    if (paused) return;
    if (e.composedPath().includes(panelCtrl.panel)) {
      if (pinnedEl && !continuousInspect) overlay.draw(pinnedEl, { isPinned: true, showBoxModel: false, showTooltip: false });
      else overlay.hide();
      return;
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el === host || host.contains(el)) return;
    if (pinnedEl && !continuousInspect) {
      const overPinned = pinnedEl === el || pinnedEl.contains(el);
      hoveredEl = overPinned ? el : hoveredEl;
      overlay.draw(pinnedEl, {
        isPinned: true,
        showBoxModel: overPinned,
        showTooltip: overPinned,
        mouseEvent: overPinned ? e : null
      });
      return;
    }
    hoveredEl = el;
    activeEl = el;
      overlay.draw(el, { mouseEvent: e, isPinned: false, showGuides: altHeld });
    panelCtrl.renderInspect(el, false);
  };

  const onClick = (e) => {
    const path = e.composedPath();
    const targetIsZenSpect = e.target === host || host.contains(e.target) || path.includes(host) || path.includes(panelCtrl.panel) || path.includes(miniToggle);
    if (paused || targetIsZenSpect) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (!hit || hit === document.documentElement || hit === document.body || hit === host || host.contains(hit)) return;
    const clickAction = window.__ZenSpect.getClickAction(pinnedEl, hit);
    if (clickAction === "keep-pinned") {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (clickAction === "pin-descendant") {
      e.preventDefault();
      e.stopPropagation();
      window.__ZenSpect.utils.forcePseudoStates(null, []);
      pinnedEl = activeEl = hoveredEl = hit;
      overlay.draw(hit, { isPinned: true, showBoxModel: false, showTooltip: false });
      panelCtrl.renderInspect(hit, true);
      panelCtrl.setStatus("Element pinned. Esc to unpin.");
      return;
    }
    if (clickAction === "unpin-and-hover") {
      window.__ZenSpect.utils.forcePseudoStates(null, []);
      pinnedEl = null;
      activeEl = hoveredEl = hit;
      overlay.draw(hit, { mouseEvent: e, isPinned: false, showBoxModel: true, showTooltip: true, showGuides: altHeld });
      panelCtrl.renderInspect(hit, false);
      panelCtrl.setStatus("Hover to inspect, click to pin.");
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    window.__ZenSpect.utils.forcePseudoStates(null, []);
    hoveredEl = hit;
    pinnedEl = hit;
    activeEl = pinnedEl;
    overlay.draw(pinnedEl, { isPinned: true, showBoxModel: false, showTooltip: false });
    panelCtrl.renderInspect(pinnedEl, true);
    panelCtrl.setStatus("Element pinned. Esc to unpin.");
  };

  const onKeyDown = (e) => {
    if (e.key === "Alt" && !altHeld) {
      altHeld = true;
      if (activeEl && !paused) overlay.draw(activeEl, {
        isPinned: Boolean(pinnedEl),
        showBoxModel: !pinnedEl,
        showTooltip: !pinnedEl,
        showGuides: true
      });
    }
    if (e.key === "Escape") {
      if (pinnedEl) {
        window.__ZenSpect.utils.forcePseudoStates(null, []);
        pinnedEl = null;
        if (activeEl && !paused) overlay.draw(activeEl, { showBoxModel: true });
        panelCtrl.setStatus("Hover to inspect, click to pin.");
        panelCtrl.renderInspect(activeEl, false);
      } else {
        destroy();
      }
    }
  };

  const onKeyUp = (e) => {
    if (e.key !== "Alt" || !altHeld) return;
    altHeld = false;
    if (activeEl && !paused) overlay.draw(activeEl, { isPinned: Boolean(pinnedEl), showBoxModel: !pinnedEl, showTooltip: !pinnedEl, showGuides: altHeld });
  };

  const onWindowBlur = () => {
    if (!altHeld) return;
    altHeld = false;
    if (activeEl && !paused) overlay.draw(activeEl, { isPinned: Boolean(pinnedEl), showBoxModel: !pinnedEl });
  };

  const onScrollOrResize = () => {
    if (activeEl && !paused) overlay.draw(activeEl, { isPinned: Boolean(pinnedEl), showBoxModel: !pinnedEl, showTooltip: !pinnedEl });
  };

  btnTheme.addEventListener("click", () => {
    themeIdx = (themeIdx + 1) % THEMES.length;
    const theme = THEMES[themeIdx];
    host.dataset.theme = theme;
    panelCtrl.panel.dataset.theme = theme;
    btnTheme.textContent = THEME_ICONS[theme];
    panelCtrl.showToast(`Theme: ${THEME_NAMES[theme]}`);
  });

  btnPause.addEventListener("click", () => {
    paused = !paused;
    btnPause.classList.toggle("active", paused);
    btnPause.textContent = paused ? "▶" : "⏸";
    panelCtrl.setStatus(
      paused
        ? "Paused — interact with page freely."
        : pinnedEl
        ? "Element pinned. Esc to unpin."
        : "Hover to inspect, click to pin."
    );
    if (paused) overlay.hide();
    else if (activeEl) overlay.draw(activeEl, { isPinned: Boolean(pinnedEl), showBoxModel: !pinnedEl, showTooltip: !pinnedEl });
  });

  btnContinuous.addEventListener("click", () => {
    continuousInspect = !continuousInspect;
    btnContinuous.classList.toggle("active", continuousInspect);
    btnContinuous.setAttribute("aria-pressed", String(continuousInspect));
    if (continuousInspect) {
      window.__ZenSpect.utils.forcePseudoStates(null, []);
      pinnedEl = null;
      panelCtrl.setStatus("Continuous inspection on. Hover to inspect.");
      if (activeEl) panelCtrl.renderInspect(activeEl, false);
    } else {
      panelCtrl.setStatus(pinnedEl ? "Element pinned. Esc to unpin." : "Hover to inspect, click to pin.");
    }
  });

  btnDock.addEventListener("click", () => {
    const docked = panelCtrl.panel.classList.toggle("docked");
    btnDock.textContent = docked ? "▣" : "□";
    btnDock.title = docked ? "Undock panel" : "Dock panel to screen edge";
    if (!docked) {
      panelCtrl.panel.style.width = "";
      panelCtrl.panel.style.height = "";
      panelCtrl.panel.style.maxHeight = "";
    }
  });
  btnSide.addEventListener("click", () => {
    dockSide = dockSide === "right" ? "left" : "right";
    panelCtrl.panel.classList.toggle("left", dockSide === "left");
    panelCtrl.panel.style.left = "";
    panelCtrl.panel.style.right = "";
    if (!panelCtrl.panel.classList.contains("docked")) panelCtrl.panel.style.top = "16px";
  });

  btnMinimize.addEventListener("click", () => {
    panelCtrl.panel.classList.add("minimized");
    miniToggle.style.display = "grid";
    miniToggle.setAttribute("aria-expanded", "false");
  });
  miniToggle.addEventListener("click", () => {
    if (miniWasDragged) { miniWasDragged = false; return; }
    panelCtrl.panel.classList.remove("minimized");
    miniToggle.style.display = "none";
    miniToggle.setAttribute("aria-expanded", "true");
  });

  let miniWasDragged = false;
  let miniDrag = null;
  miniToggle.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const rect = miniToggle.getBoundingClientRect();
    miniDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
    miniToggle.setPointerCapture(event.pointerId);
  });
  miniToggle.addEventListener("pointermove", (event) => {
    if (!miniDrag || miniDrag.id !== event.pointerId) return;
    const dx = event.clientX - miniDrag.x, dy = event.clientY - miniDrag.y;
    if (!miniDrag.moved && Math.hypot(dx, dy) < 4) return;
    miniDrag.moved = miniWasDragged = true;
    miniToggle.style.left = `${Math.max(8, Math.min(window.innerWidth - 56, miniDrag.left + dx))}px`;
    miniToggle.style.top = `${Math.max(8, Math.min(window.innerHeight - 56, miniDrag.top + dy))}px`;
    miniToggle.style.right = "auto";
    miniToggle.style.bottom = "auto";
  });
  const endMiniDrag = (event) => {
    if (!miniDrag || miniDrag.id !== event.pointerId) return;
    miniToggle.releasePointerCapture?.(event.pointerId);
    miniDrag = null;
    setTimeout(() => { miniWasDragged = false; }, 0);
  };
  miniToggle.addEventListener("pointerup", endMiniDrag);
  miniToggle.addEventListener("pointercancel", endMiniDrag);

  const closeInspector = (event) => {
    event.preventDefault();
    event.stopPropagation();
    destroy();
  };
  btnClose.addEventListener("click", closeInspector);
  btnSettings.addEventListener("click", () => panelCtrl.renderSettings());

  let destroyed = false;
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    window.__ZenSpect.utils.forcePseudoStates(null, []);
    document.removeEventListener("mousemove", onMouseMove, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKeyDown, true);
    document.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("blur", onWindowBlur, true);
    window.removeEventListener("scroll", onScrollOrResize, true);
    window.removeEventListener("resize", onScrollOrResize, true);
    panelCtrl.cleanup();
    host.remove();
    delete window.__ZenSpect;
  };

  window.__ZenSpect.destroy = destroy;
  document.addEventListener("mousemove", onMouseMove, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("blur", onWindowBlur, true);
  window.addEventListener("scroll", onScrollOrResize, true);
  window.addEventListener("resize", onScrollOrResize, true);

  panelCtrl.renderInspect(null, false);

  const restoreSavedOverrides = async () => {
    try {
      const key = "zenspectSavedOverrides";
      const stored = await browser.storage.local.get(key);
      const scope = `${location.origin}${location.pathname}`;
      const entries = stored[key]?.[scope] || [];
      if (!entries.length) return;
      const apply = () => {
        let pending = false;
        for (const entry of entries) {
          let target;
          try { target = document.querySelector(entry.selector); } catch (_) { continue; }
          if (!target) { pending = true; continue; }
          for (const [property, value] of Object.entries(entry.styles || {})) target.style.setProperty(property, value, "important");
        }
        return pending;
      };
      if (!apply()) return;
      let attempts = 0;
      const observer = new MutationObserver(() => {
        if (!apply() || ++attempts > 40) { observer.disconnect(); }
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
      setTimeout(() => observer.disconnect(), 10000);
    } catch (_) { /* storage may be unavailable in restricted pages */ }
  };
  restoreSavedOverrides();
})();
