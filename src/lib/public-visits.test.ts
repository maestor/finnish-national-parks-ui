import { describe, expect, it } from "vitest";
import {
  buildPublicVisitsMapModel,
  buildPublicVisitsTimelineModel,
  buildVisitedMagnetParksModel,
  createPublicVisitsHref,
  type FrontendTimelineVisit,
  type PublicVisitsMagnetSummaryPark,
  type PublicVisitsMapPark,
  resolveLegacyPublicVisitsView,
} from "./public-visits";

const createTimelineVisit = (
  overrides: Partial<FrontendTimelineVisit> & { id: number },
): FrontendTimelineVisit => ({
  visitedOn: "2024-06-15",
  route: null,
  createdAt: "2024-06-15T10:00:00Z",
  featuredImage: null,
  imageCount: 0,
  trip: null,
  tripStopOrder: null,
  park: {
    name: "Nuuksio",
    slug: "nuuksio",
    typeLabel: "Kansallispuisto",
  },
  ...overrides,
});

const mapParks: PublicVisitsMapPark[] = [
  {
    slug: "nuuksio",
    name: "Nuuksio",
    markerPoint: { lat: 60.3, lon: 24.5 },
  },
  {
    slug: "pallas-yllastunturi",
    name: "Pallas-Yllästunturi",
    markerPoint: { lat: 68.1, lon: 24.0 },
  },
];

const magnetSummaryParks: PublicVisitsMagnetSummaryPark[] = [
  {
    slug: "nuuksio",
    name: "Nuuksio",
    category: { name: "Kansallispuistot", slug: "national-park" },
    displayTypeName: null,
    hasMagnet: true,
    logo: {
      key: "nuuksio-logo",
      updatedAt: "2024-01-01T00:00:00Z",
      url: "https://example.com/nuuksio-logo.png",
    },
    type: { code: 1, id: 1, name: "Kansallispuisto", slug: "national-park" },
  },
  {
    slug: "pallas-yllastunturi",
    name: "Pallas-Yllästunturi",
    category: { name: "Kansallispuistot", slug: "national-park" },
    displayTypeName: null,
    hasMagnet: true,
    logo: null,
    type: { code: 1, id: 1, name: "Kansallispuisto", slug: "national-park" },
  },
  {
    slug: "kolovesi",
    name: "Kolovesi",
    category: { name: "Kansallispuistot", slug: "national-park" },
    displayTypeName: null,
    hasMagnet: true,
    logo: null,
    type: { code: 1, id: 1, name: "Kansallispuisto", slug: "national-park" },
  },
  {
    slug: "repovesi",
    name: "Repovesi",
    category: { name: "Kansallispuistot", slug: "national-park" },
    displayTypeName: null,
    hasMagnet: true,
    logo: null,
    type: { code: 1, id: 1, name: "Kansallispuisto", slug: "national-park" },
  },
  {
    slug: "sipoonkorpi-trail",
    name: "Sipoonkorven reitti",
    category: { name: "Polut ja reitit", slug: "trails-and-routes" },
    displayTypeName: null,
    hasMagnet: false,
    logo: null,
    type: { code: 7, id: 7, name: "Retkeilyreitti", slug: "hiking-trail" },
  },
  {
    slug: "seurasaari",
    name: "Seurasaari",
    category: { name: "Historia-alueet", slug: "cultural-history-area" },
    displayTypeName: null,
    hasMagnet: true,
    logo: {
      key: "seurasaari-logo",
      updatedAt: "2024-01-01T00:00:00Z",
      url: "https://example.com/seurasaari-logo.png",
    },
    type: { code: 2, id: 2, name: "Historiakohde", slug: "cultural-history-area" },
  },
  {
    slug: "teijo",
    name: "Teijo",
    category: { name: "Retkeilyalueet", slug: "outdoor-recreation-area" },
    displayTypeName: null,
    hasMagnet: true,
    logo: null,
    type: { code: 3, id: 3, name: "Retkeilyalue", slug: "outdoor-recreation-area" },
  },
];

describe("resolveLegacyPublicVisitsView", () => {
  it("defaults to the timeline view for missing, unknown, or empty params", () => {
    expect(resolveLegacyPublicVisitsView(undefined)).toBe("timeline");
    expect(resolveLegacyPublicVisitsView("")).toBe("timeline");
    expect(resolveLegacyPublicVisitsView("timeline")).toBe("timeline");
    expect(resolveLegacyPublicVisitsView("bogus")).toBe("timeline");
  });

  it("resolves the map view only for the explicit map param", () => {
    expect(resolveLegacyPublicVisitsView("map")).toBe("map");
    expect(resolveLegacyPublicVisitsView("parks")).toBe("parks");
    expect(resolveLegacyPublicVisitsView(["map", "timeline"])).toBe("map");
    expect(resolveLegacyPublicVisitsView(["bogus", "map"])).toBe("timeline");
  });
});

describe("createPublicVisitsHref", () => {
  it("keeps timeline URLs free of the view param", () => {
    expect(createPublicVisitsHref({})).toBe("/kaynnit");
    expect(createPublicVisitsHref({ view: "timeline" })).toBe("/kaynnit");
    expect(createPublicVisitsHref({ year: 2024, month: 6, view: "timeline" })).toBe(
      "/kaynnit?year=2024&month=6",
    );
  });

  it("keeps map URLs year-only even when a month is present", () => {
    expect(createPublicVisitsHref({ view: "map" })).toBe("/kaynnit/kartta");
    expect(createPublicVisitsHref({ year: 2024, view: "map" })).toBe("/kaynnit/kartta?year=2024");
    expect(createPublicVisitsHref({ year: 2024, month: 6, view: "map" })).toBe(
      "/kaynnit/kartta?year=2024",
    );
  });

  it("keeps the national parks view free of year and month filters", () => {
    expect(createPublicVisitsHref({ view: "parks" })).toBe("/kaynnit/magneettijahti");
    expect(createPublicVisitsHref({ year: 2024, view: "parks" })).toBe("/kaynnit/magneettijahti");
    expect(createPublicVisitsHref({ year: 2024, month: 6, view: "parks" })).toBe(
      "/kaynnit/magneettijahti",
    );
  });
});

describe("buildPublicVisitsMapModel", () => {
  const visits: FrontendTimelineVisit[] = [
    createTimelineVisit({ id: 1, visitedOn: "2023-07-10" }),
    createTimelineVisit({ id: 2, visitedOn: "2024-06-15" }),
    createTimelineVisit({ id: 3, visitedOn: "2024-08-20" }),
    createTimelineVisit({
      id: 4,
      visitedOn: "2024-06-01",
      park: {
        name: "Pallas-Yllästunturi",
        slug: "pallas-yllastunturi",
        typeLabel: "Kansallispuisto",
      },
    }),
    // A hidden park is absent from the map summary: the visit stays in the
    // timeline counts but cannot be placed on the map.
    createTimelineVisit({
      id: 5,
      visitedOn: "2024-09-05",
      park: {
        name: "Piilotettu",
        slug: "piilotettu",
        typeLabel: "Kansallispuisto",
      },
    }),
  ];

  it("aggregates one marker per visited park with coordinates, counts, and visit years", () => {
    const markers = buildPublicVisitsMapModel(visits, mapParks, {
      selectedYear: null,
      selectedMonth: null,
    });

    expect(markers).toEqual([
      {
        slug: "nuuksio",
        name: "Nuuksio",
        coordinates: { lat: 60.3, lon: 24.5 },
        visitCount: 3,
        years: [2023, 2024],
      },
      {
        slug: "pallas-yllastunturi",
        name: "Pallas-Yllästunturi",
        coordinates: { lat: 68.1, lon: 24.0 },
        visitCount: 1,
        years: [2024],
      },
    ]);
  });

  it("skips visits whose park is missing from the map summary", () => {
    const markers = buildPublicVisitsMapModel(visits, mapParks, {
      selectedYear: null,
      selectedMonth: null,
    });

    expect(markers.some((marker) => marker.slug === "piilotettu")).toBe(false);
  });

  it("filters markers by the selected year and month", () => {
    const yearMarkers = buildPublicVisitsMapModel(visits, mapParks, {
      selectedYear: 2024,
      selectedMonth: null,
    });

    expect(
      yearMarkers.map((marker) => ({ slug: marker.slug, visitCount: marker.visitCount })),
    ).toEqual([
      { slug: "nuuksio", visitCount: 2 },
      { slug: "pallas-yllastunturi", visitCount: 1 },
    ]);
    expect(yearMarkers[0]?.years).toEqual([2024]);

    const monthMarkers = buildPublicVisitsMapModel(visits, mapParks, {
      selectedYear: 2024,
      selectedMonth: 6,
    });

    expect(monthMarkers.map((marker) => marker.slug)).toEqual(["nuuksio", "pallas-yllastunturi"]);
  });

  it("sorts markers by visit count and then by Finnish park name", () => {
    const markers = buildPublicVisitsMapModel(visits, mapParks, {
      selectedYear: 2024,
      selectedMonth: 6,
    });

    expect(markers[0]?.visitCount).toBeGreaterThanOrEqual(markers[1]?.visitCount ?? 0);
  });

  it("returns no markers when nothing matches the selection", () => {
    expect(
      buildPublicVisitsMapModel(visits, mapParks, { selectedYear: 2025, selectedMonth: null }),
    ).toEqual([]);
  });
});

describe("buildPublicVisitsTimelineModel", () => {
  it("groups trips into one timeline item positioned by the latest trip visit", () => {
    const model = buildPublicVisitsTimelineModel(
      [
        createTimelineVisit({
          id: 1,
          visitedOn: "2024-06-15",
          trip: { id: 7, name: "Kesaretki", slug: "kesaretki" },
        }),
        createTimelineVisit({
          id: 2,
          visitedOn: "2024-06-18",
          route: "Harjupolku",
          imageCount: 2,
          trip: { id: 7, name: "Kesaretki", slug: "kesaretki" },
        }),
        createTimelineVisit({
          id: 3,
          visitedOn: "2024-06-20",
          park: {
            name: "Repovesi",
            slug: "repovesi",
            typeLabel: "Kansallispuisto",
          },
        }),
      ],
      {
        selectedYear: null,
        selectedMonth: null,
      },
    );

    expect(model.filteredVisits).toHaveLength(3);
    expect(model.sections).toHaveLength(1);
    expect(model.sections[0]?.months).toHaveLength(1);
    expect(model.sections[0]?.months[0]?.items).toHaveLength(2);

    const [latestLooseVisit, groupedTrip] = model.sections[0]?.months[0]?.items ?? [];

    expect(latestLooseVisit).toMatchObject({
      kind: "visit",
      visit: {
        id: 3,
      },
    });
    expect(groupedTrip).toMatchObject({
      kind: "trip",
      tripId: 7,
      name: "Kesaretki",
      slug: "kesaretki",
      visitCount: 2,
      imageCount: 2,
      dateRange: {
        start: "2024-06-15",
        end: "2024-06-18",
      },
      latestVisit: {
        id: 2,
      },
    });

    if (groupedTrip?.kind !== "trip") {
      throw new Error("Expected grouped trip item");
    }

    expect(groupedTrip.visits.map((visit) => visit.id)).toEqual([2, 1]);
  });

  it("shows grouped trip visits in reverse stop order to match the newest-first timeline", () => {
    const model = buildPublicVisitsTimelineModel(
      [
        createTimelineVisit({
          id: 1,
          visitedOn: "2024-06-15",
          createdAt: "2024-06-15T09:00:00Z",
          trip: { id: 7, name: "Kesaretki", slug: "kesaretki" },
          tripStopOrder: 2,
        }),
        createTimelineVisit({
          id: 2,
          visitedOn: "2024-06-15",
          createdAt: "2024-06-15T12:00:00Z",
          park: {
            name: "Pallas-Yllästunturi",
            slug: "pallas-yllastunturi",
            typeLabel: "Kansallispuisto",
          },
          trip: { id: 7, name: "Kesaretki", slug: "kesaretki" },
          tripStopOrder: 1,
        }),
      ],
      {
        selectedYear: null,
        selectedMonth: null,
      },
    );

    const groupedTrip = model.sections[0]?.months[0]?.items[0];

    if (groupedTrip?.kind !== "trip") {
      throw new Error("Expected grouped trip item");
    }

    expect(groupedTrip.visits.map((visit) => visit.id)).toEqual([1, 2]);
  });

  it("shows cross-year trip visits newest first while keeping the full date range", () => {
    const model = buildPublicVisitsTimelineModel(
      [
        createTimelineVisit({
          id: 1,
          visitedOn: "2024-12-30",
          trip: { id: 7, name: "Uudenvuoden reissu", slug: "uudenvuoden-reissu" },
        }),
        createTimelineVisit({
          id: 2,
          visitedOn: "2025-01-02",
          park: {
            name: "Oulanka",
            slug: "oulanka",
            typeLabel: "Kansallispuisto",
          },
          trip: { id: 7, name: "Uudenvuoden reissu", slug: "uudenvuoden-reissu" },
        }),
      ],
      {
        selectedYear: null,
        selectedMonth: null,
      },
    );

    const groupedTrip = model.sections[0]?.months[0]?.items[0];

    if (groupedTrip?.kind !== "trip") {
      throw new Error("Expected grouped trip item");
    }

    expect(groupedTrip.dateRange).toEqual({
      start: "2024-12-30",
      end: "2025-01-02",
    });
    expect(groupedTrip.visits.map((visit) => visit.id)).toEqual([2, 1]);
  });

  it("keeps only the matching year slice inside a trip when filtered", () => {
    const model = buildPublicVisitsTimelineModel(
      [
        createTimelineVisit({
          id: 1,
          visitedOn: "2024-12-30",
          trip: { id: 7, name: "Uudenvuoden reissu", slug: "uudenvuoden-reissu" },
        }),
        createTimelineVisit({
          id: 2,
          visitedOn: "2025-01-02",
          park: {
            name: "Oulanka",
            slug: "oulanka",
            typeLabel: "Kansallispuisto",
          },
          trip: { id: 7, name: "Uudenvuoden reissu", slug: "uudenvuoden-reissu" },
        }),
      ],
      {
        selectedYear: 2025,
        selectedMonth: null,
      },
    );

    expect(model.filteredVisits).toHaveLength(1);
    expect(model.sections).toHaveLength(1);
    expect(model.sections[0]?.year).toBe(2025);

    const groupedTrip = model.sections[0]?.months[0]?.items[0];

    expect(groupedTrip).toMatchObject({
      kind: "trip",
      tripId: 7,
      slug: "uudenvuoden-reissu",
      visitCount: 1,
      dateRange: {
        start: "2025-01-02",
        end: "2025-01-02",
      },
    });

    if (groupedTrip?.kind !== "trip") {
      throw new Error("Expected grouped trip item");
    }

    expect(groupedTrip.visits.map((visit) => visit.id)).toEqual([2]);
  });
});

describe("buildVisitedMagnetParksModel", () => {
  it("sorts missing parks alphabetically across national and other place types", () => {
    const model = buildVisitedMagnetParksModel(
      [],
      [
        ...magnetSummaryParks,
        {
          slug: "aakkonen",
          name: "Aakkonen",
          category: { name: "Retkeilyalueet", slug: "outdoor-recreation-area" },
          displayTypeName: null,
          hasMagnet: true,
          logo: null,
          type: { code: 3, id: 3, name: "Retkeilyalue", slug: "outdoor-recreation-area" },
        },
      ],
    );

    expect(model.missingParks.map((park) => park.park.name)).toEqual([
      "Aakkonen",
      "Kolovesi",
      "Nuuksio",
      "Pallas-Yllästunturi",
      "Repovesi",
      "Seurasaari",
      "Teijo",
    ]);
  });

  it("groups visited parks into national parks and other magnet places", () => {
    const model = buildVisitedMagnetParksModel(
      [
        createTimelineVisit({
          id: 1,
          visitedOn: "2018-06-10",
          createdAt: "2018-06-10T10:00:00Z",
        }),
        createTimelineVisit({
          id: 2,
          visitedOn: "2021-07-12",
          createdAt: "2021-07-12T10:00:00Z",
        }),
        createTimelineVisit({
          id: 3,
          visitedOn: "2019-08-20",
          createdAt: "2019-08-20T10:00:00Z",
          park: {
            name: "Pallas-Yllästunturi",
            slug: "pallas-yllastunturi",
            typeLabel: "Kansallispuisto",
          },
        }),
        createTimelineVisit({
          id: 4,
          visitedOn: "2020-09-01",
          createdAt: "2020-09-01T10:00:00Z",
          park: {
            name: "Piilotettu",
            slug: "piilotettu",
            typeLabel: "Kansallispuisto",
          },
        }),
        createTimelineVisit({
          id: 5,
          visitedOn: "2022-06-15",
          createdAt: "2022-06-15T10:00:00Z",
          park: {
            name: "Seurasaari",
            slug: "seurasaari",
            typeLabel: "Historiakohde",
          },
        }),
        createTimelineVisit({
          id: 6,
          visitedOn: "2023-04-04",
          createdAt: "2023-04-04T10:00:00Z",
          park: {
            name: "Seurasaari",
            slug: "seurasaari",
            typeLabel: "Historiakohde",
          },
        }),
        createTimelineVisit({
          id: 7,
          visitedOn: "2024-07-07",
          createdAt: "2024-07-07T10:00:00Z",
          park: {
            name: "Sipoonkorven reitti",
            slug: "sipoonkorpi-trail",
            typeLabel: "Retkeilyreitti",
          },
        }),
        createTimelineVisit({
          id: 8,
          visitedOn: "2021-05-20",
          createdAt: "2021-05-20T10:00:00Z",
          park: {
            name: "Piilotettu muu",
            slug: "piilotettu-muu",
            typeLabel: "Luontokohde",
          },
        }),
      ],
      magnetSummaryParks,
    );

    expect(model.nationalParks.totalParks).toBe(4);
    expect(model.nationalParks.visitedParkCount).toBe(3);
    expect(model.nationalParks.progressPercent).toBe(75);
    expect(model.nationalParks.firstMagnetEarnedOn).toBe("2018-06-10");
    expect(model.nationalParks.latestMagnetEarnedOn).toBe("2020-09-01");
    expect(model.nationalParks.visitedParks.map((park) => park.park.slug)).toEqual([
      "nuuksio",
      "pallas-yllastunturi",
      "piilotettu",
    ]);

    expect(model.nationalParks.visitedParks[0]).toMatchObject({
      order: 1,
      park: {
        slug: "nuuksio",
        logoUrl: "https://example.com/nuuksio-logo.png",
      },
      firstVisit: {
        id: 1,
      },
    });
    expect(model.nationalParks.visitedParks[0]?.laterVisits.map((visit) => visit.id)).toEqual([2]);

    expect(model.nationalParks.visitedParks[1]).toMatchObject({
      order: 2,
      park: {
        slug: "pallas-yllastunturi",
        logoUrl: null,
      },
    });

    expect(model.nationalParks.visitedParks[2]).toMatchObject({
      order: 3,
      park: {
        slug: "piilotettu",
        logoUrl: null,
      },
    });

    expect(model.otherMagnetPlaces.totalParks).toBe(2);
    expect(model.otherMagnetPlaces.visitedParkCount).toBe(1);
    expect(model.otherMagnetPlaces.progressPercent).toBe(50);
    expect(model.otherMagnetPlaces.firstMagnetEarnedOn).toBe("2022-06-15");
    expect(model.otherMagnetPlaces.latestMagnetEarnedOn).toBe("2022-06-15");
    expect(model.otherMagnetPlaces.visitedParks.map((park) => park.park.slug)).toEqual([
      "seurasaari",
    ]);
    expect(model.otherMagnetPlaces.visitedParks[0]).toMatchObject({
      order: 1,
      park: {
        slug: "seurasaari",
        logoUrl: "https://example.com/seurasaari-logo.png",
      },
    });
    expect(model.otherMagnetPlaces.visitedParks[0]?.laterVisits.map((visit) => visit.id)).toEqual([
      6,
    ]);
    expect(model.missingParks.map((park) => park.park.slug)).toEqual([
      "kolovesi",
      "repovesi",
      "teijo",
    ]);
    expect(model.missingParks.map((park) => park.park.typeLabel)).toEqual([
      "Kansallispuisto",
      "Kansallispuisto",
      "Retkeilyalue",
    ]);
  });
});
