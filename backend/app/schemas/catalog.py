"""Request and response contracts for the local product catalog."""

from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

type JsonValue = str | int | float | bool | None | list[JsonValue] | dict[str, JsonValue]
OfferName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]


class ProductOfferCreate(BaseModel):
    """Fields accepted when creating a product offer."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    name: OfferName
    product_family: str | None = Field(default=None, alias="productFamily", max_length=120)
    status: str = Field(default="Draft", min_length=1, max_length=40)
    price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    description: str | None = Field(default=None, max_length=4000)
    attributes: dict[str, JsonValue] = Field(default_factory=dict)

    @field_validator("status")
    @classmethod
    def strip_status(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Status cannot be blank.")
        return cleaned


class ProductOfferUpdate(BaseModel):
    """Fields that can be changed on an existing product offer."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    name: OfferName | None = None
    product_family: str | None = Field(default=None, alias="productFamily", max_length=120)
    status: str | None = Field(default=None, min_length=1, max_length=40)
    price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    description: str | None = Field(default=None, max_length=4000)
    attributes: dict[str, JsonValue] | None = None

    @model_validator(mode="after")
    def reject_null_required_fields(self) -> "ProductOfferUpdate":
        for field in ("name", "status", "attributes"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null.")
        return self

    @field_validator("status")
    @classmethod
    def strip_status(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Status cannot be blank.")
        return cleaned


class CatalogPayload(BaseModel):
    """Wrap local catalog data in the portal API response envelope."""

    payload: JsonValue
