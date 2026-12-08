from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import sqlite3
import threading
import time
import uuid
from datetime import datetime, timezone

from app.core.config import Settings, get_settings
from app.core.exceptions import AuthenticationError, BadRequestError, ConflictError
from app.models.auth_schemas import (
    AuthResponse,
    AuthUser,
    ForgotPasswordResponse,
)

PBKDF2_ITERATIONS = 120_000


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode(data + padding)


def _hash_password(password: str, salt: str | None = None) -> str:
    used_salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        used_salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    )
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${used_salt}${digest.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, iter_str, salt, expected_hex = stored_hash.split("$", 3)
        if algo != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
        digest = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt.encode("utf-8"),
            iterations,
        )
        return hmac.compare_digest(digest.hex(), expected_hex)
    except Exception:
        return False


def _hash_reset_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class AuthService:
    """Self-contained SQLite + PBKDF2 + HMAC-SHA256 authentication service (no client project data stored)."""

    def __init__(self, db_path: str | None = None, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self.db_path = db_path or self.settings.auth_db_path
        self._lock = threading.Lock()
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS password_resets (
                    token_hash TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    expires_at INTEGER NOT NULL,
                    used INTEGER NOT NULL DEFAULT 0,
                    FOREIGN KEY(user_id) REFERENCES users(id)
                )
                """
            )
            conn.commit()

    def _create_access_token(self, user: AuthUser) -> str:
        header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
        exp = int(time.time()) + self.settings.auth_token_ttl_minutes * 60
        payload_dict = {
            "sub": user.id,
            "email": user.email,
            "name": user.name,
            "exp": exp,
        }
        payload = _b64url_encode(json.dumps(payload_dict).encode("utf-8"))
        signing_input = f"{header}.{payload}".encode("ascii")
        sig = hmac.new(
            self.settings.auth_secret_key.encode("utf-8"),
            signing_input,
            hashlib.sha256,
        ).digest()
        return f"{header}.{payload}.{_b64url_encode(sig)}"

    def verify_access_token(self, token: str) -> AuthUser:
        try:
            header_b64, payload_b64, sig_b64 = token.split(".", 2)
        except ValueError as exc:
            raise AuthenticationError("Invalid authentication token.") from exc

        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(
            self.settings.auth_secret_key.encode("utf-8"),
            signing_input,
            hashlib.sha256,
        ).digest()
        if not hmac.compare_digest(_b64url_decode(sig_b64), expected_sig):
            raise AuthenticationError("Invalid authentication token signature.")

        try:
            payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        except Exception as exc:
            raise AuthenticationError("Malformed authentication token.") from exc

        if int(payload.get("exp", 0)) < int(time.time()):
            raise AuthenticationError("Session expired. Please log in again.")

        user_id = payload.get("sub")
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT id, name, email, created_at FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
        if row is None:
            raise AuthenticationError("User account not found.")

        return AuthUser(
            id=row["id"],
            name=row["name"],
            email=row["email"],
            created_at=row["created_at"],
        )

    def signup(self, name: str, email: str, password: str) -> AuthResponse:
        user_id = f"usr-{uuid.uuid4().hex[:12]}"
        created_at = datetime.now(timezone.utc).isoformat()
        password_hash = _hash_password(password)

        with self._lock, self._connect() as conn:
            existing = conn.execute(
                "SELECT id FROM users WHERE email = ?",
                (email,),
            ).fetchone()
            if existing is not None:
                raise ConflictError("An account with this email already exists.")
            conn.execute(
                "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
                (user_id, name, email, password_hash, created_at),
            )
            conn.commit()

        user = AuthUser(id=user_id, name=name, email=email, created_at=created_at)
        token = self._create_access_token(user)
        return AuthResponse(
            access_token=token,
            expires_in_minutes=self.settings.auth_token_ttl_minutes,
            user=user,
        )

    def login(self, email: str, password: str) -> AuthResponse:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?",
                (email,),
            ).fetchone()

        if row is None or not _verify_password(password, row["password_hash"]):
            raise AuthenticationError("Invalid email or password.")

        user = AuthUser(
            id=row["id"],
            name=row["name"],
            email=row["email"],
            created_at=row["created_at"],
        )
        token = self._create_access_token(user)
        return AuthResponse(
            access_token=token,
            expires_in_minutes=self.settings.auth_token_ttl_minutes,
            user=user,
        )

    def forgot_password(self, email: str) -> ForgotPasswordResponse:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT id FROM users WHERE email = ?",
                (email,),
            ).fetchone()
            if row is None:
                return ForgotPasswordResponse(
                    message=(
                        "If an account exists for that email, a password reset link has been prepared."
                    ),
                    reset_token=None,
                    expires_in_minutes=self.settings.auth_reset_ttl_minutes,
                )

            raw_token = secrets.token_urlsafe(24)
            token_hash = _hash_reset_token(raw_token)
            expires_at = int(time.time()) + self.settings.auth_reset_ttl_minutes * 60
            conn.execute(
                "INSERT INTO password_resets (token_hash, user_id, expires_at, used) VALUES (?, ?, ?, 0)",
                (token_hash, row["id"], expires_at),
            )
            conn.commit()

        # In local/development mode without an external SMTP server, surface the one-time token so
        # users can complete the reset flow cleanly via /reset-password.
        preview_token = (
            raw_token if self.settings.environment.lower() != "production" else None
        )
        return ForgotPasswordResponse(
            message=(
                "Password reset token generated. Use it below or open the reset link to set a new password."
                if preview_token
                else "If an account exists for that email, a password reset link has been sent."
            ),
            reset_token=preview_token,
            expires_in_minutes=self.settings.auth_reset_ttl_minutes,
        )

    def reset_password(self, token: str, new_password: str) -> None:
        token_hash = _hash_reset_token(token)
        now = int(time.time())
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT user_id, expires_at, used FROM password_resets WHERE token_hash = ?",
                (token_hash,),
            ).fetchone()
            if row is None or row["used"] == 1:
                raise BadRequestError("Invalid or already used password reset token.")
            if int(row["expires_at"]) < now:
                raise BadRequestError("Password reset token has expired. Please request a new one.")

            new_hash = _hash_password(new_password)
            conn.execute(
                "UPDATE users SET password_hash = ? WHERE id = ?",
                (new_hash, row["user_id"]),
            )
            conn.execute(
                "UPDATE password_resets SET used = 1 WHERE token_hash = ?",
                (token_hash,),
            )
            conn.commit()

    def change_password(self, user_id: str, current_password: str, new_password: str) -> None:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT password_hash FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
            if row is None or not _verify_password(current_password, row["password_hash"]):
                raise AuthenticationError("Current password is incorrect.")
            conn.execute(
                "UPDATE users SET password_hash = ? WHERE id = ?",
                (_hash_password(new_password), user_id),
            )
            conn.commit()


_auth_service: AuthService | None = None


def get_auth_service() -> AuthService:
    global _auth_service
    if _auth_service is None:
        _auth_service = AuthService()
    return _auth_service
