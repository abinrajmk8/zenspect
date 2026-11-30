(() => {
  window.__ZenSpect = window.__ZenSpect || {};

  window.__ZenSpect.createOverlay = (shadow) => {
    const { num, fmtPx, rgbToHex, getSelector, getContrast, getTooltipRows } = window.__ZenSpect.utils;

    const ovMargin = shadow.getElementById("ov-margin");
    const ovBorder = shadow.getElementById("ov-border");
    const ovPadding = shadow.getElementById("ov-padding");
    const ovContent = shadow.getElementById("ov-content");
    const ovOutline = shadow.getElementById("ov-outline");
    const hoverPill = shadow.getElementById("hover-pill");
    const hide = () => {
      [ovMargin, ovBorder, ovPadding, ovContent, ovOutline, hoverPill].forEach(
        (n) => (n.style.display = "none")
      );
    };

    const draw = (el, { mouseEvent = null, isPinned = false, highlightZone = null, showBoxModel = true, showTooltip = null } = {}) => {
      if (!el) {
        hide();
        return;
      }
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);

      const mt = num(cs.marginTop), mr = num(cs.marginRight), mb = num(cs.marginBottom), ml = num(cs.marginLeft);
      const bt = num(cs.borderTopWidth), br = num(cs.borderRightWidth), bb = num(cs.borderBottomWidth), bl = num(cs.borderLeftWidth);
      const pt = num(cs.paddingTop), pr = num(cs.paddingRight), pb = num(cs.paddingBottom), pl = num(cs.paddingLeft);

      Object.assign(ovMargin.style, {
        display: showBoxModel ? "block" : "none",
        top: `${r.top - mt}px`, left: `${r.left - ml}px`,
        width: `${r.width + ml + mr}px`, height: `${r.height + mt + mb}px`
      });
      Object.assign(ovBorder.style, {
        display: showBoxModel ? "block" : "none",
        top: `${r.top}px`, left: `${r.left}px`,
        width: `${r.width}px`, height: `${r.height}px`
      });
      Object.assign(ovPadding.style, {
        display: showBoxModel ? "block" : "none",
        top: `${r.top + bt}px`, left: `${r.left + bl}px`,
        width: `${Math.max(0, r.width - bl - br)}px`, height: `${Math.max(0, r.height - bt - bb)}px`
      });
      Object.assign(ovContent.style, {
        display: showBoxModel ? "block" : "none",
        top: `${r.top + bt + pt}px`, left: `${r.left + bl + pl}px`,
        width: `${Math.max(0, r.width - bl - br - pl - pr)}px`, height: `${Math.max(0, r.height - bt - bb - pt - pb)}px`
      });
      Object.assign(ovOutline.style, {
        display: "block",
        top: `${r.top}px`, left: `${r.left}px`,
        width: `${r.width}px`, height: `${r.height}px`
      });
      ovOutline.classList.toggle("locked", isPinned);
      shadow.host.toggleAttribute("data-locked", isPinned && !showBoxModel);
      [[ovMargin, "margin"], [ovBorder, "border"], [ovPadding, "padding"], [ovContent, "content"]].forEach(([layer, zone]) => {
        layer.style.opacity = showBoxModel && highlightZone && highlightZone !== zone ? "0.16" : "1";
        layer.style.outline = showBoxModel && highlightZone === zone ? "2px solid #1a73e8" : "none";
      });

      if (showTooltip ?? Boolean(mouseEvent || isPinned)) {
        const esc = (v) => String(v).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
        const tag = el.tagName.toLowerCase();
        const sel = getSelector(el).slice(tag.length);
        const contrast = getContrast(cs.color, el);
        const rows = getTooltipRows(el, cs);
        const rowHtml = rows.map((row) => `
          <div class="tip-row">
            <span class="tip-k">${esc(row.key)}</span>
            <span class="tip-v">${row.swatch ? `<i class="tip-sw" style="background:${esc(row.swatch)}"></i>` : ""}<span class="txt" title="${esc(row.full)}">${esc(row.text)}</span></span>
          </div>`).join("");
        hoverPill.innerHTML = `
          <div class="tip-head">
            <span class="tip-name"><span class="tip-tag">&lt;${esc(tag)}&gt;</span><span class="tip-cls">${esc(sel)}</span></span>
            <span class="tip-dim">${fmtPx(r.width)}<i>px</i> × ${fmtPx(r.height)}<i>px</i></span>
          </div>
          <div class="tip-card">
            ${rowHtml}
            <div class="tip-row tip-a11y">
              <span class="tip-k">contrast</span>
              <span class="tip-v"><span class="txt ${contrast.level === "Low" ? "tip-bad" : "tip-ok"}">${contrast.ratio} · ${contrast.level}</span></span>
            </div>
          </div>`;
        hoverPill.style.display = "flex";
        hoverPill.classList.remove("above");
        const pw = hoverPill.offsetWidth || 320;
        const ph = hoverPill.offsetHeight || 200;
        const gap = 10;
        let py = r.bottom + gap;
        if (py + ph > window.innerHeight - 8) {
          py = r.top - ph - gap;
          hoverPill.classList.add("above");
        }
        if (py < 8) { py = Math.max(8, window.innerHeight - ph - 8); hoverPill.classList.remove("above"); }
        const px = Math.min(window.innerWidth - pw - 8, Math.max(8, r.left));
        hoverPill.style.left = `${px}px`;
        hoverPill.style.top = `${py}px`;
      } else {
        hoverPill.style.display = "none";
      }
    };

    return { draw, hide };
  };
})();
