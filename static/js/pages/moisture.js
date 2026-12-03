// E. Soil Moisture Monitoring (Zone Readings, Historical Charts, Stale/Offline States, Manual Entry & Demo Simulation)

import { apiRequest } from "../api.js";
import { renderLineChart } from "../charts.js";
import {
  esc,
  formatMoisture,
  formatTime,
  renderAppShell,
  showToast,
  sourceBadge,
  statusBadge,
} from "../components.js";
import { icon } from "../icons.js";

export async function renderMoisturePage(state, handlers) {
  const user = state.user;
  const perms = user.permissions || {};
  const farms = state.farms || [];
  const selectedFarm = farms.find((f) => f.id === state.selectedFarmId) || farms[0] || null;

  if (!selectedFarm || (selectedFarm.zones || []).length === 0) {
    renderAppShell(
      state,
      "moisture",
      "Soil Moisture Monitoring",
      `<div class="card"><div class="empty-state"><h3>No Zones Available</h3><p>Create a farm and at least one field/zone in Farms &amp; Zones to monitor or enter soil moisture readings.</p><button type="button" class="btn btn-primary" id="moist-go-farms">Go to Farms &amp; Zones</button></div></div>`,
      handlers
    ).querySelector("#moist-go-farms")?.addEventListener("click", () => handlers.navigate("farms"));
    return;
  }

  const zones = selectedFarm.zones;
  const readings = state.readingsCache || [];
  let filterZoneId = "all";

  const contentHtml = `
    <div class="notice notice-navy">
      ${icon("droplets", 18)}
      <div>
        <strong>Data Provenance &amp; Freshness Guarantee:</strong> Simulated sensor feeds are explicitly marked
        <span class="badge badge-demo">DEMO DATA</span>. Stale readings older than a zone's freshness window or disconnected sensors
        are never shown as healthy live data—manual field entry is always available below.
      </div>
    </div>

    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Manual Soil Moisture Entry</h2>
            <p class="card-subtitle">Record a field probe or manual inspection reading immediately</p>
          </div>
          <span class="badge badge-teal">Manual Fallback Ready</span>
        </div>
        ${
          perms.can_record_readings
            ? `<form id="inline-reading-form" class="form-grid">
                 <div class="field">
                   <label for="m-zone">Field / Zone *</label>
                   <select id="m-zone" name="zone_id">
                     ${zones.map((z) => `<option value="${z.id}">${esc(z.name)} (${esc(z.crop)})</option>`).join("")}
                   </select>
                 </div>
                 <div class="field">
                   <label for="m-val">Moisture (% VWC) *</label>
                   <input id="m-val" name="value" type="number" step="0.1" min="0" max="100" required placeholder="e.g., 36.2" />
                 </div>
                 <div class="field">
                   <label for="m-cal">Sensor / Calibration Note</label>
                   <input id="m-cal" name="calibration_note" value="Handheld probe / manual feel check" />
                 </div>
                 <div class="field">
                   <label for="m-notes">Field Notes</label>
                   <input id="m-notes" name="notes" placeholder="e.g., Checked at 12 cm depth" />
                 </div>
                 <div class="field full" style="display:flex;justify-content:flex-end">
                   <button type="submit" class="btn btn-teal">${icon("plus", 15)} Save Manual Reading</button>
                 </div>
               </form>`
            : `<div class="notice notice-amber"><div>Your role (${esc(user.role_label)}) has read-only access to moisture logs.</div></div>`
        }
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Moisture History Graph</h2>
            <p class="card-subtitle">Compare zones or inspect a single field's readings over time</p>
          </div>
          <select id="moisture-chart-filter" class="farm-select" style="font-size:0.82rem;padding:5px 10px">
            <option value="all">All Zones (${zones.length})</option>
            ${zones.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join("")}
          </select>
        </div>
        <div id="moisture-page-chart"></div>
      </article>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Zone-Wise Current Moisture &amp; Sensor State</h2>
          <p class="card-subtitle">Test simulated readings, disconnection handling, or manual checks per zone</p>
        </div>
      </div>

      <div class="zone-grid">
        ${zones
          .map((z) => {
            const r = z.latest_reading;
            return `
            <article class="card card-compact" style="background:var(--surface-subtle)">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px">
                <div>
                  <h3 class="card-title" style="font-size:1rem">${esc(z.name)}</h3>
                  <div class="card-subtitle">${esc(z.crop)} · ${esc(z.soil_type)} · Sensor: ${esc(z.sensor_id || "Manual Only")}</div>
                </div>
                ${statusBadge(z.status_code, z.status_label)}
              </div>

              ${
                z.data_quality === "STALE"
                  ? `<div class="notice notice-amber" style="margin-bottom:10px">
                       ${icon("alertTriangle", 16)}
                       <div><strong>Stale Data Warning:</strong> Latest reading (${esc(formatMoisture(r.value, user))}) is ${z.hours_old}h old (freshness limit: ${z.freshness_hours}h). Record a fresh manual check.</div>
                     </div>`
                  : z.data_quality === "DISCONNECTED" || z.data_quality === "MISSING"
                  ? `<div class="notice notice-red" style="margin-bottom:10px">
                       ${icon("wifiOff", 16)}
                       <div><strong>${z.data_quality === "DISCONNECTED" ? "Sensor Disconnected" : "Data Missing"}:</strong> No valid current reading. Use manual entry to record moisture.</div>
                     </div>`
                  : ""
              }

              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px">
                <div>
                  <div class="moisture-big" style="font-size:1.35rem">${r ? esc(formatMoisture(r.value, user)) : "Unavailable"}</div>
                  <div style="font-size:0.78rem;color:var(--text-light)">${r ? `Recorded ${esc(formatTime(r.recorded_at))}` : "No timestamp"} · Target ${z.moisture_low}%–${z.moisture_high}%</div>
                </div>
                ${sourceBadge(r)}
              </div>

              ${
                perms.can_record_readings
                  ? `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
                       <button type="button" class="btn btn-secondary btn-xs" data-sim-zone="${z.id}">${icon("refresh", 13)} Simulate DEMO Reading</button>
                       <select class="farm-select" style="font-size:0.76rem;padding:4px 8px" data-mode-select="${z.id}" aria-label="Sensor mode for ${esc(z.name)}">
                         <option value="DEMO_SIMULATED" ${z.sensor_mode === "DEMO_SIMULATED" ? "selected" : ""}>Mode: Simulated (DEMO)</option>
                         <option value="MANUAL_ONLY" ${z.sensor_mode === "MANUAL_ONLY" ? "selected" : ""}>Mode: Manual Entry Only</option>
                         <option value="DISCONNECTED" ${z.sensor_mode === "DISCONNECTED" ? "selected" : ""}>Mode: Disconnected</option>
                       </select>
                     </div>`
                  : ""
              }
            </article>
          `;
          })
          .join("")}
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Recent Reading Log</h2>
          <p class="card-subtitle">All readings retain source type, calibration note, and exact timestamp</p>
        </div>
      </div>
      <div class="table-wrap" id="moisture-table-slot"></div>
    </section>
  `;

  const slot = renderAppShell(state, "moisture", "Soil Moisture Monitoring", contentHtml, handlers);
  const COLORS = ["#1B827D", "#15324B", "#D97706", "#2E7D5B"];

  function drawChartAndTable() {
    const targetZones = filterZoneId === "all" ? zones : zones.filter((z) => z.id === Number(filterZoneId));
    const singleZone = targetZones.length === 1 ? targetZones[0] : null;
    const series = targetZones
      .map((z, idx) => ({
        name: z.name,
        color: COLORS[idx % COLORS.length],
        points: readings
          .filter((r) => r.zone_id === z.id)
          .slice(0, 20)
          .reverse()
          .map((r) => ({
            label: r.recorded_at.slice(0, 16),
            displayDate: formatTime(r.recorded_at),
            value: Number(r.value),
            meta: r.source_type === "DEMO_SIMULATED" ? "DEMO DATA" : "Manual Entry",
          })),
      }))
      .filter((s) => s.points.length > 0);

    renderLineChart(slot.querySelector("#moisture-page-chart"), {
      series,
      yMin: 10,
      yMax: 90,
      unit: "%",
      bands: singleZone ? { low: singleZone.moisture_low, high: singleZone.moisture_high } : null,
      height: 225,
    });

    const filteredReadings = filterZoneId === "all" ? readings : readings.filter((r) => r.zone_id === Number(filterZoneId));
    const tableSlot = slot.querySelector("#moisture-table-slot");
    if (filteredReadings.length === 0) {
      tableSlot.innerHTML = `<div style="padding:18px;color:var(--text-muted)">No readings recorded for this selection yet.</div>`;
      return;
    }

    tableSlot.innerHTML = `
      <table>
        <thead>
          <tr><th>Timestamp</th><th>Zone</th><th>Value</th><th>Source</th><th>Entered By / Sensor</th><th>Notes</th></tr>
        </thead>
        <tbody>
          ${filteredReadings
            .slice(0, 40)
            .map(
              (r) => `
            <tr>
              <td>${esc(formatTime(r.recorded_at))}</td>
              <td><strong>${esc(r.zone_name)}</strong><div style="font-size:0.75rem;color:var(--text-light)">${esc(r.crop)}</div></td>
              <td><strong>${esc(formatMoisture(r.value, user))}</strong></td>
              <td>${sourceBadge(r)}</td>
              <td style="font-size:0.82rem">${esc(r.entered_by || r.sensor_id || "—")}</td>
              <td style="font-size:0.82rem;color:var(--text-muted)">${esc(r.notes || r.calibration_note || "—")}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
  }

  drawChartAndTable();

  slot.querySelector("#moisture-chart-filter")?.addEventListener("change", (e) => {
    filterZoneId = e.target.value;
    drawChartAndTable();
  });

  slot.querySelector("#inline-reading-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target).entries());
    try {
      await apiRequest("/api/readings", { method: "POST", body });
      showToast("Manual moisture reading recorded.", "success");
      await handlers.refresh();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  slot.querySelectorAll("[data-sim-zone]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await apiRequest(`/api/zones/${btn.getAttribute("data-sim-zone")}/simulate-reading`, { method: "POST" });
        showToast("Simulated DEMO reading added.", "info");
        await handlers.refresh();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  slot.querySelectorAll("[data-mode-select]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      try {
        await apiRequest(`/api/zones/${sel.getAttribute("data-mode-select")}/sensor-mode`, {
          method: "POST",
          body: { sensor_mode: sel.value },
        });
        showToast("Zone sensor mode updated.", "success");
        await handlers.refresh();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}
