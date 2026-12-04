// Lightweight interactive SVG chart components with tooltips and zero CDN dependencies

function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function attachHoverHandlers(container, tooltipEl) {
  const targets = container.querySelectorAll("[data-tip]");
  targets.forEach((node) => {
    node.addEventListener("mouseenter", () => {
      tooltipEl.innerHTML = node.getAttribute("data-tip");
      tooltipEl.style.opacity = "1";
    });
    node.addEventListener("mousemove", (evt) => {
      const rect = container.getBoundingClientRect();
      const x = Math.min(rect.width - 170, Math.max(8, evt.clientX - rect.left + 12));
      const y = Math.max(6, evt.clientY - rect.top - 38);
      tooltipEl.style.left = `${x}px`;
      tooltipEl.style.top = `${y}px`;
    });
    node.addEventListener("mouseleave", () => {
      tooltipEl.style.opacity = "0";
    });
  });
}

export function renderLineChart(container, { series = [], yMin = 0, yMax = 100, unit = "%", bands = null, height = 220 }) {
  if (!container) return;
  const allPoints = series.flatMap((s) => s.points || []);
  if (allPoints.length === 0) {
    container.innerHTML = `<div class="empty-state" style="padding:24px"><p>No time-series readings available for this selection yet.</p></div>`;
    return;
  }

  const width = 620;
  const pad = { top: 16, right: 20, bottom: 32, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  // Unique sorted date/timestamp labels across series
  const labelSet = [];
  const seen = new Set();
  series.forEach((s) => {
    (s.points || []).forEach((pt) => {
      if (!seen.has(pt.label)) {
        seen.add(pt.label);
        labelSet.push(pt.label);
      }
    });
  });
  labelSet.sort((a, b) => a.localeCompare(b));
  const labelIndex = new Map(labelSet.map((l, idx) => [l, idx]));
  const xDenom = Math.max(1, labelSet.length - 1);

  const mapX = (idx) => pad.left + (idx / xDenom) * plotW;
  const mapY = (val) => pad.top + plotH - ((Math.max(yMin, Math.min(yMax, val)) - yMin) / (yMax - yMin)) * plotH;

  let svg = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Trend chart">`;

  // Horizontal grid lines
  const ticks = 4;
  for (let i = 0; i <= ticks; i += 1) {
    const val = yMin + ((yMax - yMin) * i) / ticks;
    const y = mapY(val);
    svg += `<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="var(--border)" stroke-width="1"/>`;
    svg += `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--text-light)">${Math.round(val)}${escHtml(unit)}</text>`;
  }

  // Optional target moisture threshold band
  if (bands && bands.low != null && bands.high != null) {
    const yTop = mapY(bands.high);
    const yBot = mapY(bands.low);
    svg += `<rect x="${pad.left}" y="${yTop}" width="${plotW}" height="${Math.max(0, yBot - yTop)}" fill="var(--teal-100)" opacity="0.75"/>`;
    svg += `<line x1="${pad.left}" y1="${yBot}" x2="${width - pad.right}" y2="${yBot}" stroke="#D97706" stroke-dasharray="4 4" stroke-width="1.2"/>`;
    svg += `<line x1="${pad.left}" y1="${yTop}" x2="${width - pad.right}" y2="${yTop}" stroke="var(--teal)" stroke-dasharray="4 4" stroke-width="1.2"/>`;
  }

  // X-axis ticks (max 6 labels)
  const step = Math.max(1, Math.ceil(labelSet.length / 6));
  labelSet.forEach((lbl, idx) => {
    if (idx % step === 0 || idx === labelSet.length - 1) {
      const x = mapX(idx);
      const shortLbl = lbl.length >= 10 ? lbl.slice(5, 10) : lbl;
      svg += `<text x="${x}" y="${height - 8}" text-anchor="middle" font-size="11" fill="var(--text-light)">${escHtml(shortLbl)}</text>`;
    }
  });

  // Lines & interactive points
  series.forEach((s) => {
    const pts = (s.points || [])
      .slice()
      .sort((a, b) => a.label.localeCompare(b.label))
      .map((p) => ({
        ...p,
        x: mapX(labelIndex.get(p.label) ?? 0),
        y: mapY(p.value),
      }));
    if (pts.length === 0) return;

    const polyPoints = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    svg += `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${polyPoints}"/>`;

    pts.forEach((p) => {
      const tip = `<strong>${escHtml(s.name)}</strong><br/>${escHtml(p.displayDate || p.label)}: <b>${p.value}${escHtml(unit)}</b>${p.meta ? `<br/>${escHtml(p.meta)}` : ""}`;
      svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="var(--surface)" stroke="${s.color}" stroke-width="2.4" data-tip="${escHtml(tip)}" style="cursor:pointer"/>`;
    });
  });

  svg += `</svg>`;

  const legend = series
    .map(
      (s) =>
        `<span class="legend-item"><span class="legend-dot" style="background:${s.color}"></span>${escHtml(s.name)}</span>`
    )
    .join("");

  container.innerHTML = `<div class="chart-wrap">${svg}<div class="chart-tooltip"></div></div>${
    series.length > 0 ? `<div class="chart-legend">${legend}</div>` : ""
  }`;

  const tooltipEl = container.querySelector(".chart-tooltip");
  attachHoverHandlers(container, tooltipEl);
}

export function renderBarChart(container, { bars = [], yMax = null, unit = "", height = 210 }) {
  if (!container) return;
  if (!bars || bars.length === 0) {
    container.innerHTML = `<div class="empty-state" style="padding:24px"><p>No records available to display yet.</p></div>`;
    return;
  }

  const maxData = Math.max(...bars.map((b) => Number(b.value) || 0), 1);
  const topVal = yMax != null ? yMax : Math.ceil(maxData * 1.2);

  const width = 600;
  const pad = { top: 18, right: 16, bottom: 40, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  let svg = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Bar chart">`;

  for (let i = 0; i <= 4; i += 1) {
    const v = (topVal * i) / 4;
    const y = pad.top + plotH - (v / topVal) * plotH;
    svg += `<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="var(--border)" stroke-width="1"/>`;
    svg += `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--text-light)">${Math.round(v)}${escHtml(unit)}</text>`;
  }

  const slotW = plotW / bars.length;
  const barW = Math.min(48, slotW * 0.56);

  bars.forEach((b, idx) => {
    const val = Math.max(0, Number(b.value) || 0);
    const barH = (Math.min(topVal, val) / topVal) * plotH;
    const x = pad.left + idx * slotW + (slotW - barW) / 2;
    const y = pad.top + plotH - barH;
    const color = b.color || "#1B827D";
    const tip = `<strong>${escHtml(b.fullLabel || b.label)}</strong><br/>${val}${escHtml(unit)}${b.meta ? `<br/>${escHtml(b.meta)}` : ""}`;

    svg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, barH).toFixed(1)}" rx="5" fill="${color}" data-tip="${escHtml(tip)}" style="cursor:pointer"/>`;
    svg += `<text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(12, y - 5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--navy)">${val}${escHtml(unit)}</text>`;
    const shortLbl = b.label.length > 13 ? `${b.label.slice(0, 11)}..` : b.label;
    svg += `<text x="${(x + barW / 2).toFixed(1)}" y="${height - 12}" text-anchor="middle" font-size="10.5" fill="var(--text-muted)">${escHtml(shortLbl)}</text>`;
  });

  svg += `</svg>`;
  container.innerHTML = `<div class="chart-wrap">${svg}<div class="chart-tooltip"></div></div>`;
  attachHoverHandlers(container, container.querySelector(".chart-tooltip"));
}

export function renderSparkline(values = [], stroke = "#1B827D") {
  if (!values || values.length < 2) {
    return `<svg width="96" height="32" viewBox="0 0 96 32" aria-hidden="true"><line x1="4" y1="16" x2="92" y2="16" stroke="#CBD5E1" stroke-dasharray="3 3" stroke-width="1.5"/></svg>`;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const pts = values
    .map((v, idx) => {
      const x = 4 + (idx / (values.length - 1)) * 88;
      const y = 26 - ((v - min) / span) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return `<svg width="96" height="32" viewBox="0 0 96 32" aria-hidden="true"><polyline fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`;
}
