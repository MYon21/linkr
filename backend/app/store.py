"""Local ciphertext store.

The file holds scrambled payloads and token fingerprints only. Plaintext,
link keys, passwords and raw access tokens are never written here.
"""

from __future__ import annotations

import json
import os
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

FAILURE_LIMIT = 8
LOCK_SECONDS = 15 * 60


def default_path() -> Path:
    configured = os.environ.get("LINKR_DATA_FILE")
    if configured:
        return Path(configured)
    return Path(__file__).resolve().parent.parent / "data" / "secrets.json"


@dataclass
class RevealOk:
    ciphertext: str
    iv: str
    view_seconds: int


class SecretStore:
    def __init__(self, path: Path) -> None:
        self._path = path
        self._lock = threading.Lock()
        self._rows: dict[str, dict[str, Any]] = {}
        self._load()

    def _load(self) -> None:
        if not self._path.exists():
            return
        try:
            raw = json.loads(self._path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            self._rows = {}
            return
        rows = raw.get("secrets") if isinstance(raw, dict) else None
        self._rows = rows if isinstance(rows, dict) else {}

    def _save(self) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        payload = json.dumps({"secrets": self._rows}, separators=(",", ":"))
        temporary = self._path.with_suffix(".json.tmp")
        temporary.write_text(payload, encoding="utf-8")
        os.replace(temporary, self._path)

    def _drop_expired(self, now: float) -> None:
        stale = [key for key, row in self._rows.items() if float(row.get("expires_at", 0)) <= now]
        for key in stale:
            self._rows.pop(key, None)

    def create(self, row: dict[str, Any]) -> float | None:
        with self._lock:
            now = time.time()
            self._drop_expired(now)
            secret_id = str(row["id"])
            if secret_id in self._rows:
                return None
            expires_at = now + int(row["ttl_seconds"])
            self._rows[secret_id] = {
                "ciphertext": row["ciphertext"],
                "iv": row["iv"],
                "kdf_salt": row["kdf_salt"],
                "access_hash": row["access_hash"],
                "revoke_hash": row["revoke_hash"],
                "view_seconds": row["view_seconds"],
                "expires_at": expires_at,
                "failures": 0,
                "locked_until": 0,
            }
            self._save()
            return expires_at

    def peek(self, secret_id: str) -> dict[str, Any] | None:
        with self._lock:
            now = time.time()
            self._drop_expired(now)
            row = self._rows.get(secret_id)
            if row is None:
                self._save()
                return None
            return {
                "kdf_salt": row["kdf_salt"],
                "view_seconds": int(row["view_seconds"]),
                "expires_at": float(row["expires_at"]),
            }

    def reveal(self, secret_id: str, access_hash: str) -> RevealOk | str:
        """Return the payload and delete it, or 'denied' / 'unavailable'.

        A wrong fingerprint does not delete the row. Eight wrong tries lock
        further tries for 15 minutes, still without deleting it.
        """
        with self._lock:
            now = time.time()
            self._drop_expired(now)
            row = self._rows.get(secret_id)
            if row is None:
                self._save()
                return "unavailable"
            if float(row.get("locked_until", 0)) > now:
                return "denied"
            if not _same(str(row["access_hash"]), access_hash):
                failures = int(row.get("failures", 0)) + 1
                row["failures"] = 0 if failures >= FAILURE_LIMIT else failures
                if failures >= FAILURE_LIMIT:
                    row["locked_until"] = now + LOCK_SECONDS
                self._save()
                return "denied"
            revealed = RevealOk(ciphertext=str(row["ciphertext"]), iv=str(row["iv"]), view_seconds=int(row["view_seconds"]))
            self._rows.pop(secret_id, None)
            self._save()
            return revealed

    def revoke(self, secret_id: str, revoke_hash: str) -> bool:
        with self._lock:
            now = time.time()
            self._drop_expired(now)
            row = self._rows.get(secret_id)
            if row is None or not row.get("revoke_hash"):
                self._save()
                return False
            if not _same(str(row["revoke_hash"]), revoke_hash):
                return False
            self._rows.pop(secret_id, None)
            self._save()
            return True


def _same(stored: str, presented: str) -> bool:
    import hmac

    if len(stored) != len(presented):
        return False
    return hmac.compare_digest(stored, presented)
