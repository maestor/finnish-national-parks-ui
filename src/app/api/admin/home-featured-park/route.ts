import { proxyBackendRequest } from "@/lib/backend-proxy";

const proxyFeaturedPark = async (request: Request) =>
  proxyBackendRequest(request, "/api/admin/home-featured-park", { requireAdmin: true });

export { proxyFeaturedPark as GET, proxyFeaturedPark as PATCH };
