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
    <div id="hover-pill"></div>

    <div id="panel" data-theme="${THEMES[themeIdx]}">
      <div id="topbar" class="topbar">
        <div class="brand">
          <span>ZenSpect</span>
          <span class="stage-badge">v1</span>
        </div>
        <div class="win-btns">
          <button id="btn-theme" class="icon-btn" title="Switch between White and Zen Black themes">${THEME_ICONS[THEMES[themeIdx]]}</button>
          <button id="btn-pause" class="icon-btn" title="Pause inspection to interact with page">⏸</button>
          <button id="btn-continuous" class="icon-btn" title="Keep inspecting while hovering after pinning" aria-label="Continuous inspection" aria-pressed="false">⟳</button>
          <button id="btn-dock" class="icon-btn" title="Dock Left / Right">⇄</button>
          <button id="btn-close" class="icon-btn" title="Close (Esc)">✕</button>
        </div>
      </div>
      <div id="body"></div>
      <div class="footer">
        <span id="status-txt">Hover to inspect, click to pin.</span>
        <a class="repo-link" href="https://github.com/abinrajmk8/zenspect" target="_blank" rel="noreferrer" title="ZenSpect repository on GitHub">abinrajmk8/</a>
      </div>
      <div class="rz rz-w" data-dir="w"></div>
      <div class="rz rz-e" data-dir="e"></div>
      <div class="rz rz-s" data-dir="s"></div>
      <div class="rz rz-sw" data-dir="sw"></div>
      <div class="rz rz-se" data-dir="se" title="Drag to resize · double-click to reset"></div>
    </div>
    <div id="toast" class="toast"></div>
  `;

  const overlay = window.__ZenSpect.createOverlay(shadow);
  const panelCtrl = window.__ZenSpect.createPanel(shadow, {
    onStyleChange: (el) => {
      if (!paused) overlay.draw(el, { isPinned: Boolean(pinnedEl), showBoxModel: !pinnedEl || altHeld });
    },
    onBoxModelHover: (el, zone) => {
      if (!paused) overlay.draw(el, { isPinned: Boolean(pinnedEl), highlightZone: zone, showBoxModel: !pinnedEl || altHeld });
    },
    onSelectParent: () => {
      if (activeEl?.parentElement && activeEl.parentElement !== document.documentElement) {
        pinnedEl = activeEl.parentElement;
        activeEl = pinnedEl;
        overlay.draw(activeEl, { isPinned: true, showBoxModel: altHeld });
        panelCtrl.renderInspect(activeEl, true);
        panelCtrl.setStatus("Pinned parent. Esc to unpin.");
      }
    },
    onUnpin: () => {
      pinnedEl = null;
      if (activeEl && !paused) overlay.draw(activeEl, { showBoxModel: true });
      panelCtrl.setStatus("Hover to inspect, click to pin.");
      panelCtrl.renderInspect(activeEl, false);
    }
  });

  const btnTheme = shadow.getElementById("btn-theme");
  const btnPause = shadow.getElementById("btn-pause");
  const btnContinuous = shadow.getElementById("btn-continuous");
  const btnDock = shadow.getElementById("btn-dock");
  const btnClose = shadow.getElementById("btn-close");

  const onMouseMove = (e) => {
    if (paused || (pinnedEl && !continuousInspect)) return;
    if (e.composedPath().includes(panelCtrl.panel)) {
      overlay.hide();
      return;
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el === host || host.contains(el)) return;
    hoveredEl = el;
    activeEl = el;
    overlay.draw(el, { mouseEvent: e, isPinned: false });
    panelCtrl.renderInspect(el, false);
  };

  const onClick = (e) => {
    if (paused || e.composedPath().includes(panelCtrl.panel) || !hoveredEl) return;
    e.preventDefault();
    e.stopPropagation();
    pinnedEl = hoveredEl;
    activeEl = pinnedEl;
    overlay.draw(pinnedEl, { isPinned: true, showBoxModel: altHeld });
    panelCtrl.renderInspect(pinnedEl, true);
    panelCtrl.setStatus("Element pinned. Esc to unpin.");
  };

  const onKeyDown = (e) => {
    if (e.key === "Alt" && !altHeld) {
      altHeld = true;
      if (pinnedEl && activeEl && !paused) overlay.draw(activeEl, { isPinned: true, showBoxModel: true });
    }
    if (e.key === "Escape") {
      if (pinnedEl) {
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
    if (activeEl && !paused) overlay.draw(activeEl, { isPinned: Boolean(pinnedEl), showBoxModel: !pinnedEl });
  };

  const onWindowBlur = () => {
    if (!altHeld) return;
    altHeld = false;
    if (activeEl && !paused) overlay.draw(activeEl, { isPinned: Boolean(pinnedEl), showBoxModel: !pinnedEl });
  };

  const onScrollOrResize = () => {
    if (activeEl && !paused) overlay.draw(activeEl, { isPinned: Boolean(pinnedEl), showBoxModel: !pinnedEl || altHeld });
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
    else if (activeEl) overlay.draw(activeEl, { isPinned: Boolean(pinnedEl), showBoxModel: !pinnedEl || altHeld });
  });

  btnContinuous.addEventListener("click", () => {
    continuousInspect = !continuousInspect;
    btnContinuous.classList.toggle("active", continuousInspect);
    btnContinuous.setAttribute("aria-pressed", String(continuousInspect));
    if (continuousInspect) {
      pinnedEl = null;
      panelCtrl.setStatus("Continuous inspection on. Hover to inspect.");
      if (activeEl) panelCtrl.renderInspect(activeEl, false);
    } else {
      panelCtrl.setStatus(pinnedEl ? "Element pinned. Esc to unpin." : "Hover to inspect, click to pin.");
    }
  });

  btnDock.addEventListener("click", () => {
    dockSide = dockSide === "right" ? "left" : "right";
    panelCtrl.panel.style.left = "";
    panelCtrl.panel.style.right = "";
    panelCtrl.panel.style.top = "16px";
    panelCtrl.panel.classList.toggle("left", dockSide === "left");
  });

  btnClose.addEventListener("click", () => destroy());

  const destroy = () => {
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
})();
