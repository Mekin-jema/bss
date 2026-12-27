import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createProductOfferPrice,
  fetchProductOfferPrices,
} from "./product-offer-prices";

const entry = {
  id: "73427fc9-5fb7-43cb-9ce4-d0853046fcc0",
  priceMode: "Recurring",
  priceCategory: "Base Price",
  priceName: "3 GB",
  price: "500.00",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

describe("product offer price API", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("parses catalog prices as numeric values for automatic POP price population", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ payload: [entry] }), { status: 200 }),
    ));

    await expect(fetchProductOfferPrices()).resolves.toMatchObject([
      { id: entry.id, priceMode: "Recurring", priceName: "3 GB", price: 500 },
    ]);
  });

  it("sends a new price entry to the catalog", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ payload: { ...entry, price: 500 } }), { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createProductOfferPrice({
      priceMode: entry.priceMode,
      priceCategory: entry.priceCategory,
      priceName: entry.priceName,
      price: 500,
    });

    expect(fetchMock.mock.calls[0][0]).toBe("/api/catalog/product-offer-prices");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toMatchObject({
      priceName: "3 GB",
      price: 500,
    });
  });
});
