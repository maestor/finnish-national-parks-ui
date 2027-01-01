import { proxyBackendRequest } from "@/lib/backend-proxy";
export const POST = async (request: Request) => {
  const response =
    new URL(request.url).search || request.body
      ? new Response(null, { status: 400 })
      : await proxyBackendRequest(request, "/api/admin/performance", { requireAdmin: true }).catch(
          () => new Response(null, { status: 503 }),
        );
  response.headers.set("Cache-Control", "private, no-store");
  return response;
};
