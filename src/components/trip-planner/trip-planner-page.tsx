"use client";

import { ChevronDown, ChevronUp, MapPinned, Route } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  type FormEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppBreadcrumbs } from "@/components/layout/app-breadcrumbs";
import {
  PUBLIC_BREADCRUMB_PAGE_SHELL_CLASS_NAME,
  PUBLIC_EYEBROW_BADGE_CLASS_NAME,
  PUBLIC_HERO_BREADCRUMB_CLASS_NAME,
  PUBLIC_HERO_DESCRIPTION_CLASS_NAME,
  PUBLIC_HERO_HEADING_STACK_CLASS_NAME,
  PUBLIC_HERO_PANEL_CLASS_NAME,
  PUBLIC_HERO_TITLE_CLASS_NAME,
  PUBLIC_PANEL_CLASS_NAME,
} from "@/components/layout/public-page-styles";
import { LocationSuggestionInput } from "@/components/location/location-suggestion-input";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { renderMultilineText } from "@/lib/multiline-text";
import { getParkTypeDisplayName } from "@/lib/parks";
import { appRoutes } from "@/lib/routes";
import {
  fetchTripPlannerSuggestions,
  isTripPlannerRateLimitError,
  normalizeTripPlannerNearbyResponse,
  normalizeTripPlannerSearchResponse,
  searchTripPlanner,
  searchTripPlannerNearby,
  type TripPlannerResolvedLocation,
  type TripPlannerSuggestion,
  type TripPlannerUiParkResult,
} from "@/lib/trip-planner";
import { MapLoadingFallback } from "../map/map-loading-fallback";
import { filterTripPlannerParks, getTripPlannerVisitGroups } from "./trip-planner-filters";
import { TripPlannerResultControls } from "./trip-planner-result-controls";
import {
  clearTripPlannerSession,
  isSameTabTripPlannerClick,
  markTripPlannerDeparture,
  readTripPlannerId,
  readTripPlannerSession,
  saveTripPlannerSession,
  type TripPlannerAnchor,
  type TripPlannerCamera,
  type TripPlannerSnapshot,
  tripPlannerHref,
  tripPlannerPlaceHref,
} from "./trip-planner-session";

const TripPlannerMap = dynamic(
  () => import("./trip-planner-map").then((mod) => mod.TripPlannerMap),
  {
    ssr: false,
    loading: MapLoadingFallback,
  },
);

const DEFAULT_DISTANCE_FILTER_KM = 25;
const LOCATION_REQUEST_OPTIONS = {
  enableHighAccuracy: false,
  maximumAge: 300000,
  timeout: 10000,
} as const;
const RESULTS_LOADING_PLACEHOLDER_CLASS_NAME =
  "overflow-hidden rounded-panel border border-border bg-control p-4 shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.45)] dark:shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.06)]";
const RESULTS_LOADING_BAR_CLASS_NAME = "rounded-full bg-control motion-safe:animate-pulse";

const DISTANCE_FORMATTER = new Intl.NumberFormat("fi-FI", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

const DURATION_FORMATTER = new Intl.NumberFormat("fi-FI", {
  maximumFractionDigits: 0,
});

type SearchRequest = "idle" | "searching" | "failed";
type UserLocationStatus =
  | "idle"
  | "locating"
  | "unsupported"
  | "permissionDenied"
  | "rateLimited"
  | "unavailable"
  | "timeout";
type UserLocationStatusMessageKey =
  | "locationLocating"
  | "locationUnsupported"
  | "locationPermissionDenied"
  | "locationRateLimited"
  | "locationTimeout"
  | "locationUnavailable";
const formatDistance = (distanceKm: number) => `${DISTANCE_FORMATTER.format(distanceKm)} km`;

const formatRouteDistance = (distanceMeters: number) => `${Math.round(distanceMeters / 1000)} km`;

const formatRouteDuration = (durationSeconds: number) => {
  const hours = Math.floor(durationSeconds / 3600);
  const minutes = Math.round((durationSeconds % 3600) / 60);

  if (hours > 0) {
    return `${hours} h ${DURATION_FORMATTER.format(minutes)} min`;
  }

  return `${DURATION_FORMATTER.format(minutes)} min`;
};

const TripPlannerResultsLoadingState = ({ loadingLabel }: { loadingLabel: string }) => {
  return (
    <div className="space-y-5" aria-live="polite" aria-busy="true">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-4">
          <div className="space-y-3">
            <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-4 w-40 max-w-full")} />
            <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-4 w-32 max-w-full")} />
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-10 w-full")} />
            <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-10 w-full")} />
            <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-10 w-full")} />
          </div>
        </div>

        <div className={cn(RESULTS_LOADING_PLACEHOLDER_CLASS_NAME, "w-full max-w-xs space-y-3")}>
          <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-4 w-28")} />
          <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-4 w-32")} />
          <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-4 w-24")} />
        </div>
      </div>

      <div className={cn(RESULTS_LOADING_PLACEHOLDER_CLASS_NAME, "space-y-4")}>
        <p className="text-sm font-medium text-foreground">{loadingLabel}</p>
        <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-48 w-full rounded-3xl")} />
        <div className="grid gap-3 md:grid-cols-2">
          <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-20 w-full rounded-[1.25rem]")} />
          <div className={cn(RESULTS_LOADING_BAR_CLASS_NAME, "h-20 w-full rounded-[1.25rem]")} />
        </div>
      </div>
    </div>
  );
};

const normalizeSuggestionQuery = (query: string) => query.trim().replaceAll(/\s+/g, " ");

const getUserLocationStatusFromError = (
  error: GeolocationPositionError,
): Exclude<UserLocationStatus, "idle" | "locating" | "unsupported"> => {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "permissionDenied";
    case error.POSITION_UNAVAILABLE:
      return "unavailable";
    case error.TIMEOUT:
      return "timeout";
    default:
      return "unavailable";
  }
};

const getUserLocationStatusMessage = (
  status: UserLocationStatus,
  t: (key: UserLocationStatusMessageKey) => string,
) => {
  switch (status) {
    case "idle":
      return null;
    case "locating":
      return t("locationLocating");
    case "unsupported":
      return t("locationUnsupported");
    case "permissionDenied":
      return t("locationPermissionDenied");
    case "rateLimited":
      return t("locationRateLimited");
    case "timeout":
      return t("locationTimeout");
    case "unavailable":
      return t("locationUnavailable");
  }
};

const formatCoordinateQuery = (coordinate: { lat: number; lon: number }) =>
  `${coordinate.lat.toFixed(6)},${coordinate.lon.toFixed(6)}`;

const renderSuggestionOptionLabel = (suggestion: TripPlannerSuggestion) => {
  if (suggestion.displayName === suggestion.label) {
    return suggestion.displayName;
  }

  return (
    <div className="space-y-0.5">
      <p className="font-medium text-foreground">{suggestion.displayName}</p>
      <p className="text-xs text-muted-foreground">{suggestion.label}</p>
    </div>
  );
};

const removeTrailingColon = (label: string) => label.replace(/:\s*$/, "");

const TripPlannerRouteSummaryValue = ({ label, value }: { label: string; value: string }) => (
  <span title={label} className="text-muted-foreground">
    <span className="sr-only">{label} </span>
    {value}
  </span>
);

const ORIGIN_INPUT_ID = "trip-planner-origin";
const DESTINATION_INPUT_ID = "trip-planner-destination";
const ANCHOR_SAVE_DELAY_MS = 250;

const getViewportTop = () =>
  Math.max(0, document.querySelector("header")?.getBoundingClientRect().bottom ?? 0);

const restoreResultPosition = (target: HTMLElement, offset?: number) => {
  target.focus({ preventScroll: true });
  if (offset === undefined) {
    target.scrollIntoView({ block: "start" });
    return;
  }
  window.scrollTo({
    top: window.scrollY + target.getBoundingClientRect().top - Math.max(offset, getViewportTop()),
    behavior: "instant",
  });
};

const getSearchErrorKey = (failure: unknown) => {
  if (failure instanceof ApiError) {
    switch (failure.status) {
      case 429:
        return "errors.rateLimited";
      case 413:
        return "errors.requestTooLarge";
      case 504:
        return "errors.searchTimeout";
      default:
        break;
    }
    const details = failure.details;
    if (details && typeof details === "object" && "errorCode" in details) {
      switch (details.errorCode) {
        case "origin_not_found":
          return "errors.originNotFound";
        case "destination_not_found":
          return "errors.destinationNotFound";
        case "route_not_found":
          return "errors.routeNotFound";
        default:
          break;
      }
    }
  }
  return (failure instanceof Error || failure instanceof DOMException) &&
    failure.name === "TimeoutError"
    ? "errors.searchTimeout"
    : "errors.generic";
};

export const TripPlannerPage = () => {
  const t = useTranslations("tripPlanner");
  const router = useRouter();
  const searchFormId = useId();
  const snapshotRef = useRef<TripPlannerSnapshot | null>(null);
  const searchSequence = useRef(0);
  const locationSequence = useRef(0);
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null);
  const mapPanelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const navigatingRef = useRef(false);
  const pendingFocus = useRef<"results" | "restore" | "origin" | null>(null);
  const [originQuery, setOriginQuery] = useState("");
  const [destinationQuery, setDestinationQuery] = useState("");
  const [originLocation, setOriginLocation] = useState<TripPlannerResolvedLocation | null>(null);
  const [destinationLocation, setDestinationLocation] =
    useState<TripPlannerResolvedLocation | null>(null);
  const [originLocationStatus, setOriginLocationStatus] = useState<UserLocationStatus>("idle");
  const [request, setRequest] = useState<SearchRequest>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [snapshot, setSnapshot] = useState<TripPlannerSnapshot | null>(null);
  const [isSearchPanelExpanded, setIsSearchPanelExpanded] = useState(true);

  const updateSnapshot = useCallback((changes: Partial<TripPlannerSnapshot>) => {
    const current = snapshotRef.current;
    if (!current) return;
    const updated = { ...current, ...changes };
    snapshotRef.current = updated;
    setSnapshot(updated);
    saveTripPlannerSession(updated);
  }, []);

  useEffect(() => {
    const restore = () => {
      const id = readTripPlannerId();
      if (!id) return;
      navigatingRef.current = false;
      searchSequence.current += 1;
      locationSequence.current += 1;
      setRequest("idle");
      setErrorMessage("");
      setOriginLocationStatus("idle");
      const saved = readTripPlannerSession(id);
      if (!saved) {
        snapshotRef.current = null;
        setSnapshot(null);
        setRestoreFailed(true);
        setIsSearchPanelExpanded(true);
        setOriginQuery("");
        setDestinationQuery("");
        setOriginLocation(null);
        setDestinationLocation(null);
        return;
      }

      const restored = saved.snapshot;
      setRestoreFailed(false);
      pendingFocus.current = "restore";
      snapshotRef.current = restored;
      setSnapshot(restored);
      setOriginQuery(restored.result.origin.label);
      setDestinationQuery(restored.result.destination?.label ?? "");
      setOriginLocation(restored.result.origin);
      setDestinationLocation(restored.result.destination);
      setIsSearchPanelExpanded(false);
      saveTripPlannerSession(restored);
    };

    restore();
    const restoreFromCache = (event: PageTransitionEvent) => {
      if (event.persisted) restore();
    };
    window.addEventListener("pageshow", restoreFromCache);
    return () => {
      window.removeEventListener("pageshow", restoreFromCache);
      searchSequence.current += 1;
      locationSequence.current += 1;
    };
  }, []);

  const result = snapshot?.result ?? null;
  const activeView = snapshot?.view ?? "map";
  const activeVisitStatus = snapshot?.visitStatus ?? "not-visited";
  const activeParkFilter = snapshot?.parkType ?? "all";
  const activeDistanceKm = snapshot?.distanceKm ?? DEFAULT_DISTANCE_FILTER_KM;
  const normalizedOriginQuery = normalizeSuggestionQuery(originQuery);
  const normalizedDestinationQuery = normalizeSuggestionQuery(destinationQuery);
  const searchMode = normalizedDestinationQuery ? "route" : "nearby";
  const isResultsLoading = request === "searching";
  const totalParkCount = result?.parks.length ?? 0;
  const visitGroups = useMemo(
    () =>
      getTripPlannerVisitGroups(
        filterTripPlannerParks(result?.parks ?? [], activeParkFilter, activeDistanceKm),
      ),
    [result, activeParkFilter, activeDistanceKm],
  );
  const filteredParks = visitGroups[activeVisitStatus];

  useLayoutEffect(() => {
    const focus = pendingFocus.current;
    if (!focus) return;
    if (focus === "origin" && isSearchPanelExpanded) {
      pendingFocus.current = null;
      document.getElementById(ORIGIN_INPUT_ID)?.focus();
      return;
    }
    const heading = resultsHeadingRef.current;
    if (!heading || !result) return;
    pendingFocus.current = null;

    if (focus === "restore") {
      const saved = snapshotRef.current;
      const anchor = saved?.anchor;
      if (anchor?.view === "list" && activeView === "list") {
        const links = listRef.current?.querySelectorAll<HTMLAnchorElement>(
          "[data-trip-planner-slug]",
        );
        const link = Array.from(links ?? []).find(
          (element) => element.dataset.tripPlannerSlug === anchor.slug,
        );
        if (link) {
          restoreResultPosition(link, anchor.offset);
          return;
        }
      }
      if (
        anchor?.view === "map" &&
        activeView === "map" &&
        mapPanelRef.current &&
        (!saved?.selectedSlug || filteredParks.some((park) => park.slug === saved.selectedSlug))
      ) {
        restoreResultPosition(mapPanelRef.current, anchor.offset);
        return;
      }
    }
    restoreResultPosition(heading);
  }, [activeView, filteredParks, isSearchPanelExpanded, result]);

  useEffect(() => {
    if (!result) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const saveViewport = () => {
      clearTimeout(timer);
      timer = undefined;
      const current = snapshotRef.current;
      if (!current || navigatingRef.current || window.location.pathname !== appRoutes.tripPlanner)
        return;
      const top = getViewportTop();
      const links = Array.from(
        listRef.current?.querySelectorAll<HTMLAnchorElement>("[data-trip-planner-slug]") ?? [],
      );
      const visibleLinks = links.filter((link) => {
        const rect = link.getBoundingClientRect();
        return rect.bottom > top && rect.top < window.innerHeight;
      });
      const anchoredLink =
        visibleLinks.find((link) => link === document.activeElement) ?? visibleLinks[0];
      const mapBounds = mapPanelRef.current?.getBoundingClientRect();
      let anchor: TripPlannerAnchor;
      if (current.view === "list" && anchoredLink?.dataset.tripPlannerSlug) {
        anchor = {
          view: "list",
          slug: anchoredLink.dataset.tripPlannerSlug,
          offset: Math.round(anchoredLink.getBoundingClientRect().top),
        };
      } else if (
        current.view === "map" &&
        mapBounds &&
        mapBounds.bottom > top &&
        mapBounds.top < window.innerHeight
      ) {
        anchor = { view: "map", offset: Math.round(mapBounds.top) };
      } else {
        return;
      }
      snapshotRef.current = { ...current, anchor };
      saveTripPlannerSession(snapshotRef.current);
    };

    const scheduleSave = () => {
      clearTimeout(timer);
      timer = setTimeout(saveViewport, ANCHOR_SAVE_DELAY_MS);
    };
    const flushViewport = () => {
      if (timer !== undefined) saveViewport();
    };
    window.addEventListener("scroll", scheduleSave, { passive: true });
    window.addEventListener("pagehide", flushViewport);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", scheduleSave);
      window.removeEventListener("pagehide", flushViewport);
    };
  }, [result]);

  const showResults = () => {
    if (request === "failed") {
      setRequest("idle");
      setErrorMessage("");
    }
    setIsSearchPanelExpanded(false);
    if (isSearchPanelExpanded) pendingFocus.current = "results";
    else if (resultsHeadingRef.current) restoreResultPosition(resultsHeadingRef.current);
  };

  const editSearch = () => {
    if (isSearchPanelExpanded) {
      document.getElementById(ORIGIN_INPUT_ID)?.focus();
    } else {
      pendingFocus.current = "origin";
      setIsSearchPanelExpanded(true);
    }
  };

  const discardPendingSearch = () => {
    searchSequence.current += 1;
    if (isResultsLoading) setRequest("idle");
  };

  const changeOrigin = (value: string) => {
    discardPendingSearch();
    locationSequence.current += 1;
    setOriginLocationStatus("idle");
    setOriginQuery(value);
  };

  const changeDestination = (value: string) => {
    discardPendingSearch();
    setDestinationQuery(value);
  };

  const handleLocateOrigin = () => {
    discardPendingSearch();
    const lookup = ++locationSequence.current;
    const geolocation = window.navigator.geolocation;
    if (!geolocation) {
      setOriginLocationStatus("unsupported");
      return;
    }

    setOriginLocationStatus("locating");
    geolocation.getCurrentPosition(
      async ({ coords }) => {
        if (lookup !== locationSequence.current) return;
        const coordinate = { lat: coords.latitude, lon: coords.longitude };
        const label = formatCoordinateQuery(coordinate);
        let location: TripPlannerResolvedLocation = { coordinate, displayName: label, label };
        let status: UserLocationStatus = "idle";
        try {
          const response = await fetchTripPlannerSuggestions({ query: label });
          location = response.suggestions[0] ?? location;
        } catch (error) {
          if (isTripPlannerRateLimitError(error)) status = "rateLimited";
        }
        if (lookup !== locationSequence.current) return;
        setOriginQuery(location.label);
        setOriginLocation(location);
        setOriginLocationStatus(status);
      },
      (error) => {
        if (lookup === locationSequence.current) {
          setOriginLocationStatus(getUserLocationStatusFromError(error));
        }
      },
      LOCATION_REQUEST_OPTIONS,
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!normalizedOriginQuery) return;

    const submission = ++searchSequence.current;
    locationSequence.current += 1;
    if (originLocationStatus === "locating") setOriginLocationStatus("idle");
    setRestoreFailed(false);
    setErrorMessage("");
    setRequest("searching");

    try {
      const response =
        searchMode === "route"
          ? normalizeTripPlannerSearchResponse(
              await searchTripPlanner({
                destinationQuery: normalizedDestinationQuery,
                originQuery: normalizedOriginQuery,
              }),
            )
          : normalizeTripPlannerNearbyResponse(
              await searchTripPlannerNearby({
                maxDistanceKm: DEFAULT_DISTANCE_FILTER_KM,
                originQuery: normalizedOriginQuery,
              }),
            );
      if (submission !== searchSequence.current) return;

      const next: TripPlannerSnapshot = {
        id: crypto.randomUUID(),
        result: response,
        view: snapshotRef.current?.view ?? "map",
        visitStatus: "not-visited",
        parkType: "all",
        filtersExpanded: false,
        distanceKm: response.defaultDistanceKm,
        selectedSlug: null,
        camera: null,
        anchor: null,
        departureSlug: null,
      };
      snapshotRef.current = next;
      saveTripPlannerSession(next);
      window.history.replaceState(null, "", tripPlannerHref(appRoutes.tripPlanner, next.id));
      setSnapshot(next);
      setRequest("idle");
      showResults();
    } catch (failure) {
      if (submission !== searchSequence.current) return;
      setErrorMessage(t(getSearchErrorKey(failure)));
      setRequest("failed");
    }
  };

  const resetSearch = () => {
    discardPendingSearch();
    locationSequence.current += 1;
    clearTripPlannerSession();
    window.history.replaceState(null, "", appRoutes.tripPlanner);
    snapshotRef.current = null;
    setSnapshot(null);
    setRequest("idle");
    setRestoreFailed(false);
    setErrorMessage("");
    setOriginQuery("");
    setDestinationQuery("");
    setOriginLocation(null);
    setDestinationLocation(null);
    setOriginLocationStatus("idle");
    editSearch();
  };

  const openPlace = useCallback(
    (
      event: MouseEvent<HTMLAnchorElement> | globalThis.MouseEvent,
      slug: string,
      view: "map" | "list",
      link: HTMLAnchorElement,
    ) => {
      const current = snapshotRef.current;
      if (!current || !isSameTabTripPlannerClick(event)) return;
      event.preventDefault();
      navigatingRef.current = true;
      searchSequence.current += 1;
      locationSequence.current += 1;
      const anchor =
        view === "list"
          ? { view, slug, offset: Math.round(link.getBoundingClientRect().top) }
          : { view, offset: Math.round(mapPanelRef.current?.getBoundingClientRect().top ?? 0) };
      updateSnapshot({
        anchor,
        departureSlug: slug,
        selectedSlug: view === "map" ? slug : current.selectedSlug,
      });
      const href = tripPlannerPlaceHref(slug, current.id);
      markTripPlannerDeparture(href);
      router.push(href);
    },
    [router, updateSnapshot],
  );

  const saveMapCamera = useCallback(
    (camera: TripPlannerCamera) => {
      const previous = snapshotRef.current?.camera;
      if (
        previous?.center.lat === camera.center.lat &&
        previous.center.lon === camera.center.lon &&
        previous.zoom === camera.zoom
      )
        return;
      updateSnapshot({ camera });
    },
    [updateSnapshot],
  );
  const saveMapSelection = useCallback(
    (selectedSlug: string | null) => {
      if (snapshotRef.current?.selectedSlug !== selectedSlug) updateSnapshot({ selectedSlug });
    },
    [updateSnapshot],
  );

  const distanceLabel = t(result?.mode === "route" ? "distanceFromRoute" : "distanceFromOrigin");
  const originLocationStatusMessage = getUserLocationStatusMessage(originLocationStatus, t);

  const resultsHeading = (
    <h2
      ref={resultsHeadingRef}
      tabIndex={-1}
      className="scroll-mt-16 text-xl font-semibold text-foreground"
    >
      {t((result?.mode ?? searchMode) === "route" ? "resultsTitle" : "resultsTitleNearby")}
    </h2>
  );
  const resolvedSearch = result && (
    <dl className="flex flex-wrap gap-x-4 gap-y-1">
      <div className="flex flex-wrap gap-x-2">
        <dt className="font-medium text-foreground">{t("originResolvedLabel")}</dt>
        <dd>{result.origin.displayName}</dd>
      </div>
      {result.destination !== null && (
        <div className="flex flex-wrap gap-x-2">
          <dt className="font-medium text-foreground">{t("destinationResolvedLabel")}</dt>
          <dd>{result.destination.displayName}</dd>
        </div>
      )}
    </dl>
  );

  return (
    <div className={PUBLIC_BREADCRUMB_PAGE_SHELL_CLASS_NAME}>
      <section
        className={cn(
          PUBLIC_HERO_PANEL_CLASS_NAME,
          "relative space-y-4 [&>nav]:mb-2",
          isSearchPanelExpanded ? "z-20" : "z-10",
        )}
      >
        <AppBreadcrumbs
          path={appRoutes.tripPlanner}
          className={PUBLIC_HERO_BREADCRUMB_CLASS_NAME}
        />
        <div className="flex items-start justify-between gap-2">
          <div className={cn("min-w-0 flex-1", PUBLIC_HERO_HEADING_STACK_CLASS_NAME)}>
            <div className={cn(PUBLIC_EYEBROW_BADGE_CLASS_NAME, "whitespace-nowrap")}>
              <MapPinned className="size-4" aria-hidden="true" />
              <span>{t("eyebrow")}</span>
            </div>
            <h1 className={PUBLIC_HERO_TITLE_CLASS_NAME}>{t("title")}</h1>
          </div>
          {result !== null && (
            <Button
              className="shrink-0 self-start rounded-xl px-2.5 sm:px-4"
              type="button"
              variant="outline"
              aria-expanded={isSearchPanelExpanded}
              aria-controls={searchFormId}
              aria-label={t(isSearchPanelExpanded ? "collapseSearch" : "expandSearch")}
              onClick={isSearchPanelExpanded ? showResults : editSearch}
            >
              {isSearchPanelExpanded ? (
                <ChevronUp className="size-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="size-4" aria-hidden="true" />
              )}
              <span className="sm:hidden">
                {t(isSearchPanelExpanded ? "collapseSearchShort" : "expandSearchShort")}
              </span>
              <span className="hidden sm:inline">
                {t(isSearchPanelExpanded ? "collapseSearch" : "expandSearch")}
              </span>
            </Button>
          )}
        </div>

        {isSearchPanelExpanded === true && (
          <p className={PUBLIC_HERO_DESCRIPTION_CLASS_NAME}>
            {renderMultilineText(t("description"))}
          </p>
        )}

        {!isSearchPanelExpanded && resolvedSearch !== null && (
          <div className="text-sm text-muted-foreground">{resolvedSearch}</div>
        )}

        {restoreFailed === true && (
          <p role="status" className="text-sm text-muted-foreground">
            {t("restoreFailed")}
          </p>
        )}

        <div id={searchFormId} hidden={!isSearchPanelExpanded}>
          {isSearchPanelExpanded === true && (
            <form className="grid gap-4 md:grid-cols-[1fr_1fr_auto]" onSubmit={handleSubmit}>
              <LocationSuggestionInput
                assistiveMessage={originLocationStatusMessage ?? undefined}
                assistiveMessageTone={
                  originLocationStatus !== "idle" && originLocationStatus !== "locating"
                    ? "error"
                    : "default"
                }
                errorMessage={t("errors.originRequired")}
                id={ORIGIN_INPUT_ID}
                isLocating={originLocationStatus === "locating"}
                label={
                  <>
                    {t("originLabel")}
                    <span className="text-link" aria-hidden="true">
                      {" *"}
                    </span>
                  </>
                }
                name="originQuery"
                locateButtonLabel={t("originLocate")}
                onLocate={handleLocateOrigin}
                onSelectedLocationChange={setOriginLocation}
                onValueChange={changeOrigin}
                placeholder={t("originPlaceholder")}
                rateLimitMessage={t("errors.suggestionsRateLimited")}
                renderSuggestionLabel={renderSuggestionOptionLabel}
                required
                selectedLocation={originLocation}
                value={originQuery}
              />
              <div>
                <LocationSuggestionInput
                  assistiveMessage={t("destinationHint")}
                  id={DESTINATION_INPUT_ID}
                  label={t("destinationLabel")}
                  name="destinationQuery"
                  onSelectedLocationChange={setDestinationLocation}
                  onValueChange={changeDestination}
                  placeholder={t("destinationPlaceholder")}
                  rateLimitMessage={t("errors.suggestionsRateLimited")}
                  renderSuggestionLabel={renderSuggestionOptionLabel}
                  required={false}
                  selectedLocation={destinationLocation}
                  value={destinationQuery}
                />
                {destinationQuery.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11 px-2 text-link"
                    onClick={() => {
                      changeDestination("");
                      setDestinationLocation(null);
                      document.getElementById(DESTINATION_INPUT_ID)?.focus();
                    }}
                  >
                    {t("clearDestination")}
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-start gap-2 md:flex-col md:pt-6.5">
                <Button
                  className="min-h-11 rounded-xl"
                  disabled={!normalizedOriginQuery || isResultsLoading}
                  type="submit"
                >
                  {t("submit")}
                </Button>
                {result !== null && (
                  <Button
                    className="min-h-11 rounded-xl"
                    type="button"
                    variant="ghost"
                    onClick={resetSearch}
                  >
                    {t("resetSearch")}
                  </Button>
                )}
              </div>
            </form>
          )}
        </div>

        {request === "failed" && (
          <div className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3">
            <p className="text-sm text-destructive" role="alert">
              {errorMessage}
            </p>
            {result !== null && (
              <Button
                className="min-h-11 rounded-xl"
                type="button"
                variant="outline"
                onClick={showResults}
              >
                {t("recoverResults")}
              </Button>
            )}
          </div>
        )}
      </section>

      {(result !== null || isResultsLoading) && (
        <section className={cn(PUBLIC_PANEL_CLASS_NAME, "relative z-0 space-y-4")}>
          {result === null || snapshot === null ? (
            <>
              {resultsHeading}
              <TripPlannerResultsLoadingState loadingLabel={t("loading")} />
            </>
          ) : (
            <>
              <TripPlannerResultControls
                heading={resultsHeading}
                summary={
                  <div className="w-full space-y-2 text-sm text-muted-foreground sm:w-auto">
                    {(isSearchPanelExpanded || request !== "idle") && (
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">{t("previousSearch")}</p>
                        {resolvedSearch}
                      </div>
                    )}
                    <p role="status">
                      {isResultsLoading
                        ? t("loading")
                        : t("filteredResultsCount", {
                            shown: filteredParks.length,
                            total: totalParkCount,
                          })}
                    </p>
                    {result.route !== null && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                        <Route className="size-4" aria-hidden="true" />
                        <span className="font-medium">{t("routeSummaryTitle")}</span>
                        <TripPlannerRouteSummaryValue
                          label={removeTrailingColon(t("routeDistance"))}
                          value={formatRouteDistance(result.route.distanceMeters)}
                        />
                        <TripPlannerRouteSummaryValue
                          label={removeTrailingColon(t("routeDuration"))}
                          value={formatRouteDuration(result.route.durationSeconds)}
                        />
                      </div>
                    )}
                  </div>
                }
                snapshot={snapshot}
                visitGroups={visitGroups}
                showEmptyResult={request === "idle" && filteredParks.length === 0}
                onEditSearch={editSearch}
                onChange={updateSnapshot}
              />

              {activeView === "list" ? (
                <div ref={listRef} className="space-y-6">
                  <TripPlannerResultsSection
                    title={t("sections.notVisited")}
                    distanceLabel={distanceLabel}
                    parks={activeVisitStatus === "visited" ? [] : visitGroups["not-visited"]}
                    statusLabel={t("notVisited")}
                    searchId={snapshot.id}
                    onOpenPlace={openPlace}
                  />
                  <TripPlannerResultsSection
                    title={t("sections.visited")}
                    distanceLabel={distanceLabel}
                    parks={activeVisitStatus === "not-visited" ? [] : visitGroups.visited}
                    statusLabel={t("visited")}
                    searchId={snapshot.id}
                    onOpenPlace={openPlace}
                  />
                </div>
              ) : (
                <div
                  ref={mapPanelRef}
                  tabIndex={-1}
                  className="min-h-[min(500px,max(240px,65svh))] scroll-mt-16"
                >
                  <TripPlannerMap
                    key={snapshot.id}
                    destination={result.destination}
                    distanceLabel={distanceLabel}
                    mode={result.mode}
                    origin={result.origin}
                    parks={filteredParks}
                    route={result.route}
                    searchArea={result.searchArea}
                    initialCamera={snapshot.camera}
                    initialSelectedSlug={snapshot.selectedSlug}
                    onCameraChange={saveMapCamera}
                    onSelectionChange={saveMapSelection}
                    searchId={snapshot.id}
                    onOpenPlace={openPlace}
                  />
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
};
interface TripPlannerResultsSectionProps {
  distanceLabel: string;
  parks: TripPlannerUiParkResult[];
  statusLabel: string;
  title: string;
  searchId: string;
  onOpenPlace: (
    event: MouseEvent<HTMLAnchorElement>,
    slug: string,
    view: "list",
    link: HTMLAnchorElement,
  ) => void;
}

const TripPlannerResultsSection = ({
  distanceLabel,
  parks,
  statusLabel,
  title,
  searchId,
  onOpenPlace,
}: TripPlannerResultsSectionProps) => {
  const t = useTranslations("tripPlanner");
  const headingId = useId();

  if (parks.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3" aria-labelledby={headingId}>
      <div className="flex items-center justify-between gap-3">
        <h3 id={headingId} className="text-lg font-semibold text-foreground">
          {title}
        </h3>
        <span className="text-sm text-muted-foreground">{parks.length}</span>
      </div>

      <ul className="grid gap-3">
        {parks.map((park) => (
          <li key={park.slug}>
            <article className="rounded-card border border-border theme-panel p-4 shadow-[0_14px_30px_rgba(var(--shadow-rgb),0.16)] backdrop-blur-sm dark:shadow-[0_20px_40px_rgba(var(--shadow-rgb),0.3)]">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={tripPlannerPlaceHref(park.slug, searchId)}
                      data-trip-planner-slug={park.slug}
                      onClick={(event) =>
                        onOpenPlace(event, park.slug, "list", event.currentTarget)
                      }
                      className="inline-flex min-h-11 items-center scroll-mt-16 text-base font-semibold text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {park.name}
                    </a>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-medium",
                        park.visitedSummary.visited
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                          : "bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-100",
                      )}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <p className="text-sm text-muted-foreground">
                    <span>{getParkTypeDisplayName(park)}</span>
                    <span className="mx-2 text-muted-foreground" aria-hidden="true">
                      •
                    </span>
                    <span>{park.address}</span>
                  </p>
                </div>

                <div className="space-y-1 text-sm text-muted-foreground sm:text-right">
                  <p>
                    <span className="font-medium text-foreground">{distanceLabel}</span>{" "}
                    {formatDistance(park.distanceKm)}
                  </p>
                  {park.visitedSummary.visited === true && (
                    <p>
                      <span className="font-medium text-foreground">{t("visitCount")}</span>{" "}
                      {park.visitedSummary.visitCount}
                    </p>
                  )}
                </div>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
};
