// Interactive AI-Based Concept Demonstration Widget (Multilingual EN / KN / HI + Dark/Light compatible)

import { esc } from "./components.js";
import { t } from "./i18n.js";
import { icon } from "./icons.js";

const CROP_CONFIGS = [
  { id: "tomato_sandy", crop: "Tomato", soil: "Sandy Loam", low: 30, high: 65, label: { en: "Tomato · Sandy Loam", kn: "ಟೊಮ್ಯಾಟೊ · ಮರಳು ಮಿಶ್ರಿತ ಮಣ್ಣು", hi: "टमाटर · बलुई दोमट" } },
  { id: "maize_clay", crop: "Maize", soil: "Black Clay", low: 28, high: 65, label: { en: "Maize · Black Clay", kn: "ಮೆಕ್ಕೆಜೋಳ · ಕಪ್ಪು ಜೇಡಿಮಣ್ಣು", hi: "मक्का · काली चिकनी मिट्टी" } },
  { id: "ragi_red", crop: "Ragi", soil: "Red Loam", low: 25, high: 60, label: { en: "Ragi · Red Loam", kn: "ರಾಗಿ · ಕೆಂಪು ಮಣ್ಣು", hi: "रागी · लाल दोमट" } },
  { id: "groundnut_lat", crop: "Groundnut", soil: "Laterite Soil", low: 24, high: 58, label: { en: "Groundnut · Laterite Soil", kn: "ಶೇಂಗಾ · ಕೆಂಪು ಜಂಬಿಟ್ಟಿಗೆ ಮಣ್ಣು", hi: "मूंगफली · लेटराइट मिट्टी" } },
];

const LEAF_PRESETS = [
  { id: "wilting", img: "/static/images/sample-wilting-leaf.jpg", label: { en: "Wilting / Curling Leaf", kn: "ಸುರುಳಿಯಾದ / ಬಾಡಿದ ಎಲೆ", hi: "मुरझाती / मुड़ती पत्ती" } },
  { id: "chlorosis", img: "/static/images/sample-chlorosis-leaf.jpg", label: { en: "Yellowing / Chlorosis", kn: "ಹಳದಿ ಬಣ್ಣದ ಎಲೆ", hi: "पीली पड़ती पत्ती" } },
  { id: "healthy", img: "/static/images/sample-healthy-leaf.jpg", label: { en: "Healthy Green Foliage", kn: "ಆರೋಗ್ಯಕರ ಹಸಿರು ಎಲೆ", hi: "स्वस्थ हरी पत्ती" } },
];

const SCENARIO_PRESETS = [
  { id: "dry", key: "demo_preset_1", cropId: "tomato_sandy", moisture: 21, freshness: "fresh", rain: 0, leaf: "wilting" },
  { id: "stale", key: "demo_preset_2", cropId: "maize_clay", moisture: 71, freshness: "stale", rain: 14, leaf: "chlorosis" },
  { id: "healthy", key: "demo_preset_3", cropId: "ragi_red", moisture: 42, freshness: "fresh", rain: 9, leaf: "healthy" },
  { id: "offline", key: "demo_preset_4", cropId: "groundnut_lat", moisture: 31, freshness: "offline", rain: 1, leaf: "chlorosis" },
];

function localizeAnalysis(sim, lang) {
  const cropObj = CROP_CONFIGS.find((c) => c.id === sim.cropId) || CROP_CONFIGS[0];
  const m = Number(sim.moisture);
  const rain = Number(sim.rain);
  const isFresh = sim.freshness === "fresh";
  const isStale = sim.freshness === "stale";
  const isOffline = sim.freshness === "offline";

  // Stage 1: Data Quality
  let dqBadgeClass = "badge-normal";
  let dqTitle = { en: "Fresh Reading (1h old) · VALID", kn: "ತಾಜಾ ಓದು (1 ಗಂಟೆ) · ಮಾನ್ಯವಾಗಿದೆ", hi: "ताज़ा रीडिंग (1 घंटे) · मान्य" }[lang] || "VALID";
  let dqNote = {
    en: `${m}% VWC measured within ${cropObj.crop} target window (${cropObj.low}%–${cropObj.high}%).`,
    kn: `${cropObj.crop} ಗುರಿ ವ್ಯಾಪ್ತಿಯ (${cropObj.low}%–${cropObj.high}%) ಒಳಗೆ ${m}% VWC ಅಳೆಯಲಾಗಿದೆ.`,
    hi: `${cropObj.crop} लक्ष्य सीमा (${cropObj.low}%–${cropObj.high}%) के भीतर ${m}% VWC दर्ज।`,
  }[lang];

  if (isStale) {
    dqBadgeClass = "badge-warning";
    dqTitle = { en: "STALE DATA (19h old) · Do Not Rely Blindly", kn: "ಹಳೆಯ ಡೇಟಾ (19 ಗಂಟೆ) · ತಾಜಾ ಪರಿಶೀಲನೆ ಅಗತ್ಯ", hi: "पुराना डेटा (19 घंटे) · ताज़ा जांच आवश्यक" }[lang];
    dqNote = {
      en: "Reading exceeds 12h freshness window. Actual topsoil may have dried or drained since last sync.",
      kn: "12 ಗಂಟೆ ತಾಜಾತನದ ಮಿತಿಯನ್ನು ಮೀರಿದೆ. ಕೊನೆಯ ಸಿಂಕ್ ನಂತರ ಮಣ್ಣಿನ ತೇವಾಂಶ ಬದಲಾಗಿರಬಹುದು.",
      hi: "रीडिंग 12 घंटे की सीमा से पुरानी है। अंतिम सिंक के बाद मिट्टी की नमी बदल सकती है।",
    }[lang];
  } else if (isOffline) {
    dqBadgeClass = "badge-critical";
    dqTitle = { en: "SENSOR DISCONNECTED · Manual Entry Needed", kn: "ಸೆನ್ಸಾರ್ ಸಂಪರ್ಕ ಕಡಿತ · ಹಸ್ತಚಾಲಿತ ಪರಿಶೀಲನೆ ಅಗತ್ಯ", hi: "सेंसर डिस्कनेक्ट · मैन्युअल जांच ज़रूरी" }[lang];
    dqNote = {
      en: "Live probe is unreachable. AgriPulse exposes the gap transparently instead of faking readings.",
      kn: "ಸೆನ್ಸಾರ್ ತಲುಪಲು ಸಾಧ್ಯವಿಲ್ಲ. ಸುಳ್ಳು ಡೇಟಾ ತೋರಿಸದೆ ಸಂಪರ್ಕ ಕಡಿತವನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ತೋರಿಸಲಾಗಿದೆ.",
      hi: "सेंसर से संपर्क नहीं है। नकली डेटा दिखाने के बजाय सिस्टम स्पष्ट चेतावनी देता है।",
    }[lang];
  }

  // Stage 2: Indicative Visual Plant Stress
  let stressBadge = "badge-warning";
  let stressTitle;
  let stressConfScore;
  let stressExplain;
  let altCauses;

  if (sim.leaf === "wilting") {
    stressConfScore = isFresh && m < cropObj.low ? 66 : 52;
    stressTitle = {
      en: "Possible Moisture / Heat Stress Indicator (Demo Estimate)",
      kn: "ಸಂಭಾವ್ಯ ತೇವಾಂಶ / ಶಾಖದ ಒತ್ತಡ ಸೂಚನೆ (ಡೆಮೊ ಅಂದಾಜು)",
      hi: "संभावित नमी / गर्मी तनाव संकेत (डेमो अनुमान)",
    }[lang];
    stressExplain = {
      en: `Leaf curling cues combined with ${cropObj.soil} profile${isFresh && m < cropObj.low ? ` and low moisture (${m}%)` : ""} suggest early water-deficit check.`,
      kn: `ಎಲೆ ಸುರುಳಿಯಾಗುವ ಲಕ್ಷಣಗಳು ಮತ್ತು ${isFresh && m < cropObj.low ? `ಕಡಿಮೆ ತೇವಾಂಶ (${m}%)` : "ಮಣ್ಣಿನ ಸ್ಥಿತಿ"} ನೀರಿನ ಕೊರತೆಯ ಆರಂಭಿಕ ಪರೀಕ್ಷೆಯನ್ನು ಸೂಚಿಸುತ್ತವೆ.`,
      hi: `पत्तियों का मुड़ना और ${isFresh && m < cropObj.low ? `कम नमी (${m}%)` : "मिट्टी की स्थिति"} शुरुआती जल-तनाव जांच का संकेत देते हैं।`,
    }[lang];
    altCauses = {
      en: "Alternative overlapping causes: midday heat lag, sap-sucking pests (whiteflies/mites), or viral leaf curl.",
      kn: "ಪರ್ಯಾಯ ಕಾರಣಗಳು: ಮಧ್ಯಾಹ್ನದ ಬಿಸಿಲು, ರಸ ಹೀರುವ ಕೀಟಗಳು ಅಥವಾ ವೈರಲ್ ಎಲೆ ಸುರುಳಿ ರೋಗ.",
      hi: "वैकल्पिक कारण: दोपहर की गर्मी, रस चूसने वाले कीट, या वायरल लीफ कर्ल।",
    }[lang];
  } else if (sim.leaf === "chlorosis") {
    stressConfScore = 49;
    stressTitle = {
      en: "Possible Chlorosis / Foliar Stress (Uncertain Demo Signal)",
      kn: "ಸಂಭಾವ್ಯ ಹಳದಿ ಒತ್ತಡ / ಪೋಷಕಾಂಶ ಅಸಮತೋಲನ (ಅನಿಶ್ಚಿತ ಡೆಮೊ)",
      hi: "संभावित क्लोरोसिस / पत्ती तनाव (अनिश्चित डेमो संकेत)",
    }[lang];
    stressExplain = {
      en: "Yellowing leaf edges are visually non-specific. Waterlogging, nutrient deficiency, or early fungal stress look similar.",
      kn: "ಎಲೆಗಳ ಹಳದಿ ಬಣ್ಣವು ಹಲವು ಕಾರಣಗಳಿಂದ ಬರಬಹುದು—ಹೆಚ್ಚು ನೀರು, ಸಾರಜನಕ ಕೊರತೆ ಅಥವಾ ಶಿಲೀಂಧ್ರ.",
      hi: "पीलापन कई कारणों से हो सकता है—अधिक पानी, पोषक तत्वों की कमी, या शुरुआती फफूंद।",
    }[lang];
    altCauses = {
      en: "Alternative overlapping causes: Nitrogen/iron deficiency, poor root aeration, salinity, or leaf spot.",
      kn: "ಪರ್ಯಾಯ ಕಾರಣಗಳು: ಸಾರಜನಕ/ಕಬ್ಬಿಣದ ಕೊರತೆ, ನೀರು ನಿಲ್ಲುವಿಕೆ, ಲವಣಾಂಶ ಅಥವಾ ಎಲೆ ಚುಕ್ಕೆ.",
      hi: "वैकल्पिक कारण: नाइट्रोजन/आयरन की कमी, जलभराव, लवणता या लीफ स्पॉट।",
    }[lang];
  } else {
    stressBadge = "badge-normal";
    stressConfScore = 68;
    stressTitle = {
      en: "No Obvious Stress Cues Detected (Indicative Only)",
      kn: "ಗಮನಾರ್ಹ ಒತ್ತಡದ ಲಕ್ಷಣಗಳು ಕಂಡುಬಂದಿಲ್ಲ (ಸೂಚನಾತ್ಮಕ)",
      hi: "कोई स्पष्ट तनाव संकेत नहीं मिला (केवल सांकेतिक)",
    }[lang];
    stressExplain = {
      en: "Foliage appears uniformly green. Routine canopy and root-zone feel checks remain important.",
      kn: "ಎಲೆಗಳು ಸಮನಾದ ಹಸಿರು ಬಣ್ಣದಲ್ಲಿವೆ. ಆದರೂ ನಿಯಮಿತ ಕ್ಷೇತ್ರ ತಪಾಸಣೆ ಮುಂದುವರಿಸಿ.",
      hi: "पत्तियाँ सामान्य हरी दिख रही हैं। फिर भी नियमित फील्ड निरीक्षण जारी रखें।",
    }[lang];
    altCauses = {
      en: "Note: Early root stress or underside pests may not show on upper leaves yet.",
      kn: "ಗಮನಿಸಿ: ಆರಂಭಿಕ ಬೇರು ಒತ್ತಡ ಅಥವಾ ಎಲೆಯ ಕೆಳಭಾಗದ ಕೀಟಗಳು ತಕ್ಷಣ ಕಾಣಿಸದಿರಬಹುದು.",
      hi: "नोट: शुरुआती जड़ तनाव या पत्ती के नीचे के कीट तुरंत ऊपर न दिखें।",
    }[lang];
  }

  // Stage 3: Advisory Irrigation Guidance
  let guidClass = "notice-teal";
  let guidTitle;
  let guidReason;

  if (isOffline || isStale) {
    guidClass = "notice-amber";
    guidTitle = {
      en: "Hold & Inspect Manually — Incomplete / Stale Sensor Input",
      kn: "ನಿಲ್ಲಿಸಿ ಹಸ್ತಚಾಲಿತವಾಗಿ ಪರಿಶೀಲಿಸಿ — ಹಳೆಯ ಅಥವಾ ಆಫ್‌ಲೈನ್ ಡೇಟಾ",
      hi: "रुकें और मैन्युअल जांच करें — पुराना या ऑफ़लाइन डेटा",
    }[lang];
    guidReason = {
      en: "Because current soil moisture cannot be verified from a fresh sensor, do not irrigate blindly—check root depth by hand first.",
      kn: "ತಾಜಾ ಸೆನ್ಸಾರ್ ಡೇಟಾ ಇಲ್ಲದ ಕಾರಣ ಕುರುಡಾಗಿ ನೀರು ಹಾಯಿಸಬೇಡಿ—ಮೊದಲು ಕೈಯಿಂದ ಮಣ್ಣಿನ ತೇವಾಂಶ ಪರೀಕ್ಷಿಸಿ.",
      hi: "ताज़ा सेंसर डेटा न होने के कारण सीधे सिंचाई न करें—पहले हाथ से जड़ क्षेत्र की नमी जाँचें।",
    }[lang];
  } else if (m < cropObj.low && rain >= 8) {
    guidClass = "notice-amber";
    guidTitle = {
      en: "Cautious Review — Low Moisture vs Expected Rainfall",
      kn: "ಎಚ್ಚರಿಕೆಯ ಪರಿಶೀಲನೆ — ಕಡಿಮೆ ತೇವಾಂಶ ಆದರೆ ಮಳೆ ನಿರೀಕ್ಷೆ",
      hi: "सतर्क समीक्षा — कम नमी बनाम संभावित वर्षा",
    }[lang];
    guidReason = {
      en: `Moisture (${m}%) is below ${cropObj.low}%, but ${rain} mm rainfall context reduces need for a full irrigation cycle.`,
      kn: `ತೇವಾಂಶ (${m}%) ${cropObj.low}% ಗಿಂತ ಕಡಿಮೆಯಿದೆ, ಆದರೆ ${rain} mm ಮಳೆಯ ಸಂದರ್ಭದಿಂದ ಕಡಿಮೆ ನೀರು ಸಾಕಾಗಬಹುದು.`,
      hi: `नमी (${m}%) ${cropObj.low}% से कम है, पर ${rain} mm वर्षा संदर्भ के कारण हल्की सिंचाई ही पर्याप्त हो सकती है।`,
    }[lang];
  } else if (m < cropObj.low) {
    guidClass = "notice-red";
    guidTitle = {
      en: "Consider Irrigation Review (Advisory Only)",
      kn: "ನೀರಾವರಿ ಪರಿಶೀಲನೆ ಮಾಡಿ (ಸಲಹಾತ್ಮಕ ಮಾತ್ರ)",
      hi: "सिंचाई समीक्षा पर विचार करें (केवल सलाह)",
    }[lang];
    guidReason = {
      en: `Moisture (${m}%) is below ${cropObj.crop} lower threshold (${cropObj.low}%) with minimal rain (${rain} mm). Farmer decides valve timing.`,
      kn: `ತೇವಾಂಶ (${m}%) ${cropObj.crop} ಕನಿಷ್ಠ ಮಿತಿ (${cropObj.low}%) ಗಿಂತ ಕಡಿಮೆಯಿದೆ ಮತ್ತು ಮಳೆ ಕಡಿಮೆ (${rain} mm). ವಾಲ್ವ್ ನಿಯಂತ್ರಣ ರೈತರ ಕೈಯಲ್ಲಿದೆ.`,
      hi: `नमी (${m}%) ${cropObj.crop} सीमा (${cropObj.low}%) से कम है और वर्षा कम (${rain} mm) है। वॉल्व निर्णय किसान स्वयं लें।`,
    }[lang];
  } else if (m > cropObj.high) {
    guidClass = "notice-amber";
    guidTitle = {
      en: "Defer Irrigation — Elevated Soil Moisture",
      kn: "ನೀರಾವರಿ ಮುಂದೂಡಿ — ಅಧಿಕ ಮಣ್ಣಿನ ತೇವಾಂಶ",
      hi: "सिंचाई टालें — मिट्टी में अधिक नमी",
    }[lang];
    guidReason = {
      en: `Moisture (${m}%) exceeds ${cropObj.high}% upper limit in ${cropObj.soil}. Check drainage before watering.`,
      kn: `${cropObj.soil} ಮಣ್ಣಿನಲ್ಲಿ ತೇವಾಂಶ (${m}%) ${cropObj.high}% ಮೇಲ್ಮಿತಿಯನ್ನು ಮೀರಿದೆ. ನೀರು ಬಸಿದುಹೋಗುವುದನ್ನು ಪರಿಶೀಲಿಸಿ.`,
      hi: `${cropObj.soil} में नमी (${m}%) ${cropObj.high}% सीमा से ऊपर है। जल निकासी जाँचें।`,
    }[lang];
  } else {
    guidTitle = {
      en: "Hold / Monitor — Within Target Comfort Range",
      kn: "ಕಾಯ್ದು ನೋಡಿ — ಗುರಿ ತೇವಾಂಶದ ಒಳಗಿದೆ",
      hi: "निगरानी रखें — लक्ष्य सीमा के भीतर",
    }[lang];
    guidReason = {
      en: `Current reading (${m}%) lies cleanly inside ${cropObj.low}%–${cropObj.high}% with ${rain} mm rainfall context.`,
      kn: `ಪ್ರಸ್ತುತ ತೇವಾಂಶ (${m}%) ${cropObj.low}%–${cropObj.high}% ಗುರಿಯೊಳಗಿದೆ (${rain} mm ಮಳೆ ಸಂದರ್ಭ).`,
      hi: `वर्तमान नमी (${m}%) ${cropObj.low}%–${cropObj.high}% लक्ष्य सीमा के भीतर है (${rain} mm वर्षा संदर्भ)।`,
    }[lang];
  }

  return { cropObj, dqBadgeClass, dqTitle, dqNote, stressBadge, stressTitle, stressConfScore, stressExplain, altCauses, guidClass, guidTitle, guidReason };
}

export function mountAiDemoWidget(container, lang, onOpenFullDemo) {
  if (!container) return;

  const sim = {
    presetId: "dry",
    cropId: "tomato_sandy",
    moisture: 21,
    freshness: "fresh",
    rain: 0,
    leaf: "wilting",
    customImg: "",
    customName: "",
  };

  function render() {
    const out = localizeAnalysis(sim, lang);
    const activeLeafObj = LEAF_PRESETS.find((l) => l.id === sim.leaf) || LEAF_PRESETS[0];
    const activeImgSrc = sim.customImg || activeLeafObj.img;

    container.innerHTML = `
      <div class="ai-demo-shell">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px">
          <div>
            <span class="badge badge-demo" style="margin-bottom:8px">${icon("cpu", 13)} ${esc(t("demo_badge", lang))}</span>
            <h2 style="margin:0 0 6px;font-size:1.5rem;color:var(--navy)">${esc(t("demo_heading", lang))}</h2>
            <p style="margin:0;color:var(--text-muted);max-width:74ch">${esc(t("demo_sub", lang))}</p>
          </div>
          <button type="button" class="btn btn-teal btn-sm" id="demo-open-full">${esc(t("demo_cta_full", lang))}</button>
        </div>

        <div style="margin-bottom:14px">
          <div style="font-size:0.84rem;font-weight:700;color:var(--navy);margin-bottom:8px">${esc(t("demo_presets_label", lang))}</div>
          <div class="preset-strip">
            ${SCENARIO_PRESETS.map(
              (p) => `<button type="button" class="preset-btn ${sim.presetId === p.id ? "active" : ""}" data-preset="${p.id}">${esc(t(p.key, lang))}</button>`
            ).join("")}
          </div>
        </div>

        <div class="grid-2" style="align-items:start">
          <div class="card card-compact" style="background:var(--surface-subtle);display:grid;gap:14px">
            <h3 class="card-title">${esc(t("demo_inputs_title", lang))}</h3>

            <div class="field">
              <label for="demo-crop-sel">${esc(t("demo_crop_soil", lang))}</label>
              <select id="demo-crop-sel">
                ${CROP_CONFIGS.map((c) => `<option value="${c.id}" ${sim.cropId === c.id ? "selected" : ""}>${esc(c.label[lang] || c.label.en)} (${c.low}%–${c.high}%)</option>`).join("")}
              </select>
            </div>

            <div class="field">
              <label for="demo-moisture-range">${esc(t("demo_moisture_lbl", lang))}: <strong>${sim.moisture}% VWC</strong></label>
              <input id="demo-moisture-range" type="range" min="10" max="85" step="1" value="${sim.moisture}" />
              <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-light)">
                <span>10% (Dry)</span><span>Target: ${out.cropObj.low}%–${out.cropObj.high}%</span><span>85% (Wet)</span>
              </div>
            </div>

            <div class="field">
              <label for="demo-freshness-sel">${esc(t("demo_freshness_lbl", lang))}</label>
              <select id="demo-freshness-sel">
                <option value="fresh" ${sim.freshness === "fresh" ? "selected" : ""}>${esc(t("demo_fresh_opt", lang))}</option>
                <option value="stale" ${sim.freshness === "stale" ? "selected" : ""}>${esc(t("demo_stale_opt", lang))}</option>
                <option value="offline" ${sim.freshness === "offline" ? "selected" : ""}>${esc(t("demo_offline_opt", lang))}</option>
              </select>
            </div>

            <div class="field">
              <label for="demo-rain-range">${esc(t("demo_rain_lbl", lang))}: <strong>${sim.rain} mm</strong></label>
              <input id="demo-rain-range" type="range" min="0" max="25" step="1" value="${sim.rain}" />
            </div>

            <div>
              <div style="font-size:0.84rem;font-weight:600;color:var(--navy);margin-bottom:6px">${esc(t("demo_leaf_lbl", lang))}</div>
              <div class="sample-thumb-grid">
                ${LEAF_PRESETS.map(
                  (l) => `
                  <button type="button" class="sample-thumb ${!sim.customImg && sim.leaf === l.id ? "selected" : ""}" data-demo-leaf="${l.id}">
                    <img src="${l.img}" alt="${esc(l.label[lang] || l.label.en)}" />
                    <span>${esc(l.label[lang] || l.label.en)}</span>
                  </button>
                `
                ).join("")}
              </div>
              <div style="margin-top:8px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                <button type="button" class="btn btn-secondary btn-xs" id="demo-upload-trigger">${icon("upload", 13)} ${esc(t("demo_upload_btn", lang))}</button>
                <input type="file" id="demo-custom-file" accept="image/*" style="display:none" />
                ${sim.customName ? `<span class="badge badge-teal">${esc(sim.customName)}</span>` : ""}
              </div>
            </div>
          </div>

          <div class="card card-compact" style="display:grid;gap:12px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <h3 class="card-title">${esc(t("demo_out_title", lang))}</h3>
              <span class="badge badge-demo">DEMO SIMULATION</span>
            </div>

            <div class="pipeline-stage">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
                <strong style="font-size:0.84rem;color:var(--navy)">${esc(t("demo_stage_1", lang))}</strong>
                <span class="badge ${out.dqBadgeClass}">${esc(out.dqTitle)}</span>
              </div>
              <p style="margin:0;font-size:0.84rem;color:var(--text-muted)">${esc(out.dqNote)}</p>
            </div>

            <div class="pipeline-stage">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
                <strong style="font-size:0.84rem;color:var(--navy)">${esc(t("demo_stage_2", lang))}</strong>
                <span class="badge ${out.stressBadge}">${out.stressConfScore}% Indicative</span>
              </div>
              <div style="display:flex;gap:12px;align-items:flex-start">
                <img src="${esc(activeImgSrc)}" alt="Leaf preview" style="width:72px;height:72px;object-fit:cover;border-radius:8px;border:1px solid var(--border);flex-shrink:0" />
                <div style="min-width:0;flex:1">
                  <strong style="font-size:0.88rem;color:var(--navy);display:block">${esc(out.stressTitle)}</strong>
                  <div class="confidence-meter"><div class="confidence-fill" style="width:${out.stressConfScore}%"></div></div>
                  <p style="margin:4px 0;font-size:0.82rem;color:var(--text-muted)">${esc(out.stressExplain)}</p>
                  <p style="margin:0;font-size:0.78rem;color:var(--text-light)">${esc(out.altCauses)}</p>
                </div>
              </div>
            </div>

            <div class="notice ${out.guidClass}">
              <div style="width:100%">
                <div style="font-size:0.78rem;font-weight:700;text-transform:uppercase;letter-spacing:0.03em;margin-bottom:4px">${esc(t("demo_stage_3", lang))}</div>
                <strong style="font-size:0.95rem;display:block;margin-bottom:4px">${esc(out.guidTitle)}</strong>
                <p style="margin:0;font-size:0.84rem">${esc(out.guidReason)}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector("#demo-open-full")?.addEventListener("click", () => {
      if (onOpenFullDemo) onOpenFullDemo();
    });

    container.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = SCENARIO_PRESETS.find((x) => x.id === btn.getAttribute("data-preset"));
        if (!p) return;
        sim.presetId = p.id;
        sim.cropId = p.cropId;
        sim.moisture = p.moisture;
        sim.freshness = p.freshness;
        sim.rain = p.rain;
        sim.leaf = p.leaf;
        sim.customImg = "";
        sim.customName = "";
        render();
      });
    });

    container.querySelector("#demo-crop-sel")?.addEventListener("change", (e) => {
      sim.cropId = e.target.value;
      sim.presetId = "";
      render();
    });
    container.querySelector("#demo-moisture-range")?.addEventListener("input", (e) => {
      sim.moisture = Number(e.target.value);
      sim.presetId = "";
      render();
    });
    container.querySelector("#demo-freshness-sel")?.addEventListener("change", (e) => {
      sim.freshness = e.target.value;
      sim.presetId = "";
      render();
    });
    container.querySelector("#demo-rain-range")?.addEventListener("input", (e) => {
      sim.rain = Number(e.target.value);
      sim.presetId = "";
      render();
    });
    container.querySelectorAll("[data-demo-leaf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sim.leaf = btn.getAttribute("data-demo-leaf");
        sim.customImg = "";
        sim.customName = "";
        sim.presetId = "";
        render();
      });
    });

    const customInput = container.querySelector("#demo-custom-file");
    container.querySelector("#demo-upload-trigger")?.addEventListener("click", () => customInput?.click());
    customInput?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        sim.customImg = reader.result;
        sim.customName = f.name;
        const n = f.name.toLowerCase();
        sim.leaf = n.includes("yellow") || n.includes("chlor") ? "chlorosis" : n.includes("healthy") ? "healthy" : "wilting";
        render();
      };
      reader.readAsDataURL(f);
    });
  }

  render();
}
