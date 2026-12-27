const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8000";

export async function proxyCatalogRequest(path: string, request: Request): Promise<Response> {
  try {
    const headers = new Headers({ Accept: "application/json" });
    const contentType = request.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);
    const response = await fetch(new URL(`${path}${new URL(request.url).search}`, backendUrl), {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.text(),
      cache: "no-store",
    });
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { error: { code: "BACKEND_UNAVAILABLE", message: "The catalog service is unavailable." } },
      { status: 502 },
    );
  }
}
