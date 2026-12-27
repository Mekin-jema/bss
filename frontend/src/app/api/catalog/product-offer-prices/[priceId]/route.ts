import { proxyCatalogRequest } from "@/lib/catalog-proxy";

export const dynamic = "force-dynamic";

type RouteContext = Readonly<{ params: Promise<{ priceId: string }> }>;

async function forward(request: Request, context: RouteContext) {
  const { priceId } = await context.params;
  return proxyCatalogRequest(
    `/api/v1/catalog/product-offer-prices/${encodeURIComponent(priceId)}`,
    request,
  );
}

export async function PATCH(request: Request, context: RouteContext) {
  return forward(request, context);
}

export async function DELETE(request: Request, context: RouteContext) {
  return forward(request, context);
}
