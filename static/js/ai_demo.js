// AI Smart Irrigation Simulator Engine (4 Virtual Zones, 5 Scenarios, 7 Controls, Gauges, Charts, Image Upload, Explainable AI, EN/KN/HI)

import { renderBarChart, renderLineChart } from "./charts.js";
import { esc } from "./components.js";
import { t } from "./i18n.js";
import { icon } from "./icons.js";

const CROPS = {
  Tomato: { low: 30, high: 65, ideal: 46, label: { en: "Tomato", kn: "ಟೊಮ್ಯಾಟೊ", hi: "टमाटर" } },
  "Ragi (Finger Millet)": { low: 25, high: 60, ideal: 42, label: { en: "Ragi (Finger Millet)", kn: "ರಾಗಿ", hi: "रागी" } },
  Maize: { low: 28, high: 65, ideal: 45, label: { en: "Maize", kn: "ಮೆಕ್ಕೆಜೋಳ", hi: "मक्का" } },
  Groundnut: { low: 24, high: 58, ideal: 40, label: { en: "Groundnut", kn: "ಶೇಂಗಾ", hi: "मूंगफली" } },
  Chilli: { low: 28, high: 62, ideal: 43, label: { en: "Chilli", kn: "ಮೆಣಸಿನಕಾಯಿ", hi: "मिर्च" } },
  Onion: { low: 30, high: 64, ideal: 44, label: { en: "Onion", kn: "ಈರುಳ್ಳಿ", hi: "प्याज़" } },
};

const SOILS = {
  "Red Loam": { en: "Red Loam", kn: "ಕೆಂಪು ಗೋಡು ಮಣ್ಣು", hi: "लाल दोमट" },
  "Sandy Loam": { en: "Sandy Loam", kn: "ಮರಳು ಮಿಶ್ರಿತ ಮಣ್ಣು", hi: "बलुई दोमट" },
  "Black Clay (Vertisol)": { en: "Black Clay (Vertisol)", kn: "ಕಪ್ಪು ಜೇಡಿಮಣ್ಣು", hi: "काली चिकनी मिट्टी" },
  "Alluvial Loam": { en: "Alluvial Loam", kn: "ಮೆಕ್ಕಲು ಮಣ್ಣು", hi: "जलोढ़ दोमट" },
  "Laterite Soil": { en: "Laterite Soil", kn: "ಕೆಂಪು ಜಂಬಿಟ್ಟಿಗೆ ಮಣ್ಣು", hi: "लेटराइट मिट्टी" },
};

const STAGES = {
  Seedling: { en: "Seedling", kn: "ಸಸಿ ಹಂತ", hi: "अंकुरण / पौध" },
  Vegetative: { en: "Vegetative", kn: "ಬೆಳವಣಿಗೆ ಹಂತ", hi: "वानस्पतिक वृद्धि" },
  Flowering: { en: "Flowering (High Sensitivity)", kn: "ಹೂ ಬಿಡುವ ಹಂತ (ಸೂಕ್ಷ್ಮ)", hi: "फूल अवस्था (संवेदनशील)" },
  "Fruiting / Grain Fill": { en: "Fruiting / Grain Fill", kn: "ಕಾಯಿ / ಕಾಳು ತುಂಬುವ ಹಂತ", hi: "फल / दाना भराव" },
  Maturity: { en: "Maturity", kn: "ಪಕ್ವತೆ ಹಂತ", hi: "परिपक्वता" },
};

const VIRTUAL_ZONES = [
  {
    id: "zoneA",
    name: { en: "Zone A — Healthy Soil", kn: "ವಲಯ A — ಆರೋಗ್ಯಕರ ಮಣ್ಣು", hi: "ज़ोन A — स्वस्थ मिट्टी" },
    crop: "Ragi (Finger Millet)",
    soil: "Red Loam",
    stage: "Vegetative",
    moisture: 43,
    temp: 27,
    humidity: 62,
    rain: 4,
    sensor: "live",
    scenario: "s1",
    leaf: "healthy",
  },
  {
    id: "zoneB",
    name: { en: "Zone B — Low Moisture", kn: "ವಲಯ B — ಕಡಿಮೆ ತೇವಾಂಶ", hi: "ज़ोन B — कम नमी" },
    crop: "Tomato",
    soil: "Sandy Loam",
    stage: "Flowering",
    moisture: 16,
    temp: 35,
    humidity: 32,
    rain: 0,
    sensor: "live",
    scenario: "s2",
    leaf: "wilting",
  },
  {
    id: "zoneC",
    name: { en: "Zone C — Excess Moisture", kn: "ವಲಯ C — ಅಧಿಕ ತೇವಾಂಶ", hi: "ज़ोन C — अधिक नमी" },
    crop: "Maize",
    soil: "Black Clay (Vertisol)",
    stage: "Vegetative",
    moisture: 78,
    temp: 24,
    humidity: 84,
    rain: 22,
    sensor: "live",
    scenario: "s3",
    leaf: "chlorosis",
  },
  {
    id: "zoneD",
    name: { en: "Zone D — Heat Stress", kn: "ವಲಯ D — ಶಾಖದ ಒತ್ತಡ", hi: "ज़ोन D — गर्मी तनाव" },
    crop: "Groundnut",
    soil: "Laterite Soil",
    stage: "Flowering",
    moisture: 29,
    temp: 39,
    humidity: 24,
    rain: 0,
    sensor: "live",
    scenario: "s4",
    leaf: "wilting",
  },
];

const SCENARIOS = [
  { id: "s1", key: "sim_scen_1", zoneId: "zoneA", crop: "Ragi (Finger Millet)", soil: "Red Loam", stage: "Vegetative", moisture: 43, temp: 27, humidity: 62, rain: 4, sensor: "live", leaf: "healthy" },
  { id: "s2", key: "sim_scen_2", zoneId: "zoneB", crop: "Tomato", soil: "Sandy Loam", stage: "Flowering", moisture: 16, temp: 35, humidity: 32, rain: 0, sensor: "live", leaf: "wilting" },
  { id: "s3", key: "sim_scen_3", zoneId: "zoneC", crop: "Maize", soil: "Black Clay (Vertisol)", stage: "Vegetative", moisture: 78, temp: 24, humidity: 84, rain: 22, sensor: "live", leaf: "chlorosis" },
  { id: "s4", key: "sim_scen_4", zoneId: "zoneD", crop: "Groundnut", soil: "Laterite Soil", stage: "Flowering", moisture: 29, temp: 39, humidity: 24, rain: 0, sensor: "live", leaf: "wilting" },
  { id: "s5", key: "sim_scen_5", zoneId: "zoneB", crop: "Tomato", soil: "Sandy Loam", stage: "Fruiting / Grain Fill", moisture: 18, temp: 40, humidity: 22, rain: 0, sensor: "live", leaf: "wilting" },
];

const LEAF_SAMPLES = [
  { id: "healthy", img: "/static/images/sample-healthy-leaf.jpg", label: { en: "Healthy Green Leaf (DEMO)", kn: "ಆರೋಗ್ಯಕರ ಎಲೆ (DEMO)", hi: "स्वस्थ हरी पत्ती (DEMO)" } },
  { id: "wilting", img: "/static/images/sample-wilting-leaf.jpg", label: { en: "Wilting / Curling Leaf (DEMO)", kn: "ಬಾಡಿದ / ಸುರುಳಿ ಎಲೆ (DEMO)", hi: "मुरझाती पत्ती (DEMO)" } },
  { id: "chlorosis", img: "/static/images/sample-chlorosis-leaf.jpg", label: { en: "Yellowing Leaf (DEMO)", kn: "ಹಳದಿ ಎಲೆ (DEMO)", hi: "पीली पत्ती (DEMO)" } },
];

function evaluateSimulation(sim, lang) {
  const prof = CROPS[sim.crop] || CROPS.Tomato;
  const m = Number(sim.moisture);
  const temp = Number(sim.temp);
  const rh = Number(sim.humidity);
  const rain = Number(sim.rain);
  const sensitiveStage = sim.stage === "Flowering" || sim.stage === "Fruiting / Grain Fill";
  const fastDrainSoil = sim.soil === "Sandy Loam" || sim.soil === "Laterite Soil";
  const slowDrainSoil = sim.soil === "Black Clay (Vertisol)";

  const cropName = prof.label[lang] || prof.label.en;
  const soilName = SOILS[sim.soil]?.[lang] || sim.soil;
  const stageName = STAGES[sim.stage]?.[lang] || sim.stage;

  // Missing / Stale condition
  if (sim.sensor !== "live") {
    const isStale = sim.sensor === "stale";
    return {
      prof,
      recKey: isStale ? "sim_rec_attention" : "sim_rec_insufficient",
      badgeClass: isStale ? "badge-warning" : "badge-critical",
      noticeClass: "notice-amber",
      confidence: isStale ? 38 : 20,
      confidenceText: {
        en: isStale ? "Low Confidence (Stale reading 19h old)" : "Insufficient Data (Sensor disconnected)",
        kn: isStale ? "ಕಡಿಮೆ ವಿಶ್ವಾಸ (19 ಗಂಟೆ ಹಳೆಯ ಡೇಟಾ)" : "ಅಪೂರ್ಣ ಡೇಟಾ (ಸೆನ್ಸಾರ್ ಸಂಪರ್ಕ ಕಡಿತ)",
        hi: isStale ? "कम विश्वास (19 घंटे पुराना डेटा)" : "अपर्याप्त डेटा (सेंसर डिस्कनेक्ट)",
      }[lang],
      fieldCond: {
        en: isStale ? `Last recorded moisture (${m}%) is outdated for ${cropName}.` : `No current soil moisture reading available for ${cropName}.`,
        kn: isStale ? `${cropName} ಬೆಳೆಗೆ ದಾಖಲಾದ ಕೊನೆಯ ತೇವಾಂಶ (${m}%) ಹಳೆಯದಾಗಿದೆ.` : `${cropName} ಬೆಳೆಗೆ ಪ್ರಸ್ತುತ ಮಣ್ಣಿನ ತೇವಾಂಶ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ.`,
        hi: isStale ? `${cropName} की अंतिम नमी (${m}%) पुरानी हो चुकी है।` : `${cropName} के लिए वर्तमान मिट्टी की नमी उपलब्ध नहीं है।`,
      }[lang],
      stressIndicators: {
        en: "Cannot verify live root-zone water stress without a fresh field check.",
        kn: "ತಾಜಾ ಕ್ಷೇತ್ರ ತಪಾಸಣೆಯಿಲ್ಲದೆ ನೀರಿನ ಒತ್ತಡವನ್ನು ಖಚಿತಪಡಿಸಲಾಗುವುದಿಲ್ಲ.",
        hi: "ताज़ा फील्ड जांच के बिना जड़-क्षेत्र जल तनाव की पुष्टि नहीं की जा सकती।",
      }[lang],
      factors: [
        isStale
          ? { en: "Latest reading exceeds the 12-hour freshness window.", kn: "ಕೊನೆಯ ಓದು 12 ಗಂಟೆಗಳ ತಾಜಾತನ ಮಿತಿಯನ್ನು ಮೀರಿದೆ.", hi: "अंतिम रीडिंग 12 घंटे की सीमा से पुरानी है।" }[lang]
          : { en: "Sensor feed is offline or unavailable.", kn: "ಸೆನ್ಸಾರ್ ಸಂಪರ್ಕ ಕಡಿತಗೊಂಡಿದೆ.", hi: "सेंसर फ़ीड ऑफ़लाइन या अनुपलब्ध है।" }[lang],
        { en: `Weather context shows ${temp}°C, ${rh}% RH, ${rain} mm rainfall.`, kn: `ಹವಾಮಾನ: ${temp}°C, ${rh}% ಆರ್ದ್ರತೆ, ${rain} mm ಮಳೆ.`, hi: `मौसम: ${temp}°C, ${rh}% आर्द्रता, ${rain} mm वर्षा।` }[lang],
      ],
      irrigationAssess: {
        en: "Manual root-zone soil verification required before opening valves.",
        kn: "ವಾಲ್ವ್ ತೆರೆಯುವ ಮೊದಲು ಕೈಯಿಂದ ಮಣ್ಣಿನ ತೇವಾಂಶ ಪರಿಶೀಲನೆ ಅಗತ್ಯ.",
        hi: "वॉल्व खोलने से पहले हाथ से मिट्टी की नमी जाँचना आवश्यक है।",
      }[lang],
      suggestedAction: {
        en: "Inspect the field manually at 10–15 cm depth and enter a manual soil reading.",
        kn: "10–15 ಸೆಂ.ಮೀ ಆಳದಲ್ಲಿ ಮಣ್ಣನ್ನು ಕೈಯಿಂದ ಪರೀಕ್ಷಿಸಿ ಮತ್ತು ಹಸ್ತಚಾಲಿತ ಓದು ದಾಖಲಿಸಿ.",
        hi: "10–15 सेमी गहराई पर हाथ से मिट्टी की जाँच करें और मैन्युअल रीडिंग दर्ज करें।",
      }[lang],
      whyExplanation: {
        en: `The selected demonstration zone has ${isStale ? "stale" : "disconnected"} moisture data. Rather than guessing, AgriPulse lowers confidence and recommends a manual field check before making any irrigation decision.`,
        kn: `ಆಯ್ಕೆಮಾಡಿದ ವಲಯದಲ್ಲಿ ${isStale ? "ಹಳೆಯ" : "ಸಂಪರ್ಕ ಕಡಿತಗೊಂಡ"} ಡೇಟಾ ಇದೆ. ಊಹೆಯ ಮೇಲೆ ಸಲಹೆ ನೀಡದೆ, ನೀರಾವರಿ ನಿರ್ಧಾರಕ್ಕೂ ಮುನ್ನ ಹಸ್ತಚಾಲಿತ ಪರಿಶೀಲನೆ ಮಾಡಲು ಸೂಚಿಸಲಾಗಿದೆ.`,
        hi: `चुने गए ज़ोन में ${isStale ? "पुराना" : "ऑफ़लाइन"} डेटा है। अनुमान लगाने के बजाय AgriPulse विश्वास स्तर कम करता है और सिंचाई से पहले मैन्युअल जांच की सलाह देता है।`,
      }[lang],
      limitations: {
        en: "DEMO SIMULATION: Simulated data gaps shown to illustrate honest uncertainty handling.",
        kn: "ಡೆಮೊ ಸಿಮ್ಯುಲೇಶನ್: ಡೇಟಾ ಕೊರತೆ ಇದ್ದಾಗ ಪಾರದರ್ಶಕ ಎಚ್ಚರಿಕೆ ತೋರಿಸುವ ಪ್ರದರ್ಶನ.",
        hi: "डेमो सिम्युलेशन: डेटा कमी होने पर पारदर्शी चेतावनी दिखाने का प्रदर्शन।",
      }[lang],
      alerts: [
        {
          sev: isStale ? "warning" : "critical",
          msg: isStale
            ? { en: "Stale Reading Warning (19h old)", kn: "ಹಳೆಯ ಡೇಟಾ ಎಚ್ಚರಿಕೆ (19 ಗಂಟೆ)", hi: "पुराना डेटा चेतावनी (19 घंटे)" }[lang]
            : { en: "Sensor Disconnection Alert", kn: "ಸೆನ್ಸಾರ್ ಸಂಪರ್ಕ ಕಡಿತ ಎಚ್ಚರಿಕೆ", hi: "सेंसर डिस्कनेक्ट चेतावनी" }[lang],
        },
      ],
    };
  }

  const lowWater = m < prof.low;
  const highWater = m > prof.high;
  const highHeat = temp >= 34 && rh <= 38;
  const combinedStress = lowWater && highHeat;
  const alerts = [];
  const factors = [];

  if (lowWater) {
    factors.push({ en: `Soil moisture (${m}%) is below ${cropName} lower reference (${prof.low}%).`, kn: `ಮಣ್ಣಿನ ತೇವಾಂಶ (${m}%) ${cropName} ಕನಿಷ್ಠ ಮಿತಿ (${prof.low}%) ಗಿಂತ ಕಡಿಮೆಯಿದೆ.`, hi: `मिट्टी की नमी (${m}%) ${cropName} सीमा (${prof.low}%) से कम है।` }[lang]);
    alerts.push({ sev: "critical", msg: { en: `Low Soil Moisture (${m}%)`, kn: `ಕಡಿಮೆ ಮಣ್ಣಿನ ತೇವಾಂಶ (${m}%)`, hi: `कम मिट्टी की नमी (${m}%)` }[lang] });
  } else if (highWater) {
    factors.push({ en: `Soil moisture (${m}%) exceeds ${cropName} upper threshold (${prof.high}%).`, kn: `ಮಣ್ಣಿನ ತೇವಾಂಶ (${m}%) ${cropName} ಮೇಲ್ಮಿತಿ (${prof.high}%) ಮೀರಿದೆ.`, hi: `मिट्टी की नमी (${m}%) ${cropName} ऊपरी सीमा (${prof.high}%) से अधिक है।` }[lang]);
    alerts.push({ sev: "warning", msg: { en: `Excess Soil Moisture (${m}%)`, kn: `ಅಧಿಕ ಮಣ್ಣಿನ ತೇವಾಂಶ (${m}%)`, hi: `अधिक मिट्टी की नमी (${m}%)` }[lang] });
  } else {
    factors.push({ en: `Soil moisture (${m}%) is inside ${cropName} comfort band (${prof.low}%–${prof.high}%).`, kn: `ಮಣ್ಣಿನ ತೇವಾಂಶ (${m}%) ${cropName} ಗುರಿ ವ್ಯಾಪ್ತಿಯಲ್ಲಿದೆ (${prof.low}%–${prof.high}%).`, hi: `मिट्टी की नमी (${m}%) ${cropName} सीमा (${prof.low}%–${prof.high}%) के भीतर है।` }[lang]);
  }

  if (highHeat) {
    factors.push({ en: `High temperature (${temp}°C) and low humidity (${rh}%) elevate crop evapotranspiration.`, kn: `ಹೆಚ್ಚಿನ ತಾಪಮಾನ (${temp}°C) ಮತ್ತು ಕಡಿಮೆ ಆರ್ದ್ರತೆ (${rh}%) ನೀರಿನ ಆವಿಯಾಗುವಿಕೆಯನ್ನು ಹೆಚ್ಚಿಸುತ್ತವೆ.`, hi: `उच्च तापमान (${temp}°C) और कम आर्द्रता (${rh}%) वाष्पोत्सर्जन बढ़ाते हैं।` }[lang]);
    alerts.push({ sev: "warning", msg: { en: `High Heat / Low Humidity (${temp}°C, ${rh}% RH)`, kn: `ಅಧಿಕ ಬಿಸಿಲು / ಕಡಿಮೆ ಆರ್ದ್ರತೆ (${temp}°C)`, hi: `अधिक गर्मी / कम आर्द्रता (${temp}°C)` }[lang] });
  }
  if (rain > 0) {
    factors.push({ en: `Recent rainfall (${rain} mm) adds surface moisture context.`, kn: `ಇತ್ತೀಚಿನ ಮಳೆ (${rain} mm) ಮೇಲ್ಮೈ ತೇವಾಂಶವನ್ನು ಹೆಚ್ಚಿಸುತ್ತದೆ.`, hi: `हालिया वर्षा (${rain} mm) ऊपरी नमी को प्रभावित करती है।` }[lang]);
  }
  if (fastDrainSoil) {
    factors.push({ en: `${soilName} drains rapidly and dries faster during warm spells.`, kn: `${soilName} ಬೇಗ ನೀರು ಬಸಿಯುತ್ತದೆ ಮತ್ತು ಬಿಸಿಲಿನಲ್ಲಿ ಬೇಗ ಒಣಗುತ್ತದೆ.`, hi: `${soilName} तेजी से सूखती है और पानी कम रोकती है।` }[lang]);
  } else if (slowDrainSoil && highWater) {
    factors.push({ en: `${soilName} retains water slowly, raising waterlogging risk.`, kn: `${soilName} ಹೆಚ್ಚು ನೀರು ಹಿಡಿದಿಟ್ಟುಕೊಳ್ಳುವುದರಿಂದ ನೀರು ನಿಲ್ಲುವ ಅಪಾಯವಿದೆ.`, hi: `${soilName} में पानी धीरे निकलता है जिससे जलभराव का जोखिम बढ़ता है।` }[lang]);
  }
  if (sensitiveStage) {
    factors.push({ en: `${stageName} stage increases sensitivity to moisture swings.`, kn: `${stageName} ಹಂತದಲ್ಲಿ ಬೆಳೆ ತೇವಾಂಶ ಬದಲಾವಣೆಗೆ ಹೆಚ್ಚು ಸೂಕ್ಷ್ಮವಾಗಿರುತ್ತದೆ.`, hi: `${stageName} अवस्था में फसल नमी के बदलाव के प्रति अधिक संवेदनशील होती है।` }[lang]);
  }

  let recKey = "sim_rec_healthy";
  let badgeClass = "badge-normal";
  let noticeClass = "notice-teal";
  let confidence = 72;
  let fieldCond;
  let stressIndicators;
  let irrigationAssess;
  let suggestedAction;
  let whyExplanation;

  if (combinedStress) {
    recKey = "sim_rec_water_stress";
    badgeClass = "badge-critical";
    noticeClass = "notice-red";
    confidence = 61; // More cautious due to overlapping heat + water stress
    fieldCond = {
      en: `Combined low moisture (${m}%) and heat load (${temp}°C) in ${cropName}.`,
      kn: `${cropName} ಬೆಳೆಯಲ್ಲಿ ಕಡಿಮೆ ತೇವಾಂಶ (${m}%) ಮತ್ತು ಅಧಿಕ ಶಾಖ (${temp}°C) ಒಟ್ಟಿಗೆ ಕಂಡುಬಂದಿದೆ.`,
      hi: `${cropName} में कम नमी (${m}%) और उच्च तापमान (${temp}°C) दोनों मौजूद हैं।`,
    }[lang];
    stressIndicators = {
      en: "Possible overlapping water-deficit and heat stress (wilting/curling risk).",
      kn: "ನೀರಿನ ಒತ್ತಡ ಮತ್ತು ಶಾಖದ ಒತ್ತಡದ ಸಂಯುಕ್ತ ಲಕ್ಷಣಗಳ ಸಾಧ್ಯತೆ.",
      hi: "जल तनाव और गर्मी तनाव के मिले-जुले लक्षण संभव हैं।",
    }[lang];
    irrigationAssess = {
      en: "Root-zone replenishment may be needed, best timed during cooler morning/evening hours.",
      kn: "ತಂಪಾದ ಬೆಳಿಗ್ಗೆ ಅಥವಾ ಸಂಜೆ ಸಮಯದಲ್ಲಿ ನೀರಾವರಿ ಅಗತ್ಯವನ್ನು ಪರಿಶೀಲಿಸುವುದು ಸೂಕ್ತ.",
      hi: "ठंडे सुबह या शाम के समय जड़-क्षेत्र की सिंचाई पर विचार करना उपयोगी हो सकता है।",
    }[lang];
    suggestedAction = {
      en: "Inspect soil at root depth, check leaves in early morning, and decide irrigation cycle cautiously.",
      kn: "ಬೇರು ಮಟ್ಟದಲ್ಲಿ ಮಣ್ಣನ್ನು ಪರೀಕ್ಷಿಸಿ, ಬೆಳಿಗ್ಗೆ ಎಲೆಗಳನ್ನು ನೋಡಿ ಮತ್ತು ಎಚ್ಚರಿಕೆಯಿಂದ ನೀರಾವರಿ ನಿರ್ಧರಿಸಿ.",
      hi: "जड़ गहराई पर मिट्टी जाँचें, सुबह पत्तियाँ देखें और सतर्कता से सिंचाई निर्णय लें।",
    }[lang];
    whyExplanation = {
      en: `The selected zone shows potentially low soil moisture (${m}%) combined with elevated temperature (${temp}°C) and low humidity (${rh}%). Because heat stress and water stress show overlapping symptoms during ${stageName}, AgriPulse lowers certainty and advises manual root-zone confirmation before irrigating.`,
      kn: `ಆಯ್ಕೆಮಾಡಿದ ವಲಯದಲ್ಲಿ ಕಡಿಮೆ ಮಣ್ಣಿನ ತೇವಾಂಶ (${m}%) ಜೊತೆಗೆ ಹೆಚ್ಚಿನ ತಾಪಮಾನ (${temp}°C) ಮತ್ತು ಕಡಿಮೆ ಆರ್ದ್ರತೆ (${rh}%) ಇದೆ. ಶಾಖ ಮತ್ತು ನೀರಿನ ಒತ್ತಡದ ಲಕ್ಷಣಗಳು ಒಂದೇ ರೀತಿ ಕಾಣುವುದರಿಂದ, ನೀರಾವರಿಗೂ ಮುನ್ನ ಬೇರು ಮಟ್ಟದ ತಪಾಸಣೆಗೆ ಸಲಹೆ ನೀಡಲಾಗಿದೆ.`,
      hi: `चुने गए ज़ोन में कम नमी (${m}%) के साथ उच्च तापमान (${temp}°C) और कम आर्द्रता (${rh}%) है। गर्मी और जल तनाव के लक्षण आपस में मिलते हैं, इसलिए सिंचाई से पहले जड़-क्षेत्र की पुष्टि की सलाह दी गई है।`,
    }[lang];
  } else if (lowWater) {
    recKey = "sim_rec_water_stress";
    badgeClass = "badge-critical";
    noticeClass = "notice-red";
    confidence = 70;
    fieldCond = {
      en: `Potential water stress — soil moisture (${m}%) is below target for ${cropName}.`,
      kn: `ಸಂಭಾವ್ಯ ನೀರಿನ ಒತ್ತಡ — ${cropName} ಬೆಳೆಗೆ ಮಣ್ಣಿನ ತೇವಾಂಶ (${m}%) ಕಡಿಮೆಯಾಗಿದೆ.`,
      hi: `संभावित जल तनाव — ${cropName} के लिए मिट्टी की नमी (${m}%) लक्ष्य से कम है।`,
    }[lang];
    stressIndicators = {
      en: "Possible early moisture deficit stress if dry conditions persist.",
      kn: "ಒಣ ಸ್ಥಿತಿ ಮುಂದುವರಿದರೆ ಆರಂಭಿಕ ನೀರಿನ ಒತ್ತಡದ ಸಾಧ್ಯತೆ.",
      hi: "सूखी स्थिति बने रहने पर शुरुआती जल तनाव के संकेत संभव।",
    }[lang];
    irrigationAssess = {
      en: rain >= 8 ? `Low moisture vs ${rain} mm rain context — evaluate a reduced cycle.` : "Evaluate irrigation timing based on soil feel and upcoming weather.",
      kn: rain >= 8 ? `ಕಡಿಮೆ ತೇವಾಂಶ ಆದರೆ ${rain} mm ಮಳೆ ಇದೆ — ಕಡಿಮೆ ನೀರು ಪರಿಶೀಲಿಸಿ.` : "ಮಣ್ಣಿನ ಸ್ಪರ್ಶ ಮತ್ತು ಹವಾಮಾನ ನೋಡಿ ನೀರಾವರಿ ಸಮಯ ನಿರ್ಧರಿಸಿ.",
      hi: rain >= 8 ? `कम नमी पर ${rain} mm वर्षा संदर्भ — हल्की सिंचाई का मूल्यांकन करें।` : "मिट्टी की जाँच और मौसम देखकर सिंचाई तय करें।",
    }[lang];
    suggestedAction = {
      en: "Inspect the root zone and evaluate whether irrigation is required.",
      kn: "ಬೇರು ವಲಯವನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ನೀರಾವರಿ ಅಗತ್ಯವಿದೆಯೇ ಎಂದು ಮೌಲ್ಯಮಾಪನ ಮಾಡಿ.",
      hi: "जड़ क्षेत्र का निरीक्षण करें और तय करें कि सिंचाई की आवश्यकता है या नहीं।",
    }[lang];
    whyExplanation = {
      en: `Soil moisture (${m}%) fell below the illustrative threshold (${prof.low}%) for ${cropName} in ${soilName}, with ${rain} mm recent rainfall. However, actual crop water demand depends on soil properties, growth stage (${stageName}), and local conditions.`,
      kn: `${soilName} ಮಣ್ಣಿನಲ್ಲಿರುವ ${cropName} ಬೆಳೆಗೆ ತೇವಾಂಶ (${m}%) ಕನಿಷ್ಠ ಮಿತಿ (${prof.low}%) ಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ (ಮಳೆ: ${rain} mm). ಆದರೂ ನಿಜವಾದ ನೀರಿನ ಅಗತ್ಯ ಬೆಳೆ ಹಂತ (${stageName}) ಮತ್ತು ಕ್ಷೇತ್ರ ಪರಿಸ್ಥಿತಿಯ ಮೇಲೆ ಅವಲಂಬಿತವಾಗಿದೆ.`,
      hi: `${soilName} में ${cropName} की नमी (${m}%) सीमा (${prof.low}%) से नीचे है (वर्षा: ${rain} mm)। फिर भी वास्तविक आवश्यकता मिट्टी, विकास चरण (${stageName}) और स्थानीय स्थिति पर निर्भर करती है।`,
    }[lang];
  } else if (highWater) {
    recKey = "sim_rec_excess";
    badgeClass = "badge-warning";
    noticeClass = "notice-amber";
    confidence = 71;
    fieldCond = {
      en: `Excess soil moisture (${m}%) — possible drainage or waterlogging concern.`,
      kn: `ಅಧಿಕ ಮಣ್ಣಿನ ತೇವಾಂಶ (${m}%) — ನೀರು ನಿಲ್ಲುವಿಕೆ ಅಥವಾ ಬಸಿಯುವಿಕೆ ಸಮಸ್ಯೆ ಸಾಧ್ಯತೆ.`,
      hi: `अधिक मिट्टी की नमी (${m}%) — जलभराव या जल निकासी की समस्या संभव।`,
    }[lang];
    stressIndicators = {
      en: "Potential root oxygen limitation or yellowing if saturated soil persists.",
      kn: "ಅಧಿಕ ನೀರಿನಿಂದ ಬೇರುಗಳಿಗೆ ಗಾಳಿ ಕೊರತೆ ಅಥವಾ ಎಲೆ ಹಳದಿಯಾಗುವ ಸಾಧ್ಯತೆ.",
      hi: "अधिक पानी से जड़ों में ऑक्सीजन की कमी या पत्तियाँ पीली पड़ने का जोखिम।",
    }[lang];
    irrigationAssess = {
      en: "Avoid unnecessary watering and check field drainage channels.",
      kn: "ಅನಗತ್ಯ ನೀರಾವರಿ ತಪ್ಪಿಸಿ ಮತ್ತು ಹೊಲದ ನೀರು ಬಸಿದುಹೋಗುವ ದಾರಿ ಪರಿಶೀಲಿಸಿ.",
      hi: "अनावश्यक सिंचाई से बचें और खेत की जल निकासी जाँचें।",
    }[lang];
    suggestedAction = {
      en: "Pause manual irrigation, check for standing water, and monitor topsoil drying.",
      kn: "ನೀರಾವರಿ ನಿಲ್ಲಿಸಿ, ನೀರು ನಿಂತಿದೆಯೇ ನೋಡಿ ಮತ್ತು ಮಣ್ಣು ಒಣಗುವುದನ್ನು ಗಮನಿಸಿ.",
      hi: "सिंचाई रोकें, जलभराव की जाँच करें और मिट्टी सूखने तक निगरानी रखें।",
    }[lang];
    whyExplanation = {
      en: `Moisture (${m}%) exceeds the upper reference (${prof.high}%) alongside ${rain} mm rainfall in ${soilName}. Stopping irrigation prevents water wastage and reduces root stress.`,
      kn: `${soilName} ಮಣ್ಣಿನಲ್ಲಿ ತೇವಾಂಶ (${m}%) ಮೇಲ್ಮಿತಿ (${prof.high}%) ಮೀರಿದೆ (ಮಳೆ: ${rain} mm). ಈಗ ನೀರು ನಿಲ್ಲಿಸುವುದರಿಂದ ನೀರು ಉಳಿಯುತ್ತದೆ ಮತ್ತು ಬೇರುಗಳಿಗೆ ಹಾನಿಯಾಗುವುದಿಲ್ಲ.`,
      hi: `${soilName} में नमी (${m}%) ऊपरी सीमा (${prof.high}%) से अधिक है (वर्षा: ${rain} mm)। सिंचाई रोकने से पानी की बर्बादी और जड़ तनाव से बचाव होता है।`,
    }[lang];
  } else if (highHeat) {
    recKey = "sim_rec_attention";
    badgeClass = "badge-warning";
    noticeClass = "notice-amber";
    confidence = 60;
    fieldCond = {
      en: `Elevated temperature (${temp}°C) and dry air (${rh}% RH) with adequate moisture (${m}%).`,
      kn: `ಅಧಿಕ ತಾಪಮಾನ (${temp}°C) ಮತ್ತು ಒಣ ಗಾಳಿ (${rh}% RH), ಆದರೆ ತೇವಾಂಶ (${m}%) ಸರಿಯಾಗಿದೆ.`,
      hi: `उच्च तापमान (${temp}°C) और शुष्क हवा (${rh}% RH), जबकि नमी (${m}%) पर्याप्त है।`,
    }[lang];
    stressIndicators = {
      en: "Possible midday heat-related wilting even while soil moisture appears in range.",
      kn: "ಮಣ್ಣಿನ ತೇವಾಂಶ ಸರಿಯಾಗಿದ್ದರೂ ಮಧ್ಯಾಹ್ನದ ಬಿಸಿಲಿನಿಂದ ಎಲೆ ಬಾಡುವ ಸಾಧ್ಯತೆ.",
      hi: "नमी ठीक होने पर भी दोपहर की गर्मी से अस्थायी मुरझाहट संभव।",
    }[lang];
    irrigationAssess = {
      en: "Moisture is currently adequate — avoid over-watering purely for midday leaf droop.",
      kn: "ತೇವಾಂಶ ಸದ್ಯಕ್ಕೆ ಸಮರ್ಪಕವಾಗಿದೆ — ಮಧ್ಯಾಹ್ನ ಎಲೆ ಬಾಡಿದ ಮಾತ್ರಕ್ಕೆ ಹೆಚ್ಚು ನೀರು ಹಾಯಿಸಬೇಡಿ.",
      hi: "नमी अभी पर्याप्त है — केवल दोपहर के मुरझाने पर अतिरिक्त पानी न दें।",
    }[lang];
    suggestedAction = {
      en: "Re-check leaf recovery in evening/early morning and inspect mulching/shade.",
      kn: "ಸಂಜೆ ಅಥವಾ ಬೆಳಿಗ್ಗೆ ಎಲೆಗಳು ಚೇತರಿಸಿಕೊಳ್ಳುತ್ತವೆಯೇ ನೋಡಿ ಮತ್ತು ಹೊದಿಕೆ (mulching) ಪರಿಶೀಲಿಸಿ.",
      hi: "शाम या सुबह पत्तियों की स्थिति दोबारा जाँचें और मल्चिंग पर ध्यान दें।",
    }[lang];
    whyExplanation = {
      en: `Even though root-zone moisture (${m}%) is inside ${prof.low}%–${prof.high}%, high air temperature (${temp}°C) and low humidity (${rh}%) can cause temporary transpiration stress. Waiting until cooler hours avoids unnecessary waterlogging.`,
      kn: `ಮಣ್ಣಿನ ತೇವಾಂಶ (${m}%) ${prof.low}%–${prof.high}% ಒಳಗಿದ್ದರೂ, ${temp}°C ಬಿಸಿಲು ಮತ್ತು ${rh}% ಕಡಿಮೆ ಆರ್ದ್ರತೆಯಿಂದ ತಾತ್ಕಾಲಿಕ ಶಾಖದ ಒತ್ತಡ ಕಾಣಿಸಬಹುದು.`,
      hi: `हालाँकि मिट्टी की नमी (${m}%) ${prof.low}%–${prof.high}% के भीतर है, फिर भी ${temp}°C तापमान और ${rh}% आर्द्रता के कारण गर्मी से अस्थायी तनाव हो सकता है।`,
    }[lang];
  } else {
    fieldCond = {
      en: `Healthy balanced demonstration conditions for ${cropName} (${m}% VWC, ${temp}°C).`,
      kn: `${cropName} ಬೆಳೆಗೆ ಆರೋಗ್ಯಕರ ಮತ್ತು ಸಮತೋಲಿತ ಪರಿಸ್ಥಿತಿ (${m}% VWC, ${temp}°C).`,
      hi: `${cropName} के लिए स्वस्थ और संतुलित स्थिति (${m}% VWC, ${temp}°C)।`,
    }[lang];
    stressIndicators = {
      en: "No immediate water or heat stress signals indicated by environmental inputs.",
      kn: "ಪರಿಸರ ಅಂಶಗಳಲ್ಲಿ ತಕ್ಷಣದ ನೀರಿನ ಅಥವಾ ಶಾಖದ ಒತ್ತಡದ ಸೂಚನೆಗಳಿಲ್ಲ.",
      hi: "पर्यावरणीय आँकड़ों में कोई तत्काल जल या गर्मी तनाव संकेत नहीं है।",
    }[lang];
    irrigationAssess = {
      en: "No immediate irrigation needed; continue scheduled routine monitoring.",
      kn: "ತಕ್ಷಣದ ನೀರಾವರಿ ಅಗತ್ಯವಿಲ್ಲ; ನಿಯಮಿತ ಮೇಲ್ವಿಚಾರಣೆ ಮುಂದುವರಿಸಿ.",
      hi: "तत्काल सिंचाई की आवश्यकता नहीं; नियमित निगरानी जारी रखें।",
    }[lang];
    suggestedAction = {
      en: "Continue periodic soil feel checks and update observations after weather changes.",
      kn: "ನಿಯಮಿತವಾಗಿ ಮಣ್ಣು ಮತ್ತು ಬೆಳೆ ವೀಕ್ಷಣೆ ದಾಖಲಿಸುವುದನ್ನು ಮುಂದುವರಿಸಿ.",
      hi: "नियमित मिट्टी जांच और मौसम बदलाव के बाद अवलोकन दर्ज करते रहें।",
    }[lang];
    whyExplanation = {
      en: `Soil moisture (${m}%), temperature (${temp}°C), and humidity (${rh}%) sit comfortably inside normal reference bands for ${cropName} (${stageName}) in ${soilName}.`,
      kn: `ಮಣ್ಣಿನ ತೇವಾಂಶ (${m}%), ತಾಪಮಾನ (${temp}°C) ಮತ್ತು ಆರ್ದ್ರತೆ (${rh}%) ${cropName} ಬೆಳೆಯ ಸಾಮಾನ್ಯ ವ್ಯಾಪ್ತಿಯಲ್ಲಿವೆ.`,
      hi: `मिट्टी की नमी (${m}%), तापमान (${temp}°C) और आर्द्रता (${rh}%) ${cropName} (${stageName}) की सामान्य सीमा के भीतर हैं।`,
    }[lang];
  }

  return {
    prof,
    recKey,
    badgeClass,
    noticeClass,
    confidence,
    confidenceText: {
      en: `${confidence}% Indicative Confidence`,
      kn: `${confidence}% ಸೂಚನಾತ್ಮಕ ವಿಶ್ವಾಸ`,
      hi: `${confidence}% सांकेतिक विश्वास`,
    }[lang],
    fieldCond,
    stressIndicators,
    factors,
    irrigationAssess,
    suggestedAction,
    whyExplanation,
    limitations: {
      en: "ILLUSTRATIVE DEMO THRESHOLDS ONLY: Actual water demand depends on local variety, root depth, calibration, and field microclimate.",
      kn: "ಪ್ರದರ್ಶನ ಮಿತಿಗಳು ಮಾತ್ರ: ನಿಜವಾದ ನೀರಿನ ಅಗತ್ಯ ತಳಿ, ಬೇರಿನ ಆಳ ಮತ್ತು ಸ್ಥಳೀಯ ಹವಾಮಾನವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ.",
      hi: "केवल प्रदर्शन सीमाएँ: वास्तविक पानी की आवश्यकता किस्म, जड़ गहराई और स्थानीय परिस्थितियों पर निर्भर करती है।",
    }[lang],
    alerts,
  };
}

function assessDemoImage(sim, lang) {
  const leaf = sim.leaf;
  if (sim.customImg && sim.customName.toLowerCase().includes("blur")) {
    return {
      badge: "badge-warning",
      conf: 30,
      title: { en: "Low Confidence — Image Too Unclear (DEMO)", kn: "ಕಡಿಮೆ ವಿಶ್ವಾಸ — ಚಿತ್ರ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ (DEMO)", hi: "कम विश्वास — छवि स्पष्ट नहीं (DEMO)" }[lang],
      desc: { en: "Uploaded image appears blurry; please capture a sharper close-up leaf photo.", kn: "ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಚಿತ್ರ ಮಸುಕಾಗಿದೆ; ಹತ್ತಿರದ ಸ್ಪಷ್ಟ ಫೋಟೋ ತೆಗೆಯಿರಿ.", hi: "अपलोड फोटो धुंधली है; कृपया पत्ती की साफ नज़दीकी फोटो लें।" }[lang],
    };
  }
  if (leaf === "wilting") {
    return {
      badge: "badge-warning",
      conf: 64,
      title: { en: "Possible Wilting / Leaf Curling Cues (Demo Estimate)", kn: "ಸಂಭಾವ್ಯ ಎಲೆ ಬಾಡುವ / ಸುರುಳಿ ಲಕ್ಷಣಗಳು (ಡೆಮೊ)", hi: "संभावित मुरझाने / पत्ती मुड़ने के संकेत (डेमो)" }[lang],
      desc: {
        en: "Visual leaf rolling may relate to water deficit, midday heat, sap-sucking pests, or viral leaf curl. Verify root moisture manually.",
        kn: "ಎಲೆ ಸುರುಳಿಯಾಗುವುದು ನೀರಿನ ಕೊರತೆ, ಬಿಸಿಲು, ಕೀಟ ಅಥವಾ ವೈರಸ್‌ನಿಂದಲೂ ಆಗಿರಬಹುದು. ಮಣ್ಣಿನ ತೇವಾಂಶ ಪರಿಶೀಲಿಸಿ.",
        hi: "पत्तियों का मुड़ना जल कमी, गर्मी, कीट या वायरल रोग से हो सकता है। जड़ की नमी हाथ से जाँचें।",
      }[lang],
    };
  }
  if (leaf === "chlorosis") {
    return {
      badge: "badge-warning",
      conf: 51,
      title: { en: "Possible Leaf Yellowing / Chlorosis (Overlapping Causes)", kn: "ಸಂಭಾವ್ಯ ಎಲೆ ಹಳದಿ ಬಣ್ಣ (ಬಹು ಕಾರಣಗಳು)", hi: "संभावित पत्ती पीलापन / क्लोरोसिस (कई कारण)" }[lang],
      desc: {
        en: "Yellowing edges are non-specific: excess moisture/poor drainage, nitrogen deficiency, salinity, or leaf spot look similar.",
        kn: "ಹಳದಿ ಬಣ್ಣವು ಅಧಿಕ ನೀರು, ಪೋಷಕಾಂಶ ಕೊರತೆ, ಲವಣಾಂಶ ಅಥವಾ ಎಲೆ ರೋಗದಿಂದ ಬರಬಹುದು—ಖಚಿತ ರೋಗನಿರ್ಣಯವಲ್ಲ.",
        hi: "पीलापन अधिक पानी, पोषक तत्व कमी, लवणता या पत्ती रोग के कारण हो सकता है—यह पक्का निदान नहीं है।",
      }[lang],
    };
  }
  return {
    badge: "badge-normal",
    conf: 69,
    title: { en: "Uniform Green Foliage Cues (Demo Estimate)", kn: "ಸಮನಾದ ಹಸಿರು ಎಲೆ ಲಕ್ಷಣಗಳು (ಡೆಮೊ)", hi: "समान हरी पत्ती संकेत (डेमो अनुमान)" }[lang],
    desc: {
      en: "No severe visible discoloration cues detected in sample photo. Does not guarantee absence of early root stress or underside pests.",
      kn: "ಗಂಭೀರ ಬಣ್ಣ ಬದಲಾವಣೆ ಕಂಡುಬಂದಿಲ್ಲ. ಆದರೂ ಎಲೆಯ ಕೆಳಭಾಗ ಮತ್ತು ಬೇರು ತೇವಾಂಶವನ್ನು ನಿಯಮಿತವಾಗಿ ಪರೀಕ್ಷಿಸಿ.",
      hi: "फोटो में गंभीर रंग बदलाव नहीं दिखा। फिर भी जड़ की नमी और पत्ती के नीचे की जाँच जारी रखें।",
    }[lang],
  };
}

function renderGaugeSvg(value, max, label, unit, color) {
  const pct = Math.max(0, Math.min(1, value / max));
  const r = 36;
  const circ = Math.PI * r;
  const dash = (pct * circ).toFixed(1);
  return `
    <div class="gauge-card">
      <svg width="110" height="70" viewBox="0 0 110 70" style="margin:0 auto;display:block" aria-hidden="true">
        <path d="M 19 56 A 36 36 0 0 1 91 56" fill="none" stroke="var(--border)" stroke-width="9" stroke-linecap="round"/>
        <path d="M 19 56 A 36 36 0 0 1 91 56" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${dash} ${circ.toFixed(1)}" style="transition:stroke-dasharray 0.25s ease"/>
        <text x="55" y="54" text-anchor="middle" font-size="14" font-weight="800" fill="var(--navy)">${value}${esc(unit)}</text>
      </svg>
      <div style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-top:2px">${esc(label)}</div>
    </div>
  `;
}

export function mountAiDemoWidget(container, lang, onOpenFullDemo, options = {}) {
  if (!container) return;

  const { compact = false } = options;

  const sim = {
    zoneId: "zoneB",
    scenarioId: "s2",
    crop: "Tomato",
    soil: "Sandy Loam",
    stage: "Flowering",
    moisture: 16,
    temp: 35,
    humidity: 32,
    rain: 0,
    sensor: "live",
    leaf: "wilting",
    customImg: "",
    customName: "",
    imageAnalyzed: true,
    timeline: [
      { ts: "08:50", text: "Initialized Scenario 2 — Water Stress (Zone B)" },
    ],
  };

  function logEvent(text) {
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    sim.timeline.unshift({ ts: now, text });
    if (sim.timeline.length > 8) sim.timeline.pop();
  }

  function applyZone(zId) {
    const z = VIRTUAL_ZONES.find((item) => item.id === zId);
    if (!z) return;
    Object.assign(sim, {
      zoneId: z.id,
      scenarioId: z.scenario,
      crop: z.crop,
      soil: z.soil,
      stage: z.stage,
      moisture: z.moisture,
      temp: z.temp,
      humidity: z.humidity,
      rain: z.rain,
      sensor: z.sensor,
      leaf: z.leaf,
      customImg: "",
      customName: "",
    });
    logEvent(`Selected ${z.name.en} (${z.crop}, ${z.moisture}% VWC, ${z.temp}°C)`);
  }

  function applyScenario(sId) {
    const sc = SCENARIOS.find((item) => item.id === sId);
    if (!sc) return;
    Object.assign(sim, {
      zoneId: sc.zoneId,
      scenarioId: sc.id,
      crop: sc.crop,
      soil: sc.soil,
      stage: sc.stage,
      moisture: sc.moisture,
      temp: sc.temp,
      humidity: sc.humidity,
      rain: sc.rain,
      sensor: sc.sensor,
      leaf: sc.leaf,
      customImg: "",
      customName: "",
    });
    logEvent(`Loaded ${t(sc.key, "en")}`);
  }

  function resetAll() {
    applyScenario("s1");
    sim.timeline = [{ ts: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), text: "Simulation reset to Healthy baseline (Zone A)" }];
  }

  function render() {
    const out = evaluateSimulation(sim, lang);
    const imgOut = assessDemoImage(sim, lang);
    const activeLeafObj = LEAF_SAMPLES.find((l) => l.id === sim.leaf) || LEAF_SAMPLES[0];
    const activeImgSrc = sim.customImg || activeLeafObj.img;
    const activeZone = VIRTUAL_ZONES.find((z) => z.id === sim.zoneId) || VIRTUAL_ZONES[0];

    const mColor = sim.sensor !== "live" ? "#D97706" : sim.moisture < out.prof.low ? "#B91C1C" : sim.moisture > out.prof.high ? "#D97706" : "#1B827D";
    const tColor = sim.temp >= 34 ? "#B91C1C" : "#1B827D";
    const hColor = sim.humidity <= 35 ? "#D97706" : "#15324B";

    const moistureDelta = (sim.moisture - out.prof.ideal).toFixed(0);
    const tempDelta = (sim.temp - 27).toFixed(0);

    container.innerHTML = `
      <div class="ai-demo-shell">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:16px">
          <div>
            <span class="badge badge-demo" style="margin-bottom:8px">${icon("cpu", 13)} ${esc(t("sim_badge", lang))}</span>
            <h2 style="margin:0 0 6px;font-size:1.45rem;color:var(--navy)">${esc(t("sim_title", lang))}</h2>
            <p style="margin:0;color:var(--text-muted);max-width:78ch;font-size:0.92rem">${esc(t("sim_subtitle", lang))}</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-secondary btn-sm" id="sim-reset-btn">${icon("refresh", 14)} ${esc(t("sim_reset_btn", lang))}</button>
            ${onOpenFullDemo ? `<button type="button" class="btn btn-teal btn-sm" id="sim-open-full">${esc(t("open_dashboard", lang))}</button>` : ""}
          </div>
        </div>

        <!-- A. 4-Zone Virtual Farm Map -->
        <div style="margin-bottom:18px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px">
            <strong style="font-size:0.9rem;color:var(--navy)">${esc(t("sim_zones_title", lang))}</strong>
            <span class="badge badge-demo">${esc(t("demo_data", lang))}</span>
          </div>
          <div class="sim-zone-grid">
            ${VIRTUAL_ZONES.map((z) => {
              const isSelected = sim.zoneId === z.id;
              const zMoisture = isSelected ? sim.moisture : z.moisture;
              const zTemp = isSelected ? sim.temp : z.temp;
              const zHum = isSelected ? sim.humidity : z.humidity;
              const zRain = isSelected ? sim.rain : z.rain;
              const zCrop = isSelected ? CROPS[sim.crop]?.label[lang] || sim.crop : CROPS[z.crop]?.label[lang] || z.crop;
              return `
                <button type="button" class="sim-zone-tile ${isSelected ? "selected" : ""}" data-sim-zone="${z.id}">
                  <div style="display:flex;justify-content:space-between;align-items:center;width:100%">
                    <strong style="font-size:0.86rem;color:var(--navy)">${esc(z.name[lang] || z.name.en)}</strong>
                  </div>
                  <div style="font-size:0.78rem;color:var(--text-muted)">${esc(zCrop)} · ${esc(SOILS[z.soil]?.[lang] || z.soil)}</div>
                  <div style="display:flex;gap:10px;font-size:0.82rem;font-weight:700;color:var(--teal);margin-top:2px">
                    <span>${zMoisture}% VWC</span>
                    <span>${zTemp}°C</span>
                    <span>${zHum}% RH</span>
                  </div>
                  <div style="font-size:0.73rem;color:var(--text-light)">Rain: ${zRain} mm · DEMO</div>
                </button>
              `;
            }).join("")}
          </div>
        </div>

        <!-- D. 5 Demonstration Scenarios -->
        <div style="margin-bottom:18px">
          <strong style="font-size:0.9rem;color:var(--navy);display:block;margin-bottom:8px">${esc(t("sim_scenarios_title", lang))}</strong>
          <div class="preset-strip" style="margin-bottom:0">
            ${SCENARIOS.map(
              (sc) => `<button type="button" class="preset-btn ${sim.scenarioId === sc.id ? "active" : ""}" data-sim-scenario="${sc.id}">${esc(t(sc.key, lang))}</button>`
            ).join("")}
          </div>
        </div>

        <!-- B + C + F + G + H: Controls Left, Visual Analysis & Recommendations Right -->
        <div class="grid-2" style="align-items:start">
          <div style="display:grid;gap:16px">
            <div class="card card-compact" style="background:var(--surface-subtle);display:grid;gap:12px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <h3 class="card-title">${esc(t("sim_controls_title", lang))}</h3>
                <span class="badge badge-neutral">${esc(activeZone.name[lang] || activeZone.name.en)}</span>
              </div>

              <div class="form-grid-3">
                <div class="field">
                  <label for="sim-crop">${esc(t("sim_lbl_crop", lang))}</label>
                  <select id="sim-crop">
                    ${Object.entries(CROPS).map(([k, v]) => `<option value="${esc(k)}" ${sim.crop === k ? "selected" : ""}>${esc(v.label[lang] || k)}</option>`).join("")}
                  </select>
                </div>
                <div class="field">
                  <label for="sim-soil">${esc(t("sim_lbl_soil", lang))}</label>
                  <select id="sim-soil">
                    ${Object.entries(SOILS).map(([k, v]) => `<option value="${esc(k)}" ${sim.soil === k ? "selected" : ""}>${esc(v[lang] || k)}</option>`).join("")}
                  </select>
                </div>
                <div class="field">
                  <label for="sim-stage">${esc(t("sim_lbl_stage", lang))}</label>
                  <select id="sim-stage">
                    ${Object.entries(STAGES).map(([k, v]) => `<option value="${esc(k)}" ${sim.stage === k ? "selected" : ""}>${esc(v[lang] || k)}</option>`).join("")}
                  </select>
                </div>
              </div>

              <div class="field">
                <label for="sim-sensor">${esc(t("sim_lbl_sensor", lang))}</label>
                <select id="sim-sensor">
                  <option value="live" ${sim.sensor === "live" ? "selected" : ""}>${esc(t("sim_sensor_live", lang))}</option>
                  <option value="stale" ${sim.sensor === "stale" ? "selected" : ""}>${esc(t("sim_sensor_stale", lang))}</option>
                  <option value="missing" ${sim.sensor === "missing" ? "selected" : ""}>${esc(t("sim_sensor_missing", lang))}</option>
                </select>
              </div>

              <div class="form-grid">
                <div class="field">
                  <label for="sim-m-num">${esc(t("sim_lbl_moisture", lang))}</label>
                  <div style="display:flex;gap:8px;align-items:center">
                    <input id="sim-m-rng" type="range" min="5" max="90" value="${sim.moisture}" />
                    <input id="sim-m-num" type="number" min="5" max="90" value="${sim.moisture}" style="width:74px" />
                  </div>
                </div>
                <div class="field">
                  <label for="sim-t-num">${esc(t("sim_lbl_temp", lang))}</label>
                  <div style="display:flex;gap:8px;align-items:center">
                    <input id="sim-t-rng" type="range" min="10" max="48" value="${sim.temp}" />
                    <input id="sim-t-num" type="number" min="10" max="48" value="${sim.temp}" style="width:74px" />
                  </div>
                </div>
                <div class="field">
                  <label for="sim-h-num">${esc(t("sim_lbl_humidity", lang))}</label>
                  <div style="display:flex;gap:8px;align-items:center">
                    <input id="sim-h-rng" type="range" min="15" max="98" value="${sim.humidity}" />
                    <input id="sim-h-num" type="number" min="15" max="98" value="${sim.humidity}" style="width:74px" />
                  </div>
                </div>
                <div class="field">
                  <label for="sim-r-num">${esc(t("sim_lbl_rain", lang))}</label>
                  <div style="display:flex;gap:8px;align-items:center">
                    <input id="sim-r-rng" type="range" min="0" max="50" value="${sim.rain}" />
                    <input id="sim-r-num" type="number" min="0" max="50" value="${sim.rain}" style="width:74px" />
                  </div>
                </div>
              </div>
            </div>

            <!-- E. Plant Image Assessment Demonstration -->
            <div class="card card-compact" style="background:var(--surface-subtle);display:grid;gap:10px">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <h3 class="card-title">${esc(t("sim_img_title", lang))}</h3>
                <span class="badge badge-demo">${esc(t("sim_img_badge", lang))}</span>
              </div>
              <p class="card-subtitle" style="margin:0">${esc(t("sim_img_sub", lang))}</p>

              <div class="sample-thumb-grid">
                ${LEAF_SAMPLES.map(
                  (l) => `
                  <button type="button" class="sample-thumb ${!sim.customImg && sim.leaf === l.id ? "selected" : ""}" data-sim-leaf="${l.id}">
                    <img src="${l.img}" alt="${esc(l.label[lang] || l.label.en)}" />
                    <span>${esc(l.label[lang] || l.label.en)}</span>
                  </button>
                `
                ).join("")}
              </div>

              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <button type="button" class="btn btn-secondary btn-xs" id="sim-img-upload-btn">${icon("upload", 13)} Upload Plant Photo</button>
                <input type="file" id="sim-img-file" accept="image/*" style="display:none" />
                <button type="button" class="btn btn-teal btn-xs" id="sim-img-run-btn">${icon("scan", 13)} ${esc(t("sim_img_run", lang))}</button>
                ${sim.customName ? `<span class="badge badge-teal">${esc(sim.customName)}</span>` : ""}
              </div>

              <div class="pipeline-stage" style="display:flex;gap:12px;align-items:flex-start;background:var(--surface)">
                <img src="${esc(activeImgSrc)}" alt="Simulator leaf preview" style="width:74px;height:74px;object-fit:cover;border-radius:8px;border:1px solid var(--border);flex-shrink:0" />
                <div style="min-width:0;flex:1">
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:4px">
                    <span class="badge ${imgOut.badge}">${imgOut.conf}% Indicative</span>
                    <span class="badge badge-neutral">${esc(CROPS[sim.crop]?.label[lang] || sim.crop)}</span>
                  </div>
                  <strong style="font-size:0.86rem;color:var(--navy);display:block">${esc(imgOut.title)}</strong>
                  <p style="margin:3px 0 0;font-size:0.8rem;color:var(--text-muted)">${esc(imgOut.desc)}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Right Column: Gauges, Recommendation, Why AI Panel, Comparison, Charts, Timeline -->
          <div style="display:grid;gap:14px">
            <div class="card card-compact">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
                <h3 class="card-title">${esc(t("sim_gauges_title", lang))}</h3>
                <span class="badge ${out.badgeClass}">${esc(out.confidenceText)}</span>
              </div>
              <div class="gauge-grid">
                ${renderGaugeSvg(sim.sensor === "missing" ? 0 : sim.moisture, 100, t("sim_lbl_moisture", lang), "%", mColor)}
                ${renderGaugeSvg(sim.temp, 50, t("sim_lbl_temp", lang), "°C", tColor)}
                ${renderGaugeSvg(sim.humidity, 100, t("sim_lbl_humidity", lang), "%", hColor)}
              </div>
            </div>

            <!-- F. Intelligent Irrigation Recommendation Panel -->
            <div class="notice ${out.noticeClass}">
              <div style="width:100%">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
                  <strong style="font-size:0.8rem;text-transform:uppercase;letter-spacing:0.03em">${esc(t("sim_rec_title", lang))}</strong>
                  <span class="badge badge-neutral">${esc(t("advisory_only", lang))}</span>
                </div>
                <div style="font-size:1.05rem;font-weight:800;margin-bottom:6px">${esc(t(out.recKey, lang))}</div>
                <div style="font-size:0.85rem;margin-bottom:4px"><strong>Condition:</strong> ${esc(out.fieldCond)}</div>
                <div style="font-size:0.84rem;margin-bottom:4px"><strong>Stress cues:</strong> ${esc(out.stressIndicators)}</div>
                <div style="font-size:0.84rem;margin-bottom:4px"><strong>Guidance:</strong> ${esc(out.irrigationAssess)}</div>
                <div style="font-size:0.84rem"><strong>Suggested farmer action:</strong> ${esc(out.suggestedAction)}</div>
              </div>
            </div>

            <!-- H. Explainable AI Panel -->
            <div class="card card-compact" style="border-color:var(--teal-border)">
              <h3 class="card-title" style="margin-bottom:6px">${esc(t("sim_why_title", lang))}</h3>
              <p style="margin:0 0 8px;font-size:0.88rem;color:var(--text)">${esc(out.whyExplanation)}</p>
              <ul style="margin:0 0 8px 18px;padding:0;font-size:0.82rem;color:var(--text-muted);display:grid;gap:3px">
                ${out.factors.map((f) => `<li>${esc(f)}</li>`).join("")}
              </ul>
              <div style="font-size:0.76rem;color:var(--text-light);border-top:1px solid var(--border);padding-top:6px">
                ${esc(out.limitations)}
              </div>
            </div>

            <!-- Before & After Comparison -->
            <div class="card card-compact">
              <h3 class="card-title" style="margin-bottom:8px">${esc(t("sim_compare_title", lang))}</h3>
              <div class="compare-grid">
                <div class="pipeline-stage">
                  <strong style="font-size:0.8rem;color:var(--text-muted)">BASELINE REFERENCE (${esc(CROPS[sim.crop]?.label[lang] || sim.crop)})</strong>
                  <div style="font-size:0.9rem;font-weight:700;color:var(--navy);margin-top:4px">${out.prof.ideal}% VWC · 27°C · 60% RH</div>
                  <div style="font-size:0.78rem;color:var(--green)">Target band: ${out.prof.low}%–${out.prof.high}%</div>
                </div>
                <div class="pipeline-stage">
                  <strong style="font-size:0.8rem;color:var(--text-muted)">CURRENT SIMULATED STATE</strong>
                  <div style="font-size:0.9rem;font-weight:700;color:var(--navy);margin-top:4px">${sim.sensor === "missing" ? "Unavailable" : `${sim.moisture}% VWC`} · ${sim.temp}°C · ${sim.humidity}% RH</div>
                  <div style="font-size:0.78rem;color:var(--text-muted)">Moisture delta: ${moistureDelta > 0 ? `+${moistureDelta}` : moistureDelta}% · Temp delta: ${tempDelta > 0 ? `+${tempDelta}` : tempDelta}°C</div>
                </div>
              </div>
            </div>

            <!-- Dynamic Charts -->
            ${
              !compact
                ? `<div class="card card-compact">
                     <h3 class="card-title" style="margin-bottom:8px">${esc(t("sim_charts_title", lang))}</h3>
                     <div id="sim-trend-chart"></div>
                     <div id="sim-env-chart" style="margin-top:14px"></div>
                   </div>`
                : `<div class="card card-compact">
                     <h3 class="card-title" style="margin-bottom:8px">${esc(t("sim_charts_title", lang))}</h3>
                     <div id="sim-trend-chart"></div>
                   </div>`
            }

            <!-- Alerts & Simulated Monitoring Timeline -->
            <div class="card card-compact">
              <h3 class="card-title" style="margin-bottom:8px">${esc(t("sim_alerts_title", lang))}</h3>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
                ${
                  out.alerts.length === 0
                    ? `<span class="badge badge-normal">No active simulated alerts</span>`
                    : out.alerts.map((a) => `<span class="badge ${a.sev === "critical" ? "badge-critical" : "badge-warning"}">${esc(a.msg)}</span>`).join("")
                }
              </div>
              <div class="timeline-list">
                ${sim.timeline.map((ev) => `<div class="timeline-item"><span class="badge badge-neutral">${esc(ev.ts)}</span><span>${esc(ev.text)}</span></div>`).join("")}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Render Live Moisture Trend Chart (simulated 7-day curve ending at current moisture!)
    const mTarget = sim.sensor === "missing" ? out.prof.ideal : sim.moisture;
    const trendPts = [
      { label: "D-6", displayDate: "6 days ago", value: Math.round(out.prof.ideal), meta: "DEMO Baseline" },
      { label: "D-5", displayDate: "5 days ago", value: Math.round((out.prof.ideal * 4 + mTarget) / 5), meta: "DEMO" },
      { label: "D-4", displayDate: "4 days ago", value: Math.round((out.prof.ideal * 3 + mTarget * 2) / 5), meta: "DEMO" },
      { label: "D-3", displayDate: "3 days ago", value: Math.round((out.prof.ideal * 2 + mTarget * 3) / 5), meta: "DEMO" },
      { label: "D-2", displayDate: "2 days ago", value: Math.round((out.prof.ideal + mTarget * 4) / 5), meta: "DEMO" },
      { label: "D-1", displayDate: "Yesterday", value: Math.round((out.prof.ideal * 0.5 + mTarget * 4.5) / 5), meta: "DEMO" },
      { label: "Now", displayDate: "Current Simulated", value: mTarget, meta: sim.sensor === "live" ? "DEMO LIVE" : sim.sensor.toUpperCase() },
    ];
    renderLineChart(container.querySelector("#sim-trend-chart"), {
      series: [{ name: `${sim.crop} Moisture (%)`, color: mColor, points: trendPts }],
      yMin: 5,
      yMax: 95,
      unit: "%",
      bands: { low: out.prof.low, high: out.prof.high },
      height: 175,
    });

    const envChartEl = container.querySelector("#sim-env-chart");
    if (envChartEl) {
      renderBarChart(envChartEl, {
        bars: [
          { label: "Moisture", fullLabel: "Soil Moisture (%)", value: sim.moisture, color: mColor },
          { label: "Temp °C", fullLabel: "Temperature (°C)", value: sim.temp, color: tColor },
          { label: "Humidity", fullLabel: "Relative Humidity (%)", value: sim.humidity, color: hColor },
          { label: "Rain mm", fullLabel: "Recent Rain (mm)", value: sim.rain, color: "#2E7D5B" },
        ],
        yMax: 100,
        height: 165,
      });
    }

    // Bind events
    container.querySelector("#sim-reset-btn")?.addEventListener("click", () => {
      resetAll();
      render();
    });
    container.querySelector("#sim-open-full")?.addEventListener("click", () => {
      onOpenFullDemo?.();
    });

    container.querySelectorAll("[data-sim-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyZone(btn.getAttribute("data-sim-zone"));
        render();
      });
    });

    container.querySelectorAll("[data-sim-scenario]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyScenario(btn.getAttribute("data-sim-scenario"));
        render();
      });
    });

    const bindInput = (id, field, parser = (v) => v) => {
      container.querySelector(`#${id}`)?.addEventListener("change", (e) => {
        sim[field] = parser(e.target.value);
        sim.scenarioId = "";
        logEvent(`Updated ${field} to ${sim[field]}`);
        render();
      });
    };

    bindInput("sim-crop", "crop");
    bindInput("sim-soil", "soil");
    bindInput("sim-stage", "stage");
    bindInput("sim-sensor", "sensor");

    const bindSliderPair = (rngId, numId, field, min, max) => {
      container.querySelector(`#${rngId}`)?.addEventListener("input", (e) => {
        sim[field] = Number(e.target.value);
        sim.scenarioId = "";
        render();
      });
      container.querySelector(`#${numId}`)?.addEventListener("change", (e) => {
        const clamped = Math.max(min, Math.min(max, Number(e.target.value) || min));
        sim[field] = clamped;
        sim.scenarioId = "";
        logEvent(`Set ${field} = ${clamped}`);
        render();
      });
    };

    bindSliderPair("sim-m-rng", "sim-m-num", "moisture", 5, 90);
    bindSliderPair("sim-t-rng", "sim-t-num", "temp", 10, 48);
    bindSliderPair("sim-h-rng", "sim-h-num", "humidity", 15, 98);
    bindSliderPair("sim-r-rng", "sim-r-num", "rain", 0, 50);

    container.querySelectorAll("[data-sim-leaf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sim.leaf = btn.getAttribute("data-sim-leaf");
        sim.customImg = "";
        sim.customName = "";
        logEvent(`Selected leaf sample: ${sim.leaf}`);
        render();
      });
    });

    const fileInput = container.querySelector("#sim-img-file");
    container.querySelector("#sim-img-upload-btn")?.addEventListener("click", () => fileInput?.click());
    fileInput?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        sim.customImg = reader.result;
        sim.customName = f.name;
        const n = f.name.toLowerCase();
        sim.leaf = n.includes("yellow") || n.includes("chlor") ? "chlorosis" : n.includes("healthy") ? "healthy" : "wilting";
        logEvent(`Uploaded custom plant image: ${f.name}`);
        render();
      };
      reader.readAsDataURL(f);
    });

    container.querySelector("#sim-img-run-btn")?.addEventListener("click", () => {
      sim.imageAnalyzed = true;
      logEvent(`Ran Demo Plant Image Assessment for ${sim.crop}`);
      render();
    });
  }

  render();
}
