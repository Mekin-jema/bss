"""API contract tests for reusable eligible-offer subgroups."""

from datetime import UTC, datetime

import httpx
import pytest

from app.db.models import EligibleOfferSubGroup
from app.db.session import get_db_session
from app.main import app

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


class MemoryResult:
    def __init__(self, rows: list[EligibleOfferSubGroup]) -> None:
        self.rows = rows

    def all(self) -> list[EligibleOfferSubGroup]:
        return self.rows


class MemorySession:
    def __init__(self) -> None:
        self.subgroups: list[EligibleOfferSubGroup] = []

    async def scalars(self, statement: object) -> MemoryResult:
        return MemoryResult(sorted(self.subgroups, key=lambda item: item.updated_at, reverse=True))

    async def get(self, model: type[EligibleOfferSubGroup], subgroup_id: str) -> EligibleOfferSubGroup | None:
        assert model is EligibleOfferSubGroup
        return next((item for item in self.subgroups if item.id == subgroup_id), None)

    def add(self, subgroup: EligibleOfferSubGroup) -> None:
        now = datetime.now(UTC)
        subgroup.created_at = now
        subgroup.updated_at = now
        self.subgroups.append(subgroup)

    async def commit(self) -> None:
        pass

    async def refresh(self, subgroup: EligibleOfferSubGroup) -> None:
        pass

    async def delete(self, subgroup: EligibleOfferSubGroup) -> None:
        self.subgroups.remove(subgroup)


async def test_subgroup_create_reuse_update_and_delete() -> None:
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
                "name": "Bundle Offers",
                "poType": "Add-on",
                "minQty": 1,
                "maxQty": 2,
                "products": [{"poName": "3 GB", "minQty": 200, "maxQty": 300}],
            }
            created = await client.post("/api/v1/catalog/eligible-offer-subgroups", json=body)
            subgroup_id = created.json()["payload"]["id"]
            listed = await client.get("/api/v1/catalog/eligible-offer-subgroups")
            updated = await client.patch(
                f"/api/v1/catalog/eligible-offer-subgroups/{subgroup_id}",
                json={**body, "name": "Updated Bundle Offers"},
            )
            invalid = await client.post(
                "/api/v1/catalog/eligible-offer-subgroups",
                json={**body, "minQty": 3},
            )
            deleted = await client.delete(
                f"/api/v1/catalog/eligible-offer-subgroups/{subgroup_id}"
            )

        assert created.status_code == 201
        assert created.json()["payload"]["products"][0]["poName"] == "3 GB"
        assert listed.json()["payload"][0]["id"] == subgroup_id
        assert updated.json()["payload"]["name"] == "Updated Bundle Offers"
        assert invalid.status_code == 422
        assert deleted.status_code == 204
        assert session.subgroups == []
    finally:
        app.dependency_overrides.pop(get_db_session, None)
