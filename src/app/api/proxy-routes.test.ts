import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  TRIP_PLANNER_NEARBY_REQUEST_TIMEOUT_MS,
  TRIP_PLANNER_SEARCH_REQUEST_TIMEOUT_MS,
} from "@/lib/trip-planner-timeout";
import {
  GET as getHomeFeaturedPark,
  PATCH as patchHomeFeaturedPark,
} from "./admin/home-featured-park/route";

const { proxyBackendRequestMock } = vi.hoisted(() => ({
  proxyBackendRequestMock: vi.fn(async () => new Response(null, { status: 204 })),
}));

vi.mock("@/lib/backend-proxy", () => ({
  proxyBackendRequest: proxyBackendRequestMock,
}));

import { DELETE as deleteAdminUser, PATCH as patchAdminUser } from "./admin/admins/[id]/route";
import { GET as getAdminUsers } from "./admin/admins/route";
import { DELETE as deleteAdminDateRangeReviewShare } from "./admin/date-range-review/shares/[shareId]/route";
import { GET as getAdminDateRangeReviewShares } from "./admin/date-range-review/shares/route";
import {
  GET as getHomeFeaturedVisit,
  PATCH as patchHomeFeaturedVisit,
} from "./admin/home-featured-visit/route";
import { POST as postAdminInvitation } from "./admin/invitations/route";
import {
  GET as getParkFeaturedImage,
  PATCH as patchParkFeaturedImage,
} from "./admin/parks/[slug]/featured-image/route";
import { GET as getParkImageCandidates } from "./admin/parks/[slug]/images/route";
import { GET as getAreaTrailCandidates } from "./admin/parks/[slug]/trail-candidates/route";
import {
  DELETE as deleteAreaTrail,
  PUT as putAreaTrail,
} from "./admin/parks/[slug]/trails/[trailId]/route";
import { GET as getSingleParkVisibility } from "./admin/parks/[slug]/visibility/route";
import { GET as getAdminParkVisibility } from "./admin/parks/visibility/route";
import {
  DELETE as deleteDateRangeReviewPublish,
  POST as postDateRangeReviewPublish,
} from "./date-range-review/publish/route";
import { PATCH as patchParkRemoved } from "./parks/[slug]/removed/route";
import { PATCH as patchPark } from "./parks/[slug]/route";
import { POST as postParkVisit } from "./parks/[slug]/visits/route";
import { GET as getParks } from "./parks/route";
import { GET as getParkSearch } from "./parks/search/route";
import { GET as getCombinedSearch } from "./search/route";
import { POST as postTripPlannerNearby } from "./trip-planner/nearby/route";
import { POST as postTripPlannerSearch } from "./trip-planner/search/route";
import { POST as postTripPlannerSuggestions } from "./trip-planner/suggestions/route";
import {
  DELETE as deleteTripRouteWaypoint,
  PATCH as patchTripRouteWaypoint,
} from "./trip-route-waypoints/[id]/route";
import { DELETE as deleteTripStopImage } from "./trip-stops/[id]/images/[imageId]/route";
import { POST as postTripStopImageComplete } from "./trip-stops/[id]/images/complete/route";
import { PATCH as patchTripStopImageOrder } from "./trip-stops/[id]/images/reorder/route";
import { POST as postTripStopImage } from "./trip-stops/[id]/images/route";
import { POST as postTripStopImageUploadUrl } from "./trip-stops/[id]/images/upload-url/route";
import { DELETE as deleteTripStop, PATCH as patchTripStop } from "./trip-stops/[id]/route";
import { DELETE as deleteTrip, GET as getTrip, PATCH as patchTrip } from "./trips/[id]/route";
import { POST as postTripRouteWaypoint } from "./trips/[id]/route-waypoints/route";
import { POST as postTripStop } from "./trips/[id]/stops/route";
import { GET as getTripArchive } from "./trips/archive/route";
import { GET as getTrips, POST as postTrip } from "./trips/route";
import { DELETE as deleteVisitImage } from "./visits/[id]/images/[imageId]/route";
import { POST as postVisitImageComplete } from "./visits/[id]/images/complete/route";
import { PATCH as patchVisitImageOrder } from "./visits/[id]/images/reorder/route";
import { POST as postVisitImage } from "./visits/[id]/images/route";
import { POST as postVisitImageUploadUrl } from "./visits/[id]/images/upload-url/route";
import { DELETE as deleteVisit, PATCH as patchVisit } from "./visits/[id]/route";
import {
  DELETE as deleteYearReviewPublish,
  POST as postYearReviewPublish,
} from "./year-review/[year]/publish/route";

describe("api proxy routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("protects trail search and link changes, and forwards only supported search parameters", async () => {
    const request = new Request(
      "https://frontend.example/api/admin/parks/a/trail-candidates?q=polku&offset=25&limit=25&extra=x",
    );
    await getAreaTrailCandidates(request, { params: Promise.resolve({ slug: "a" }) });
    expect(proxyBackendRequestMock).toHaveBeenLastCalledWith(
      expect.any(Request),
      "/api/admin/parks/a/trail-candidates",
      { requireAdmin: true },
    );
    expect(proxyBackendRequestMock.mock.calls.at(-1)).toHaveProperty(
      "0.url",
      "https://frontend.example/api/admin/parks/a/trail-candidates?q=polku&offset=25&limit=25",
    );
    for (const [method, handler] of [
      ["PUT", putAreaTrail],
      ["DELETE", deleteAreaTrail],
    ] as const) {
      const mutation = new Request("https://frontend.example/api/admin/parks/a/trails/2", {
        method,
      });
      await handler(mutation, { params: Promise.resolve({ slug: "a", trailId: "2" }) });
      expect(proxyBackendRequestMock).toHaveBeenLastCalledWith(
        mutation,
        "/api/admin/parks/a/trails/2",
        { requireAdmin: true },
      );
    }
  });

  it("protects park cover reads and writes and sanitizes candidate pagination", async () => {
    const params = Promise.resolve({ slug: "pallas" });
    for (const [method, handler] of [
      ["GET", getParkFeaturedImage],
      ["PATCH", patchParkFeaturedImage],
    ] as const) {
      const request = new Request(
        "https://frontend.example/api/admin/parks/pallas/featured-image",
        { method },
      );
      await handler(request, { params });
      expect(proxyBackendRequestMock).toHaveBeenLastCalledWith(
        request,
        "/api/admin/parks/pallas/featured-image",
        { requireAdmin: true },
      );
    }
    await getParkImageCandidates(
      new Request(
        "https://frontend.example/api/admin/parks/pallas/images?offset=48&limit=48&unknown=secret",
      ),
      { params },
    );
    expect(proxyBackendRequestMock).toHaveBeenLastCalledWith(
      expect.any(Request),
      "/api/admin/parks/pallas/images",
      { requireAdmin: true },
    );
    expect(proxyBackendRequestMock.mock.calls.at(-1)).toHaveProperty(
      "0.url",
      "https://frontend.example/api/admin/parks/pallas/images?offset=48&limit=48",
    );
    await getParkImageCandidates(
      new Request("https://frontend.example/api/admin/parks/pallas/images"),
      { params },
    );
    expect(proxyBackendRequestMock.mock.calls.at(-1)).toHaveProperty(
      "0.url",
      "https://frontend.example/api/admin/parks/pallas/images?",
    );
  });

  it("protects both featured-visit selection proxy routes with admin access", async () => {
    for (const [method, handler] of [
      ["GET", getHomeFeaturedVisit],
      ["PATCH", patchHomeFeaturedVisit],
    ] as const) {
      const request = new Request("https://frontend.example/api/admin/home-featured-visit", {
        method,
      });
      await handler(request);
      expect(proxyBackendRequestMock).toHaveBeenLastCalledWith(
        request,
        "/api/admin/home-featured-visit",
        { requireAdmin: true },
      );
    }
  });
  it("protects both featured-park selection proxy routes with admin access", async () => {
    for (const [method, handler] of [
      ["GET", getHomeFeaturedPark],
      ["PATCH", patchHomeFeaturedPark],
    ] as const) {
      const request = new Request("https://frontend.example/api/admin/home-featured-park", {
        method,
      });
      await handler(request);
      expect(proxyBackendRequestMock).toHaveBeenLastCalledWith(
        request,
        "/api/admin/home-featured-park",
        { requireAdmin: true },
      );
    }
  });

  it("proxies park visibility updates", async () => {
    const request = new Request("https://frontend.example/api/parks/pallas/removed", {
      method: "PATCH",
    });

    await patchParkRemoved(request, { params: Promise.resolve({ slug: "pallas" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/parks/pallas/removed", {
      requireAdmin: true,
    });
  });

  it("proxies park detail updates", async () => {
    const request = new Request("https://frontend.example/api/parks/pallas", {
      method: "PATCH",
    });

    await patchPark(request, { params: Promise.resolve({ slug: "pallas" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/parks/pallas", {
      requireAdmin: true,
    });
  });

  it("proxies admin park visibility reads", async () => {
    const request = new Request("https://frontend.example/api/admin/parks/visibility");

    await getAdminParkVisibility(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/admin/parks/visibility", {
      requireAdmin: true,
    });
  });

  it("proxies a single park visibility read with admin access", async () => {
    const path = "/api/admin/parks/park%20slug/visibility";
    const request = new Request(`https://frontend.example${path}`);

    await getSingleParkVisibility(request, { params: Promise.resolve({ slug: "park slug" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, path, { requireAdmin: true });
  });

  it("proxies admin invitations", async () => {
    const request = new Request("https://frontend.example/api/admin/invitations", {
      method: "POST",
    });

    await postAdminInvitation(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/admin/invitations", {
      requireAdmin: true,
    });
  });

  it("proxies admin user listing", async () => {
    const request = new Request("https://frontend.example/api/admin/admins");

    await getAdminUsers(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/admin/admins", {
      requireAdmin: true,
    });
  });

  it("proxies admin user role updates", async () => {
    const request = new Request("https://frontend.example/api/admin/admins/7", {
      method: "PATCH",
    });

    await patchAdminUser(request, { params: Promise.resolve({ id: "7" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/admin/admins/7", {
      requireAdmin: true,
    });
  });

  it("proxies admin user removal", async () => {
    const request = new Request("https://frontend.example/api/admin/admins/7", {
      method: "DELETE",
    });

    await deleteAdminUser(request, { params: Promise.resolve({ id: "7" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/admin/admins/7", {
      requireAdmin: true,
    });
  });

  it("proxies admin date-range review share listing", async () => {
    const request = new Request("https://frontend.example/api/admin/date-range-review/shares");

    await getAdminDateRangeReviewShares(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      request,
      "/api/admin/date-range-review/shares",
      {
        requireAdmin: true,
      },
    );
  });

  it("proxies admin date-range review share deletion", async () => {
    const request = new Request(
      "https://frontend.example/api/admin/date-range-review/shares/93d27350-b7a4-48ba-a93f-16f38d44aa03",
      {
        method: "DELETE",
      },
    );

    await deleteAdminDateRangeReviewShare(request, {
      params: Promise.resolve({ shareId: "93d27350-b7a4-48ba-a93f-16f38d44aa03" }),
    });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      request,
      "/api/admin/date-range-review/shares/93d27350-b7a4-48ba-a93f-16f38d44aa03",
      {
        requireAdmin: true,
      },
    );
  });

  it("proxies public park listing reads", async () => {
    const request = new Request("https://frontend.example/api/parks");

    await getParks(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/parks");
  });

  it("proxies lightweight park search reads", async () => {
    const request = new Request("https://frontend.example/api/parks/search?type=national-park");

    await getParkSearch(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/parks/search");
  });

  it("proxies the combined public search index", async () => {
    const request = new Request("https://frontend.example/api/search");

    await getCombinedSearch(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/search");
  });

  it("proxies trip listing reads", async () => {
    const request = new Request("https://frontend.example/api/trips");

    await getTrips(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trips");
  });

  it("proxies trip archive reads with the browser query string", async () => {
    const request = new Request("https://frontend.example/api/trips/archive?limit=12&cursor=next");

    await getTripArchive(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trips/archive");
  });

  it("proxies trip creation", async () => {
    const request = new Request("https://frontend.example/api/trips", {
      method: "POST",
    });

    await postTrip(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trips", {
      requireAdmin: true,
    });
  });

  it("proxies year review publishing", async () => {
    const request = new Request("https://frontend.example/api/year-review/2024/publish", {
      method: "POST",
    });

    await postYearReviewPublish(request, { params: Promise.resolve({ year: "2024" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/year-review/2024/publish", {
      requireAdmin: true,
    });
  });

  it("proxies date-range review publishing", async () => {
    const request = new Request("https://frontend.example/api/date-range-review/publish", {
      body: JSON.stringify({
        endDate: "2026-07-28",
        name: "Kesaloma 2026",
        startDate: "2026-06-14",
      }),
      method: "POST",
    });

    await postDateRangeReviewPublish(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      request,
      "/api/date-range-review/publish",
      {
        requireAdmin: true,
      },
    );
  });

  it("proxies date-range review unpublishing", async () => {
    const request = new Request(
      "https://frontend.example/api/date-range-review/publish?name=Kesaloma%202026",
      {
        method: "DELETE",
      },
    );

    await deleteDateRangeReviewPublish(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      request,
      "/api/date-range-review/publish",
      {
        requireAdmin: true,
      },
    );
  });

  it("proxies year review unpublishing", async () => {
    const request = new Request("https://frontend.example/api/year-review/2024/publish", {
      method: "DELETE",
    });

    await deleteYearReviewPublish(request, { params: Promise.resolve({ year: "2024" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/year-review/2024/publish", {
      requireAdmin: true,
    });
  });

  it("proxies trip updates", async () => {
    const request = new Request("https://frontend.example/api/trips/7", {
      method: "PATCH",
    });

    await patchTrip(request, { params: Promise.resolve({ id: "7" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trips/7", {
      requireAdmin: true,
    });
  });

  it("proxies trip detail reads", async () => {
    const request = new Request("https://frontend.example/api/trips/7");

    await getTrip(request, { params: Promise.resolve({ id: "7" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trips/7", {
      requireAdmin: true,
    });
  });

  it("proxies trip deletion", async () => {
    const request = new Request("https://frontend.example/api/trips/7", {
      method: "DELETE",
    });

    await deleteTrip(request, { params: Promise.resolve({ id: "7" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trips/7", {
      requireAdmin: true,
    });
  });

  it("proxies trip stop creation", async () => {
    const request = new Request("https://frontend.example/api/trips/7/stops", {
      method: "POST",
    });

    await postTripStop(request, { params: Promise.resolve({ id: "7" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trips/7/stops", {
      requireAdmin: true,
    });
  });

  it("proxies route waypoint creation", async () => {
    const request = new Request("https://frontend.example/api/trips/7/route-waypoints", {
      method: "POST",
    });

    await postTripRouteWaypoint(request, { params: Promise.resolve({ id: "7" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trips/7/route-waypoints", {
      requireAdmin: true,
    });
  });

  it("proxies route waypoint updates and deletion", async () => {
    const patchRequest = new Request("https://frontend.example/api/trip-route-waypoints/11", {
      method: "PATCH",
    });
    await patchTripRouteWaypoint(patchRequest, { params: Promise.resolve({ id: "11" }) });
    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      patchRequest,
      "/api/trip-route-waypoints/11",
      { requireAdmin: true },
    );

    const deleteRequest = new Request("https://frontend.example/api/trip-route-waypoints/11", {
      method: "DELETE",
    });
    await deleteTripRouteWaypoint(deleteRequest, { params: Promise.resolve({ id: "11" }) });
    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      deleteRequest,
      "/api/trip-route-waypoints/11",
      { requireAdmin: true },
    );
  });

  it("proxies trip stop updates", async () => {
    const request = new Request("https://frontend.example/api/trip-stops/11", {
      method: "PATCH",
    });

    await patchTripStop(request, { params: Promise.resolve({ id: "11" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trip-stops/11", {
      requireAdmin: true,
    });
  });

  it("proxies trip stop deletion", async () => {
    const request = new Request("https://frontend.example/api/trip-stops/11", {
      method: "DELETE",
    });

    await deleteTripStop(request, { params: Promise.resolve({ id: "11" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trip-stops/11", {
      requireAdmin: true,
    });
  });

  it("proxies trip stop image uploads", async () => {
    const request = new Request("https://frontend.example/api/trip-stops/11/images", {
      method: "POST",
    });

    await postTripStopImage(request, { params: Promise.resolve({ id: "11" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trip-stops/11/images", {
      requireAdmin: true,
    });
  });

  it("proxies trip stop image upload-url requests", async () => {
    const request = new Request("https://frontend.example/api/trip-stops/11/images/upload-url", {
      method: "POST",
    });

    await postTripStopImageUploadUrl(request, { params: Promise.resolve({ id: "11" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      request,
      "/api/trip-stops/11/images/upload-url",
      { requireAdmin: true },
    );
  });

  it("proxies trip stop image completion requests", async () => {
    const request = new Request("https://frontend.example/api/trip-stops/11/images/complete", {
      method: "POST",
    });

    await postTripStopImageComplete(request, { params: Promise.resolve({ id: "11" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      request,
      "/api/trip-stops/11/images/complete",
      { requireAdmin: true },
    );
  });

  it("proxies trip stop image deletion", async () => {
    const request = new Request("https://frontend.example/api/trip-stops/11/images/5", {
      method: "DELETE",
    });

    await deleteTripStopImage(request, {
      params: Promise.resolve({ id: "11", imageId: "5" }),
    });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trip-stops/11/images/5", {
      requireAdmin: true,
    });
  });

  it("proxies trip stop image reorder", async () => {
    const request = new Request("https://frontend.example/api/trip-stops/11/images/reorder", {
      method: "PATCH",
    });

    await patchTripStopImageOrder(request, { params: Promise.resolve({ id: "11" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      request,
      "/api/trip-stops/11/images/reorder",
      { requireAdmin: true },
    );
  });

  it("proxies trip planner search requests", async () => {
    const request = new Request("https://frontend.example/api/trip-planner/search", {
      method: "POST",
    });

    await postTripPlannerSearch(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trip-planner/search", {
      includeTripPlannerBudget: true,
      timeoutMs: TRIP_PLANNER_SEARCH_REQUEST_TIMEOUT_MS,
    });
  });

  it("proxies trip planner nearby requests", async () => {
    const request = new Request("https://frontend.example/api/trip-planner/nearby", {
      method: "POST",
    });

    await postTripPlannerNearby(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trip-planner/nearby", {
      includeTripPlannerBudget: true,
      timeoutMs: TRIP_PLANNER_NEARBY_REQUEST_TIMEOUT_MS,
    });
  });

  it("proxies trip planner suggestion requests", async () => {
    const request = new Request("https://frontend.example/api/trip-planner/suggestions", {
      method: "POST",
    });

    await postTripPlannerSuggestions(request);

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/trip-planner/suggestions", {
      includeTripPlannerBudget: true,
    });
  });

  it("proxies visit creation for a park", async () => {
    const request = new Request("https://frontend.example/api/parks/pallas/visits", {
      method: "POST",
    });

    await postParkVisit(request, { params: Promise.resolve({ slug: "pallas" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/parks/pallas/visits", {
      requireAdmin: true,
    });
  });

  it("proxies visit updates", async () => {
    const request = new Request("https://frontend.example/api/visits/123", {
      method: "PATCH",
    });

    await patchVisit(request, { params: Promise.resolve({ id: "123" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/visits/123", {
      requireAdmin: true,
    });
  });

  it("proxies visit deletion", async () => {
    const request = new Request("https://frontend.example/api/visits/123", {
      method: "DELETE",
    });

    await deleteVisit(request, { params: Promise.resolve({ id: "123" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/visits/123", {
      requireAdmin: true,
    });
  });

  it("proxies visit image uploads", async () => {
    const request = new Request("https://frontend.example/api/visits/123/images", {
      method: "POST",
    });

    await postVisitImage(request, { params: Promise.resolve({ id: "123" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/visits/123/images", {
      requireAdmin: true,
    });
  });

  it("proxies visit image upload-url requests", async () => {
    const request = new Request("https://frontend.example/api/visits/123/images/upload-url", {
      method: "POST",
    });

    await postVisitImageUploadUrl(request, { params: Promise.resolve({ id: "123" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      request,
      "/api/visits/123/images/upload-url",
      { requireAdmin: true },
    );
  });

  it("proxies visit image completion requests", async () => {
    const request = new Request("https://frontend.example/api/visits/123/images/complete", {
      method: "POST",
    });

    await postVisitImageComplete(request, { params: Promise.resolve({ id: "123" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      request,
      "/api/visits/123/images/complete",
      { requireAdmin: true },
    );
  });

  it("proxies visit image deletion", async () => {
    const request = new Request("https://frontend.example/api/visits/123/images/5", {
      method: "DELETE",
    });

    await deleteVisitImage(request, {
      params: Promise.resolve({ id: "123", imageId: "5" }),
    });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(request, "/api/visits/123/images/5", {
      requireAdmin: true,
    });
  });

  it("proxies visit image reorder", async () => {
    const request = new Request("https://frontend.example/api/visits/123/images/reorder", {
      method: "PATCH",
    });

    await patchVisitImageOrder(request, { params: Promise.resolve({ id: "123" }) });

    expect(proxyBackendRequestMock).toHaveBeenCalledWith(
      request,
      "/api/visits/123/images/reorder",
      { requireAdmin: true },
    );
  });
});
