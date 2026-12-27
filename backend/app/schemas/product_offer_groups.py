"""Request contracts for product offer groups."""

from datetime import date
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

GroupName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]


class ProductOfferGroupCreate(BaseModel):
    """Fields required to create a product offer group."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    name: GroupName
    product_family: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
    ] = Field(alias="productFamily")
    po_sub_group: str | None = Field(default=None, alias="poSubGroup", max_length=120)
    display_on_channel: str | None = Field(default=None, alias="displayOnChannel", max_length=120)
    customer_type: str | None = Field(default=None, alias="customerType", max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    is_bundle_offer: bool = Field(default=False, alias="isBundleOffer")
    start_date: date = Field(alias="startDate")
    version_change_note: str | None = Field(default=None, alias="versionChangeNote", max_length=2000)


class ProductOfferGroupUpdate(BaseModel):
    """Fields that can be changed on a product offer group."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    name: GroupName | None = None
    product_family: str | None = Field(default=None, alias="productFamily", max_length=120)
    po_sub_group: str | None = Field(default=None, alias="poSubGroup", max_length=120)
    display_on_channel: str | None = Field(default=None, alias="displayOnChannel", max_length=120)
    customer_type: str | None = Field(default=None, alias="customerType", max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    is_bundle_offer: bool | None = Field(default=None, alias="isBundleOffer")
    start_date: date = Field(alias="startDate")
    version_change_note: str | None = Field(default=None, alias="versionChangeNote", max_length=2000)

    @model_validator(mode="after")
    def reject_null_required_fields(self) -> "ProductOfferGroupUpdate":
        for field in ("name", "product_family", "is_bundle_offer"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null.")
        return self
