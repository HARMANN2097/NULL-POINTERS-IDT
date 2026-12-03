"""Authentication, password hashing, session management, and RBAC helpers."""

from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets
import sqlite3

from .config import ROLE_LABELS, ROLE_PERMISSIONS, SESSION_TTL_HOURS

PBKDF2_ITERATIONS = 120_000


def utc_now_iso() -> str:
    """Return current UTC timestamp formatted in ISO-8601."""
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def hash_password(password: str) -> str:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256 with a random salt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2-HMAC-SHA256 hash."""
    try:
        algorithm, iter_str, salt_hex, digest_hex = stored_hash.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
    except (ValueError, TypeError):
        return False

    candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return hmac.compare_digest(candidate, expected)


def create_session(conn: sqlite3.Connection, user_id: int) -> str:
    """Create a persistent session token for the given user ID."""
    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    expires = now + timedelta(hours=SESSION_TTL_HOURS)
    conn.execute(
        "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
        (token, user_id, expires.isoformat(timespec="seconds"), now.isoformat(timespec="seconds")),
    )
    conn.commit()
    return token


def delete_session(conn: sqlite3.Connection, token: str) -> None:
    """Revoke a session token."""
    conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
    conn.commit()


def serialize_user(row: sqlite3.Row) -> dict:
    """Convert a user database row to a safe JSON-serializable dict without password hash."""
    role = row["role"]
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "role": role,
        "role_label": ROLE_LABELS.get(role, role.title()),
        "permissions": ROLE_PERMISSIONS.get(role, ROLE_PERMISSIONS["farmer"]),
        "phone": row["phone"] or "",
        "preferred_farm_id": row["preferred_farm_id"],
        "units_moisture": row["units_moisture"],
        "units_area": row["units_area"],
        "units_temp": row["units_temp"],
        "units_volume": row["units_volume"],
        "language": row["language"],
        "notify_low_moisture": bool(row["notify_low_moisture"]),
        "notify_high_moisture": bool(row["notify_high_moisture"]),
        "notify_stress": bool(row["notify_stress"]),
        "notify_stale": bool(row["notify_stale"]),
        "is_demo": bool(row["is_demo"]),
        "created_at": row["created_at"],
    }


def get_user_by_token(conn: sqlite3.Connection, token: str) -> dict | None:
    """Return serialized user dict for a valid non-expired session token, else None."""
    if not token:
        return None
    row = conn.execute(
        """
        SELECT u.*, s.expires_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ?
        """,
        (token,),
    ).fetchone()
    if row is None:
        return None

    try:
        expires_at = datetime.fromisoformat(row["expires_at"])
        if expires_at < datetime.now(timezone.utc):
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
            conn.commit()
            return None
    except ValueError:
        return None

    return serialize_user(row)


def user_has_permission(user: dict | None, permission: str) -> bool:
    """Return True if the user exists and holds the specified permission."""
    if not user:
        return False
    return bool(user.get("permissions", {}).get(permission, False))
