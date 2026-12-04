// I. History & Reports (Date & Field Filters, All 5 Record Logs, Trend Chart, CSV/JSON/Print Report)

import { apiRequest, downloadReport } from "../api.js";
import { renderLineChart } from "../charts.js";
import {
  esc,
  formatMoisture,
  formatTime,
  renderAppShell,
  severityBadge,
  showToast,
  sourceBadge,
} from "../components.js";
import { getActiveLang, t } from "../i18n.js";
import { icon } from "../icons.js";

export async function renderHistoryPage(state, handlers) {
  const user = state.user;
  const lang = getActiveLang(state);
  const farms = state.farms || [];
  const selectedFarm = farms.find((f) => f.id === state.selectedFarmId) || farms[0] || null;
  const zones = selectedFarm?.zones || [];

  const today = new Date().toISOString().slice(0, 10);
  const twoWeeksAgo = new Date(Date.now() - 14 * 86400 * 1000).toISOString().slice(0, 10);

  let filterFarmId = selectedFarm ? String(selectedFarm.id) : "";
  let filterZoneId = "";
  let startDate = twoWeeksAgo;
  let endDate = today;
  let activeRecordTab = "readings";
  let reportData = state.historyCache || {
    readings: [],
    observations: [],
    assessments: [],
    irrigation_logs: [],
    alerts: [],
    summary: { zone_stats: [] },
  };

  const contentHtml = `
    <section class="card no-print">
      <div class="card-header">
        <div>
          <h2 class="card-title">${esc(t("hist_title", lang))}</h2>
          <p class="card-subtitle">${esc(t("hist_summary", lang))}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-secondary btn-sm" id="export-csv-btn">${icon("download", 14)} ${esc(t("hist_csv", lang))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="export-json-btn">${icon("download", 14)} ${esc(t("hist_json", lang))}</button>
          <button type="button" class="btn btn-primary btn-sm" id="print-report-btn">${icon("printer", 14)} ${esc(t("hist_print", lang))}</button>
        </div>
      </div>

      <form id="history-filter-form" class="form-grid-3" style="grid-template-columns:repeat(4, minmax(0, 1fr));align-items:end">
        <div class="field">
          <label for="hf-farm">Farm</label>
          <select id="hf-farm" name="farm_id">
            <option value="">All Accessible Farms</option>
            ${farms.map((f) => `<option value="${f.id}" ${String(f.id) === filterFarmId ? "selected" : ""}>${esc(f.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="hf-zone">Field / Zone</label>
          <select id="hf-zone" name="zone_id">
            <option value="">All Zones</option>
            ${zones.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="hf-start">Start Date</label>
          <input id="hf-start" name="start_date" type="date" value="${esc(startDate)}" />
        </div>
        <div class="field">
          <label for="hf-end">End Date</label>
          <div style="display:flex;gap:8px">
            <input id="hf-end" name="end_date" type="date" value="${esc(endDate)}" />
            <button type="submit" class="btn btn-teal btn-sm">${esc(t("apply", lang))}</button>
          </div>
        </div>
      </form>
    </section>

    <section class="card" id="summary-report-card"></section>

    <section class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Filtered Moisture Trend</h3>
          <p class="card-subtitle">Moisture variation across the selected date range</p>
        </div>
      </div>
      <div id="history-trend-chart"></div>
    </section>

    <section class="card">
      <div class="card-header no-print" style="flex-wrap:wrap">
        <div class="tabs" id="history-tabs">
          <button type="button" class="tab-btn active" data-htab="readings">${esc(t("hist_tab_readings", lang))}</button>
          <button type="button" class="tab-btn" data-htab="observations">${esc(t("hist_tab_obs", lang))}</button>
          <button type="button" class="tab-btn" data-htab="assessments">${esc(t("hist_tab_assess", lang))}</button>
          <button type="button" class="tab-btn" data-htab="irrigation">${esc(t("hist_tab_irr", lang))}</button>
          <button type="button" class="tab-btn" data-htab="alerts">${esc(t("hist_tab_alerts", lang))}</button>
        </div>
      </div>
      <div id="history-records-slot"></div>
    </section>
  `;

  const slot = renderAppShell(state, "history", "History & Reports", contentHtml, handlers);

  function buildQuery() {
    const p = new URLSearchParams();
    if (filterFarmId) p.set("farm_id", filterFarmId);
    if (filterZoneId) p.set("zone_id", filterZoneId);
    if (startDate) p.set("start_date", startDate);
    if (endDate) p.set("end_date", endDate);
    return p.toString();
  }

  async function fetchFiltered() {
    reportData = await apiRequest(`/api/history?${buildQuery()}`);
    renderReportBody();
  }

  function renderReportBody() {
    const sum = reportData.summary || {};
    const stats = sum.zone_stats || [];

    slot.querySelector("#summary-report-card").innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px">
        <div>
          <h2 class="card-title" style="font-size:1.15rem">Period Monitoring Summary Report</h2>
          <p class="card-subtitle">Window: ${esc(startDate || "Beginning")} to ${esc(endDate || "Today")} · Generated by ${esc(user.name)}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <span class="badge badge-info">${sum.total_readings || 0} Readings</span>
          <span class="badge badge-neutral">${sum.total_observations || 0} Observations</span>
          <span class="badge badge-neutral">${sum.total_assessments || 0} Stress Checks</span>
          <span class="badge badge-neutral">${sum.total_irrigations || 0} Irrigation Logs</span>
          <span class="badge badge-warning">${sum.total_alerts || 0} Alerts</span>
        </div>
      </div>

      ${
        stats.length === 0
          ? `<p style="color:var(--text-muted)">No recorded zone metrics in the selected period.</p>`
          : `<div class="table-wrap">
               <table>
                 <thead><tr><th>Zone</th><th>Farm</th><th>Crop</th><th>Readings</th><th>Avg Moisture</th><th>Min / Max</th><th>Irrigations</th><th>Alerts</th></tr></thead>
                 <tbody>
                   ${stats
                     .map(
                       (st) => `
                     <tr>
                       <td><strong>${esc(st.zone_name)}</strong></td>
                       <td>${esc(st.farm_name)}</td>
                       <td>${esc(st.crop)}</td>
                       <td>${st.reading_count}</td>
                       <td>${st.avg_moisture !== null ? `${st.avg_moisture}%` : "—"}</td>
                       <td>${st.min_moisture !== null ? `${st.min_moisture}% – ${st.max_moisture}%` : "—"}</td>
                       <td>${st.irrigation_count} (${st.total_liters} L)</td>
                       <td>${st.alert_count}</td>
                     </tr>
                   `
                     )
                     .join("")}
                 </tbody>
               </table>
             </div>`
      }
    `;

    // Trend chart grouped by zone_name
    const byZone = new Map();
    const COLORS = ["#1B827D", "#15324B", "#D97706", "#2E7D5B", "#6366F1"];
    (reportData.readings || []).forEach((r) => {
      if (!byZone.has(r.zone_name)) byZone.set(r.zone_name, []);
      byZone.get(r.zone_name).push({
        label: r.recorded_at.slice(0, 16),
        displayDate: formatTime(r.recorded_at),
        value: Number(r.value),
        meta: r.source_type === "DEMO_SIMULATED" ? "DEMO DATA" : "Manual Entry",
      });
    });
    const series = Array.from(byZone.entries()).map(([name, pts], idx) => ({
      name,
      color: COLORS[idx % COLORS.length],
      points: pts.reverse(),
    }));
    renderLineChart(slot.querySelector("#history-trend-chart"), { series, yMin: 10, yMax: 90, unit: "%", height: 210 });

    renderRecordTable();
  }

  function renderRecordTable() {
    const recSlot = slot.querySelector("#history-records-slot");
    if (activeRecordTab === "readings") {
      const rows = reportData.readings || [];
      recSlot.innerHTML = rows.length
        ? `<div class="table-wrap"><table><thead><tr><th>Time</th><th>Zone</th><th>Moisture</th><th>Source</th><th>Entered By / Notes</th></tr></thead><tbody>
             ${rows.map((r) => `<tr><td>${esc(formatTime(r.recorded_at))}</td><td><strong>${esc(r.zone_name)}</strong> (${esc(r.crop)})</td><td><strong>${esc(formatMoisture(r.value, user))}</strong></td><td>${sourceBadge(r)}</td><td style="font-size:0.82rem;color:var(--text-muted)">${esc(r.entered_by)} · ${esc(r.notes || r.calibration_note || "")}</td></tr>`).join("")}
           </tbody></table></div>`
        : `<p style="color:var(--text-muted)">No readings found in this period.</p>`;
    } else if (activeRecordTab === "observations") {
      const rows = reportData.observations || [];
      recSlot.innerHTML = rows.length
        ? `<div class="table-wrap"><table><thead><tr><th>Time</th><th>Zone</th><th>Type &amp; Symptoms</th><th>Notes</th><th>Author</th></tr></thead><tbody>
             ${rows.map((o) => `<tr><td>${esc(formatTime(o.observed_at))}</td><td><strong>${esc(o.zone_name)}</strong></td><td><strong>${esc(o.observation_type)}</strong>: ${esc(o.symptoms)}</td><td style="font-size:0.82rem;color:var(--text-muted)">${esc(o.notes)}</td><td>${esc(o.author_name || "—")}</td></tr>`).join("")}
           </tbody></table></div>`
        : `<p style="color:var(--text-muted)">No observations found in this period.</p>`;
    } else if (activeRecordTab === "assessments") {
      const rows = reportData.assessments || [];
      recSlot.innerHTML = rows.length
        ? `<div class="table-wrap"><table><thead><tr><th>Time</th><th>Zone &amp; Crop</th><th>Indicative Result</th><th>Confidence</th><th>Explanation &amp; Feedback</th></tr></thead><tbody>
             ${rows.map((a) => `<tr><td>${esc(formatTime(a.assessed_at))}</td><td><strong>${esc(a.zone_name)}</strong> (${esc(a.corrected_crop || a.crop)})</td><td>${esc(a.stress_label)}</td><td><span class="badge badge-demo">${esc(a.confidence_level)}</span></td><td style="font-size:0.82rem;color:var(--text-muted)">${esc(a.explanation)}${a.user_feedback ? `<br/><em>Feedback: ${esc(a.user_feedback)}</em>` : ""}</td></tr>`).join("")}
           </tbody></table></div>`
        : `<p style="color:var(--text-muted)">No stress assessments found in this period.</p>`;
    } else if (activeRecordTab === "irrigation") {
      const rows = reportData.irrigation_logs || [];
      recSlot.innerHTML = rows.length
        ? `<div class="table-wrap"><table><thead><tr><th>Time</th><th>Zone</th><th>Method</th><th>Duration / Volume</th><th>Decision Basis &amp; Notes</th></tr></thead><tbody>
             ${rows.map((ir) => `<tr><td>${esc(formatTime(ir.irrigated_at))}</td><td><strong>${esc(ir.zone_name)}</strong></td><td>${esc(ir.method)}</td><td>${ir.duration_minutes} min · ${ir.volume_liters} L</td><td style="font-size:0.82rem;color:var(--text-muted)">${esc(ir.decision_basis)} ${esc(ir.notes)}</td></tr>`).join("")}
           </tbody></table></div>`
        : `<p style="color:var(--text-muted)">No irrigation logs found in this period.</p>`;
    } else if (activeRecordTab === "alerts") {
      const rows = reportData.alerts || [];
      recSlot.innerHTML = rows.length
        ? `<div class="table-wrap"><table><thead><tr><th>Time</th><th>Zone</th><th>Category</th><th>Severity</th><th>Status &amp; Reason</th></tr></thead><tbody>
             ${rows.map((al) => `<tr><td>${esc(formatTime(al.created_at))}</td><td><strong>${esc(al.zone_name)}</strong></td><td>${esc(al.category)}</td><td>${severityBadge(al.severity)}</td><td style="font-size:0.82rem"><strong>[${esc(al.status.toUpperCase())}]</strong> ${esc(al.reason)}</td></tr>`).join("")}
           </tbody></table></div>`
        : `<p style="color:var(--text-muted)">No alerts found in this period.</p>`;
    }
  }

  slot.querySelector("#hf-farm").addEventListener("change", (e) => {
    filterFarmId = e.target.value;
    const f = farms.find((item) => String(item.id) === filterFarmId);
    const zList = f ? f.zones || [] : farms.flatMap((item) => item.zones || []);
    const zSelect = slot.querySelector("#hf-zone");
    zSelect.innerHTML = `<option value="">All Zones</option>${zList.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join("")}`;
    filterZoneId = "";
  });

  slot.querySelector("#history-filter-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    filterFarmId = fd.get("farm_id");
    filterZoneId = fd.get("zone_id");
    startDate = fd.get("start_date");
    endDate = fd.get("end_date");
    try {
      await fetchFiltered();
      showToast("History filters applied.");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  slot.querySelectorAll("[data-htab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      slot.querySelectorAll("[data-htab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeRecordTab = btn.getAttribute("data-htab");
      renderRecordTable();
    });
  });

  slot.querySelector("#export-csv-btn").addEventListener("click", async () => {
    try {
      await downloadReport(buildQuery(), "csv");
      showToast("CSV report downloaded.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  slot.querySelector("#export-json-btn").addEventListener("click", async () => {
    try {
      await downloadReport(buildQuery(), "json");
      showToast("JSON summary downloaded.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  slot.querySelector("#print-report-btn").addEventListener("click", () => {
    window.print();
  });

  fetchFiltered();
}
