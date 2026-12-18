"""Delivery contract tests for packaged and no-build previews."""

from collections.abc import Iterator
from html.parser import HTMLParser
from pathlib import Path

import httpx
import pytest
from httpx import ASGITransport

from api import main
from api.main import app


class AssetReferenceParser(HTMLParser):
    """Collect asset URLs referenced by the application entry HTML."""

    def __init__(self) -> None:
        """Initialize an empty reference list."""
        super().__init__()
        self.references: list[str] = []

    def handle_starttag(
        self,
        tag: str,
        attrs: list[tuple[str, str | None]],
    ) -> None:
        """Record script and stylesheet references from start tags."""
        attributes = dict(attrs)

        if tag == "script" and attributes.get("src"):
            self.references.append(attributes["src"])
        if tag == "link" and attributes.get("href"):
            self.references.append(attributes["href"])


@pytest.fixture
def anyio_backend() -> str:
    """Run async endpoint tests with asyncio."""
    return "asyncio"


@pytest.fixture(autouse=True)
def clear_dependency_overrides() -> Iterator[None]:
    """Clear FastAPI dependency overrides around each delivery test."""
    app.dependency_overrides.clear()
    yield
    app.dependency_overrides.clear()


def use_frontend_dist(dist_dir: Path) -> None:
    """Override the packaged frontend directory through FastAPI dependencies."""
    app.dependency_overrides[main.get_frontend_dist_dir] = lambda: dist_dir


def parse_referenced_assets(html: str) -> list[str]:
    """Return asset URLs declared by the entry document."""
    parser = AssetReferenceParser()
    parser.feed(html)

    return parser.references


def require_equal(actual: object, expected: object) -> None:
    """Raise a focused assertion when values differ."""
    if actual != expected:
        raise AssertionError(f"Expected {expected!r}, received {actual!r}")


def require_contains(container: str, expected: str) -> None:
    """Raise a focused assertion when expected text is missing."""
    if expected not in container:
        raise AssertionError(f"Expected {expected!r} in {container!r}")


@pytest.mark.anyio
async def test_synthetic_packaged_delivery_contract(
    tmp_path: Path,
) -> None:
    """
    run_id: 26661cf0224f4966899df8a44956e9bb
    task_id: TASK-003
    acceptance_criterion: AC-003
    Verifies root HTML, referenced asset MIME, missing resources and equivalent
    health responses against a synthetic packaged build.
    """
    dist_dir = tmp_path / "dist"
    assets_dir = dist_dir / "assets"
    assets_dir.mkdir(parents=True)
    (dist_dir / "index.html").write_text(
        (
            '<!doctype html><html><head>'
            '<link rel="stylesheet" href="/assets/app.css">'
            '</head><body><div id="root"></div></body></html>'
        ),
        encoding="utf-8",
    )
    (assets_dir / "app.css").write_text(
        ":root { color-scheme: light; }\n",
        encoding="utf-8",
    )

    use_frontend_dist(dist_dir)
    transport = ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as client:
        entry_response = await client.get("/")
        asset_paths = parse_referenced_assets(entry_response.text)
        asset_response = await client.get(asset_paths[0])
        missing_response = await client.get("/assets/missing.css")
        api_health_response = await client.get("/api/health")
        healthz_response = await client.get("/healthz")

    require_equal(entry_response.status_code, 200)
    require_contains(entry_response.headers["content-type"], "text/html")
    require_contains(entry_response.text, '<div id="root"></div>')
    require_equal(asset_paths, ["/assets/app.css"])
    require_equal(asset_response.status_code, 200)
    require_contains(asset_response.headers["content-type"], "text/css")
    require_equal(asset_response.text, ":root { color-scheme: light; }\n")
    require_equal(missing_response.status_code, 404)
    require_equal(api_health_response.status_code, 200)
    require_equal(healthz_response.status_code, 200)
    require_equal(api_health_response.json(), {"status": "ok"})
    require_equal(healthz_response.json(), {"status": "ok"})
    require_equal(api_health_response.json(), healthz_response.json())


@pytest.mark.anyio
async def test_no_build_preview_health_and_missing_delivery(
    tmp_path: Path,
) -> None:
    """
    run_id: 26661cf0224f4966899df8a44956e9bb
    task_id: TASK-003
    acceptance_criterion: AC-003
    Verifies no-build preview health responses remain equivalent while app and
    asset requests report missing resources instead of fallback content.
    """
    missing_dist = tmp_path / "missing-dist"
    use_frontend_dist(missing_dist)
    transport = ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://testserver",
    ) as client:
        entry_response = await client.get("/")
        asset_response = await client.get("/assets/app.css")
        api_health_response = await client.get("/api/health")
        healthz_response = await client.get("/healthz")

    require_equal(entry_response.status_code, 404)
    require_equal(asset_response.status_code, 404)
    require_equal(api_health_response.status_code, 200)
    require_equal(healthz_response.status_code, 200)
    require_equal(api_health_response.json(), {"status": "ok"})
    require_equal(healthz_response.json(), {"status": "ok"})
    require_equal(api_health_response.json(), healthz_response.json())
