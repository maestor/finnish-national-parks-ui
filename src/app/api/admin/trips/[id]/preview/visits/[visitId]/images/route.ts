import { proxyBackendRequest } from "@/lib/backend-proxy";

interface RouteContext {
  params: Promise<{ id: string; visitId: string }>;
}

export const GET = async (request: Request, { params }: RouteContext) => {
  const { id, visitId } = await params;
  return proxyBackendRequest(request, `/api/admin/trips/${id}/preview/visits/${visitId}/images`, {
    requireAdmin: true,
  });
};
