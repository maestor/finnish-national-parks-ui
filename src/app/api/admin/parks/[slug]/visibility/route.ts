import { proxyBackendRequest } from "@/lib/backend-proxy";

export const GET = async (request: Request, { params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = await params;
  return proxyBackendRequest(request, `/api/admin/parks/${encodeURIComponent(slug)}/visibility`, {
    requireAdmin: true,
  });
};
