import { getTranslations } from "next-intl/server";
import { PublicVisitsTimeline } from "@/components/visits/public-visits-timeline";
import { fetchMapSummary } from "@/lib/frontend-summaries";
import { buildPageMetadata } from "@/lib/page-metadata";
import type { FilterableMapPark } from "@/lib/parks";
import {
  buildPublicVisitsMapModel,
  buildPublicVisitsTimelineModel,
  buildVisitedMagnetParksModel,
  type FrontendTimelineVisit,
  fetchVisitsTimeline,
  type PublicVisitsView,
  parsePublicVisitFilterParam,
} from "@/lib/public-visits";
import { publicVisitsRoutes } from "@/lib/routes";

export interface PublicVisitsFilters {
  month?: string | string[];
  year?: string | string[];
}

export const buildPublicVisitsMetadata = async (view: PublicVisitsView) => {
  const [t, metadataT] = await Promise.all([
    getTranslations("visits"),
    getTranslations("metadata"),
  ]);

  const title = view === "timeline" ? t("title") : t(`views.${view}`);
  return buildPageMetadata(title, metadataT("title"), {
    pagePath: publicVisitsRoutes[view],
    description: metadataT("visitsDescription"),
  });
};

export const renderPublicVisitsPage = async (
  view: PublicVisitsView,
  { month, year }: PublicVisitsFilters,
) => {
  const t = await getTranslations("errors.generic");
  let visits: FrontendTimelineVisit[] = [];
  let mapParks: FilterableMapPark[] = [];
  let error: string | null = null;

  try {
    if (view === "map" || view === "parks") {
      const [timelineResponse, mapSummary] = await Promise.all([
        fetchVisitsTimeline(),
        fetchMapSummary(),
      ]);
      visits = timelineResponse.visits;
      mapParks = mapSummary.parks;
    } else {
      const response = await fetchVisitsTimeline();
      visits = response.visits;
    }
  } catch (failure) {
    error = failure instanceof Error ? failure.message : t("unknownError");
  }

  // Build the timeline model server-side so the client bundle receives only the
  // filtered sections and filter metadata, not the full visit history.
  const model = buildPublicVisitsTimelineModel(visits, {
    selectedYear: parsePublicVisitFilterParam(year),
    selectedMonth: view === "map" ? null : parsePublicVisitFilterParam(month),
  });
  const mapMarkers =
    view === "map"
      ? buildPublicVisitsMapModel(visits, mapParks, {
          selectedYear: model.selectedYear,
          selectedMonth: null,
        })
      : [];
  const magnetParksModel =
    view === "parks" ? buildVisitedMagnetParksModel(visits, mapParks) : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PublicVisitsTimeline
        availableYears={model.availableYears}
        filteredCount={model.filteredVisits.length}
        monthOptions={model.monthOptions}
        sections={model.sections}
        selectedMonth={model.selectedMonth}
        selectedYear={model.selectedYear}
        totalCount={visits.length}
        view={view}
        mapMarkers={mapMarkers}
        magnetParksModel={magnetParksModel}
        error={error}
      />
    </div>
  );
};
