// D. Farm & Field/Zone Management + Focused Zone Detail View

import { apiRequest } from "../api.js";
import { renderLineChart } from "../charts.js";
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
  statusBadge,
} from "../components.js";
import { getActiveLang, t } from "../i18n.js";
import { icon } from "../icons.js";

export async function renderFarmsPage(state, handlers) {
  const user = state.user;
  const lang = getActiveLang(state);
  const farms = state.farms || [];
  const perms = user.permissions || {};
  let searchText = "";

  const contentHtml = `
    <section class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      <div>
        <h2 class="card-title">${esc(t("farms_title", lang))}</h2>
        <p class="card-subtitle">${esc(t("farms_sub", lang))}</p>
      </div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <input type="search" id="farm-search-input" placeholder="${esc(t("farms_search_ph", lang))}" style="padding:8px 12px;border:1px solid var(--border-strong);border-radius:8px;min-width:240px" />
        ${
          perms.can_manage_farms
            ? `<button type="button" class="btn btn-primary btn-sm" id="add-farm-btn">${icon("plus", 15)} ${esc(t("farms_create", lang))}</button>`
            : `<span class="badge badge-neutral">Read-only (${esc(user.role_label)})</span>`
        }
      </div>
    </section>

    <div id="farms-list-slot"></div>
  `;

  const slot = renderAppShell(state, "farms", "Farms & Zones", contentHtml, handlers);

  function renderFarmsList() {
    const q = searchText.trim().toLowerCase();
    const listSlot = slot.querySelector("#farms-list-slot");

    if (farms.length === 0) {
      listSlot.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <div class="icon-box icon-box-teal">${icon("map", 22)}</div>
            <h3>No Farms Configured Yet</h3>
            <p>Start by creating a farm profile, then add individual fields or zones to track their distinct soil and crop conditions.</p>
            ${
              perms.can_manage_farms
                ? `<button type="button" class="btn btn-primary" id="empty-create-farm-btn">${icon("plus", 15)} Create Your First Farm</button>`
                : ""
            }
          </div>
        </div>
      `;
      listSlot.querySelector("#empty-create-farm-btn")?.addEventListener("click", () => {
        openFarmModal(state, null, async () => handlers.refresh());
      });
      return;
    }

    const filteredFarms = farms.filter((f) => {
      if (!q) return true;
      const farmMatch = `${f.name} ${f.location} ${f.district} ${f.state}`.toLowerCase().includes(q);
      const zoneMatch = (f.zones || []).some((z) => `${z.name} ${z.crop} ${z.soil_type} ${z.irrigation_method}`.toLowerCase().includes(q));
      return farmMatch || zoneMatch;
    });

    if (filteredFarms.length === 0) {
      listSlot.innerHTML = `<div class="card"><div class="empty-state"><h3>No matching farms or zones</h3><p>Try clearing your search filter.</p></div></div>`;
      return;
    }

    listSlot.innerHTML = filteredFarms
      .map((f) => {
        const zones = (f.zones || []).filter((z) => !q || `${f.name} ${f.location} ${z.name} ${z.crop} ${z.soil_type}`.toLowerCase().includes(q));
        return `
        <section class="card" style="margin-bottom:18px">
          <div class="card-header" style="flex-wrap:wrap">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <h3 class="card-title" style="font-size:1.15rem">${esc(f.name)}</h3>
                ${f.is_demo ? `<span class="badge badge-demo">DEMO FARM</span>` : ""}
              </div>
              <p class="card-subtitle">${esc(f.location)}${f.district ? ` · ${esc(f.district)}` : ""} · ${esc(formatArea(f.total_area, f.area_unit, user))} · ${esc(f.timezone)}</p>
              ${f.notes ? `<p style="margin:6px 0 0;font-size:0.84rem;color:var(--text-muted)">${esc(f.notes)}</p>` : ""}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${
                perms.can_manage_zones
                  ? `<button type="button" class="btn btn-teal btn-sm" data-add-zone="${f.id}">${icon("plus", 14)} Add Zone</button>`
                  : ""
              }
              ${
                perms.can_manage_farms
                  ? `<button type="button" class="btn btn-secondary btn-sm" data-edit-farm="${f.id}">${icon("edit", 14)} Edit Farm</button>`
                  : ""
              }
            </div>
          </div>

          ${
            zones.length === 0
              ? `<div class="empty-state" style="padding:22px">
                   <h3>No Zones Added to This Farm</h3>
                   <p>Add fields or zones to capture soil type, crop variety, and zone-specific moisture readings.</p>
                   ${perms.can_manage_zones ? `<button type="button" class="btn btn-teal btn-sm" data-add-zone="${f.id}">${icon("plus", 14)} Add First Zone</button>` : ""}
                 </div>`
              : `<div class="zone-grid">
                  ${zones
                    .map((z) => {
                      const r = z.latest_reading;
                      return `
                      <article class="card card-compact zone-card" style="background:var(--surface-subtle)">
                        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                          <div>
                            <h4 class="card-title" style="font-size:0.98rem">${esc(z.name)}</h4>
                            <div class="card-subtitle"><strong>${esc(z.crop)}</strong> · ${esc(z.soil_type)} · ${esc(formatArea(z.area, z.area_unit, user))}</div>
                          </div>
                          ${statusBadge(z.status_code, z.status_label)}
                        </div>

                        <div style="font-size:0.82rem;color:var(--text-muted)">
                          <div>Irrigation: <strong>${esc(z.irrigation_method)}</strong> · Target: ${z.moisture_low}%–${z.moisture_high}% · Freshness: ${z.freshness_hours}h</div>
                          <div style="margin-top:3px">${esc(z.soil_note)}</div>
                        </div>

                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--border)">
                          <div>
                            <div style="font-weight:700;color:var(--navy)">
                              ${r ? esc(formatMoisture(r.value, user)) : "No readings"}
                              ${z.data_quality === "STALE" ? `<span class="badge badge-warning" style="margin-left:4px">STALE</span>` : ""}
                            </div>
                            <div style="font-size:0.75rem;color:var(--text-light)">${r ? esc(formatTime(r.recorded_at)) : "Manual entry needed"}</div>
                          </div>
                          ${sourceBadge(r)}
                        </div>

                        <div style="display:flex;gap:8px;flex-wrap:wrap">
                          <button type="button" class="btn btn-primary btn-xs" data-view-zone="${z.id}">${esc(t("inspect_zone", lang))}</button>
                          ${perms.can_manage_zones ? `<button type="button" class="btn btn-secondary btn-xs" data-edit-zone="${z.id}" data-farm-id="${f.id}">${esc(t("edit", lang))}</button>` : ""}
                          ${perms.can_record_readings ? `<button type="button" class="btn btn-secondary btn-xs" data-zone-reading="${z.id}" data-farm-id="${f.id}">${esc(t("manual_reading", lang))}</button>` : ""}
                        </div>
                      </article>
                    `;
                    })
                    .join("")}
                </div>`
          }
        </section>
      `;
      })
      .join("");

    listSlot.querySelectorAll("[data-add-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openZoneModal(state, Number(btn.getAttribute("data-add-zone")), null, async () => handlers.refresh());
      });
    });

    listSlot.querySelectorAll("[data-edit-farm]").forEach((btn) => {
      const f = farms.find((item) => item.id === Number(btn.getAttribute("data-edit-farm")));
      btn.addEventListener("click", () => openFarmModal(state, f, async () => handlers.refresh()));
    });

    listSlot.querySelectorAll("[data-edit-zone]").forEach((btn) => {
      const fid = Number(btn.getAttribute("data-farm-id"));
      const zid = Number(btn.getAttribute("data-edit-zone"));
      const f = farms.find((item) => item.id === fid);
      const z = f?.zones?.find((item) => item.id === zid);
      btn.addEventListener("click", () => openZoneModal(state, fid, z, async () => handlers.refresh()));
    });

    listSlot.querySelectorAll("[data-view-zone]").forEach((btn) => {
      btn.addEventListener("click", () => handlers.navigate("zone", btn.getAttribute("data-view-zone")));
    });

    listSlot.querySelectorAll("[data-zone-reading]").forEach((btn) => {
      const fid = Number(btn.getAttribute("data-farm-id"));
      const zid = Number(btn.getAttribute("data-zone-reading"));
      const f = farms.find((item) => item.id === fid);
      btn.addEventListener("click", () => openReadingModal(f?.zones || [], zid, handlers.refresh));
    });
  }

  slot.querySelector("#add-farm-btn")?.addEventListener("click", () => {
    openFarmModal(state, null, async () => handlers.refresh());
  });

  slot.querySelector("#farm-search-input")?.addEventListener("input", (e) => {
    searchText = e.target.value;
    renderFarmsList();
  });

  renderFarmsList();
}

// Focused Field / Zone Detail View
export async function renderZoneDetailPage(state, handlers, zoneId) {
  const user = state.user;
  const perms = user.permissions || {};
  const detail = await apiRequest(`/api/zones/${zoneId}`);
  const z = detail.zone;
  const readings = detail.readings || [];
  const observations = detail.observations || [];
  const assessments = detail.assessments || [];
  const irrs = detail.irrigation_logs || [];
  const guidance = detail.guidance;
  const weather = detail.weather;

  const contentHtml = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <button type="button" class="btn btn-secondary btn-sm" id="back-to-farms">← Back to Farms &amp; Zones</button>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${perms.can_record_readings ? `<button type="button" class="btn btn-teal btn-sm" id="zd-add-reading">+ Record Reading</button>` : ""}
        ${perms.can_record_observations ? `<button type="button" class="btn btn-primary btn-sm" id="zd-add-obs">+ Log Observation</button>` : ""}
        ${perms.can_log_irrigation ? `<button type="button" class="btn btn-secondary btn-sm" id="zd-add-irr">+ Log Irrigation</button>` : ""}
        ${perms.can_manage_zones ? `<button type="button" class="btn btn-secondary btn-sm" id="zd-edit-zone">Edit Zone</button>` : ""}
      </div>
    </div>

    <section class="card">
      <div class="card-header" style="flex-wrap:wrap">
        <div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <h2 class="card-title" style="font-size:1.3rem">${esc(z.name)}</h2>
            ${statusBadge(z.status_code, z.status_label)}
            ${sourceBadge(z.latest_reading)}
          </div>
          <p class="card-subtitle">
            ${esc(z.farm_name)} · Crop: <strong>${esc(z.crop)}</strong> · Soil: <strong>${esc(z.soil_type)}</strong> · Method: ${esc(z.irrigation_method)} · Area: ${esc(formatArea(z.area, z.area_unit, user))}
          </p>
        </div>
        <div style="text-align:right">
          <div class="moisture-big">${z.latest_reading ? esc(formatMoisture(z.latest_reading.value, user)) : "Unavailable"}</div>
          <div style="font-size:0.78rem;color:var(--text-light)">
            ${z.latest_reading ? `Updated ${esc(formatTime(z.latest_reading.recorded_at))}` : "No reading recorded"}
          </div>
        </div>
      </div>

      <div class="grid-3">
        <div class="notice notice-navy">
          <div>
            <strong>Crop &amp; Soil Profile</strong>
            <div style="font-size:0.82rem;margin-top:4px">${esc(z.crop_profile?.note || "")} ${esc(z.soil_note || "")}</div>
          </div>
        </div>
        <div class="notice ${guidance?.urgency === "critical" ? "notice-red" : guidance?.urgency === "attention" ? "notice-amber" : "notice-teal"}">
          <div>
            <strong>Irrigation Guidance (Advisory)</strong>
            <div style="font-size:0.84rem;font-weight:700;margin-top:3px">${esc(guidance?.guidance_level || "")}</div>
            <div style="font-size:0.8rem;margin-top:3px">${esc(guidance?.reasons?.[0] || "")}</div>
          </div>
        </div>
        <div class="notice">
          <div>
            <strong>Weather &amp; Sensor Metadata</strong>
            <div style="font-size:0.82rem;margin-top:4px">
              ${weather && weather.is_available ? `${esc(formatTemp(weather.temperature_c, user))}, Rain 24h: ${weather.rainfall_mm_24h} mm (${esc(weather.source_label)})` : "Weather snapshot unavailable"}
            </div>
            <div style="font-size:0.78rem;color:var(--text-muted);margin-top:3px">Sensor Mode: ${esc(z.sensor_mode)} · ${esc(z.calibration_note || "No calibration note")}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Soil Moisture History</h3>
            <p class="card-subtitle">Target band ${z.moisture_low}%–${z.moisture_high}% VWC shaded</p>
          </div>
        </div>
        <div id="zd-chart"></div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Active Alerts on This Zone</h3>
            <p class="card-subtitle">Acknowledge once field condition has been reviewed</p>
          </div>
        </div>
        ${
          (z.active_alerts || []).length === 0
            ? `<div class="notice notice-teal"><div>No active alerts for ${esc(z.name)}.</div></div>`
            : `<div style="display:grid;gap:10px">
                ${z.active_alerts
                  .map(
                    (a) => `
                  <div style="padding:10px 12px;border:1px solid var(--border);border-radius:8px">
                    <div style="display:flex;justify-content:space-between;margin-bottom:4px">
                      <strong>${esc(a.category)}</strong>
                      <span class="badge ${a.severity === "critical" ? "badge-critical" : "badge-warning"}">${esc(a.severity)}</span>
                    </div>
                    <p style="margin:0 0 8px;font-size:0.84rem;color:var(--text-muted)">${esc(a.reason)}</p>
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.76rem;color:var(--text-light)">
                      <span>${esc(formatTime(a.created_at))}</span>
                      ${perms.can_acknowledge_alerts ? `<button type="button" class="btn btn-secondary btn-xs" data-zd-ack="${a.id}">Acknowledge</button>` : ""}
                    </div>
                  </div>
                `
                  )
                  .join("")}
              </div>`
        }
      </article>
    </section>

    <section class="grid-2">
      <article class="card">
        <h3 class="card-title" style="margin-bottom:12px">Recent Moisture Readings (${readings.length})</h3>
        ${
          readings.length === 0
            ? `<p style="color:var(--text-muted)">No readings yet.</p>`
            : `<div class="table-wrap">
                <table>
                  <thead><tr><th>Time</th><th>Moisture</th><th>Source</th><th>Calibration / Notes</th></tr></thead>
                  <tbody>
                    ${readings
                      .slice(0, 10)
                      .map(
                        (r) => `
                      <tr>
                        <td>${esc(formatTime(r.recorded_at))}</td>
                        <td><strong>${esc(formatMoisture(r.value, user))}</strong></td>
                        <td>${sourceBadge(r)}</td>
                        <td style="font-size:0.8rem;color:var(--text-muted)">${esc(r.notes || r.calibration_note || "—")}</td>
                      </tr>
                    `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </article>

      <article class="card">
        <h3 class="card-title" style="margin-bottom:12px">Observations, Stress Checks &amp; Irrigation</h3>
        <div style="display:grid;gap:10px">
          ${observations
            .slice(0, 4)
            .map(
              (o) => `
            <div style="padding:10px 12px;border:1px solid var(--border);border-radius:8px">
              <div style="display:flex;justify-content:space-between;font-size:0.8rem">
                <strong>${esc(o.observation_type)}</strong>
                <span style="color:var(--text-light)">${esc(formatTime(o.observed_at))}</span>
              </div>
              <div style="font-size:0.86rem;margin-top:3px">${esc(o.symptoms)}</div>
              <div style="font-size:0.8rem;color:var(--text-muted)">${esc(o.notes)}</div>
            </div>
          `
            )
            .join("")}
          ${assessments
            .slice(0, 2)
            .map(
              (a) => `
            <div class="notice notice-amber">
              <div>
                <strong>Indicative Stress Check (${esc(a.confidence_level)}):</strong> ${esc(a.stress_label)}
                <div style="font-size:0.78rem;margin-top:3px">${esc(formatTime(a.assessed_at))} · ${esc(a.model_version)}</div>
              </div>
            </div>
          `
            )
            .join("")}
          ${irrs
            .slice(0, 3)
            .map(
              (ir) => `
            <div style="padding:8px 12px;border:1px solid var(--border);border-radius:8px;background:var(--surface-subtle);font-size:0.82rem">
              <strong>Irrigation Log (${esc(ir.method)}):</strong> ${ir.duration_minutes} min · ${ir.volume_liters} L · ${esc(formatTime(ir.irrigated_at))}
            </div>
          `
            )
            .join("")}
          ${observations.length + assessments.length + irrs.length === 0 ? `<p style="color:var(--text-muted)">No observations or irrigation logs yet for this zone.</p>` : ""}
        </div>
      </article>
    </section>
  `;

  const slot = renderAppShell(state, "zone", `Zone Detail: ${z.name}`, contentHtml, handlers);

  const pts = readings
    .slice()
    .reverse()
    .map((r) => ({
      label: r.recorded_at.slice(0, 16),
      displayDate: formatTime(r.recorded_at),
      value: Number(r.value),
      meta: r.source_type === "DEMO_SIMULATED" ? "DEMO DATA" : "Manual Entry",
    }));
  renderLineChart(slot.querySelector("#zd-chart"), {
    series: [{ name: z.name, color: "#1B827D", points: pts }],
    yMin: 10,
    yMax: 90,
    unit: "%",
    bands: { low: z.moisture_low, high: z.moisture_high },
  });

  slot.querySelector("#back-to-farms")?.addEventListener("click", () => handlers.navigate("farms"));
  slot.querySelector("#zd-add-reading")?.addEventListener("click", () => openReadingModal([z], z.id, handlers.refresh));
  slot.querySelector("#zd-add-obs")?.addEventListener("click", () => openObservationModal([z], z.id, handlers.refresh));
  slot.querySelector("#zd-add-irr")?.addEventListener("click", () => openIrrigationModal([z], z.id, handlers.refresh));
  slot.querySelector("#zd-edit-zone")?.addEventListener("click", () => openZoneModal(state, z.farm_id, z, handlers.refresh));

  slot.querySelectorAll("[data-zd-ack]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await apiRequest(`/api/alerts/${btn.getAttribute("data-zd-ack")}/acknowledge`, {
          method: "POST",
          body: { action_note: "Reviewed on Zone Detail page." },
        });
        showToast("Alert acknowledged.", "success");
        await handlers.refresh();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}
