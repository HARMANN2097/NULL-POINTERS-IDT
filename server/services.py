"""Domain logic: zone status, data quality checks, alerts, guidance, demo plant stress, and reports."""

from datetime import datetime, timedelta, timezone
import json
import random
import sqlite3
import struct

from .config import CROP_PROFILES, SOIL_PROFILES


def parse_iso(ts_str: str) -> datetime | None:
    """Safely parse an ISO-8601 timestamp into a timezone-aware UTC datetime."""
    if not ts_str:
        return None
    try:
        dt = datetime.fromisoformat(ts_str.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def hours_between(ts_str: str, now: datetime | None = None) -> float | None:
    """Return elapsed hours since ts_str, or None if unparseable."""
    dt = parse_iso(ts_str)
    if dt is None:
        return None
    ref = now or datetime.now(timezone.utc)
    return max(0.0, (ref - dt).total_seconds() / 3600.0)


def enrich_zone(conn: sqlite3.Connection, zone_row: sqlite3.Row, now: datetime | None = None) -> dict:
    """Compute live zone state, data freshness, source provenance, and latest context."""
    ref = now or datetime.now(timezone.utc)
    zone = dict(zone_row)
    zid = zone["id"]

    latest_reading = conn.execute(
        "SELECT * FROM readings WHERE zone_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 1",
        (zid,),
    ).fetchone()
    latest_obs = conn.execute(
        """
        SELECT o.*, u.name AS author_name
        FROM observations o
        LEFT JOIN users u ON u.id = o.user_id
        WHERE o.zone_id = ?
        ORDER BY o.observed_at DESC, o.id DESC
        LIMIT 1
        """,
        (zid,),
    ).fetchone()
    latest_assessment = conn.execute(
        "SELECT * FROM assessments WHERE zone_id = ? ORDER BY assessed_at DESC, id DESC LIMIT 1",
        (zid,),
    ).fetchone()
    active_alerts = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM alerts WHERE zone_id = ? AND status = 'active' ORDER BY created_at DESC, id DESC",
            (zid,),
        ).fetchall()
    ]

    reading_dict = dict(latest_reading) if latest_reading else None
    hours_old = hours_between(reading_dict["recorded_at"], ref) if reading_dict else None
    freshness_limit = float(zone.get("freshness_hours") or 12)
    sensor_mode = zone.get("sensor_mode") or "MANUAL_ONLY"

    data_quality = "VALID"
    status_code = "normal"
    status_label = "Normal / No current alert"

    if reading_dict is None:
        data_quality = "DISCONNECTED" if sensor_mode == "DISCONNECTED" else "MISSING"
        status_code = "no_data"
        status_label = "No data / disconnected"
    elif hours_old is not None and hours_old > freshness_limit:
        if sensor_mode == "DISCONNECTED":
            data_quality = "DISCONNECTED"
            status_code = "no_data"
            status_label = "No data / disconnected"
        else:
            data_quality = "STALE"
            status_code = "stale"
            status_label = "Data stale"
    else:
        # Fresh reading available (manual or demo simulated)
        if sensor_mode == "DISCONNECTED" and reading_dict["source_type"] == "MANUAL":
            data_quality = "MANUAL_FALLBACK"
        else:
            data_quality = "VALID"

        val = float(reading_dict["value"])
        low = float(zone["moisture_low"])
        high = float(zone["moisture_high"])
        has_stress_alert = any(a["category"] == "Possible Plant Stress" for a in active_alerts)

        if val < low or val > high:
            status_code = "needs_attention"
            status_label = "Needs attention"
        elif has_stress_alert:
            status_code = "possible_stress"
            status_label = "Possible plant stress"
        else:
            status_code = "normal"
            status_label = "Normal / No current alert"

    if reading_dict:
        reading_dict["is_demo"] = reading_dict["source_type"] == "DEMO_SIMULATED"
        reading_dict["source_display"] = (
            "Simulated Sensor (DEMO DATA)" if reading_dict["is_demo"] else "Manual Entry"
        )
        reading_dict["hours_old"] = round(hours_old, 1) if hours_old is not None else None

    zone["data_quality"] = data_quality
    zone["status_code"] = status_code
    zone["status_label"] = status_label
    zone["hours_old"] = round(hours_old, 1) if hours_old is not None else None
    zone["latest_reading"] = reading_dict
    zone["latest_observation"] = dict(latest_obs) if latest_obs else None
    zone["latest_assessment"] = dict(latest_assessment) if latest_assessment else None
    zone["active_alerts"] = active_alerts
    zone["active_alert_count"] = len(active_alerts)
    zone["crop_profile"] = CROP_PROFILES.get(zone["crop"], {"low": 28.0, "high": 65.0, "note": "Custom crop baseline."})
    zone["soil_note"] = SOIL_PROFILES.get(zone["soil_type"], "General agricultural soil.")
    return zone


def evaluate_zone_alerts(conn: sqlite3.Connection, zone_id: int, actor_name: str = "System Check") -> None:
    """Evaluate thresholds, staleness, and disconnection rules for a zone and update active alerts."""
    zone_row = conn.execute("SELECT * FROM zones WHERE id = ?", (zone_id,)).fetchone()
    if zone_row is None:
        return
    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
    enriched = enrich_zone(conn, zone_row)
    reading = enriched["latest_reading"]
    dq = enriched["data_quality"]
    is_demo = 1 if (reading and reading.get("is_demo")) or zone_row["sensor_mode"] == "DEMO_SIMULATED" else 0

    def ensure_alert(category: str, severity: str, reason: str) -> None:
        existing = conn.execute(
            "SELECT id FROM alerts WHERE zone_id = ? AND category = ? AND status = 'active'",
            (zone_id, category),
        ).fetchone()
        if existing is None:
            conn.execute(
                """
                INSERT INTO alerts (zone_id, category, severity, reason, status, is_demo, created_at)
                VALUES (?, ?, ?, ?, 'active', ?, ?)
                """,
                (zone_id, category, severity, reason, is_demo, now_iso),
            )

    def resolve_alerts(categories: tuple[str, ...], note: str) -> None:
        placeholders = ",".join("?" for _ in categories)
        conn.execute(
            f"""
            UPDATE alerts
            SET status = 'acknowledged', acknowledged_by = ?, acknowledged_at = ?, action_note = ?
            WHERE zone_id = ? AND status = 'active' AND category IN ({placeholders})
            """,
            (actor_name, now_iso, note, zone_id, *categories),
        )

    if dq == "MISSING":
        ensure_alert("Missing Data", "info", f"No soil moisture readings recorded yet for {zone_row['name']}.")
        return

    if dq == "DISCONNECTED":
        ensure_alert(
            "Sensor Disconnection",
            "critical",
            f"Sensor {zone_row['sensor_id'] or 'unit'} is disconnected or unresponsive in {zone_row['name']}. Manual field check recommended.",
        )
        return

    if dq == "STALE":
        hrs = enriched["hours_old"]
        ensure_alert(
            "Stale Readings",
            "warning",
            f"Latest reading in {zone_row['name']} is {hrs}h old (exceeds {zone_row['freshness_hours']}h freshness limit).",
        )
        return

    # Fresh reading present
    resolve_alerts(("Missing Data", "Stale Readings"), "Resolved by newly recorded fresh reading.")
    if zone_row["sensor_mode"] != "DISCONNECTED":
        resolve_alerts(("Sensor Disconnection",), "Sensor connection / reading updated.")

    val = float(reading["value"])
    low = float(zone_row["moisture_low"])
    high = float(zone_row["moisture_high"])

    if val < low:
        ensure_alert(
            "Low Soil Moisture",
            "critical",
            f"Moisture in {zone_row['name']} is {val:.1f}% VWC ({reading['source_display']}), below {low:.1f}% threshold for {zone_row['crop']}.",
        )
        resolve_alerts(("Unusually High Moisture",), "Moisture no longer above upper threshold.")
    elif val > high:
        ensure_alert(
            "Unusually High Moisture",
            "warning",
            f"Moisture in {zone_row['name']} is {val:.1f}% VWC ({reading['source_display']}), above {high:.1f}% threshold.",
        )
        resolve_alerts(("Low Soil Moisture",), "Moisture recovered above low threshold.")
    else:
        resolve_alerts(
            ("Low Soil Moisture", "Unusually High Moisture"),
            f"Moisture returned within {low:.1f}%–{high:.1f}% target range ({val:.1f}% VWC).",
        )


def simulate_demo_reading(conn: sqlite3.Connection, zone_id: int) -> dict | None:
    """Generate a clearly labelled DEMO simulated sensor reading for a zone."""
    zone = conn.execute("SELECT * FROM zones WHERE id = ?", (zone_id,)).fetchone()
    if zone is None:
        return None
    latest = conn.execute(
        "SELECT value FROM readings WHERE zone_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 1",
        (zone_id,),
    ).fetchone()
    base = float(latest["value"]) if latest else (float(zone["moisture_low"]) + float(zone["moisture_high"])) / 2.0
    delta = random.uniform(-2.2, 2.6)
    new_val = round(max(12.0, min(88.0, base + delta)), 1)
    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")

    if zone["sensor_mode"] == "DISCONNECTED":
        conn.execute("UPDATE zones SET sensor_mode = 'DEMO_SIMULATED', updated_at = ? WHERE id = ?", (now_iso, zone_id))

    cur = conn.execute(
        """
        INSERT INTO readings (
            zone_id, sensor_id, value, unit, source_type, status_flag,
            calibration_note, entered_by, notes, recorded_at, created_at
        ) VALUES (?, ?, ?, '% VWC', 'DEMO_SIMULATED', 'VALID', ?, 'Simulated Sensor Feed', 'On-demand simulated refresh (DEMO DATA)', ?, ?)
        """,
        (zone_id, zone["sensor_id"] or f"DEMO-{zone_id}", new_val, zone["calibration_note"] or "Demo probe", now_iso, now_iso),
    )
    evaluate_zone_alerts(conn, zone_id, actor_name="Simulated Sensor Feed")
    conn.commit()
    row = conn.execute("SELECT * FROM readings WHERE id = ?", (cur.lastrowid,)).fetchone()
    return dict(row) if row else None


def build_irrigation_guidance(zone: dict, weather: dict | None) -> dict:
    """Generate cautious, farmer-controlled advisory irrigation guidance for a single zone."""
    reading = zone.get("latest_reading")
    dq = zone.get("data_quality")
    missing_inputs: list[str] = []
    reasons: list[str] = []

    rain_24h = 0.0
    forecast_rain = 0.0
    weather_available = bool(weather and weather.get("is_available"))
    if weather_available:
        rain_24h = float(weather.get("rainfall_mm_24h") or 0.0)
        forecast_rain = float(weather.get("forecast_rain_mm") or 0.0)
        weather_note = (
            f"{weather.get('source_label', 'DEMO WEATHER')}: {weather.get('temperature_c')}°C, "
            f"{weather.get('humidity_pct')}% RH, 24h rain {rain_24h:.1f} mm, forecast rain {forecast_rain:.1f} mm "
            f"(recorded {weather.get('recorded_at', 'unknown')})."
        )
    else:
        missing_inputs.append("Weather & rainfall forecast unavailable for this farm location.")
        weather_note = "Weather snapshot unavailable — do not rely on assumed rainfall."

    if dq in ("MISSING", "DISCONNECTED"):
        missing_inputs.append(
            f"No current soil moisture reading ({'sensor disconnected' if dq == 'DISCONNECTED' else 'no entries recorded'})."
        )
        reasons.append(
            f"{zone['name']} ({zone['crop']} in {zone['soil_type']}) has no valid recent reading."
        )
        reasons.append(weather_note)
        return {
            "zone_id": zone["id"],
            "zone_name": zone["name"],
            "crop": zone["crop"],
            "soil_type": zone["soil_type"],
            "irrigation_method": zone["irrigation_method"],
            "status_code": zone["status_code"],
            "guidance_level": "Insufficient Current Data — Inspect Manually",
            "urgency": "attention",
            "reasons": reasons,
            "missing_inputs": missing_inputs,
            "last_updated": reading["recorded_at"] if reading else None,
            "reading_summary": "Unavailable / Disconnected",
            "weather_summary": weather_note,
            "advisory_only": True,
            "disclaimer": "Advisory only: no pumps or valves are controlled automatically. Check soil feel at root depth before irrigating.",
        }

    if dq == "STALE":
        missing_inputs.append(
            f"Latest reading is {zone.get('hours_old')}h old, exceeding the {zone.get('freshness_hours')}h freshness window."
        )
        reasons.append(
            f"Last known moisture was {reading['value']:.1f}% VWC ({reading['source_display']}), which may no longer reflect current soil conditions."
        )
        reasons.append(weather_note)
        return {
            "zone_id": zone["id"],
            "zone_name": zone["name"],
            "crop": zone["crop"],
            "soil_type": zone["soil_type"],
            "irrigation_method": zone["irrigation_method"],
            "status_code": zone["status_code"],
            "guidance_level": "Stale Data — Record Fresh Check Before Irrigating",
            "urgency": "attention",
            "reasons": reasons,
            "missing_inputs": missing_inputs,
            "last_updated": reading["recorded_at"],
            "reading_summary": f"{reading['value']:.1f}% VWC (STALE · {zone.get('hours_old')}h ago)",
            "weather_summary": weather_note,
            "advisory_only": True,
            "disclaimer": "Advisory only: stale data should be confirmed with a fresh manual check before taking irrigation action.",
        }

    val = float(reading["value"])
    low = float(zone["moisture_low"])
    high = float(zone["moisture_high"])

    reasons.append(
        f"Latest moisture is {val:.1f}% VWC via {reading['source_display']} (target range {low:.1f}%–{high:.1f}% for {zone['crop']} in {zone['soil_type']})."
    )
    reasons.append(weather_note)

    if val < low:
        if forecast_rain >= 6.0:
            guidance_level = "Cautious Review — Low Moisture vs Expected Rain"
            urgency = "attention"
            reasons.append(
                f"Moisture is below {low:.1f}%, but forecast indicates {forecast_rain:.1f} mm rain; verify sky/field conditions and consider a lighter cycle."
            )
        else:
            guidance_level = "Consider Irrigation Review"
            urgency = "critical"
            reasons.append(
                f"Root-zone moisture ({val:.1f}%) is below the configured {low:.1f}% lower threshold with minimal expected rainfall."
            )
    elif val > high:
        guidance_level = "Defer Irrigation — Elevated Soil Moisture"
        urgency = "attention"
        reasons.append(
            f"Moisture ({val:.1f}%) exceeds the {high:.1f}% upper limit; pause watering and check drainage in {zone['soil_type']}."
        )
    elif rain_24h >= 8.0 or forecast_rain >= 8.0:
        guidance_level = "Hold & Monitor — Recent or Expected Rainfall"
        urgency = "normal"
        reasons.append("Soil moisture is within range and rainfall context reduces immediate watering urgency.")
    elif val <= low + 4.0:
        guidance_level = "Monitor Closely — Approaching Lower Threshold"
        urgency = "attention"
        reasons.append(
            f"Moisture is within 4% of the lower threshold in {zone['soil_type']}; plan a manual check within the next 12–24 hours."
        )
    else:
        guidance_level = "Hold / Monitor — Within Target Range"
        urgency = "normal"
        reasons.append("Current reading sits comfortably inside the configured target range for this zone.")

    return {
        "zone_id": zone["id"],
        "zone_name": zone["name"],
        "crop": zone["crop"],
        "soil_type": zone["soil_type"],
        "irrigation_method": zone["irrigation_method"],
        "status_code": zone["status_code"],
        "guidance_level": guidance_level,
        "urgency": urgency,
        "reasons": reasons,
        "missing_inputs": missing_inputs,
        "last_updated": reading["recorded_at"],
        "reading_summary": f"{val:.1f}% VWC ({reading['source_display']})",
        "weather_summary": weather_note,
        "advisory_only": True,
        "disclaimer": "Advisory guidance only. No irrigation pump or valve is activated automatically. Farmer judgement takes precedence.",
    }


def _inspect_image_dimensions(image_bytes: bytes) -> tuple[int, int] | None:
    """Inspect basic PNG or JPEG width/height without external libraries."""
    if len(image_bytes) < 24:
        return None
    # PNG header
    if image_bytes[:8] == b"\x89PNG\r\n\x1a\n" and image_bytes[12:16] == b"IHDR":
        width, height = struct.unpack(">II", image_bytes[16:24])
        return width, height
    # JPEG SOF scan
    if image_bytes[:2] == b"\xff\xd8":
        idx = 2
        while idx + 9 < len(image_bytes):
            if image_bytes[idx] != 0xFF:
                idx += 1
                continue
            marker = image_bytes[idx + 1]
            if marker in (0xC0, 0xC1, 0xC2):
                height, width = struct.unpack(">HH", image_bytes[idx + 5 : idx + 9])
                return width, height
            if marker in (0xD8, 0xD9) or (0xD0 <= marker <= 0xD7):
                idx += 2
            else:
                if idx + 4 > len(image_bytes):
                    break
                seg_len = struct.unpack(">H", image_bytes[idx + 2 : idx + 4])[0]
                if seg_len < 2:
                    break
                idx += 2 + seg_len
    return None


def run_indicative_stress_assessment(
    image_bytes: bytes | None,
    filename: str,
    crop: str,
    symptoms_input: str,
    zone: dict | None,
) -> dict:
    """
    Generate an explicitly labelled DEMO indicative plant stress assessment.
    Never claims definitive disease diagnosis; flags low confidence when inputs are weak.
    """
    text = f"{filename} {symptoms_input}".lower()
    dims = _inspect_image_dimensions(image_bytes) if image_bytes else None
    size_kb = (len(image_bytes) / 1024.0) if image_bytes else 0.0

    # Low-confidence condition: missing/tiny image or completely ambiguous cues
    if not image_bytes or size_kb < 3.0 or ("blur" in text or "unclear" in text or "dark" in text):
        return {
            "model_version": "AgriPulse-Demo-Heuristic-v1",
            "stress_label": "Low Confidence — Unable to Make a Reliable Assessment",
            "confidence_level": "Low Confidence",
            "confidence_score": 28,
            "explanation": (
                "The uploaded image appears too small, blurry, or lacks enough clear leaf detail and symptom context "
                "for an indicative visual estimate."
            ),
            "alternative_causes": (
                "Insufficient visual clarity prevents distinguishing normal leaf variation from water deficit, "
                "nutrient imbalance, pest feeding, or foliar disease."
            ),
            "limitations": (
                "DEMO HEURISTIC ESTIMATE ONLY: Cannot provide a reliable assessment without a clear, well-lit close-up "
                "photograph of affected leaves and zone context."
            ),
            "recommendations": (
                "Capture a sharper daylight close-up showing both upper and lower leaf surfaces; confirm soil moisture "
                "manually at root depth and consult an agricultural adviser if symptoms spread."
            ),
        }

    dim_note = f" ({dims[0]}x{dims[1]}px)" if dims else ""
    moisture_val = None
    if zone and zone.get("latest_reading") and zone.get("data_quality") in ("VALID", "MANUAL_FALLBACK"):
        moisture_val = float(zone["latest_reading"]["value"])

    if any(k in text for k in ("wilt", "curl", "droop", "dry", "parch")):
        score = 66 if moisture_val is not None and moisture_val < float(zone["moisture_low"]) else 54
        return {
            "model_version": "AgriPulse-Demo-Heuristic-v1",
            "stress_label": "Possible Moisture / Heat Stress Indicator (Demo Estimate)",
            "confidence_level": "Moderate (Indicative Only)" if score >= 60 else "Indicative (Uncertain)",
            "confidence_score": score,
            "explanation": (
                f"Submitted photo{dim_note} and symptom cues ('{symptoms_input or filename}') suggest possible leaf "
                f"wilting or curling in {crop}."
                + (
                    f" Recent zone moisture ({moisture_val:.1f}% VWC) is below the configured threshold, reinforcing a possible water-stress check."
                    if moisture_val is not None and zone and moisture_val < float(zone["moisture_low"])
                    else " Soil moisture context alone does not confirm water stress."
                )
            ),
            "alternative_causes": (
                "Midday heat/transpiration lag, sap-sucking pests (whiteflies/aphids), viral leaf curl, "
                "root damage, or salinity can produce very similar curling or wilting."
            ),
            "limitations": (
                "DEMO HEURISTIC ESTIMATE ONLY — NOT A DISEASE DIAGNOSIS. This prototype evaluates filename/symptom cues "
                "and zone context rather than a certified computer-vision pathology model."
            ),
            "recommendations": (
                "Check root-zone soil moisture by hand at 10–15 cm depth; inspect leaf undersides for pests; re-check leaf "
                "recovery in early morning cool hours; consult a local agronomist before applying treatments."
            ),
        }

    if any(k in text for k in ("yellow", "chlorosis", "pale", "spot", "blight", "brown", "rust")):
        return {
            "model_version": "AgriPulse-Demo-Heuristic-v1",
            "stress_label": "Possible Chlorosis / Foliar Stress Indicator (Demo Estimate)",
            "confidence_level": "Indicative (Overlapping Causes)",
            "confidence_score": 52,
            "explanation": (
                f"Submitted photo{dim_note} and visible notes indicate potential leaf yellowing or spotting on {crop}. "
                "Visual chlorosis or necrotic spotting is non-specific and frequently overlaps across multiple causes."
            ),
            "alternative_causes": (
                "Nitrogen/iron/magnesium deficiency, over-irrigation or poor root aeration, early fungal/bacterial leaf spot, "
                "soil salinity, or aging lower leaves can all trigger yellowing or spots."
            ),
            "limitations": (
                "DEMO HEURISTIC ESTIMATE ONLY — NOT A CONFIRMED DIAGNOSIS. Do not assume water stress or apply chemical sprays "
                "based solely on an indicative visual estimate."
            ),
            "recommendations": (
                "Note whether yellowing affects older lower leaves or young shoots; check if soil is waterlogged; "
                "share sample photos and zone history with an agricultural adviser for confirmation."
            ),
        }

    if any(k in text for k in ("healthy", "normal", "green", "good")):
        return {
            "model_version": "AgriPulse-Demo-Heuristic-v1",
            "stress_label": "No Obvious Stress Signals Noted (Demo Estimate)",
            "confidence_level": "Indicative (Routine Check)",
            "confidence_score": 68,
            "explanation": (
                f"Submitted photo{dim_note} and notes suggest uniform green foliage in {crop} without obvious severe "
                "wilting or discoloration cues."
            ),
            "alternative_causes": (
                "Early sub-visual water deficit, root-zone pests, or hidden underside leaf issues may still exist even "
                "when upper canopy leaves appear green."
            ),
            "limitations": (
                "DEMO HEURISTIC ESTIMATE ONLY: An apparently healthy image does not guarantee crop health or eliminate the "
                "need for routine field inspection."
            ),
            "recommendations": (
                "Continue routine soil moisture checks and periodic canopy walks; log any emerging changes in leaf color or vigor."
            ),
        }

    return {
        "model_version": "AgriPulse-Demo-Heuristic-v1",
        "stress_label": "General Plant Inspection — Uncertain Stress Signal (Demo Estimate)",
        "confidence_level": "Low-to-Moderate Confidence",
        "confidence_score": 41,
        "explanation": (
            f"Photo received{dim_note} for {crop}, but without specific symptom observations or clear stress contrast, "
            "the demonstration heuristic cannot narrow down a primary stress indicator."
        ),
        "alternative_causes": (
            "Mild abiotic variations (sunlight angle, dust on foliage), early moisture shifts, nutrient imbalance, "
            "or early pest activity may appear subtle in general canopy shots."
        ),
        "limitations": (
            "DEMO HEURISTIC ESTIMATE ONLY: Add visible symptom notes (e.g., yellowing, wilting, spots) or upload a closer "
            "daylight leaf photo for clearer guidance."
        ),
        "recommendations": (
            "Record specific visible observations (location on plant, leaf underside condition, soil feel) and consult "
            "an agricultural adviser if symptoms worsen."
        ),
    }


def build_history_and_report(
    conn: sqlite3.Connection,
    accessible_farm_ids: list[int],
    farm_id: int | None = None,
    zone_id: int | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
) -> dict:
    """Gather filtered historical logs across readings, observations, assessments, irrigation, and alerts."""
    if not accessible_farm_ids:
        return {
            "readings": [],
            "observations": [],
            "assessments": [],
            "irrigation_logs": [],
            "alerts": [],
            "summary": {"total_readings": 0, "total_observations": 0, "total_assessments": 0, "total_irrigations": 0, "total_alerts": 0, "zone_stats": []},
        }

    placeholders = ",".join("?" for _ in accessible_farm_ids)
    base_params: list = list(accessible_farm_ids)
    zone_filter = ""
    if farm_id:
        zone_filter += " AND z.farm_id = ?"
        base_params.append(farm_id)
    if zone_id:
        zone_filter += " AND z.id = ?"
        base_params.append(zone_id)

    def date_clause(col: str) -> tuple[str, list]:
        clause = ""
        p: list = []
        if start_date:
            clause += f" AND substr({col}, 1, 10) >= ?"
            p.append(start_date)
        if end_date:
            clause += f" AND substr({col}, 1, 10) <= ?"
            p.append(end_date)
        return clause, p

    dc_r, dp_r = date_clause("r.recorded_at")
    readings = [
        dict(r)
        for r in conn.execute(
            f"""
            SELECT r.*, z.name AS zone_name, z.crop, f.name AS farm_name
            FROM readings r
            JOIN zones z ON z.id = r.zone_id
            JOIN farms f ON f.id = z.farm_id
            WHERE z.farm_id IN ({placeholders}) {zone_filter} {dc_r}
            ORDER BY r.recorded_at DESC, r.id DESC
            """,
            base_params + dp_r,
        ).fetchall()
    ]

    dc_o, dp_o = date_clause("o.observed_at")
    observations = [
        dict(r)
        for r in conn.execute(
            f"""
            SELECT o.*, z.name AS zone_name, z.crop, f.name AS farm_name, u.name AS author_name
            FROM observations o
            JOIN zones z ON z.id = o.zone_id
            JOIN farms f ON f.id = z.farm_id
            LEFT JOIN users u ON u.id = o.user_id
            WHERE z.farm_id IN ({placeholders}) {zone_filter} {dc_o}
            ORDER BY o.observed_at DESC, o.id DESC
            """,
            base_params + dp_o,
        ).fetchall()
    ]

    dc_a, dp_a = date_clause("a.assessed_at")
    assessments = [
        dict(r)
        for r in conn.execute(
            f"""
            SELECT a.*, z.name AS zone_name, f.name AS farm_name, u.name AS author_name
            FROM assessments a
            JOIN zones z ON z.id = a.zone_id
            JOIN farms f ON f.id = z.farm_id
            LEFT JOIN users u ON u.id = a.user_id
            WHERE z.farm_id IN ({placeholders}) {zone_filter} {dc_a}
            ORDER BY a.assessed_at DESC, a.id DESC
            """,
            base_params + dp_a,
        ).fetchall()
    ]

    dc_i, dp_i = date_clause("i.irrigated_at")
    irrigation_logs = [
        dict(r)
        for r in conn.execute(
            f"""
            SELECT i.*, z.name AS zone_name, z.crop, f.name AS farm_name, u.name AS author_name
            FROM irrigation_logs i
            JOIN zones z ON z.id = i.zone_id
            JOIN farms f ON f.id = z.farm_id
            LEFT JOIN users u ON u.id = i.user_id
            WHERE z.farm_id IN ({placeholders}) {zone_filter} {dc_i}
            ORDER BY i.irrigated_at DESC, i.id DESC
            """,
            base_params + dp_i,
        ).fetchall()
    ]

    dc_al, dp_al = date_clause("al.created_at")
    alerts = [
        dict(r)
        for r in conn.execute(
            f"""
            SELECT al.*, z.name AS zone_name, z.crop, f.name AS farm_name
            FROM alerts al
            JOIN zones z ON z.id = al.zone_id
            JOIN farms f ON f.id = z.farm_id
            WHERE z.farm_id IN ({placeholders}) {zone_filter} {dc_al}
            ORDER BY al.created_at DESC, al.id DESC
            """,
            base_params + dp_al,
        ).fetchall()
    ]

    # Per-zone summary stats
    by_zone: dict[int, dict] = {}
    for r in readings:
        zid = r["zone_id"]
        entry = by_zone.setdefault(
            zid,
            {"zone_id": zid, "zone_name": r["zone_name"], "farm_name": r["farm_name"], "crop": r["crop"], "values": [], "irrigations": 0, "liters": 0.0, "alerts": 0},
        )
        entry["values"].append(float(r["value"]))
    for ir in irrigation_logs:
        zid = ir["zone_id"]
        entry = by_zone.setdefault(
            zid,
            {"zone_id": zid, "zone_name": ir["zone_name"], "farm_name": ir["farm_name"], "crop": ir["crop"], "values": [], "irrigations": 0, "liters": 0.0, "alerts": 0},
        )
        entry["irrigations"] += 1
        entry["liters"] += float(ir.get("volume_liters") or 0.0)
    for al in alerts:
        zid = al["zone_id"]
        entry = by_zone.setdefault(
            zid,
            {"zone_id": zid, "zone_name": al["zone_name"], "farm_name": al["farm_name"], "crop": al["crop"], "values": [], "irrigations": 0, "liters": 0.0, "alerts": 0},
        )
        entry["alerts"] += 1

    zone_stats = []
    for item in by_zone.values():
        vals = item["values"]
        zone_stats.append(
            {
                "zone_id": item["zone_id"],
                "zone_name": item["zone_name"],
                "farm_name": item["farm_name"],
                "crop": item["crop"],
                "reading_count": len(vals),
                "avg_moisture": round(sum(vals) / len(vals), 1) if vals else None,
                "min_moisture": round(min(vals), 1) if vals else None,
                "max_moisture": round(max(vals), 1) if vals else None,
                "irrigation_count": item["irrigations"],
                "total_liters": round(item["liters"], 1),
                "alert_count": item["alerts"],
            }
        )

    return {
        "readings": readings,
        "observations": observations,
        "assessments": assessments,
        "irrigation_logs": irrigation_logs,
        "alerts": alerts,
        "summary": {
            "total_readings": len(readings),
            "total_observations": len(observations),
            "total_assessments": len(assessments),
            "total_irrigations": len(irrigation_logs),
            "total_alerts": len(alerts),
            "active_alerts": sum(1 for a in alerts if a["status"] == "active"),
            "zone_stats": zone_stats,
        },
    }
