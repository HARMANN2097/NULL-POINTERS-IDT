"""SQLite schema initialization, connection management, and realistic demo seeding."""

from datetime import datetime, timedelta, timezone
import sqlite3

from .auth import hash_password
from .config import DATA_DIR, DB_PATH, ROLE_ADVISER, ROLE_FARMER, ROLE_WORKER, UPLOAD_DIR


def get_connection() -> sqlite3.Connection:
    """Open a SQLite connection with foreign keys and Row factory enabled."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'farmer',
    phone TEXT DEFAULT '',
    preferred_farm_id INTEGER,
    units_moisture TEXT NOT NULL DEFAULT '% VWC',
    units_area TEXT NOT NULL DEFAULT 'acres',
    units_temp TEXT NOT NULL DEFAULT 'C',
    units_volume TEXT NOT NULL DEFAULT 'liters',
    language TEXT NOT NULL DEFAULT 'en',
    notify_low_moisture INTEGER NOT NULL DEFAULT 1,
    notify_high_moisture INTEGER NOT NULL DEFAULT 1,
    notify_stress INTEGER NOT NULL DEFAULT 1,
    notify_stale INTEGER NOT NULL DEFAULT 1,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reset_code TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS farms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    district TEXT DEFAULT '',
    state TEXT DEFAULT '',
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    total_area REAL DEFAULT 0,
    area_unit TEXT NOT NULL DEFAULT 'acres',
    notes TEXT DEFAULT '',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS farm_members (
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    member_role TEXT NOT NULL,
    PRIMARY KEY (farm_id, user_id)
);

CREATE TABLE IF NOT EXISTS zones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    crop TEXT NOT NULL,
    soil_type TEXT NOT NULL,
    area REAL DEFAULT 1.0,
    area_unit TEXT NOT NULL DEFAULT 'acres',
    planting_date TEXT DEFAULT '',
    irrigation_method TEXT DEFAULT 'Drip',
    moisture_low REAL NOT NULL DEFAULT 28.0,
    moisture_high REAL NOT NULL DEFAULT 68.0,
    freshness_hours INTEGER NOT NULL DEFAULT 12,
    sensor_mode TEXT NOT NULL DEFAULT 'DEMO_SIMULATED',
    sensor_id TEXT DEFAULT '',
    calibration_note TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    sensor_id TEXT DEFAULT '',
    value REAL NOT NULL,
    unit TEXT NOT NULL DEFAULT '% VWC',
    source_type TEXT NOT NULL DEFAULT 'MANUAL',
    status_flag TEXT NOT NULL DEFAULT 'VALID',
    calibration_note TEXT DEFAULT '',
    entered_by TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    recorded_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS observations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    observation_type TEXT NOT NULL,
    symptoms TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    image_path TEXT DEFAULT '',
    is_demo INTEGER NOT NULL DEFAULT 0,
    observed_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assessments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    observation_id INTEGER REFERENCES observations(id) ON DELETE SET NULL,
    crop TEXT NOT NULL,
    symptoms_input TEXT DEFAULT '',
    image_path TEXT DEFAULT '',
    model_version TEXT NOT NULL DEFAULT 'AgriPulse-Demo-Heuristic-v1',
    stress_label TEXT NOT NULL,
    confidence_level TEXT NOT NULL,
    confidence_score INTEGER NOT NULL,
    explanation TEXT NOT NULL,
    alternative_causes TEXT NOT NULL,
    limitations TEXT NOT NULL,
    recommendations TEXT NOT NULL,
    user_feedback TEXT DEFAULT '',
    corrected_crop TEXT DEFAULT '',
    is_demo INTEGER NOT NULL DEFAULT 1,
    assessed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS irrigation_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    method TEXT NOT NULL,
    duration_minutes INTEGER DEFAULT 0,
    volume_liters REAL DEFAULT 0,
    decision_basis TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    irrigated_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_id INTEGER NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    severity TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    acknowledged_by TEXT DEFAULT '',
    acknowledged_at TEXT DEFAULT '',
    dismissed_at TEXT DEFAULT '',
    action_note TEXT DEFAULT '',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS weather_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    location_label TEXT NOT NULL,
    temperature_c REAL,
    humidity_pct REAL,
    rainfall_mm_24h REAL DEFAULT 0,
    forecast_rain_mm REAL DEFAULT 0,
    condition TEXT DEFAULT '',
    wind_kph REAL DEFAULT 0,
    source_label TEXT NOT NULL DEFAULT 'DEMO WEATHER SNAPSHOT',
    is_available INTEGER NOT NULL DEFAULT 1,
    is_demo INTEGER NOT NULL DEFAULT 1,
    recorded_at TEXT NOT NULL
);
"""


def _ts(now: datetime, days_ago: float = 0, hours_ago: float = 0) -> str:
    return (now - timedelta(days=days_ago, hours=hours_ago)).isoformat(timespec="seconds")


def init_db(force_reseed_demo: bool = False) -> None:
    """Create schema tables if missing and seed demo records when database is empty."""
    conn = get_connection()
    try:
        conn.executescript(SCHEMA_SQL)
        conn.commit()

        existing_demo = conn.execute("SELECT COUNT(*) AS cnt FROM users WHERE is_demo = 1").fetchone()["cnt"]
        if force_reseed_demo:
            conn.execute("DELETE FROM farms WHERE is_demo = 1")
            conn.execute("DELETE FROM users WHERE is_demo = 1")
            conn.commit()
            existing_demo = 0

        if existing_demo == 0:
            _seed_demo_data(conn)
    finally:
        conn.close()


def _seed_demo_data(conn: sqlite3.Connection) -> None:
    """Populate realistic academic demonstration data clearly flagged as DEMO."""
    now = datetime.now(timezone.utc)
    demo_pw_hash = hash_password("demo1234")

    # 1. Demo Users (3 PRD roles)
    users = [
        ("Rajesh Gowda", "farmer@agripulse.demo", demo_pw_hash, ROLE_FARMER, "+91 98450 11223", 1, _ts(now, days_ago=14)),
        ("Kavitha M.", "worker@agripulse.demo", demo_pw_hash, ROLE_WORKER, "+91 98450 44556", 1, _ts(now, days_ago=12)),
        ("Dr. Anand Rao", "adviser@agripulse.demo", demo_pw_hash, ROLE_ADVISER, "+91 99001 77889", 1, _ts(now, days_ago=10)),
    ]
    user_ids = {}
    for name, email, pw_hash, role, phone, is_demo, created_at in users:
        cur = conn.execute(
            """
            INSERT INTO users (name, email, password_hash, role, phone, is_demo, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (name, email, pw_hash, role, phone, is_demo, created_at),
        )
        user_ids[role] = cur.lastrowid

    farmer_id = user_ids[ROLE_FARMER]
    worker_id = user_ids[ROLE_WORKER]
    adviser_id = user_ids[ROLE_ADVISER]

    # 2. Demo Farms
    farm1_id = conn.execute(
        """
        INSERT INTO farms (owner_id, name, location, district, state, timezone, total_area, area_unit, notes, is_demo, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        """,
        (
            farmer_id,
            "Nandi Valley Homestead Farm (DEMO)",
            "Doddaballapur, Karnataka",
            "Bengaluru Rural",
            "Karnataka",
            "Asia/Kolkata",
            6.5,
            "acres",
            "Mixed smallholder farm demonstrating multi-zone soil and crop variability.",
            _ts(now, days_ago=14),
            _ts(now, hours_ago=1),
        ),
    ).lastrowid

    farm2_id = conn.execute(
        """
        INSERT INTO farms (owner_id, name, location, district, state, timezone, total_area, area_unit, notes, is_demo, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        """,
        (
            farmer_id,
            "Kolar Dryland Plot (DEMO)",
            "Malur, Karnataka",
            "Kolar",
            "Karnataka",
            "Asia/Kolkata",
            4.0,
            "acres",
            "Manual-entry demonstration farm with no automated sensor hardware installed.",
            _ts(now, days_ago=10),
            _ts(now, hours_ago=2),
        ),
    ).lastrowid

    # Link all 3 demo roles to both demo farms
    for fid in (farm1_id, farm2_id):
        conn.execute("INSERT INTO farm_members (farm_id, user_id, member_role) VALUES (?, ?, ?)", (fid, farmer_id, ROLE_FARMER))
        conn.execute("INSERT INTO farm_members (farm_id, user_id, member_role) VALUES (?, ?, ?)", (fid, worker_id, ROLE_WORKER))
        conn.execute("INSERT INTO farm_members (farm_id, user_id, member_role) VALUES (?, ?, ?)", (fid, adviser_id, ROLE_ADVISER))

    conn.execute("UPDATE users SET preferred_farm_id = ? WHERE is_demo = 1", (farm1_id,))

    # 3. Zones demonstrating P3 Field Variability & PRD Section 13 states
    zone_defs = [
        # Farm 1: 4 distinct zones
        (farm1_id, "Zone A - North Terrace", "Ragi (Finger Millet)", "Red Loam", 2.0, "acres", "2026-10-12", "Drip", 25.0, 60.0, 12, "DEMO_SIMULATED", "SN-NV-01", "Calibrated Oct 2026 (depth 15 cm)"),
        (farm1_id, "Zone B - East Polyhouse Plot", "Tomato", "Sandy Loam", 1.2, "acres", "2026-10-28", "Drip", 30.0, 65.0, 12, "DEMO_SIMULATED", "SN-NV-02", "Calibrated Oct 2026 (sandy root zone)"),
        (farm1_id, "Zone C - Lower Canal Basin", "Maize", "Black Clay (Vertisol)", 2.1, "acres", "2026-10-05", "Furrow", 28.0, 65.0, 12, "DEMO_SIMULATED", "SN-NV-03", "Battery low - last sync delayed"),
        (farm1_id, "Zone D - West Ridge Orchard", "Groundnut", "Laterite Soil", 1.2, "acres", "2026-11-02", "Sprinkler", 24.0, 58.0, 12, "DISCONNECTED", "SN-NV-04", "Gateway offline - manual inspection needed"),
        # Farm 2: 2 manual-workflow zones
        (farm2_id, "Plot 1 - Drip Block", "Chilli", "Red Loam", 2.5, "acres", "2026-10-20", "Drip", 28.0, 62.0, 24, "MANUAL_ONLY", "", "Manual soil feel & tensiometer check"),
        (farm2_id, "Plot 2 - Borewell Patch", "Onion", "Sandy Loam", 1.5, "acres", "2026-11-18", "Sprinkler", 30.0, 64.0, 24, "MANUAL_ONLY", "", "Awaiting first baseline entry"),
    ]
    zone_ids = []
    for z in zone_defs:
        cur = conn.execute(
            """
            INSERT INTO zones (
                farm_id, name, crop, soil_type, area, area_unit, planting_date, irrigation_method,
                moisture_low, moisture_high, freshness_hours, sensor_mode, sensor_id, calibration_note,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (*z, _ts(now, days_ago=14), _ts(now, hours_ago=1)),
        )
        zone_ids.append(cur.lastrowid)

    z_a, z_b, z_c, z_d, z_k1, z_k2 = zone_ids

    # 4. 14-day Soil Moisture History
    # Zone A: Healthy steady 39-44%
    a_series = [42.1, 41.0, 39.8, 38.6, 44.5, 43.2, 42.0, 40.5, 39.2, 43.8, 42.6, 41.7, 41.1, 42.4]
    # Zone B: Declining into low moisture stress (down to 21.4%)
    b_series = [45.0, 43.2, 40.8, 38.5, 36.1, 34.4, 32.8, 30.9, 29.2, 27.6, 26.1, 24.4, 22.8, 21.4]
    # Zone C: High moisture in black clay, then stale (last reading 19h ago)
    c_series = [48.2, 47.0, 49.5, 52.1, 56.4, 59.0, 61.2, 64.0, 66.8, 68.4, 69.5, 70.1, 71.2]
    # Zone D: Disconnected 4 days ago
    d_series = [36.4, 35.1, 33.8, 32.0, 31.2]

    for idx, val in enumerate(a_series):
        days_back = len(a_series) - 1 - idx
        hours_back = 1 if days_back == 0 else 0
        conn.execute(
            """
            INSERT INTO readings (zone_id, sensor_id, value, unit, source_type, status_flag, calibration_note, entered_by, notes, recorded_at, created_at)
            VALUES (?, 'SN-NV-01', ?, '% VWC', 'DEMO_SIMULATED', 'VALID', 'Depth 15 cm', 'Simulated Sensor Feed', 'Routine automated interval (DEMO)', ?, ?)
            """,
            (z_a, val, _ts(now, days_ago=days_back, hours_ago=hours_back), _ts(now, days_ago=days_back, hours_ago=hours_back)),
        )

    for idx, val in enumerate(b_series):
        days_back = len(b_series) - 1 - idx
        hours_back = 1 if days_back == 0 else 0
        conn.execute(
            """
            INSERT INTO readings (zone_id, sensor_id, value, unit, source_type, status_flag, calibration_note, entered_by, notes, recorded_at, created_at)
            VALUES (?, 'SN-NV-02', ?, '% VWC', 'DEMO_SIMULATED', 'VALID', 'Root-zone probe', 'Simulated Sensor Feed', 'Drying trend in sandy loam (DEMO)', ?, ?)
            """,
            (z_b, val, _ts(now, days_ago=days_back, hours_ago=hours_back), _ts(now, days_ago=days_back, hours_ago=hours_back)),
        )

    for idx, val in enumerate(c_series):
        # Last entry is 19 hours ago -> triggers STALE (freshness_hours=12)
        days_back = len(c_series) - idx
        hours_back = 19 if idx == len(c_series) - 1 else 0
        ts = _ts(now, hours_ago=19) if idx == len(c_series) - 1 else _ts(now, days_ago=days_back)
        conn.execute(
            """
            INSERT INTO readings (zone_id, sensor_id, value, unit, source_type, status_flag, calibration_note, entered_by, notes, recorded_at, created_at)
            VALUES (?, 'SN-NV-03', ?, '% VWC', 'DEMO_SIMULATED', 'VALID', 'Basin clay probe', 'Simulated Sensor Feed', 'Elevated moisture after canal runoff (DEMO)', ?, ?)
            """,
            (z_c, val, ts, ts),
        )

    for idx, val in enumerate(d_series):
        days_back = 8 - idx
        conn.execute(
            """
            INSERT INTO readings (zone_id, sensor_id, value, unit, source_type, status_flag, calibration_note, entered_by, notes, recorded_at, created_at)
            VALUES (?, 'SN-NV-04', ?, '% VWC', 'DEMO_SIMULATED', 'VALID', 'Last packet before gateway outage', 'Simulated Sensor Feed', 'Pre-disconnection reading (DEMO)', ?, ?)
            """,
            (z_d, val, _ts(now, days_ago=days_back), _ts(now, days_ago=days_back)),
        )

    # Kolar Farm Plot 1: Manual entry history
    for days_back, val in [(6, 35.0), (4, 33.4), (2, 40.2), (0, 38.5)]:
        hrs = 2 if days_back == 0 else 0
        conn.execute(
            """
            INSERT INTO readings (zone_id, sensor_id, value, unit, source_type, status_flag, calibration_note, entered_by, notes, recorded_at, created_at)
            VALUES (?, 'MANUAL-FIELD', ?, '% VWC', 'MANUAL', 'VALID', 'Handheld probe check', 'Rajesh Gowda', 'Manual morning field reading', ?, ?)
            """,
            (z_k1, val, _ts(now, days_ago=days_back, hours_ago=hrs), _ts(now, days_ago=days_back, hours_ago=hrs)),
        )

    # 5. Observations & Sample Indicative Assessment
    obs_b_id = conn.execute(
        """
        INSERT INTO observations (zone_id, user_id, observation_type, symptoms, notes, image_path, is_demo, observed_at, created_at)
        VALUES (?, ?, 'Leaf & Soil Check', 'Mild afternoon leaf curling, dry topsoil crust', 'Lower tomato leaves showing slight upward curl around midday; soil feels dry at 5 cm.', '/static/images/sample-wilting-leaf.jpg', 1, ?, ?)
        """,
        (z_b, worker_id, _ts(now, hours_ago=3), _ts(now, hours_ago=3)),
    ).lastrowid

    conn.execute(
        """
        INSERT INTO observations (zone_id, user_id, observation_type, symptoms, notes, image_path, is_demo, observed_at, created_at)
        VALUES (?, ?, 'Routine Canopy Walk', 'Uniform green foliage', 'Ragi crop canopy looks uniform with good tillering; soil remains lightly moist.', '/static/images/sample-healthy-leaf.jpg', 1, ?, ?)
        """,
        (z_a, farmer_id, _ts(now, days_ago=1, hours_ago=4), _ts(now, days_ago=1, hours_ago=4)),
    )

    conn.execute(
        """
        INSERT INTO observations (zone_id, user_id, observation_type, symptoms, notes, image_path, is_demo, observed_at, created_at)
        VALUES (?, ?, 'Advisory Follow-up', 'Edge yellowing on sample leaf', 'Observed slight marginal chlorosis near canal edge; could relate to root saturation or nitrogen leaching.', '/static/images/sample-chlorosis-leaf.jpg', 1, ?, ?)
        """,
        (z_c, adviser_id, _ts(now, days_ago=2), _ts(now, days_ago=2)),
    )

    conn.execute(
        """
        INSERT INTO assessments (
            zone_id, user_id, observation_id, crop, symptoms_input, image_path, model_version,
            stress_label, confidence_level, confidence_score, explanation, alternative_causes,
            limitations, recommendations, user_feedback, corrected_crop, is_demo, assessed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
        """,
        (
            z_b,
            farmer_id,
            obs_b_id,
            "Tomato",
            "Mild afternoon leaf curling, dry topsoil crust",
            "/static/images/sample-wilting-leaf.png",
            "AgriPulse-Demo-Heuristic-v1",
            "Possible Moisture / Heat Stress Indicator (Demo Estimate)",
            "Moderate (Indicative Only)",
            64,
            "Visual leaf curling combined with reported dry topsoil and low Zone B moisture (21.4% VWC) is consistent with possible early water deficit stress.",
            "Midday heat/transpiration lag, early root-feeding pests, viral leaf curl, or transplant shock can present similar curling symptoms.",
            "DEMO HEURISTIC ESTIMATE ONLY: Not a laboratory or clinical plant-disease diagnosis. Lighting, angle, and overlapping abiotic/biotic stresses limit certainty.",
            "Inspect soil moisture at 10-15 cm depth by hand before irrigating; check leaf undersides for whiteflies/mites; consult an agricultural adviser if curling persists after re-hydration.",
            "",
            "",
            _ts(now, hours_ago=3),
        ),
    )

    # 6. Irrigation Logs (manual farmer records - never automated commands)
    irrigation_entries = [
        (z_a, farmer_id, "Drip", 45, 1100, "Moisture dipped to 38.6% before dry forecast", "Morning drip cycle completed manually", _ts(now, days_ago=9)),
        (z_a, worker_id, "Drip", 40, 950, "Scheduled root-zone top-up", "Valve opened 06:30–07:10", _ts(now, days_ago=4)),
        (z_b, worker_id, "Drip", 30, 680, "Early tomato establishment support", "Manual check post-cycle looked even", _ts(now, days_ago=6)),
        (z_c, farmer_id, "Furrow", 60, 2200, "Pre-tasseling irrigation prior to local showers", "Heavy rain occurred next evening", _ts(now, days_ago=5)),
        (z_k1, farmer_id, "Drip", 35, 820, "Manual probe showed 33.4% in sandy red loam", "Logged after morning walk", _ts(now, days_ago=2)),
    ]
    for entry in irrigation_entries:
        conn.execute(
            """
            INSERT INTO irrigation_logs (zone_id, user_id, method, duration_minutes, volume_liters, decision_basis, notes, irrigated_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (*entry, entry[7]),
        )

    # 7. Weather Snapshots (7 days history for Rainfall Trend chart + current conditions)
    # Clearly marked DEMO WEATHER SNAPSHOT
    weather_rows_f1 = [
        (6, 26.5, 64, 0.0, 2.0, "Partly Cloudy", 11.0),
        (5, 25.0, 74, 14.5, 8.0, "Moderate Evening Showers", 14.0),
        (4, 24.8, 78, 6.2, 4.0, "Light Rain", 10.0),
        (3, 27.2, 62, 0.0, 0.0, "Clear & Warm", 9.0),
        (2, 28.4, 56, 0.0, 0.0, "Sunny & Dry Breeze", 13.0),
        (1, 29.1, 51, 0.0, 1.5, "Warm & Dry", 15.0),
        (0, 28.6, 54, 0.0, 3.0, "Partly Cloudy (Light Evening Chance)", 12.0),
    ]
    for days_back, temp, hum, rain24, f_rain, cond, wind in weather_rows_f1:
        ts = _ts(now, days_ago=days_back, hours_ago=1 if days_back == 0 else 0)
        conn.execute(
            """
            INSERT INTO weather_snapshots (
                farm_id, location_label, temperature_c, humidity_pct, rainfall_mm_24h,
                forecast_rain_mm, condition, wind_kph, source_label, is_available, is_demo, recorded_at
            ) VALUES (?, 'Doddaballapur, Bengaluru Rural (DEMO)', ?, ?, ?, ?, ?, ?, 'DEMO WEATHER SNAPSHOT', 1, 1, ?)
            """,
            (farm1_id, temp, hum, rain24, f_rain, cond, wind, ts),
        )

    weather_rows_f2 = [
        (3, 28.0, 58, 0.0, 0.0, "Clear", 12.0),
        (2, 28.9, 53, 0.0, 0.0, "Sunny", 14.0),
        (1, 29.6, 49, 0.0, 0.0, "Warm & Breezy", 16.0),
        (0, 29.2, 50, 0.0, 0.0, "Sunny & Dry", 14.0),
    ]
    for days_back, temp, hum, rain24, f_rain, cond, wind in weather_rows_f2:
        ts = _ts(now, days_ago=days_back, hours_ago=1 if days_back == 0 else 0)
        conn.execute(
            """
            INSERT INTO weather_snapshots (
                farm_id, location_label, temperature_c, humidity_pct, rainfall_mm_24h,
                forecast_rain_mm, condition, wind_kph, source_label, is_available, is_demo, recorded_at
            ) VALUES (?, 'Malur, Kolar (DEMO)', ?, ?, ?, ?, ?, ?, 'DEMO WEATHER SNAPSHOT', 1, 1, ?)
            """,
            (farm2_id, temp, hum, rain24, f_rain, cond, wind, ts),
        )

    # 8. Alerts (representing all 6 PRD alert categories, including active + historical acknowledged)
    alerts_seed = [
        (z_b, "Low Soil Moisture", "critical", "Zone B moisture dropped to 21.4% VWC (DEMO), below the 30.0% Tomato threshold.", "active", "", "", "", "", 1, _ts(now, hours_ago=1)),
        (z_b, "Possible Plant Stress", "warning", "Observation & indicative check noted midday leaf curling in Tomato canopy.", "active", "", "", "", "", 1, _ts(now, hours_ago=3)),
        (z_c, "Stale Readings", "warning", "Latest reading from SN-NV-03 is 19h old (exceeds 12h freshness window).", "active", "", "", "", "", 1, _ts(now, hours_ago=6)),
        (z_c, "Unusually High Moisture", "warning", "Last valid reading was 71.2% VWC (above 65.0% threshold) in Black Clay soil.", "active", "", "", "", "", 1, _ts(now, hours_ago=19)),
        (z_d, "Sensor Disconnection", "critical", "Sensor SN-NV-04 has not reported for over 4 days. Switch to manual check.", "active", "", "", "", "", 1, _ts(now, days_ago=1)),
        (z_k2, "Missing Data", "info", "No soil moisture readings recorded yet for Plot 2 - Borewell Patch (Onion).", "active", "", "", "", "", 1, _ts(now, days_ago=2)),
        (z_a, "Low Soil Moisture", "warning", "Zone A dipped near threshold earlier; resolved after manual drip check.", "acknowledged", "Rajesh Gowda", _ts(now, days_ago=4), "", "Ran 40-min morning drip cycle and confirmed soil moisture recovery.", 1, _ts(now, days_ago=5)),
    ]
    for a in alerts_seed:
        conn.execute(
            """
            INSERT INTO alerts (
                zone_id, category, severity, reason, status, acknowledged_by,
                acknowledged_at, dismissed_at, action_note, is_demo, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            a,
        )

    conn.commit()
