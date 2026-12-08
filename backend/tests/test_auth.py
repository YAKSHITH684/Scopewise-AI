from fastapi.testclient import TestClient

from app.core.rate_limit import get_rate_limiter
from app.main import create_app
from app.services.auth_service import AuthService, get_auth_service


def _create_auth_client(tmp_path) -> TestClient:
    get_rate_limiter().reset()
    db_file = str(tmp_path / "test_auth.db")
    auth_service = AuthService(db_path=db_file)
    app = create_app()
    app.dependency_overrides[get_auth_service] = lambda: auth_service
    return TestClient(app)


def test_signup_login_me_and_duplicate_conflict(tmp_path):
    client = _create_auth_client(tmp_path)

    res = client.post(
        "/auth/signup",
        json={
            "name": "Alex Morgan",
            "email": "Alex@Example.com",
            "password": "StrongPassword123",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["user"]["email"] == "alex@example.com"
    token = body["access_token"]

    dup = client.post(
        "/auth/signup",
        json={
            "name": "Alex 2",
            "email": "alex@example.com",
            "password": "StrongPassword123",
        },
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "CONFLICT"

    me = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["name"] == "Alex Morgan"

    bad_login = client.post(
        "/auth/login",
        json={"email": "alex@example.com", "password": "WrongPassword!"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/auth/login",
        json={"email": "alex@example.com", "password": "StrongPassword123"},
    )
    assert good_login.status_code == 200


def test_forgot_password_reset_password_and_change_password(tmp_path):
    client = _create_auth_client(tmp_path)

    client.post(
        "/auth/signup",
        json={
            "name": "Sam Taylor",
            "email": "sam@example.com",
            "password": "InitialPassword1",
        },
    )

    forgot = client.post("/auth/forgot-password", json={"email": "sam@example.com"})
    assert forgot.status_code == 200
    reset_token = forgot.json()["reset_token"]
    assert reset_token

    reset = client.post(
        "/auth/reset-password",
        json={"token": reset_token, "new_password": "ResetPassword99"},
    )
    assert reset.status_code == 200

    # Token is single-use
    reuse = client.post(
        "/auth/reset-password",
        json={"token": reset_token, "new_password": "AnotherPassword99"},
    )
    assert reuse.status_code == 400

    # Old password fails, new password succeeds
    assert (
        client.post(
            "/auth/login",
            json={"email": "sam@example.com", "password": "InitialPassword1"},
        ).status_code
        == 401
    )
    login_res = client.post(
        "/auth/login",
        json={"email": "sam@example.com", "password": "ResetPassword99"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]

    chg = client.post(
        "/auth/change-password",
        headers={"Authorization": f"Bearer {token}"},
        json={"current_password": "ResetPassword99", "new_password": "FinalPassword77"},
    )
    assert chg.status_code == 200
    assert (
        client.post(
            "/auth/login",
            json={"email": "sam@example.com", "password": "FinalPassword77"},
        ).status_code
        == 200
    )
