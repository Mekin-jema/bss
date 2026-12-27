import { proxyCatalogRequest } from "@/lib/catalog-proxy";

export const dynamic = "force-dynamic";

type RouteContext = Readonly<{ params: Promise<{ offerId: string }> }>;

async function forward(request: Request, context: RouteContext) {
  const { offerId } = await context.params;
  return proxyCatalogRequest(
    `/api/v1/catalog/product-offers/${encodeURIComponent(offerId)}`,
    request,
  );
}

export async function GET(request: Request, context: RouteContext) {
  return forward(request, context);
}

export async function PATCH(request: Request, context: RouteContext) {
  return forward(request, context);
}

export async function PUT(request: Request, context: RouteContext) {
  return forward(request, context);
}

export async function DELETE(request: Request, context: RouteContext) {
  return forward(request, context);
}
