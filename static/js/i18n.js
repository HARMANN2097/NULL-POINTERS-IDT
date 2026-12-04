// Multilingual dictionary (1st: English, 2nd: Kannada, 3rd: Hindi) + Theme helpers

const LANG_KEY = "agripulse_lang";
const THEME_KEY = "agripulse_theme";

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English", short: "EN" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)", short: "ಕನ್ನಡ" },
  { code: "hi", label: "हिन्दी (Hindi)", short: "हिन्दी" },
];

export function getStoredLang() {
  const saved = localStorage.getItem(LANG_KEY);
  return ["en", "kn", "hi"].includes(saved) ? saved : "en";
}

export function setStoredLang(lang) {
  if (["en", "kn", "hi"].includes(lang)) {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.setAttribute("lang", lang);
  }
}

export function getActiveLang(state) {
  return state?.user?.language || getStoredLang();
}

export function getTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(theme) {
  const mode = theme === "dark" ? "dark" : "light";
  localStorage.setItem(THEME_KEY, mode);
  document.documentElement.setAttribute("data-theme", mode);
  return mode;
}

export function toggleTheme() {
  const next = getTheme() === "dark" ? "light" : "dark";
  return applyTheme(next);
}

const DICT = {
  en: {
    // Nav & Global Actions
    nav_dashboard: "Dashboard",
    nav_farms: "Farms & Zones",
    nav_moisture: "Soil Moisture",
    nav_stress: "Plant Stress AI",
    nav_guidance: "Irrigation Guidance",
    nav_alerts: "Alerts",
    nav_history: "History & Reports",
    nav_settings: "Profile & Settings",
    sign_out: "Sign Out",
    sign_in: "Sign In",
    get_started: "Get Started",
    open_dashboard: "Open Dashboard",
    log_moisture: "Log Moisture",
    stress_check: "Stress Check",
    dark_mode: "Dark",
    light_mode: "Light",
    back_home: "← Back to Home",

    // Landing
    land_problem_space: "Problem Space",
    land_how_it_works: "How It Works",
    land_ai_demo: "Live AI Demo",
    land_benefits: "Benefits",
    hero_eyebrow: "Smart Irrigation & Plant Stress Monitoring",
    hero_title: "Zone-Level Soil Moisture Visibility & Early Plant Stress Guidance",
    hero_desc:
      "AgriPulse brings together soil moisture checks, weather and rainfall context, plant photo observations, and transparent decision support in one calm workspace—built to keep farmers informed and in complete control.",
    hero_cta_start: "Get Started Free",
    hero_cta_demo: "Try Interactive Demo",
    hero_cta_ai: "Try Live AI Idea Demo",
    hero_trust_1: "✓ Works with or without IoT sensors",
    hero_trust_2: "✓ Explicit data freshness & demo labels",
    hero_trust_3: "✓ Advisory only — no forced automation",
    hero_card_title: "Multi-Zone Farm Visibility",
    hero_card_sub: "Separate crop, soil & moisture status per field block",
    hero_card_badge: "Farmer-Controlled",

    // 6 Problems
    prob_heading: "Designed Around Six Real-World Field Challenges",
    prob_sub: "Grounded in our Innovation & Design Thinking problem-space study with smallholder farmers and field advisers.",
    p1_title: "Information Gap",
    p1_desc: "Timely, zone-specific soil moisture readings with clear timestamps and source labels replace guesswork.",
    p2_title: "Detection Gap",
    p2_desc: "Structured photo & symptom logging surfaces early plant stress cues while clearly noting overlapping causes.",
    p3_title: "Field Variability",
    p3_desc: "Each field or zone tracks its own soil type, crop, irrigation method, and moisture thresholds separately.",
    p4_title: "Operational Burden",
    p4_desc: "Fast manual entry, searchable observation history, and one-click summary reports cut routine paperwork.",
    p5_title: "Resource Pressure",
    p5_desc: "Rainfall context and zone-level guidance help farmers weigh irrigation timing thoughtfully without blind schedules.",
    p6_title: "Trust & Access",
    p6_desc: "Plain-language alerts, visible stale/disconnected flags, and manual-entry fallback keep data honest and accessible.",

    // How it works
    how_heading: "How AgriPulse Works",
    how_sub: "Simple enough for first-time users, structured enough for farm managers and agricultural advisers.",
    step1_title: "Map Farms & Distinct Zones",
    step1_desc: "Set up each farm and separate zones by crop, soil type, and irrigation method instead of one farm-wide average.",
    step2_title: "Capture Moisture & Weather",
    step2_desc: "Combine manual field checks or simulated sensor feeds with farm weather context and explicit freshness timestamps.",
    step3_title: "Run Indicative Stress Checks",
    step3_desc: "Upload plant photos with symptom notes to receive cautious stress estimates with confidence levels and alternative causes.",
    step4_title: "Decide with Farmer Control",
    step4_desc: "Review explained irrigation guidance, acknowledge alerts, log manual watering, and export seasonal reports.",

    // Interactive AI Concept Demonstration
    demo_badge: "INTERACTIVE AI CONCEPT DEMONSTRATION",
    demo_heading: "See How AgriPulse Combines Soil, Weather & Leaf Photos in Real Time",
    demo_sub:
      "Adjust field conditions or test realistic scenarios below—without creating an account—to observe how AgriPulse handles data freshness, indicative plant stress uncertainty, and cautious irrigation guidance.",
    demo_presets_label: "1. Choose a Field Scenario Preset:",
    demo_preset_1: "Tomato · Dry Spell & Curling",
    demo_preset_2: "Maize · Stale Sensor & Rain",
    demo_preset_3: "Ragi · Healthy & Rain Forecast",
    demo_preset_4: "Groundnut · Sensor Offline",
    demo_inputs_title: "2. Adjust Simulated Field Inputs",
    demo_crop_soil: "Crop & Soil Profile",
    demo_moisture_lbl: "Root-Zone Soil Moisture",
    demo_freshness_lbl: "Sensor Connectivity & Freshness",
    demo_fresh_opt: "Fresh Reading (1 hour ago)",
    demo_stale_opt: "Stale Reading (19 hours ago — exceeds 12h window)",
    demo_offline_opt: "Sensor Disconnected (Fallback to manual check)",
    demo_rain_lbl: "24h + Forecast Rainfall",
    demo_leaf_lbl: "3. Select or Upload a Leaf Observation Photo",
    demo_upload_btn: "Upload Custom Leaf Photo",
    demo_run_btn: "Run AI Concept Analysis",
    demo_out_title: "AgriPulse Reasoning Pipeline (Simulated Output)",
    demo_stage_1: "Stage 1 · Data Quality & Provenance Check",
    demo_stage_2: "Stage 2 · Indicative Plant Stress Assessment",
    demo_stage_3: "Stage 3 · Advisory Irrigation Guidance (Farmer in Control)",
    demo_cta_full: "Open Full Multi-Zone Dashboard (Demo Login)",

    // Benefits
    ben_heading: "Built for Every Role on the Farm",
    ben_sub: "Role-aware access supports farm owners, field workers, and agricultural advisers without clutter.",
    ben_1_title: "Smallholder Farmers & Managers",
    ben_1_sub: "Clear daily status & full control",
    ben_1_desc: "Compare zones side-by-side, see which readings are fresh vs stale, review rainfall context, and export season summaries.",
    ben_2_title: "Field Workers",
    ben_2_sub: "Low-friction mobile field capture",
    ben_2_desc: "Quickly enter manual soil checks, upload leaf photos during canopy walks, log manual irrigation cycles, and acknowledge alerts.",
    ben_3_title: "Agricultural Advisers",
    ben_3_sub: "Transparent provenance & history",
    ben_3_desc: "Inspect timestamped moisture curves, observation photos, and uncertainty-labelled stress assessments to guide farmers accurately.",
    safeguard_prefix: "Transparent Prototype Safeguards:",
    safeguard_text:
      "Sensor simulations and weather snapshots in demo mode are explicitly labelled DEMO DATA. Indicative plant stress checks communicate uncertainty and overlapping causes—never claiming guaranteed diagnoses or automatic pump actuation.",

    // Auth
    auth_headline: "Practical Field Visibility for Better Water & Crop Decisions",
    auth_sub: "Sign in with your own farm account or explore our pre-populated Karnataka smallholder demo farms across three distinct roles.",
    auth_tab_login: "Sign In",
    auth_tab_reg: "Register",
    auth_tab_forgot: "Reset Password",
    auth_welcome: "Welcome back",
    auth_welcome_sub: "Sign in to access your farm monitoring workspace.",
    auth_create_title: "Create your farm account",
    auth_create_sub: "Start fresh with your own farms, zones, and manual or demo tracking.",
    auth_demo_title: "Quick Demo Access (Sample Data)",

    // Dashboard & Pages
    page_dashboard: "Farmer Dashboard",
    page_farms: "Farms & Zones",
    page_moisture: "Soil Moisture Monitoring",
    page_stress: "AI Plant Stress Monitoring",
    page_guidance: "Smart Irrigation Guidance",
    page_alerts: "Alerts & Notifications",
    page_history: "History & Reports",
    page_settings: "Profile & Settings",
    kpi_zones: "Fields / Zones",
    kpi_status: "Farm Status",
    kpi_moisture: "Fresh Moisture Avg",
    kpi_alerts: "Active Alerts",
    kpi_weather: "Weather Context",
    zone_overview: "Field & Zone Status Overview",
    zone_overview_sub: "Each zone tracks independent soil, crop, moisture freshness, and stress status.",
    manage_farms_btn: "Manage Farms & Zones →",
    add_zone: "Add Zone",
    record_reading: "Record Reading",
    log_observation: "Log Observation",
    inspect_zone: "Inspect Zone",
    manual_reading: "+ Manual Reading",
    status_normal: "Normal / No current alert",
    status_needs_attention: "Needs attention",
    status_possible_stress: "Possible plant stress",
    status_stale: "Data stale",
    status_no_data: "No data / disconnected",
    save_settings: "Save Settings",
    theme_pref_title: "Appearance & Language",
  },

  kn: {
    // Nav & Global Actions
    nav_dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    nav_farms: "ಜಮೀನು ಮತ್ತು ವಲಯಗಳು",
    nav_moisture: "ಮಣ್ಣಿನ ತೇವಾಂಶ",
    nav_stress: "ಸಸ್ಯ ಒತ್ತಡ AI",
    nav_guidance: "ನೀರಾವರಿ ಮಾರ್ಗದರ್ಶಿ",
    nav_alerts: "ಎಚ್ಚರಿಕೆಗಳು",
    nav_history: "ಇತಿಹಾಸ ಮತ್ತು ವರದಿಗಳು",
    nav_settings: "ಪ್ರೊಫೈಲ್ ಮತ್ತು ಸೆಟ್ಟಿಂಗ್‌ಗಳು",
    sign_out: "ಸೈನ್ ಔಟ್",
    sign_in: "ಸೈನ್ ಇನ್",
    get_started: "ಪ್ರಾರಂಭಿಸಿ",
    open_dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ",
    log_moisture: "ತೇವಾಂಶ ದಾಖಲಿಸಿ",
    stress_check: "ಸಸ್ಯ ಒತ್ತಡ ಪರೀಕ್ಷೆ",
    dark_mode: "ಡಾರ್ಕ್",
    light_mode: "ಲೈಟ್",
    back_home: "← ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ",

    // Landing
    land_problem_space: "ಸಮಸ್ಯೆ ಕ್ಷೇತ್ರ",
    land_how_it_works: "ಕಾರ್ಯವಿಧಾನ",
    land_ai_demo: "ಲೈವ್ AI ಪ್ರದರ್ಶನ",
    land_benefits: "ಪ್ರಯೋಜನಗಳು",
    hero_eyebrow: "ಸ್ಮಾರ್ಟ್ ನೀರಾವರಿ ಮತ್ತು ಸಸ್ಯ ಒತ್ತಡ ಮೇಲ್ವಿಚಾರಣೆ",
    hero_title: "ವಲಯ-ಮಟ್ಟದ ಮಣ್ಣಿನ ತೇವಾಂಶ ದೃಷ್ಟಿ ಮತ್ತು ಆರಂಭಿಕ ಸಸ್ಯ ಒತ್ತಡ ಮಾರ್ಗದರ್ಶನ",
    hero_desc:
      "AgriPulse ಮಣ್ಣಿನ ತೇವಾಂಶದ ಅಳತೆಗಳು, ಹವಾಮಾನ ಮತ್ತು ಮಳೆಯ ಮಾಹಿತಿ, ಸಸ್ಯದ ಫೋಟೋ ಪರಿಶೀಲನೆ ಮತ್ತು ಪಾರದರ್ಶಕ ನಿರ್ಧಾರ ಬೆಂಬಲವನ್ನು ಒಂದೇ ಸರಳ ವೇದಿಕೆಯಲ್ಲಿ ತರುತ್ತದೆ—ರೈತರು ಸಂಪೂರ್ಣ ನಿಯಂತ್ರಣದಲ್ಲಿರುವಂತೆ ವಿನ್ಯಾಸಗೊಳಿಸಲಾಗಿದೆ.",
    hero_cta_start: "ಉಚಿತವಾಗಿ ಪ್ರಾರಂಭಿಸಿ",
    hero_cta_demo: "ಸಂವಾದಾತ್ಮಕ ಡೆಮೊ ಪ್ರಯತ್ನಿಸಿ",
    hero_cta_ai: "ಲೈವ್ AI ಪ್ರದರ್ಶನ ನೋಡಿ",
    hero_trust_1: "✓ IoT ಸೆನ್ಸಾರ್ ಇದ್ದರೂ ಅಥವಾ ಇಲ್ಲದಿದ್ದರೂ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ",
    hero_trust_2: "✓ ಸ್ಪಷ್ಟ ಸಮಯಮುದ್ರೆ ಮತ್ತು ಡೆಮೊ ಲೇಬಲ್‌ಗಳು",
    hero_trust_3: "✓ ಸಲಹಾತ್ಮಕ ಮಾತ್ರ — ಸ್ವಯಂಚಾಲಿತ ಪಂಪ್ ನಿಯಂತ್ರಣವಿಲ್ಲ",
    hero_card_title: "ಬಹು-ವಲಯ ಜಮೀನು ದೃಷ್ಟಿ",
    hero_card_sub: "ಪ್ರತಿ ವಲಯಕ್ಕೆ ಪ್ರತ್ಯೇಕ ಬೆಳೆ, ಮಣ್ಣು ಮತ್ತು ತೇವಾಂಶ ಸ್ಥಿತಿ",
    hero_card_badge: "ರೈತ-ನಿಯಂತ್ರಿತ",

    // 6 Problems
    prob_heading: "ಆರು ಪ್ರಮುಖ ಕೃಷಿ ಕ್ಷೇತ್ರ ಸವಾಲುಗಳಿಗೆ ಪರಿಹಾರ",
    prob_sub: "ಸಣ್ಣ ರೈತರು ಮತ್ತು ಕೃಷಿ ಸಲಹೆಗಾರರೊಂದಿಗೆ ನಡೆಸಿದ ನಾವೀನ್ಯತೆ ಮತ್ತು ವಿನ್ಯಾಸ ಚಿಂತನೆ ಅಧ್ಯಯನದ ಆಧಾರದ ಮೇಲೆ.",
    p1_title: "ಮಾಹಿತಿ ಅಂತರ (Information Gap)",
    p1_desc: "ಸಮಯಮುದ್ರೆ ಮತ್ತು ಮೂಲ ಲೇಬಲ್‌ಗಳೊಂದಿಗೆ ವಲಯ-ನಿರ್ದಿಷ್ಟ ಮಣ್ಣಿನ ತೇವಾಂಶದ ಮಾಹಿತಿ.",
    p2_title: "ಪತ್ತೆ ಅಂತರ (Detection Gap)",
    p2_desc: "ಫೋಟೋ ಮತ್ತು ಲಕ್ಷಣಗಳ ದಾಖಲೆಯೊಂದಿಗೆ ಆರಂಭಿಕ ಸಸ್ಯ ಒತ್ತಡದ ಸೂಚನೆಗಳು ಹಾಗೂ ಪರ್ಯಾಯ ಕಾರಣಗಳು.",
    p3_title: "ಕ್ಷೇತ್ರ ವೈವಿಧ್ಯತೆ (Field Variability)",
    p3_desc: "ಪ್ರತಿ ವಲಯವು ತನ್ನದೇ ಆದ ಮಣ್ಣು, ಬೆಳೆ, ನೀರಾವರಿ ವಿಧಾನ ಮತ್ತು ತೇವಾಂಶ ಮಿತಿಗಳನ್ನು ಹೊಂದಿರುತ್ತದೆ.",
    p4_title: "ಕಾರ್ಯಾಚರಣೆ ಹೊರೆ (Operational Burden)",
    p4_desc: "ತ್ವರಿತ ಹಸ್ತಚಾಲಿತ ನಮೂದು, ಹುಡುಕಬಹುದಾದ ಇತಿಹಾಸ ಮತ್ತು ಸುಲಭ ವರದಿ ರಫ್ತು.",
    p5_title: "ಸಂಪನ್ಮೂಲ ಒತ್ತಡ (Resource Pressure)",
    p5_desc: "ಮಳೆ ಮತ್ತು ಹವಾಮಾನ ಮಾಹಿತಿಯೊಂದಿಗೆ ನೀರಿನ ಸಮಯವನ್ನು ಯೋಚಿಸಿ ನಿರ್ಧರಿಸಲು ನೆರವು.",
    p6_title: "ನಂಬಿಕೆ ಮತ್ತು ಪ್ರವೇಶ (Trust & Access)",
    p6_desc: "ಸರಳ ಭಾಷೆ, ಹಳೆಯ/ಆಫ್‌ಲೈನ್ ಡೇಟಾ ಎಚ್ಚರಿಕೆ ಮತ್ತು ಹಸ್ತಚಾಲಿತ ನಮೂದು ಬೆಂಬಲ.",

    // How it works
    how_heading: "AgriPulse ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ",
    how_sub: "ಮೊದಲ ಬಾರಿಗೆ ಬಳಸುವವರಿಗೆ ಸರಳ, ಕೃಷಿ ನಿರ್ವಾಹಕರು ಮತ್ತು ಸಲಹೆಗಾರರಿಗೆ ವ್ಯವಸ್ಥಿತ.",
    step1_title: "ಜಮೀನು ಮತ್ತು ವಲಯಗಳನ್ನು ರಚಿಸಿ",
    step1_desc: "ಬೆಳೆ, ಮಣ್ಣಿನ ಪ್ರಕಾರ ಮತ್ತು ನೀರಾವರಿ ವಿಧಾನದ ಪ್ರಕಾರ ಪ್ರತ್ಯೇಕ ವಲಯಗಳನ್ನು ಸೇರಿಸಿ.",
    step2_title: "ತೇವಾಂಶ ಮತ್ತು ಹವಾಮಾನ ದಾಖಲಿಸಿ",
    step2_desc: "ಹಸ್ತಚಾಲಿತ ತಪಾಸಣೆ ಅಥವಾ ಸಿಮ್ಯುಲೇಟೆಡ್ ಸೆನ್ಸಾರ್ ಡೇಟಾವನ್ನು ಮಳೆಯ ಮಾಹಿತಿಯೊಂದಿಗೆ ನೋಡಿ.",
    step3_title: "ಸೂಚನಾತ್ಮಕ ಒತ್ತಡ ಪರಿಶೀಲನೆ",
    step3_desc: "ಎಲೆಗಳ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ವಿಶ್ವಾಸ ಮಟ್ಟ ಮತ್ತು ಸಂಭಾವ್ಯ ಕಾರಣಗಳನ್ನು ತಿಳಿಯಿರಿ.",
    step4_title: "ರೈತರ ನಿಯಂತ್ರಣದಲ್ಲಿ ನಿರ್ಧಾರ",
    step4_desc: "ವಿವರಿಸಿದ ನೀರಾವರಿ ಮಾರ್ಗದರ್ಶಿ ನೋಡಿ, ಎಚ್ಚರಿಕೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ವರದಿ ಪಡೆಯಿರಿ.",

    // Interactive AI Concept Demonstration
    demo_badge: "ಸಂವಾದಾತ್ಮಕ AI ಪರಿಕಲ್ಪನೆ ಪ್ರದರ್ಶನ",
    demo_heading: "ಮಣ್ಣು, ಹವಾಮಾನ ಮತ್ತು ಎಲೆ ಫೋಟೋಗಳನ್ನು AgriPulse ಹೇಗೆ ವಿಶ್ಲೇಷಿಸುತ್ತದೆ ನೋಡಿ",
    demo_sub:
      "ಖಾತೆ ರಚಿಸದೆಯೇ ಕೆಳಗಿನ ಕ್ಷೇತ್ರ ಸನ್ನಿವೇಶಗಳನ್ನು ಬದಲಾಯಿಸಿ—ಡೇಟಾ ತಾಜಾತನ, ಸಸ್ಯ ಒತ್ತಡ ಅನಿಶ್ಚಿತತೆ ಮತ್ತು ಸುರಕ್ಷಿತ ನೀರಾವರಿ ಸಲಹೆಯನ್ನು ಲೈವ್ ಆಗಿ ಪರೀಕ್ಷಿಸಿ.",
    demo_presets_label: "1. ಸನ್ನಿವೇಶ ಮಾದರಿ ಆಯ್ಕೆಮಾಡಿ:",
    demo_preset_1: "ಟೊಮ್ಯಾಟೊ · ಒಣ ಹವೆ ಮತ್ತು ಎಲೆ ಸುರುಳಿ",
    demo_preset_2: "ಮೆಕ್ಕೆಜೋಳ · ಹಳೆಯ ಸೆನ್ಸಾರ್ ಮತ್ತು ಮಳೆ",
    demo_preset_3: "ರಾಗಿ · ಆರೋಗ್ಯಕರ ಬೆಳೆ ಮತ್ತು ಮಳೆ ಮುನ್ಸೂಚನೆ",
    demo_preset_4: "ಶೇಂಗಾ · ಸೆನ್ಸಾರ್ ಆಫ್‌ಲೈನ್",
    demo_inputs_title: "2. ಕ್ಷೇತ್ರದ ಅಂಶಗಳನ್ನು ಬದಲಾಯಿಸಿ",
    demo_crop_soil: "ಬೆಳೆ ಮತ್ತು ಮಣ್ಣಿನ ವಿಧ",
    demo_moisture_lbl: "ಮೂಲ-ವಲಯ ಮಣ್ಣಿನ ತೇವಾಂಶ",
    demo_freshness_lbl: "ಸೆನ್ಸಾರ್ ಸಂಪರ್ಕ ಮತ್ತು ತಾಜಾತನ",
    demo_fresh_opt: "ತಾಜಾ ಓದು (1 ಗಂಟೆ ಹಿಂದೆ)",
    demo_stale_opt: "ಹಳೆಯ ಡೇಟಾ (19 ಗಂಟೆ ಹಿಂದೆ — ಮಿತಿಗಿಂತ ಹಳೆಯದು)",
    demo_offline_opt: "ಸೆನ್ಸಾರ್ ಸಂಪರ್ಕ ಕಡಿತ (ಹಸ್ತಚಾಲಿತ ಪರಿಶೀಲನೆ ಅಗತ್ಯ)",
    demo_rain_lbl: "24 ಗಂಟೆ + ನಿರೀಕ್ಷಿತ ಮಳೆ",
    demo_leaf_lbl: "3. ಎಲೆಯ ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ",
    demo_upload_btn: "ಸ್ವಂತ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ",
    demo_run_btn: "AI ವಿಶ್ಲೇಷಣೆ ಚಾಲನೆ ಮಾಡಿ",
    demo_out_title: "AgriPulse ತಾರ್ಕಿಕ ವಿಶ್ಲೇಷಣೆ (ಪ್ರದರ್ಶನ ಫಲಿತಾಂಶ)",
    demo_stage_1: "ಹಂತ 1 · ಡೇಟಾ ಗುಣಮಟ್ಟ ಮತ್ತು ವಿಶ್ವಾಸಾರ್ಹತೆ",
    demo_stage_2: "ಹಂತ 2 · ಸೂಚನಾತ್ಮಕ ಸಸ್ಯ ಒತ್ತಡ ಅಂದಾಜು",
    demo_stage_3: "ಹಂತ 3 · ಸಲಹಾತ್ಮಕ ನೀರಾವರಿ ಮಾರ್ಗದರ್ಶಿ (ರೈತ ನಿಯಂತ್ರಣ)",
    demo_cta_full: "ಪೂರ್ಣ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ (ಡೆಮೊ ಲಾಗಿನ್)",

    // Benefits
    ben_heading: "ಪ್ರತಿ ಕೃಷಿ ಪಾತ್ರಕ್ಕೂ ಉಪಯುಕ್ತ",
    ben_sub: "ರೈತರು, ಕ್ಷೇತ್ರ ಕಾರ್ಮಿಕರು ಮತ್ತು ಕೃಷಿ ಸಲಹೆಗಾರರಿಗೆ ಪ್ರತ್ಯೇಕ ಅನುಮತಿಗಳು.",
    ben_1_title: "ಸಣ್ಣ ರೈತರು ಮತ್ತು ನಿರ್ವಾಹಕರು",
    ben_1_sub: "ದೈನಂದಿನ ಸ್ಪಷ್ಟ ಸ್ಥಿತಿ ಮತ್ತು ಪೂರ್ಣ ನಿಯಂತ್ರಣ",
    ben_1_desc: "ವಲಯಗಳನ್ನು ಹೋಲಿಸಿ, ತಾಜಾ ಮತ್ತು ಹಳೆಯ ಡೇಟಾ ಗುರುತಿಸಿ, ಮಳೆಯ ಮಾಹಿತಿ ನೋಡಿ ಮತ್ತು ವರದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.",
    ben_2_title: "ಕ್ಷೇತ್ರ ಕಾರ್ಮಿಕರು",
    ben_2_sub: "ಮೊಬೈಲ್‌ನಲ್ಲಿ ಸುಲಭ ಕ್ಷೇತ್ರ ನಮೂದು",
    ben_2_desc: "ತೇವಾಂಶ, ಎಲೆ ಫೋಟೋ ಮತ್ತು ಹಸ್ತಚಾಲಿತ ನೀರಾವರಿ ವಿವರಗಳನ್ನು ತ್ವರಿತವಾಗಿ ದಾಖಲಿಸಿ.",
    ben_3_title: "ಕೃಷಿ ಸಲಹೆಗಾರರು",
    ben_3_sub: "ಪಾರದರ್ಶಕ ಇತಿಹಾಸ ಮತ್ತು ದಾಖಲೆಗಳು",
    ben_3_desc: "ಸಮಯಮುದ್ರೆ ಸಹಿತ ತೇವಾಂಶ ರೇಖಾಚಿತ್ರಗಳು ಮತ್ತು ಸಸ್ಯ ಒತ್ತಡ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಸಲಹೆ ನೀಡಿ.",
    safeguard_prefix: "ಪಾರದರ್ಶಕ ಪ್ರೋಟೋಟೈಪ್ ಸುರಕ್ಷತೆಗಳು:",
    safeguard_text:
      "ಡೆಮೊ ಮೋಡ್‌ನಲ್ಲಿನ ಸೆನ್ಸಾರ್ ಮತ್ತು ಹವಾಮಾನ ಡೇಟಾವನ್ನು DEMO DATA ಎಂದು ಸ್ಪಷ್ಟವಾಗಿ ಗುರುತಿಸಲಾಗಿದೆ. AI ಫಲಿತಾಂಶಗಳು ಖಚಿತ ರೋಗನಿರ್ಣಯವಲ್ಲ ಮತ್ತು ಸ್ವಯಂಚಾಲಿತ ಪಂಪ್ ಚಾಲನೆ ಮಾಡುವುದಿಲ್ಲ.",

    // Auth
    auth_headline: "ಉತ್ತಮ ನೀರು ಮತ್ತು ಬೆಳೆ ನಿರ್ಧಾರಗಳಿಗಾಗಿ ಪ್ರಾಯೋಗಿಕ ಕ್ಷೇತ್ರ ದೃಷ್ಟಿ",
    auth_sub: "ನಿಮ್ಮ ಸ್ವಂತ ಖಾತೆಯೊಂದಿಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ ಅಥವಾ ಕರ್ನಾಟಕದ ಮಾದರಿ ಜಮೀನುಗಳನ್ನು 3 ಪಾತ್ರಗಳಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.",
    auth_tab_login: "ಸೈನ್ ಇನ್",
    auth_tab_reg: "ನೋಂದಣಿ",
    auth_tab_forgot: "ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಿ",
    auth_welcome: "ಮರಳಿ ಸ್ವಾಗತ",
    auth_welcome_sub: "ನಿಮ್ಮ ಜಮೀನು ಮೇಲ್ವಿಚಾರಣೆ ಖಾತೆಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    auth_create_title: "ಹೊಸ ಜಮೀನು ಖಾತೆ ರಚಿಸಿ",
    auth_create_sub: "ನಿಮ್ಮ ಜಮೀನು ಮತ್ತು ವಲಯಗಳನ್ನು ಮೊದಲಿನಿಂದ ಪ್ರಾರಂಭಿಸಿ.",
    auth_demo_title: "ತ್ವರಿತ ಡೆಮೊ ಪ್ರವೇಶ (ಮಾದರಿ ಡೇಟಾ)",

    // Dashboard & Pages
    page_dashboard: "ರೈತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    page_farms: "ಜಮೀನು ಮತ್ತು ವಲಯಗಳು",
    page_moisture: "ಮಣ್ಣಿನ ತೇವಾಂಶ ಮೇಲ್ವಿಚಾರಣೆ",
    page_stress: "AI ಸಸ್ಯ ಒತ್ತಡ ಮೇಲ್ವಿಚಾರಣೆ",
    page_guidance: "ಸ್ಮಾರ್ಟ್ ನೀರಾವರಿ ಮಾರ್ಗದರ್ಶಿ",
    page_alerts: "ಎಚ್ಚರಿಕೆಗಳು ಮತ್ತು ಸೂಚನೆಗಳು",
    page_history: "ಇತಿಹಾಸ ಮತ್ತು ವರದಿಗಳು",
    page_settings: "ಪ್ರೊಫೈಲ್ ಮತ್ತು ಸೆಟ್ಟಿಂಗ್‌ಗಳು",
    kpi_zones: "ಕ್ಷೇತ್ರಗಳು / ವಲಯಗಳು",
    kpi_status: "ಜಮೀನು ಸ್ಥಿತಿ",
    kpi_moisture: "ತಾಜಾ ತೇವಾಂಶ ಸರಾಸರಿ",
    kpi_alerts: "ಸಕ್ರಿಯ ಎಚ್ಚರಿಕೆಗಳು",
    kpi_weather: "ಹವಾಮಾನ ಸಂದರ್ಭ",
    zone_overview: "ಕ್ಷೇತ್ರ ಮತ್ತು ವಲಯ ಸ್ಥಿತಿ ಅವಲೋಕನ",
    zone_overview_sub: "ಪ್ರತಿ ವಲಯವು ಪ್ರತ್ಯೇಕ ಮಣ್ಣು, ಬೆಳೆ, ತೇವಾಂಶ ಮತ್ತು ಒತ್ತಡ ಸ್ಥಿತಿಯನ್ನು ತೋರಿಸುತ್ತದೆ.",
    manage_farms_btn: "ಜಮೀನು ನಿರ್ವಹಿಸಿ →",
    add_zone: "ವಲಯ ಸೇರಿಸಿ",
    record_reading: "ತೇವಾಂಶ ದಾಖಲಿಸಿ",
    log_observation: "ವೀಕ್ಷಣೆ ಸೇರಿಸಿ",
    inspect_zone: "ವಲಯ ಪರಿಶೀಲಿಸಿ",
    manual_reading: "+ ಹಸ್ತಚಾಲಿತ ಓದು",
    status_normal: "ಸಾಮಾನ್ಯ / ಪ್ರಸ್ತುತ ಎಚ್ಚರಿಕೆ ಇಲ್ಲ",
    status_needs_attention: "ಗಮನ ಅಗತ್ಯವಿದೆ",
    status_possible_stress: "ಸಂಭಾವ್ಯ ಸಸ್ಯ ಒತ್ತಡ",
    status_stale: "ಹಳೆಯ ಡೇಟಾ (Stale)",
    status_no_data: "ಡೇಟಾ ಇಲ್ಲ / ಸಂಪರ್ಕ ಕಡಿತ",
    save_settings: "ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ಉಳಿಸಿ",
    theme_pref_title: "ವಿನ್ಯಾಸ (ಥೀಮ್) ಮತ್ತು ಭಾಷೆ",
  },

  hi: {
    // Nav & Global Actions
    nav_dashboard: "डैशबोर्ड",
    nav_farms: "खेत और ज़ोन",
    nav_moisture: "मिट्टी की नमी",
    nav_stress: "पौधा तनाव AI",
    nav_guidance: "सिंचाई मार्गदर्शन",
    nav_alerts: "अलर्ट",
    nav_history: "इतिहास और रिपोर्ट",
    nav_settings: "प्रोफ़ाइल और सेटिंग्स",
    sign_out: "साइन आउट",
    sign_in: "साइन इन",
    get_started: "शुरू करें",
    open_dashboard: "डैशबोर्ड खोलें",
    log_moisture: "नमी दर्ज करें",
    stress_check: "तनाव जांच",
    dark_mode: "डार्क",
    light_mode: "लाइट",
    back_home: "← होम पेज पर वापस",

    // Landing
    land_problem_space: "समस्या क्षेत्र",
    land_how_it_works: "कार्य प्रणाली",
    land_ai_demo: "लाइव AI डेमो",
    land_benefits: "लाभ",
    hero_eyebrow: "स्मार्ट सिंचाई और पौधा तनाव निगरानी",
    hero_title: "ज़ोन-स्तरीय मिट्टी की नमी और शुरुआती पौधा तनाव मार्गदर्शन",
    hero_desc:
      "AgriPulse मिट्टी की नमी की जांच, मौसम और वर्षा संदर्भ, पौधे की फोटो अवलोकन और पारदर्शी निर्णय सहायता को एक सरल मंच पर लाता है—जिससे किसान हमेशा पूर्ण नियंत्रण में रहते हैं।",
    hero_cta_start: "निःशुल्क शुरू करें",
    hero_cta_demo: "इंटरैक्टिव डेमो देखें",
    hero_cta_ai: "लाइव AI आइडिया डेमो आज़माएँ",
    hero_trust_1: "✓ IoT सेंसर के साथ या उसके बिना काम करता है",
    hero_trust_2: "✓ स्पष्ट समय और डेमो लेबल",
    hero_trust_3: "✓ केवल सलाह — कोई स्वचालित पंप नियंत्रण नहीं",
    hero_card_title: "मल्टी-ज़ोन खेत दृश्यता",
    hero_card_sub: "हर ब्लॉक के लिए अलग फसल, मिट्टी और नमी की स्थिति",
    hero_card_badge: "किसान-नियंत्रित",

    // 6 Problems
    prob_heading: "छह वास्तविक कृषि चुनौतियों का समाधान",
    prob_sub: "छोटे किसानों और कृषि सलाहकारों के साथ हमारे इनोवेशन और डिज़ाइन थिंकिंग अध्ययन पर आधारित।",
    p1_title: "सूचना अंतर (Information Gap)",
    p1_desc: "स्पष्ट समय-मुहर और स्रोत लेबल के साथ ज़ोन-आधारित मिट्टी की नमी की जानकारी।",
    p2_title: "पहचान अंतर (Detection Gap)",
    p2_desc: "फोटो और लक्षण नोट्स से शुरुआती तनाव संकेत और संभावित वैकल्पिक कारण।",
    p3_title: "खेत विविधता (Field Variability)",
    p3_desc: "प्रत्येक ज़ोन अपनी मिट्टी, फसल, सिंचाई विधि और नमी सीमा को अलग ट्रैक करता है।",
    p4_title: "परिचालन बोझ (Operational Burden)",
    p4_desc: "तेज़ मैन्युअल प्रविष्टि, खोजने योग्य इतिहास और एक-क्लिक रिपोर्ट निर्यात।",
    p5_title: "संसाधन दबाव (Resource Pressure)",
    p5_desc: "वर्षा और मौसम संदर्भ के साथ सिंचाई समय पर सोच-समझकर निर्णय लेने में मदद।",
    p6_title: "भरोसा और पहुँच (Trust & Access)",
    p6_desc: "सरल भाषा, पुराने/ऑफ़लाइन डेटा की चेतावनी और मैन्युअल प्रविष्टि विकल्प।",

    // How it works
    how_heading: "AgriPulse कैसे काम करता है",
    how_sub: "पहली बार उपयोग करने वालों के लिए सरल, और प्रबंधकों व सलाहकारों के लिए व्यवस्थित।",
    step1_title: "खेत और अलग ज़ोन बनाएँ",
    step1_desc: "फसल, मिट्टी के प्रकार और सिंचाई विधि के अनुसार अलग-अलग ज़ोन सेट करें।",
    step2_title: "नमी और मौसम दर्ज करें",
    step2_desc: "मैन्युअल फील्ड जांच या सिम्युलेटेड सेंसर डेटा को मौसम के साथ देखें।",
    step3_title: "सांकेतिक तनाव जांच करें",
    step3_desc: "पौधे की फोटो और लक्षण जोड़कर विश्वास स्तर और अन्य संभावित कारण जानें।",
    step4_title: "किसान नियंत्रण के साथ निर्णय लें",
    step4_desc: "स्पष्ट सिंचाई सलाह पढ़ें, अलर्ट स्वीकार करें और मौसमी रिपोर्ट डाउनलोड करें।",

    // Interactive AI Concept Demonstration
    demo_badge: "इंटरैक्टिव AI अवधारणा प्रदर्शन",
    demo_heading: "देखें AgriPulse मिट्टी, मौसम और पत्ती की फोटो का विश्लेषण कैसे करता है",
    demo_sub:
      "खाता बनाए बिना नीचे खेत की स्थितियाँ बदलकर देखें कि सिस्टम डेटा गुणवत्ता, पौधा तनाव अनिश्चितता और सतर्क सिंचाई मार्गदर्शन कैसे तैयार करता है।",
    demo_presets_label: "1. तैयार परिदृश्य चुनें:",
    demo_preset_1: "टमाटर · सूखा और पत्तियाँ मुड़ना",
    demo_preset_2: "मक्का · पुराना सेंसर और वर्षा",
    demo_preset_3: "रागी · स्वस्थ फसल और वर्षा पूर्वानुमान",
    demo_preset_4: "मूंगफली · सेंसर ऑफ़लाइन",
    demo_inputs_title: "2. खेत के पैरामीटर बदलें",
    demo_crop_soil: "फसल और मिट्टी का प्रकार",
    demo_moisture_lbl: "जड़-क्षेत्र मिट्टी की नमी",
    demo_freshness_lbl: "सेंसर कनेक्टिविटी और ताज़गी",
    demo_fresh_opt: "ताज़ा रीडिंग (1 घंटे पहले)",
    demo_stale_opt: "पुरानी रीडिंग (19 घंटे पहले — 12h सीमा से अधिक)",
    demo_offline_opt: "सेंसर डिस्कनेक्ट (मैन्युअल जांच आवश्यक)",
    demo_rain_lbl: "24 घंटे + पूर्वानुमान वर्षा",
    demo_leaf_lbl: "3. पत्ती की फोटो चुनें या अपलोड करें",
    demo_upload_btn: "कस्टम फोटो अपलोड करें",
    demo_run_btn: "AI विश्लेषण चलाएँ",
    demo_out_title: "AgriPulse तर्क पाइपलाइन (डेमो आउटपुट)",
    demo_stage_1: "चरण 1 · डेटा गुणवत्ता और स्रोत जांच",
    demo_stage_2: "चरण 2 · सांकेतिक पौधा तनाव आकलन",
    demo_stage_3: "चरण 3 · सलाहकार सिंचाई मार्गदर्शन (किसान नियंत्रण)",
    demo_cta_full: "पूर्ण डैशबोर्ड खोलें (डेमो लॉगिन)",

    // Benefits
    ben_heading: "खेत की हर भूमिका के लिए निर्मित",
    ben_sub: "किसानों, खेत कार्यकर्ताओं और कृषि सलाहकारों के लिए भूमिका-आधारित पहुँच।",
    ben_1_title: "छोटे किसान और प्रबंधक",
    ben_1_sub: "स्पष्ट दैनिक स्थिति और पूर्ण नियंत्रण",
    ben_1_desc: "ज़ोन की तुलना करें, ताज़ा बनाम पुराना डेटा देखें, वर्षा संदर्भ जाँचें और रिपोर्ट निर्यात करें।",
    ben_2_title: "खेत कार्यकर्ता",
    ben_2_sub: "मोबाइल से आसान फील्ड प्रविष्टि",
    ben_2_desc: "मैन्युअल नमी जांच, पत्तियों की फोटो, सिंचाई चक्र और अलर्ट जल्दी दर्ज करें।",
    ben_3_title: "कृषि सलाहकार",
    ben_3_sub: "पारदर्शी इतिहास और डेटा स्रोत",
    ben_3_desc: "समय-मुहर वाले नमी ग्राफ़ और अनिश्चितता-लेबल वाली तनाव जांच देखकर सटीक सलाह दें।",
    safeguard_prefix: "पारदर्शी प्रोटोटाइप सुरक्षा:",
    safeguard_text:
      "डेमो मोड में सेंसर और मौसम डेटा स्पष्ट रूप से DEMO DATA लेबल के साथ दिखाया जाता है। AI आकलन पक्का रोग निदान नहीं है और कोई पंप अपने आप चालू नहीं होता।",

    // Auth
    auth_headline: "बेहतर पानी और फसल निर्णयों के लिए व्यावहारिक खेत दृश्यता",
    auth_sub: "अपने खाते से साइन इन करें या तीन भूमिकाओं में हमारे नमूना खेतों का अनुभव करें।",
    auth_tab_login: "साइन इन",
    auth_tab_reg: "रजिस्टर करें",
    auth_tab_forgot: "पासवर्ड रीसेट",
    auth_welcome: "वापसी पर स्वागत है",
    auth_welcome_sub: "अपने खेत निगरानी कार्यक्षेत्र में प्रवेश करने के लिए साइन इन करें।",
    auth_create_title: "अपना खेत खाता बनाएँ",
    auth_create_sub: "अपने खेतों, ज़ोन और मैन्युअल या डेमो ट्रैकिंग से शुरुआत करें।",
    auth_demo_title: "त्वरित डेमो एक्सेस (नमूना डेटा)",

    // Dashboard & Pages
    page_dashboard: "किसान डैशबोर्ड",
    page_farms: "खेत और ज़ोन",
    page_moisture: "मिट्टी की नमी निगरानी",
    page_stress: "AI पौधा तनाव निगरानी",
    page_guidance: "स्मार्ट सिंचाई मार्गदर्शन",
    page_alerts: "अलर्ट और सूचनाएँ",
    page_history: "इतिहास और रिपोर्ट",
    page_settings: "प्रोफ़ाइल और सेटिंग्स",
    kpi_zones: "खेत / ज़ोन",
    kpi_status: "खेत की स्थिति",
    kpi_moisture: "ताज़ा औसत नमी",
    kpi_alerts: "सक्रिय अलर्ट",
    kpi_weather: "मौसम संदर्भ",
    zone_overview: "खेत और ज़ोन स्थिति सारांश",
    zone_overview_sub: "प्रत्येक ज़ोन अलग मिट्टी, फसल, नमी की ताज़गी और तनाव स्थिति दिखाता है।",
    manage_farms_btn: "खेत और ज़ोन प्रबंधित करें →",
    add_zone: "ज़ोन जोड़ें",
    record_reading: "रीडिंग दर्ज करें",
    log_observation: "अवलोकन जोड़ें",
    inspect_zone: "ज़ोन देखें",
    manual_reading: "+ मैन्युअल रीडिंग",
    status_normal: "सामान्य / कोई सक्रिय अलर्ट नहीं",
    status_needs_attention: "ध्यान देने की आवश्यकता",
    status_possible_stress: "संभावित पौधा तनाव",
    status_stale: "डेटा पुराना (Stale)",
    status_no_data: "डेटा उपलब्ध नहीं / ऑफ़लाइन",
    save_settings: "सेटिंग्स सहेजें",
    theme_pref_title: "थीम (डार्क/लाइट) और भाषा",
  },
};

export function t(key, lang = "en") {
  const code = DICT[lang] ? lang : "en";
  return DICT[code][key] || DICT.en[key] || key;
}

export function translateStatusLabel(statusCode, fallback, lang = "en") {
  const map = {
    normal: "status_normal",
    needs_attention: "status_needs_attention",
    possible_stress: "status_possible_stress",
    stale: "status_stale",
    no_data: "status_no_data",
  };
  const key = map[statusCode];
  if (key) return t(key, lang);
  return fallback || statusCode;
}
