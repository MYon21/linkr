import base64
import hashlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.store import SecretStore


def _b64(n: int, fill: int = 7) -> str:
    return base64.urlsafe_b64encode(bytes([fill]) * n).decode().rstrip("=")


def _hash(token: str) -> str:
    padded = token + "=" * (-len(token) % 4)
    return hashlib.sha256(base64.urlsafe_b64decode(padded)).hexdigest()


ID = _b64(16, 3)
ACCESS = _b64(32, 9)
REVOKE = _b64(32, 4)
IV = _b64(12, 5)


@pytest.fixture()
def client(tmp_path: Path):
    store = SecretStore(tmp_path / "secrets.json")
    application = create_app(store)
    with TestClient(application) as test:
        yield test


def _headers(intent: str) -> dict[str, str]:
    return {"x-linkr-intent": intent, "origin": "http://localhost:8080"}


def _create(client: TestClient, **overrides):
    body = {
        "id": ID,
        "ciphertext": "Y2lwaGVydGV4dA",
        "iv": IV,
        "kdfSalt": None,
        "accessHash": _hash(ACCESS),
        "revokeHash": _hash(REVOKE),
        "viewSeconds": 60,
        "ttlSeconds": 3600,
    }
    body.update(overrides)
    return client.post("/api/v1/secrets", json=body, headers=_headers("create"))


def test_peek_does_not_return_or_consume_ciphertext(client: TestClient):
    created = _create(client)
    assert created.status_code == 200
    assert created.json()["ok"] is True
    peek = client.post("/api/v1/secrets/peek", json={"id": ID}, headers=_headers("peek"))
    body = peek.json()
    assert body["status"] == "available"
    assert "ciphertext" not in body
    again = client.post("/api/v1/secrets/peek", json={"id": ID}, headers=_headers("peek"))
    assert again.json()["status"] == "available"


def test_reveal_is_single_use_and_a_wrong_token_leaves_it(client: TestClient):
    _create(client)
    wrong = client.post("/api/v1/secrets/reveal", json={"id": ID, "accessToken": _b64(32, 1)}, headers=_headers("reveal"))
    assert wrong.json()["status"] == "denied"
    still = client.post("/api/v1/secrets/peek", json={"id": ID}, headers=_headers("peek"))
    assert still.json()["status"] == "available"
    opened = client.post("/api/v1/secrets/reveal", json={"id": ID, "accessToken": ACCESS}, headers=_headers("reveal"))
    assert opened.json()["status"] == "ok"
    assert opened.json()["ciphertext"] == "Y2lwaGVydGV4dA"
    second = client.post("/api/v1/secrets/reveal", json={"id": ID, "accessToken": ACCESS}, headers=_headers("reveal"))
    assert second.json()["status"] == "unavailable"


def test_revoke_removes_an_unread_secret(client: TestClient):
    _create(client)
    cancelled = client.post("/api/v1/secrets/revoke", json={"id": ID, "revokeToken": REVOKE}, headers=_headers("revoke"))
    assert cancelled.json()["ok"] is True
    peek = client.post("/api/v1/secrets/peek", json={"id": ID}, headers=_headers("peek"))
    assert peek.json()["status"] == "unavailable"


def test_intent_header_is_required(client: TestClient):
    denied = client.post("/api/v1/secrets/peek", json={"id": ID}, headers={"origin": "http://localhost:8080"})
    assert denied.status_code == 403


def test_foreign_origin_is_rejected(client: TestClient, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("VERCEL", raising=False)
    denied = client.post("/api/v1/secrets/peek", json={"id": ID}, headers={"x-linkr-intent": "peek", "origin": "https://evil.example"})
    assert denied.status_code == 403


def test_vercel_deployment_origin_is_allowed(client: TestClient, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("VERCEL_URL", "linkr-abc.vercel.app")
    allowed = client.post(
        "/api/v1/secrets/peek",
        json={"id": ID},
        headers={"x-linkr-intent": "peek", "origin": "https://linkr-abc.vercel.app"},
    )
    assert allowed.status_code == 200
