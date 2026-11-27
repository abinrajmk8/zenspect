(() => {
  window.__ZenSpect = window.__ZenSpect || {};

  window.__ZenSpect.createOverlay = (shadow) => {
    const { num, rgbToHex, getSelector } = window.__ZenSpect.utils;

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

    const draw = (el, { mouseEvent = null, isPinned = false } = {}) => {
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
        display: "block",
        top: `${r.top - mt}px`, left: `${r.left - ml}px`,
        width: `${r.width + ml + mr}px`, height: `${r.height + mt + mb}px`
      });
      Object.assign(ovBorder.style, {
        display: "block",
        top: `${r.top}px`, left: `${r.left}px`,
        width: `${r.width}px`, height: `${r.height}px`
      });
      Object.assign(ovPadding.style, {
        display: "block",
        top: `${r.top + bt}px`, left: `${r.left + bl}px`,
        width: `${Math.max(0, r.width - bl - br)}px`, height: `${Math.max(0, r.height - bt - bb)}px`
      });
      Object.assign(ovContent.style, {
        display: "block",
        top: `${r.top + bt + pt}px`, left: `${r.left + bl + pl}px`,
        width: `${Math.max(0, r.width - bl - br - pl - pr)}px`, height: `${Math.max(0, r.height - bt - bb - pt - pb)}px`
      });
      Object.assign(ovOutline.style, {
        display: "block",
        top: `${r.top}px`, left: `${r.left}px`,
        width: `${r.width}px`, height: `${r.height}px`
      });

      if (mouseEvent && !isPinned) {
        const font = cs.fontFamily.split(",")[0].replace(/['"]/g, "");
        const colorHex = rgbToHex(cs.color);
        hoverPill.innerHTML = `
          <span class="pill-tag">${getSelector(el)}</span>
          <span class="pill-dim">${Math.round(r.width)}×${Math.round(r.height)}</span>
          <span class="pill-font">${font} ${cs.fontSize}/${cs.lineHeight} ${cs.fontWeight}</span>
          <span class="pill-swatch" style="background:${cs.color}"></span>
          <span>${colorHex}</span>
        `;
        hoverPill.style.display = "flex";
        const pw = hoverPill.offsetWidth || 260;
        const px = Math.min(window.innerWidth - pw - 10, Math.max(10, mouseEvent.clientX + 12));
        const py = mouseEvent.clientY - 36 < 8 ? mouseEvent.clientY + 18 : mouseEvent.clientY - 36;
        hoverPill.style.left = `${px}px`;
        hoverPill.style.top = `${py}px`;
      } else {
        hoverPill.style.display = "none";
      }
    };

    return { draw, hide };
  };
})();
