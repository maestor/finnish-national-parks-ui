import { proxyBackendRequest } from "@/lib/backend-proxy";

const proxyFeaturedVisit = async (request: Request) =>
  proxyBackendRequest(request, "/api/admin/home-featured-visit", { requireAdmin: true });

export { proxyFeaturedVisit as GET, proxyFeaturedVisit as PATCH };
