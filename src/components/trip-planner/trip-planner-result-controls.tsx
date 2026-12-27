import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import {
  HIKING_AND_WILDERNESS_AREAS_CATEGORY_SLUG,
  PARK_TYPE_FILTER_LABEL_KEYS,
  TRAILS_AND_ROUTES_CATEGORY_SLUG,
} from "@/lib/park-type-filters";
import type { TripPlannerUiResult } from "@/lib/trip-planner";
import {
  getTripPlannerVisitGroups,
  type TripPlannerParkTypeFilter,
  type TripPlannerVisitStatus,
  tripPlannerVisitStatuses,
} from "./trip-planner-filters";
import type { TripPlannerSnapshot } from "./trip-planner-session";

const INLINE_SLIDER_CLASS_NAME =
  "relative -top-1 h-2 w-full cursor-pointer appearance-none rounded-full bg-progress-track accent-primary";
const FILTER_GROUP_CLASS_NAME = "flex min-w-0 flex-col gap-1";
const MIN_DISTANCE_FILTER_KM = 1;
const DISTANCE_FILTER_ID = "trip-planner-distance-filter";
const MOBILE_RESULTS_FILTER_MEDIA_QUERY = "(max-width: 767px)";

const useMediaQuery = (query: string) => {
  const [matches, setMatches] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.(query)?.matches === true,
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mediaQueryList = window.matchMedia(query);
    const updateMatches = () => setMatches(mediaQueryList.matches);

    updateMatches();
    mediaQueryList.addEventListener("change", updateMatches);

    return () => {
      mediaQueryList.removeEventListener("change", updateMatches);
    };
  }, [query]);

  return matches;
};

const TripPlannerEmptyResult = ({
  result,
  visitStatus,
  matchingGroups,
  filtersHidePlaces,
  secondaryFiltersChanged,
  onEditSearch,
  onAdjustDistance,
  onClearFilters,
  onChangeVisitStatus,
}: {
  result: TripPlannerUiResult;
  visitStatus: TripPlannerVisitStatus;
  matchingGroups: ReturnType<typeof getTripPlannerVisitGroups>;
  filtersHidePlaces: boolean;
  secondaryFiltersChanged: boolean;
  onEditSearch: () => void;
  onAdjustDistance: () => void;
  onClearFilters: () => void;
  onChangeVisitStatus: (status: TripPlannerVisitStatus) => void;
}) => {
  const t = useTranslations("tripPlanner");
  const originalCount = result.parks.length;
  let explanation: string;
  let action: string;
  let onAction: () => void;
  let matchingCount: number | undefined;

  if (originalCount === 0) {
    explanation = t(result.mode === "route" ? "noResults" : "noResultsNearby", {
      distance: result.mode === "route" ? result.maxDistanceKm : result.searchArea.maxDistanceKm,
    });
    action = t("expandSearch");
    onAction = onEditSearch;
  } else if (filtersHidePlaces) {
    explanation = t("empty.filteredOut");
    action = t(secondaryFiltersChanged ? "filters.clear" : "filters.adjustDistance");
    onAction = secondaryFiltersChanged ? onClearFilters : onAdjustDistance;
  } else {
    const otherStatus = visitStatus === "visited" ? "not-visited" : "visited";
    matchingCount = matchingGroups[otherStatus].length;
    explanation =
      otherStatus === "visited"
        ? t("empty.allVisited", { count: originalCount })
        : t("empty.noneVisited");
    action = t(otherStatus === "visited" ? "empty.showVisited" : "empty.showNotVisited", {
      count: matchingCount,
    });
    onAction = () => onChangeVisitStatus(otherStatus);
  }

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-border bg-control px-4 py-4">
      <p className="text-sm text-muted-foreground">{explanation}</p>
      {matchingCount !== undefined && matchingCount !== originalCount && (
        <p className="text-sm text-muted-foreground">
          {t("empty.matchingFilters", { count: matchingCount })}
        </p>
      )}
      <Button className="min-h-11 rounded-xl" type="button" variant="outline" onClick={onAction}>
        {action}
      </Button>
    </div>
  );
};

const visitStatusLabels = {
  "not-visited": "filters.notVisitedCount",
  visited: "filters.visitedCount",
  all: "filters.allCount",
} as const;

export const TripPlannerResultControls = ({
  heading,
  summary,
  snapshot,
  visitGroups,
  showEmptyResult,
  onEditSearch,
  onChange: updateSnapshot,
}: {
  heading: ReactNode;
  summary: ReactNode;
  snapshot: TripPlannerSnapshot;
  visitGroups: ReturnType<typeof getTripPlannerVisitGroups>;
  showEmptyResult: boolean;
  onEditSearch: () => void;
  onChange: (changes: Partial<TripPlannerSnapshot>) => void;
}) => {
  const t = useTranslations("tripPlanner");
  const homeFilterT = useTranslations("home.filters");
  const resultsFiltersId = useId();
  const visitStatusId = `${resultsFiltersId}-status`;
  const isMobileResultsLayout = useMediaQuery(MOBILE_RESULTS_FILTER_MEDIA_QUERY);
  const focusDistanceAfterOpening = useRef(false);
  const distanceInputRef = useRef<HTMLInputElement>(null);
  const {
    result,
    visitStatus: activeVisitStatus,
    parkType: activeParkFilter,
    distanceKm: activeDistanceKm,
    view: activeView,
    filtersExpanded: areFiltersOpen,
  } = snapshot;
  const totalParkCount = result.parks.length;
  const secondaryFiltersChanged =
    activeParkFilter !== "all" || activeDistanceKm !== result.defaultDistanceKm;

  useLayoutEffect(() => {
    if (areFiltersOpen && focusDistanceAfterOpening.current) {
      focusDistanceAfterOpening.current = false;
      distanceInputRef.current?.focus();
    }
  }, [areFiltersOpen]);
  const emptyFiltersHidePlaces =
    showEmptyResult &&
    totalParkCount > 0 &&
    (visitGroups.all.length === 0 ||
      getTripPlannerVisitGroups(result.parks)[activeVisitStatus].length > 0);

  const parkTypeOptions = [
    { id: "all", label: homeFilterT("all") },
    { id: "areas", label: homeFilterT("areas") },
    { id: "national-park", label: homeFilterT(PARK_TYPE_FILTER_LABEL_KEYS["national-park"]) },
    {
      id: HIKING_AND_WILDERNESS_AREAS_CATEGORY_SLUG,
      label: homeFilterT("hikingAndWildernessAreas"),
    },
    {
      id: "nature-reserve-area",
      label: homeFilterT(PARK_TYPE_FILTER_LABEL_KEYS["nature-reserve-area"]),
    },
    {
      id: "outdoor-recreation-area",
      label: homeFilterT(PARK_TYPE_FILTER_LABEL_KEYS["outdoor-recreation-area"]),
    },
    {
      id: "cultural-history-area",
      label: homeFilterT(PARK_TYPE_FILTER_LABEL_KEYS["cultural-history-area"]),
    },
    { id: TRAILS_AND_ROUTES_CATEGORY_SLUG, label: homeFilterT("natureTrails") },
  ] satisfies Array<{ id: TripPlannerParkTypeFilter; label: string }>;

  const changeVisitStatus = (visitStatus: TripPlannerVisitStatus) =>
    updateSnapshot({ visitStatus });
  const clearSecondaryFilters = () => {
    updateSnapshot({ parkType: "all", distanceKm: result.defaultDistanceKm });
    const target =
      isMobileResultsLayout && !areFiltersOpen
        ? document.getElementById(`${resultsFiltersId}-toggle`)
        : document.getElementById("trip-planner-park-filter");
    target?.focus({ preventScroll: true });
  };

  const adjustDistance = () => {
    if (isMobileResultsLayout && !areFiltersOpen) {
      focusDistanceAfterOpening.current = true;
      updateSnapshot({ filtersExpanded: true });
    } else {
      distanceInputRef.current?.focus();
    }
  };

  return (
    <>
      <div className="flex min-h-10 items-center justify-between gap-2">
        {heading}
        {totalParkCount > 0 && isMobileResultsLayout && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className={cn("shrink-0 rounded-xl", areFiltersOpen && "theme-memory")}
            id={`${resultsFiltersId}-toggle`}
            aria-label={t("filters.title")}
            title={t("filters.title")}
            aria-controls={resultsFiltersId}
            aria-expanded={areFiltersOpen}
            onClick={() => updateSnapshot({ filtersExpanded: !areFiltersOpen })}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {summary}
        <fieldset className="inline-flex min-w-0 rounded-[1.1rem] border border-border bg-control p-1 shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.4)] backdrop-blur-sm dark:shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.06)]">
          <legend className="sr-only">{t("viewTabs.ariaLabel")}</legend>
          {(["map", "list"] as const).map((view) => (
            <button
              key={view}
              type="button"
              aria-pressed={activeView === view}
              className={cn(
                "rounded-xl px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                activeView === view
                  ? "theme-memory text-foreground shadow-[0_8px_18px_rgba(var(--shadow-rgb),0.16)]"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
              onClick={() => {
                if (activeView !== view) updateSnapshot({ view, anchor: null });
              }}
            >
              {t(`viewTabs.${view}`)}
            </button>
          ))}
        </fieldset>
      </div>

      {totalParkCount > 0 && (
        <div id={resultsFiltersId} hidden={isMobileResultsLayout && !areFiltersOpen}>
          <fieldset className="grid min-w-0 items-end gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto]">
            <legend className="sr-only">{t("filters.title")}</legend>
            <div className={FILTER_GROUP_CLASS_NAME}>
              <Label htmlFor="trip-planner-park-filter">{t("filters.parkTypeLabel")}</Label>
              <Select
                id="trip-planner-park-filter"
                className="rounded-lg"
                value={activeParkFilter}
                onChange={(event) => {
                  const option = parkTypeOptions.find(({ id }) => id === event.target.value);
                  if (option) updateSnapshot({ parkType: option.id });
                }}
              >
                {parkTypeOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className={FILTER_GROUP_CLASS_NAME}>
              <Label htmlFor={visitStatusId}>{t("filters.visitStatusLabel")}</Label>
              <Select
                id={visitStatusId}
                className="rounded-lg"
                value={activeVisitStatus}
                onChange={(event) => {
                  const status = tripPlannerVisitStatuses.find(
                    (value) => value === event.target.value,
                  );
                  if (status) changeVisitStatus(status);
                }}
              >
                {tripPlannerVisitStatuses.map((status) => (
                  <option key={status} value={status}>
                    {t(visitStatusLabels[status], { count: visitGroups[status].length })}
                  </option>
                ))}
              </Select>
            </div>
            <div className={FILTER_GROUP_CLASS_NAME}>
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={DISTANCE_FILTER_ID}>
                  {t(
                    result.mode === "route"
                      ? "filters.distanceLabel"
                      : "filters.distanceFromOriginLabel",
                  )}
                </Label>
                <span className="shrink-0 text-sm font-medium">{activeDistanceKm} km</span>
              </div>
              <div className="flex h-10 items-center">
                <input
                  id={DISTANCE_FILTER_ID}
                  ref={distanceInputRef}
                  className={INLINE_SLIDER_CLASS_NAME}
                  type="range"
                  min={MIN_DISTANCE_FILTER_KM}
                  max={result.maxDistanceKm}
                  step={1}
                  value={activeDistanceKm}
                  aria-valuetext={`${activeDistanceKm} km`}
                  onChange={(event) => updateSnapshot({ distanceKm: Number(event.target.value) })}
                />
              </div>
            </div>
            {!emptyFiltersHidePlaces && secondaryFiltersChanged && (
              <Button
                type="button"
                variant="outline"
                className="justify-self-start rounded-xl md:self-center"
                size="sm"
                onClick={clearSecondaryFilters}
              >
                {t("filters.clear")}
              </Button>
            )}
          </fieldset>
        </div>
      )}

      {showEmptyResult === true && (
        <TripPlannerEmptyResult
          result={result}
          visitStatus={activeVisitStatus}
          matchingGroups={visitGroups}
          filtersHidePlaces={emptyFiltersHidePlaces}
          secondaryFiltersChanged={secondaryFiltersChanged}
          onEditSearch={onEditSearch}
          onAdjustDistance={adjustDistance}
          onClearFilters={clearSecondaryFilters}
          onChangeVisitStatus={(status) => {
            changeVisitStatus(status);
            const focusId =
              isMobileResultsLayout && !areFiltersOpen
                ? `${resultsFiltersId}-toggle`
                : visitStatusId;
            document.getElementById(focusId)?.focus();
          }}
        />
      )}
    </>
  );
};
