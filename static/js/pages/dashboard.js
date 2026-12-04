// C. Farmer Dashboard (KPIs, Weather, 5 Interactive Charts, Zone Cards, Activity & Alerts)

import { apiRequest } from "../api.js";
import { renderBarChart, renderLineChart, renderSparkline } from "../charts.js";
import {
  esc,
  formatArea,
  formatMoisture,
  formatTemp,
  formatTime,
  openFarmModal,
  openIrrigationModal,
  openObservationModal,
  openReadingModal,
  openZoneModal,
  renderAppShell,
  showToast,
  sourceBadge,
  severityBadge,
  statusBadge,
} from "../components.js";
import { getActiveLang, t } from "../i18n.js";
import { icon } from "../icons.js";

const SERIES_COLORS = ["#1B827D", "#15324B", "#D97706", "#2E7D5B", "#6366F1", "#B91C1C"];

export async function renderDashboardPage(state, handlers) {
  const user = state.user;
  const lang = getActiveLang(state);
  const farms = state.farms || [];
  const selectedFarm = farms.find((f) => f.id === state.selectedFarmId) || farms[0] || null;
  const perms = user.permissions || {};

  // Empty state for newly registered users with 0 farms (Journey 1)
  if (!selectedFarm) {
    const emptyHtml = `
      <section class="card">
        <div class="empty-state">
          <div class="icon-box icon-box-teal">${icon("sprout", 24)}</div>
          <h3>Welcome, ${esc(user.name)} — Create Your First Farm</h3>
          <p>
            Your account is ready. Add a farm profile and split it into distinct fields/zones so soil moisture,
            observations, and irrigation guidance reflect local crop and soil conditions.
          </p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:6px">
            ${
              perms.can_manage_farms
                ? `<button type="button" class="btn btn-primary" id="dash-create-farm-btn">${icon("plus", 16)} Create My First Farm</button>`
                : `<span class="badge badge-warning">Ask your Farm Manager to invite you to a farm</span>`
            }
          </div>
        </div>
      </section>
    `;
    const slot = renderAppShell(state, "dashboard", "Farmer Dashboard", emptyHtml, handlers);
    slot.querySelector("#dash-create-farm-btn")?.addEventListener("click", () => {
      openFarmModal(state, null, async () => handlers.refresh());
    });
    return;
  }

  const zones = selectedFarm.zones || [];
  const farmAlerts = (state.alerts || []).filter((a) => a.farm_id === selectedFarm.id);
  const activeFarmAlerts = farmAlerts.filter((a) => a.status === "active");
  const readings = state.readingsCache || [];
  const history = state.historyCache || { observations: [], irrigation_logs: [] };
  const weather = selectedFarm.weather;
  const weatherHistory = selectedFarm.weather_history || [];

  // Overall farm monitoring status (never masks stale/disconnected zones!)
  const hasCritical = zones.some((z) => z.status_code === "needs_attention" || z.status_code === "no_data");
  const hasWarning = zones.some((z) => z.status_code === "stale" || z.status_code === "possible_stress");
  const overallStatus =
    zones.length === 0
      ? { code: "no_data", label: "No zones configured" }
      : hasCritical
      ? { code: "needs_attention", label: "Attention Required" }
      : hasWarning
      ? { code: "stale", label: "Check Stale / Stress Zones" }
      : { code: "normal", label: "All Zones Normal" };

  const validMoistureVals = zones
    .filter((z) => z.latest_reading && (z.data_quality === "VALID" || z.data_quality === "MANUAL_FALLBACK"))
    .map((z) => Number(z.latest_reading.value));
  const avgMoisture =
    validMoistureVals.length > 0
      ? `${(validMoistureVals.reduce((a, b) => a + b, 0) / validMoistureVals.length).toFixed(1)}%`
      : "Unavailable";
  const staleOrMissingCount = zones.filter((z) => ["STALE", "MISSING", "DISCONNECTED"].includes(z.data_quality)).length;

  let trendDays = 14;
  let selectedHistZoneId = zones[0]?.id || null;

  const contentHtml = `
    <section class="card" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
      <div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <h2 class="card-title" style="font-size:1.2rem">Welcome, ${esc(user.name)}</h2>
          <span class="badge badge-teal">${esc(user.role_label)}</span>
          ${selectedFarm.is_demo ? `<span class="badge badge-demo">DEMO FARM DATA</span>` : ""}
        </div>
        <p class="card-subtitle">
          Monitoring <strong>${esc(selectedFarm.name)}</strong> · ${esc(selectedFarm.location)} · ${esc(formatArea(selectedFarm.total_area, selectedFarm.area_unit, user))}
        </p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${perms.can_manage_zones ? `<button type="button" class="btn btn-secondary btn-sm" id="dash-add-zone">${icon("plus", 15)} ${esc(t("add_zone", lang))}</button>` : ""}
        ${perms.can_record_readings && zones.length ? `<button type="button" class="btn btn-teal btn-sm" id="dash-add-reading">${icon("droplets", 15)} ${esc(t("record_reading", lang))}</button>` : ""}
        ${perms.can_record_observations && zones.length ? `<button type="button" class="btn btn-primary btn-sm" id="dash-add-obs">${icon("edit", 15)} ${esc(t("log_observation", lang))}</button>` : ""}
      </div>
    </section>

    <section class="kpi-grid" aria-label="Farm key metrics">
      <article class="kpi-card">
        <div class="kpi-label"><span>${esc(t("kpi_zones", lang))}</span>${icon("map", 15)}</div>
        <div class="kpi-value">${zones.length}</div>
        <div class="kpi-meta">${new Set(zones.map((z) => z.crop)).size} distinct crops tracked</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label"><span>${esc(t("kpi_status", lang))}</span>${icon("shield", 15)}</div>
        <div style="margin:4px 0">${statusBadge(overallStatus.code, overallStatus.label, lang)}</div>
        <div class="kpi-meta">${staleOrMissingCount ? `${staleOrMissingCount} zone(s) stale or offline` : "All active zones reporting"}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label"><span>${esc(t("kpi_moisture", lang))}</span>${icon("droplets", 15)}</div>
        <div class="kpi-value">${avgMoisture}</div>
        <div class="kpi-meta">${validMoistureVals.length}/${zones.length} zones with valid fresh readings</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label"><span>${esc(t("kpi_alerts", lang))}</span>${icon("bell", 15)}</div>
        <div class="kpi-value" style="color:${activeFarmAlerts.length ? "var(--red)" : "var(--green)"}">${activeFarmAlerts.length}</div>
        <div class="kpi-meta">${activeFarmAlerts.filter((a) => a.severity === "critical").length} critical · ${activeFarmAlerts.filter((a) => a.severity === "warning").length} attention</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">
          <span>${esc(t("kpi_weather", lang))}</span>
          <button type="button" class="btn btn-ghost btn-xs" id="toggle-weather-btn" title="Simulate unavailable / refresh weather">${icon("refresh", 13)}</button>
        </div>
        ${
          weather && weather.is_available
            ? `
              <div class="kpi-value" style="font-size:1.3rem">${esc(formatTemp(weather.temperature_c, user))}</div>
              <div class="kpi-meta">${esc(weather.condition)} · Rain 24h: ${weather.rainfall_mm_24h} mm</div>
              <div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                <span class="badge badge-demo">DEMO WEATHER</span>
                <span style="font-size:0.7rem;color:var(--text-light)">${esc(formatTime(weather.recorded_at))}</span>
              </div>
            `
            : `
              <div style="margin:4px 0"><span class="badge badge-warning">Unavailable</span></div>
              <div class="kpi-meta">No weather feed connected. Verify rainfall locally before irrigating.</div>
            `
        }
      </article>
    </section>

    <section aria-label="Zone overview">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
        <div>
          <h2 class="card-title">${esc(t("zone_overview", lang))}</h2>
          <p class="card-subtitle">${esc(t("zone_overview_sub", lang))}</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="dash-manage-farms">${esc(t("manage_farms_btn", lang))}</button>
      </div>
      ${
        zones.length === 0
          ? `<div class="empty-state"><h3>No Zones Added Yet</h3><p>Add your first field or zone to track soil moisture, crop stress, and irrigation guidance.</p></div>`
          : `<div class="zone-grid">
              ${zones
                .map((z) => {
                  const r = z.latest_reading;
                  const zSeries = readings
                    .filter((item) => item.zone_id === z.id)
                    .slice(0, 10)
                    .reverse()
                    .map((item) => Number(item.value));
                  const sparkColor =
                    z.status_code === "needs_attention" ? "#B91C1C" : z.status_code === "stale" ? "#D97706" : "#1B827D";

                  return `
                  <article class="card zone-card">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                      <div>
                        <h3 class="card-title">${esc(z.name)}</h3>
                        <div class="card-subtitle">${esc(z.crop)} · ${esc(z.soil_type)} · ${esc(z.irrigation_method)}</div>
                      </div>
                      ${statusBadge(z.status_code, z.status_label, lang)}
                    </div>

                    <div class="zone-card-metrics">
                      <div>
                        ${
                          z.data_quality === "MISSING" || z.data_quality === "DISCONNECTED"
                            ? `<div class="moisture-big" style="font-size:1.05rem;color:var(--red)">Data Unavailable</div>
                               <div style="font-size:0.78rem;color:var(--text-muted)">${z.data_quality === "DISCONNECTED" ? "Sensor disconnected — manual entry recommended" : "No readings recorded yet"}</div>`
                            : z.data_quality === "STALE"
                            ? `<div class="moisture-big" style="color:var(--amber)">${esc(formatMoisture(r.value, user))}</div>
                               <div style="font-size:0.78rem;color:var(--amber)"><strong>STALE DATA (${z.hours_old}h old)</strong> · Last valid: ${esc(formatTime(r.recorded_at))}</div>`
                            : `<div class="moisture-big">${esc(formatMoisture(r.value, user))}</div>
                               <div style="font-size:0.78rem;color:var(--text-muted)">Updated ${esc(formatTime(r.recorded_at))}</div>`
                        }
                      </div>
                      <div>${renderSparkline(zSeries, sparkColor)}</div>
                    </div>

                    <div class="meta-row">
                      ${sourceBadge(r)}
                      <span>Target: ${z.moisture_low}%–${z.moisture_high}%</span>
                      <span>${z.active_alert_count ? `<strong>${z.active_alert_count} active alert(s)</strong>` : "No active alerts"}</span>
                    </div>

                    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:2px">
                      <button type="button" class="btn btn-primary btn-xs" data-inspect-zone="${z.id}">${esc(t("inspect_zone", lang))}</button>
                      ${perms.can_record_readings ? `<button type="button" class="btn btn-secondary btn-xs" data-quick-reading="${z.id}">${esc(t("manual_reading", lang))}</button>` : ""}
                    </div>
                  </article>
                `;
                })
                .join("")}
            </div>`
      }
    </section>

    <section class="grid-2" aria-label="Moisture and comparison charts">
      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Soil Moisture Trends</h3>
            <p class="card-subtitle">Multi-zone progression with hover details (DEMO &amp; Manual sources mixed clearly)</p>
          </div>
          <div class="tabs">
            <button type="button" class="tab-btn active" data-days="14">14d</button>
            <button type="button" class="tab-btn" data-days="7">7d</button>
          </div>
        </div>
        <div id="chart-moisture-trends"></div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Zone-Wise Moisture Comparison</h3>
            <p class="card-subtitle">Latest available readings contrasting field variability across ${esc(selectedFarm.name)}</p>
          </div>
        </div>
        <div id="chart-zone-compare"></div>
      </article>
    </section>

    <section class="grid-3" aria-label="Historical, rainfall and irrigation charts">
      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Historical Zone Variations</h3>
            <p class="card-subtitle">Target comfort band shaded</p>
          </div>
          ${
            zones.length
              ? `<select id="hist-zone-select" class="farm-select" style="font-size:0.8rem;padding:4px 8px">
                   ${zones.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join("")}
                 </select>`
              : ""
          }
        </div>
        <div id="chart-zone-history"></div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Rainfall Trends</h3>
            <p class="card-subtitle">Recent 24h rainfall snapshots (mm) · DEMO</p>
          </div>
          <span class="badge badge-demo">DEMO</span>
        </div>
        <div id="chart-rainfall"></div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Irrigation Activity Over Time</h3>
            <p class="card-subtitle">Farmer-logged manual cycles (liters)</p>
          </div>
          ${perms.can_log_irrigation && zones.length ? `<button type="button" class="btn btn-secondary btn-xs" id="dash-log-irr">+ Log</button>` : ""}
        </div>
        <div id="chart-irrigation"></div>
      </article>
    </section>

    <section class="grid-3" aria-label="Alerts, observations and irrigation logs">
      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Notifications &amp; Warnings</h3>
            <p class="card-subtitle">Active field &amp; data-quality alerts</p>
          </div>
          <button type="button" class="btn btn-ghost btn-xs" id="dash-all-alerts">View All</button>
        </div>
        ${
          activeFarmAlerts.length === 0
            ? `<div class="notice notice-teal"><div>No active alerts for ${esc(selectedFarm.name)}.</div></div>`
            : `<div style="display:grid;gap:10px">
                ${activeFarmAlerts
                  .slice(0, 4)
                  .map(
                    (a) => `
                  <div style="padding:10px 12px;border:1px solid var(--border);border-radius:8px;background:var(--surface-subtle)">
                    <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:4px">
                      <strong style="font-size:0.85rem;color:var(--navy)">${esc(a.category)}</strong>
                      ${severityBadge(a.severity)}
                    </div>
                    <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:6px">${esc(a.reason)}</div>
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.75rem;color:var(--text-light)">
                      <span>${esc(a.zone_name)} · ${esc(formatTime(a.created_at))}</span>
                      ${perms.can_acknowledge_alerts ? `<button type="button" class="btn btn-secondary btn-xs" data-ack-alert="${a.id}">Acknowledge</button>` : ""}
                    </div>
                  </div>
                `
                  )
                  .join("")}
              </div>`
        }
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Recent Observations</h3>
            <p class="card-subtitle">Field &amp; plant health notes</p>
          </div>
          <button type="button" class="btn btn-ghost btn-xs" id="dash-go-stress">Stress AI →</button>
        </div>
        ${
          (history.observations || []).length === 0
            ? `<p style="color:var(--text-muted);font-size:0.88rem">No field observations logged yet.</p>`
            : `<div style="display:grid;gap:10px">
                ${history.observations
                  .slice(0, 4)
                  .map(
                    (o) => `
                  <div style="padding:10px 12px;border:1px solid var(--border);border-radius:8px">
                    <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:3px">
                      <strong style="color:var(--navy)">${esc(o.zone_name)}</strong>
                      <span style="color:var(--text-light)">${esc(formatTime(o.observed_at))}</span>
                    </div>
                    <div style="font-size:0.84rem;font-weight:600;color:var(--teal-700)">${esc(o.symptoms || o.observation_type)}</div>
                    <div style="font-size:0.8rem;color:var(--text-muted)">${esc(o.notes)}</div>
                  </div>
                `
                  )
                  .join("")}
              </div>`
        }
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Irrigation Activity Summary</h3>
            <p class="card-subtitle">Manual logs only (farmer-controlled)</p>
          </div>
          <button type="button" class="btn btn-ghost btn-xs" id="dash-go-guidance">Guidance →</button>
        </div>
        ${
          (history.irrigation_logs || []).length === 0
            ? `<p style="color:var(--text-muted);font-size:0.88rem">No manual irrigation logs recorded yet.</p>`
            : `<div style="display:grid;gap:10px">
                ${history.irrigation_logs
                  .slice(0, 4)
                  .map(
                    (ir) => `
                  <div style="padding:10px 12px;border:1px solid var(--border);border-radius:8px">
                    <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:2px">
                      <strong style="color:var(--navy)">${esc(ir.zone_name)} · ${esc(ir.method)}</strong>
                      <span class="badge badge-neutral">${ir.duration_minutes} min</span>
                    </div>
                    <div style="font-size:0.8rem;color:var(--text-muted)">${ir.volume_liters} L · ${esc(ir.decision_basis || ir.notes || "Manual cycle")}</div>
                    <div style="font-size:0.74rem;color:var(--text-light);margin-top:3px">${esc(formatTime(ir.irrigated_at))} · By ${esc(ir.author_name || "Farmer")}</div>
                  </div>
                `
                  )
                  .join("")}
              </div>`
        }
      </article>
    </section>
  `;

  const slot = renderAppShell(state, "dashboard", "Farmer Dashboard", contentHtml, handlers);

  // Render Charts
  function drawTrends() {
    const cutoffMs = Date.now() - trendDays * 86400 * 1000;
    const series = zones
      .map((z, idx) => {
        const pts = readings
          .filter((r) => r.zone_id === z.id && new Date(r.recorded_at).getTime() >= cutoffMs)
          .slice()
          .reverse()
          .map((r) => ({
            label: r.recorded_at.slice(0, 16),
            displayDate: formatTime(r.recorded_at),
            value: Number(r.value),
            meta: r.source_type === "DEMO_SIMULATED" ? "DEMO DATA" : "Manual Entry",
          }));
        return { name: z.name, color: SERIES_COLORS[idx % SERIES_COLORS.length], points: pts };
      })
      .filter((s) => s.points.length > 0);
    renderLineChart(slot.querySelector("#chart-moisture-trends"), { series, yMin: 10, yMax: 90, unit: "%" });
  }

  function drawZoneCompare() {
    const bars = zones.map((z) => {
      const r = z.latest_reading;
      let color = "#2E7D5B";
      if (z.status_code === "needs_attention" || z.status_code === "no_data") color = "#B91C1C";
      else if (z.status_code === "stale" || z.status_code === "possible_stress") color = "#D97706";
      return {
        label: z.name,
        fullLabel: `${z.name} (${z.crop})`,
        value: r ? Number(r.value) : 0,
        color,
        meta: r ? `${z.status_label} · ${r.source_type === "DEMO_SIMULATED" ? "DEMO" : "Manual"}` : "No reading available",
      };
    });
    renderBarChart(slot.querySelector("#chart-zone-compare"), { bars, yMax: 100, unit: "%" });
  }

  function drawZoneHistory() {
    const targetZone = zones.find((z) => z.id === Number(selectedHistZoneId)) || zones[0];
    if (!targetZone) return;
    const pts = readings
      .filter((r) => r.zone_id === targetZone.id)
      .slice()
      .reverse()
      .map((r) => ({
        label: r.recorded_at.slice(0, 16),
        displayDate: formatTime(r.recorded_at),
        value: Number(r.value),
        meta: r.source_type === "DEMO_SIMULATED" ? "DEMO DATA" : "Manual Entry",
      }));
    renderLineChart(slot.querySelector("#chart-zone-history"), {
      series: [{ name: targetZone.name, color: "#15324B", points: pts }],
      yMin: 10,
      yMax: 90,
      unit: "%",
      bands: { low: targetZone.moisture_low, high: targetZone.moisture_high },
      height: 195,
    });
  }

  function drawRainfall() {
    const bars = weatherHistory
      .filter((w) => w.is_available)
      .map((w) => ({
        label: w.recorded_at.slice(5, 10),
        fullLabel: formatTime(w.recorded_at),
        value: Number(w.rainfall_mm_24h || 0),
        color: "#1B827D",
        meta: `${w.condition} (DEMO)`,
      }));
    renderBarChart(slot.querySelector("#chart-rainfall"), { bars, unit: " mm", height: 195 });
  }

  function drawIrrigation() {
    const bars = (history.irrigation_logs || [])
      .slice(0, 8)
      .reverse()
      .map((ir) => ({
        label: ir.irrigated_at.slice(5, 10),
        fullLabel: `${ir.zone_name} · ${ir.method}`,
        value: Number(ir.volume_liters || 0),
        color: "#15324B",
        meta: `${ir.duration_minutes} min`,
      }));
    renderBarChart(slot.querySelector("#chart-irrigation"), { bars, unit: " L", height: 195 });
  }

  drawTrends();
  drawZoneCompare();
  drawZoneHistory();
  drawRainfall();
  drawIrrigation();

  // Interactions
  slot.querySelectorAll("[data-days]").forEach((btn) => {
    btn.addEventListener("click", () => {
      slot.querySelectorAll("[data-days]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      trendDays = Number(btn.getAttribute("data-days"));
      drawTrends();
    });
  });

  slot.querySelector("#hist-zone-select")?.addEventListener("change", (e) => {
    selectedHistZoneId = Number(e.target.value);
    drawZoneHistory();
  });

  slot.querySelector("#dash-add-zone")?.addEventListener("click", () => {
    openZoneModal(state, selectedFarm.id, null, async () => handlers.refresh());
  });
  slot.querySelector("#dash-add-reading")?.addEventListener("click", () => {
    openReadingModal(zones, null, handlers.refresh);
  });
  slot.querySelector("#dash-add-obs")?.addEventListener("click", () => {
    openObservationModal(zones, null, handlers.refresh);
  });
  slot.querySelector("#dash-log-irr")?.addEventListener("click", () => {
    openIrrigationModal(zones, null, handlers.refresh);
  });
  slot.querySelector("#dash-manage-farms")?.addEventListener("click", () => handlers.navigate("farms"));
  slot.querySelector("#dash-all-alerts")?.addEventListener("click", () => handlers.navigate("alerts"));
  slot.querySelector("#dash-go-stress")?.addEventListener("click", () => handlers.navigate("stress"));
  slot.querySelector("#dash-go-guidance")?.addEventListener("click", () => handlers.navigate("guidance"));

  slot.querySelector("#toggle-weather-btn")?.addEventListener("click", async () => {
    try {
      await apiRequest(`/api/farms/${selectedFarm.id}/weather/toggle`, { method: "POST" });
      showToast("Weather availability state updated.", "info");
      await handlers.refresh();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  slot.querySelectorAll("[data-inspect-zone]").forEach((btn) => {
    btn.addEventListener("click", () => handlers.navigate("zone", btn.getAttribute("data-inspect-zone")));
  });

  slot.querySelectorAll("[data-quick-reading]").forEach((btn) => {
    btn.addEventListener("click", () => openReadingModal(zones, btn.getAttribute("data-quick-reading"), handlers.refresh));
  });

  slot.querySelectorAll("[data-ack-alert]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await apiRequest(`/api/alerts/${btn.getAttribute("data-ack-alert")}/acknowledge`, {
          method: "POST",
          body: { action_note: "Acknowledged from dashboard overview." },
        });
        showToast("Alert acknowledged.", "success");
        await handlers.refresh();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}
