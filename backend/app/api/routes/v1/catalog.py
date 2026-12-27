"""Local product-offer CRUD endpoints."""

from decimal import Decimal
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response, status
from sqlalchemy import Select, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ProductOffer
from app.db.session import get_db_session
from app.schemas.catalog import CatalogPayload, ProductOfferCreate, ProductOfferUpdate

router = APIRouter(prefix="/catalog", tags=["catalog"])
DbSession = Annotated[AsyncSession, Depends(get_db_session)]


def _offer_payload(offer: ProductOffer) -> dict[str, object]:
    return {
        "id": offer.id,
        "name": offer.name,
        "productFamily": offer.product_family,
        "status": offer.status,
        "price": float(offer.price) if isinstance(offer.price, Decimal) else None,
        "description": offer.description,
        "attributes": offer.attributes,
        "createdAt": offer.created_at.isoformat(),
        "updatedAt": offer.updated_at.isoformat(),
    }


@router.get("/product-offers", response_model=CatalogPayload)
async def list_product_offers(
    session: DbSession,
    family: Annotated[str | None, Query(max_length=120)] = None,
    offer_status: Annotated[str | None, Query(alias="status", max_length=40)] = None,
    search: Annotated[str | None, Query(max_length=160)] = None,
) -> CatalogPayload:
    """List local product offers, optionally filtered by family, status, or text."""
    statement: Select[tuple[ProductOffer]] = select(ProductOffer)
    if family:
        statement = statement.where(ProductOffer.product_family.ilike(f"%{family}%"))
    if offer_status:
        statement = statement.where(ProductOffer.status.ilike(offer_status))
    if search:
        pattern = f"%{search}%"
        statement = statement.where(
            or_(
                ProductOffer.name.ilike(pattern),
                ProductOffer.product_family.ilike(pattern),
                ProductOffer.description.ilike(pattern),
            )
        )
    offers = (await session.scalars(statement.order_by(ProductOffer.created_at.desc()))).all()
    return CatalogPayload(payload=[_offer_payload(offer) for offer in offers])


@router.post("/product-offers", response_model=CatalogPayload, status_code=status.HTTP_201_CREATED)
async def create_product_offer(body: ProductOfferCreate, session: DbSession) -> CatalogPayload:
    """Create a product offer in the local database."""
    offer = ProductOffer(
        id=str(uuid4()),
        name=body.name,
        product_family=body.product_family,
        status=body.status,
        price=body.price,
        description=body.description,
        attributes=body.attributes,
    )
    session.add(offer)
    await session.commit()
    await session.refresh(offer)
    return CatalogPayload(payload=_offer_payload(offer))


@router.get("/product-offers/{offer_id}", response_model=CatalogPayload)
async def get_product_offer(offer_id: Annotated[UUID, Path()], session: DbSession) -> CatalogPayload:
    """Get one local product offer."""
    offer = await session.get(ProductOffer, str(offer_id))
    if offer is None:
        raise HTTPException(status_code=404, detail="Product offer not found.")
    return CatalogPayload(payload=_offer_payload(offer))


@router.patch("/product-offers/{offer_id}", response_model=CatalogPayload)
async def update_product_offer(
    offer_id: Annotated[UUID, Path()],
    body: ProductOfferUpdate,
    session: DbSession,
) -> CatalogPayload:
    """Update the submitted fields of a local product offer."""
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="At least one field must be provided.")
    offer = await session.get(ProductOffer, str(offer_id))
    if offer is None:
        raise HTTPException(status_code=404, detail="Product offer not found.")
    for field, value in changes.items():
        setattr(offer, field, value)
    await session.commit()
    await session.refresh(offer)
    return CatalogPayload(payload=_offer_payload(offer))


@router.delete("/product-offers/{offer_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product_offer(offer_id: Annotated[UUID, Path()], session: DbSession) -> Response:
    """Delete a local product offer."""
    offer = await session.get(ProductOffer, str(offer_id))
    if offer is None:
        raise HTTPException(status_code=404, detail="Product offer not found.")
    await session.delete(offer)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
