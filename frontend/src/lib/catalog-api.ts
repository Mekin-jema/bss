export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type CatalogPayload = { payload: JsonValue };
export type ProductOfferVersion = {
  version: number;
  status: string;
  createdAt: string;
  snapshot: Record<string, JsonValue>;
};
export type ProductOfferApprovalAction = "Direct Approve" | "Intermediate";
export type CatalogFilters = {
  family?: string;
  status?: string;
  search?: string;
  customerType?: string;
  productOfferGroup?: string;
  productOfferSubGroup?: string;
  partnerName?: string;
  offerId?: string;
  externalOfferId?: string;
};

export type ProductOfferInput = {
  name: string;
  productFamily: string | null;
  status: string;
  price: number | null;
  description: string | null;
  attributes: Record<string, JsonValue>;
};

export async function fetchProductOffers(filters: CatalogFilters): Promise<CatalogPayload> {
  const params = new URLSearchParams();
  for (const key of ["family", "status", "search"] as const) {
    const value = filters[key]?.trim();
    if (value) params.set(key, value);
  }
  const suffix = params.size ? `?${params.toString()}` : "";
  return request(`/api/catalog/product-offers${suffix}`);
}

export async function createProductOffer(offer: ProductOfferInput): Promise<CatalogPayload> {
  return request("/api/catalog/product-offers", {
    method: "POST",
    body: JSON.stringify(offer),
  });
}

export async function updateProductOffer(
  offerId: string,
  offer: Partial<ProductOfferInput>,
): Promise<CatalogPayload> {
  return request(`/api/catalog/product-offers/${encodeURIComponent(offerId)}`, {
    method: "PATCH",
    body: JSON.stringify(offer),
  });
}

export function productOfferStatusForAction(
  action: ProductOfferApprovalAction,
  startDate: string,
  today = new Date().toISOString().slice(0, 10),
): "Active" | "Scheduled" | "Intermediate" {
  if (action === "Intermediate") return "Intermediate";
  return startDate > today ? "Scheduled" : "Active";
}

export async function deleteProductOffer(offerId: string): Promise<void> {
  const response = await fetch(`/api/catalog/product-offers/${encodeURIComponent(offerId)}`, {
    method: "DELETE",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw await requestError(response);
}

export async function fetchProductOfferVersions(offerId: string): Promise<ProductOfferVersion[]> {
  const { payload } = await request(
    `/api/catalog/product-offers/${encodeURIComponent(offerId)}/versions`,
  );
  if (!Array.isArray(payload) || !payload.every(isProductOfferVersion)) {
    throw new Error("The catalog service returned unexpected product-offer versions.");
  }
  return payload;
}

async function request(path: string, options: RequestInit = {}): Promise<CatalogPayload> {
  const response = await fetch(path, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    throw errorFromBody(body);
  }
  if (
    typeof body !== "object" ||
    body === null ||
    !("payload" in body) ||
    body.payload === undefined
  ) {
    throw new Error("The catalog service returned an unexpected response.");
  }
  return body as CatalogPayload;
}

async function requestError(response: Response): Promise<Error> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return new Error("The catalog request failed.");
  }
  return errorFromBody(body);
}

function errorFromBody(body: unknown): Error {
  const message =
    typeof body === "object" && body !== null && "error" in body &&
    typeof body.error === "object" && body.error !== null && "message" in body.error
      ? String(body.error.message)
      : "The catalog request failed.";
  return new Error(message);
}

export function extractOffers(payload: JsonValue): Record<string, JsonValue>[] {
  if (Array.isArray(payload)) {
    return sortOffersNewestFirst(payload.filter(isRecord));
  }
  if (!isRecord(payload)) return [];
  const listKeys = ["productOfferings", "productOffering", "offers", "items", "content", "data"];
  for (const key of listKeys) {
    const value = payload[key];
    if (Array.isArray(value)) return sortOffersNewestFirst(value.filter(isRecord));
    if (isRecord(value)) {
      const nested = extractOffers(value);
      if (nested.length) return nested;
    }
  }
  return [];
}

export function searchProductOffers(
  offers: Record<string, JsonValue>[],
  query: string,
): Record<string, JsonValue>[] {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return offers;
  return offers.filter((offer) => JSON.stringify(offer).toLocaleLowerCase().includes(term));
}

export function offerField(offer: Record<string, JsonValue>, candidates: string[]): string {
  for (const key of candidates) {
    const direct = offer[key];
    if (isDisplayValue(direct)) return String(direct);
    if (isRecord(direct)) {
      const nested = direct.name ?? direct.value ?? direct.id;
      if (isDisplayValue(nested)) return String(nested);
    }
  }
  const attributes = offer.attributes;
  if (isRecord(attributes)) {
    for (const key of candidates) {
      const value = attributes[key];
      if (isDisplayValue(value)) return String(value);
      if (isRecord(value)) {
        const nested = value.name ?? value.value ?? value.id;
        if (isDisplayValue(nested)) return String(nested);
      }
    }
  }
  return "";
}

export function offerId(offer: Record<string, JsonValue>, index: number): string {
  return offerField(offer, ["id"]) || `row-${index}`;
}

function isRecord(value: JsonValue | undefined): value is Record<string, JsonValue> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDisplayValue(value: JsonValue | undefined): value is string | number {
  return (typeof value === "string" && value.length > 0) || typeof value === "number";
}

function sortOffersNewestFirst(offers: Record<string, JsonValue>[]): Record<string, JsonValue>[] {
  return offers
    .map((offer, index) => ({ offer, index, createdAt: getCreatedAt(offer) }))
    .sort((left, right) => {
      if (left.createdAt !== null && right.createdAt !== null) {
        return right.createdAt - left.createdAt || left.index - right.index;
      }
      if (left.createdAt !== null) return -1;
      if (right.createdAt !== null) return 1;
      return left.index - right.index;
    })
    .map(({ offer }) => offer);
}

function getCreatedAt(offer: Record<string, JsonValue>): number | null {
  const value = offerField(offer, ["createdAt", "created_at", "createdDate"]);
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : timestamp;
}

function isProductOfferVersion(value: JsonValue): value is ProductOfferVersion {
  return (
    isRecord(value) &&
    typeof value.version === "number" &&
    typeof value.status === "string" &&
    typeof value.createdAt === "string" &&
    isRecord(value.snapshot)
  );
}
