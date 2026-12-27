"""API contract tests for local product-offer CRUD."""

from datetime import UTC, datetime
from decimal import Decimal

import httpx
import pytest

from app.db.models import ProductOffer, ProductOfferVersion
from app.db.session import get_db_session
from app.main import app

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


class MemoryResult:
    def __init__(self, rows: list[object]) -> None:
        self.rows = rows

    def all(self) -> list[object]:
        return self.rows


class MemorySession:
    def __init__(self) -> None:
        self.offers: list[ProductOffer] = []
        self.versions: list[ProductOfferVersion] = []

    async def scalars(self, statement: object) -> MemoryResult:
        entity = statement.column_descriptions[0]["entity"]
        if entity is ProductOfferVersion:
            return MemoryResult(sorted(self.versions, key=lambda version: version.version, reverse=True))
        return MemoryResult(self.offers)

    async def get(self, _model: type[ProductOffer], offer_id: str) -> ProductOffer | None:
        return next((offer for offer in self.offers if offer.id == offer_id), None)

    def add(self, record: ProductOffer | ProductOfferVersion) -> None:
        if isinstance(record, ProductOfferVersion):
            record.created_at = datetime.now(UTC)
            self.versions.append(record)
        else:
            self.offers.append(record)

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

            versions = await client.get(
                f"/api/v1/catalog/product-offers/{product_id}/versions"
            )
            assert versions.status_code == 200
            assert [version["version"] for version in versions.json()["payload"]] == [2, 1]
            assert versions.json()["payload"][0]["snapshot"]["status"] == "Active"

            fetched = await client.get(f"/api/v1/catalog/product-offers/{product_id}")
            assert fetched.status_code == 200
            assert fetched.json()["payload"]["name"] == "Weekend bundle"

            deleted = await client.delete(f"/api/v1/catalog/product-offers/{product_id}")
            assert deleted.status_code == 204
            missing = await client.get(f"/api/v1/catalog/product-offers/{product_id}")
            assert missing.status_code == 404
    finally:
        app.dependency_overrides.pop(get_db_session, None)


async def test_product_offer_search_matches_name_offer_id_and_attributes() -> None:
    session = MemorySession()
    session.offers = [
        ProductOffer(
            id="f9fd9654-c0a8-4aab-bc59-c2d926344d86",
            name="07 kemesha CPE",
            product_family="GSM",
            status="Draft",
            price=None,
            description=None,
            attributes={"offerId": "1812", "billingDescription": "Test of 07"},
            created_at=datetime.now(UTC),
            updated_at=datetime.now(UTC),
        )
    ]

    async def override_session():
        yield session

    app.dependency_overrides[get_db_session] = override_session
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            by_offer_id = await client.get(
                "/api/v1/catalog/product-offers",
                params={"search": "1812"},
            )
            by_name = await client.get(
                "/api/v1/catalog/product-offers",
                params={"search": "kemesha"},
            )

        assert by_offer_id.status_code == 200
        assert by_offer_id.json()["payload"][0]["attributes"]["offerId"] == "1812"
        assert by_name.status_code == 200
        assert by_name.json()["payload"][0]["name"] == "07 kemesha CPE"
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


async def test_existing_offer_without_saved_versions_returns_initial_snapshot() -> None:
    session = MemorySession()
    offer = ProductOffer(
        id="f9fd9654-c0a8-4aab-bc59-c2d926344d86",
        name="Existing offer",
        product_family="GSM",
        status="Active",
        price=None,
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
            response = await client.get(
                f"/api/v1/catalog/product-offers/{offer.id}/versions"
            )
        assert response.status_code == 200
        assert response.json()["payload"][0]["version"] == 1
        assert response.json()["payload"][0]["snapshot"]["name"] == "Existing offer"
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
