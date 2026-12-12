from fastapi.testclient import TestClient

from app.main import app
from app.models.production_store import AppAccount, MarketplaceDocument, RevokedToken
from app.services.pg_persistence import _account_to_user_dict


def test_real_user_register_login_profile_update_and_password_change() -> None:
    with TestClient(app) as client:
        caps = client.get("/api/v1/auth/capabilities")
        assert caps.status_code == 200
        assert "demoLoginEnabled" in caps.json()
        assert caps.json()["databaseBackend"] in ("postgresql", "local_fallback")

        email = "real.farmer.test@example.com"
        reg = client.post(
            "/api/v1/auth/register",
            json={
                "name": "Mahesh Verma",
                "email": email,
                "password": "InitialPassword123",
                "role": "farmer",
                "phone": "+91 9822001122",
                "village": "Shirur",
                "district": "Pune",
                "state": "Maharashtra",
                "preferredLanguage": "hi",
            },
        )
        assert reg.status_code == 201
        user = reg.json()["user"]
        assert user["isDemo"] is False
        assert user["village"] == "Shirur"
        assert user["district"] == "Pune"

        # Real login with email + password
        login_ok = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "InitialPassword123"},
        )
        assert login_ok.status_code == 200
        headers = {"Authorization": f"Bearer {login_ok.json()['tokens']['accessToken']}"}

        # Profile update
        patched = client.patch(
            "/api/v1/auth/me",
            headers=headers,
            json={"village": "Junnar", "preferredLanguage": "en"},
        )
        assert patched.status_code == 200
        assert patched.json()["user"]["village"] == "Junnar"
        assert patched.json()["user"]["preferredLanguage"] == "en"

        # Password change
        pw_res = client.post(
            "/api/v1/auth/change-password",
            headers=headers,
            json={
                "currentPassword": "InitialPassword123",
                "newPassword": "UpdatedPassword456",
            },
        )
        assert pw_res.status_code == 200

        # Old password no longer works, new password succeeds
        old_login = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "InitialPassword123"},
        )
        assert old_login.status_code == 401

        new_login = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "UpdatedPassword456"},
        )
        assert new_login.status_code == 200


def test_postgres_orm_models_and_account_mapping() -> None:
    acc = AppAccount(
        id="u-pg-1",
        email="pguser@example.com",
        password_hash="pbkdf2_sha256$120000$abc$def",
        name="Sita Devi",
        role="farmer",
        phone="+91 9811122233",
        village="Barabanki",
        district="Barabanki",
        state="Uttar Pradesh",
        preferred_language="hi",
        is_demo=False,
        is_verified_real=True,
        is_verified=True,
        is_active=True,
        extra_data={"farmerProfile": {"farmName": "Sita Farm"}},
    )
    mapped = _account_to_user_dict(acc)
    assert mapped["id"] == "u-pg-1"
    assert mapped["email"] == "pguser@example.com"
    assert mapped["village"] == "Barabanki"
    assert mapped["farmerProfile"]["farmName"] == "Sita Farm"
    assert RevokedToken(jti="jti-test-1").jti == "jti-test-1"
    assert MarketplaceDocument(collection="products", doc_id="p-1", payload={"name": "Wheat"}).doc_id == "p-1"
