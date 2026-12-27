import type { CatalogPayload } from "@/lib/catalog-api";

export type ProductOfferGroup = {
  id: string;
  name: string;
  productFamily: string | null;
  poSubGroup: string | null;
  displayOnChannel: string | null;
  customerType: string | null;
  description: string | null;
  isBundleOffer: boolean;
  startDate: string;
  endDate: string | null;
  versionChangeNote: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProductOfferGroupInput = {
  name: string;
  productFamily: string;
  poSubGroup: string | null;
  displayOnChannel: string | null;
  customerType: string | null;
  description: string | null;
  isBundleOffer: boolean;
  startDate: string;
  versionChangeNote: string | null;
};

export type ProductOfferGroupVersion = {
  name: string;
  versionNo: number;
  versionStatus: string;
  startDate: string;
  endDate: string | null;
  locked: boolean;
  lockedByUser: string | null;
  versionChangeNote: string | null;
};

export async function fetchProductOfferGroups(filters: {
  startDate?: string;
  endDate?: string;
}): Promise<ProductOfferGroup[]> {
  const params = new URLSearchParams();
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  const suffix = params.size ? `?${params}` : "";
  const payload = await request(`/api/catalog/product-offer-groups${suffix}`);
  if (!Array.isArray(payload)) throw new Error("Unexpected product offer group response.");
  return payload.map(parseGroup);
}

export async function createProductOfferGroup(
  input: ProductOfferGroupInput,
): Promise<ProductOfferGroup> {
  return parseGroup(
    await request("/api/catalog/product-offer-groups", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateProductOfferGroup(
  id: string,
  input: ProductOfferGroupInput,
): Promise<ProductOfferGroup> {
  return parseGroup(
    await request(`/api/catalog/product-offer-groups/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function deleteProductOfferGroup(id: string): Promise<void> {
  const response = await fetch(
    `/api/catalog/product-offer-groups/${encodeURIComponent(id)}`,
    { method: "DELETE", headers: { Accept: "application/json" } },
  );
  if (!response.ok) throw new Error(await errorMessage(response));
}

export async function fetchProductOfferGroupVersions(
  id: string,
): Promise<ProductOfferGroupVersion[]> {
  const payload = await request(
    `/api/catalog/product-offer-groups/${encodeURIComponent(id)}/versions`,
  );
  if (!Array.isArray(payload)) throw new Error("Unexpected product offer group versions response.");
  return payload.map((value) => {
    if (
      typeof value !== "object" ||
      value === null ||
      !("versionNo" in value) ||
      typeof value.versionNo !== "number" ||
      !("versionStatus" in value) ||
      typeof value.versionStatus !== "string" ||
      !("startDate" in value) ||
      typeof value.startDate !== "string" ||
      !("locked" in value) ||
      typeof value.locked !== "boolean"
    ) {
      throw new Error("Unexpected product offer group version entry.");
    }
    return {
      name: "name" in value && typeof value.name === "string" ? value.name : "",
      versionNo: value.versionNo,
      versionStatus: value.versionStatus,
      startDate: value.startDate,
      endDate: "endDate" in value && typeof value.endDate === "string" ? value.endDate : null,
      locked: value.locked,
      lockedByUser:
        "lockedByUser" in value && typeof value.lockedByUser === "string"
          ? value.lockedByUser
          : null,
      versionChangeNote:
        "versionChangeNote" in value && typeof value.versionChangeNote === "string"
          ? value.versionChangeNote
          : null,
    };
  });
}

export async function fetchProductOfferGroupVersion(
  id: string,
  versionNo: number,
): Promise<Record<string, unknown>> {
  const payload = await request(
    `/api/catalog/product-offer-groups/${encodeURIComponent(id)}/versions/${versionNo}`,
  );
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new Error("Unexpected product offer group version details.");
  }
  return payload as Record<string, unknown>;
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
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("The catalog service returned an invalid response.");
  }
  if (!response.ok) throw new Error(errorFromBody(body));
  if (
    typeof body !== "object" ||
    body === null ||
    !("payload" in body) ||
    body.payload === undefined
  ) {
    throw new Error("The catalog service returned an unexpected response.");
  }
  return (body as CatalogPayload).payload;
}

function parseGroup(value: unknown): ProductOfferGroup {
  if (
    typeof value !== "object" ||
    value === null ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    !("name" in value) ||
    typeof value.name !== "string" ||
    !("isBundleOffer" in value) ||
    typeof value.isBundleOffer !== "boolean" ||
    !("startDate" in value) ||
    typeof value.startDate !== "string" ||
    !("createdAt" in value) ||
    typeof value.createdAt !== "string" ||
    !("updatedAt" in value) ||
    typeof value.updatedAt !== "string"
  ) {
    throw new Error("Unexpected product offer group entry.");
  }
  return {
    id: value.id,
    name: value.name,
    productFamily:
      "productFamily" in value && typeof value.productFamily === "string"
        ? value.productFamily
        : null,
    poSubGroup: "poSubGroup" in value && typeof value.poSubGroup === "string" ? value.poSubGroup : null,
    displayOnChannel:
      "displayOnChannel" in value && typeof value.displayOnChannel === "string"
        ? value.displayOnChannel
        : null,
    customerType:
      "customerType" in value && typeof value.customerType === "string" ? value.customerType : null,
    description:
      "description" in value && typeof value.description === "string" ? value.description : null,
    isBundleOffer: value.isBundleOffer,
    startDate: value.startDate,
    endDate: "endDate" in value && typeof value.endDate === "string" ? value.endDate : null,
    versionChangeNote:
      "versionChangeNote" in value && typeof value.versionChangeNote === "string"
        ? value.versionChangeNote
        : null,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

function errorFromBody(body: unknown): string {
  return typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "object" &&
    body.error !== null &&
    "message" in body.error
    ? String(body.error.message)
    : "The catalog request failed.";
}

async function errorMessage(response: Response): Promise<string> {
  try {
    return errorFromBody(await response.json());
  } catch {
    return "The catalog request failed.";
  }
}
