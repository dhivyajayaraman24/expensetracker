"""FastAPI delivery health surface for ExpenseFlow."""

from fastapi import FastAPI

app = FastAPI(title="ExpenseFlow Preview")


@app.get("/api/health", summary="Return service health status")
async def api_health() -> dict[str, str]:
    """Return the managed preview health contract."""
    return {"status": "ok"}


@app.get("/healthz", summary="Return service health status")
async def healthz() -> dict[str, str]:
    """Return the alternate platform health contract."""
    return {"status": "ok"}
