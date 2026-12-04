"""REST JSON API handlers, input validation, upload storage, and HTTP routing."""

import base64
import csv
from datetime import datetime, timedelta, timezone
import io
import json
import re
import secrets
import sqlite3
from urllib.parse import parse_qs, urlparse

from .auth import (
    create_session,
    delete_session,
    get_user_by_token,
    hash_password,
    serialize_user,
    user_has_permission,
    utc_now_iso,
    verify_password,
)
from .config import (
    ALERT_CATEGORIES,
    BASE_DIR,
    CROP_PROFILES,
    MAX_UPLOAD_BYTES,
    ROLE_ADVISER,
    ROLE_FARMER,
    ROLE_LABELS,
    ROLE_WORKER,
    SOIL_PROFILES,
    UPLOAD_DIR,
)
from .db import get_connection, init_db
from .services import (
    build_history_and_report,
    build_irrigation_guidance,
    enrich_zone,
    evaluate_zone_alerts,
    run_indicative_stress_assessment,
    simulate_demo_reading,
)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
DATA_URL_RE = re.compile(r"^data:image/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$", re.IGNORECASE)
SAFE_SAMPLE_IMAGES = {
    "/static/images/sample-healthy-leaf.jpg",
    "/static/images/sample-chlorosis-leaf.jpg",
    "/static/images/sample-wilting-leaf.jpg",
}


class ApiError(Exception):
    """Structured HTTP error with status code and user-friendly message."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def _require_auth(conn: sqlite3.Connection, token: str | None) -> dict:
    user = get_user_by_token(conn, token or "")
    if user is None:
        raise ApiError(401, "Authentication required. Please sign in.")
    return user


def _require_perm(user: dict, perm: str) -> None:
    if not user_has_permission(user, perm):
        raise ApiError(403, f"Your role ({user['role_label']}) does not permit this action.")


def _accessible_farm_ids(conn: sqlite3.Connection, user_id: int) -> list[int]:
    rows = conn.execute(
        "SELECT farm_id FROM farm_members WHERE user_id = ? ORDER BY farm_id ASC",
        (user_id,),
    ).fetchall()
    return [int(r["farm_id"]) for r in rows]


def _assert_farm_access(conn: sqlite3.Connection, user_id: int, farm_id: int) -> sqlite3.Row:
    row = conn.execute(
        """
        SELECT f.*
        FROM farms f
        JOIN farm_members fm ON fm.farm_id = f.id
        WHERE f.id = ? AND fm.user_id = ?
        """,
        (farm_id, user_id),
    ).fetchone()
    if row is None:
        raise ApiError(404, "Farm not found or access denied.")
    return row


def _assert_zone_access(conn: sqlite3.Connection, user_id: int, zone_id: int) -> sqlite3.Row:
    row = conn.execute(
        """
        SELECT z.*, f.name AS farm_name, f.location AS farm_location
        FROM zones z
        JOIN farms f ON f.id = z.farm_id
        JOIN farm_members fm ON fm.farm_id = f.id
        WHERE z.id = ? AND fm.user_id = ?
        """,
        (zone_id, user_id),
    ).fetchone()
    if row is None:
        raise ApiError(404, "Field/zone not found or access denied.")
    return row


def _save_uploaded_image(data_url: str | None, sample_path: str | None = None) -> tuple[str, bytes | None]:
    """Validate and store a base64 image upload or allow a known sample preset path."""
    if sample_path and sample_path in SAFE_SAMPLE_IMAGES:
        disk_path = BASE_DIR / sample_path.lstrip("/")
        raw = disk_path.read_bytes() if disk_path.exists() else None
        return sample_path, raw

    if not data_url:
        return "", None

    match = DATA_URL_RE.match(data_url.strip())
    if not match:
        raise ApiError(400, "Unsupported image format. Please upload PNG, JPG, WEBP, or GIF.")

    ext = match.group(1).lower()
    if ext == "jpeg":
        ext = "jpg"
    b64_data = re.sub(r"\s+", "", match.group(2))
    try:
        raw = base64.b64decode(b64_data, validate=True)
    except Exception as exc:
        raise ApiError(400, "Invalid base64 image payload.") from exc

    if len(raw) > MAX_UPLOAD_BYTES:
        raise ApiError(400, "Image exceeds 5 MB upload limit.")
    if len(raw) < 32:
        raise ApiError(400, "Uploaded file is too small to be a valid image.")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{secrets.token_hex(12)}.{ext}"
    (UPLOAD_DIR / filename).write_bytes(raw)
    return f"/uploads/{filename}", raw


def _parse_int(val, field_name: str) -> int:
    try:
        return int(val)
    except (TypeError, ValueError) as exc:
        raise ApiError(400, f"Invalid {field_name}.") from exc


def _parse_float(val, field_name: str, min_val: float | None = None, max_val: float | None = None) -> float:
    try:
        num = float(val)
    except (TypeError, ValueError) as exc:
        raise ApiError(400, f"Invalid numeric value for {field_name}.") from exc
    if min_val is not None and num < min_val:
        raise ApiError(400, f"{field_name} must be at least {min_val}.")
    if max_val is not None and num > max_val:
        raise ApiError(400, f"{field_name} must be at most {max_val}.")
    return num


def _farm_bundle(conn: sqlite3.Connection, farm_row: sqlite3.Row) -> dict:
    """Assemble farm details, enriched zones, latest weather, and weather history."""
    farm = dict(farm_row)
    zones = [
        enrich_zone(conn, z)
        for z in conn.execute("SELECT * FROM zones WHERE farm_id = ? ORDER BY id ASC", (farm["id"],)).fetchall()
    ]
    weather_rows = [
        dict(w)
        for w in conn.execute(
            "SELECT * FROM weather_snapshots WHERE farm_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 10",
            (farm["id"],),
        ).fetchall()
    ]
    latest_weather = weather_rows[0] if weather_rows else None
    farm["zones"] = zones
    farm["weather"] = latest_weather
    farm["weather_history"] = list(reversed(weather_rows))
    return farm


def handle_api_request(method: str, raw_path: str, body: dict | None, token: str | None) -> tuple[int, dict | bytes, dict]:
    """Dispatch an API call and return (status_code, payload_or_bytes, extra_headers)."""
    parsed = urlparse(raw_path)
    path = parsed.path.rstrip("/") or "/"
    qs = parse_qs(parsed.query)
    payload = body or {}

    conn = get_connection()
    try:
        # ---- Public Endpoints ----
        if method == "GET" and path == "/api/health":
            return 200, {"status": "ok", "service": "AgriPulse", "timestamp": utc_now_iso()}, {}

        if method == "GET" and path == "/api/meta":
            return 200, {
                "crops": CROP_PROFILES,
                "soils": SOIL_PROFILES,
                "roles": ROLE_LABELS,
                "alert_categories": list(ALERT_CATEGORIES),
                "sample_images": [
                    {"label": "Healthy Crop Leaf (DEMO)", "path": "/static/images/sample-healthy-leaf.jpg", "hint": "healthy green foliage"},
                    {"label": "Yellowing / Chlorosis Leaf (DEMO)", "path": "/static/images/sample-chlorosis-leaf.jpg", "hint": "leaf yellowing / edge chlorosis"},
                    {"label": "Wilting Leaf on Dry Soil (DEMO)", "path": "/static/images/sample-wilting-leaf.jpg", "hint": "midday leaf curling / wilting"},
                ],
            }, {}

        # ---- Authentication ----
        if method == "POST" and path == "/api/auth/register":
            name = str(payload.get("name", "")).strip()
            email = str(payload.get("email", "")).strip().lower()
            password = str(payload.get("password", ""))
            role = str(payload.get("role", ROLE_FARMER)).strip().lower()
            if len(name) < 2:
                raise ApiError(400, "Please enter your full name (at least 2 characters).")
            if not EMAIL_RE.match(email):
                raise ApiError(400, "Please enter a valid email address.")
            if len(password) < 6:
                raise ApiError(400, "Password must be at least 6 characters long.")
            if role not in (ROLE_FARMER, ROLE_WORKER, ROLE_ADVISER):
                role = ROLE_FARMER

            existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
            if existing:
                raise ApiError(409, "An account with this email already exists.")

            now_iso = utc_now_iso()
            cur = conn.execute(
                """
                INSERT INTO users (name, email, password_hash, role, is_demo, created_at)
                VALUES (?, ?, ?, ?, 0, ?)
                """,
                (name, email, hash_password(password), role, now_iso),
            )
            user_id = cur.lastrowid
            conn.commit()
            user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            new_token = create_session(conn, user_id)
            return 201, {"token": new_token, "user": serialize_user(user_row)}, {}

        if method == "POST" and path == "/api/auth/login":
            email = str(payload.get("email", "")).strip().lower()
            password = str(payload.get("password", ""))
            if not email or not password:
                raise ApiError(400, "Email and password are required.")
            row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
            if row is None or not verify_password(password, row["password_hash"]):
                raise ApiError(401, "Invalid email or password.")
            new_token = create_session(conn, row["id"])
            return 200, {"token": new_token, "user": serialize_user(row)}, {}

        if method == "POST" and path == "/api/auth/demo":
            role = str(payload.get("role", ROLE_FARMER)).strip().lower()
            if role not in (ROLE_FARMER, ROLE_WORKER, ROLE_ADVISER):
                role = ROLE_FARMER
            row = conn.execute("SELECT * FROM users WHERE role = ? AND is_demo = 1 LIMIT 1", (role,)).fetchone()
            if row is None:
                init_db(force_reseed_demo=True)
                row = conn.execute("SELECT * FROM users WHERE role = ? AND is_demo = 1 LIMIT 1", (role,)).fetchone()
            new_token = create_session(conn, row["id"])
            return 200, {"token": new_token, "user": serialize_user(row)}, {}

        if method == "POST" and path == "/api/auth/forgot-password":
            email = str(payload.get("email", "")).strip().lower()
            if not EMAIL_RE.match(email):
                raise ApiError(400, "Please enter a valid registered email address.")
            row = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
            if row is None:
                raise ApiError(404, "No account found with that email address.")
            code = f"{secrets.randbelow(900000) + 100000}"
            now = datetime.now(timezone.utc)
            expires = (now + timedelta(minutes=20)).isoformat(timespec="seconds")
            conn.execute(
                "INSERT INTO password_resets (user_id, reset_code, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)",
                (row["id"], code, expires, now.isoformat(timespec="seconds")),
            )
            conn.commit()
            return 200, {
                "message": "Prototype reset code generated (no external email service configured).",
                "prototype_reset_code": code,
            }, {}

        if method == "POST" and path == "/api/auth/reset-password":
            email = str(payload.get("email", "")).strip().lower()
            code = str(payload.get("reset_code", "")).strip()
            new_password = str(payload.get("new_password", ""))
            if len(new_password) < 6:
                raise ApiError(400, "New password must be at least 6 characters long.")
            user_row = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
            if user_row is None:
                raise ApiError(404, "Account not found.")
            reset_row = conn.execute(
                """
                SELECT * FROM password_resets
                WHERE user_id = ? AND reset_code = ? AND used = 0
                ORDER BY id DESC LIMIT 1
                """,
                (user_row["id"], code),
            ).fetchone()
            if reset_row is None:
                raise ApiError(400, "Invalid or already used reset code.")
            exp = datetime.fromisoformat(reset_row["expires_at"])
            if exp < datetime.now(timezone.utc):
                raise ApiError(400, "Reset code has expired. Please request a new one.")

            conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(new_password), user_row["id"]))
            conn.execute("UPDATE password_resets SET used = 1 WHERE id = ?", (reset_row["id"],))
            conn.commit()
            return 200, {"message": "Password updated successfully. You can now sign in."}, {}

        if method == "POST" and path == "/api/auth/logout":
            if token:
                delete_session(conn, token)
            return 200, {"message": "Signed out."}, {}

        if method == "GET" and path == "/api/auth/me":
            user = _require_auth(conn, token)
            return 200, {"user": user}, {}

        # ---- All routes below require authentication ----
        user = _require_auth(conn, token)
        uid = user["id"]

        # ---- Farms ----
        if method == "GET" and path == "/api/farms":
            farm_ids = _accessible_farm_ids(conn, uid)
            if not farm_ids:
                return 200, {"farms": []}, {}
            placeholders = ",".join("?" for _ in farm_ids)
            rows = conn.execute(f"SELECT * FROM farms WHERE id IN ({placeholders}) ORDER BY id ASC", farm_ids).fetchall()
            return 200, {"farms": [_farm_bundle(conn, r) for r in rows]}, {}

        if method == "POST" and path == "/api/farms":
            _require_perm(user, "can_manage_farms")
            name = str(payload.get("name", "")).strip()
            location = str(payload.get("location", "")).strip()
            if len(name) < 2:
                raise ApiError(400, "Farm name is required.")
            if len(location) < 2:
                raise ApiError(400, "Farm location is required.")
            district = str(payload.get("district", "")).strip()
            state = str(payload.get("state", "")).strip()
            tz = str(payload.get("timezone", "Asia/Kolkata")).strip() or "Asia/Kolkata"
            area = _parse_float(payload.get("total_area", 1.0), "total area", 0.0, 100000.0)
            area_unit = str(payload.get("area_unit", user["units_area"])).strip() or "acres"
            notes = str(payload.get("notes", "")).strip()
            include_demo_weather = bool(payload.get("include_demo_weather", True))
            now_iso = utc_now_iso()

            cur = conn.execute(
                """
                INSERT INTO farms (owner_id, name, location, district, state, timezone, total_area, area_unit, notes, is_demo, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
                """,
                (uid, name, location, district, state, tz, area, area_unit, notes, now_iso, now_iso),
            )
            farm_id = cur.lastrowid
            conn.execute("INSERT INTO farm_members (farm_id, user_id, member_role) VALUES (?, ?, ?)", (farm_id, uid, user["role"]))
            if not user.get("preferred_farm_id"):
                conn.execute("UPDATE users SET preferred_farm_id = ? WHERE id = ?", (farm_id, uid))

            if include_demo_weather:
                conn.execute(
                    """
                    INSERT INTO weather_snapshots (
                        farm_id, location_label, temperature_c, humidity_pct, rainfall_mm_24h,
                        forecast_rain_mm, condition, wind_kph, source_label, is_available, is_demo, recorded_at
                    ) VALUES (?, ?, 28.0, 56, 0.0, 2.0, 'Partly Cloudy', 11.0, 'DEMO WEATHER SNAPSHOT', 1, 1, ?)
                    """,
                    (farm_id, f"{location} (DEMO)", now_iso),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO weather_snapshots (
                        farm_id, location_label, source_label, is_available, is_demo, recorded_at
                    ) VALUES (?, ?, 'WEATHER SERVICE NOT CONNECTED', 0, 0, ?)
                    """,
                    (farm_id, location, now_iso),
                )

            conn.commit()
            farm_row = _assert_farm_access(conn, uid, farm_id)
            return 201, {"farm": _farm_bundle(conn, farm_row)}, {}

        m_farm = re.match(r"^/api/farms/(\d+)$", path)
        if m_farm:
            farm_id = int(m_farm.group(1))
            farm_row = _assert_farm_access(conn, uid, farm_id)
            if method == "PUT":
                _require_perm(user, "can_manage_farms")
                name = str(payload.get("name", farm_row["name"])).strip()
                location = str(payload.get("location", farm_row["location"])).strip()
                if len(name) < 2 or len(location) < 2:
                    raise ApiError(400, "Farm name and location are required.")
                conn.execute(
                    """
                    UPDATE farms
                    SET name = ?, location = ?, district = ?, state = ?, timezone = ?, total_area = ?, area_unit = ?, notes = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        name,
                        location,
                        str(payload.get("district", farm_row["district"])).strip(),
                        str(payload.get("state", farm_row["state"])).strip(),
                        str(payload.get("timezone", farm_row["timezone"])).strip() or "Asia/Kolkata",
                        _parse_float(payload.get("total_area", farm_row["total_area"]), "total area", 0.0, 100000.0),
                        str(payload.get("area_unit", farm_row["area_unit"])).strip() or "acres",
                        str(payload.get("notes", farm_row["notes"])).strip(),
                        utc_now_iso(),
                        farm_id,
                    ),
                )
                conn.commit()
                return 200, {"farm": _farm_bundle(conn, _assert_farm_access(conn, uid, farm_id))}, {}

            if method == "DELETE":
                _require_perm(user, "can_manage_farms")
                conn.execute("DELETE FROM farms WHERE id = ?", (farm_id,))
                conn.commit()
                return 200, {"deleted": True}, {}

        m_weather = re.match(r"^/api/farms/(\d+)/weather/toggle$", path)
        if m_weather and method == "POST":
            farm_id = int(m_weather.group(1))
            farm_row = _assert_farm_access(conn, uid, farm_id)
            latest = conn.execute(
                "SELECT * FROM weather_snapshots WHERE farm_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 1",
                (farm_id,),
            ).fetchone()
            now_iso = utc_now_iso()
            next_avail = 0 if (latest and latest["is_available"]) else 1
            if next_avail == 1:
                conn.execute(
                    """
                    INSERT INTO weather_snapshots (
                        farm_id, location_label, temperature_c, humidity_pct, rainfall_mm_24h,
                        forecast_rain_mm, condition, wind_kph, source_label, is_available, is_demo, recorded_at
                    ) VALUES (?, ?, 28.4, 55, 1.5, 4.0, 'Partly Cloudy (Refreshed DEMO)', 12.0, 'DEMO WEATHER SNAPSHOT', 1, 1, ?)
                    """,
                    (farm_id, f"{farm_row['location']} (DEMO)", now_iso),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO weather_snapshots (
                        farm_id, location_label, source_label, is_available, is_demo, recorded_at
                    ) VALUES (?, ?, 'WEATHER SERVICE UNAVAILABLE (SIMULATED)', 0, 1, ?)
                    """,
                    (farm_id, farm_row["location"], now_iso),
                )
            conn.commit()
            return 200, {"farm": _farm_bundle(conn, farm_row)}, {}

        # ---- Zones ----
        if method == "POST" and path == "/api/zones":
            _require_perm(user, "can_manage_zones")
            farm_id = _parse_int(payload.get("farm_id"), "farm_id")
            _assert_farm_access(conn, uid, farm_id)
            name = str(payload.get("name", "")).strip()
            crop = str(payload.get("crop", "")).strip()
            soil_type = str(payload.get("soil_type", "")).strip()
            if len(name) < 2 or not crop or not soil_type:
                raise ApiError(400, "Zone name, crop, and soil type are required.")
            area = _parse_float(payload.get("area", 1.0), "area", 0.01, 10000.0)
            low = _parse_float(payload.get("moisture_low", 28.0), "low threshold", 5.0, 80.0)
            high = _parse_float(payload.get("moisture_high", 68.0), "high threshold", low + 5.0, 95.0)
            freshness = _parse_int(payload.get("freshness_hours", 12), "freshness_hours")
            sensor_mode = str(payload.get("sensor_mode", "MANUAL_ONLY")).strip()
            if sensor_mode not in ("DEMO_SIMULATED", "MANUAL_ONLY", "DISCONNECTED"):
                sensor_mode = "MANUAL_ONLY"
            now_iso = utc_now_iso()

            cur = conn.execute(
                """
                INSERT INTO zones (
                    farm_id, name, crop, soil_type, area, area_unit, planting_date, irrigation_method,
                    moisture_low, moisture_high, freshness_hours, sensor_mode, sensor_id, calibration_note,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    farm_id,
                    name,
                    crop,
                    soil_type,
                    area,
                    str(payload.get("area_unit", "acres")).strip() or "acres",
                    str(payload.get("planting_date", "")).strip(),
                    str(payload.get("irrigation_method", "Drip")).strip() or "Drip",
                    low,
                    high,
                    max(1, freshness),
                    sensor_mode,
                    str(payload.get("sensor_id", "")).strip(),
                    str(payload.get("calibration_note", "")).strip(),
                    now_iso,
                    now_iso,
                ),
            )
            zone_id = cur.lastrowid
            if sensor_mode == "DEMO_SIMULATED" and payload.get("seed_initial_demo_reading"):
                simulate_demo_reading(conn, zone_id)
            else:
                evaluate_zone_alerts(conn, zone_id, actor_name=user["name"])
            conn.commit()
            z_row = _assert_zone_access(conn, uid, zone_id)
            return 201, {"zone": enrich_zone(conn, z_row)}, {}

        m_zone = re.match(r"^/api/zones/(\d+)$", path)
        if m_zone:
            zone_id = int(m_zone.group(1))
            z_row = _assert_zone_access(conn, uid, zone_id)

            if method == "GET":
                enriched = enrich_zone(conn, z_row)
                readings = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT * FROM readings WHERE zone_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 40",
                        (zone_id,),
                    ).fetchall()
                ]
                observations = [
                    dict(r)
                    for r in conn.execute(
                        """
                        SELECT o.*, u.name AS author_name FROM observations o
                        LEFT JOIN users u ON u.id = o.user_id
                        WHERE o.zone_id = ? ORDER BY o.observed_at DESC, o.id DESC LIMIT 20
                        """,
                        (zone_id,),
                    ).fetchall()
                ]
                assessments = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT * FROM assessments WHERE zone_id = ? ORDER BY assessed_at DESC, id DESC LIMIT 15",
                        (zone_id,),
                    ).fetchall()
                ]
                irrigations = [
                    dict(r)
                    for r in conn.execute(
                        """
                        SELECT i.*, u.name AS author_name FROM irrigation_logs i
                        LEFT JOIN users u ON u.id = i.user_id
                        WHERE i.zone_id = ? ORDER BY i.irrigated_at DESC, i.id DESC LIMIT 20
                        """,
                        (zone_id,),
                    ).fetchall()
                ]
                weather = conn.execute(
                    "SELECT * FROM weather_snapshots WHERE farm_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 1",
                    (z_row["farm_id"],),
                ).fetchone()
                weather_dict = dict(weather) if weather else None
                return 200, {
                    "zone": enriched,
                    "readings": readings,
                    "observations": observations,
                    "assessments": assessments,
                    "irrigation_logs": irrigations,
                    "weather": weather_dict,
                    "guidance": build_irrigation_guidance(enriched, weather_dict),
                }, {}

            if method == "PUT":
                _require_perm(user, "can_manage_zones")
                name = str(payload.get("name", z_row["name"])).strip()
                crop = str(payload.get("crop", z_row["crop"])).strip()
                soil_type = str(payload.get("soil_type", z_row["soil_type"])).strip()
                if len(name) < 2 or not crop or not soil_type:
                    raise ApiError(400, "Zone name, crop, and soil type are required.")
                low = _parse_float(payload.get("moisture_low", z_row["moisture_low"]), "low threshold", 5.0, 80.0)
                high = _parse_float(payload.get("moisture_high", z_row["moisture_high"]), "high threshold", low + 5.0, 95.0)
                sensor_mode = str(payload.get("sensor_mode", z_row["sensor_mode"])).strip()
                if sensor_mode not in ("DEMO_SIMULATED", "MANUAL_ONLY", "DISCONNECTED"):
                    sensor_mode = z_row["sensor_mode"]

                conn.execute(
                    """
                    UPDATE zones
                    SET name = ?, crop = ?, soil_type = ?, area = ?, area_unit = ?, planting_date = ?,
                        irrigation_method = ?, moisture_low = ?, moisture_high = ?, freshness_hours = ?,
                        sensor_mode = ?, sensor_id = ?, calibration_note = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        name,
                        crop,
                        soil_type,
                        _parse_float(payload.get("area", z_row["area"]), "area", 0.01, 10000.0),
                        str(payload.get("area_unit", z_row["area_unit"])).strip() or "acres",
                        str(payload.get("planting_date", z_row["planting_date"])).strip(),
                        str(payload.get("irrigation_method", z_row["irrigation_method"])).strip() or "Drip",
                        low,
                        high,
                        max(1, _parse_int(payload.get("freshness_hours", z_row["freshness_hours"]), "freshness_hours")),
                        sensor_mode,
                        str(payload.get("sensor_id", z_row["sensor_id"])).strip(),
                        str(payload.get("calibration_note", z_row["calibration_note"])).strip(),
                        utc_now_iso(),
                        zone_id,
                    ),
                )
                evaluate_zone_alerts(conn, zone_id, actor_name=user["name"])
                conn.commit()
                return 200, {"zone": enrich_zone(conn, _assert_zone_access(conn, uid, zone_id))}, {}

            if method == "DELETE":
                _require_perm(user, "can_manage_zones")
                conn.execute("DELETE FROM zones WHERE id = ?", (zone_id,))
                conn.commit()
                return 200, {"deleted": True}, {}

        m_sim = re.match(r"^/api/zones/(\d+)/simulate-reading$", path)
        if m_sim and method == "POST":
            _require_perm(user, "can_record_readings")
            zone_id = int(m_sim.group(1))
            _assert_zone_access(conn, uid, zone_id)
            reading = simulate_demo_reading(conn, zone_id)
            return 201, {"reading": reading, "zone": enrich_zone(conn, _assert_zone_access(conn, uid, zone_id))}, {}

        m_mode = re.match(r"^/api/zones/(\d+)/sensor-mode$", path)
        if m_mode and method == "POST":
            _require_perm(user, "can_record_readings")
            zone_id = int(m_mode.group(1))
            _assert_zone_access(conn, uid, zone_id)
            mode = str(payload.get("sensor_mode", "")).strip()
            if mode not in ("DEMO_SIMULATED", "MANUAL_ONLY", "DISCONNECTED"):
                raise ApiError(400, "Invalid sensor_mode.")
            conn.execute("UPDATE zones SET sensor_mode = ?, updated_at = ? WHERE id = ?", (mode, utc_now_iso(), zone_id))
            evaluate_zone_alerts(conn, zone_id, actor_name=user["name"])
            conn.commit()
            return 200, {"zone": enrich_zone(conn, _assert_zone_access(conn, uid, zone_id))}, {}

        # ---- Soil Moisture Readings ----
        if method == "GET" and path == "/api/readings":
            farm_ids = _accessible_farm_ids(conn, uid)
            if not farm_ids:
                return 200, {"readings": []}, {}
            farm_id = _parse_int(qs["farm_id"][0], "farm_id") if qs.get("farm_id") else None
            zone_id = _parse_int(qs["zone_id"][0], "zone_id") if qs.get("zone_id") else None
            placeholders = ",".join("?" for _ in farm_ids)
            params: list = list(farm_ids)
            extra = ""
            if farm_id:
                extra += " AND z.farm_id = ?"
                params.append(farm_id)
            if zone_id:
                extra += " AND z.id = ?"
                params.append(zone_id)
            rows = [
                dict(r)
                for r in conn.execute(
                    f"""
                    SELECT r.*, z.name AS zone_name, z.crop, z.farm_id
                    FROM readings r
                    JOIN zones z ON z.id = r.zone_id
                    WHERE z.farm_id IN ({placeholders}) {extra}
                    ORDER BY r.recorded_at DESC, r.id DESC
                    LIMIT 250
                    """,
                    params,
                ).fetchall()
            ]
            return 200, {"readings": rows}, {}

        if method == "POST" and path == "/api/readings":
            _require_perm(user, "can_record_readings")
            zone_id = _parse_int(payload.get("zone_id"), "zone_id")
            _assert_zone_access(conn, uid, zone_id)
            val = _parse_float(payload.get("value"), "moisture reading", 0.0, 100.0)
            unit = str(payload.get("unit", "% VWC")).strip() or "% VWC"
            recorded_at = str(payload.get("recorded_at", "")).strip() or utc_now_iso()
            calibration_note = str(payload.get("calibration_note", "")).strip()
            notes = str(payload.get("notes", "")).strip()
            now_iso = utc_now_iso()

            cur = conn.execute(
                """
                INSERT INTO readings (
                    zone_id, sensor_id, value, unit, source_type, status_flag,
                    calibration_note, entered_by, notes, recorded_at, created_at
                ) VALUES (?, 'MANUAL-ENTRY', ?, ?, 'MANUAL', 'VALID', ?, ?, ?, ?, ?)
                """,
                (zone_id, round(val, 1), unit, calibration_note, user["name"], notes, recorded_at, now_iso),
            )
            evaluate_zone_alerts(conn, zone_id, actor_name=user["name"])
            conn.commit()
            row = conn.execute("SELECT * FROM readings WHERE id = ?", (cur.lastrowid,)).fetchone()
            return 201, {"reading": dict(row), "zone": enrich_zone(conn, _assert_zone_access(conn, uid, zone_id))}, {}

        # ---- Observations ----
        if method == "POST" and path == "/api/observations":
            _require_perm(user, "can_record_observations")
            zone_id = _parse_int(payload.get("zone_id"), "zone_id")
            z_row = _assert_zone_access(conn, uid, zone_id)
            obs_type = str(payload.get("observation_type", "Field Inspection")).strip() or "Field Inspection"
            symptoms = str(payload.get("symptoms", "")).strip()
            notes = str(payload.get("notes", "")).strip()
            if not symptoms and not notes:
                raise ApiError(400, "Please enter symptoms or observation notes.")
            observed_at = str(payload.get("observed_at", "")).strip() or utc_now_iso()
            image_path, _ = _save_uploaded_image(payload.get("image_data_url"), payload.get("sample_image_path"))
            now_iso = utc_now_iso()

            cur = conn.execute(
                """
                INSERT INTO observations (zone_id, user_id, observation_type, symptoms, notes, image_path, is_demo, observed_at, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
                """,
                (zone_id, uid, obs_type, symptoms, notes, image_path, observed_at, now_iso),
            )
            if payload.get("flag_possible_stress"):
                conn.execute(
                    """
                    INSERT INTO alerts (zone_id, category, severity, reason, status, is_demo, created_at)
                    VALUES (?, 'Possible Plant Stress', 'warning', ?, 'active', 0, ?)
                    """,
                    (zone_id, f"Manual observation in {z_row['name']}: {symptoms or notes[:120]}", now_iso),
                )
            conn.commit()
            row = conn.execute(
                "SELECT o.*, u.name AS author_name FROM observations o LEFT JOIN users u ON u.id = o.user_id WHERE o.id = ?",
                (cur.lastrowid,),
            ).fetchone()
            return 201, {"observation": dict(row)}, {}

        # ---- AI Plant Stress Indicative Assessment ----
        if method == "POST" and path == "/api/stress/assess":
            _require_perm(user, "can_run_stress_check")
            zone_id = _parse_int(payload.get("zone_id"), "zone_id")
            z_row = _assert_zone_access(conn, uid, zone_id)
            enriched_zone = enrich_zone(conn, z_row)
            crop = str(payload.get("crop", z_row["crop"])).strip() or z_row["crop"]
            symptoms = str(payload.get("symptoms", "")).strip()
            filename = str(payload.get("filename", "")).strip()
            image_path, image_bytes = _save_uploaded_image(payload.get("image_data_url"), payload.get("sample_image_path"))
            if not image_path:
                raise ApiError(400, "Please upload a plant photograph or select a sample leaf image.")

            lang = str(payload.get("lang", user.get("language", "en"))).strip()
            result = run_indicative_stress_assessment(
                image_bytes=image_bytes,
                filename=filename or image_path,
                crop=crop,
                symptoms_input=symptoms,
                zone=enriched_zone,
                lang=lang,
            )
            now_iso = utc_now_iso()

            obs_id = None
            if payload.get("save_observation"):
                obs_cur = conn.execute(
                    """
                    INSERT INTO observations (zone_id, user_id, observation_type, symptoms, notes, image_path, is_demo, observed_at, created_at)
                    VALUES (?, ?, 'Plant Stress Photo Check', ?, ?, ?, 1, ?, ?)
                    """,
                    (
                        zone_id,
                        uid,
                        symptoms or result["stress_label"],
                        f"Indicative assessment ({result['confidence_level']}): {result['explanation']}",
                        image_path,
                        now_iso,
                        now_iso,
                    ),
                )
                obs_id = obs_cur.lastrowid

            cur = conn.execute(
                """
                INSERT INTO assessments (
                    zone_id, user_id, observation_id, crop, symptoms_input, image_path, model_version,
                    stress_label, confidence_level, confidence_score, explanation, alternative_causes,
                    limitations, recommendations, is_demo, assessed_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
                """,
                (
                    zone_id,
                    uid,
                    obs_id,
                    crop,
                    symptoms,
                    image_path,
                    result["model_version"],
                    result["stress_label"],
                    result["confidence_level"],
                    result["confidence_score"],
                    result["explanation"],
                    result["alternative_causes"],
                    result["limitations"],
                    result["recommendations"],
                    now_iso,
                ),
            )
            if payload.get("flag_alert") and "No Obvious Stress" not in result["stress_label"]:
                conn.execute(
                    """
                    INSERT INTO alerts (zone_id, category, severity, reason, status, is_demo, created_at)
                    VALUES (?, 'Possible Plant Stress', 'warning', ?, 'active', 1, ?)
                    """,
                    (zone_id, f"Indicative plant stress check on {crop}: {result['stress_label']}", now_iso),
                )
            conn.commit()
            row = conn.execute("SELECT * FROM assessments WHERE id = ?", (cur.lastrowid,)).fetchone()
            return 201, {"assessment": dict(row)}, {}

        m_assess_fb = re.match(r"^/api/assessments/(\d+)/feedback$", path)
        if m_assess_fb and method == "POST":
            _require_perm(user, "can_run_stress_check")
            aid = int(m_assess_fb.group(1))
            a_row = conn.execute(
                """
                SELECT a.* FROM assessments a
                JOIN zones z ON z.id = a.zone_id
                JOIN farm_members fm ON fm.farm_id = z.farm_id
                WHERE a.id = ? AND fm.user_id = ?
                """,
                (aid, uid),
            ).fetchone()
            if a_row is None:
                raise ApiError(404, "Assessment not found.")
            feedback = str(payload.get("user_feedback", "")).strip()
            corrected_crop = str(payload.get("corrected_crop", a_row["crop"])).strip()
            obs_id = a_row["observation_id"]
            now_iso = utc_now_iso()

            if payload.get("save_observation") and not obs_id:
                obs_cur = conn.execute(
                    """
                    INSERT INTO observations (zone_id, user_id, observation_type, symptoms, notes, image_path, is_demo, observed_at, created_at)
                    VALUES (?, ?, 'Saved Stress Assessment', ?, ?, ?, 1, ?, ?)
                    """,
                    (
                        a_row["zone_id"],
                        uid,
                        a_row["symptoms_input"] or a_row["stress_label"],
                        f"Crop: {corrected_crop or a_row['crop']}. {a_row['explanation']}",
                        a_row["image_path"],
                        now_iso,
                        now_iso,
                    ),
                )
                obs_id = obs_cur.lastrowid

            conn.execute(
                "UPDATE assessments SET user_feedback = ?, corrected_crop = ?, observation_id = ? WHERE id = ?",
                (feedback, corrected_crop, obs_id, aid),
            )
            if payload.get("flag_alert"):
                existing = conn.execute(
                    "SELECT id FROM alerts WHERE zone_id = ? AND category = 'Possible Plant Stress' AND status = 'active'",
                    (a_row["zone_id"],),
                ).fetchone()
                if existing is None:
                    conn.execute(
                        """
                        INSERT INTO alerts (zone_id, category, severity, reason, status, is_demo, created_at)
                        VALUES (?, 'Possible Plant Stress', 'warning', ?, 'active', 1, ?)
                        """,
                        (a_row["zone_id"], f"Saved stress observation for {corrected_crop or a_row['crop']}: {a_row['stress_label']}", now_iso),
                    )
            conn.commit()
            updated = conn.execute("SELECT * FROM assessments WHERE id = ?", (aid,)).fetchone()
            return 200, {"assessment": dict(updated)}, {}

        # ---- Smart Irrigation Guidance & Logs ----
        if method == "GET" and path == "/api/guidance":
            farm_ids = _accessible_farm_ids(conn, uid)
            if not farm_ids:
                return 200, {"guidance": []}, {}
            target_farm_id = _parse_int(qs["farm_id"][0], "farm_id") if qs.get("farm_id") else farm_ids[0]
            lang = qs.get("lang", [user.get("language", "en")])[0]
            _assert_farm_access(conn, uid, target_farm_id)
            weather = conn.execute(
                "SELECT * FROM weather_snapshots WHERE farm_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 1",
                (target_farm_id,),
            ).fetchone()
            w_dict = dict(weather) if weather else None
            zones = conn.execute("SELECT * FROM zones WHERE farm_id = ? ORDER BY id ASC", (target_farm_id,)).fetchall()
            guidance_items = [build_irrigation_guidance(enrich_zone(conn, z), w_dict, lang=lang) for z in zones]
            return 200, {"guidance": guidance_items, "weather": w_dict}, {}

        if method == "POST" and path == "/api/irrigation":
            _require_perm(user, "can_log_irrigation")
            zone_id = _parse_int(payload.get("zone_id"), "zone_id")
            _assert_zone_access(conn, uid, zone_id)
            method_name = str(payload.get("method", "Drip")).strip() or "Drip"
            duration = _parse_int(payload.get("duration_minutes", 30), "duration_minutes")
            volume = _parse_float(payload.get("volume_liters", 500), "volume_liters", 0.0, 500000.0)
            basis = str(payload.get("decision_basis", "")).strip()
            notes = str(payload.get("notes", "")).strip()
            irrigated_at = str(payload.get("irrigated_at", "")).strip() or utc_now_iso()
            now_iso = utc_now_iso()

            cur = conn.execute(
                """
                INSERT INTO irrigation_logs (zone_id, user_id, method, duration_minutes, volume_liters, decision_basis, notes, irrigated_at, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (zone_id, uid, method_name, max(0, duration), round(volume, 1), basis, notes, irrigated_at, now_iso),
            )
            conn.commit()
            row = conn.execute(
                "SELECT i.*, u.name AS author_name FROM irrigation_logs i LEFT JOIN users u ON u.id = i.user_id WHERE i.id = ?",
                (cur.lastrowid,),
            ).fetchone()
            return 201, {"irrigation_log": dict(row)}, {}

        # ---- Alerts ----
        if method == "GET" and path == "/api/alerts":
            farm_ids = _accessible_farm_ids(conn, uid)
            if not farm_ids:
                return 200, {"alerts": []}, {}
            placeholders = ",".join("?" for _ in farm_ids)
            params: list = list(farm_ids)
            clauses = ""
            if qs.get("farm_id"):
                clauses += " AND z.farm_id = ?"
                params.append(_parse_int(qs["farm_id"][0], "farm_id"))
            if qs.get("status") and qs["status"][0] != "all":
                clauses += " AND al.status = ?"
                params.append(qs["status"][0])
            if qs.get("category") and qs["category"][0] != "all":
                clauses += " AND al.category = ?"
                params.append(qs["category"][0])
            if qs.get("severity") and qs["severity"][0] != "all":
                clauses += " AND al.severity = ?"
                params.append(qs["severity"][0])

            rows = [
                dict(r)
                for r in conn.execute(
                    f"""
                    SELECT al.*, z.name AS zone_name, z.crop, z.farm_id, f.name AS farm_name
                    FROM alerts al
                    JOIN zones z ON z.id = al.zone_id
                    JOIN farms f ON f.id = z.farm_id
                    WHERE z.farm_id IN ({placeholders}) {clauses}
                    ORDER BY CASE al.status WHEN 'active' THEN 0 WHEN 'acknowledged' THEN 1 ELSE 2 END, al.created_at DESC, al.id DESC
                    """,
                    params,
                ).fetchall()
            ]
            return 200, {"alerts": rows}, {}

        m_ack = re.match(r"^/api/alerts/(\d+)/(acknowledge|dismiss)$", path)
        if m_ack and method == "POST":
            _require_perm(user, "can_acknowledge_alerts")
            alert_id = int(m_ack.group(1))
            action = m_ack.group(2)
            row = conn.execute(
                """
                SELECT al.* FROM alerts al
                JOIN zones z ON z.id = al.zone_id
                JOIN farm_members fm ON fm.farm_id = z.farm_id
                WHERE al.id = ? AND fm.user_id = ?
                """,
                (alert_id, uid),
            ).fetchone()
            if row is None:
                raise ApiError(404, "Alert not found.")
            now_iso = utc_now_iso()
            action_note = str(payload.get("action_note", "")).strip()
            if action == "acknowledge":
                conn.execute(
                    "UPDATE alerts SET status = 'acknowledged', acknowledged_by = ?, acknowledged_at = ?, action_note = ? WHERE id = ?",
                    (user["name"], now_iso, action_note, alert_id),
                )
            else:
                conn.execute(
                    "UPDATE alerts SET status = 'dismissed', dismissed_at = ?, action_note = ? WHERE id = ?",
                    (now_iso, action_note, alert_id),
                )
            conn.commit()
            updated = conn.execute(
                "SELECT al.*, z.name AS zone_name, z.crop, z.farm_id, f.name AS farm_name FROM alerts al JOIN zones z ON z.id = al.zone_id JOIN farms f ON f.id = z.farm_id WHERE al.id = ?",
                (alert_id,),
            ).fetchone()
            return 200, {"alert": dict(updated)}, {}

        # ---- History & Reports ----
        if method == "GET" and path in ("/api/history", "/api/reports/export"):
            farm_ids = _accessible_farm_ids(conn, uid)
            farm_id = _parse_int(qs["farm_id"][0], "farm_id") if qs.get("farm_id") and qs["farm_id"][0] else None
            zone_id = _parse_int(qs["zone_id"][0], "zone_id") if qs.get("zone_id") and qs["zone_id"][0] else None
            start_date = qs["start_date"][0] if qs.get("start_date") else None
            end_date = qs["end_date"][0] if qs.get("end_date") else None
            report = build_history_and_report(conn, farm_ids, farm_id, zone_id, start_date, end_date)

            if path == "/api/history":
                return 200, report, {}

            fmt = (qs.get("format", ["csv"])[0]).lower()
            if fmt == "json":
                body_bytes = json.dumps(report, indent=2).encode("utf-8")
                return 200, body_bytes, {
                    "Content-Type": "application/json; charset=utf-8",
                    "Content-Disposition": 'attachment; filename="agripulse-report.json"',
                }

            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow(["Record Type", "Timestamp", "Farm", "Zone", "Crop", "Details", "Source / Actor"])
            for r in report["readings"]:
                writer.writerow(["Soil Moisture", r["recorded_at"], r["farm_name"], r["zone_name"], r["crop"], f"{r['value']} {r['unit']}", r["source_type"]])
            for o in report["observations"]:
                writer.writerow(["Observation", o["observed_at"], o["farm_name"], o["zone_name"], o["crop"], f"{o['observation_type']}: {o['symptoms']} - {o['notes']}", o.get("author_name") or ""])
            for a in report["assessments"]:
                writer.writerow(["Indicative Stress Check", a["assessed_at"], a["farm_name"], a["zone_name"], a["crop"], f"{a['stress_label']} ({a['confidence_level']})", a["model_version"]])
            for ir in report["irrigation_logs"]:
                writer.writerow(["Irrigation Log", ir["irrigated_at"], ir["farm_name"], ir["zone_name"], ir["crop"], f"{ir['method']} ({ir['duration_minutes']} min, {ir['volume_liters']} L) - {ir['decision_basis']}", ir.get("author_name") or ""])
            for al in report["alerts"]:
                writer.writerow(["Alert", al["created_at"], al["farm_name"], al["zone_name"], al["crop"], f"[{al['severity'].upper()}] {al['category']}: {al['reason']}", al["status"]])

            return 200, buf.getvalue().encode("utf-8"), {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Disposition": 'attachment; filename="agripulse-report.csv"',
            }

        # ---- Profile & Settings ----
        if method == "PUT" and path == "/api/settings":
            name = str(payload.get("name", user["name"])).strip()
            if len(name) < 2:
                raise ApiError(400, "Display name must be at least 2 characters.")
            phone = str(payload.get("phone", user["phone"])).strip()
            preferred_farm_id = payload.get("preferred_farm_id", user["preferred_farm_id"])
            if preferred_farm_id is not None and preferred_farm_id != "":
                preferred_farm_id = _parse_int(preferred_farm_id, "preferred_farm_id")
            else:
                preferred_farm_id = None

            if user_has_permission(user, "can_manage_settings"):
                units_moisture = str(payload.get("units_moisture", user["units_moisture"])).strip() or "% VWC"
                units_area = str(payload.get("units_area", user["units_area"])).strip() or "acres"
                units_temp = str(payload.get("units_temp", user["units_temp"])).strip() or "C"
                units_volume = str(payload.get("units_volume", user["units_volume"])).strip() or "liters"
                language = str(payload.get("language", user["language"])).strip() or "en"
                n_low = 1 if payload.get("notify_low_moisture", user["notify_low_moisture"]) else 0
                n_high = 1 if payload.get("notify_high_moisture", user["notify_high_moisture"]) else 0
                n_stress = 1 if payload.get("notify_stress", user["notify_stress"]) else 0
                n_stale = 1 if payload.get("notify_stale", user["notify_stale"]) else 0
            else:
                units_moisture = user["units_moisture"]
                units_area = user["units_area"]
                units_temp = user["units_temp"]
                units_volume = user["units_volume"]
                language = str(payload.get("language", user["language"])).strip() or user["language"]
                n_low = int(user["notify_low_moisture"])
                n_high = int(user["notify_high_moisture"])
                n_stress = int(user["notify_stress"])
                n_stale = int(user["notify_stale"])

            conn.execute(
                """
                UPDATE users
                SET name = ?, phone = ?, preferred_farm_id = ?, units_moisture = ?, units_area = ?,
                    units_temp = ?, units_volume = ?, language = ?, notify_low_moisture = ?,
                    notify_high_moisture = ?, notify_stress = ?, notify_stale = ?
                WHERE id = ?
                """,
                (name, phone, preferred_farm_id, units_moisture, units_area, units_temp, units_volume, language, n_low, n_high, n_stress, n_stale, uid),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
            return 200, {"user": serialize_user(row)}, {}

        if method == "POST" and path == "/api/demo/reset":
            _require_perm(user, "can_manage_settings")
            conn.close()
            init_db(force_reseed_demo=True)
            conn = get_connection()
            row = conn.execute("SELECT * FROM users WHERE role = ? AND is_demo = 1 LIMIT 1", (ROLE_FARMER,)).fetchone()
            new_token = create_session(conn, row["id"])
            return 200, {"message": "Demo environment reset to initial sample state.", "token": new_token, "user": serialize_user(row)}, {}

        raise ApiError(404, f"Endpoint not found: {method} {path}")
    finally:
        conn.close()
