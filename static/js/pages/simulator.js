// Dedicated AI Smart Irrigation Simulator Page (Works both inside App Sidebar and as Guest Live Simulator)

import { mountAiDemoWidget } from "../ai_demo.js";
import { apiRequest } from "../api.js";
import { bindUtilityControls, esc, renderAppShell, renderUtilityControls, showToast } from "../components.js";
import { getActiveLang, t } from "../i18n.js";
import { icon } from "../icons.js";

export async function renderSimulatorPage(state, handlers) {
  const lang = getActiveLang(state);

  async function launchFullDemo() {
    try {
      const res = await apiRequest("/api/auth/demo", { method: "POST", body: { role: "farmer" } });
      showToast("Signed in to Demo Farmer workspace.", "success");
      await handlers.onAuthSuccess(res.token, res.user, "dashboard");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  if (state.user) {
    const slot = renderAppShell(
      state,
      "simulator",
      t("page_simulator", lang),
      `<div id="dedicated-simulator-mount"></div>`,
      handlers
    );
    mountAiDemoWidget(slot.querySelector("#dedicated-simulator-mount"), lang, () => handlers.navigate("dashboard"), { compact: false });
    return;
  }

  // Guest / Public Live Simulator view (linked from Landing "AI Simulator" / "Try Live Demo")
  const root = document.getElementById("app-root");
  root.innerHTML = `
    <div>
      <header class="landing-nav">
        <div class="landing-nav-inner">
          <a href="#landing" class="brand-lockup" style="text-decoration:none">
            <span class="brand-mark">${icon("sprout", 19)}</span>
            <span>AgriPulse</span>
          </a>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            ${renderUtilityControls(lang, "simpub")}
            <button type="button" class="btn btn-secondary btn-sm" id="sim-back-home">${esc(t("back_home", lang))}</button>
            <button type="button" class="btn btn-teal btn-sm" id="sim-signin-demo">${esc(t("open_dashboard", lang))}</button>
          </div>
        </div>
      </header>
      <main class="landing-container" style="padding:28px 24px 56px">
        <div id="dedicated-simulator-mount"></div>
      </main>
    </div>
  `;

  bindUtilityControls(root, handlers, "simpub");
  root.querySelector("#sim-back-home")?.addEventListener("click", () => handlers.navigate("landing"));
  root.querySelector("#sim-signin-demo")?.addEventListener("click", launchFullDemo);
  mountAiDemoWidget(root.querySelector("#dedicated-simulator-mount"), lang, launchFullDemo, { compact: false });
}
