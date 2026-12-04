// H. Alerts & Notifications (6 PRD Alert Categories, Filter, Inspect Zone, Acknowledge / Dismiss)

import { apiRequest } from "../api.js";
import {
  esc,
  formatTime,
  openModal,
  closeModal,
  renderAppShell,
  severityBadge,
  showToast,
} from "../components.js";
import { getActiveLang, t } from "../i18n.js";
import { icon } from "../icons.js";

export async function renderAlertsPage(state, handlers) {
  const user = state.user;
  const lang = getActiveLang(state);
  const perms = user.permissions || {};
  const allAlerts = state.alerts || [];
  const categories = state.meta?.alert_categories || [];

  let statusFilter = "all";
  let categoryFilter = "all";
  let severityFilter = "all";
  let searchQuery = "";

  const activeCritical = allAlerts.filter((a) => a.status === "active" && a.severity === "critical").length;
  const activeWarn = allAlerts.filter((a) => a.status === "active" && a.severity !== "critical").length;
  const ackCount = allAlerts.filter((a) => a.status === "acknowledged").length;

  const contentHtml = `
    <section class="grid-3">
      <article class="kpi-card">
        <div class="kpi-label"><span>${esc(t("al_crit_kpi", lang))}</span>${icon("alertTriangle", 15)}</div>
        <div class="kpi-value" style="color:var(--red)">${activeCritical}</div>
        <div class="kpi-meta">${esc(t("status_no_data", lang))} / ${esc(t("status_needs_attention", lang))}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label"><span>${esc(t("al_warn_kpi", lang))}</span>${icon("bell", 15)}</div>
        <div class="kpi-value" style="color:var(--amber)">${activeWarn}</div>
        <div class="kpi-meta">${esc(t("status_stale", lang))} / ${esc(t("status_possible_stress", lang))}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label"><span>${esc(t("al_ack_kpi", lang))}</span>${icon("checkCircle", 15)}</div>
        <div class="kpi-value" style="color:var(--green)">${ackCount}</div>
        <div class="kpi-meta">${esc(t("nav_history", lang))}</div>
      </article>
    </section>

    <section class="card">
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between">
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <select id="al-status" class="farm-select">
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="dismissed">Dismissed</option>
          </select>
          <select id="al-category" class="farm-select">
            <option value="all">All Categories</option>
            ${categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
          </select>
          <select id="al-severity" class="farm-select">
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="warning">Attention / Warning</option>
            <option value="info">Info</option>
          </select>
        </div>
        <input type="search" id="al-search" placeholder="${esc(t("al_search_ph", lang))}" style="padding:7px 12px;border:1px solid var(--border-strong);border-radius:8px;min-width:220px" />
      </div>
    </section>

    <section id="alerts-list-slot" style="display:grid;gap:12px"></section>
  `;

  const slot = renderAppShell(state, "alerts", "Alerts & Notifications", contentHtml, handlers);

  function renderList() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = allAlerts.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (categoryFilter !== "all" && a.category !== categoryFilter) return false;
      if (severityFilter !== "all" && a.severity !== severityFilter) return false;
      if (q && !`${a.category} ${a.zone_name} ${a.farm_name} ${a.reason}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const listSlot = slot.querySelector("#alerts-list-slot");
    if (filtered.length === 0) {
      listSlot.innerHTML = `<div class="card"><div class="empty-state"><h3>No Alerts Match Your Filters</h3><p>Adjust status or category filters to view historical or active notifications.</p></div></div>`;
      return;
    }

    listSlot.innerHTML = filtered
      .map(
        (a) => `
      <article class="card card-compact" style="border-left:4px solid ${
        a.status !== "active" ? "var(--border-strong)" : a.severity === "critical" ? "var(--red)" : a.severity === "warning" ? "#D97706" : "var(--teal)"
      }">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
          <div style="min-width:0;flex:1">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
              <strong style="font-size:1rem;color:var(--navy)">${esc(a.category)}</strong>
              ${severityBadge(a.severity)}
              <span class="badge ${a.status === "active" ? "badge-critical" : a.status === "acknowledged" ? "badge-normal" : "badge-neutral"}">${esc(a.status.toUpperCase())}</span>
              ${a.is_demo ? `<span class="badge badge-demo">DEMO</span>` : ""}
            </div>
            <p style="margin:0 0 6px;font-size:0.9rem;color:var(--text)">${esc(a.reason)}</p>
            <div style="font-size:0.8rem;color:var(--text-muted)">
              Affected Zone: <strong>${esc(a.zone_name)}</strong> (${esc(a.farm_name)} · ${esc(a.crop)}) · Raised ${esc(formatTime(a.created_at))}
            </div>
            ${
              a.status === "acknowledged"
                ? `<div style="font-size:0.8rem;color:var(--green);margin-top:6px">
                     ✓ Acknowledged by ${esc(a.acknowledged_by || "User")} at ${esc(formatTime(a.acknowledged_at))}${a.action_note ? ` — "${esc(a.action_note)}"` : ""}
                   </div>`
                : ""
            }
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <button type="button" class="btn btn-primary btn-xs" data-al-zone="${a.zone_id}">${esc(t("inspect_zone", lang))}</button>
            ${
              a.status === "active" && perms.can_acknowledge_alerts
                ? `<button type="button" class="btn btn-teal btn-xs" data-al-ack="${a.id}">${esc(t("al_ack_btn", lang))}</button>
                   <button type="button" class="btn btn-secondary btn-xs" data-al-dismiss="${a.id}">${esc(t("al_dismiss_btn", lang))}</button>`
                : ""
            }
          </div>
        </div>
      </article>
    `
      )
      .join("");

    listSlot.querySelectorAll("[data-al-zone]").forEach((btn) => {
      btn.addEventListener("click", () => handlers.navigate("zone", btn.getAttribute("data-al-zone")));
    });

    listSlot.querySelectorAll("[data-al-ack]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const aid = btn.getAttribute("data-al-ack");
        openModal({
          title: "Acknowledge Alert",
          subtitle: "Record your field review note for the audit trail.",
          bodyHtml: `
            <form id="ack-modal-form" class="form-grid" style="grid-template-columns:1fr">
              <div class="field">
                <label for="ack-note">Action / Review Note (optional)</label>
                <textarea id="ack-note" name="action_note" rows="2" placeholder="e.g., Inspected root zone by hand; scheduled drip check in evening."></textarea>
              </div>
              <div style="display:flex;justify-content:flex-end;gap:8px">
                <button type="button" class="btn btn-secondary" id="ack-cancel">Cancel</button>
                <button type="submit" class="btn btn-teal">Confirm Acknowledgement</button>
              </div>
            </form>
          `,
          onMount: (mSlot) => {
            mSlot.querySelector("#ack-cancel").addEventListener("click", closeModal);
            mSlot.querySelector("#ack-modal-form").addEventListener("submit", async (e) => {
              e.preventDefault();
              const action_note = new FormData(e.target).get("action_note");
              try {
                await apiRequest(`/api/alerts/${aid}/acknowledge`, { method: "POST", body: { action_note } });
                showToast("Alert acknowledged and archived in history.", "success");
                closeModal();
                await handlers.refresh();
              } catch (err) {
                showToast(err.message, "error");
              }
            });
          },
        });
      });
    });

    listSlot.querySelectorAll("[data-al-dismiss]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await apiRequest(`/api/alerts/${btn.getAttribute("data-al-dismiss")}/dismiss`, {
            method: "POST",
            body: { action_note: "Dismissed by user." },
          });
          showToast("Alert dismissed.");
          await handlers.refresh();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });
  }

  slot.querySelector("#al-status").addEventListener("change", (e) => {
    statusFilter = e.target.value;
    renderList();
  });
  slot.querySelector("#al-category").addEventListener("change", (e) => {
    categoryFilter = e.target.value;
    renderList();
  });
  slot.querySelector("#al-severity").addEventListener("change", (e) => {
    severityFilter = e.target.value;
    renderList();
  });
  slot.querySelector("#al-search").addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderList();
  });

  renderList();
}
