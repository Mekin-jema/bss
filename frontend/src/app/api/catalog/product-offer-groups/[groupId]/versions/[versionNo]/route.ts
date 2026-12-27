import { proxyCatalogRequest } from "@/lib/catalog-proxy";

export const dynamic = "force-dynamic";

type RouteContext = Readonly<{
  params: Promise<{ groupId: string; versionNo: string }>;
}>;

export async function GET(request: Request, context: RouteContext) {
  const { groupId, versionNo } = await context.params;
  return proxyCatalogRequest(
    `/api/v1/catalog/product-offer-groups/${encodeURIComponent(groupId)}/versions/${encodeURIComponent(versionNo)}`,
    request,
  );
}
