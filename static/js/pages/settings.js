// J. Profile & Settings (User Info, Units, Notifications, Language, Privacy, Demo Reset)

import { apiRequest } from "../api.js";
import { esc, renderAppShell, showToast } from "../components.js";
import { applyTheme, getActiveLang, getThemePref, setStoredLang, t } from "../i18n.js";
import { icon } from "../icons.js";

export async function renderSettingsPage(state, handlers) {
  const user = state.user;
  const lang = getActiveLang(state);
  const currentTheme = getThemePref();
  const perms = user.permissions || {};
  const farms = state.farms || [];

  const contentHtml = `
    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${esc(t("set_title", lang))}</h2>
            <p class="card-subtitle">${esc(t("set_sub", lang))}</p>
          </div>
          <span class="badge badge-teal">${esc(user.role_label)}</span>
        </div>

        <form id="settings-form" class="form-grid">
          <div class="field">
            <label for="set-name">Full Name *</label>
            <input id="set-name" name="name" required value="${esc(user.name)}" />
          </div>
          <div class="field">
            <label for="set-email">Account Email</label>
            <input id="set-email" value="${esc(user.email)}" disabled />
          </div>
          <div class="field">
            <label for="set-phone">Phone (optional)</label>
            <input id="set-phone" name="phone" value="${esc(user.phone || "")}" placeholder="+91 98..." />
          </div>
          <div class="field">
            <label for="set-farm">Default Farm</label>
            <select id="set-farm" name="preferred_farm_id">
              <option value="">Auto-select first farm</option>
              ${farms.map((f) => `<option value="${f.id}" ${user.preferred_farm_id === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}
            </select>
          </div>

          <div class="field">
            <label for="set-lang">${esc(t("set_lang_lbl", lang))}</label>
            <select id="set-lang" name="language">
              <option value="en" ${lang === "en" ? "selected" : ""}>English</option>
              <option value="kn" ${lang === "kn" ? "selected" : ""}>ಕನ್ನಡ</option>
              <option value="hi" ${lang === "hi" ? "selected" : ""}>हिन्दी</option>
            </select>
          </div>

          <div class="field">
            <label for="set-theme">${esc(t("set_theme_lbl", lang))}</label>
            <select id="set-theme" name="theme">
              <option value="light" ${currentTheme === "light" ? "selected" : ""}>${esc(t("theme_light", lang))}</option>
              <option value="dark" ${currentTheme === "dark" ? "selected" : ""}>${esc(t("theme_dark", lang))}</option>
              <option value="system" ${currentTheme === "system" ? "selected" : ""}>${esc(t("theme_system", lang))} Default</option>
            </select>
          </div>

          <div class="field">
            <label for="set-moist">Soil Moisture Display Unit</label>
            <select id="set-moist" name="units_moisture" ${!perms.can_manage_settings ? "disabled" : ""}>
              <option value="% VWC" ${user.units_moisture === "% VWC" ? "selected" : ""}>Volumetric Water Content (% VWC)</option>
              <option value="kPa" ${user.units_moisture === "kPa" ? "selected" : ""}>Soil Tension Approx (~kPa)</option>
            </select>
          </div>

          <div class="field">
            <label for="set-area">Area Unit</label>
            <select id="set-area" name="units_area" ${!perms.can_manage_settings ? "disabled" : ""}>
              <option value="acres" ${user.units_area === "acres" ? "selected" : ""}>Acres</option>
              <option value="hectares" ${user.units_area === "hectares" ? "selected" : ""}>Hectares</option>
            </select>
          </div>

          <div class="field">
            <label for="set-temp">Temperature Unit</label>
            <select id="set-temp" name="units_temp" ${!perms.can_manage_settings ? "disabled" : ""}>
              <option value="C" ${user.units_temp === "C" ? "selected" : ""}>Celsius (°C)</option>
              <option value="F" ${user.units_temp === "F" ? "selected" : ""}>Fahrenheit (°F)</option>
            </select>
          </div>

          <div class="field full" style="padding-top:8px;border-top:1px solid var(--border)">
            <label style="margin-bottom:6px">Notification Preferences</label>
            <div style="display:grid;gap:8px">
              <label class="checkbox-row"><input type="checkbox" name="notify_low_moisture" ${user.notify_low_moisture ? "checked" : ""} ${!perms.can_manage_settings ? "disabled" : ""} /> <span>Low Soil Moisture critical warnings</span></label>
              <label class="checkbox-row"><input type="checkbox" name="notify_high_moisture" ${user.notify_high_moisture ? "checked" : ""} ${!perms.can_manage_settings ? "disabled" : ""} /> <span>Unusually High Moisture / waterlogging warnings</span></label>
              <label class="checkbox-row"><input type="checkbox" name="notify_stress" ${user.notify_stress ? "checked" : ""} ${!perms.can_manage_settings ? "disabled" : ""} /> <span>Possible Plant Stress observation &amp; image alerts</span></label>
              <label class="checkbox-row"><input type="checkbox" name="notify_stale" ${user.notify_stale ? "checked" : ""} ${!perms.can_manage_settings ? "disabled" : ""} /> <span>Stale readings, missing data &amp; sensor disconnection alerts</span></label>
            </div>
          </div>

          <div class="field full" style="display:flex;justify-content:flex-end">
            <button type="submit" class="btn btn-primary">${esc(t("set_save", lang))}</button>
          </div>
        </form>
      </article>

      <div style="display:grid;gap:18px;align-content:start">
        <article class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">${esc(t("set_perms_title", lang))}</h3>
              <p class="card-subtitle">${esc(user.role_label)}</p>
            </div>
            ${icon("shield", 18)}
          </div>
          <div style="display:grid;gap:6px;font-size:0.86rem">
            ${Object.entries({
              "Manage Farms & Zones": perms.can_manage_farms,
              "Record Soil Moisture Readings": perms.can_record_readings,
              "Log Plant Observations & Stress Checks": perms.can_record_observations,
              "Log Manual Irrigation Cycles": perms.can_log_irrigation,
              "Acknowledge / Dismiss Alerts": perms.can_acknowledge_alerts,
              "Modify Farm Units & Alert Settings": perms.can_manage_settings,
            })
              .map(
                ([label, allowed]) => `
              <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)">
                <span>${esc(label)}</span>
                <span class="badge ${allowed ? "badge-normal" : "badge-neutral"}">${allowed ? "Permitted" : "Restricted"}</span>
              </div>
            `
              )
              .join("")}
          </div>
        </article>

        <article class="card">
          <h3 class="card-title" style="margin-bottom:6px">${esc(t("set_privacy_title", lang))}</h3>
          <p style="font-size:0.86rem;color:var(--text-muted);margin:0 0 12px">
            AgriPulse stores only farm profiles, zone parameters, moisture entries, observation notes, uploaded plant photos, and alert history
            in a local SQLite database (<code>data/agripulse.db</code>) on this server. No external third-party cloud weather, AI APIs, or hardware controllers are connected unless explicitly configured.
          </p>
          ${
            perms.can_manage_settings
              ? `<button type="button" class="btn btn-danger btn-sm" id="reset-demo-btn">${icon("refresh", 14)} ${esc(t("set_reset_demo", lang))}</button>`
              : `<span class="badge badge-neutral">Only Farmer / Manager accounts can reset demo seed data</span>`
          }
        </article>
      </div>
    </section>
  `;

  const slot = renderAppShell(state, "settings", "Profile & Settings", contentHtml, handlers);

  slot.querySelector("#settings-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const chosenLang = fd.get("language") || "en";
    const chosenTheme = fd.get("theme") || "light";
    applyTheme(chosenTheme);
    setStoredLang(chosenLang);
    const body = {
      name: fd.get("name"),
      phone: fd.get("phone"),
      preferred_farm_id: fd.get("preferred_farm_id") || null,
      language: chosenLang,
      units_moisture: fd.get("units_moisture") || user.units_moisture,
      units_area: fd.get("units_area") || user.units_area,
      units_temp: fd.get("units_temp") || user.units_temp,
      notify_low_moisture: fd.get("notify_low_moisture") === "on",
      notify_high_moisture: fd.get("notify_high_moisture") === "on",
      notify_stress: fd.get("notify_stress") === "on",
      notify_stale: fd.get("notify_stale") === "on",
    };
    try {
      const res = await apiRequest("/api/settings", { method: "PUT", body });
      handlers.updateUser(res.user);
      showToast("Profile and preferences saved.", "success");
      await handlers.refresh();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  slot.querySelector("#reset-demo-btn")?.addEventListener("click", async () => {
    try {
      const res = await apiRequest("/api/demo/reset", { method: "POST" });
      showToast(res.message, "success");
      await handlers.onAuthSuccess(res.token, res.user, "dashboard");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}
