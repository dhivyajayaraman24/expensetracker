"""Delivery endpoint tests for the preview service."""

from pathlib import Path

import httpx
import pytest
from httpx import ASGITransport

from api import main
from api.main import app


@pytest.fixture
def anyio_backend() -> str:
    """Run async endpoint tests with asyncio."""
    return "asyncio"


def require_equal(actual: object, expected: object) -> None:
    """Raise a test failure when values differ."""
    if actual != expected:
        raise AssertionError(f"Expected {expected!r}, received {actual!r}")


def require_contains(container: str, expected: str) -> None:
    """Raise a test failure when expected text is missing."""
    if expected not in container:
        raise AssertionError(f"Expected {expected!r} in {container!r}")


@pytest.mark.anyio
async def test_health_contracts() -> None:
    """
    Run 26661cf0224f4966899df8a44956e9bb TASK-002 AC-002:
    Verify both JSON health probes.
    """
    transport = ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as client:
        for path in ("/api/health", "/healthz"):
            response = await client.get(path)

            require_equal(response.status_code, 200)
            require_equal(response.json(), {"status": "ok"})


@pytest.mark.anyio
async def test_health_contracts_without_packaged_build(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """
    Run 26661cf0224f4966899df8a44956e9bb TASK-002 AC-002:
    Verify probes without a frontend build.
    """
    missing_dist = tmp_path / "missing-dist"
    monkeypatch.setattr(main, "FRONTEND_DIST_DIR", missing_dist)
    monkeypatch.setattr(main, "INDEX_FILE", missing_dist / "index.html")

    transport = ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as client:
        for path in ("/api/health", "/healthz"):
            response = await client.get(path)

            require_equal(response.status_code, 200)
            require_equal(response.json(), {"status": "ok"})


@pytest.mark.anyio
async def test_packaged_frontend_entry_assets_and_404(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """
    Run 26661cf0224f4966899df8a44956e9bb TASK-002 AC-002:
    Verify HTML, assets, and exact 404s.
    """
    dist_dir = tmp_path / "dist"
    assets_dir = dist_dir / "assets"
    assets_dir.mkdir(parents=True)
    (dist_dir / "index.html").write_text(
        '<div id="root"></div><script src="/assets/app.js"></script>',
        encoding="utf-8",
    )
    (assets_dir / "app.js").write_text(
        "console.log('packaged');",
        encoding="utf-8",
    )

    monkeypatch.setattr(main, "FRONTEND_DIST_DIR", dist_dir)
    monkeypatch.setattr(main, "INDEX_FILE", dist_dir / "index.html")

    transport = ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as client:
        entry_response = await client.get("/")
        asset_response = await client.get("/assets/app.js")
        missing_response = await client.get("/assets/missing.js")
        route_response = await client.get("/dashboard")

    require_equal(entry_response.status_code, 200)
    require_contains(entry_response.headers["content-type"], "text/html")
    require_contains(entry_response.text, '<div id="root"></div>')
    require_equal(asset_response.status_code, 200)
    require_contains(asset_response.headers["content-type"], "javascript")
    require_equal(asset_response.text, "console.log('packaged');")
    require_equal(missing_response.status_code, 404)
    require_equal(route_response.status_code, 404)
