// A. Landing Page (Multilingual EN/KN/HI, Dark/Light Mode, Interactive AI Concept Demonstration)

import { mountAiDemoWidget } from "../ai_demo.js";
import { apiRequest } from "../api.js";
import { bindUtilityControls, esc, renderUtilityControls, showToast } from "../components.js";
import { getActiveLang, t } from "../i18n.js";
import { icon } from "../icons.js";

const SIX_PROBLEMS = [
  { id: "P1", titleKey: "p1_title", descKey: "p1_desc", ic: "droplets" },
  { id: "P2", titleKey: "p2_title", descKey: "p2_desc", ic: "scan" },
  { id: "P3", titleKey: "p3_title", descKey: "p3_desc", ic: "map" },
  { id: "P4", titleKey: "p4_title", descKey: "p4_desc", ic: "history" },
  { id: "P5", titleKey: "p5_title", descKey: "p5_desc", ic: "cloudRain" },
  { id: "P6", titleKey: "p6_title", descKey: "p6_desc", ic: "shield" },
];

const WORKFLOW_STEPS = [
  { step: "01", titleKey: "step1_title", descKey: "step1_desc" },
  { step: "02", titleKey: "step2_title", descKey: "step2_desc" },
  { step: "03", titleKey: "step3_title", descKey: "step3_desc" },
  { step: "04", titleKey: "step4_title", descKey: "step4_desc" },
];

export function renderLandingPage(state, handlers) {
  const root = document.getElementById("app-root");
  const signedIn = Boolean(state.user);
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

  root.innerHTML = `
    <div>
      <header class="landing-nav">
        <div class="landing-nav-inner">
          <a href="#landing" class="brand-lockup" style="text-decoration:none">
            <span class="brand-mark">${icon("sprout", 19)}</span>
            <span>AgriPulse</span>
          </a>
          <nav class="landing-links" aria-label="Landing sections">
            <a href="#problem-space">${esc(t("land_problem_space", lang))}</a>
            <a href="#how-it-works">${esc(t("land_how_it_works", lang))}</a>
            <a href="#ai-demo">${esc(t("land_ai_demo", lang))}</a>
            <a href="#benefits">${esc(t("land_benefits", lang))}</a>
          </nav>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            ${renderUtilityControls(lang, "land")}
            ${
              signedIn
                ? `<button type="button" class="btn btn-primary btn-sm" id="landing-open-dash">${esc(t("open_dashboard", lang))}</button>`
                : `<button type="button" class="btn btn-secondary btn-sm" id="landing-signin-btn">${esc(t("sign_in", lang))}</button>
                   <button type="button" class="btn btn-teal btn-sm" id="landing-get-started-btn">${esc(t("get_started", lang))}</button>`
            }
          </div>
        </div>
      </header>

      <main class="landing-container" style="padding-bottom:56px">
        <section class="hero-section">
          <div>
            <span class="hero-eyebrow">${icon("sprout", 14)} ${esc(t("hero_eyebrow", lang))}</span>
            <h1 class="hero-title">${esc(t("hero_title", lang))}</h1>
            <p class="hero-desc">${esc(t("hero_desc", lang))}</p>
            <div class="hero-actions">
              ${
                signedIn
                  ? `<button type="button" class="btn btn-primary" id="hero-dash-btn">${esc(t("open_dashboard", lang))}</button>`
                  : `<button type="button" class="btn btn-primary" id="hero-get-started-btn">${esc(t("hero_cta_start", lang))}</button>
                     <button type="button" class="btn btn-teal" id="hero-demo-btn">${icon("eye", 16)} ${esc(t("hero_cta_demo", lang))}</button>
                     <button type="button" class="btn btn-secondary" id="hero-ai-scroll-btn">${icon("cpu", 16)} ${esc(t("hero_cta_ai", lang))}</button>`
              }
            </div>
            <div class="hero-trust-row">
              <span>${esc(t("hero_trust_1", lang))}</span>
              <span>${esc(t("hero_trust_2", lang))}</span>
              <span>${esc(t("hero_trust_3", lang))}</span>
            </div>
          </div>

          <div class="hero-visual-card">
            <img src="/static/images/hero-farm.jpg" alt="Lush green crop rows with drip irrigation at sunrise" />
            <div class="hero-floating-meta">
              <div>
                <strong style="color:var(--navy)">${esc(t("hero_card_title", lang))}</strong>
                <div style="color:var(--text-muted);font-size:0.8rem">${esc(t("hero_card_sub", lang))}</div>
              </div>
              <span class="badge badge-normal">${esc(t("hero_card_badge", lang))}</span>
            </div>
          </div>
        </section>

        <section class="section-block" id="ai-demo">
          <div id="ai-demo-mount"></div>
        </section>

        <section class="section-block" id="problem-space">
          <div class="section-header">
            <h2>${esc(t("prob_heading", lang))}</h2>
            <p>${esc(t("prob_sub", lang))}</p>
          </div>
          <div class="grid-3">
            ${SIX_PROBLEMS.map(
              (p) => `
              <article class="card">
                <div class="icon-box ${p.id === "P2" || p.id === "P5" ? "icon-box-teal" : ""}">${icon(p.ic, 20)}</div>
                <span class="badge badge-neutral" style="margin-bottom:8px">${esc(p.id)}</span>
                <h3 class="card-title" style="margin-bottom:6px">${esc(t(p.titleKey, lang))}</h3>
                <p style="margin:0;color:var(--text-muted);font-size:0.9rem">${esc(t(p.descKey, lang))}</p>
              </article>
            `
            ).join("")}
          </div>
        </section>

        <section class="section-block" id="how-it-works">
          <div class="section-header">
            <h2>${esc(t("how_heading", lang))}</h2>
            <p>${esc(t("how_sub", lang))}</p>
          </div>
          <div class="grid-4">
            ${WORKFLOW_STEPS.map(
              (s) => `
              <article class="card">
                <div style="font-size:0.85rem;font-weight:800;color:var(--teal);margin-bottom:8px">STEP ${s.step}</div>
                <h3 class="card-title" style="margin-bottom:6px">${esc(t(s.titleKey, lang))}</h3>
                <p style="margin:0;color:var(--text-muted);font-size:0.88rem">${esc(t(s.descKey, lang))}</p>
              </article>
            `
            ).join("")}
          </div>
        </section>

        <section class="section-block" id="benefits">
          <div class="section-header">
            <h2>${esc(t("ben_heading", lang))}</h2>
            <p>${esc(t("ben_sub", lang))}</p>
          </div>
          <div class="grid-3">
            <article class="card">
              <h3 class="card-title">${esc(t("ben_1_title", lang))}</h3>
              <p class="card-subtitle" style="margin-bottom:10px">${esc(t("ben_1_sub", lang))}</p>
              <p style="margin:0;font-size:0.9rem;color:var(--text-muted)">${esc(t("ben_1_desc", lang))}</p>
            </article>
            <article class="card">
              <h3 class="card-title">${esc(t("ben_2_title", lang))}</h3>
              <p class="card-subtitle" style="margin-bottom:10px">${esc(t("ben_2_sub", lang))}</p>
              <p style="margin:0;font-size:0.9rem;color:var(--text-muted)">${esc(t("ben_2_desc", lang))}</p>
            </article>
            <article class="card">
              <h3 class="card-title">${esc(t("ben_3_title", lang))}</h3>
              <p class="card-subtitle" style="margin-bottom:10px">${esc(t("ben_3_sub", lang))}</p>
              <p style="margin:0;font-size:0.9rem;color:var(--text-muted)">${esc(t("ben_3_desc", lang))}</p>
            </article>
          </div>

          <div class="notice notice-navy" style="margin-top:20px">
            ${icon("shield", 18)}
            <div>
              <strong>${esc(t("safeguard_prefix", lang))}</strong> ${esc(t("safeguard_text", lang))}
            </div>
          </div>
        </section>
      </main>
    </div>
  `;

  bindUtilityControls(root, handlers, "land");
  mountAiDemoWidget(root.querySelector("#ai-demo-mount"), lang, signedIn ? () => handlers.navigate("dashboard") : launchFullDemo);

  root.querySelectorAll('.landing-links a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const target = root.querySelector(link.getAttribute("href"));
      target?.scrollIntoView({ behavior: "smooth" });
    });
  });

  root.querySelector("#hero-ai-scroll-btn")?.addEventListener("click", () => {
    root.querySelector("#ai-demo")?.scrollIntoView({ behavior: "smooth" });
  });

  root.querySelector("#landing-open-dash")?.addEventListener("click", () => handlers.navigate("dashboard"));
  root.querySelector("#hero-dash-btn")?.addEventListener("click", () => handlers.navigate("dashboard"));
  root.querySelector("#landing-signin-btn")?.addEventListener("click", () => handlers.navigate("auth", "login"));
  root.querySelector("#landing-get-started-btn")?.addEventListener("click", () => handlers.navigate("auth", "register"));
  root.querySelector("#hero-get-started-btn")?.addEventListener("click", () => handlers.navigate("auth", "register"));
  root.querySelector("#hero-demo-btn")?.addEventListener("click", launchFullDemo);
}
