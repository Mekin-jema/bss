"""CRUD endpoints for the local product-offer price reference catalog."""

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Path, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ProductOfferPriceCatalogEntry
from app.db.session import get_db_session
from app.schemas.catalog import CatalogPayload
from app.schemas.product_offer_prices import ProductOfferPriceInput

router = APIRouter(prefix="/catalog/product-offer-prices", tags=["product-offer-prices"])
DbSession = Annotated[AsyncSession, Depends(get_db_session)]


def _price_payload(entry: ProductOfferPriceCatalogEntry) -> dict[str, object]:
    return {
        "id": entry.id,
        "priceMode": entry.price_mode,
        "priceCategory": entry.price_category,
        "priceName": entry.price_name,
        "price": float(entry.price),
        "createdAt": entry.created_at.isoformat(),
        "updatedAt": entry.updated_at.isoformat(),
    }


async def _matching_entry(
    session: AsyncSession,
    body: ProductOfferPriceInput,
    *,
    excluded_id: str | None = None,
) -> ProductOfferPriceCatalogEntry | None:
    statement = select(ProductOfferPriceCatalogEntry).where(
        ProductOfferPriceCatalogEntry.price_mode == body.price_mode,
        ProductOfferPriceCatalogEntry.price_category == body.price_category,
        ProductOfferPriceCatalogEntry.price_name == body.price_name,
    )
    if excluded_id:
        statement = statement.where(ProductOfferPriceCatalogEntry.id != excluded_id)
    return await session.scalar(statement)


@router.get("", response_model=CatalogPayload)
async def list_product_offer_prices(session: DbSession) -> CatalogPayload:
    entries = (
        await session.scalars(
            select(ProductOfferPriceCatalogEntry).order_by(
                ProductOfferPriceCatalogEntry.updated_at.desc()
            )
        )
    ).all()
    return CatalogPayload(payload=[_price_payload(entry) for entry in entries])


@router.post("", response_model=CatalogPayload, status_code=status.HTTP_201_CREATED)
async def create_product_offer_price(
    body: ProductOfferPriceInput,
    session: DbSession,
) -> CatalogPayload:
    if await _matching_entry(session, body):
        raise HTTPException(
            status_code=409,
            detail="A price with this mode, category, and name already exists.",
        )
    entry = ProductOfferPriceCatalogEntry(
        id=str(uuid4()),
        price_mode=body.price_mode,
        price_category=body.price_category,
        price_name=body.price_name,
        price=body.price,
    )
    session.add(entry)
    await session.commit()
    await session.refresh(entry)
    return CatalogPayload(payload=_price_payload(entry))


@router.patch("/{price_id}", response_model=CatalogPayload)
async def update_product_offer_price(
    price_id: Annotated[UUID, Path()],
    body: ProductOfferPriceInput,
    session: DbSession,
) -> CatalogPayload:
    entry = await session.get(ProductOfferPriceCatalogEntry, str(price_id))
    if entry is None:
        raise HTTPException(status_code=404, detail="Product-offer price not found.")
    if await _matching_entry(session, body, excluded_id=entry.id):
        raise HTTPException(
            status_code=409,
            detail="A price with this mode, category, and name already exists.",
        )
    entry.price_mode = body.price_mode
    entry.price_category = body.price_category
    entry.price_name = body.price_name
    entry.price = body.price
    entry.updated_at = datetime.now(UTC)
    await session.commit()
    await session.refresh(entry)
    return CatalogPayload(payload=_price_payload(entry))


@router.delete("/{price_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product_offer_price(
    price_id: Annotated[UUID, Path()],
    session: DbSession,
) -> Response:
    entry = await session.get(ProductOfferPriceCatalogEntry, str(price_id))
    if entry is None:
        raise HTTPException(status_code=404, detail="Product-offer price not found.")
    await session.delete(entry)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
