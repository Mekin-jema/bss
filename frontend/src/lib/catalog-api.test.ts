import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createProductOffer,
  deleteProductOffer,
  extractOffers,
  fetchProductOffers,
  fetchProductOfferVersions,
  offerField,
  productOfferStatusForAction,
  searchProductOffers,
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

  it("uses attribute-backed UPC fields and sorts offers newest first", () => {
    const offers = extractOffers([
      { id: "older", createdAt: "2025-01-01T00:00:00Z" },
      { id: "newer", createdAt: "2025-02-01T00:00:00Z" },
    ]);

    expect(offers.map((offer) => offer.id)).toEqual(["newer", "older"]);
    expect(offerField({ attributes: { offerId: "1812" } }, ["offerId"])).toBe("1812");
  });

  it("searches product offers by external ID or offer name", () => {
    const offers = [
      { id: "uuid-1", name: "07 kemesha CPE", attributes: { offerId: "1812" } },
      { id: "uuid-2", name: "Other offer", attributes: { offerId: "1813" } },
    ];

    expect(searchProductOffers(offers, "1812")).toEqual([offers[0]]);
    expect(searchProductOffers(offers, "KEMESHA")).toEqual([offers[0]]);
  });

  it("maps approval actions and future start dates to offer lifecycle status", () => {
    expect(productOfferStatusForAction("Direct Approve", "2026-03-01", "2026-03-01")).toBe("Active");
    expect(productOfferStatusForAction("Direct Approve", "2026-03-02", "2026-03-01")).toBe("Scheduled");
    expect(productOfferStatusForAction("Intermediate", "2026-03-02", "2026-03-01")).toBe("Intermediate");
  });
});

describe("local product-offer mutations", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("passes Offer ID or PO Name search to the catalog list endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ payload: [] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await fetchProductOffers({ search: "1812" });

    expect(fetchMock.mock.calls[0][0]).toBe(
      "/api/catalog/product-offers?search=1812",
    );
  });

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

  it("loads immutable offer versions from the local version resource", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          payload: [{ version: 2, status: "Active", createdAt: "2025-02-01T00:00:00Z", snapshot: { name: "Offer" } }],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const versions = await fetchProductOfferVersions("offer-1");

    expect(versions[0].version).toBe(2);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/catalog/product-offers/offer-1/versions");
  });
});
