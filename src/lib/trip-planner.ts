import { ApiError, apiFetch } from "./api";
import type { paths } from "./api-types";
import {
  TRIP_PLANNER_NEARBY_REQUEST_TIMEOUT_MS,
  TRIP_PLANNER_SEARCH_REQUEST_TIMEOUT_MS,
} from "./trip-planner-timeout";

export type TripPlannerSuggestionsRequest = NonNullable<
  paths["/api/trip-planner/suggestions"]["post"]["requestBody"]
>["content"]["application/json"];

export type TripPlannerSuggestionsResponse =
  paths["/api/trip-planner/suggestions"]["post"]["responses"][200]["content"]["application/json"];

export type TripPlannerSearchRequest = NonNullable<
  paths["/api/trip-planner/search"]["post"]["requestBody"]
>["content"]["application/json"];

export type TripPlannerSearchResponse =
  paths["/api/trip-planner/search"]["post"]["responses"][200]["content"]["application/json"];

export type TripPlannerNearbyRequest = NonNullable<
  paths["/api/trip-planner/nearby"]["post"]["requestBody"]
>["content"]["application/json"];

export type TripPlannerNearbyResponse =
  paths["/api/trip-planner/nearby"]["post"]["responses"][200]["content"]["application/json"];

export type TripPlannerSearchParkResult = TripPlannerSearchResponse["parks"][number];
export type TripPlannerNearbyParkResult = TripPlannerNearbyResponse["parks"][number];
export type TripPlannerRouteResult = TripPlannerSearchResponse["route"];
export type TripPlannerResolvedLocation = TripPlannerSearchResponse["origin"];
export type TripPlannerSearchAreaResult = TripPlannerNearbyResponse["searchArea"];
export type TripPlannerSuggestion = TripPlannerSuggestionsResponse["suggestions"][number];
export type TripPlannerUiParkResult = Pick<
  TripPlannerSearchParkResult,
  "address" | "boundingBox" | "displayTypeName" | "markerPoint" | "name" | "slug"
> & {
  category: Pick<TripPlannerSearchParkResult["category"], "slug">;
  type: Pick<TripPlannerSearchParkResult["type"], "name" | "slug">;
  visitedSummary: Pick<TripPlannerSearchParkResult["visitedSummary"], "visited" | "visitCount">;
  distanceKm: number;
};
export type TripPlannerUiResult =
  | {
      defaultDistanceKm: number;
      destination: TripPlannerResolvedLocation;
      maxDistanceKm: number;
      mode: "route";
      origin: TripPlannerResolvedLocation;
      parks: TripPlannerUiParkResult[];
      route: TripPlannerRouteResult;
      searchArea: null;
    }
  | {
      defaultDistanceKm: number;
      destination: null;
      maxDistanceKm: number;
      mode: "nearby";
      origin: TripPlannerResolvedLocation;
      parks: TripPlannerUiParkResult[];
      route: null;
      searchArea: TripPlannerSearchAreaResult;
    };

export const fetchTripPlannerSuggestions = async (
  request: TripPlannerSuggestionsRequest,
  signal?: AbortSignal,
): Promise<TripPlannerSuggestionsResponse> =>
  apiFetch<TripPlannerSuggestionsResponse>("/api/trip-planner/suggestions", {
    method: "POST",
    body: JSON.stringify(request),
    signal,
  });

export const isTripPlannerRateLimitError = (error: unknown) =>
  error instanceof ApiError && error.status === 429;

export const searchTripPlanner = async (
  request: Omit<TripPlannerSearchRequest, "mode">,
): Promise<TripPlannerSearchResponse> =>
  apiFetch<TripPlannerSearchResponse>("/api/trip-planner/search", {
    method: "POST",
    body: JSON.stringify({
      ...request,
      mode: "drive",
    } satisfies TripPlannerSearchRequest),
    signal: AbortSignal.timeout(TRIP_PLANNER_SEARCH_REQUEST_TIMEOUT_MS),
  });

export const searchTripPlannerNearby = async (
  request: TripPlannerNearbyRequest,
): Promise<TripPlannerNearbyResponse> =>
  apiFetch<TripPlannerNearbyResponse>("/api/trip-planner/nearby", {
    method: "POST",
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(TRIP_PLANNER_NEARBY_REQUEST_TIMEOUT_MS),
  });

const toUiParkResult = (
  park: TripPlannerSearchParkResult | TripPlannerNearbyParkResult,
): TripPlannerUiParkResult => ({
  address: park.address,
  boundingBox: park.boundingBox,
  category: { slug: park.category.slug },
  displayTypeName: park.displayTypeName,
  distanceKm: "distanceFromRouteKm" in park ? park.distanceFromRouteKm : park.distanceFromOriginKm,
  markerPoint: park.markerPoint,
  name: park.name,
  slug: park.slug,
  type: { name: park.type.name, slug: park.type.slug },
  visitedSummary: {
    visited: park.visitedSummary.visited,
    visitCount: park.visitedSummary.visitCount,
  },
});

export const normalizeTripPlannerSearchResponse = (
  response: TripPlannerSearchResponse,
): TripPlannerUiResult => ({
  defaultDistanceKm: response.defaultDistanceKm,
  destination: response.destination,
  maxDistanceKm: response.maxDistanceKm,
  mode: "route",
  origin: response.origin,
  parks: response.parks.map(toUiParkResult),
  route: response.route,
  searchArea: null,
});

export const normalizeTripPlannerNearbyResponse = (
  response: TripPlannerNearbyResponse,
): TripPlannerUiResult => ({
  defaultDistanceKm: response.defaultDistanceKm,
  destination: null,
  maxDistanceKm: response.maxDistanceKm,
  mode: "nearby",
  origin: response.origin,
  parks: response.parks.map(toUiParkResult),
  route: null,
  searchArea: response.searchArea,
});
