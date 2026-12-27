export type EligibleSubGroupProduct = {
  poName: string;
  minQty: number | null;
  maxQty: number | null;
};

export type EligibleOfferSubGroup = {
  id: string;
  name: string;
  poType: string;
  minQty: number | null;
  maxQty: number | null;
  products: EligibleSubGroupProduct[];
};

export type EligibleOfferSubGroupInput = Omit<EligibleOfferSubGroup, "id">;

export async function fetchEligibleOfferSubGroups(): Promise<EligibleOfferSubGroup[]> {
  const payload = await request("/api/catalog/eligible-offer-subgroups");
  if (!Array.isArray(payload)) {
    throw new Error("Unexpected eligible-offer subgroup response.");
  }
  return payload.map(parseSubGroup);
}

export async function createEligibleOfferSubGroup(
  input: EligibleOfferSubGroupInput,
): Promise<EligibleOfferSubGroup> {
  return parseSubGroup(
    await request("/api/catalog/eligible-offer-subgroups", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateEligibleOfferSubGroup(
  id: string,
  input: EligibleOfferSubGroupInput,
): Promise<EligibleOfferSubGroup> {
  return parseSubGroup(
    await request(`/api/catalog/eligible-offer-subgroups/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function deleteEligibleOfferSubGroup(id: string): Promise<void> {
  const response = await fetch(
    `/api/catalog/eligible-offer-subgroups/${encodeURIComponent(id)}`,
    { method: "DELETE", headers: { Accept: "application/json" } },
  );
  if (!response.ok) throw new Error(await errorMessage(response));
}

function parseSubGroup(value: unknown): EligibleOfferSubGroup {
  if (
    typeof value !== "object" ||
    value === null ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    !("name" in value) ||
    typeof value.name !== "string" ||
    !("poType" in value) ||
    typeof value.poType !== "string" ||
    !("products" in value) ||
    !Array.isArray(value.products)
  ) {
    throw new Error("Unexpected eligible-offer subgroup details.");
  }
  const minQty = "minQty" in value && typeof value.minQty === "number" ? value.minQty : null;
  const maxQty = "maxQty" in value && typeof value.maxQty === "number" ? value.maxQty : null;
  return {
    id: value.id,
    name: value.name,
    poType: value.poType,
    minQty,
    maxQty,
    products: value.products.map((product) => {
      if (
        typeof product !== "object" ||
        product === null ||
        !("poName" in product) ||
        typeof product.poName !== "string"
      ) {
        throw new Error("Unexpected eligible-offer subgroup product.");
      }
      return {
        poName: product.poName,
        minQty: "minQty" in product && typeof product.minQty === "number" ? product.minQty : null,
        maxQty: "maxQty" in product && typeof product.maxQty === "number" ? product.maxQty : null,
      };
    }),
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
  if (
    typeof result !== "object" ||
    result === null ||
    !("payload" in result)
  ) {
    throw new Error("Unexpected eligible-offer subgroup response.");
  }
  return result.payload;
}

async function errorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string") {
    return body.detail;
  }
  return `Eligible-offer subgroup request failed (${response.status}).`;
}
