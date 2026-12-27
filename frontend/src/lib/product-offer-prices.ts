export type ProductOfferPrice = {
  id: string;
  priceMode: string;
  priceCategory: string;
  priceName: string;
  price: number;
  createdAt: string;
  updatedAt: string;
};

export type ProductOfferPriceInput = Pick<
  ProductOfferPrice,
  "priceMode" | "priceCategory" | "priceName" | "price"
>;

export async function fetchProductOfferPrices(): Promise<ProductOfferPrice[]> {
  const payload = await request("/api/catalog/product-offer-prices");
  if (!Array.isArray(payload)) throw new Error("Unexpected product-offer price response.");
  return payload.map(parsePrice);
}

export async function createProductOfferPrice(
  input: ProductOfferPriceInput,
): Promise<ProductOfferPrice> {
  return parsePrice(await request("/api/catalog/product-offer-prices", {
    method: "POST",
    body: JSON.stringify(input),
  }));
}

export async function updateProductOfferPrice(
  id: string,
  input: ProductOfferPriceInput,
): Promise<ProductOfferPrice> {
  return parsePrice(await request(`/api/catalog/product-offer-prices/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  }));
}

export async function deleteProductOfferPrice(id: string): Promise<void> {
  const response = await fetch(
    `/api/catalog/product-offer-prices/${encodeURIComponent(id)}`,
    { method: "DELETE", headers: { Accept: "application/json" } },
  );
  if (!response.ok) throw new Error(await errorMessage(response));
}

function parsePrice(value: unknown): ProductOfferPrice {
  if (
    typeof value !== "object" ||
    value === null ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    !("priceMode" in value) ||
    typeof value.priceMode !== "string" ||
    !("priceCategory" in value) ||
    typeof value.priceCategory !== "string" ||
    !("priceName" in value) ||
    typeof value.priceName !== "string" ||
    !("price" in value) ||
    (typeof value.price !== "number" && typeof value.price !== "string")
  ) {
    throw new Error("Unexpected product-offer price entry.");
  }
  const price = Number(value.price);
  if (!Number.isFinite(price) || price < 0) throw new Error("Unexpected product-offer price value.");
  return {
    id: value.id,
    priceMode: value.priceMode,
    priceCategory: value.priceCategory,
    priceName: value.priceName,
    price,
    createdAt: "createdAt" in value && typeof value.createdAt === "string" ? value.createdAt : "",
    updatedAt: "updatedAt" in value && typeof value.updatedAt === "string" ? value.updatedAt : "",
  };
}

async function request(path: string, options: RequestInit = {}): Promise<unknown> {
  const response = await fetch(path, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) throw new Error(await errorMessage(response));
  const result: unknown = await response.json();
  if (typeof result !== "object" || result === null || !("payload" in result)) {
    throw new Error("Unexpected product-offer price response.");
  }
  return result.payload;
}

async function errorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string") {
    return body.detail;
  }
  return `Product-offer price request failed (${response.status}).`;
}
