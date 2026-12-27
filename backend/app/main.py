"""FastAPI application for the local product catalog portal."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api.routes.v1.catalog import router as catalog_router
from app.api.routes.v1.eligible_offer_subgroups import router as eligible_offer_subgroups_router
from app.api.routes.v1.product_offer_groups import router as product_offer_groups_router
from app.api.routes.v1.product_offer_prices import router as product_offer_prices_router
from app.core.errors import handle_http_error, handle_validation_error
from app.db.session import create_database_tables, engine


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Initialize the local catalog schema and database resources."""
    await create_database_tables()
    yield
    await engine.dispose()


app = FastAPI(title="Local Product Catalog Portal", version="0.1.0", lifespan=lifespan)
app.add_exception_handler(HTTPException, handle_http_error)
app.add_exception_handler(RequestValidationError, handle_validation_error)
app.include_router(catalog_router, prefix="/api/v1")
app.include_router(eligible_offer_subgroups_router, prefix="/api/v1")
app.include_router(product_offer_prices_router, prefix="/api/v1")
app.include_router(product_offer_groups_router, prefix="/api/v1")


@app.get("/api/v1/health", tags=["health"])
async def health() -> dict[str, str]:
    """Report application readiness and verify the PostgreSQL connection."""
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="PostgreSQL is unavailable.") from exc
    return {"status": "ok", "database": "ok"}
