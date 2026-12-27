"""Request contracts for reusable eligible-offer subgroups."""

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

SubGroupName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
PoType = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Quantity = Annotated[int, Field(ge=0)]


class EligibleSubGroupProduct(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    po_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)
    ] = Field(alias="poName")
    min_qty: Quantity | None = Field(default=None, alias="minQty")
    max_qty: Quantity | None = Field(default=None, alias="maxQty")

    @model_validator(mode="after")
    def validate_quantity_range(self) -> "EligibleSubGroupProduct":
        if self.min_qty is not None and self.max_qty is not None and self.min_qty > self.max_qty:
            raise ValueError("Maximum quantity must be greater than or equal to minimum quantity.")
        return self


class EligibleOfferSubGroupInput(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    name: SubGroupName
    po_type: PoType = Field(alias="poType")
    min_qty: Quantity | None = Field(default=None, alias="minQty")
    max_qty: Quantity | None = Field(default=None, alias="maxQty")
    products: list[EligibleSubGroupProduct] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_quantity_range(self) -> "EligibleOfferSubGroupInput":
        if self.min_qty is not None and self.max_qty is not None and self.min_qty > self.max_qty:
            raise ValueError("Maximum quantity must be greater than or equal to minimum quantity.")
        return self
