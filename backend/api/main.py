"""FastAPI application entry point for ExpenseFlow delivery."""

from pathlib import Path
from typing import Annotated
from urllib.parse import unquote

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

app = FastAPI(title="ExpenseFlow Preview")

BACKEND_DIR = Path(__file__).resolve().parents[1]
WORKSPACE_DIR = BACKEND_DIR.parent
DEFAULT_FRONTEND_DIST_DIR = WORKSPACE_DIR / "frontend" / "dist"
FRONTEND_DIST_DIR = DEFAULT_FRONTEND_DIST_DIR
INDEX_FILE = FRONTEND_DIST_DIR / "index.html"


class HealthResponse(BaseModel):
    """Response body for platform health probes."""

    status: str


def get_frontend_dist_dir() -> Path:
    """Return the configured packaged frontend directory."""
    return FRONTEND_DIST_DIR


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


def resolve_packaged_file(request_path: str, dist_dir: Path) -> Path:
    """Resolve a packaged frontend file without leaving the dist directory."""
    decoded_path = unquote(request_path).lstrip("/")
    dist_root = dist_dir.resolve()
    candidate = (dist_dir / decoded_path).resolve()

    try:
        candidate.relative_to(dist_root)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Not Found") from exc

    if not candidate.is_file():
        raise HTTPException(status_code=404, detail="Not Found")

    return candidate


@app.get("/", summary="Serve the packaged application shell")
def packaged_index(
    dist_dir: Annotated[Path, Depends(get_frontend_dist_dir)],
) -> FileResponse:
    """Return the built React entry file when it has been packaged."""
    index_file = (
        INDEX_FILE
        if dist_dir == FRONTEND_DIST_DIR
        else dist_dir / "index.html"
    )

    if not index_file.is_file():
        raise HTTPException(status_code=404, detail="Not Found")

    return FileResponse(index_file, media_type="text/html")


@app.get("/{asset_path:path}", summary="Serve a packaged frontend asset")
def packaged_asset(
    asset_path: str,
    dist_dir: Annotated[Path, Depends(get_frontend_dist_dir)],
) -> FileResponse:
    """Return an exact packaged asset path without SPA fallback behavior."""
    return FileResponse(resolve_packaged_file(asset_path, dist_dir))
