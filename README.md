# Local Product Catalog Portal

A product catalog portal built with FastAPI, SQLAlchemy, PostgreSQL, Next.js,
React, TypeScript, and Docker Compose. Product Offers are stored and managed in
the portal's PostgreSQL database; no external catalog API or credentials are
required.

## Features

- Create, list, search, filter, inspect, edit, and delete Product Offers.
- Store standard offer fields and additional JSON attributes.
- Show dashboard summaries based on locally stored offers.
- Keep catalog data persistent in PostgreSQL.

## Run with Docker Compose

1. Copy `.env.example` to `.env` and change the database password.
2. Start the services:

   ```powershell
   docker compose up --build
   ```

3. Open <http://localhost:3000>. The API health endpoint is
   <http://localhost:8000/api/v1/health>.

Stop with `docker compose down`; add `-v` only when you intend to delete the
PostgreSQL volume.

## Local development

Start PostgreSQL, then run the backend:

```powershell
cd backend
uv sync
uv run uvicorn app.main:app --reload
```

In another terminal:

```powershell
cd frontend
bun install
bun run dev
```

Set `BACKEND_URL=http://localhost:8000` in the frontend environment if needed.
The backend creates the local catalog table on startup.

## API

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/v1/health` | Check API and PostgreSQL readiness |
| `GET` | `/api/v1/catalog/product-offers` | List offers; optional `family`, `status`, and `search` filters |
| `POST` | `/api/v1/catalog/product-offers` | Create an offer |
| `GET` | `/api/v1/catalog/product-offers/{offer_id}` | Get one offer |
| `PATCH` | `/api/v1/catalog/product-offers/{offer_id}` | Update supplied offer fields |
| `DELETE` | `/api/v1/catalog/product-offers/{offer_id}` | Delete an offer |

Each offer has a name, family, status, optional price and description, and an
`attributes` JSON object for additional product-specific fields.

## Tests

```powershell
docker build --target test -t local-catalog-api-test -f backend/Dockerfile .
docker run --rm local-catalog-api-test
```

```powershell
docker build --target test -t local-catalog-frontend-test -f frontend/Dockerfile frontend
docker run --rm local-catalog-frontend-test
```
