import {
  HIKING_AND_WILDERNESS_AREAS_CATEGORY_SLUG,
  PARK_FILTER_ORDER,
  TRAILS_AND_ROUTES_CATEGORY_SLUG,
} from "@/lib/park-type-filters";
import type { TripPlannerUiParkResult } from "@/lib/trip-planner";

export const tripPlannerParkTypes = ["all", "areas", ...PARK_FILTER_ORDER] as const;
export type TripPlannerParkTypeFilter = (typeof tripPlannerParkTypes)[number];

export const tripPlannerVisitStatuses = ["not-visited", "visited", "all"] as const;
export type TripPlannerVisitStatus = (typeof tripPlannerVisitStatuses)[number];

export const filterTripPlannerParks = (
  parks: TripPlannerUiParkResult[],
  type: TripPlannerParkTypeFilter,
  distanceKm: number,
) =>
  parks.filter((park) => {
    if (park.distanceKm > distanceKm) return false;

    switch (type) {
      case "all":
        return true;
      case "areas":
        return park.category.slug !== TRAILS_AND_ROUTES_CATEGORY_SLUG;
      case HIKING_AND_WILDERNESS_AREAS_CATEGORY_SLUG:
      case TRAILS_AND_ROUTES_CATEGORY_SLUG:
        return park.category.slug === type;
      default:
        return park.type.slug === type;
    }
  });

export const getTripPlannerVisitGroups = (parks: TripPlannerUiParkResult[]) => ({
  all: parks,
  visited: parks.filter((park) => park.visitedSummary.visited),
  "not-visited": parks.filter((park) => !park.visitedSummary.visited),
});
