"""API contract tests for the local product-offer price catalog."""

from datetime import UTC, datetime

import httpx
import pytest

from app.db.models import ProductOfferPriceCatalogEntry
from app.db.session import get_db_session
from app.main import app

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


class MemoryResult:
    def __init__(self, rows: list[ProductOfferPriceCatalogEntry]) -> None:
        self.rows = rows

    def all(self) -> list[ProductOfferPriceCatalogEntry]:
        return self.rows


class MemorySession:
    def __init__(self) -> None:
        self.entries: list[ProductOfferPriceCatalogEntry] = []

    async def scalars(self, statement: object) -> MemoryResult:
        return MemoryResult(sorted(self.entries, key=lambda item: item.updated_at, reverse=True))

    async def scalar(self, statement: object) -> ProductOfferPriceCatalogEntry | None:
        return None

    async def get(
        self,
        model: type[ProductOfferPriceCatalogEntry],
        entry_id: str,
    ) -> ProductOfferPriceCatalogEntry | None:
        assert model is ProductOfferPriceCatalogEntry
        return next((entry for entry in self.entries if entry.id == entry_id), None)

    def add(self, entry: ProductOfferPriceCatalogEntry) -> None:
        now = datetime.now(UTC)
        entry.created_at = now
        entry.updated_at = now
        self.entries.append(entry)

    async def commit(self) -> None:
        pass

    async def refresh(self, entry: ProductOfferPriceCatalogEntry) -> None:
        pass

    async def delete(self, entry: ProductOfferPriceCatalogEntry) -> None:
        self.entries.remove(entry)


async def test_product_offer_price_catalog_crud() -> None:
    session = MemorySession()

    async def override_session():
        yield session

    app.dependency_overrides[get_db_session] = override_session
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            body = {
                "priceMode": "Recurring",
                "priceCategory": "Base Price",
                "priceName": "3 GB",
                "price": "500.00",
            }
            created = await client.post("/api/v1/catalog/product-offer-prices", json=body)
            entry_id = created.json()["payload"]["id"]
            listed = await client.get("/api/v1/catalog/product-offer-prices")
            updated = await client.patch(
                f"/api/v1/catalog/product-offer-prices/{entry_id}",
                json={**body, "price": "550.00"},
            )
            invalid = await client.post(
                "/api/v1/catalog/product-offer-prices",
                json={**body, "price": "-1"},
            )
            deleted = await client.delete(
                f"/api/v1/catalog/product-offer-prices/{entry_id}"
            )

        assert created.status_code == 201
        assert created.json()["payload"]["price"] == 500.0
        assert listed.json()["payload"][0]["priceName"] == "3 GB"
        assert updated.json()["payload"]["price"] == 550.0
        assert invalid.status_code == 422
        assert deleted.status_code == 204
        assert session.entries == []
    finally:
        app.dependency_overrides.pop(get_db_session, None)
