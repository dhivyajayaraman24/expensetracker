"""FastAPI application entry point for ExpenseFlow delivery."""

from pathlib import Path
from urllib.parse import unquote

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

app = FastAPI(title="ExpenseFlow Preview")

BACKEND_DIR = Path(__file__).resolve().parents[1]
WORKSPACE_DIR = BACKEND_DIR.parent
FRONTEND_DIST_DIR = WORKSPACE_DIR / "frontend" / "dist"
INDEX_FILE = FRONTEND_DIST_DIR / "index.html"


class HealthResponse(BaseModel):
    """Response body for platform health probes."""

    status: str


@app.get(
    "/api/health",
    response_model=HealthResponse,
    summary="Return service health status",
)
async def api_health() -> HealthResponse:
    """Return the managed preview health contract."""
    return HealthResponse(status="ok")


@app.get(
    "/healthz",
    response_model=HealthResponse,
    summary="Return service health status",
)
async def healthz() -> HealthResponse:
    """Return the alternate platform health contract."""
    return HealthResponse(status="ok")


def resolve_packaged_file(request_path: str) -> Path:
    """Resolve a packaged frontend file without leaving the dist directory."""
    decoded_path = unquote(request_path).lstrip("/")
    candidate = (FRONTEND_DIST_DIR / decoded_path).resolve()

    try:
        candidate.relative_to(FRONTEND_DIST_DIR.resolve())
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Not Found") from exc

    if not candidate.is_file():
        raise HTTPException(status_code=404, detail="Not Found")

    return candidate


@app.get("/", summary="Serve the packaged application shell")
def packaged_index() -> FileResponse:
    """Return the built React entry file when it has been packaged."""
    if not INDEX_FILE.is_file():
        raise HTTPException(status_code=404, detail="Not Found")

    return FileResponse(INDEX_FILE, media_type="text/html")


@app.get("/{asset_path:path}", summary="Serve a packaged frontend asset")
def packaged_asset(asset_path: str) -> FileResponse:
    """Return an exact packaged asset path without SPA fallback behavior."""
    return FileResponse(resolve_packaged_file(asset_path))
