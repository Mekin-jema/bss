import { proxyCatalogRequest } from "@/lib/catalog-proxy";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return proxyCatalogRequest("/api/v1/catalog/product-offer-prices", request);
}

export async function POST(request: Request) {
  return proxyCatalogRequest("/api/v1/catalog/product-offer-prices", request);
}
