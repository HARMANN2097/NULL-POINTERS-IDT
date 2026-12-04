// B. Authentication (Sign In, Registration, Forgot Password, Demo Role Login)

import { apiRequest } from "../api.js";
import { bindUtilityControls, esc, renderUtilityControls, showToast } from "../components.js";
import { getActiveLang, t } from "../i18n.js";
import { icon } from "../icons.js";

export function renderAuthPage(state, handlers, initialTab = "login") {
  let activeTab = ["login", "register", "forgot"].includes(initialTab) ? initialTab : "login";
  let resetStepCode = "";
  let resetEmailTarget = "";

  const root = document.getElementById("app-root");

  function render() {
    const lang = getActiveLang(state);
    root.innerHTML = `
      <div class="auth-page">
        <aside class="auth-brand-panel">
          <div>
            <a href="#landing" class="brand-lockup" style="color:#FFFFFF;text-decoration:none;margin-bottom:28px">
              <span class="brand-mark brand-mark-teal">${icon("sprout", 19)}</span>
              <span>AgriPulse</span>
            </a>
            <h1 style="font-size:1.9rem;line-height:1.2;margin:0 0 14px">${esc(t("auth_headline", lang))}</h1>
            <p style="color:#CBD5E1;margin:0 0 26px;max-width:44ch">${esc(t("auth_sub", lang))}</p>
            <div style="display:grid;gap:12px">
              <div style="padding:12px 14px;border-radius:10px;background:rgba(255,255,255,0.08)">
                <strong style="display:block;font-size:0.92rem">${esc(t("ben_1_title", lang))}</strong>
                <span style="font-size:0.82rem;color:#CBD5E1">${esc(t("ben_1_desc", lang))}</span>
              </div>
              <div style="padding:12px 14px;border-radius:10px;background:rgba(255,255,255,0.08)">
                <strong style="display:block;font-size:0.92rem">${esc(t("ben_2_title", lang))}</strong>
                <span style="font-size:0.82rem;color:#CBD5E1">${esc(t("ben_2_desc", lang))}</span>
              </div>
              <div style="padding:12px 14px;border-radius:10px;background:rgba(255,255,255,0.08)">
                <strong style="display:block;font-size:0.92rem">${esc(t("ben_3_title", lang))}</strong>
                <span style="font-size:0.82rem;color:#CBD5E1">${esc(t("ben_3_desc", lang))}</span>
              </div>
            </div>
          </div>
          <div style="font-size:0.8rem;color:#94A3B8">
            Team NULL POINTERS · BMSIT&amp;M · Innovation and Design Thinking (1BIDTL108)
          </div>
        </aside>

        <main class="auth-form-panel">
          <div class="card auth-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:8px;flex-wrap:wrap">
              <a href="#landing" style="font-size:0.84rem">${esc(t("back_home", lang))}</a>
              ${renderUtilityControls(lang, "auth")}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;gap:10px;flex-wrap:wrap">
              <div class="tabs" role="tablist">
                <button type="button" class="tab-btn ${activeTab === "login" ? "active" : ""}" data-tab="login">${esc(t("auth_tab_login", lang))}</button>
                <button type="button" class="tab-btn ${activeTab === "register" ? "active" : ""}" data-tab="register">${esc(t("auth_tab_reg", lang))}</button>
                <button type="button" class="tab-btn ${activeTab === "forgot" ? "active" : ""}" data-tab="forgot">${esc(t("auth_tab_forgot", lang))}</button>
              </div>
            </div>

            <div id="auth-error-box"></div>

            ${
              activeTab === "login"
                ? `
                  <h2 class="card-title" style="font-size:1.25rem;margin-bottom:4px">${esc(t("auth_welcome", lang))}</h2>
                  <p class="card-subtitle" style="margin-bottom:16px">${esc(t("auth_welcome_sub", lang))}</p>
                  <form id="login-form" class="form-grid" style="grid-template-columns:1fr">
                    <div class="field">
                      <label for="login-email">${esc(t("auth_email_lbl", lang))}</label>
                      <input id="login-email" name="email" type="email" required placeholder="you@example.com" />
                    </div>
                    <div class="field">
                      <label for="login-password">${esc(t("auth_pw_lbl", lang))}</label>
                      <input id="login-password" name="password" type="password" required placeholder="Enter password" />
                    </div>
                    <button type="submit" class="btn btn-primary" style="width:100%">${esc(t("auth_tab_login", lang))}</button>
                  </form>
                `
                : activeTab === "register"
                ? `
                  <h2 class="card-title" style="font-size:1.25rem;margin-bottom:4px">${esc(t("auth_create_title", lang))}</h2>
                  <p class="card-subtitle" style="margin-bottom:16px">${esc(t("auth_create_sub", lang))}</p>
                  <form id="register-form" class="form-grid" style="grid-template-columns:1fr">
                    <div class="field">
                      <label for="reg-name">${esc(t("auth_name_lbl", lang))}</label>
                      <input id="reg-name" name="name" required placeholder="e.g., Suresh Patil" />
                    </div>
                    <div class="field">
                      <label for="reg-email">${esc(t("auth_email_lbl", lang))}</label>
                      <input id="reg-email" name="email" type="email" required placeholder="suresh@farm.in" />
                    </div>
                    <div class="field">
                      <label for="reg-role">${esc(t("auth_role_lbl", lang))}</label>
                      <select id="reg-role" name="role">
                        <option value="farmer">Farmer / Farm Manager (Full Setup &amp; Control)</option>
                        <option value="worker">Farm Worker (Field Entry &amp; Alerts)</option>
                        <option value="adviser">Agricultural Adviser (Review &amp; Advisory Notes)</option>
                      </select>
                    </div>
                    <div class="field">
                      <label for="reg-password">${esc(t("auth_pw_lbl", lang))} (min 6)</label>
                      <input id="reg-password" name="password" type="password" minlength="6" required placeholder="Create a password" />
                    </div>
                    <button type="submit" class="btn btn-teal" style="width:100%">${esc(t("auth_create_btn", lang))}</button>
                  </form>
                `
                : `
                  <h2 class="card-title" style="font-size:1.25rem;margin-bottom:4px">${esc(t("auth_reset_title", lang))}</h2>
                  <p class="card-subtitle" style="margin-bottom:16px">${esc(t("auth_reset_sub", lang))}</p>
                  ${
                    !resetStepCode
                      ? `
                        <form id="forgot-form" class="form-grid" style="grid-template-columns:1fr">
                          <div class="field">
                            <label for="forgot-email">Registered Email</label>
                            <input id="forgot-email" name="email" type="email" required placeholder="farmer@agripulse.demo" />
                          </div>
                          <button type="submit" class="btn btn-primary">Generate Reset Code</button>
                        </form>
                      `
                      : `
                        <div class="notice notice-teal" style="margin-bottom:14px">
                          <div>Prototype verification code for <strong>${esc(resetEmailTarget)}</strong>: <strong style="font-family:var(--font-mono)">${esc(resetStepCode)}</strong></div>
                        </div>
                        <form id="reset-form" class="form-grid" style="grid-template-columns:1fr">
                          <div class="field">
                            <label for="reset-code">6-Digit Reset Code</label>
                            <input id="reset-code" name="reset_code" value="${esc(resetStepCode)}" required />
                          </div>
                          <div class="field">
                            <label for="reset-new-pw">New Password (min 6 characters)</label>
                            <input id="reset-new-pw" name="new_password" type="password" minlength="6" required />
                          </div>
                          <button type="submit" class="btn btn-teal">Update Password</button>
                        </form>
                      `
                  }
                `
            }

            <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--border)">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
                <strong style="font-size:0.86rem;color:var(--navy)">Quick Demo Access (Sample Data)</strong>
                <span class="badge badge-demo">DEMO MODE</span>
              </div>
              <p style="margin:0 0 8px;font-size:0.79rem;color:var(--text-muted)">
                Explore Nandi Valley &amp; Kolar sample farms immediately (or sign in manually with password <code>demo1234</code>):
              </p>
              <div class="demo-login-grid">
                <button type="button" class="demo-role-btn" data-demo-role="farmer">
                  <div>
                    <strong style="font-size:0.86rem;color:var(--navy)">Rajesh Gowda · Farmer / Manager</strong>
                    <div style="font-size:0.76rem;color:var(--text-muted)">farmer@agripulse.demo · Full access</div>
                  </div>
                  <span class="badge badge-teal">Demo Sign In →</span>
                </button>
                <button type="button" class="demo-role-btn" data-demo-role="worker">
                  <div>
                    <strong style="font-size:0.86rem;color:var(--navy)">Kavitha M. · Farm Worker</strong>
                    <div style="font-size:0.76rem;color:var(--text-muted)">worker@agripulse.demo · Field capture &amp; alerts</div>
                  </div>
                  <span class="badge badge-neutral">Demo Sign In →</span>
                </button>
                <button type="button" class="demo-role-btn" data-demo-role="adviser">
                  <div>
                    <strong style="font-size:0.86rem;color:var(--navy)">Dr. Anand Rao · Agricultural Adviser</strong>
                    <div style="font-size:0.76rem;color:var(--text-muted)">adviser@agripulse.demo · Review &amp; notes</div>
                  </div>
                  <span class="badge badge-neutral">Demo Sign In →</span>
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    `;

    bindUtilityControls(root, handlers, "auth");

    const showErr = (msg) => {
      root.querySelector("#auth-error-box").innerHTML = msg
        ? `<div class="notice notice-red" style="margin-bottom:14px"><div>${esc(msg)}</div></div>`
        : "";
    };

    root.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.getAttribute("data-tab");
        resetStepCode = "";
        render();
      });
    });

    root.querySelector("#login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showErr("");
      const body = Object.fromEntries(new FormData(e.target).entries());
      try {
        const res = await apiRequest("/api/auth/login", { method: "POST", body });
        showToast(`Welcome back, ${res.user.name}.`, "success");
        await handlers.onAuthSuccess(res.token, res.user, "dashboard");
      } catch (err) {
        showErr(err.message);
      }
    });

    root.querySelector("#register-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showErr("");
      const body = Object.fromEntries(new FormData(e.target).entries());
      try {
        const res = await apiRequest("/api/auth/register", { method: "POST", body });
        showToast("Account created! Let's set up your first farm.", "success");
        await handlers.onAuthSuccess(res.token, res.user, "farms");
      } catch (err) {
        showErr(err.message);
      }
    });

    root.querySelector("#forgot-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showErr("");
      const body = Object.fromEntries(new FormData(e.target).entries());
      try {
        const res = await apiRequest("/api/auth/forgot-password", { method: "POST", body });
        resetEmailTarget = body.email;
        resetStepCode = res.prototype_reset_code;
        render();
      } catch (err) {
        showErr(err.message);
      }
    });

    root.querySelector("#reset-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      showErr("");
      const body = Object.fromEntries(new FormData(e.target).entries());
      body.email = resetEmailTarget;
      try {
        const res = await apiRequest("/api/auth/reset-password", { method: "POST", body });
        showToast(res.message, "success");
        activeTab = "login";
        resetStepCode = "";
        render();
      } catch (err) {
        showErr(err.message);
      }
    });

    root.querySelectorAll("[data-demo-role]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const role = btn.getAttribute("data-demo-role");
        try {
          const res = await apiRequest("/api/auth/demo", { method: "POST", body: { role } });
          showToast(`Signed in as ${res.user.name} (${res.user.role_label}).`, "success");
          await handlers.onAuthSuccess(res.token, res.user, "dashboard");
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });
  }

  render();
}
