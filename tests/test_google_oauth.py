import hashlib
import os
import sqlite3
import time
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient
from fastapi import HTTPException

from backend import main


ROOT = Path(__file__).resolve().parents[1]
OAUTH_ENV = {
    "ELEVATE_GOOGLE_CLIENT_ID": "test-client.apps.googleusercontent.com",
    "ELEVATE_GOOGLE_CLIENT_SECRET": "server-only-test-secret",
    "ELEVATE_GOOGLE_REDIRECT_URI": "http://127.0.0.1:8000/auth/google/callback",
    "ELEVATE_BASE_URL": "http://localhost:5500",
}


class GoogleOAuthTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.test_dir = ROOT / ".test-google-data"
        cls.test_dir.mkdir(exist_ok=True)
        cls.original_path = main.DB_PATH
        main.DB_PATH = cls.test_dir / "oauth.sqlite3"
        cls.context = TestClient(main.app)
        cls.client = cls.context.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.context.__exit__(None, None, None)
        main.DB_PATH = cls.original_path
        for suffix in ("", "-shm", "-wal"):
            path = Path(f"{cls.test_dir / 'oauth.sqlite3'}{suffix}")
            if path.exists():
                path.unlink()
        cls.test_dir.rmdir()

    def register(self, email="password@example.com"):
        response = self.client.post("/auth/register", json={"name": "Password User", "email": email, "password": "valid-password-123"})
        self.assertEqual(response.status_code, 201)
        return response.json()

    def start(self, mode="login", token=None):
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        with patch.dict(os.environ, OAUTH_ENV, clear=False):
            response = self.client.post("/auth/google/start", json={"mode": mode}, headers=headers)
        self.assertEqual(response.status_code, 200)
        query = parse_qs(urlparse(response.json()["authorization_url"]).query)
        self.assertEqual(query["code_challenge_method"], ["S256"])
        return query["state"][0]

    def callback(self, state, claims):
        token_response = Mock()
        token_response.raise_for_status.return_value = None
        token_response.json.return_value = {"id_token": "mock-id-token"}
        with patch.dict(os.environ, OAUTH_ENV, clear=False), patch.object(main.httpx, "post", return_value=token_response), patch.object(main, "google_claims", return_value=claims):
            return self.client.get(f"/auth/google/callback?state={state}&code=google-code", follow_redirects=False)

    def exchange_from_redirect(self, response):
        self.assertEqual(response.status_code, 303)
        fragment = parse_qs(urlparse(response.headers["location"]).fragment)
        self.assertNotIn("token", response.headers["location"])
        code = fragment["oauth_exchange"][0]
        return self.client.post("/auth/google/exchange", json={"code": code}), code

    def test_disabled_status_does_not_expose_configuration(self):
        with patch.dict(os.environ, {key: "" for key in OAUTH_ENV}, clear=False):
            self.assertEqual(self.client.get("/auth/google/status").json(), {"enabled": False})
            response = self.client.post("/auth/google/start", json={"mode": "login"})
        self.assertEqual(response.status_code, 503)

    def test_new_google_user_and_one_time_exchange(self):
        state = self.start()
        callback = self.callback(state, {"sub": "google-new", "email": "new-google@example.com", "name": "Google User"})
        session, code = self.exchange_from_redirect(callback)
        self.assertEqual(session.status_code, 200)
        self.assertEqual(session.json()["user"]["email"], "new-google@example.com")
        self.assertEqual(self.client.post("/auth/google/exchange", json={"code": code}).status_code, 400)

    def test_state_is_one_time_and_expiration_is_enforced(self):
        state = self.start()
        first = self.callback(state, {"sub": "google-state", "email": "state@example.com"})
        self.assertIn("oauth_exchange=", first.headers["location"])
        replay = self.callback(state, {"sub": "google-state", "email": "state@example.com"})
        self.assertIn("already%20used", replay.headers["location"])
        expired_state = self.start()
        with main.database() as db:
            db.execute("UPDATE oauth_attempts SET expires_at=? WHERE state_hash=?", (int(time.time()) - 1, hashlib.sha256(expired_state.encode()).hexdigest()))
        expired = self.callback(expired_state, {"sub": "google-expired", "email": "expired@example.com"})
        self.assertIn("expired", expired.headers["location"])

    def test_existing_email_requires_authenticated_link(self):
        account = self.register("existing-google@example.com")
        state = self.start()
        conflict = self.callback(state, {"sub": "google-existing", "email": "existing-google@example.com"})
        self.assertIn("Sign%20in%20with%20your%20password", conflict.headers["location"])
        link_state = self.start("link", account["token"])
        linked = self.callback(link_state, {"sub": "google-existing", "email": "existing-google@example.com"})
        self.assertIn("profile.html", linked.headers["location"])
        session, _ = self.exchange_from_redirect(linked)
        self.assertEqual(session.status_code, 200)
        identities = self.client.get("/auth/identities", headers={"Authorization": f"Bearer {session.json()['token']}"}).json()["identities"]
        self.assertEqual(identities[0]["provider"], "google")

    def test_link_rejects_email_or_identity_conflicts(self):
        first = self.register("first-link@example.com")
        second = self.register("second-link@example.com")
        mismatch_state = self.start("link", first["token"])
        mismatch = self.callback(mismatch_state, {"sub": "mismatch-sub", "email": "other@example.com"})
        self.assertIn("must%20match", mismatch.headers["location"])
        first_state = self.start("link", first["token"])
        self.callback(first_state, {"sub": "owned-sub", "email": "first-link@example.com"})
        second_state = self.start("link", second["token"])
        conflict = self.callback(second_state, {"sub": "owned-sub", "email": "second-link@example.com"})
        self.assertIn("already%20linked", conflict.headers["location"])

    def test_schema_migration_preserves_existing_user(self):
        migration_path = self.test_dir / "legacy.sqlite3"
        connection = sqlite3.connect(migration_path)
        connection.execute("CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)")
        connection.execute("INSERT INTO users(name,email,password_hash) VALUES('Legacy','legacy@example.com','hash')")
        connection.commit(); connection.close()
        active_path = main.DB_PATH
        try:
            main.DB_PATH = migration_path
            main.initialize_database()
            with main.database() as db:
                self.assertEqual(db.execute("SELECT email FROM users").fetchone()["email"], "legacy@example.com")
                self.assertIsNotNone(db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='auth_identities'").fetchone())
        finally:
            main.DB_PATH = active_path
            for suffix in ("", "-shm", "-wal"):
                path = Path(f"{migration_path}{suffix}")
                if path.exists(): path.unlink()

    def test_google_token_claim_validation(self):
        valid = {"iss": "https://accounts.google.com", "aud": OAUTH_ENV["ELEVATE_GOOGLE_CLIENT_ID"], "email_verified": "true", "exp": int(time.time()) + 300, "sub": "subject"}
        response = Mock(); response.raise_for_status.return_value = None; response.json.return_value = valid
        with patch.object(main.httpx, "get", return_value=response):
            self.assertEqual(main.google_claims("token", OAUTH_ENV["ELEVATE_GOOGLE_CLIENT_ID"])["sub"], "subject")
        for field, value in (("iss", "https://attacker.invalid"), ("aud", "other-client"), ("email_verified", "false"), ("exp", 1), ("sub", "")):
            invalid = dict(valid); invalid[field] = value
            bad = Mock(); bad.raise_for_status.return_value = None; bad.json.return_value = invalid
            with patch.object(main.httpx, "get", return_value=bad), self.assertRaises(HTTPException):
                main.google_claims("token", OAUTH_ENV["ELEVATE_GOOGLE_CLIENT_ID"])


if __name__ == "__main__":
    unittest.main()
