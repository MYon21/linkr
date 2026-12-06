"""Linkr secret API.

Stores ciphertext only. Opening a record does not consume it; reveal does,
and only for the matching access fingerprint.
"""

from __future__ import annotations

import hashlib
import os
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from urllib.parse import urlparse

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from .store import SecretStore, default_path

ID = r"^[A-Za-z0-9_-]{22}$"
TOKEN = r"^[A-Za-z0-9_-]{43}$"
HASH = r"^[0-9a-f]{64}$"
IV = r"^[A-Za-z0-9_-]{16}$"
SALT = r"^[A-Za-z0-9_-]{22}$"
CIPHER = r"^[A-Za-z0-9_-]+$"

LIMITS = {"create": (20, 600), "peek": (120, 600), "reveal": (40, 600), "revoke": (40, 600)}


class CreateBody(BaseModel):
    id: str = Field(pattern=ID)
    ciphertext: str = Field(pattern=CIPHER, max_length=60000)
    iv: str = Field(pattern=IV)
    kdfSalt: str | None = Field(default=None, pattern=SALT)
    accessHash: str = Field(pattern=HASH)
    revokeHash: str | None = Field(default=None, pattern=HASH)
    viewSeconds: int = Field(ge=5, le=600)
    ttlSeconds: int = Field(ge=300, le=604800)


class IdBody(BaseModel):
    id: str = Field(pattern=ID)


class RevealBody(BaseModel):
    id: str = Field(pattern=ID)
    accessToken: str = Field(pattern=TOKEN)


class RevokeBody(BaseModel):
    id: str = Field(pattern=ID)
    revokeToken: str = Field(pattern=TOKEN)


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, action: str, client: str) -> bool:
        limit, window = LIMITS[action]
        bucket = hashlib.sha256(f"{action}|{client}".encode()).hexdigest()
        now = time.time()
        hits = self._hits[bucket]
        while hits and now - hits[0] > window:
            hits.popleft()
        if len(hits) >= limit:
            return False
        hits.append(now)
        return True


def _origin_allowed(origin: str | None, allowed: set[str], request: Request) -> bool:
    if origin is None or origin in allowed:
        return True
    parsed = urlparse(origin)
    host = parsed.hostname
    if parsed.scheme not in {"http", "https"} or not host:
        return False
    if host in {"localhost", "127.0.0.1"}:
        return True
    # Same-origin calls through the public /api rewrite. The browser's origin
    # is the deployment host, not the internal service address.
    if os.environ.get("VERCEL") == "1":
        forwarded = (request.headers.get("x-forwarded-host") or "").split(",")[0].strip().split(":")[0]
        deployed = {
            os.environ.get("VERCEL_URL", ""),
            os.environ.get("VERCEL_BRANCH_URL", ""),
            os.environ.get("VERCEL_PROJECT_PRODUCTION_URL", ""),
            forwarded,
        }
        deployed.discard("")
        if host in deployed:
            return True
    return False


def _origins() -> list[str]:
    raw = os.environ.get("LINKR_ORIGINS", "http://localhost:8080,http://127.0.0.1:8080")
    return [item.strip() for item in raw.split(",") if item.strip()]


def create_app(store: SecretStore | None = None, limiter: RateLimiter | None = None) -> FastAPI:
    app = FastAPI(title="Linkr", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.store = store or SecretStore(default_path())
    app.state.limiter = limiter or RateLimiter()
    allowed = set(_origins())

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(allowed),
        allow_methods=["POST", "GET"],
        allow_headers=["content-type", "x-linkr-intent"],
        max_age=600,
    )

    @app.middleware("http")
    async def quiet_headers(request: Request, call_next):
        origin = request.headers.get("origin")
        if not _origin_allowed(origin, allowed, request):
            return JSONResponse({"ok": False, "reason": "failed"}, status_code=403)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    def client_of(request: Request) -> str:
        peer = request.client.host if request.client else "unknown"
        if peer in {"127.0.0.1", "::1"}:
            forwarded = request.headers.get("x-forwarded-for", "")
            first = forwarded.split(",")[0].strip()
            if first:
                return first
        return peer

    def gated(request: Request, action: str) -> JSONResponse | None:
        if request.headers.get("x-linkr-intent") != action:
            return JSONResponse({"ok": False, "reason": "failed"}, status_code=403)
        if not app.state.limiter.allow(action, client_of(request)):
            if action == "create":
                return JSONResponse({"ok": False, "reason": "busy"}, status_code=429)
            if action == "revoke":
                return JSONResponse({"ok": False}, status_code=429)
            return JSONResponse({"status": "busy"}, status_code=429)
        return None

    @app.get("/api/v1/health")
    def health() -> dict[str, bool]:
        return {"ok": True}

    @app.post("/api/v1/secrets")
    async def create_secret(body: CreateBody, request: Request):
        blocked = gated(request, "create")
        if blocked:
            return blocked
        store_row = {
            "id": body.id,
            "ciphertext": body.ciphertext,
            "iv": body.iv,
            "kdf_salt": body.kdfSalt,
            "access_hash": body.accessHash,
            "revoke_hash": body.revokeHash,
            "view_seconds": body.viewSeconds,
            "ttl_seconds": body.ttlSeconds,
        }
        expires_at = app.state.store.create(store_row)
        if expires_at is None:
            return JSONResponse({"ok": False, "reason": "failed"}, status_code=409)
        expires = datetime.fromtimestamp(expires_at, timezone.utc).isoformat()
        return {"ok": True, "expiresAt": expires}

    @app.post("/api/v1/secrets/peek")
    async def peek_secret(body: IdBody, request: Request):
        blocked = gated(request, "peek")
        if blocked:
            return blocked
        row = app.state.store.peek(body.id)
        if row is None:
            return {"status": "unavailable"}
        expires = datetime.fromtimestamp(row["expires_at"], timezone.utc).isoformat()
        return {"status": "available", "kdfSalt": row["kdf_salt"], "viewSeconds": row["view_seconds"], "expiresAt": expires}

    @app.post("/api/v1/secrets/reveal")
    async def reveal_secret(body: RevealBody, request: Request):
        blocked = gated(request, "reveal")
        if blocked:
            return blocked
        result = app.state.store.reveal(body.id, _sha256_b64url(body.accessToken))
        if result == "denied":
            return {"status": "denied"}
        if result == "unavailable":
            return {"status": "unavailable"}
        return {"status": "ok", "ciphertext": result.ciphertext, "iv": result.iv, "viewSeconds": result.view_seconds}

    @app.post("/api/v1/secrets/revoke")
    async def revoke_secret(body: RevokeBody, request: Request):
        blocked = gated(request, "revoke")
        if blocked:
            return blocked
        return {"ok": app.state.store.revoke(body.id, _sha256_b64url(body.revokeToken))}

    return app


def _sha256_b64url(token: str) -> str:
    import base64

    padded = token + "=" * (-len(token) % 4)
    raw = base64.urlsafe_b64decode(padded.encode("ascii"))
    return hashlib.sha256(raw).hexdigest()


app = create_app()
