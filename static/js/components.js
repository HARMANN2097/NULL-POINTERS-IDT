// Shared UI helpers, formatters, badges, modals, and app layout shell

import { apiRequest } from "./api.js";
import { getActiveLang, getStoredLang, getThemePref, SUPPORTED_LANGUAGES, t, translateStatusLabel } from "./i18n.js";
import { icon } from "./icons.js";

export function esc(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatTime(isoStr) {
  if (!isoStr) return "No timestamp";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateOnly(isoStr) {
  if (!isoStr) return "—";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr.slice(0, 10);
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatTemp(tempC, user) {
  if (tempC === null || tempC === undefined) return "Unavailable";
  if (user?.units_temp === "F") {
    return `${((Number(tempC) * 9) / 5 + 32).toFixed(1)} °F`;
  }
  return `${Number(tempC).toFixed(1)} °C`;
}

export function formatArea(area, unit, user) {
  if (area === null || area === undefined) return "—";
  const val = Number(area);
  const target = user?.units_area || unit || "acres";
  if (unit === "acres" && target === "hectares") {
    return `${(val * 0.4047).toFixed(2)} ha`;
  }
  if (unit === "hectares" && target === "acres") {
    return `${(val / 0.4047).toFixed(2)} acres`;
  }
  return `${val} ${target}`;
}

export function formatMoisture(val, user) {
  if (val === null || val === undefined) return "—";
  const num = Number(val);
  if (user?.units_moisture === "kPa") {
    // Approximate illustrative tension scale for display preference
    const kpa = Math.max(5, Math.round((85 - num) * 1.4));
    return `~${kpa} kPa (${num.toFixed(1)}%)`;
  }
  return `${num.toFixed(1)}% VWC`;
}

export function statusBadge(statusCode, statusLabel, lang = getStoredLang()) {
  const map = {
    normal: "badge-normal",
    needs_attention: "badge-critical",
    possible_stress: "badge-warning",
    stale: "badge-warning",
    no_data: "badge-critical",
  };
  const cls = map[statusCode] || "badge-neutral";
  return `<span class="badge ${cls}">${esc(translateStatusLabel(statusCode, statusLabel, lang))}</span>`;
}

export function sourceBadge(reading) {
  if (!reading) return `<span class="badge badge-neutral">No Source</span>`;
  if (reading.source_type === "DEMO_SIMULATED") {
    return `<span class="badge badge-demo">DEMO DATA · Simulated Sensor</span>`;
  }
  return `<span class="badge badge-teal">Manual Entry</span>`;
}

export function severityBadge(severity) {
  if (severity === "critical") return `<span class="badge badge-critical">Critical</span>`;
  if (severity === "warning") return `<span class="badge badge-warning">Attention</span>`;
  return `<span class="badge badge-info">Info</span>`;
}

export function showToast(message, type = "info") {
  const root = document.getElementById("toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = `toast ${type === "error" ? "toast-error" : type === "success" ? "toast-success" : ""}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 4200);
}

export function closeModal() {
  const root = document.getElementById("modal-root");
  if (root) root.innerHTML = "";
}

export function openModal({ title, subtitle = "", bodyHtml, onMount }) {
  const root = document.getElementById("modal-root");
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-title-text">
        <div class="card-header" style="margin-bottom:14px">
          <div>
            <h2 class="card-title" id="modal-title-text">${esc(title)}</h2>
            ${subtitle ? `<p class="card-subtitle">${esc(subtitle)}</p>` : ""}
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="modal-close-btn" aria-label="Close modal">✕</button>
        </div>
        <div id="modal-body-slot">${bodyHtml}</div>
      </div>
    </div>
  `;
  root.querySelector("#modal-close-btn").addEventListener("click", closeModal);
  root.querySelector("#modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });
  if (onMount) onMount(root.querySelector("#modal-body-slot"));
}

// Reusable Modal: Create or Edit Farm
export function openFarmModal(state, existingFarm, onSaved) {
  const isEdit = Boolean(existingFarm);
  openModal({
    title: isEdit ? "Edit Farm Profile" : "Create New Farm",
    subtitle: "Define your farm location and overview. Zones can be added inside each farm.",
    bodyHtml: `
      <form id="farm-modal-form" class="form-grid">
        <div class="field full">
          <label for="farm-name">Farm Name *</label>
          <input id="farm-name" name="name" required value="${esc(existingFarm?.name || "")}" placeholder="e.g., Yelahanka Mixed Plot" />
        </div>
        <div class="field">
          <label for="farm-location">Village / Town Location *</label>
          <input id="farm-location" name="location" required value="${esc(existingFarm?.location || "")}" placeholder="e.g., Doddaballapur, Karnataka" />
        </div>
        <div class="field">
          <label for="farm-district">District</label>
          <input id="farm-district" name="district" value="${esc(existingFarm?.district || "")}" placeholder="e.g., Bengaluru Rural" />
        </div>
        <div class="field">
          <label for="farm-state">State / Region</label>
          <input id="farm-state" name="state" value="${esc(existingFarm?.state || "Karnataka")}" />
        </div>
        <div class="field">
          <label for="farm-area">Total Area</label>
          <input id="farm-area" name="total_area" type="number" step="0.1" min="0.1" value="${esc(existingFarm?.total_area ?? 2.5)}" />
        </div>
        <div class="field">
          <label for="farm-unit">Area Unit</label>
          <select id="farm-unit" name="area_unit">
            <option value="acres" ${(existingFarm?.area_unit || "acres") === "acres" ? "selected" : ""}>Acres</option>
            <option value="hectares" ${existingFarm?.area_unit === "hectares" ? "selected" : ""}>Hectares</option>
          </select>
        </div>
        <div class="field">
          <label for="farm-tz">Time Zone</label>
          <input id="farm-tz" name="timezone" value="${esc(existingFarm?.timezone || "Asia/Kolkata")}" />
        </div>
        <div class="field full">
          <label for="farm-notes">Notes</label>
          <textarea id="farm-notes" name="notes" rows="2" placeholder="Water source, terrain, or general farm context...">${esc(existingFarm?.notes || "")}</textarea>
        </div>
        ${
          !isEdit
            ? `<div class="field full">
                 <label class="checkbox-row">
                   <input type="checkbox" name="include_demo_weather" checked />
                   <span>Enable simulated DEMO weather snapshot for this farm (clear DEMO label shown)</span>
                 </label>
               </div>`
            : ""
        }
        <div class="field full" style="display:flex;justify-content:flex-end;gap:10px;flex-direction:row;margin-top:6px">
          <button type="button" class="btn btn-secondary" id="cancel-farm-btn">Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Save Farm Changes" : "Create Farm"}</button>
        </div>
      </form>
    `,
    onMount: (slot) => {
      slot.querySelector("#cancel-farm-btn").addEventListener("click", closeModal);
      slot.querySelector("#farm-modal-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = Object.fromEntries(fd.entries());
        body.include_demo_weather = fd.get("include_demo_weather") === "on";
        try {
          const res = isEdit
            ? await apiRequest(`/api/farms/${existingFarm.id}`, { method: "PUT", body })
            : await apiRequest("/api/farms", { method: "POST", body });
          showToast(isEdit ? "Farm updated." : "Farm created.", "success");
          closeModal();
          if (onSaved) await onSaved(res.farm);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    },
  });
}

// Reusable Modal: Create or Edit Zone
export function openZoneModal(state, farmId, existingZone, onSaved) {
  const isEdit = Boolean(existingZone);
  const crops = Object.keys(state.meta?.crops || {});
  const soils = Object.keys(state.meta?.soils || {});
  const cropOptions = crops.map((c) => `<option value="${esc(c)}" ${(existingZone?.crop || crops[0]) === c ? "selected" : ""}>${esc(c)}</option>`).join("");
  const soilOptions = soils.map((s) => `<option value="${esc(s)}" ${(existingZone?.soil_type || soils[0]) === s ? "selected" : ""}>${esc(s)}</option>`).join("");

  openModal({
    title: isEdit ? `Edit Zone: ${existingZone.name}` : "Add Field / Zone",
    subtitle: "Represent field variability separately with crop, soil, irrigation method, and thresholds.",
    bodyHtml: `
      <form id="zone-modal-form" class="form-grid">
        <div class="field full">
          <label for="zone-name">Field / Zone Name *</label>
          <input id="zone-name" name="name" required value="${esc(existingZone?.name || "")}" placeholder="e.g., Block B - South Drip" />
        </div>
        <div class="field">
          <label for="zone-crop">Crop Type *</label>
          <select id="zone-crop" name="crop">${cropOptions}</select>
        </div>
        <div class="field">
          <label for="zone-soil">Soil Type *</label>
          <select id="zone-soil" name="soil_type">${soilOptions}</select>
        </div>
        <div class="field">
          <label for="zone-area">Area (acres)</label>
          <input id="zone-area" name="area" type="number" step="0.1" min="0.1" value="${esc(existingZone?.area ?? 1.0)}" />
        </div>
        <div class="field">
          <label for="zone-method">Irrigation Method</label>
          <select id="zone-method" name="irrigation_method">
            ${["Drip", "Sprinkler", "Furrow", "Rainfed", "Manual Hose"]
              .map((m) => `<option value="${m}" ${(existingZone?.irrigation_method || "Drip") === m ? "selected" : ""}>${m}</option>`)
              .join("")}
          </select>
        </div>
        <div class="field">
          <label for="zone-low">Low Moisture Alert (% VWC)</label>
          <input id="zone-low" name="moisture_low" type="number" step="0.5" min="5" max="75" value="${esc(existingZone?.moisture_low ?? 28)}" />
        </div>
        <div class="field">
          <label for="zone-high">High Moisture Alert (% VWC)</label>
          <input id="zone-high" name="moisture_high" type="number" step="0.5" min="20" max="95" value="${esc(existingZone?.moisture_high ?? 65)}" />
        </div>
        <div class="field">
          <label for="zone-sensor-mode">Data Source Mode</label>
          <select id="zone-sensor-mode" name="sensor_mode">
            <option value="MANUAL_ONLY" ${(existingZone?.sensor_mode || "MANUAL_ONLY") === "MANUAL_ONLY" ? "selected" : ""}>Manual Entry Only (No Hardware)</option>
            <option value="DEMO_SIMULATED" ${existingZone?.sensor_mode === "DEMO_SIMULATED" ? "selected" : ""}>Simulated Sensor Feed (DEMO DATA)</option>
            <option value="DISCONNECTED" ${existingZone?.sensor_mode === "DISCONNECTED" ? "selected" : ""}>Sensor Disconnected</option>
          </select>
        </div>
        <div class="field">
          <label for="zone-freshness">Stale Data Window (hours)</label>
          <input id="zone-freshness" name="freshness_hours" type="number" min="1" max="168" value="${esc(existingZone?.freshness_hours ?? 12)}" />
        </div>
        <div class="field">
          <label for="zone-planting">Planting Date (optional)</label>
          <input id="zone-planting" name="planting_date" type="date" value="${esc(existingZone?.planting_date || "")}" />
        </div>
        <div class="field">
          <label for="zone-sensor-id">Sensor ID (optional)</label>
          <input id="zone-sensor-id" name="sensor_id" value="${esc(existingZone?.sensor_id || "")}" placeholder="e.g., SN-05" />
        </div>
        <div class="field full">
          <label for="zone-cal">Calibration / Field Note</label>
          <input id="zone-cal" name="calibration_note" value="${esc(existingZone?.calibration_note || "")}" placeholder="Probe depth or soil note..." />
        </div>
        ${
          !isEdit
            ? `<div class="field full">
                 <label class="checkbox-row">
                   <input type="checkbox" name="seed_initial_demo_reading" />
                   <span>If Simulated Sensor selected, record an initial DEMO reading now</span>
                 </label>
               </div>`
            : ""
        }
        <div class="field full" style="display:flex;justify-content:flex-end;gap:10px;flex-direction:row;margin-top:6px">
          <button type="button" class="btn btn-secondary" id="cancel-zone-btn">Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Save Zone" : "Add Zone"}</button>
        </div>
      </form>
    `,
    onMount: (slot) => {
      const cropEl = slot.querySelector("#zone-crop");
      if (!isEdit) {
        cropEl.addEventListener("change", () => {
          const prof = state.meta?.crops?.[cropEl.value];
          if (prof) {
            slot.querySelector("#zone-low").value = prof.low;
            slot.querySelector("#zone-high").value = prof.high;
          }
        });
      }
      slot.querySelector("#cancel-zone-btn").addEventListener("click", closeModal);
      slot.querySelector("#zone-modal-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = Object.fromEntries(fd.entries());
        body.farm_id = farmId;
        body.seed_initial_demo_reading = fd.get("seed_initial_demo_reading") === "on";
        try {
          const res = isEdit
            ? await apiRequest(`/api/zones/${existingZone.id}`, { method: "PUT", body })
            : await apiRequest("/api/zones", { method: "POST", body });
          showToast(isEdit ? "Zone updated." : "Field zone added.", "success");
          closeModal();
          if (onSaved) await onSaved(res.zone);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    },
  });
}

// Reusable Modal: Record Manual Soil Moisture Reading
export function openReadingModal(zones, defaultZoneId, onSaved) {
  if (!zones || zones.length === 0) {
    showToast("Add a field/zone before recording soil moisture.", "error");
    return;
  }
  openModal({
    title: "Record Manual Soil Moisture Reading",
    subtitle: "Entries are explicitly tagged as Manual Entry with your timestamp and source note.",
    bodyHtml: `
      <form id="reading-modal-form" class="form-grid">
        <div class="field full">
          <label for="rd-zone">Field / Zone *</label>
          <select id="rd-zone" name="zone_id">
            ${zones.map((z) => `<option value="${z.id}" ${Number(defaultZoneId) === z.id ? "selected" : ""}>${esc(z.name)} (${esc(z.crop)})</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="rd-val">Soil Moisture (% VWC) *</label>
          <input id="rd-val" name="value" type="number" step="0.1" min="0" max="100" required placeholder="e.g., 34.5" />
        </div>
        <div class="field">
          <label for="rd-cal">Probe / Check Method</label>
          <input id="rd-cal" name="calibration_note" value="Handheld probe / manual check" />
        </div>
        <div class="field full">
          <label for="rd-notes">Field Notes (optional)</label>
          <textarea id="rd-notes" name="notes" rows="2" placeholder="Soil feels moist at 10 cm depth, sunny morning..."></textarea>
        </div>
        <div class="field full" style="display:flex;justify-content:flex-end;gap:10px;flex-direction:row">
          <button type="button" class="btn btn-secondary" id="cancel-rd-btn">Cancel</button>
          <button type="submit" class="btn btn-teal">Save Reading</button>
        </div>
      </form>
    `,
    onMount: (slot) => {
      slot.querySelector("#cancel-rd-btn").addEventListener("click", closeModal);
      slot.querySelector("#reading-modal-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.target).entries());
        try {
          await apiRequest("/api/readings", { method: "POST", body });
          showToast("Manual moisture reading saved.", "success");
          closeModal();
          if (onSaved) await onSaved();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    },
  });
}

// Reusable Modal: Log Manual Observation
export function openObservationModal(zones, defaultZoneId, onSaved) {
  if (!zones || zones.length === 0) {
    showToast("Add a field/zone first.", "error");
    return;
  }
  openModal({
    title: "Record Field Observation",
    subtitle: "Capture crop condition, visible leaf symptoms, or soil notes.",
    bodyHtml: `
      <form id="obs-modal-form" class="form-grid">
        <div class="field">
          <label for="obs-zone">Field / Zone *</label>
          <select id="obs-zone" name="zone_id">
            ${zones.map((z) => `<option value="${z.id}" ${Number(defaultZoneId) === z.id ? "selected" : ""}>${esc(z.name)} (${esc(z.crop)})</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="obs-type">Observation Type</label>
          <select id="obs-type" name="observation_type">
            <option>Leaf &amp; Soil Check</option>
            <option>Routine Canopy Walk</option>
            <option>Pest / Weed Check</option>
            <option>Advisory Note</option>
          </select>
        </div>
        <div class="field full">
          <label for="obs-sym">Visible Symptoms / Summary *</label>
          <input id="obs-sym" name="symptoms" required placeholder="e.g., Slight afternoon leaf wilting on lower branches" />
        </div>
        <div class="field full">
          <label for="obs-notes">Detailed Notes</label>
          <textarea id="obs-notes" name="notes" rows="3" placeholder="Location within zone, soil feel, weather conditions..."></textarea>
        </div>
        <div class="field full">
          <label class="checkbox-row">
            <input type="checkbox" name="flag_possible_stress" />
            <span>Flag a "Possible Plant Stress" attention alert for this zone</span>
          </label>
        </div>
        <div class="field full" style="display:flex;justify-content:flex-end;gap:10px;flex-direction:row">
          <button type="button" class="btn btn-secondary" id="cancel-obs-btn">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Observation</button>
        </div>
      </form>
    `,
    onMount: (slot) => {
      slot.querySelector("#cancel-obs-btn").addEventListener("click", closeModal);
      slot.querySelector("#obs-modal-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = Object.fromEntries(fd.entries());
        body.flag_possible_stress = fd.get("flag_possible_stress") === "on";
        try {
          await apiRequest("/api/observations", { method: "POST", body });
          showToast("Field observation saved.", "success");
          closeModal();
          if (onSaved) await onSaved();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    },
  });
}

// Reusable Modal: Log Manual Irrigation Activity (Farmer-Controlled)
export function openIrrigationModal(zones, defaultZoneId, onSaved) {
  if (!zones || zones.length === 0) {
    showToast("Add a field/zone first.", "error");
    return;
  }
  openModal({
    title: "Log Manual Irrigation Activity",
    subtitle: "Record irrigation performed manually by the farmer/worker. No hardware is controlled automatically.",
    bodyHtml: `
      <form id="irr-modal-form" class="form-grid">
        <div class="field">
          <label for="irr-zone">Field / Zone *</label>
          <select id="irr-zone" name="zone_id">
            ${zones.map((z) => `<option value="${z.id}" ${Number(defaultZoneId) === z.id ? "selected" : ""}>${esc(z.name)} (${esc(z.crop)})</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="irr-method">Method</label>
          <select id="irr-method" name="method">
            <option>Drip</option>
            <option>Sprinkler</option>
            <option>Furrow</option>
            <option>Manual Hose / Bucket</option>
          </select>
        </div>
        <div class="field">
          <label for="irr-dur">Duration (minutes)</label>
          <input id="irr-dur" name="duration_minutes" type="number" min="1" max="1440" value="35" />
        </div>
        <div class="field">
          <label for="irr-vol">Estimated Volume (liters)</label>
          <input id="irr-vol" name="volume_liters" type="number" min="0" step="10" value="750" />
        </div>
        <div class="field full">
          <label for="irr-basis">Reason / Decision Basis</label>
          <input id="irr-basis" name="decision_basis" placeholder="e.g., Moisture dipped below 30% + dry forecast" />
        </div>
        <div class="field full">
          <label for="irr-notes">Notes (optional)</label>
          <textarea id="irr-notes" name="notes" rows="2"></textarea>
        </div>
        <div class="field full" style="display:flex;justify-content:flex-end;gap:10px;flex-direction:row">
          <button type="button" class="btn btn-secondary" id="cancel-irr-btn">Cancel</button>
          <button type="submit" class="btn btn-teal">Save Irrigation Log</button>
        </div>
      </form>
    `,
    onMount: (slot) => {
      slot.querySelector("#cancel-irr-btn").addEventListener("click", closeModal);
      slot.querySelector("#irr-modal-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.target).entries());
        try {
          await apiRequest("/api/irrigation", { method: "POST", body });
          showToast("Irrigation activity logged.", "success");
          closeModal();
          if (onSaved) await onSaved();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    },
  });
}

export function renderUtilityControls(lang, prefix = "util") {
  const pref = getThemePref();
  const icName = pref === "dark" ? "moon" : pref === "light" ? "sun" : "monitor";
  const lblKey = pref === "dark" ? "theme_dark" : pref === "light" ? "theme_light" : "theme_system";
  return `
    <div class="utility-controls">
      <select class="lang-select" id="${esc(prefix)}-lang-select" aria-label="Language selector">
        ${SUPPORTED_LANGUAGES.map((l) => `<option value="${l.code}" ${lang === l.code ? "selected" : ""}>${esc(l.label)}</option>`).join("")}
      </select>
      <button type="button" class="theme-toggle-btn" id="${esc(prefix)}-theme-btn" title="Switch Light / Dark / System theme" aria-label="Switch Light / Dark / System theme">
        ${icon(icName, 15)}
        <span>${esc(t(lblKey, lang))}</span>
      </button>
    </div>
  `;
}

export function bindUtilityControls(root, handlers, prefix = "util") {
  root.querySelector(`#${prefix}-lang-select`)?.addEventListener("change", (e) => {
    handlers.setLanguage?.(e.target.value);
  });
  root.querySelector(`#${prefix}-theme-btn`)?.addEventListener("click", () => {
    handlers.toggleTheme?.();
  });
}

export function renderAppShell(state, activeRoute, pageTitle, contentHtml, handlers) {
  const user = state.user;
  const lang = getActiveLang(state);
  const translatedTitle = activeRoute !== "zone" ? t(`page_${activeRoute}`, lang) : pageTitle;
  const activeAlertsCount = (state.alerts || []).filter((a) => a.status === "active").length;
  const farms = state.farms || [];
  const selectedFarm = farms.find((f) => f.id === state.selectedFarmId) || farms[0] || null;
  const perms = user?.permissions || {};

  const navItems = [
    { route: "dashboard", label: t("nav_dashboard", lang), ic: "dashboard" },
    { route: "simulator", label: t("nav_simulator", lang), ic: "cpu" },
    { route: "farms", label: t("nav_farms", lang), ic: "map" },
    { route: "moisture", label: t("nav_moisture", lang), ic: "droplets" },
    { route: "stress", label: t("nav_stress", lang), ic: "scan" },
    { route: "guidance", label: t("nav_guidance", lang), ic: "compass" },
    { route: "alerts", label: t("nav_alerts", lang), ic: "bell", badge: activeAlertsCount },
    { route: "history", label: t("nav_history", lang), ic: "history" },
    { route: "settings", label: t("nav_settings", lang), ic: "settings" },
  ];

  const root = document.getElementById("app-root");
  root.innerHTML = `
    <div class="app-layout">
      <div class="sidebar-overlay" id="sidebar-overlay"></div>
      <aside class="sidebar" id="app-sidebar" aria-label="Primary Navigation">
        <div class="sidebar-brand">
          <a href="#landing" class="brand-lockup" style="color:#FFFFFF;text-decoration:none">
            <span class="brand-mark brand-mark-teal">${icon("sprout", 18)}</span>
            <span>AgriPulse</span>
          </a>
          <span class="badge badge-demo" style="font-size:0.65rem">PROTOTYPE</span>
        </div>

        <nav class="sidebar-nav">
          ${navItems
            .map(
              (item) => `
              <button class="nav-item ${activeRoute === item.route || (activeRoute === "zone" && item.route === "farms") ? "active" : ""}" data-nav="${item.route}">
                <span class="nav-item-left">${icon(item.ic, 17)}<span>${esc(item.label)}</span></span>
                ${item.badge ? `<span class="nav-pill">${item.badge}</span>` : ""}
              </button>
            `
            )
            .join("")}
        </nav>

        <div class="sidebar-footer">
          <div class="user-chip">
            <div class="user-chip-name">${esc(user.name)}</div>
            <div class="user-chip-role">${esc(user.role_label)}</div>
          </div>
          <button class="nav-item" id="signout-btn" style="color:#FCA5A5">
            <span class="nav-item-left">${icon("logout", 17)}<span>${esc(t("sign_out", lang))}</span></span>
          </button>
        </div>
      </aside>

      <div class="main-column">
        <header class="topbar no-print">
          <div class="topbar-left">
            <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Open menu">${icon("menu", 18)}</button>
            <h1 class="topbar-title">${esc(translatedTitle || pageTitle)}</h1>
          </div>
          <div class="topbar-right">
            ${
              farms.length > 0
                ? `<select class="farm-select" id="global-farm-select" aria-label="Select farm">
                     ${farms.map((f) => `<option value="${f.id}" ${selectedFarm && f.id === selectedFarm.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}
                   </select>`
                : ""
            }
            ${renderUtilityControls(lang, "topbar")}
            ${
              perms.can_record_readings && selectedFarm && selectedFarm.zones?.length
                ? `<button type="button" class="btn btn-secondary btn-sm" id="topbar-add-reading">${icon("plus", 15)} ${esc(t("log_moisture", lang))}</button>`
                : ""
            }
            <button type="button" class="btn btn-teal btn-sm" id="topbar-stress-btn">${icon("scan", 15)} ${esc(t("stress_check", lang))}</button>
          </div>
        </header>

        <main class="page-content" id="page-slot">${contentHtml}</main>
      </div>
    </div>
  `;

  bindUtilityControls(root, handlers, "topbar");

  const sidebar = root.querySelector("#app-sidebar");
  const overlay = root.querySelector("#sidebar-overlay");
  const closeDrawer = () => {
    sidebar.classList.remove("open");
    overlay.classList.remove("open");
  };

  root.querySelector("#mobile-menu-btn")?.addEventListener("click", () => {
    sidebar.classList.add("open");
    overlay.classList.add("open");
  });
  overlay?.addEventListener("click", closeDrawer);

  root.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeDrawer();
      handlers.navigate(btn.getAttribute("data-nav"));
    });
  });

  root.querySelector("#signout-btn")?.addEventListener("click", handlers.logout);

  root.querySelector("#global-farm-select")?.addEventListener("change", (e) => {
    handlers.selectFarm(Number(e.target.value));
  });

  root.querySelector("#topbar-add-reading")?.addEventListener("click", () => {
    openReadingModal(selectedFarm?.zones || [], null, handlers.refresh);
  });

  root.querySelector("#topbar-stress-btn")?.addEventListener("click", () => {
    handlers.navigate("stress");
  });

  return root.querySelector("#page-slot");
}
