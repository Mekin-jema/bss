"use client";

import { useQuery } from "@tanstack/react-query";
import {
  fetchProductOfferVersions,
  fetchProductOffers,
  type CatalogFilters,
} from "@/lib/catalog-api";

export function useProductOffers(filters: CatalogFilters) {
  return useQuery({
    queryKey: ["catalog", "product-offers", filters],
    queryFn: () => fetchProductOffers(filters),
    staleTime: 30_000,
  });
}

export function useProductOfferVersions(offerId: string | null) {
  return useQuery({
    queryKey: ["catalog", "product-offers", offerId, "versions"],
    queryFn: () => fetchProductOfferVersions(offerId ?? ""),
    enabled: Boolean(offerId),
    staleTime: 30_000,
  });
}
