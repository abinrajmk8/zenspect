(() => {
  window.__ZenSpect = window.__ZenSpect || {};

  window.__ZenSpect.createOverlay = (shadow) => {
    const { num, fmtPx, rgbToHex, getSelector, getContrast, getTooltipRows, normalizePinnedOutlineSettings } = window.__ZenSpect.utils;

    const ovMargin = shadow.getElementById("ov-margin");
    const ovBorder = shadow.getElementById("ov-border");
    const ovPadding = shadow.getElementById("ov-padding");
    const ovContent = shadow.getElementById("ov-content");
    const ovOutline = shadow.getElementById("ov-outline");
    const hoverPill = shadow.getElementById("hover-pill");
    const layoutOverlay = shadow.getElementById("layout-overlay");
    const measureGuides = shadow.getElementById("measure-guides");
    let pinnedOutline = normalizePinnedOutlineSettings();

    const createMarkupSanitizer = () => new Sanitizer({
          elements: [
            "a", "article", "b", "br", "button", "code", "details", "div", "h3", "header", "i", "img",
            "input", "label", "li", "option", "output", "pre", "section", "select", "small", "span",
            "strong", "style", "summary", "ul",
            { name: "svg", namespace: "http://www.w3.org/2000/svg", attributes: ["viewBox", "aria-hidden"] },
            { name: "path", namespace: "http://www.w3.org/2000/svg", attributes: ["d"] },
            { name: "circle", namespace: "http://www.w3.org/2000/svg", attributes: ["cx", "cy", "r"] },
            { name: "rect", namespace: "http://www.w3.org/2000/svg", attributes: ["x", "y", "width", "height", "rx"] }
          ],
          attributes: [
            "alt", "aria-atomic", "aria-expanded", "aria-hidden", "aria-label", "aria-live", "aria-pressed",
            "autocomplete", "charset", "checked", "class", "disabled", "height", "href", "id", "loading",
            "max", "min", "name", "placeholder", "referrerpolicy", "rel", "role", "selected", "spellcheck",
            "src", "step", "style", "tabindex", "target", "title", "type", "value", "width",
            "data-animation-action", "data-animation-index", "data-animation-rate", "data-asset-dimensions-index",
            "data-asset-preview-index", "data-audit-copy", "data-audit-index", "data-box-zone", "data-category",
            "data-copy", "data-copy-audit-url", "data-copy-source", "data-copy-svg-index", "data-css-edit", "data-dir",
            "data-effective", "data-font-family", "data-ineffective-index", "data-layout-property", "data-rule-card-index",
            "data-search", "data-sec", "data-source-index", "data-states", "data-svg-preview", "data-theme", "data-toggle"
          ]
        });
    const markupSanitizer = createMarkupSanitizer();
    const setMarkup = (target, markup) => target.setHTML(markup, { sanitizer: markupSanitizer });
    const clearGuides = () => measureGuides.replaceChildren();
    const setGuides = (x, y1, y2, left, midY, right, labelY, verticalLabel, horizontalLabel) => {
      const line = (x1, yStart, x2, yEnd) => {
        const node = document.createElementNS("http://www.w3.org/2000/svg", "line");
        for (const [name, value] of [["x1", x1], ["y1", yStart], ["x2", x2], ["y2", yEnd]]) node.setAttribute(name, String(value));
        return node;
      };
      const text = (tx, ty, value) => {
        const node = document.createElementNS("http://www.w3.org/2000/svg", "text");
        node.setAttribute("x", String(tx)); node.setAttribute("y", String(ty)); node.textContent = value;
        return node;
      };
      measureGuides.replaceChildren(line(x, y1, x, y2), text(x + 5, labelY, `${verticalLabel}px`), line(left, midY, right, midY), text((left + right) / 2, midY - 5, `${horizontalLabel}px`));
    };

    const hide = () => {
      [ovMargin, ovBorder, ovPadding, ovContent, ovOutline, hoverPill].forEach(
        (n) => (n.style.display = "none")
      );
      layoutOverlay.replaceChildren();
      clearGuides();
    };

    const draw = (el, { mouseEvent = null, isPinned = false, highlightZone = null, showBoxModel = true, showTooltip = null, showGuides = false } = {}) => {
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
        display: isPinned && !pinnedOutline.enabled ? "none" : "block",
        top: `${r.top}px`, left: `${r.left}px`,
        width: `${r.width}px`, height: `${r.height}px`
      });
      ovOutline.style.border = isPinned ? `${pinnedOutline.thickness}px solid ${pinnedOutline.color}` : "";
      ovOutline.style.opacity = isPinned ? String(pinnedOutline.opacity / 100) : "";
      ovOutline.classList.toggle("locked", isPinned);
      shadow.host.toggleAttribute("data-locked", isPinned && !showBoxModel);
      layoutOverlay.replaceChildren();
      const display = cs.display;
      if (showBoxModel && /^(inline-)?(flex|grid)$/.test(display)) {
        [...el.children].forEach((child, index) => {
          const cr = child.getBoundingClientRect();
          const mark = document.createElement("div");
          mark.className = "layout-item-marker";
          mark.style.cssText = `left:${cr.left}px;top:${cr.top}px;width:${cr.width}px;height:${cr.height}px`;
          mark.textContent = String(index + 1);
          layoutOverlay.appendChild(mark);
        });
      }
      if (showGuides && el.parentElement) {
        const p = el.parentElement.getBoundingClientRect();
        const x = Math.max(6, Math.min(window.innerWidth - 6, r.left));
        const y1 = Math.max(6, Math.min(window.innerHeight - 6, p.top));
        const y2 = Math.max(6, Math.min(window.innerHeight - 6, r.top));
        measureGuides.setAttribute("viewBox", `0 0 ${window.innerWidth} ${window.innerHeight}`);
        setGuides(x, y1, y2, p.left, r.top + r.height / 2, r.left, (y1 + y2) / 2, fmtPx(Math.abs(r.top - p.top)), fmtPx(Math.abs(r.left - p.left)));
      } else clearGuides();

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
        const layoutRows = /^(inline-)?(flex|grid)$/.test(cs.display)
          ? `<div class="tip-row"><span class="tip-k">layout</span><span class="tip-v"><span class="txt">${cs.display} · ${el.children.length} items · gap ${esc(cs.gap)}</span></span></div>`
          : "";
        const parentDisplay = el.parentElement ? getComputedStyle(el.parentElement).display : "";
        const isFlexOrGridItem = /^(inline-)?(flex|grid)$/.test(parentDisplay);
        const createsStackingContext = cs.position === "fixed" || cs.position === "sticky" ||
          (cs.position !== "static" && cs.zIndex !== "auto") ||
          (isFlexOrGridItem && cs.zIndex !== "auto") ||
          Number(cs.opacity) < 1 || cs.transform !== "none" || cs.filter !== "none" ||
          cs.perspective !== "none" || cs.mixBlendMode !== "normal" ||
          cs.isolation === "isolate" || /(layout|paint|strict|content)/.test(cs.contain);
        const zIndex = `${cs.zIndex}${createsStackingContext ? " · stacking context" : ""}`;
        const spacing = (a, b, c, d) => `${fmtPx(num(a))} ${fmtPx(num(b))} ${fmtPx(num(c))} ${fmtPx(num(d))}`;
        const rowHtml = rows.map((row) => `
          <div class="tip-row">
            <span class="tip-k">${esc(row.key)}</span>
            <span class="tip-v">${row.swatch ? `<i class="tip-sw" style="background:${esc(row.swatch)}"></i>` : ""}<span class="txt" title="${esc(row.full)}">${esc(row.text)}</span></span>
          </div>`).join("");
        setMarkup(hoverPill, `
          <div class="tip-head">
            <span class="tip-name"><span class="tip-tag">&lt;${esc(tag)}&gt;</span><span class="tip-cls">${esc(sel)}</span></span>
            <span class="tip-dim">${fmtPx(r.width)}<i>px</i> × ${fmtPx(r.height)}<i>px</i></span>
          </div>
          <div class="tip-card">
            ${rowHtml}
            <div class="tip-row"><span class="tip-k">z-index</span><span class="tip-v"><span class="txt">${esc(zIndex)}</span></span></div>
            ${layoutRows}
            <div class="tip-box-model">
              <div><span>margin</span><b>${spacing(cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft)}</b></div>
              <div><span>border</span><b>${spacing(cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth)}</b></div>
              <div><span>padding</span><b>${spacing(cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft)}</b></div>
            </div>
            <div class="tip-row tip-a11y">
              <span class="tip-k">contrast</span>
              <span class="tip-v"><span class="txt ${contrast.level === "Low" ? "tip-bad" : "tip-ok"}">${contrast.ratio} · ${contrast.level}</span></span>
            </div>
          </div>`);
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

    const setPinnedOutline = (settings) => {
      pinnedOutline = normalizePinnedOutlineSettings(settings);
    };

    return { draw, hide, setPinnedOutline };
  };
})();
