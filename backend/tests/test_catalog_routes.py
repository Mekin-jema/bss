"""API contract tests for local product-offer CRUD."""

from datetime import UTC, datetime
from decimal import Decimal

import httpx
import pytest

from app.db.models import ProductOffer
from app.db.session import get_db_session
from app.main import app

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


class MemoryResult:
    def __init__(self, rows: list[ProductOffer]) -> None:
        self.rows = rows

    def all(self) -> list[ProductOffer]:
        return self.rows


class MemorySession:
    def __init__(self) -> None:
        self.offers: list[ProductOffer] = []

    async def scalars(self, _statement: object) -> MemoryResult:
        return MemoryResult(self.offers)

    async def get(self, _model: type[ProductOffer], offer_id: str) -> ProductOffer | None:
        return next((offer for offer in self.offers if offer.id == offer_id), None)

    def add(self, offer: ProductOffer) -> None:
        self.offers.append(offer)

    async def commit(self) -> None:
        pass

    async def refresh(self, offer: ProductOffer) -> None:
        now = datetime.now(UTC)
        offer.created_at = offer.created_at or now
        offer.updated_at = offer.updated_at or now

    async def delete(self, offer: ProductOffer) -> None:
        self.offers.remove(offer)


async def test_product_offer_create_list_update_and_delete() -> None:
    session = MemorySession()

    async def override_session():
        yield session

    app.dependency_overrides[get_db_session] = override_session
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            created = await client.post(
                "/api/v1/catalog/product-offers",
                json={
                    "name": "Weekend bundle",
                    "productFamily": "Mobile",
                    "price": 12.5,
                    "attributes": {"validityDays": 7},
                },
            )
            assert created.status_code == 201
            product = created.json()["payload"]
            product_id = product["id"]
            assert product["name"] == "Weekend bundle"
            assert product["productFamily"] == "Mobile"
            assert product["attributes"] == {"validityDays": 7}

            listed = await client.get("/api/v1/catalog/product-offers")
            assert listed.status_code == 200
            assert listed.json()["payload"][0]["id"] == product_id

            updated = await client.patch(
                f"/api/v1/catalog/product-offers/{product_id}",
                json={"status": "Active", "price": 15},
            )
            assert updated.status_code == 200
            assert updated.json()["payload"]["status"] == "Active"
            assert updated.json()["payload"]["price"] == 15

            fetched = await client.get(f"/api/v1/catalog/product-offers/{product_id}")
            assert fetched.status_code == 200
            assert fetched.json()["payload"]["name"] == "Weekend bundle"

            deleted = await client.delete(f"/api/v1/catalog/product-offers/{product_id}")
            assert deleted.status_code == 204
            missing = await client.get(f"/api/v1/catalog/product-offers/{product_id}")
            assert missing.status_code == 404
    finally:
        app.dependency_overrides.pop(get_db_session, None)


async def test_offer_update_rejects_an_empty_patch() -> None:
    session = MemorySession()
    offer = ProductOffer(
        id="f9fd9654-c0a8-4aab-bc59-c2d926344d86",
        name="Offer",
        product_family=None,
        status="Draft",
        price=Decimal("0"),
        description=None,
        attributes={},
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
    )
    session.add(offer)

    async def override_session():
        yield session

    app.dependency_overrides[get_db_session] = override_session
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            response = await client.patch(f"/api/v1/catalog/product-offers/{offer.id}", json={})
        assert response.status_code == 422
        assert response.json()["error"]["message"] == "At least one field must be provided."
    finally:
        app.dependency_overrides.pop(get_db_session, None)


async def test_invalid_product_offer_name_is_rejected() -> None:
    async def override_session():
        yield MemorySession()

    app.dependency_overrides[get_db_session] = override_session
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            response = await client.post("/api/v1/catalog/product-offers", json={"name": "  "})
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    finally:
        app.dependency_overrides.pop(get_db_session, None)
