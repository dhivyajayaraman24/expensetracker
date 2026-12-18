"""Health endpoint tests for the preview service."""

from fastapi.testclient import TestClient

from api.main import app


def require_equal(actual: object, expected: object) -> None:
    """Raise a test failure when values differ."""
    if actual != expected:
        raise AssertionError(f"Expected {expected!r}, received {actual!r}")


def test_health_contracts() -> None:
    """Verify the declared health endpoints return the status contract."""
    client = TestClient(app)

    for path in ("/api/health", "/healthz"):
        response = client.get(path)

        require_equal(response.status_code, 200)
        require_equal(response.json(), {"status": "ok"})
