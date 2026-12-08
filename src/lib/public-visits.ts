import { apiPublicFetch } from "./api";
import type { paths } from "./api-types";
import { type FilterableMapPark, getParkTypeDisplayName, type Visit } from "./parks";
import { PUBLIC_VISITS_TAG } from "./public-cache";
import { appRoutes, createPathWithSearchParams } from "./routes";

interface ResolvePublicVisitsFiltersOptions {
  monthParam?: string | string[] | undefined;
  yearParam?: string | string[] | undefined;
}

interface BuildPublicVisitsTimelineModelOptions {
  currentYear?: number;
  selectedMonth: number | null;
  selectedYear: number | null;
}

export interface PublicVisitMonthOption {
  hasVisits: boolean;
  label: string;
  longLabel: string;
  value: number;
}

export interface PublicVisitMonthSection {
  items: PublicVisitTimelineItem[];
  label: string;
  month: number;
}

export interface PublicVisitYearSection {
  months: PublicVisitMonthSection[];
  year: number;
}

export interface PublicVisitsTimelineModel {
  availableYears: number[];
  filteredVisits: FrontendTimelineVisit[];
  monthOptions: PublicVisitMonthOption[];
  sections: PublicVisitYearSection[];
  selectedMonth: number | null;
  selectedYear: number | null;
}

export type PublicVisitsView = "timeline" | "map" | "parks";

export type PublicVisitsMapPark = Pick<FilterableMapPark, "markerPoint" | "name" | "slug">;

export type PublicVisitsMagnetSummaryPark = Pick<
  FilterableMapPark,
  "category" | "displayTypeName" | "hasMagnet" | "logo" | "name" | "slug" | "type"
>;

export interface PublicVisitsMapMarker {
  coordinates: {
    lat: number;
    lon: number;
  };
  name: string;
  slug: string;
  visitCount: number;
  years: number[];
}

export interface PublicVisitedMagnetParkItem {
  firstVisit: FrontendTimelineVisit;
  laterVisits: FrontendTimelineVisit[];
  order: number;
  park: {
    logoUrl: string | null;
    name: string;
    slug: string;
  };
}

export interface PublicVisitedMagnetParkGroup {
  firstMagnetEarnedOn: string | null;
  latestMagnetEarnedOn: string | null;
  progressPercent: number;
  totalParks: number;
  visitedParkCount: number;
  visitedParks: PublicVisitedMagnetParkItem[];
}

export interface PublicMissingMagnetParkItem {
  park: {
    logoUrl: string | null;
    name: string;
    slug: string;
    typeLabel: string;
  };
}

export interface PublicVisitedMagnetParksModel {
  missingParks: PublicMissingMagnetParkItem[];
  nationalParks: PublicVisitedMagnetParkGroup;
  otherMagnetPlaces: PublicVisitedMagnetParkGroup;
}

export type FrontendTimelineVisit =
  paths["/api/visits-timeline"]["get"]["responses"][200]["content"]["application/json"]["visits"][number];

export interface PublicVisitTimelineVisitItem {
  kind: "visit";
  visit: FrontendTimelineVisit;
}

export interface PublicVisitTimelineTripItem {
  dateRange: {
    end: string;
    start: string;
  };
  imageCount: number;
  kind: "trip";
  latestVisit: FrontendTimelineVisit;
  name: string;
  slug: string;
  tripId: number;
  visitCount: number;
  visits: FrontendTimelineVisit[];
}

export type PublicVisitTimelineItem = PublicVisitTimelineTripItem | PublicVisitTimelineVisitItem;

const NATIONAL_PARK_CATEGORY_SLUG = "national-park";
const NATIONAL_PARK_TYPE_LABEL = "Kansallispuisto";

const MONTH_FILTER_LABEL_FORMATTER = new Intl.DateTimeFormat("fi-FI", {
  month: "short",
  timeZone: "Europe/Helsinki",
});

const MONTH_TIMELINE_LABEL_FORMATTER = new Intl.DateTimeFormat("fi-FI", {
  month: "long",
  timeZone: "Europe/Helsinki",
});

const YEAR_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
});

const getVisitYear = (visitedOn: string) => Number.parseInt(visitedOn.slice(0, 4), 10);

const getVisitMonth = (visitedOn: string) => Number.parseInt(visitedOn.slice(5, 7), 10);

const getCurrentHelsinkiYear = () => Number.parseInt(YEAR_FORMATTER.format(new Date()), 10);

const normalizeSearchParam = (value?: string | string[]) => {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
};

const parseIntegerParam = (value?: string | string[]) => {
  const normalizedValue = normalizeSearchParam(value);

  if (!normalizedValue) {
    return null;
  }

  const parsedValue = Number.parseInt(normalizedValue, 10);

  return Number.isInteger(parsedValue) ? parsedValue : null;
};

const compareVisitsByTimeline = (left: FrontendTimelineVisit, right: FrontendTimelineVisit) =>
  right.visitedOn.localeCompare(left.visitedOn) ||
  right.createdAt.localeCompare(left.createdAt) ||
  right.id - left.id;

const compareVisitsByTripNarrative = (
  left: FrontendTimelineVisit,
  right: FrontendTimelineVisit,
) => {
  if (
    left.tripStopOrder !== null &&
    right.tripStopOrder !== null &&
    left.tripStopOrder !== right.tripStopOrder
  ) {
    return left.tripStopOrder - right.tripStopOrder;
  }

  if (left.tripStopOrder !== null && right.tripStopOrder === null) {
    return -1;
  }

  if (left.tripStopOrder === null && right.tripStopOrder !== null) {
    return 1;
  }

  return (
    left.visitedOn.localeCompare(right.visitedOn) ||
    left.createdAt.localeCompare(right.createdAt) ||
    left.id - right.id
  );
};

const buildAvailableVisitMonths = (visits: FrontendTimelineVisit[], year: number | null) => {
  const availableMonths = new Set<number>();

  if (year === null) {
    return availableMonths;
  }

  for (const visit of visits) {
    if (getVisitYear(visit.visitedOn) !== year) {
      continue;
    }

    availableMonths.add(getVisitMonth(visit.visitedOn));
  }

  return availableMonths;
};

const normalizeSelectedVisitMonth = ({
  availableMonths,
  selectedMonth,
  selectedYear,
}: {
  availableMonths: Set<number>;
  selectedMonth: number | null;
  selectedYear: number | null;
}) => {
  if (
    selectedYear === null ||
    selectedMonth === null ||
    selectedMonth < 1 ||
    selectedMonth > 12 ||
    !availableMonths.has(selectedMonth)
  ) {
    return null;
  }

  return selectedMonth;
};

export const fetchVisitsTimeline = async (): Promise<{ visits: FrontendTimelineVisit[] }> =>
  apiPublicFetch<{ visits: FrontendTimelineVisit[] }>("/api/visits-timeline", {
    cache: "force-cache",
    next: {
      tags: [PUBLIC_VISITS_TAG],
    },
  });

export const resolvePublicVisitsView = (value?: string | string[]): PublicVisitsView => {
  const normalizedValue = normalizeSearchParam(value);

  if (normalizedValue === "map") {
    return "map";
  }

  if (normalizedValue === "parks") {
    return "parks";
  }

  return "timeline";
};

export const createPublicVisitsHref = ({
  month,
  year,
  view,
}: {
  month?: number | null;
  year?: number | null;
  view?: PublicVisitsView;
}) => {
  const searchParams = new URLSearchParams();

  if (view !== "parks" && typeof year === "number") {
    searchParams.set("year", String(year));
  }

  if (view !== "map" && view !== "parks" && typeof year === "number" && typeof month === "number") {
    searchParams.set("month", String(month));
  }

  if (view === "map") {
    searchParams.set("view", "map");
  }

  if (view === "parks") {
    searchParams.set("view", "parks");
  }

  const query = searchParams.toString();

  return query ? `${appRoutes.visits}?${query}` : appRoutes.visits;
};

export type VisitLocations = Pick<
  Visit,
  "areas" | "additionalAreas" | "trails" | "additionalTrails"
> & {
  route?: Visit["route"];
};

type VisitLocation = { id?: number; isRestStop?: boolean; name: string; slug?: string };

export const getAdditionalVisitAreas = ({ additionalAreas, route }: VisitLocations) => {
  const legacyArea = route?.trim();
  return additionalAreas ?? (legacyArea ? [legacyArea] : []);
};

export const getVisitAreas = (visit: VisitLocations): VisitLocation[] => {
  const linkedAreas = [...(visit.areas ?? [])].sort(
    (first, second) =>
      Number(first.isRestStop === true) - Number(second.isRestStop === true) ||
      first.name.localeCompare(second.name, "fi-FI") ||
      first.id - second.id,
  );
  return [...linkedAreas, ...getAdditionalVisitAreas(visit).map((name) => ({ name }))];
};

export const getVisitTrails = (visit: VisitLocations): VisitLocation[] => [
  ...(visit.trails ?? []),
  ...(visit.additionalTrails ?? []).map((name) => ({ name })),
];

export const hasVisitLocations = (visit: VisitLocations) =>
  getVisitAreas(visit).length > 0 || getVisitTrails(visit).length > 0;

export const createParkVisitHref = ({
  parkSlug,
  visitId,
}: {
  parkSlug: string;
  visitId?: number;
}) => {
  if (visitId === undefined) {
    return appRoutes.park(parkSlug);
  }

  return `${createPathWithSearchParams(appRoutes.park(parkSlug), { visit: visitId })}#visit-history`;
};

export const buildAvailableVisitYears = (
  visits: FrontendTimelineVisit[],
  currentYear = getCurrentHelsinkiYear(),
) => {
  if (visits.length === 0) {
    return [];
  }

  const firstVisitYear = visits.reduce((lowestYear, visit) => {
    const visitYear = getVisitYear(visit.visitedOn);
    return Math.min(lowestYear, visitYear);
  }, Number.POSITIVE_INFINITY);

  const availableYears: number[] = [];

  for (let year = firstVisitYear; year <= currentYear; year += 1) {
    availableYears.push(year);
  }

  return availableYears.reverse();
};

export const createPublicVisitMonthOptions = (
  availableMonths = new Set<number>(),
): PublicVisitMonthOption[] =>
  Array.from({ length: 12 }, (_, index) => {
    const value = index + 1;

    return {
      hasVisits: availableMonths.has(value),
      value,
      label: MONTH_FILTER_LABEL_FORMATTER.format(new Date(Date.UTC(2024, index, 1, 12))),
      longLabel: MONTH_TIMELINE_LABEL_FORMATTER.format(new Date(Date.UTC(2024, index, 1, 12))),
    };
  });

const createPublicVisitTimelineMonthLabel = (month: number) =>
  MONTH_TIMELINE_LABEL_FORMATTER.format(new Date(Date.UTC(2024, month - 1, 1, 12)));

export const resolvePublicVisitsFilters = (
  visits: FrontendTimelineVisit[],
  { yearParam, monthParam }: ResolvePublicVisitsFiltersOptions,
  currentYear = getCurrentHelsinkiYear(),
) => {
  const availableYears = buildAvailableVisitYears(visits, currentYear);
  const requestedYear = parseIntegerParam(yearParam);
  const selectedYear =
    requestedYear !== null && availableYears.includes(requestedYear) ? requestedYear : null;
  const availableMonths = buildAvailableVisitMonths(visits, selectedYear);
  const requestedMonth = parseIntegerParam(monthParam);
  const selectedMonth = normalizeSelectedVisitMonth({
    availableMonths,
    selectedMonth: requestedMonth,
    selectedYear,
  });

  return {
    selectedYear,
    selectedMonth,
  };
};

export const buildPublicVisitsTimelineModel = (
  visits: FrontendTimelineVisit[],
  {
    currentYear = getCurrentHelsinkiYear(),
    selectedMonth,
    selectedYear,
  }: BuildPublicVisitsTimelineModelOptions,
): PublicVisitsTimelineModel => {
  const availableYears = buildAvailableVisitYears(visits, currentYear);
  const normalizedSelectedYear =
    selectedYear !== null && availableYears.includes(selectedYear) ? selectedYear : null;
  const availableMonths = buildAvailableVisitMonths(visits, normalizedSelectedYear);
  const normalizedSelectedMonth = normalizeSelectedVisitMonth({
    availableMonths,
    selectedMonth,
    selectedYear: normalizedSelectedYear,
  });

  const filteredVisits = [...visits]
    .filter((visit) => {
      const visitYear = getVisitYear(visit.visitedOn);
      const visitMonth = getVisitMonth(visit.visitedOn);

      if (normalizedSelectedYear !== null && visitYear !== normalizedSelectedYear) {
        return false;
      }

      if (normalizedSelectedMonth !== null && visitMonth !== normalizedSelectedMonth) {
        return false;
      }

      return true;
    })
    .sort(compareVisitsByTimeline);

  const tripVisitsByTripId = new Map<number, FrontendTimelineVisit[]>();
  const looseVisits: FrontendTimelineVisit[] = [];

  for (const visit of filteredVisits) {
    if (visit.trip) {
      const groupedTripVisits = tripVisitsByTripId.get(visit.trip.id) ?? [];
      groupedTripVisits.push(visit);
      tripVisitsByTripId.set(visit.trip.id, groupedTripVisits);
      continue;
    }

    looseVisits.push(visit);
  }

  const yearSections = new Map<number, Map<number, PublicVisitTimelineItem[]>>();

  const addTimelineItem = (visitedOn: string, item: PublicVisitTimelineItem) => {
    const visitYear = getVisitYear(visitedOn);
    const visitMonth = getVisitMonth(visitedOn);
    const yearMonths = yearSections.get(visitYear) ?? new Map<number, PublicVisitTimelineItem[]>();
    const monthItems = yearMonths.get(visitMonth) ?? [];

    monthItems.push(item);
    yearMonths.set(visitMonth, monthItems);
    yearSections.set(visitYear, yearMonths);
  };

  for (const visit of looseVisits) {
    addTimelineItem(visit.visitedOn, {
      kind: "visit",
      visit,
    });
  }

  for (const [tripId, groupedTripVisits] of tripVisitsByTripId.entries()) {
    const latestVisit = [...groupedTripVisits].sort(compareVisitsByTimeline)[0];

    if (!latestVisit?.trip) {
      continue;
    }

    const visitsInNarrativeOrder = [...groupedTripVisits].sort(compareVisitsByTripNarrative);
    const visitsInTimelineOrder = [...visitsInNarrativeOrder].reverse();
    const imageCount = groupedTripVisits.reduce((sum, visit) => sum + visit.imageCount, 0);
    const tripItem: PublicVisitTimelineTripItem = {
      kind: "trip",
      tripId,
      name: latestVisit.trip.name,
      slug: latestVisit.trip.slug,
      dateRange: {
        start: visitsInNarrativeOrder[0]?.visitedOn ?? latestVisit.visitedOn,
        end:
          visitsInNarrativeOrder[visitsInNarrativeOrder.length - 1]?.visitedOn ??
          latestVisit.visitedOn,
      },
      imageCount,
      latestVisit,
      visitCount: groupedTripVisits.length,
      visits: visitsInTimelineOrder,
    };

    addTimelineItem(latestVisit.visitedOn, tripItem);
  }

  const monthOptions = createPublicVisitMonthOptions(availableMonths);

  const compareTimelineItems = (left: PublicVisitTimelineItem, right: PublicVisitTimelineItem) => {
    const leftVisit = left.kind === "trip" ? left.latestVisit : left.visit;
    const rightVisit = right.kind === "trip" ? right.latestVisit : right.visit;

    return compareVisitsByTimeline(leftVisit, rightVisit);
  };

  const sections = [...yearSections.entries()]
    .sort((left, right) => right[0] - left[0])
    .map(([year, months]) => ({
      year,
      months: [...months.entries()]
        .sort((left, right) => right[0] - left[0])
        .map(([month, monthItems]) => ({
          month,
          label: createPublicVisitTimelineMonthLabel(month),
          items: [...monthItems].sort(compareTimelineItems),
        })),
    }));

  return {
    availableYears,
    filteredVisits,
    monthOptions,
    sections,
    selectedMonth: normalizedSelectedMonth,
    selectedYear: normalizedSelectedYear,
  };
};

export const buildPublicVisitsMapModel = (
  visits: FrontendTimelineVisit[],
  parks: PublicVisitsMapPark[],
  {
    selectedMonth,
    selectedYear,
  }: {
    selectedMonth: number | null;
    selectedYear: number | null;
  },
): PublicVisitsMapMarker[] => {
  const parksBySlug = new Map(parks.map((park) => [park.slug, park]));
  const markersBySlug = new Map<
    string,
    { park: PublicVisitsMapPark; visitCount: number; years: Set<number> }
  >();

  for (const visit of visits) {
    const visitYear = getVisitYear(visit.visitedOn);

    if (selectedYear !== null && visitYear !== selectedYear) {
      continue;
    }

    if (selectedMonth !== null && getVisitMonth(visit.visitedOn) !== selectedMonth) {
      continue;
    }

    // Timeline visits carry no coordinates, so the map joins them to the map
    // summary by slug. Visits whose park is missing from the summary (for
    // example a hidden park) stay counted in the timeline but are skipped here.
    const park = parksBySlug.get(visit.park.slug);

    if (!park) {
      continue;
    }

    const marker = markersBySlug.get(park.slug) ?? {
      park,
      visitCount: 0,
      years: new Set<number>(),
    };
    marker.visitCount += 1;
    marker.years.add(visitYear);
    markersBySlug.set(park.slug, marker);
  }

  return [...markersBySlug.values()]
    .map(({ park, visitCount, years }) => ({
      slug: park.slug,
      name: park.name,
      coordinates: { lat: park.markerPoint.lat, lon: park.markerPoint.lon },
      visitCount,
      years: [...years].sort((left, right) => left - right),
    }))
    .sort(
      (left, right) =>
        right.visitCount - left.visitCount || left.name.localeCompare(right.name, "fi-FI"),
    );
};

const compareVisitsByFirstMagnet = (left: FrontendTimelineVisit, right: FrontendTimelineVisit) =>
  left.visitedOn.localeCompare(right.visitedOn) ||
  left.createdAt.localeCompare(right.createdAt) ||
  left.id - right.id;

const compareParksAlphabetically = (
  left: Pick<PublicVisitsMagnetSummaryPark, "name">,
  right: Pick<PublicVisitsMagnetSummaryPark, "name">,
) => left.name.localeCompare(right.name, "fi-FI");

const buildVisitedMagnetParkGroup = ({
  parks,
  visits,
}: {
  parks: PublicVisitsMagnetSummaryPark[];
  visits: FrontendTimelineVisit[];
}): PublicVisitedMagnetParkGroup => {
  const parksBySlug = new Map(parks.map((park) => [park.slug, park]));
  const visitsByParkSlug = new Map<string, FrontendTimelineVisit[]>();

  for (const visit of visits) {
    const groupedVisits = visitsByParkSlug.get(visit.park.slug) ?? [];
    groupedVisits.push(visit);
    visitsByParkSlug.set(visit.park.slug, groupedVisits);
  }

  const visitedParks = [...visitsByParkSlug.entries()]
    .map(([parkSlug, parkVisits]) => {
      const sortedVisits = [...parkVisits].sort(compareVisitsByFirstMagnet);
      const firstVisit = sortedVisits[0];

      if (!firstVisit) {
        return null;
      }

      const parkSummary = parksBySlug.get(parkSlug);

      return {
        firstVisit,
        laterVisits: sortedVisits.slice(1),
        order: 0,
        park: {
          logoUrl: parkSummary?.logo?.url ?? null,
          name: firstVisit.park.name,
          slug: parkSlug,
        },
      } satisfies PublicVisitedMagnetParkItem;
    })
    .filter((park): park is PublicVisitedMagnetParkItem => park !== null)
    .sort(
      (left, right) =>
        compareVisitsByFirstMagnet(left.firstVisit, right.firstVisit) ||
        left.park.name.localeCompare(right.park.name, "fi-FI"),
    )
    .map((park, index) => ({
      ...park,
      order: index + 1,
    }));

  const totalParks = Math.max(parks.length, visitedParks.length);
  const visitedParkCount = visitedParks.length;
  const progressPercent =
    totalParks === 0 ? 0 : Math.min(100, Math.round((visitedParkCount / totalParks) * 100));

  return {
    firstMagnetEarnedOn: visitedParks[0]?.firstVisit.visitedOn ?? null,
    latestMagnetEarnedOn: visitedParks[visitedParks.length - 1]?.firstVisit.visitedOn ?? null,
    progressPercent,
    totalParks,
    visitedParkCount,
    visitedParks,
  };
};

export const buildVisitedMagnetParksModel = (
  visits: FrontendTimelineVisit[],
  parks: PublicVisitsMagnetSummaryPark[],
): PublicVisitedMagnetParksModel => {
  const nationalParks = parks.filter((park) => park.category.slug === NATIONAL_PARK_CATEGORY_SLUG);
  const nationalParksBySlug = new Map(nationalParks.map((park) => [park.slug, park]));
  const otherMagnetPlaces = parks.filter(
    (park) => park.category.slug !== NATIONAL_PARK_CATEGORY_SLUG && park.hasMagnet,
  );
  const otherMagnetPlacesBySlug = new Map(otherMagnetPlaces.map((park) => [park.slug, park]));
  const nationalParkVisits: FrontendTimelineVisit[] = [];
  const otherMagnetPlaceVisits: FrontendTimelineVisit[] = [];

  for (const visit of visits) {
    const matchingNationalPark = nationalParksBySlug.get(visit.park.slug);

    if (matchingNationalPark || visit.park.typeLabel === NATIONAL_PARK_TYPE_LABEL) {
      nationalParkVisits.push(visit);
      continue;
    }

    if (otherMagnetPlacesBySlug.has(visit.park.slug)) {
      otherMagnetPlaceVisits.push(visit);
    }
  }

  const nationalParksGroup = buildVisitedMagnetParkGroup({
    parks: nationalParks,
    visits: nationalParkVisits,
  });
  const otherMagnetPlacesGroup = buildVisitedMagnetParkGroup({
    parks: otherMagnetPlaces,
    visits: otherMagnetPlaceVisits,
  });
  const visitedParkSlugs = new Set([
    ...nationalParksGroup.visitedParks.map((park) => park.park.slug),
    ...otherMagnetPlacesGroup.visitedParks.map((park) => park.park.slug),
  ]);
  const missingParks = [
    ...nationalParks.filter((park) => !visitedParkSlugs.has(park.slug)),
    ...otherMagnetPlaces.filter((park) => !visitedParkSlugs.has(park.slug)),
  ]
    .sort(compareParksAlphabetically)
    .map((park) => ({
      park: {
        logoUrl: park.logo?.url ?? null,
        name: park.name,
        slug: park.slug,
        typeLabel: getParkTypeDisplayName(park),
      },
    }));

  return {
    missingParks,
    nationalParks: nationalParksGroup,
    otherMagnetPlaces: otherMagnetPlacesGroup,
  };
};
