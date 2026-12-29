import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession


@pytest.mark.asyncio
async def test_register_and_login(client: AsyncClient, random_email: str) -> None:
    register_response = await client.post(
        "/api/v1/auth/register",
        json={"email": random_email, "password": "supersecret123", "full_name": "Test User"},
    )
    assert register_response.status_code == 201
    body = register_response.json()
    assert body["email"] == random_email

    login_response = await client.post(
        "/api/v1/auth/login", json={"email": random_email, "password": "supersecret123"}
    )
    assert login_response.status_code == 200
    tokens = login_response.json()
    assert "access_token" in tokens
    assert "refresh_token" in tokens


@pytest.mark.asyncio
async def test_login_wrong_password_rejected(client: AsyncClient, random_email: str) -> None:
    await client.post(
        "/api/v1/auth/register",
        json={"email": random_email, "password": "supersecret123", "full_name": None},
    )
    response = await client.post(
        "/api/v1/auth/login", json={"email": random_email, "password": "wrongpassword"}
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_refresh_token_issued_at_login_survives_request_end(
    client: AsyncClient, db_session: AsyncSession, random_email: str
) -> None:
    """The refresh token stored by login must be committed, not just flushed.

    In production each request gets its own session and anything uncommitted is rolled back when
    the request ends. The shared test session hides that, so roll back explicitly after login.
    """
    await client.post(
        "/api/v1/auth/register",
        json={"email": random_email, "password": "supersecret123", "full_name": None},
    )
    login = await client.post(
        "/api/v1/auth/login", json={"email": random_email, "password": "supersecret123"}
    )
    assert login.status_code == 200
    tokens = login.json()

    await db_session.rollback()  # what the end of a real request does to uncommitted work

    refreshed = await client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert refreshed.status_code == 200
    new_tokens = refreshed.json()
    assert new_tokens["refresh_token"] != tokens["refresh_token"]

    # the old refresh token is single-use
    reused = await client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert reused.status_code == 401
