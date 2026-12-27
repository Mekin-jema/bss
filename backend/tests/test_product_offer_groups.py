"""API contract tests for product-offer-group versioning."""

from datetime import UTC, date, datetime

import httpx
import pytest

from app.db.models import ProductOfferGroup, ProductOfferGroupVersion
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
        self.groups: list[ProductOfferGroup] = []
        self.versions: list[ProductOfferGroupVersion] = []

    async def scalars(self, statement: object) -> MemoryResult:
        entity = statement.column_descriptions[0]["entity"]
        rows: list[object] = self.versions if entity is ProductOfferGroupVersion else self.groups
        if entity is ProductOfferGroupVersion:
            rows = sorted(rows, key=lambda version: version.version_no, reverse=True)
        else:
            rows = sorted(
                (group for group in rows if not group.is_deleted),
                key=lambda group: group.created_at,
                reverse=True,
            )
        return MemoryResult(rows)

    async def get(self, model: type[ProductOfferGroup], group_id: str) -> ProductOfferGroup | None:
        assert model is ProductOfferGroup
        return next((group for group in self.groups if group.id == group_id), None)

    def add(self, record: ProductOfferGroup | ProductOfferGroupVersion) -> None:
        if isinstance(record, ProductOfferGroupVersion):
            record.created_at = datetime.now(UTC)
            self.versions.append(record)
        else:
            record.created_at = record.created_at or datetime.now(UTC)
            record.updated_at = record.updated_at or datetime.now(UTC)
            self.groups.append(record)

    async def commit(self) -> None:
        pass

    async def refresh(self, group: ProductOfferGroup) -> None:
        now = datetime.now(UTC)
        group.created_at = group.created_at or now
        group.updated_at = now

    async def delete(self, group: ProductOfferGroup) -> None:
        self.groups.remove(group)


async def test_group_create_update_and_version_history() -> None:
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
                "/api/v1/catalog/product-offer-groups",
                json={
                    "name": "AirFiber BIA",
                    "productFamily": "Fixed Data",
                    "isBundleOffer": False,
                    "startDate": date.today().isoformat(),
                },
            )
            group_id = created.json()["payload"]["id"]
            next_date = date.fromordinal(date.today().toordinal() + 1)
            updated = await client.patch(
                f"/api/v1/catalog/product-offer-groups/{group_id}",
                json={
                    "productFamily": "GSM",
                    "startDate": next_date.isoformat(),
                    "versionChangeNote": "Family updated",
                },
            )
            versions = await client.get(
                f"/api/v1/catalog/product-offer-groups/{group_id}/versions"
            )
            invalid_update = await client.patch(
                f"/api/v1/catalog/product-offer-groups/{group_id}",
                json={
                    "productFamily": "Other",
                    "startDate": next_date.isoformat(),
                },
            )

        assert created.status_code == 201
        assert updated.status_code == 200, updated.text
        assert updated.json()["payload"]["productFamily"] == "GSM"
        history = versions.json()["payload"]
        assert [version["versionNo"] for version in history] == [2, 1]
        assert history[0]["versionStatus"] == "ACTIVE"
        assert history[1]["versionStatus"] == "REPLACED"
        assert history[1]["endDate"] == date.today().isoformat()
        assert history[0]["versionChangeNote"] == "Family updated"
        assert invalid_update.status_code == 422
    finally:
        app.dependency_overrides.pop(get_db_session, None)


async def test_group_search_filters_by_name_and_family() -> None:
    session = MemorySession()
    session.add(
        ProductOfferGroup(
            id="f9fd9654-c0a8-4aab-bc59-c2d926344d86",
            name="AirFiber BIA",
            product_family="Fixed Data",
            is_bundle_offer=False,
            start_date=date.today(),
        )
    )
    session.add(
        ProductOfferGroup(
            id="ae5fd3dc-0292-47a2-8649-6c2da111ac52",
            name="Another group",
            product_family="GSM",
            is_bundle_offer=True,
            start_date=date.today(),
        )
    )

    async def override_session():
        yield session

    app.dependency_overrides[get_db_session] = override_session
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            response = await client.get(
                "/api/v1/catalog/product-offer-groups",
                params={"search": "airfiber"},
            )
        assert response.status_code == 200
        assert [group["name"] for group in response.json()["payload"]] == ["AirFiber BIA"]
    finally:
        app.dependency_overrides.pop(get_db_session, None)


async def test_group_delete_retires_group_and_keeps_version_history() -> None:
    session = MemorySession()
    group = ProductOfferGroup(
        id="f9fd9654-c0a8-4aab-bc59-c2d926344d86",
        name="AirFiber BIA",
        product_family="Fixed Data",
        is_bundle_offer=False,
        start_date=date.today(),
    )
    session.add(group)
    version = ProductOfferGroupVersion(
        product_offer_group_id=group.id,
        version_no=1,
        version_status="ACTIVE",
        start_date=date.today(),
        end_date=None,
        locked=False,
        locked_by_user=None,
        version_change_note="Initial",
        snapshot={"name": group.name},
    )
    session.add(version)

    async def override_session():
        yield session

    app.dependency_overrides[get_db_session] = override_session
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            response = await client.delete(f"/api/v1/catalog/product-offer-groups/{group.id}")
            listed = await client.get("/api/v1/catalog/product-offer-groups")
            versions = await client.get(
                f"/api/v1/catalog/product-offer-groups/{group.id}/versions"
            )

        assert response.status_code == 204
        assert group.is_deleted
        assert version.version_status == "DEACTIVE"
        assert version.end_date is not None
        assert version.end_date > version.start_date
        assert listed.json()["payload"] == []
        assert versions.json()["payload"][0]["versionStatus"] == "DEACTIVE"
    finally:
        app.dependency_overrides.pop(get_db_session, None)
