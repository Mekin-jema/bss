import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createProductOfferGroup,
  fetchProductOfferGroupVersion,
  fetchProductOfferGroups,
} from "./product-offer-groups";

const group = {
  id: "group-1",
  name: "AirFiber BIA",
  productFamily: "Fixed Data",
  poSubGroup: "Subgroup1",
  displayOnChannel: "CRM",
  customerType: "Enterprise",
  description: "AirFiber bundle",
  isBundleOffer: true,
  startDate: "2026-01-01",
  endDate: null,
  versionChangeNote: "Initial",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

describe("product offer group API", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("requests groups using the selected date range", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ payload: [group] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchProductOfferGroups({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });

    expect(fetchMock.mock.calls[0][0]).toBe(
      "/api/catalog/product-offer-groups?startDate=2026-01-01&endDate=2026-01-31",
    );
    expect(result[0].name).toBe("AirFiber BIA");
  });

  it("sends the complete group form fields when creating a group", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ payload: group }), { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createProductOfferGroup({
      name: group.name,
      productFamily: group.productFamily,
      poSubGroup: group.poSubGroup,
      displayOnChannel: group.displayOnChannel,
      customerType: group.customerType,
      description: group.description,
      isBundleOffer: group.isBundleOffer,
      startDate: group.startDate,
      versionChangeNote: group.versionChangeNote,
    });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toMatchObject({
      productFamily: "Fixed Data",
      isBundleOffer: true,
      startDate: "2026-01-01",
      versionChangeNote: "Initial",
    });
  });

  it("loads an individual version snapshot for the View action", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ payload: { name: "AirFiber BIA", versionNo: 1 } }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const snapshot = await fetchProductOfferGroupVersion("group-1", 1);

    expect(fetchMock.mock.calls[0][0]).toBe(
      "/api/catalog/product-offer-groups/group-1/versions/1",
    );
    expect(snapshot.name).toBe("AirFiber BIA");
  });
});
