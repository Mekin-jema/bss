"""Local product-offer-group CRUD and version history endpoints."""

from datetime import date, timedelta
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response, status
from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ProductOfferGroup, ProductOfferGroupVersion
from app.db.session import get_db_session
from app.schemas.catalog import CatalogPayload
from app.schemas.product_offer_groups import ProductOfferGroupCreate, ProductOfferGroupUpdate

router = APIRouter(prefix="/catalog/product-offer-groups", tags=["product-offer-groups"])
DbSession = Annotated[AsyncSession, Depends(get_db_session)]


def _group_snapshot(group: ProductOfferGroup) -> dict[str, object]:
    return {
        "id": group.id,
        "name": group.name,
        "productFamily": group.product_family,
        "poSubGroup": group.po_sub_group,
        "displayOnChannel": group.display_on_channel,
        "customerType": group.customer_type,
        "description": group.description,
        "isBundleOffer": group.is_bundle_offer,
        "startDate": group.start_date.isoformat(),
        "endDate": group.end_date.isoformat() if group.end_date else None,
        "versionChangeNote": group.version_change_note,
    }


def _version_entry(
    group: ProductOfferGroup,
    version_no: int,
    start_date: date,
    *,
    version_change_note: str | None = None,
) -> ProductOfferGroupVersion:
    return ProductOfferGroupVersion(
        product_offer_group_id=group.id,
        version_no=version_no,
        version_status="ACTIVE",
        start_date=start_date,
        end_date=None,
        locked=False,
        locked_by_user=None,
        version_change_note=version_change_note,
        snapshot=_group_snapshot(group),
    )


def _group_payload(group: ProductOfferGroup) -> dict[str, object]:
    return {
        **_group_snapshot(group),
        "createdAt": group.created_at.isoformat(),
        "updatedAt": group.updated_at.isoformat(),
    }


def _version_payload(version: ProductOfferGroupVersion) -> dict[str, object]:
    return {
        "name": version.snapshot.get("name", ""),
        "versionNo": version.version_no,
        "versionStatus": version.version_status,
        "startDate": version.start_date.isoformat(),
        "endDate": version.end_date.isoformat() if version.end_date else None,
        "locked": version.locked,
        "lockedByUser": version.locked_by_user,
        "versionChangeNote": version.version_change_note,
    }


@router.get("", response_model=CatalogPayload)
async def list_product_offer_groups(
    session: DbSession,
    search: Annotated[str | None, Query(max_length=160)] = None,
    start_date: Annotated[date | None, Query(alias="startDate")] = None,
    end_date: Annotated[date | None, Query(alias="endDate")] = None,
) -> CatalogPayload:
    """List active product offer groups with optional date and text filters."""
    statement: Select[tuple[ProductOfferGroup]] = select(ProductOfferGroup).where(
        ProductOfferGroup.is_deleted.is_(False)
    )
    if start_date:
        statement = statement.where(ProductOfferGroup.start_date >= start_date)
    if end_date:
        statement = statement.where(ProductOfferGroup.start_date <= end_date)
    groups = (
        await session.scalars(statement.order_by(ProductOfferGroup.created_at.desc()))
    ).all()
    if search and (term := search.strip().casefold()):
        groups = [
            group
            for group in groups
            if term in group.name.casefold()
            or term in (group.product_family or "").casefold()
            or term in (group.po_sub_group or "").casefold()
            or term in (group.display_on_channel or "").casefold()
            or term in (group.customer_type or "").casefold()
        ]
    return CatalogPayload(payload=[_group_payload(group) for group in groups])


@router.post("", response_model=CatalogPayload, status_code=status.HTTP_201_CREATED)
async def create_product_offer_group(
    body: ProductOfferGroupCreate,
    session: DbSession,
) -> CatalogPayload:
    """Create a product offer group and its initial version."""
    version_note = body.version_change_note or "Initial version"
    group = ProductOfferGroup(
        id=str(uuid4()),
        name=body.name,
        product_family=body.product_family,
        po_sub_group=body.po_sub_group,
        display_on_channel=body.display_on_channel,
        customer_type=body.customer_type,
        description=body.description,
        is_bundle_offer=body.is_bundle_offer,
        start_date=body.start_date,
        version_change_note=version_note,
    )
    session.add(group)
    session.add(
        _version_entry(
            group,
            1,
            body.start_date,
            version_change_note=version_note,
        )
    )
    await session.commit()
    await session.refresh(group)
    return CatalogPayload(payload=_group_payload(group))


@router.get("/{group_id}/versions", response_model=CatalogPayload)
async def list_group_versions(
    group_id: Annotated[UUID, Path()],
    session: DbSession,
) -> CatalogPayload:
    """List version metadata for one product offer group, newest version first."""
    group = await session.get(ProductOfferGroup, str(group_id))
    if group is None:
        raise HTTPException(status_code=404, detail="Product offer group not found.")
    versions = (
        await session.scalars(
            select(ProductOfferGroupVersion)
            .where(ProductOfferGroupVersion.product_offer_group_id == str(group_id))
            .order_by(ProductOfferGroupVersion.version_no.desc())
        )
    ).all()
    return CatalogPayload(payload=[_version_payload(version) for version in versions])


@router.get("/{group_id}/versions/{version_no}", response_model=CatalogPayload)
async def get_group_version(
    group_id: Annotated[UUID, Path()],
    version_no: Annotated[int, Path(ge=1)],
    session: DbSession,
) -> CatalogPayload:
    """Return the saved snapshot for a product offer group version."""
    version = await session.scalar(
        select(ProductOfferGroupVersion).where(
            ProductOfferGroupVersion.product_offer_group_id == str(group_id),
            ProductOfferGroupVersion.version_no == version_no,
        )
    )
    if version is None:
        raise HTTPException(status_code=404, detail="Product offer group version not found.")
    return CatalogPayload(payload=version.snapshot)


@router.patch("/{group_id}", response_model=CatalogPayload)
async def update_product_offer_group(
    group_id: Annotated[UUID, Path()],
    body: ProductOfferGroupUpdate,
    session: DbSession,
) -> CatalogPayload:
    """Update a group and record an immutable version snapshot."""
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="At least one field must be provided.")
    group = await session.get(ProductOfferGroup, str(group_id))
    if group is None:
        raise HTTPException(status_code=404, detail="Product offer group not found.")
    versions = (
        await session.scalars(
            select(ProductOfferGroupVersion).where(
                ProductOfferGroupVersion.product_offer_group_id == str(group_id)
            )
        )
    ).all()
    next_version = max((version.version_no for version in versions), default=0) + 1
    current_version = next(
        (version for version in versions if version.version_no == next_version - 1),
        None,
    )
    if current_version:
        if body.start_date <= current_version.start_date:
            raise HTTPException(
                status_code=422,
                detail="Start Date must be later than the previous version start date.",
            )
        current_version.version_status = "REPLACED"
        current_version.end_date = body.start_date - timedelta(days=1)
    for field, value in changes.items():
        setattr(group, field, value)
    version_note = body.version_change_note or "Group modified"
    group.version_change_note = version_note
    group.end_date = None
    session.add(
        _version_entry(
            group,
            next_version,
            body.start_date,
            version_change_note=version_note,
        )
    )
    await session.commit()
    await session.refresh(group)
    return CatalogPayload(payload=_group_payload(group))


@router.delete("/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product_offer_group(
    group_id: Annotated[UUID, Path()],
    session: DbSession,
) -> Response:
    """Retire a product offer group and retain its version history."""
    group = await session.get(ProductOfferGroup, str(group_id))
    if group is None:
        raise HTTPException(status_code=404, detail="Product offer group not found.")
    versions = (
        await session.scalars(
            select(ProductOfferGroupVersion).where(
                ProductOfferGroupVersion.product_offer_group_id == str(group_id)
            )
        )
    ).all()
    current_version = max(versions, key=lambda version: version.version_no, default=None)
    if current_version:
        current_version.end_date = max(date.today(), current_version.start_date + timedelta(days=1))
        current_version.version_status = "DEACTIVE"
        group.end_date = current_version.end_date
    group.is_deleted = True
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
