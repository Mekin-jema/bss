"""Request contracts for the local product-offer price catalog."""

from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


class ProductOfferPriceInput(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    price_mode: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
    ] = Field(alias="priceMode")
    price_category: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
    ] = Field(alias="priceCategory")
    price_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)
    ] = Field(alias="priceName")
    price: Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)]
