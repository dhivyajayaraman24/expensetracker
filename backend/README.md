# ExpenseFlow Backend

This FastAPI app serves the packaged React application and exposes platform
health probes from one ASGI entry point.

## Clean Install

From `backend/`:

```bash
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
```

From `frontend/`:

```bash
npm install
npm run build
```

The production server reads the built UI from `frontend/dist`. Health probes do
not require that directory, so preview startup remains available before the
frontend has been packaged.

## Development

Run FastAPI from `backend/`:

```bash
uvicorn api.main:app --reload --host 0.0.0.0 --port 8000
```

Run Vite from `frontend/` when working on the React app:

```bash
npm run dev
```

The split preview processes are for development only. Do not send financial API
data, user records, preferences, browser telemetry, accounts, credentials, or
uploaded financial records to these endpoints or logs.

## Production

Build the frontend first:

```bash
cd frontend
npm install
npm run build
```

Then start the backend from `backend/`:

```bash
uvicorn api.main:app --host 0.0.0.0 --port 8000
```

The hosting layer should provide managed HTTPS, a separate staging origin, and
a stable production origin. Operations owns host request, error, and
health-probe monitoring, including outage alerts and alert routing.

## Delivery Verification

Run the Vite production build separately from the backend contract checks:

```bash
cd frontend
npm install
npm run build
```

Then verify the packaged delivery contract from `backend/`:

```bash
pip install -r requirements.txt
pytest tests/test_delivery.py
```

The delivery checks use a synthetic packaged build so they can repeatedly
verify the FastAPI serving contract without depending on the current frontend
bundle hashes. They cover:

- root HTML from `/`
- the MIME type for an asset referenced by that HTML
- exact `404` behavior for missing packaged resources
- equivalent `{"status":"ok"}` responses from `/api/health` and `/healthz`
- no-build preview health behavior when `frontend/dist` is absent

## Probes

Both probes return `200` with `{"status":"ok"}` and do not depend on browser
storage or the packaged frontend:

- `GET /api/health`
- `GET /healthz`
