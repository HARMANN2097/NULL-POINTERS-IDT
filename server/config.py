"""Central configuration, constants, crop baselines, and role permissions."""

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"
IS_VERCEL = bool(os.environ.get("VERCEL") or os.environ.get("VERCEL_ENV"))

if IS_VERCEL:
    DATA_DIR = Path("/tmp/agripulse_data")
    UPLOAD_DIR = Path("/tmp/agripulse_uploads")
else:
    DATA_DIR = BASE_DIR / "data"
    UPLOAD_DIR = BASE_DIR / "uploads"

DB_PATH = DATA_DIR / "agripulse.db"

DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8000

SESSION_TTL_HOURS = 72
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}

ROLE_FARMER = "farmer"
ROLE_WORKER = "worker"
ROLE_ADVISER = "adviser"

ROLE_LABELS = {
    ROLE_FARMER: "Farmer / Farm Manager",
    ROLE_WORKER: "Farm Worker",
    ROLE_ADVISER: "Agricultural Adviser",
}

ROLE_PERMISSIONS = {
    ROLE_FARMER: {
        "can_manage_farms": True,
        "can_manage_zones": True,
        "can_record_readings": True,
        "can_record_observations": True,
        "can_run_stress_check": True,
        "can_log_irrigation": True,
        "can_acknowledge_alerts": True,
        "can_manage_settings": True,
        "can_export_reports": True,
    },
    ROLE_WORKER: {
        "can_manage_farms": False,
        "can_manage_zones": False,
        "can_record_readings": True,
        "can_record_observations": True,
        "can_run_stress_check": True,
        "can_log_irrigation": True,
        "can_acknowledge_alerts": True,
        "can_manage_settings": False,
        "can_export_reports": True,
    },
    ROLE_ADVISER: {
        "can_manage_farms": False,
        "can_manage_zones": False,
        "can_record_readings": False,
        "can_record_observations": True,
        "can_run_stress_check": True,
        "can_log_irrigation": False,
        "can_acknowledge_alerts": False,
        "can_manage_settings": False,
        "can_export_reports": True,
    },
}

CROP_PROFILES = {
    "Ragi (Finger Millet)": {"low": 25.0, "high": 60.0, "note": "Drought-tolerant millet; avoid waterlogging."},
    "Tomato": {"low": 30.0, "high": 65.0, "note": "Sensitive to sudden moisture swings during flowering/fruiting."},
    "Maize": {"low": 28.0, "high": 65.0, "note": "Moderate root-zone moisture needed especially at tasseling."},
    "Groundnut": {"low": 24.0, "high": 58.0, "note": "Prefers well-drained soil; excess moisture risks pod rot."},
    "Chilli": {"low": 28.0, "high": 62.0, "note": "Steady light moisture supports fruit set; avoid standing water."},
    "Onion": {"low": 30.0, "high": 64.0, "note": "Shallow root system requires careful light monitoring."},
    "Paddy": {"low": 45.0, "high": 85.0, "note": "Higher moisture tolerance depending on cultivation method."},
    "Banana": {"low": 35.0, "high": 72.0, "note": "High water demand with good drainage requirement."},
}

SOIL_PROFILES = {
    "Red Loam": "Moderate drainage and balanced water-holding capacity; warms quickly in sun.",
    "Sandy Loam": "Fast drainage and lower water retention; loses moisture faster between irrigations.",
    "Black Clay (Vertisol)": "High water retention and slow drainage; prone to surface crusting or waterlogging.",
    "Alluvial Loam": "Fertile, generally balanced porosity with moderate retention.",
    "Laterite Soil": "Porous, often acidic topsoil; benefits from mulching and frequent small checks.",
}

ALERT_CATEGORIES = (
    "Low Soil Moisture",
    "Unusually High Moisture",
    "Possible Plant Stress",
    "Sensor Disconnection",
    "Stale Readings",
    "Missing Data",
)
