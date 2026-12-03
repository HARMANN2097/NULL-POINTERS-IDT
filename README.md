# AgriPulse — AI-Based Smart Irrigation & Plant Stress Monitoring

Academic prototype developed by **Team NULL POINTERS** for **Innovation and Design Thinking (`1BIDTL108`)** at the **Department of CSE, BMS Institute of Technology and Management**.

**Team Members:** AAKANKSHA · CHANDANA.R. · SHIVALI SHAILENDRA · HARMAAN SINGH

---

## Quick Start & Execution

This project runs locally with **Python 3** standard library + **SQLite** (zero external `npm` or `pip` installs required):

```bash
python3 app.py
```

Then open **http://127.0.0.1:8000** in your browser.

Optional flags:
- `python3 app.py --port 8080` — run on a custom port
- `python3 app.py --check` — initialize SQLite database and verify static files without starting the server

### Demo Accounts
You can click **Try Interactive Demo** on the landing page or sign in on the Auth page (`password: demo1234`):
- **Farmer / Farm Manager:** `farmer@agripulse.demo` (Full farm/zone setup, thresholds, readings, guidance, alerts, reports, settings)
- **Farm Worker:** `worker@agripulse.demo` (Field readings, observations, manual irrigation logs, alert acknowledgements)
- **Agricultural Adviser:** `adviser@agripulse.demo` (Read-only farm history/trends review + advisory observation notes)

---

## Implemented Technology Stack

- **Backend:** Python 3 (`http.server.ThreadingHTTPServer`), modular REST JSON API (`server/api.py`, `server/services.py`, `server/auth.py`, `server/config.py`)
- **Database & Storage:** SQLite (`server/db.py`, persisted in `data/agripulse.db`) + local plant photo uploads (`uploads/`)
- **Authentication & Security:** `PBKDF2-HMAC-SHA256` password hashing, persistent bearer session tokens, role-based access control (`farmer`, `worker`, `adviser`), and input/upload validation
- **Frontend:** Modular HTML5 + ES6 JavaScript modules (`static/js/pages/*`, `static/js/components.js`) + responsive custom CSS design system (`static/css/styles.css`) + interactive SVG charts (`static/js/charts.js`) + inline SVG icons (`static/js/icons.js`)

---

## Important Product Guardrails

- **Advisory Only:** No automatic irrigation pump or valve hardware control is implemented. Farmers remain in full control.
- **Explicit Demo Labelling:** Simulated sensor readings and weather snapshots are explicitly tagged `DEMO DATA` / `DEMO WEATHER SNAPSHOT`.
- **Honest Data Quality:** Stale readings (beyond a zone's freshness window), disconnected sensors, and missing readings are visibly flagged rather than presented as valid current conditions.
- **Indicative Plant Stress Checks:** Plant image assessments run a clearly labelled local demonstration heuristic (`AgriPulse-Demo-Heuristic-v1`) that communicates uncertainty, alternative causes, and limitations rather than claiming guaranteed diagnoses.

---

## External Integrations Required for Production

- **IoT Soil Moisture Gateway / MQTT / LoRaWAN:** To replace `DEMO_SIMULATED` and `MANUAL_ONLY` data with live field probes.
- **Weather Forecast API (e.g., IMD / OpenWeatherMap):** To replace `DEMO WEATHER SNAPSHOT` with live hyper-local forecasts.
- **Trained Plant Pathology / Stress Vision Model API:** To replace `AgriPulse-Demo-Heuristic-v1` with an agronomically validated ML service.
- **Email / SMS OTP Provider:** To deliver password resets and out-of-band farmer alerts over SMS/WhatsApp.
- **Cloud Database & Object Storage (e.g., Supabase PostgreSQL + S3):** For multi-device cloud synchronization and offline-first PWA background sync.
