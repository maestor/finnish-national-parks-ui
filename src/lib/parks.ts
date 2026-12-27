import type { paths } from "./api-types";

export type Park =
  paths["/api/parks"]["get"]["responses"][200]["content"]["application/json"]["parks"][number];

type PublicMapSummaryPark =
  paths["/api/map-summary"]["get"]["responses"][200]["content"]["application/json"]["parks"][number];

export type ParkSearchResult =
  paths["/api/parks/search"]["get"]["responses"][200]["content"]["application/json"]["parks"][number];

export type CombinedSearchIndex =
  paths["/api/search"]["get"]["responses"][200]["content"]["application/json"];

export type AdminParkVisibilityResponse =
  paths["/api/admin/parks/visibility"]["get"]["responses"][200]["content"]["application/json"];

export type AdminVisibilityPark = AdminParkVisibilityResponse["visibleParks"][number];
export type AdminLinkedTrail = NonNullable<AdminParkVisibilityResponse["linkedTrails"]>[number];

export type AdminLinkedArea = NonNullable<AdminParkVisibilityResponse["linkedAreas"]>[number];
export type ParkAreaList =
  paths["/api/admin/parks/{slug}/subareas"]["get"]["responses"][200]["content"]["application/json"];

export type VisitLocationChoices =
  paths["/api/admin/parks/{slug}/visit-trails"]["get"]["responses"][200]["content"]["application/json"];

export type ParkDetail =
  paths["/api/parks/{slug}"]["get"]["responses"][200]["content"]["application/json"];

export type ParkUpdateRequest = NonNullable<
  paths["/api/parks/{slug}"]["patch"]["requestBody"]
>["content"]["application/json"];

export type ParkUpdateResponse =
  paths["/api/parks/{slug}"]["patch"]["responses"][200]["content"]["application/json"];

export type ParkTypeSlug = Park["type"]["slug"];
export type ParkCategorySlug = Park["category"]["slug"];

export type ParkVisits =
  paths["/api/parks/{slug}/visits"]["get"]["responses"][200]["content"]["application/json"];

export type VisitedSummary = ParkVisits["visitedSummary"];

export type Visit = ParkVisits["visits"][number];

export type VisitCreateRequest = NonNullable<
  paths["/api/parks/{slug}/visits"]["post"]["requestBody"]
>["content"]["application/json"];

export type VisitWithPark =
  paths["/api/visits"]["get"]["responses"][200]["content"]["application/json"]["visits"][number];

export type AdminVisitWithPark =
  paths["/api/admin/visits"]["get"]["responses"][200]["content"]["application/json"]["visits"][number];

export type AdminParkVisits =
  paths["/api/admin/parks/{slug}/visits"]["get"]["responses"][200]["content"]["application/json"];

export type VisitUpdateRequest = NonNullable<
  paths["/api/visits/{id}"]["patch"]["requestBody"]
>["content"]["application/json"];

export type VisitImage = Visit["images"][number];

type ParkMapRequiredFields = Pick<
  Park,
  | "slug"
  | "name"
  | "address"
  | "locationLabel"
  | "postalCode"
  | "postalOffice"
  | "type"
  | "displayTypeName"
  | "markerPoint"
  | "boundingBox"
  | "hasMagnet"
>;

type OptionalParkMapFields = Pick<
  Park,
  "areaKm2" | "lengthKm" | "establishmentYear" | "logo" | "parkUrl" | "map"
>;

export type MapPark = ParkMapRequiredFields &
  Partial<OptionalParkMapFields> & {
    visitedSummary: VisitedSummary;
  } & Pick<PublicMapSummaryPark, "lastVisitId">;

export type FilterableMapPark = MapPark & Pick<Park, "category">;

export type AdminMapPark = AdminVisibilityPark &
  Pick<Park, "hasMagnet"> &
  Partial<OptionalParkMapFields> & {
    removed: boolean;
    visitedSummary: VisitedSummary;
  };

export const toAdminMapParks = (
  parks: AdminVisibilityPark[],
  removedParks: AdminVisibilityPark[],
): AdminMapPark[] => {
  // The lightweight admin visibility endpoint does not include magnet metadata.
  // National parks always have magnets; other places default to false here until
  // the visibility payload is extended similarly.
  const visible = parks.map((park) => ({
    ...park,
    hasMagnet: park.type.slug === "national-park",
    visitedSummary: createEmptyVisitedSummary(),
    removed: false,
  }));
  const removed = removedParks.map((park) => ({
    ...park,
    hasMagnet: park.type.slug === "national-park",
    visitedSummary: createEmptyVisitedSummary(),
    removed: true,
  }));
  return [...visible, ...removed];
};

export const getAdminMarkerColor = (park: AdminMapPark): string => {
  if (park.removed) {
    return "#ef4444";
  }
  return getVisitStatusColor(park);
};

type ParkTypeDisplayNameSource = {
  displayTypeName?: string | null;
  type: Pick<Park["type"], "name">;
};

export const createEmptyVisitedSummary = (): VisitedSummary => ({
  lastVisitedOn: null,
  visitCount: 0,
  visited: false,
});

export const buildVisitedSummaryByParkSlug = (
  visits: VisitWithPark[],
): Map<string, VisitedSummary> => {
  const visitedSummaryByParkSlug = new Map<string, VisitedSummary>();

  for (const visit of visits) {
    const currentSummary =
      visitedSummaryByParkSlug.get(visit.park.slug) ?? createEmptyVisitedSummary();
    const nextLastVisitedOn =
      currentSummary.lastVisitedOn === null || visit.visitedOn > currentSummary.lastVisitedOn
        ? visit.visitedOn
        : currentSummary.lastVisitedOn;

    visitedSummaryByParkSlug.set(visit.park.slug, {
      visited: true,
      visitCount: currentSummary.visitCount + 1,
      lastVisitedOn: nextLastVisitedOn,
    });
  }

  return visitedSummaryByParkSlug;
};

export const mergeParksWithVisitSummaries = (parks: Park[], visits: VisitWithPark[]): MapPark[] => {
  const visitedSummaryByParkSlug = buildVisitedSummaryByParkSlug(visits);

  return parks.map((park) => ({
    ...park,
    visitedSummary: visitedSummaryByParkSlug.get(park.slug) ?? createEmptyVisitedSummary(),
  }));
};

const parkAreaNumberFormat = new Intl.NumberFormat("fi-FI", { maximumFractionDigits: 2 });
const smallestDisplayedAreaKm2 = 0.01;

export const formatParkAreaValue = (areaKm2: number): string =>
  areaKm2 > 0 && areaKm2 < smallestDisplayedAreaKm2
    ? `<${parkAreaNumberFormat.format(smallestDisplayedAreaKm2)}`
    : parkAreaNumberFormat.format(areaKm2);

export const getParkTypeDisplayName = (park: ParkTypeDisplayNameSource): string =>
  park.displayTypeName ?? park.type.name;

export const getVisitStatusColor = (park: MapPark): string => {
  if (park.visitedSummary.visited) {
    return "#16a34a";
  }
  return "#64748b";
};

export type ParkImageCandidate =
  paths["/api/admin/parks/{slug}/featured-image"]["get"]["responses"][200]["content"]["application/json"]["featuredImage"];
export type ParkImageSelection = NonNullable<ParkImageCandidate>;

export type ParkFeaturedImageSettings =
  paths["/api/admin/parks/{slug}/featured-image"]["get"]["responses"][200]["content"]["application/json"];
