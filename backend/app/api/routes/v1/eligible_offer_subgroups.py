"""CRUD endpoints for reusable eligible-offer subgroup details."""

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Path, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import EligibleOfferSubGroup
from app.db.session import get_db_session
from app.schemas.catalog import CatalogPayload
from app.schemas.eligible_offer_subgroups import EligibleOfferSubGroupInput

router = APIRouter(prefix="/catalog/eligible-offer-subgroups", tags=["eligible-offer-subgroups"])
DbSession = Annotated[AsyncSession, Depends(get_db_session)]


def _subgroup_payload(subgroup: EligibleOfferSubGroup) -> dict[str, object]:
    return {
        "id": subgroup.id,
        "name": subgroup.name,
        "poType": subgroup.po_type,
        "minQty": subgroup.min_qty,
        "maxQty": subgroup.max_qty,
        "products": subgroup.products,
        "createdAt": subgroup.created_at.isoformat(),
        "updatedAt": subgroup.updated_at.isoformat(),
    }


@router.get("", response_model=CatalogPayload)
async def list_eligible_offer_subgroups(session: DbSession) -> CatalogPayload:
    subgroups = (
        await session.scalars(
            select(EligibleOfferSubGroup).order_by(EligibleOfferSubGroup.updated_at.desc())
        )
    ).all()
    return CatalogPayload(payload=[_subgroup_payload(subgroup) for subgroup in subgroups])


@router.post("", response_model=CatalogPayload, status_code=status.HTTP_201_CREATED)
async def create_eligible_offer_subgroup(
    body: EligibleOfferSubGroupInput,
    session: DbSession,
) -> CatalogPayload:
    subgroup = EligibleOfferSubGroup(
        id=str(uuid4()),
        name=body.name,
        po_type=body.po_type,
        min_qty=body.min_qty,
        max_qty=body.max_qty,
        products=[product.model_dump(by_alias=True) for product in body.products],
    )
    session.add(subgroup)
    await session.commit()
    await session.refresh(subgroup)
    return CatalogPayload(payload=_subgroup_payload(subgroup))


@router.patch("/{subgroup_id}", response_model=CatalogPayload)
async def update_eligible_offer_subgroup(
    subgroup_id: Annotated[UUID, Path()],
    body: EligibleOfferSubGroupInput,
    session: DbSession,
) -> CatalogPayload:
    subgroup = await session.get(EligibleOfferSubGroup, str(subgroup_id))
    if subgroup is None:
        raise HTTPException(status_code=404, detail="Eligible-offer subgroup not found.")
    subgroup.name = body.name
    subgroup.po_type = body.po_type
    subgroup.min_qty = body.min_qty
    subgroup.max_qty = body.max_qty
    subgroup.products = [product.model_dump(by_alias=True) for product in body.products]
    subgroup.updated_at = datetime.now(UTC)
    await session.commit()
    await session.refresh(subgroup)
    return CatalogPayload(payload=_subgroup_payload(subgroup))


@router.delete("/{subgroup_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_eligible_offer_subgroup(
    subgroup_id: Annotated[UUID, Path()],
    session: DbSession,
) -> Response:
    subgroup = await session.get(EligibleOfferSubGroup, str(subgroup_id))
    if subgroup is None:
        raise HTTPException(status_code=404, detail="Eligible-offer subgroup not found.")
    await session.delete(subgroup)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
