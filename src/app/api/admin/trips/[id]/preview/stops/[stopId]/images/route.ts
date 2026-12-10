import { proxyBackendRequest } from "@/lib/backend-proxy";

interface RouteContext {
  params: Promise<{ id: string; stopId: string }>;
}

export const GET = async (request: Request, { params }: RouteContext) => {
  const { id, stopId } = await params;
  return proxyBackendRequest(request, `/api/admin/trips/${id}/preview/stops/${stopId}/images`, {
    requireAdmin: true,
  });
};
