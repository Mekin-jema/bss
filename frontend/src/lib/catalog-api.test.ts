import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createProductOffer,
  deleteProductOffer,
  extractOffers,
  offerField,
  updateProductOffer,
} from "./catalog-api";

describe("catalog response handling", () => {
  it("reads offers from the local catalog list payload", () => {
    const offers = extractOffers([
      { id: "offer-1", productFamily: "GSM" },
    ]);

    expect(offers).toEqual([{ id: "offer-1", productFamily: "GSM" }]);
  });

  it("does not turn unrelated objects into fabricated catalog rows", () => {
    expect(extractOffers({ status: "ok", message: "no records" })).toEqual([]);
  });

  it("reads a nested family label without requiring an upstream response schema", () => {
    expect(offerField({ productFamily: { name: "GSM" } }, ["productFamily"])).toBe("GSM");
  });
});

describe("local product-offer mutations", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses POST, PATCH, and DELETE for the local product-offer resource", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ payload: { id: "offer-1" } }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ payload: { id: "offer-1" } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    const offer = {
      name: "Weekend bundle",
      productFamily: "Mobile",
      status: "Draft",
      price: 12.5,
      description: null,
      attributes: { validityDays: 7 },
    };
    await createProductOffer(offer);
    await updateProductOffer("offer-1", { status: "Active" });
    await deleteProductOffer("offer-1");

    expect(fetchMock.mock.calls.map(([url, options]) => [url, options?.method])).toEqual([
      ["/api/catalog/product-offers", "POST"],
      ["/api/catalog/product-offers/offer-1", "PATCH"],
      ["/api/catalog/product-offers/offer-1", "DELETE"],
    ]);
  });
});
