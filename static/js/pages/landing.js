// A. Landing Page

import { apiRequest } from "../api.js";
import { esc, showToast } from "../components.js";
import { icon } from "../icons.js";

const SIX_PROBLEMS = [
  {
    id: "P1",
    title: "Information Gap",
    desc: "Timely, zone-specific soil moisture readings with clear timestamps and source labels replace guesswork.",
    ic: "droplets",
  },
  {
    id: "P2",
    title: "Detection Gap",
    desc: "Structured photo & symptom logging surfaces early plant stress cues while clearly noting overlapping causes.",
    ic: "scan",
  },
  {
    id: "P3",
    title: "Field Variability",
    desc: "Each field or zone tracks its own soil type, crop, irrigation method, and moisture thresholds separately.",
    ic: "map",
  },
  {
    id: "P4",
    title: "Operational Burden",
    desc: "Fast manual entry, searchable observation history, and one-click summary reports cut routine paperwork.",
    ic: "history",
  },
  {
    id: "P5",
    title: "Resource Pressure",
    desc: "Rainfall context and zone-level guidance help farmers weigh irrigation timing thoughtfully without blind schedules.",
    ic: "cloudRain",
  },
  {
    id: "P6",
    title: "Trust & Access",
    desc: "Plain-language alerts, visible stale/disconnected flags, and manual-entry fallback keep data honest and accessible.",
    ic: "shield",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Map Farms & Distinct Zones",
    desc: "Set up each farm and separate zones by crop, soil type, and irrigation method instead of one farm-wide average.",
  },
  {
    step: "02",
    title: "Capture Moisture & Weather",
    desc: "Combine manual field checks or simulated sensor feeds with farm weather context and explicit freshness timestamps.",
  },
  {
    step: "03",
    title: "Run Indicative Stress Checks",
    desc: "Upload plant photos with symptom notes to receive cautious stress estimates with confidence levels and alternative causes.",
  },
  {
    step: "04",
    title: "Decide with Farmer Control",
    desc: "Review explained irrigation guidance, acknowledge alerts, log manual watering, and export seasonal reports.",
  },
];

export function renderLandingPage(state, handlers) {
  const root = document.getElementById("app-root");
  const signedIn = Boolean(state.user);

  root.innerHTML = `
    <div>
      <header class="landing-nav">
        <div class="landing-nav-inner">
          <a href="#landing" class="brand-lockup" style="text-decoration:none">
            <span class="brand-mark">${icon("sprout", 19)}</span>
            <span>AgriPulse</span>
          </a>
          <nav class="landing-links" aria-label="Landing sections">
            <a href="#problem-space">Problem Space</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#benefits">Benefits</a>
            <a href="#about-project">Project Info</a>
          </nav>
          <div style="display:flex;gap:10px;align-items:center">
            ${
              signedIn
                ? `<button type="button" class="btn btn-primary btn-sm" id="landing-open-dash">Open Dashboard</button>`
                : `<button type="button" class="btn btn-secondary btn-sm" id="landing-signin-btn">Sign In</button>
                   <button type="button" class="btn btn-teal btn-sm" id="landing-get-started-btn">Get Started</button>`
            }
          </div>
        </div>
      </header>

      <main class="landing-container">
        <section class="hero-section">
          <div>
            <span class="hero-eyebrow">${icon("sprout", 14)} Smart Irrigation &amp; Plant Stress Monitoring</span>
            <h1 class="hero-title">Zone-Level Soil Moisture Visibility &amp; Early Plant Stress Guidance</h1>
            <p class="hero-desc">
              AgriPulse brings together soil moisture checks, weather and rainfall context, plant photo observations,
              and transparent decision support in one calm workspace—built to keep farmers informed and in complete control.
            </p>
            <div class="hero-actions">
              ${
                signedIn
                  ? `<button type="button" class="btn btn-primary" id="hero-dash-btn">Go to Farmer Dashboard</button>`
                  : `<button type="button" class="btn btn-primary" id="hero-get-started-btn">Get Started Free</button>
                     <button type="button" class="btn btn-teal" id="hero-demo-btn">${icon("eye", 16)} Try Interactive Demo</button>
                     <button type="button" class="btn btn-secondary" id="hero-signin-btn">Sign In</button>`
              }
            </div>
            <div class="hero-trust-row">
              <span>✓ Works with or without IoT sensors</span>
              <span>✓ Explicit data freshness &amp; demo labels</span>
              <span>✓ Advisory only — no forced automation</span>
            </div>
          </div>

          <div class="hero-visual-card">
            <img src="/static/images/hero-farm.jpg" alt="Lush green crop rows with drip irrigation at sunrise" />
            <div class="hero-floating-meta">
              <div>
                <strong style="color:var(--navy)">Multi-Zone Farm Visibility</strong>
                <div style="color:var(--text-muted);font-size:0.8rem">Separate crop, soil &amp; moisture status per field block</div>
              </div>
              <span class="badge badge-normal">Farmer-Controlled</span>
            </div>
          </div>
        </section>

        <section class="section-block" id="problem-space">
          <div class="section-header">
            <h2>Designed Around Six Real-World Field Challenges</h2>
            <p>Grounded in our Innovation &amp; Design Thinking problem-space study with smallholder farmers and field advisers.</p>
          </div>
          <div class="grid-3">
            ${SIX_PROBLEMS.map(
              (p) => `
              <article class="card">
                <div class="icon-box ${p.id === "P2" || p.id === "P5" ? "icon-box-teal" : ""}">${icon(p.ic, 20)}</div>
                <span class="badge badge-neutral" style="margin-bottom:8px">${esc(p.id)}</span>
                <h3 class="card-title" style="margin-bottom:6px">${esc(p.title)}</h3>
                <p style="margin:0;color:var(--text-muted);font-size:0.9rem">${esc(p.desc)}</p>
              </article>
            `
            ).join("")}
          </div>
        </section>

        <section class="section-block" id="how-it-works">
          <div class="section-header">
            <h2>How AgriPulse Works</h2>
            <p>Simple enough for first-time users, structured enough for farm managers and agricultural advisers.</p>
          </div>
          <div class="grid-4">
            ${WORKFLOW_STEPS.map(
              (s) => `
              <article class="card">
                <div style="font-size:0.85rem;font-weight:800;color:var(--teal);margin-bottom:8px">STEP ${s.step}</div>
                <h3 class="card-title" style="margin-bottom:6px">${esc(s.title)}</h3>
                <p style="margin:0;color:var(--text-muted);font-size:0.88rem">${esc(s.desc)}</p>
              </article>
            `
            ).join("")}
          </div>
        </section>

        <section class="section-block" id="benefits">
          <div class="section-header">
            <h2>Built for Every Role on the Farm</h2>
            <p>Role-aware access supports farm owners, field workers, and agricultural advisers without clutter.</p>
          </div>
          <div class="grid-3">
            <article class="card">
              <h3 class="card-title">Smallholder Farmers &amp; Managers</h3>
              <p class="card-subtitle" style="margin-bottom:10px">Clear daily status &amp; full control</p>
              <p style="margin:0;font-size:0.9rem;color:var(--text-muted)">Compare zones side-by-side, see which readings are fresh vs stale, review rainfall context, and export season summaries.</p>
            </article>
            <article class="card">
              <h3 class="card-title">Field Workers</h3>
              <p class="card-subtitle" style="margin-bottom:10px">Low-friction mobile field capture</p>
              <p style="margin:0;font-size:0.9rem;color:var(--text-muted)">Quickly enter manual soil checks, upload leaf photos during canopy walks, log manual irrigation cycles, and acknowledge alerts.</p>
            </article>
            <article class="card">
              <h3 class="card-title">Agricultural Advisers</h3>
              <p class="card-subtitle" style="margin-bottom:10px">Transparent provenance &amp; history</p>
              <p style="margin:0;font-size:0.9rem;color:var(--text-muted)">Inspect timestamped moisture curves, observation photos, and uncertainty-labelled stress assessments to guide farmers accurately.</p>
            </article>
          </div>

          <div class="notice notice-navy" style="margin-top:20px">
            ${icon("shield", 18)}
            <div>
              <strong>Transparent Prototype Safeguards:</strong> Sensor simulations and weather snapshots in demo mode are explicitly labelled
              <span class="badge badge-demo">DEMO DATA</span>. Indicative plant stress checks communicate uncertainty and overlapping causes—never claiming guaranteed diagnoses or automatic pump actuation.
            </div>
          </div>
        </section>
      </main>

      <footer class="landing-footer" id="about-project">
        <div class="landing-footer-inner">
          <div>
            <div style="font-weight:700;font-size:1rem;color:#FFFFFF;margin-bottom:4px">AgriPulse — Smart Irrigation &amp; Plant Stress Monitoring</div>
            <div>Academic Prototype for Innovation and Design Thinking (1BIDTL108)</div>
            <div style="color:#94A3B8;margin-top:4px">Department of CSE, BMS Institute of Technology and Management</div>
          </div>
          <div>
            <div style="font-weight:700;color:#FFFFFF;margin-bottom:4px">Team NULL POINTERS</div>
            <div style="color:#CBD5E1">AAKANKSHA · CHANDANA.R. · SHIVALI SHAILENDRA · HARMAAN SINGH</div>
            <div style="color:#94A3B8;margin-top:4px">Academic Prototype v1.0 · Advisory Decision Support Only</div>
          </div>
        </div>
      </footer>
    </div>
  `;

  root.querySelector("#landing-open-dash")?.addEventListener("click", () => handlers.navigate("dashboard"));
  root.querySelector("#hero-dash-btn")?.addEventListener("click", () => handlers.navigate("dashboard"));
  root.querySelector("#landing-signin-btn")?.addEventListener("click", () => handlers.navigate("auth", "login"));
  root.querySelector("#hero-signin-btn")?.addEventListener("click", () => handlers.navigate("auth", "login"));
  root.querySelector("#landing-get-started-btn")?.addEventListener("click", () => handlers.navigate("auth", "register"));
  root.querySelector("#hero-get-started-btn")?.addEventListener("click", () => handlers.navigate("auth", "register"));

  root.querySelector("#hero-demo-btn")?.addEventListener("click", async () => {
    try {
      const res = await apiRequest("/api/auth/demo", { method: "POST", body: { role: "farmer" } });
      showToast("Signed in to Demo Farmer workspace.", "success");
      await handlers.onAuthSuccess(res.token, res.user, "dashboard");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}
