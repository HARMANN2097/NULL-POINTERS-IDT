// G. Smart Irrigation Guidance (Advisory Decision Support Only — Farmer Remains in Control)

import { apiRequest } from "../api.js";
import {
  esc,
  formatTemp,
  formatTime,
  openIrrigationModal,
  openReadingModal,
  renderAppShell,
  showToast,
  statusBadge,
} from "../components.js";
import { icon } from "../icons.js";

export async function renderGuidancePage(state, handlers) {
  const user = state.user;
  const perms = user.permissions || {};
  const farms = state.farms || [];
  const selectedFarm = farms.find((f) => f.id === state.selectedFarmId) || farms[0] || null;

  if (!selectedFarm || (selectedFarm.zones || []).length === 0) {
    renderAppShell(
      state,
      "guidance",
      "Smart Irrigation Guidance",
      `<div class="card"><div class="empty-state"><h3>No Field Zones to Evaluate</h3><p>Add a farm and zones first so AgriPulse can present zone-specific irrigation guidance.</p><button type="button" class="btn btn-primary" id="guid-go-farms">Go to Farms &amp; Zones</button></div></div>`,
      handlers
    ).querySelector("#guid-go-farms")?.addEventListener("click", () => handlers.navigate("farms"));
    return;
  }

  const res = await apiRequest(`/api/guidance?farm_id=${selectedFarm.id}`);
  const items = res.guidance || [];
  const weather = res.weather;
  const zones = selectedFarm.zones || [];

  const contentHtml = `
    <div class="notice notice-navy">
      ${icon("compass", 18)}
      <div>
        <strong>Advisory Decision Support Only — No Automatic Pump or Valve Control:</strong>
        Suggestions below combine available soil moisture readings, zone crop/soil metadata, and rainfall context.
        Missing or stale readings are explicitly disclosed so farmers make the final irrigation decision.
      </div>
    </div>

    <section class="card" style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
      <div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <h2 class="card-title">Farm Weather &amp; Rainfall Context</h2>
          ${weather && weather.is_available ? `<span class="badge badge-demo">${esc(weather.source_label)}</span>` : `<span class="badge badge-warning">Unavailable</span>`}
        </div>
        ${
          weather && weather.is_available
            ? `<p class="card-subtitle">
                 ${esc(weather.location_label)} · Temp: <strong>${esc(formatTemp(weather.temperature_c, user))}</strong> · Humidity: ${weather.humidity_pct}% · 24h Rainfall: <strong>${weather.rainfall_mm_24h} mm</strong> · Forecast Rain: <strong>${weather.forecast_rain_mm} mm</strong> · Updated ${esc(formatTime(weather.recorded_at))}
               </p>`
            : `<p class="card-subtitle">Weather data is currently unavailable. Guidance relies solely on local field readings and manual observations.</p>`
        }
      </div>
      <button type="button" class="btn btn-secondary btn-sm" id="guid-toggle-weather">${icon("refresh", 14)} ${weather && weather.is_available ? "Simulate Weather Outage" : "Restore DEMO Weather"}</button>
    </section>

    <section class="zone-grid">
      ${items
        .map((g) => {
          const borderColor =
            g.urgency === "critical" ? "var(--red-border)" : g.urgency === "attention" ? "var(--amber-border)" : "var(--border)";
          const noticeCls =
            g.urgency === "critical" ? "notice-red" : g.urgency === "attention" ? "notice-amber" : "notice-teal";
          return `
          <article class="card" style="border-color:${borderColor};display:flex;flex-direction:column;gap:12px">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
              <div>
                <h3 class="card-title">${esc(g.zone_name)}</h3>
                <div class="card-subtitle">${esc(g.crop)} · ${esc(g.soil_type)} · ${esc(g.irrigation_method)}</div>
              </div>
              ${statusBadge(g.status_code, g.status_code === "normal" ? "Normal" : g.status_code === "stale" ? "Data Stale" : g.status_code === "no_data" ? "No Data" : "Attention")}
            </div>

            <div class="notice ${noticeCls}">
              <div>
                <strong style="font-size:0.94rem;display:block">${esc(g.guidance_level)}</strong>
                <div style="font-size:0.8rem;margin-top:3px">Moisture input: <strong>${esc(g.reading_summary)}</strong></div>
                <div style="font-size:0.75rem;margin-top:2px">Last updated: ${g.last_updated ? esc(formatTime(g.last_updated)) : "Unavailable"}</div>
              </div>
            </div>

            <div>
              <strong style="font-size:0.84rem;color:var(--navy)">Why this guidance is shown:</strong>
              <ul style="margin:6px 0 0 18px;padding:0;font-size:0.84rem;color:var(--text-muted);display:grid;gap:4px">
                ${g.reasons.map((r) => `<li>${esc(r)}</li>`).join("")}
              </ul>
            </div>

            ${
              g.missing_inputs && g.missing_inputs.length > 0
                ? `<div class="notice notice-amber" style="font-size:0.81rem">
                     <div>
                       <strong>Missing / Unreliable Inputs Disclosed:</strong>
                       <ul style="margin:4px 0 0 16px;padding:0">
                         ${g.missing_inputs.map((m) => `<li>${esc(m)}</li>`).join("")}
                       </ul>
                     </div>
                   </div>`
                : ""
            }

            <div style="font-size:0.77rem;color:var(--text-light);border-top:1px solid var(--border);padding-top:8px">
              ${esc(g.disclaimer)}
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${perms.can_log_irrigation ? `<button type="button" class="btn btn-teal btn-xs" data-log-irr="${g.zone_id}">Log Manual Irrigation</button>` : ""}
              ${perms.can_record_readings ? `<button type="button" class="btn btn-secondary btn-xs" data-log-rd="${g.zone_id}">Update Soil Reading</button>` : ""}
              <button type="button" class="btn btn-ghost btn-xs" data-open-zone="${g.zone_id}">Inspect Zone →</button>
            </div>
          </article>
        `;
        })
        .join("")}
    </section>
  `;

  const slot = renderAppShell(state, "guidance", "Smart Irrigation Guidance", contentHtml, handlers);

  slot.querySelector("#guid-toggle-weather")?.addEventListener("click", async () => {
    try {
      await apiRequest(`/api/farms/${selectedFarm.id}/weather/toggle`, { method: "POST" });
      showToast("Weather context updated.", "info");
      await handlers.refresh();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  slot.querySelectorAll("[data-log-irr]").forEach((btn) => {
    btn.addEventListener("click", () => openIrrigationModal(zones, btn.getAttribute("data-log-irr"), handlers.refresh));
  });
  slot.querySelectorAll("[data-log-rd]").forEach((btn) => {
    btn.addEventListener("click", () => openReadingModal(zones, btn.getAttribute("data-log-rd"), handlers.refresh));
  });
  slot.querySelectorAll("[data-open-zone]").forEach((btn) => {
    btn.addEventListener("click", () => handlers.navigate("zone", btn.getAttribute("data-open-zone")));
  });
}
