// F. AI Plant Stress Monitoring (Upload & Preview, Indicative Demo Assessment, Uncertainty & Feedback)

import { apiRequest } from "../api.js";
import { esc, formatTime, renderAppShell, showToast } from "../components.js";
import { icon } from "../icons.js";

const SYMPTOM_CHIPS = [
  "Leaf curling",
  "Yellowing / chlorosis",
  "Wilting / drooping",
  "Brown spots / lesions",
  "Dry topsoil crust",
  "Stunted growth",
  "Blurry / unclear image",
];

export async function renderStressPage(state, handlers) {
  const user = state.user;
  const farms = state.farms || [];
  const selectedFarm = farms.find((f) => f.id === state.selectedFarmId) || farms[0] || null;
  const zones = selectedFarm?.zones || [];
  const samples = state.meta?.sample_images || [];
  const pastAssessments = state.historyCache?.assessments || [];

  if (!selectedFarm || zones.length === 0) {
    renderAppShell(
      state,
      "stress",
      "AI Plant Stress Monitoring",
      `<div class="card"><div class="empty-state"><h3>Add a Field Zone First</h3><p>Plant stress observations must be linked to a specific farm and field/zone.</p><button type="button" class="btn btn-primary" id="stress-go-farms">Go to Farms &amp; Zones</button></div></div>`,
      handlers
    ).querySelector("#stress-go-farms")?.addEventListener("click", () => handlers.navigate("farms"));
    return;
  }

  let selectedImageDataUrl = "";
  let selectedSamplePath = "";
  let selectedFilename = "";
  const chosenSymptoms = new Set();
  let latestAssessment = null;

  const contentHtml = `
    <div class="notice notice-amber">
      ${icon("alertTriangle", 18)}
      <div>
        <strong>Indicative Prototype Decision Support Only — Not a Guaranteed Diagnosis:</strong>
        Visual plant symptoms overlap across water deficit, over-watering, nutrient imbalance, pests, and disease.
        Because no live computer-vision pathology API is attached, this module runs a clearly labelled
        <span class="badge badge-demo">DEMO HEURISTIC ENGINE</span> to communicate possible stress signals and uncertainty.
      </div>
    </div>

    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Submit Plant Photo &amp; Field Symptoms</h2>
            <p class="card-subtitle">Select zone, upload a photograph (or test a sample leaf), and describe visible cues</p>
          </div>
        </div>

        <form id="stress-form" class="form-grid">
          <div class="field">
            <label for="st-zone">Field / Zone *</label>
            <select id="st-zone" name="zone_id">
              ${zones.map((z) => `<option value="${z.id}">${esc(z.name)} (${esc(z.crop)})</option>`).join("")}
            </select>
          </div>

          <div class="field">
            <label for="st-crop">Crop Information (Editable)</label>
            <input id="st-crop" name="crop" value="${esc(zones[0]?.crop || "")}" required />
          </div>

          <div class="field full">
            <label>Plant Photograph *</label>
            <div class="upload-dropzone" id="upload-dropzone" tabindex="0" role="button" aria-label="Upload plant image">
              <div style="color:var(--teal);margin-bottom:6px">${icon("upload", 24)}</div>
              <strong style="color:var(--navy);display:block">Click to choose a plant photo or drag &amp; drop here</strong>
              <span class="field-hint">Supports PNG, JPG, WEBP, GIF up to 5 MB</span>
              <input type="file" id="stress-file-input" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none" />
            </div>

            <div style="margin-top:10px">
              <div style="font-size:0.8rem;font-weight:600;color:var(--text-muted);margin-bottom:4px">Or try a realistic DEMO sample leaf photo:</div>
              <div class="sample-thumb-grid">
                ${samples
                  .map(
                    (s) => `
                  <button type="button" class="sample-thumb" data-sample-path="${esc(s.path)}" data-sample-hint="${esc(s.hint)}">
                    <img src="${esc(s.path)}" alt="${esc(s.label)}" />
                    <span>${esc(s.label)}</span>
                  </button>
                `
                  )
                  .join("")}
              </div>
            </div>
          </div>

          <div class="field full" id="preview-wrap" style="display:none">
            <label>Image Preview <span id="preview-name" style="font-weight:400;color:var(--text-light)"></span></label>
            <div class="preview-frame"><img id="preview-img" src="" alt="Uploaded plant preview" /></div>
          </div>

          <div class="field full">
            <label>Observed Visible Symptoms (Click to select)</label>
            <div class="chip-group" id="symptom-chips">
              ${SYMPTOM_CHIPS.map((c) => `<button type="button" class="chip-toggle" data-chip="${esc(c)}">${esc(c)}</button>`).join("")}
            </div>
          </div>

          <div class="field full">
            <label for="st-notes">Additional Symptom Notes (optional)</label>
            <textarea id="st-notes" name="symptoms_text" rows="2" placeholder="Describe leaf pattern, upper vs lower leaves, time of day, soil surface feel..."></textarea>
          </div>

          <div class="field full">
            <label class="checkbox-row">
              <input type="checkbox" name="save_observation" checked />
              <span>Save this check as a zone Observation in History</span>
            </label>
          </div>
          <div class="field full">
            <label class="checkbox-row">
              <input type="checkbox" name="flag_alert" />
              <span>Raise a "Possible Plant Stress" alert if stress cues are indicated</span>
            </label>
          </div>

          <div class="field full">
            <button type="submit" class="btn btn-primary" id="run-assess-btn">${icon("scan", 16)} Initiate Indicative Assessment</button>
          </div>
        </form>
      </article>

      <article class="card" id="assessment-result-card">
        <div class="empty-state" style="height:100%;align-content:center">
          <div class="icon-box icon-box-teal">${icon("scan", 24)}</div>
          <h3>Indicative Stress Result Appears Here</h3>
          <p>Upload a plant photo or pick a sample leaf on the left, add visible observations, and initiate an assessment to inspect possible indicators, uncertainty, and alternative causes.</p>
        </div>
      </article>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Recent Indicative Stress Assessments (${pastAssessments.length})</h2>
          <p class="card-subtitle">Saved assessments preserve crop context, model/demo version, uncertainty, and user corrections</p>
        </div>
      </div>
      <div id="past-assessments-slot"></div>
    </section>
  `;

  const slot = renderAppShell(state, "stress", "AI Plant Stress Monitoring", contentHtml, handlers);

  const zoneSelect = slot.querySelector("#st-zone");
  const cropInput = slot.querySelector("#st-crop");
  zoneSelect?.addEventListener("change", () => {
    const z = zones.find((item) => item.id === Number(zoneSelect.value));
    if (z) cropInput.value = z.crop;
  });

  function setPreview(src, label) {
    const wrap = slot.querySelector("#preview-wrap");
    const img = slot.querySelector("#preview-img");
    const nameEl = slot.querySelector("#preview-name");
    wrap.style.display = "block";
    img.src = src;
    nameEl.textContent = `(${label})`;
  }

  function handleFile(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast("Image exceeds 5 MB limit.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      selectedImageDataUrl = reader.result;
      selectedSamplePath = "";
      selectedFilename = file.name;
      slot.querySelectorAll(".sample-thumb").forEach((b) => b.classList.remove("selected"));
      setPreview(selectedImageDataUrl, file.name);
    };
    reader.readAsDataURL(file);
  }

  const dropzone = slot.querySelector("#upload-dropzone");
  const fileInput = slot.querySelector("#stress-file-input");
  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener("change", (e) => handleFile(e.target.files?.[0]));
  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    handleFile(e.dataTransfer?.files?.[0]);
  });

  slot.querySelectorAll(".sample-thumb").forEach((btn) => {
    btn.addEventListener("click", () => {
      slot.querySelectorAll(".sample-thumb").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      selectedSamplePath = btn.getAttribute("data-sample-path");
      selectedImageDataUrl = "";
      selectedFilename = selectedSamplePath.split("/").pop();
      setPreview(selectedSamplePath, "DEMO sample image");
      const notesEl = slot.querySelector("#st-notes");
      if (!notesEl.value.trim()) {
        notesEl.value = btn.getAttribute("data-sample-hint");
      }
    });
  });

  slot.querySelectorAll("[data-chip]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.getAttribute("data-chip");
      if (chosenSymptoms.has(val)) {
        chosenSymptoms.delete(val);
        btn.classList.remove("active");
      } else {
        chosenSymptoms.add(val);
        btn.classList.add("active");
      }
    });
  });

  function renderResultCard(a) {
    latestAssessment = a;
    const resultCard = slot.querySelector("#assessment-result-card");
    const isLow = (a.confidence_level || "").toLowerCase().includes("low") || a.confidence_score < 45;
    const isHealthy = (a.stress_label || "").includes("No Obvious");
    const badgeCls = isLow ? "badge-warning" : isHealthy ? "badge-normal" : "badge-warning";

    resultCard.innerHTML = `
      <div class="card-header">
        <div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px">
            <span class="badge badge-demo">DEMO INDICATIVE ESTIMATE</span>
            <span class="badge ${badgeCls}">${esc(a.confidence_level)} (${a.confidence_score}%)</span>
          </div>
          <h2 class="card-title" style="font-size:1.15rem">${esc(a.stress_label)}</h2>
          <p class="card-subtitle">Assessed ${esc(formatTime(a.assessed_at))} · Crop: ${esc(a.corrected_crop || a.crop)} · ${esc(a.model_version)}</p>
        </div>
      </div>

      ${
        a.image_path
          ? `<div class="preview-frame" style="margin-bottom:14px;max-height:190px"><img src="${esc(a.image_path)}" alt="Assessed plant photo" style="max-height:190px" /></div>`
          : ""
      }

      <div style="display:grid;gap:12px">
        <div style="padding:12px;border:1px solid var(--border);border-radius:8px;background:var(--surface-subtle)">
          <strong style="font-size:0.86rem;color:var(--navy)">Observed Signal Explanation</strong>
          <p style="margin:4px 0 0;font-size:0.88rem">${esc(a.explanation)}</p>
        </div>

        <div style="padding:12px;border:1px solid var(--border);border-radius:8px">
          <strong style="font-size:0.86rem;color:var(--navy)">Possible Alternative &amp; Overlapping Causes</strong>
          <p style="margin:4px 0 0;font-size:0.86rem;color:var(--text-muted)">${esc(a.alternative_causes)}</p>
        </div>

        <div class="notice notice-amber">
          <div>
            <strong>Assessment Limitations:</strong>
            <div style="font-size:0.83rem;margin-top:3px">${esc(a.limitations)}</div>
          </div>
        </div>

        <div class="notice notice-teal">
          <div>
            <strong>Recommended Next Inspection Steps:</strong>
            <div style="font-size:0.83rem;margin-top:3px">${esc(a.recommendations)}</div>
          </div>
        </div>
      </div>

      <form id="assess-feedback-form" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);display:grid;gap:10px">
        <strong style="font-size:0.86rem;color:var(--navy)">Correct Crop or Save Feedback</strong>
        <div class="form-grid">
          <div class="field">
            <label for="fb-crop">Confirm / Correct Crop</label>
            <input id="fb-crop" name="corrected_crop" value="${esc(a.corrected_crop || a.crop)}" />
          </div>
          <div class="field">
            <label for="fb-rating">Assessment Helpfulness</label>
            <select id="fb-rating" name="user_feedback">
              <option value="Helpful indicator" ${a.user_feedback === "Helpful indicator" ? "selected" : ""}>Helpful indicator</option>
              <option value="Uncertain / overlapping" ${a.user_feedback === "Uncertain / overlapping" ? "selected" : ""}>Uncertain / overlapping</option>
              <option value="Incorrect after field check" ${a.user_feedback === "Incorrect after field check" ? "selected" : ""}>Incorrect after field check</option>
            </select>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="submit" class="btn btn-secondary btn-sm">Save Feedback &amp; Observation</button>
          <button type="button" class="btn btn-warning btn-sm" id="fb-flag-stress-btn" style="background:var(--amber-100);border-color:var(--amber-border);color:var(--amber)">Save &amp; Flag Stress Alert</button>
        </div>
      </form>
    `;

    resultCard.querySelector("#assess-feedback-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await submitFeedback(false);
    });
    resultCard.querySelector("#fb-flag-stress-btn")?.addEventListener("click", async () => {
      await submitFeedback(true);
    });
  }

  async function submitFeedback(flagAlert) {
    if (!latestAssessment) return;
    const form = slot.querySelector("#assess-feedback-form");
    const fd = new FormData(form);
    try {
      const res = await apiRequest(`/api/assessments/${latestAssessment.id}/feedback`, {
        method: "POST",
        body: {
          corrected_crop: fd.get("corrected_crop"),
          user_feedback: fd.get("user_feedback"),
          save_observation: true,
          flag_alert: flagAlert,
        },
      });
      showToast(flagAlert ? "Saved to observation history and flagged stress alert." : "Feedback and observation saved.", "success");
      renderResultCard(res.assessment);
      await handlers.refresh();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function renderPastAssessments() {
    const container = slot.querySelector("#past-assessments-slot");
    if (pastAssessments.length === 0) {
      container.innerHTML = `<p style="color:var(--text-muted)">No plant stress assessments recorded for this farm yet.</p>`;
      return;
    }
    container.innerHTML = `
      <div class="grid-2">
        ${pastAssessments
          .slice(0, 6)
          .map(
            (a) => `
          <article class="card card-compact" style="background:var(--surface-subtle);display:flex;gap:12px;align-items:flex-start">
            ${a.image_path ? `<img src="${esc(a.image_path)}" alt="Plant check thumbnail" style="width:82px;height:82px;object-fit:cover;border-radius:8px;border:1px solid var(--border);flex-shrink:0" />` : ""}
            <div style="min-width:0">
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                <span class="badge badge-demo">DEMO</span>
                <span class="badge badge-neutral">${esc(a.confidence_level)}</span>
              </div>
              <strong style="font-size:0.9rem;color:var(--navy);display:block">${esc(a.stress_label)}</strong>
              <div style="font-size:0.78rem;color:var(--text-muted);margin:3px 0">${esc(a.zone_name)} · ${esc(a.corrected_crop || a.crop)} · ${esc(formatTime(a.assessed_at))}</div>
              <div style="font-size:0.8rem;color:var(--text-muted)">${esc(a.explanation)}</div>
            </div>
          </article>
        `
          )
          .join("")}
      </div>
    `;
  }

  renderPastAssessments();
  if (pastAssessments[0]) {
    renderResultCard(pastAssessments[0]);
  }

  slot.querySelector("#stress-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!selectedImageDataUrl && !selectedSamplePath) {
      showToast("Please upload a plant photograph or pick a sample leaf photo first.", "error");
      return;
    }
    const fd = new FormData(e.target);
    const notesText = String(fd.get("symptoms_text") || "").trim();
    const combinedSymptoms = [...chosenSymptoms, notesText].filter(Boolean).join("; ");

    const btn = slot.querySelector("#run-assess-btn");
    btn.disabled = true;
    btn.textContent = "Analysing image cues (Demo)...";

    try {
      const res = await apiRequest("/api/stress/assess", {
        method: "POST",
        body: {
          zone_id: fd.get("zone_id"),
          crop: fd.get("crop"),
          symptoms: combinedSymptoms,
          filename: selectedFilename,
          image_data_url: selectedImageDataUrl || undefined,
          sample_image_path: selectedSamplePath || undefined,
          save_observation: fd.get("save_observation") === "on",
          flag_alert: fd.get("flag_alert") === "on",
        },
      });
      showToast("Indicative assessment complete.", "success");
      renderResultCard(res.assessment);
      // Refresh background state silently without wiping active assessment view
      const historyRes = await apiRequest(`/api/history?farm_id=${selectedFarm.id}`);
      state.historyCache = historyRes;
      const alertsRes = await apiRequest("/api/alerts");
      state.alerts = alertsRes.alerts || [];
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.innerHTML = `${icon("scan", 16)} Initiate Indicative Assessment`;
    }
  });
}
