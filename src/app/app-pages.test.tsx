import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@/components/providers/snackbar-provider";
import { ApiError, apiAuthFetch, apiFetch, apiPublicFetch } from "@/lib/api";
import type {
  AdminLinkedTrail,
  AdminVisibilityPark,
  Park,
  Visit,
  VisitWithPark,
} from "@/lib/parks";
import type { FrontendTimelineVisit } from "@/lib/public-visits";
import HomePage, { generateMetadata as generateHomeMetadata } from "./(user)/[[...path]]/page";
import PublicDateRangeReviewPage, {
  generateMetadata as generatePublicDateRangeReviewMetadata,
} from "./(user)/date-range-review/share/[shareId]/page";
import PublicVisitsMapPage, {
  generateMetadata as generatePublicVisitsMapMetadata,
} from "./(user)/kaynnit/kartta/page";
import PublicVisitsMagnetHuntPage, {
  generateMetadata as generatePublicVisitsMagnetHuntMetadata,
} from "./(user)/kaynnit/magneettijahti/page";
import PublicVisitsPage, {
  generateMetadata as generatePublicVisitsMetadata,
} from "./(user)/kaynnit/page";
import UserLayout from "./(user)/layout";
import PublicMapError from "./(user)/paikat/[[...path]]/error";
import ParksMapPage, {
  generateMetadata as generateParksMapMetadata,
} from "./(user)/paikat/[[...path]]/page";
import PublicParkError from "./(user)/paikka/[slug]/error";
import ParkDetailPage, {
  generateMetadata as generateParkDetailMetadata,
} from "./(user)/paikka/[slug]/page";
import AuthenticatedParkPage, {
  generateMetadata as generateAuthenticatedParkMetadata,
} from "./(user)/park-access/[slug]/page";
import PublicTripArchiveError from "./(user)/retket/[[...path]]/error";
import PublicTripsPage, {
  generateMetadata as generatePublicTripsMetadata,
} from "./(user)/retket/[[...path]]/page";
import TripPlannerRoutePage, {
  generateMetadata as generateTripPlannerMetadata,
} from "./(user)/trip-planner/page";
import PublicYearReviewPage, {
  generateMetadata as generatePublicYearReviewMetadata,
} from "./(user)/year-review/share/[shareId]/page";
import ControlPanelDateRangeReviewPage, {
  generateMetadata as generateControlPanelDateRangeReviewMetadata,
} from "./control-panel/date-range-review/page";
import ControlPanelLayout from "./control-panel/layout";
import ControlPanelPage, {
  generateMetadata as generateControlPanelMetadata,
} from "./control-panel/page";
import EditParkPage, {
  generateMetadata as generateEditParkMetadata,
} from "./control-panel/parks/[slug]/edit/page";
import ParksPage, { generateMetadata as generateParksMetadata } from "./control-panel/parks/page";
import EditTripPage, {
  generateMetadata as generateEditTripMetadata,
} from "./control-panel/trips/[id]/edit/page";
import TripPreviewPage, {
  generateMetadata as generateTripPreviewMetadata,
} from "./control-panel/trips/[id]/preview/page";
import NewTripPage, {
  generateMetadata as generateNewTripMetadata,
} from "./control-panel/trips/new/page";
import TripsPage, { generateMetadata as generateTripsMetadata } from "./control-panel/trips/page";
import EditVisitPage, {
  generateMetadata as generateEditVisitMetadata,
} from "./control-panel/visits/[id]/edit/page";
import VisitPreviewPage, {
  generateMetadata as generateVisitPreviewMetadata,
} from "./control-panel/visits/[id]/preview/page";
import NewVisitPage, {
  generateMetadata as generateNewVisitMetadata,
} from "./control-panel/visits/new/page";
import VisitsPage, {
  generateMetadata as generateVisitsMetadata,
} from "./control-panel/visits/page";
import ControlPanelYearReviewPage, {
  generateMetadata as generateControlPanelYearReviewMetadata,
} from "./control-panel/year-review/page";
import LoginPage from "./login/page";
import NotFoundPage from "./not-found";
import PublicTripRoutePage, {
  generateMetadata as generatePublicTripMetadata,
} from "./retki/[slug]/page";

const { connectionMock, mockNotFound, mockWriteText } = vi.hoisted(() => ({
  connectionMock: vi.fn(async () => undefined),
  mockNotFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  mockWriteText: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");

  return {
    ...actual,
    apiAuthFetch: vi.fn(),
    apiFetch: vi.fn(),
    apiPublicFetch: vi.fn(),
  };
});

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(async (namespace?: string) => {
    return (key: string, values?: Record<string, string>) => {
      if (namespace === "metadata" && key === "parkDescription" && values?.park) {
        return `Tarkastele paikan ${values.park} tietoja ja vierailuja Reissuvihkossa.`;
      }

      if (namespace === "park" && key === "areaSize" && values?.size !== undefined) {
        return `${values.size} km²`;
      }

      return namespace ? `${namespace}.${key}` : key;
    };
  }),
}));

vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");

  return {
    ...actual,
    connection: connectionMock,
  };
});

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(window.location.search),
  unstable_rethrow: () => undefined,
  useRouter: () => ({ push: vi.fn() }),
  notFound: mockNotFound,
  permanentRedirect: (path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  },
}));

vi.mock("@/components/map/park-explorer", () => ({
  ParkExplorer: ({ parks, error }: { parks: Park[]; error?: string | null }) => (
    <div data-testid="park-explorer">
      parks:{parks.length}|error:{error ?? "none"}
    </div>
  ),
}));

vi.mock("@/components/map/park-boundary-map", () => ({
  ParkBoundaryMap: ({ parkName }: { parkName: string }) => (
    <div data-testid="park-boundary-map">{parkName}</div>
  ),
}));

vi.mock("@/components/park/visit-accordion", () => ({
  VisitAccordion: ({
    visits,
    isEditable,
    initialOpenVisitId,
  }: {
    visits: { id: number }[];
    isEditable?: boolean;
    initialOpenVisitId?: number | null;
  }) => (
    <div data-testid="visit-accordion">
      visits:{visits.length}|editable:{String(isEditable)}|open:{initialOpenVisitId ?? "none"}
    </div>
  ),
}));

vi.mock("@/components/park/park-admin-controls", () => ({
  ParkAdminControlsProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  ParkVisibilityBadge: () => null,
  ParkEditLink: () => null,
  ParkAdminSection: () => <div data-testid="park-admin-section" />,
}));

vi.mock("@/components/visits/public-visits-timeline", () => ({
  PublicVisitsTimeline: ({
    totalCount,
    filteredCount,
    selectedYear,
    selectedMonth,
    error,
    view,
    mapMarkers,
  }: {
    totalCount: number;
    filteredCount: number;
    selectedYear: number | null;
    selectedMonth: number | null;
    error?: string | null;
    view?: "timeline" | "map";
    mapMarkers?: { slug: string; visitCount: number }[];
  }) => (
    <div data-testid="public-visits-timeline">
      total:{totalCount}|filtered:{filteredCount}|year:{selectedYear ?? "all"}|month:
      {selectedMonth ?? "all"}|error:
      {error ?? "none"}|view:{view ?? "timeline"}|markers:
      {mapMarkers?.length ?? 0}|top:
      {mapMarkers?.[0] ? `${mapMarkers[0].slug}:${mapMarkers[0].visitCount}` : "none"}
    </div>
  ),
}));

vi.mock("@/components/trip-planner/trip-planner-page", () => ({
  TripPlannerPage: () => <div data-testid="trip-planner-page">trip-planner</div>,
}));

vi.mock("@/components/trips/public-trip-page", () => ({
  PublicTripPage: ({ trip }: { trip: { slug: string; visitCount: number } }) => (
    <div data-testid="public-trip-page">
      slug:{trip.slug}|visits:{trip.visitCount}
    </div>
  ),
}));

vi.mock("@/components/trips/trip-archive-page", () => ({
  TripArchivePage: ({ initialResponse }: { initialResponse: { total: number } | null }) => (
    <div data-testid="trip-archive-page">total:{initialResponse?.total ?? "none"}</div>
  ),
}));

vi.mock("@/components/year-review/year-review-story", () => ({
  YearReviewStory: ({
    mode,
    publishedAt,
    story,
  }: {
    mode: "preview" | "public";
    publishedAt?: string | null;
    story: { cards: { kind: string }[]; summary: { visitCount: number }; year: number };
  }) => (
    <div data-testid="year-review-story">
      mode:{mode}|year:{story.year}|visits:{story.summary.visitCount}|cards:{story.cards.length}
      |published:
      {publishedAt ?? "none"}
    </div>
  ),
}));

vi.mock("@/components/date-range-review/date-range-review-story", () => ({
  DateRangeReviewStory: ({
    mode,
    overview,
    publishedAt,
    story,
  }: {
    mode: "preview" | "public";
    overview: { name: string };
    publishedAt?: string | null;
    story: { cards: { kind: string }[]; summary: { visitCount: number } };
  }) => (
    <div data-testid="date-range-review-story">
      mode:{mode}|name:{overview.name}|visits:{story.summary.visitCount}|cards:{story.cards.length}
      |published:
      {publishedAt ?? "none"}
    </div>
  ),
}));

vi.mock("@/components/date-range-review/date-range-review-share-list", () => ({
  DateRangeReviewShareList: ({
    shares,
  }: {
    shares: { shareId: string; overview: { name: string } }[];
  }) => (
    <div data-testid="date-range-review-share-list">
      shares:{shares.length}|first:{shares[0]?.overview.name ?? "none"}
    </div>
  ),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    isAuthenticated: false,
    isLoading: false,
    logout: vi.fn(),
    user: null,
  }),
}));
vi.mock("@/components/home/home-intro", () => ({
  HomeIntro: ({
    title,
    summary,
    openMapLabel,
    infoLabel,
  }: {
    title: string;
    summary: string;
    openMapLabel: string;
    infoLabel: string;
  }) => (
    <div data-testid="home-intro">
      title:{title}|summary:{summary}|map:{openMapLabel}|info:{infoLabel}
    </div>
  ),
}));

vi.mock("@/components/home/home-about-section", () => ({
  HomeAboutSection: ({
    title,
    descriptionParagraphs,
    backToStartLabel,
    children,
  }: {
    title: string;
    descriptionParagraphs: string[];
    backToStartLabel: string;
    children?: React.ReactNode;
  }) => (
    <div data-testid="home-about-section">
      title:{title}|paragraphs:{descriptionParagraphs.length}|back:{backToStartLabel}
      {children}
    </div>
  ),
}));

vi.mock("@/components/home/home-social-links", () => ({
  HomeSocialLinks: ({
    linkedInLabel,
    githubUiLabel,
    githubApiLabel,
    copyrightLabel,
  }: {
    linkedInLabel: string;
    githubUiLabel: string;
    githubApiLabel: string;
    copyrightLabel: string;
  }) => (
    <div data-testid="home-social-links">
      linkedin:{linkedInLabel}|ui:{githubUiLabel}|api:{githubApiLabel}|copyright:{copyrightLabel}
    </div>
  ),
}));

vi.mock("@/components/visits/visit-list", () => ({
  VisitList: ({ visits }: { visits: VisitWithPark[] }) => (
    <div data-testid="visit-list">visits:{visits.length}</div>
  ),
}));

vi.mock("@/components/parks/park-list", () => ({
  ParkList: ({
    parks,
    removedParks,
  }: {
    parks: AdminVisibilityPark[];
    removedParks: AdminVisibilityPark[];
  }) => (
    <div data-testid="park-list">
      parks:{parks.length}|removed:{removedParks.length}
    </div>
  ),
}));

vi.mock("@/components/parks/park-management", () => ({
  ParkManagement: ({
    linkedTrails,
    parks,
    removedParks,
  }: {
    linkedTrails: AdminLinkedTrail[];
    parks: AdminVisibilityPark[];
    removedParks: AdminVisibilityPark[];
  }) => (
    <div data-testid="park-management">
      parks:{parks.length}|removed:{removedParks.length}|linked:{linkedTrails.length}
    </div>
  ),
}));

vi.mock("@/components/parks/park-form", () => ({
  ParkForm: ({
    park,
    linkedAreaSlugs,
  }: {
    park: { slug: string; name: string };
    linkedAreaSlugs: string[];
  }) => (
    <div data-testid="park-form">
      slug:{park.slug}|name:{park.name}|areas:{linkedAreaSlugs.join(",")}
    </div>
  ),
}));

vi.mock("@/components/visits/visit-form", () => ({
  VisitForm: ({
    parks,
    visitToEdit,
    defaultParkSlug,
  }: {
    parks: Park[];
    visitToEdit?: { id: number } | undefined;
    defaultParkSlug?: string;
  }) => (
    <div data-testid="visit-form">
      parks:{parks.length}|edit:{visitToEdit?.id ?? "new"}|default:{defaultParkSlug ?? "none"}
    </div>
  ),
}));

vi.mock("@/components/visits/visit-image-section", () => ({
  VisitImageSection: ({ visitId, images }: { visitId: number; images: { id: number }[] }) => (
    <div data-testid="visit-image-section">
      visit:{visitId}|images:{images.length}
    </div>
  ),
}));

vi.mock("@/components/trips/trip-form", () => ({
  TripForm: ({ tripToEdit }: { tripToEdit?: { id: number } | undefined }) => (
    <div data-testid="trip-form">trip:{tripToEdit?.id ?? "new"}</div>
  ),
}));

vi.mock("@/components/trips/trip-management", () => ({
  TripManagement: ({ trips }: { trips: { id: number }[] }) => (
    <div data-testid="trip-management">trips:{trips.length}</div>
  ),
}));

vi.mock("@/components/trips/trip-visit-assignments", () => ({
  TripVisitAssignments: ({ trip, visits }: { trip: { id: number }; visits: { id: number }[] }) => (
    <div data-testid="trip-visit-assignments">
      trip:{trip.id}|visits:{visits.length}
    </div>
  ),
}));

const publicPark = {
  catalogStatus: "active",
  slug: "pallas",
  featuredImage: null,
  hasMagnet: true,
  name: "Pallas-Yllästunturi",
  address: "Pallasjärventie 14, 99300 Muonio",
  areaKm2: 14,
  lengthKm: null,
  displayTypeName: "Maailmanperintökohde",
  locationLabel: "Pallasjärventie 14",
  logo: null,
  parkUrl: "https://example.com/pallas",
  map: null,
  establishmentYear: 1938,
  boundingBox: { minLat: 67, minLon: 23, maxLat: 68, maxLon: 25 },
  markerPoint: { lat: 67.5, lon: 24 },
  category: { name: "Kansallispuistot", slug: "national-park" },
  postalCode: "99300",
  postalOffice: "Muonio",
  type: { code: 1, id: 1, name: "Kansallispuisto", slug: "national-park" },
} as Park;

const adminVisibilityPark = {
  slug: "pallas",
  name: "Pallas-Yllästunturi",
  displayTypeName: "Maailmanperintökohde",
  address: "Pallasjärventie 14, 99300 Muonio",
  locationLabel: "Pallasjärventie 14",
  boundingBox: { minLat: 67, minLon: 23, maxLat: 68, maxLon: 25 },
  markerPoint: { lat: 67.5, lon: 24 },
  postalCode: "99300",
  postalOffice: "Muonio",
  type: { code: 1, id: 1, name: "Kansallispuisto", slug: "national-park" },
} as AdminVisibilityPark;

const personalVisit = {
  id: 10,
  visitedOn: "2024-06-15",
  route: "Huippupolku",
  excludeFromRoute: false,
  author: "Maija",
  location: null,
  note: "Aurinkoinen reissu",
  trip: null,
  tripStopOrder: null,
  createdAt: "2024-06-15T10:00:00Z",
  updatedAt: "2024-06-15T10:00:00Z",
  images: [
    {
      id: 1,
      fullUrl: "https://example.com/full.jpg",
      thumbUrl: "https://example.com/thumb.jpg",
      fullWidth: 1200,
      fullHeight: 800,
      thumbWidth: 400,
      thumbHeight: 267,
      originalName: "kuva.jpg",
      displayOrder: 0,
      createdAt: "2024-06-15T10:00:00Z",
    },
  ],
} satisfies Visit;

const trip = {
  id: 7,
  name: "Keski-Suomen kesaretki",
  slug: "keski-suomen-kesaretki",
  description: "Kolmen paivan kierros kansallispuistoihin.",
  startingPoint: null,
  visitCount: 2,
  dateRange: {
    start: "2024-06-15",
    end: "2024-06-17",
  },
  createdAt: "2024-06-18T10:00:00Z",
  updatedAt: "2024-06-18T10:00:00Z",
};

const publicTrip = {
  ...trip,
  featuredImage: null,
  imageCount: 3,
  stopCount: 1,
  route: {
    success: true,
    error: null,
    data: null,
  },
  itinerary: [
    {
      kind: "visit",
      tripStopOrder: 1,
      visit: {
        id: 11,
        author: null,
        createdAt: "2024-06-15T10:00:00Z",
        excludeFromRoute: false,
        location: null,
        note: null,
        park: {
          name: publicPark.name,
          slug: publicPark.slug,
          markerPoint: publicPark.markerPoint,
          typeLabel: "Maailmanperintökohde",
        },
        route: personalVisit.route,
        updatedAt: "2024-06-15T10:00:00Z",
        visitedOn: "2024-06-15",
        imageCount: 1,
      },
    },
  ],
};

const visitWithPark = {
  ...personalVisit,
  trip: {
    id: trip.id,
    name: trip.name,
    slug: trip.slug,
  },
  location: null,
  tripStopOrder: 1,
  park: {
    name: publicPark.name,
    slug: publicPark.slug,
  },
} satisfies VisitWithPark;

const timelineVisit = {
  id: personalVisit.id,
  visitedOn: personalVisit.visitedOn,
  route: personalVisit.route,
  createdAt: personalVisit.createdAt,
  featuredImage: null,
  imageCount: personalVisit.images.length,
  trip: null,
  tripStopOrder: null,
  park: {
    name: publicPark.name,
    slug: publicPark.slug,
    typeLabel: "Maailmanperintökohde",
  },
} satisfies FrontendTimelineVisit;

const yearReviewShareId = "93d27350-b7a4-48ba-a93f-16f38d44aa03";

const yearReviewStory = {
  visitMap: {
    destinations: [{ name: "Pallas-Yllästunturi", point: { lat: 68.0, lon: 24.1 } }],
    events: [{ destination: 0, month: 6, day: 15 }],
  },
  year: 2024,
  summary: {
    activeMonthCount: 1,
    distinctParkCount: 1,
    imageCount: 2,
    newParkCount: 1,
    revisitedParkCount: 0,
    visitCount: 1,
    visitsBySeason: {
      autumn: 0,
      spring: 1,
      summer: 0,
      winter: 0,
    },
  },
  cards: [
    {
      kind: "intro",
      primaryStat: {
        key: "visitCount",
        value: 1,
      },
      year: 2024,
    },
    {
      busiestMonth: 6,
      busiestWeekday: 6,
      kind: "profile",
      mostVisitedPark: {
        name: "Pallas-Yllästunturi",
        slug: "pallas-yllastunturi",
        visitCount: 1,
      },
      topRoute: "Huippupolku",
      topTypeLabel: "Maailmanperintökohde",
    },
    {
      highlights: ["1 visits"],
      kind: "summary",
    },
  ],
} as const;

const yearReviewPreview = {
  generatedAt: "2024-12-31T10:00:00Z",
  publishInfo: {
    publicUrl: `https://frontend.example/vuosikatsaus/jako/${yearReviewShareId}`,
    publishedAt: "2024-12-31T11:00:00Z",
    publishedShareId: yearReviewShareId,
    sharePath: `/vuosikatsaus/jako/${yearReviewShareId}`,
  },
  status: "published",
  story: yearReviewStory,
  year: 2024,
} as const;

const emptyYearReviewPreview = {
  generatedAt: "2026-01-05T10:00:00Z",
  publishInfo: {
    publicUrl: null,
    publishedAt: null,
    publishedShareId: null,
    sharePath: null,
  },
  status: "draft",
  story: {
    year: 2026,
    summary: {
      activeMonthCount: 0,
      distinctParkCount: 0,
      imageCount: 0,
      newParkCount: 0,
      revisitedParkCount: 0,
      visitCount: 0,
      visitsBySeason: {
        autumn: 0,
        spring: 0,
        summer: 0,
        winter: 0,
      },
    },
    cards: [
      {
        kind: "intro",
        primaryStat: {
          key: "visitCount",
          value: 0,
        },
        year: 2026,
      },
      {
        highlights: [],
        kind: "summary",
      },
    ],
  },
  year: 2026,
} as const;

const yearReviewShare = {
  publishedAt: "2024-12-31T11:00:00Z",
  shareId: yearReviewShareId,
  story: yearReviewStory,
  year: 2024,
} as const;

const dateRangeReviewStory = {
  summary: {
    distinctParkCount: 2,
    imageCount: 3,
    newNationalParkCount: 1,
    revisitedParkCount: 1,
    tripCount: 2,
    visitCount: 4,
  },
  cards: [
    {
      dateRange: {
        endDate: "2026-07-28",
        startDate: "2026-06-14",
      },
      kind: "intro",
      name: "Kesaloma 2026",
      primaryStat: {
        key: "visitCount",
        value: 4,
      },
      tripCount: 2,
    },
    {
      kind: "photo-highlight",
      totalImageCount: 3,
      visit: null,
      featuredImage: null,
    },
    {
      kind: "trip-summary",
      featuredImage: null,
      trip: {
        dateRange: {
          end: "2026-07-28",
          start: "2026-07-26",
        },
        id: 7,
        imageCount: 3,
        name: "Kesaretki",
        slug: "kesaretki",
        visits: [
          {
            park: {
              name: "Repoveden kansallispuisto",
              slug: "repovesi",
              typeLabel: "Kansallispuisto",
              typeSlug: "kansallispuisto",
            },
            visitedOn: "2026-07-27",
          },
          {
            park: {
              name: "Verlan tehdasmuseo",
              slug: "verla",
              typeLabel: "Maailmanperintökohde",
              typeSlug: "maailmanperintokohde",
            },
            visitedOn: "2026-07-28",
          },
        ],
        visitCount: 2,
      },
    },
    {
      kind: "other-visits",
      visits: [
        {
          park: {
            name: "Aulanko",
            slug: "aulanko",
            typeLabel: "Luontokohde",
            typeSlug: "luontokohde",
          },
          visitedOn: "2026-06-14",
        },
      ],
    },
  ],
} as const;

const dateRangeReviewPreview = {
  generatedAt: "2026-08-01T10:00:00Z",
  overview: {
    endDate: "2026-07-28",
    name: "Kesaloma 2026",
    shareSlug: "kesaloma-2026",
    startDate: "2026-06-14",
  },
  publishInfo: {
    publicUrl: `https://frontend.example/ajanjaksokatsaus/jako/${yearReviewShareId}`,
    publishedAt: "2026-08-01T11:00:00Z",
    publishedShareId: yearReviewShareId,
    sharePath: `/ajanjaksokatsaus/jako/${yearReviewShareId}`,
  },
  status: "published",
  story: dateRangeReviewStory,
} as const;

const dateRangeReviewShare = {
  overview: {
    endDate: "2026-07-28",
    name: "Kesaloma 2026",
    shareSlug: "kesaloma-2026",
    startDate: "2026-06-14",
  },
  publishedAt: "2026-08-01T11:00:00Z",
  shareId: yearReviewShareId,
  story: dateRangeReviewStory,
} as const;

const adminDateRangeReviewShares = {
  shares: [
    {
      generatedAt: "2026-08-01T10:00:00Z",
      overview: {
        endDate: "2026-07-28",
        name: "Kesaloma 2026",
        shareSlug: "kesaloma-2026",
        startDate: "2026-06-14",
      },
      publicUrl: `https://frontend.example/ajanjaksokatsaus/jako/${yearReviewShareId}`,
      publishedAt: "2026-08-01T11:00:00Z",
      shareId: yearReviewShareId,
      sharePath: `/ajanjaksokatsaus/jako/${yearReviewShareId}`,
      storySummary: {
        distinctParkCount: 3,
        imageCount: 12,
        newNationalParkCount: 2,
        revisitedParkCount: 1,
        tripCount: 2,
        visitCount: 4,
      },
      updatedAt: "2026-08-01T11:00:00Z",
    },
  ],
} as const;

const renderPublicRoute = (page: React.ReactNode) =>
  act(async () => render(UserLayout({ children: page })));

const renderControlPanelRoute = async (page: React.ReactNode) => {
  const layout = await ControlPanelLayout({ children: page });
  const result = await act(async () => render(<SnackbarProvider>{layout}</SnackbarProvider>));
  const trail = screen.getByRole("navigation", { name: "layout.breadcrumbs.label" });
  expect(trail.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  return result;
};

const createExpectedShareMetadata = (
  pageTitle: string,
  options?: {
    absoluteTitle?: boolean;
    description?: string;
    pagePath?: string;
    socialImagePath?: string;
  },
) => ({
  title: options?.absoluteTitle ? { absolute: pageTitle } : pageTitle,
  ...(options?.pagePath ? { alternates: { canonical: options.pagePath } } : {}),
  ...(options?.description ? { description: options.description } : {}),
  openGraph: {
    title: options?.absoluteTitle ? pageTitle : `${pageTitle} | metadata.title`,
    siteName: "metadata.title",
    locale: "fi_FI",
    ...(options?.pagePath ? { type: "website", url: options.pagePath } : {}),
    ...(options?.description ? { description: options.description } : {}),
    images: [options?.socialImagePath || "/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: options?.absoluteTitle ? pageTitle : `${pageTitle} | metadata.title`,
    ...(options?.description ? { description: options.description } : {}),
    images: [options?.socialImagePath || "/twitter-image"],
  },
});

describe("App pages", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    vi.mocked(apiAuthFetch).mockReset();
    vi.mocked(apiFetch).mockReset();
    vi.mocked(apiPublicFetch).mockReset();
    connectionMock.mockReset().mockResolvedValue(undefined);
    mockNotFound.mockReset();
    mockWriteText.mockReset();
    mockNotFound.mockImplementation(() => {
      throw new Error("NEXT_NOT_FOUND");
    });
    Object.defineProperty(window.navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: mockWriteText,
      },
    });
  });

  it("renders the root page with statistics, featured memories and canonical links", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({
      totalVisits: 1,
      uniqueVisitedParks: 1,
      progressByType: [
        {
          totalParks: 1,
          type: { name: publicPark.type.name, slug: publicPark.type.slug },
          visible: true,
          visitedParks: 1,
        },
      ],
      progressByCategory: [
        {
          category: publicPark.category,
          totalParks: 1,
          visitedParks: 1,
        },
      ],
      latestTrip: {
        id: 1,
        name: "Keski-Suomen kesaretki",
        slug: "keski-suomen-kesaretki",
        dateRange: { start: "2024-07-20", end: "2024-07-20" },
        visitCount: 1,
        stopCount: 0,
        descriptionExcerpt: null,
        featuredImage: null,
      },
      featuredPark: {
        name: "Tuttu puisto",
        slug: "tuttu-puisto",
        visitCount: 9,
        areaKm2: 12,
        establishmentYear: 1990,
        type: { code: 1, id: 1, name: "Kansallispuisto", slug: "national-park" },
        descriptionExcerpt: "Tuttu metsä",
        featuredImage: null,
      },
      featuredVisit: {
        id: 999,
        park: { name: "Erityinen paikka", slug: "erityinen-paikka" },
        visitedOn: "2026-09-12",
        route: null,
        descriptionExcerpt: "Muisto",
        featuredImage: null,
        imageCount: 0,
      },
      latestStandaloneVisit: {
        id: visitWithPark.id,
        park: visitWithPark.park,
        visitedOn: visitWithPark.visitedOn,
        descriptionExcerpt: "Retkimuisto",
        route: visitWithPark.route,
        featuredImage: null,
        imageCount: 0,
      },
      magnetProgress: { visitedParks: 1, totalParks: 1 },
      seasonalVisitCounts: { spring: 0, summer: 1, autumn: 0, winter: 0 },
      updatedAt: visitWithPark.updatedAt,
      version: 3,
    });

    vi.mocked(apiPublicFetch).mockResolvedValueOnce({ total: 7, trips: [], nextCursor: null });
    await renderPublicRoute(await HomePage({ params: Promise.resolve({}) }));

    expect(
      JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? ""),
    ).toMatchObject({
      "@type": "WebSite",
      name: "metadata.title",
      description: "home.summary",
      url: "https://reissuvihko.example.com/",
    });

    expect(screen.getByText("home.statistics.totalTrips").nextElementSibling).toHaveTextContent(
      "7",
    );

    expect(screen.getByTestId("home-intro")).toHaveTextContent(
      "title:home.title|summary:home.summary|map:home.openMap|info:home.intro.showInfo",
    );
    expect(screen.getByTestId("home-about-section")).toHaveTextContent(
      "title:home.aboutTitle|paragraphs:1|back:home.backToStart",
    );
    expect(
      screen.getByRole("heading", { name: "home.statistics.title", level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "home.featured.latestTrip", level: 3 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Keski-Suomen kesaretki" })).toHaveAttribute(
      "href",
      "/retki/keski-suomen-kesaretki",
    );
    expect(screen.getByRole("link", { name: visitWithPark.park.name })).toHaveAttribute(
      "href",
      `/paikka/${visitWithPark.park.slug}?visit=${visitWithPark.id}#visit-history`,
    );
    expect(screen.getByRole("link", { name: /home.statistics.magnetHunt/ })).toHaveAttribute(
      "href",
      "/kaynnit/magneettijahti",
    );
    const special = screen.getByRole("region", { name: "home.specialVisit.title" });
    expect(screen.getByRole("link", { name: "Tuttu puisto" })).toHaveAttribute(
      "href",
      "/paikka/tuttu-puisto",
    );
    expect(screen.getByRole("link", { name: "Erityinen paikka" })).toHaveAttribute(
      "href",
      "/paikka/erityinen-paikka?visit=999#visit-history",
    );
    const stats = screen.getByRole("heading", { name: "home.statistics.title" });
    const about = screen.getByTestId("home-about-section");
    expect(stats.compareDocumentPosition(special) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(special.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId("home-social-links")).toHaveTextContent(
      "linkedin:home.social.linkedin|ui:home.social.githubUi|api:home.social.githubApi|copyright:home.social.copyright",
    );
    expect(screen.getByTestId("home-about-section")).toContainElement(
      screen.getByTestId("home-social-links"),
    );
    expect(
      screen
        .getByRole("heading", { name: "home.statistics.title" })
        .compareDocumentPosition(screen.getByTestId("home-about-section")),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("keeps summaries, archive links and zero progress when the public catalog has no memories", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({
      totalVisits: 0,
      uniqueVisitedParks: 0,
      progressByType: [],
      progressByCategory: [],
      seasonalVisitCounts: { spring: 0, summer: 0, autumn: 0, winter: 0 },
      latestTrip: null,
      featuredPark: null,
      featuredVisit: null,
      latestStandaloneVisit: null,
      magnetProgress: { totalParks: 0, visitedParks: 0 },
      version: 0,
      updatedAt: null,
    });
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({ total: 0, trips: [], nextCursor: null });
    await renderPublicRoute(await HomePage({ params: Promise.resolve({}) }));
    expect(
      screen.getByRole("heading", { name: "home.statistics.title", level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText("home.featured.emptyTrip")).toBeInTheDocument();
    expect(screen.getByText("home.featured.emptyVisit")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "home.featured.allTrips" })).toHaveAttribute(
      "href",
      "/retket",
    );
    expect(screen.getAllByText("0 / 0")).toHaveLength(2);
  });

  it("renders the parks map page from the map summary endpoint", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({
      parks: [
        {
          ...publicPark,
          visitedSummary: {
            visited: true,
            visitCount: 1,
            lastVisitedOn: "2024-06-15",
          },
        },
      ],
      updatedAt: visitWithPark.updatedAt,
      version: 4,
    });

    await renderPublicRoute(await ParksMapPage({ params: Promise.resolve({}) }));

    expect(screen.getByTestId("park-explorer")).toHaveTextContent("parks:1|error:none");
    expect(
      screen.queryByRole("navigation", { name: "layout.breadcrumbs.label" }),
    ).not.toBeInTheDocument();
  });

  it.each([HomePage, ParksMapPage, PublicTripsPage])(
    "rejects extra public path segments before reading the API: %s",
    async (page) => {
      await expect(page({ params: Promise.resolve({ path: ["extra"] }) })).rejects.toThrow(
        "NEXT_NOT_FOUND",
      );
      expect(apiPublicFetch).not.toHaveBeenCalled();
    },
  );

  it.each([generateHomeMetadata, generateParksMapMetadata, generatePublicTripsMetadata])(
    "keeps additional path segments out of search: %s",
    async (metadata) => {
      await expect(metadata({ params: Promise.resolve({ path: ["extra"] }) })).resolves.toEqual({
        robots: { index: false, follow: false },
      });
      expect(apiPublicFetch).not.toHaveBeenCalled();
    },
  );

  it("retains the archive retry view without caching a failed initial read", async () => {
    vi.mocked(apiPublicFetch).mockRejectedValueOnce(new Error("backend offline"));
    await expect(PublicTripsPage({ params: Promise.resolve({}) })).rejects.toThrow(
      "backend offline",
    );
    await renderPublicRoute(<PublicTripArchiveError />);
    expect(screen.getByTestId("trip-archive-page")).toHaveTextContent("total:none");
  });

  it("keeps successful public summary rendering eligible for route caching", async () => {
    vi.mocked(apiPublicFetch)
      .mockResolvedValueOnce({
        totalVisits: 0,
        uniqueVisitedParks: 0,
        progressByType: [],
        progressByCategory: [],
        latestTrip: null,
        featuredPark: null,
        featuredVisit: null,
        latestStandaloneVisit: null,
        magnetProgress: { totalParks: 0, visitedParks: 0 },
        seasonalVisitCounts: { spring: 0, summer: 0, autumn: 0, winter: 0 },
        updatedAt: "2024-06-15T12:00:00.000Z",
        version: 1,
      })
      .mockResolvedValueOnce({ total: 0, trips: [], nextCursor: null })
      .mockResolvedValueOnce({
        parks: [],
        updatedAt: "2024-06-15T12:00:00.000Z",
        version: 1,
      });

    await HomePage({ params: Promise.resolve({}) });
    await ParksMapPage({ params: Promise.resolve({}) });

    expect(connectionMock).not.toHaveBeenCalled();
  });

  it("renders the public trip planner page", async () => {
    await renderPublicRoute(<TripPlannerRoutePage />);

    expect(screen.getByTestId("trip-planner-page")).toHaveTextContent("trip-planner");
  });

  it("renders a cacheable public trip archive", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({
      trips: [],
      nextCursor: null,
      total: 0,
    });

    await renderPublicRoute(await PublicTripsPage({ params: Promise.resolve({}) }));

    expect(screen.getByTestId("trip-archive-page")).toHaveTextContent("total:0");
    expect(apiPublicFetch).toHaveBeenCalledWith(
      "/api/trips/archive?limit=12",
      expect.objectContaining({
        cache: "force-cache",
        next: {
          tags: ["public-trips"],
        },
      }),
    );
    expect(connectionMock).not.toHaveBeenCalled();
  });

  it("renders the public trip page", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce(publicTrip);

    await renderPublicRoute(
      await PublicTripRoutePage({
        params: Promise.resolve({ slug: "keski-suomen-kesaretki" }),
      }),
    );

    expect(screen.getByTestId("public-trip-page")).toHaveTextContent(
      "slug:keski-suomen-kesaretki|visits:2",
    );
    expect(apiPublicFetch).toHaveBeenCalledWith(
      "/api/trips/slug/keski-suomen-kesaretki",
      expect.objectContaining({
        cache: "force-cache",
        next: {
          tags: ["public-trip:keski-suomen-kesaretki", "public-trip-details"],
        },
        signal: expect.any(AbortSignal),
      }),
    );
    expect(connectionMock).not.toHaveBeenCalled();
  });

  it("calls notFound when the public trip page cannot find the requested slug", async () => {
    vi.mocked(apiPublicFetch).mockRejectedValueOnce(new ApiError(404, "API error 404: missing"));

    await expect(
      PublicTripRoutePage({
        params: Promise.resolve({ slug: "tuntematon-retki" }),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(mockNotFound).toHaveBeenCalled();
  });

  it("shows the map fallback without caching an upstream failure", async () => {
    vi.mocked(apiPublicFetch).mockRejectedValueOnce(new Error("backend offline"));
    await expect(ParksMapPage({ params: Promise.resolve({}) })).rejects.toThrow("backend offline");
    await renderPublicRoute(<PublicMapError />);
    expect(screen.getByTestId("park-explorer")).toHaveTextContent(
      "parks:0|error:errors.generic.unknownError",
    );
  });

  it("builds translated metadata for the home page", async () => {
    await expect(generateHomeMetadata({ params: Promise.resolve({}) })).resolves.toEqual(
      createExpectedShareMetadata("metadata.homeTitle", {
        absoluteTitle: true,
        pagePath: "/",
        description: "metadata.description",
      }),
    );
  });

  it("builds translated metadata for the parks map page", async () => {
    await expect(generateParksMapMetadata({ params: Promise.resolve({}) })).resolves.toEqual(
      createExpectedShareMetadata("home.mapTitle", {
        pagePath: "/paikat",
        description: "metadata.parksDescription",
      }),
    );
  });

  it("builds translated metadata for the trip planner page", async () => {
    await expect(generateTripPlannerMetadata()).resolves.toEqual(
      createExpectedShareMetadata("tripPlanner.title", {
        description: "metadata.tripPlannerDescription",
        pagePath: "/reissusuunnittelu",
      }),
    );
  });

  it("builds metadata for the public trip page", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce(publicTrip);

    await expect(
      generatePublicTripMetadata({
        params: Promise.resolve({ slug: "keski-suomen-kesaretki" }),
      }),
    ).resolves.toEqual(
      createExpectedShareMetadata("Keski-Suomen kesaretki", {
        description: "Kolmen paivan kierros kansallispuistoihin.",
        pagePath: "/retki/keski-suomen-kesaretki",
      }),
    );
  });

  it("builds translated metadata with branded images for the trips archive", async () => {
    await expect(generatePublicTripsMetadata({ params: Promise.resolve({}) })).resolves.toEqual(
      createExpectedShareMetadata("tripsArchive.title", {
        description: "metadata.tripsDescription",
        pagePath: "/retket",
      }),
    );
  });

  it.each([null, undefined, personalVisit.images[0]])(
    "selects the public trip featured photo or branded fallback: %s",
    async (featuredImage) => {
      vi.mocked(apiPublicFetch).mockResolvedValueOnce({ ...publicTrip, featuredImage });
      const metadata = await generatePublicTripMetadata({
        params: Promise.resolve({ slug: publicTrip.slug }),
      });
      expect(metadata.openGraph?.images).toEqual([
        featuredImage
          ? `/_next/image?url=${encodeURIComponent(featuredImage.fullUrl)}&w=1200&q=75`
          : "/opengraph-image",
      ]);
      expect(metadata.twitter?.images).toEqual([
        featuredImage
          ? `/_next/image?url=${encodeURIComponent(featuredImage.fullUrl)}&w=1200&q=75`
          : "/twitter-image",
      ]);
      expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
    },
  );

  it.each([null, undefined, personalVisit.images[0]])(
    "selects the public park featured photo or branded fallback: %s",
    async (featuredImage) => {
      vi.mocked(apiFetch).mockResolvedValueOnce({ ...publicPark, featuredImage });
      const metadata = await generateParkDetailMetadata({
        params: Promise.resolve({ slug: publicPark.slug }),
      });
      expect(metadata.openGraph?.images).toEqual([
        featuredImage
          ? `/_next/image?url=${encodeURIComponent(featuredImage.fullUrl)}&w=1200&q=75`
          : "/opengraph-image",
      ]);
      expect(metadata.twitter?.images).toEqual([
        featuredImage
          ? `/_next/image?url=${encodeURIComponent(featuredImage.fullUrl)}&w=1200&q=75`
          : "/twitter-image",
      ]);
    },
  );

  it("uses branded images for an authenticated hidden park fallback", async () => {
    vi.mocked(apiFetch).mockRejectedValueOnce(new ApiError(404, "hidden"));
    vi.mocked(apiAuthFetch).mockResolvedValueOnce({
      ...publicPark,
      featuredImage: personalVisit.images[0],
    });
    const metadata = await generateAuthenticatedParkMetadata({
      params: Promise.resolve({ slug: publicPark.slug }),
    });
    expect(metadata.openGraph?.images).toEqual(["/opengraph-image"]);
    expect(metadata.twitter?.images).toEqual(["/twitter-image"]);
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("builds fallback metadata when the public trip slug is missing", async () => {
    vi.mocked(apiPublicFetch).mockRejectedValueOnce(new ApiError(404, "API error 404: missing"));

    await expect(
      generatePublicTripMetadata({
        params: Promise.resolve({ slug: "keski-suomen-kesaretki" }),
      }),
    ).resolves.toEqual(createExpectedShareMetadata("keski suomen kesaretki"));
  });

  it("keeps public page modules free of nested main landmarks", async () => {
    vi.mocked(apiPublicFetch)
      .mockResolvedValueOnce({
        totalVisits: 0,
        uniqueVisitedParks: 0,
        progressByType: [],
        progressByCategory: [],
        latestTrip: null,
        featuredPark: null,
        featuredVisit: null,
        latestStandaloneVisit: null,
        magnetProgress: { totalParks: 0, visitedParks: 0 },
        seasonalVisitCounts: { spring: 0, summer: 0, autumn: 0, winter: 0 },
        updatedAt: visitWithPark.updatedAt,
        version: 3,
      })
      .mockResolvedValueOnce({ total: 0, trips: [], nextCursor: null })
      .mockResolvedValueOnce({
        parks: [],
        updatedAt: visitWithPark.updatedAt,
        version: 4,
      })
      .mockResolvedValueOnce({
        visits: [],
      });

    const home = await renderPublicRoute(await HomePage({ params: Promise.resolve({}) }));
    expect(home.container.querySelector("main")).toBeNull();

    const parks = await renderPublicRoute(await ParksMapPage({ params: Promise.resolve({}) }));
    expect(parks.container.querySelector("main")).toBeNull();

    const visits = await renderPublicRoute(
      await PublicVisitsPage({
        searchParams: Promise.resolve({}),
      }),
    );
    expect(visits.container.querySelector("main")).toBeNull();

    const login = render(
      await LoginPage({
        searchParams: Promise.resolve({}),
      }),
    );
    expect(login.container.querySelector("main")).toBeNull();
  });

  it("shows Markdown and deduplicated experienced seasons after visit history", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        description: "**Metsäpolut**\n\n- [Reitti](https://example.com/reitti)",
        parkUrl: null,
      })
      .mockResolvedValueOnce({
        visits: ["2024-06-15", "2025-07-15", "2025-01-01", "2025-04-01", "2025-09-01"].map(
          (visitedOn, id) => ({ ...personalVisit, id, visitedOn }),
        ),
      });
    await renderPublicRoute(await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }));
    const about = screen
      .getByRole("heading", { name: "park.sectionNav.about" })
      .closest("section") as HTMLElement;
    expect(about.previousElementSibling).toHaveAttribute("id", "visit-history");
    expect(about.previousElementSibling?.previousElementSibling).toHaveAttribute(
      "id",
      "park-location",
    );
    expect(within(about).getByText("Metsäpolut").tagName).toBe("STRONG");
    expect(within(about).getByRole("link", { name: "Reitti" })).toHaveAttribute(
      "href",
      "https://example.com/reitti",
    );
    const seasons = within(about).getByRole("list", { name: "park.experiencedSeasons" });
    expect(seasons).toHaveTextContent("❄️");
    expect(seasons).toHaveTextContent("🌱");
    expect(seasons).toHaveTextContent("☀️");
    expect(seasons).toHaveTextContent("🍂");
    expect(
      within(seasons)
        .getAllByText(/^park.seasons./)
        .map((item) => item.textContent),
    ).toEqual([
      "park.seasons.winter",
      "park.seasons.spring",
      "park.seasons.summer",
      "park.seasons.autumn",
    ]);
    expect(within(about).queryByRole("heading", { name: "park.materialsTitle" })).toBeNull();
    expect(screen.getByRole("link", { name: "park.sectionNav.about" })).toHaveAttribute(
      "href",
      "#park-about",
    );
  });

  it("moves materials into weather-only Kohteesta when the independent request resolves", async () => {
    let deliverWeather: (weather: unknown) => void = () => undefined;
    const weather = new Promise((resolve) => {
      deliverWeather = resolve;
    });
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ ...publicPark, description: null, parkUrl: "https://example.com/" })
      .mockResolvedValueOnce({ visits: [] })
      .mockReturnValueOnce(weather);

    await renderPublicRoute(await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }));
    const location = document.getElementById("park-location") as HTMLElement;
    expect(within(location).getByRole("link", { name: /^park.officialLink/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "park.sectionNav.about" })).toBeNull();

    await act(async () => {
      const time = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
      deliverWeather({
        forecast: {
          point: { lat: 67.9, lon: 24.1 },
          modelRunTime: time(-120),
          expiresAt: time(60),
          slots: [
            {
              time: time(30),
              temperature: -3.4,
              feelsLikeTemperature: 0,
              precipitation: 0,
              wind: 1.94,
              weatherSymbol: 31,
            },
            { time: time(45), temperature: -4.4 },
          ],
        },
      });
    });

    const about = screen.getByRole("region", { name: "park.sectionNav.about" });
    expect(screen.getByRole("link", { name: "park.sectionNav.about" })).toHaveAttribute(
      "href",
      "#park-about",
    );
    const readings = within(about).getByRole("list", { name: "park.weather.title" });
    const [first, second] = within(readings).getAllByRole("listitem");
    expect(within(first).getByText("park.weather.temperatureValue")).toBeVisible();
    expect(within(first).getByText("park.weather.precipitationValue")).toBeVisible();
    expect(within(first).getByText("park.weather.windValue")).toBeVisible();
    expect(within(second).getByText("park.weather.temperatureValue")).toBeVisible();
    expect(within(second).queryByText("park.weather.precipitationValue")).toBeNull();
    expect(within(second).queryByText("park.weather.windValue")).toBeNull();
    const firstDetails = within(first).getByRole("button", {
      name: "park.weather.forecastDetails",
    });
    const firstPanel = document.getElementById(firstDetails.getAttribute("popovertarget") ?? "");
    expect(firstPanel).toHaveTextContent("park.weather.conditions.31");
    expect(firstPanel).toHaveTextContent("park.weather.temperatureFeelsLike");
    expect(firstPanel).toHaveTextContent("park.weather.precipitationTitle");
    const secondDetails = within(second).getByRole("button", {
      name: "park.weather.forecastDetails",
    });
    const secondPanel = document.getElementById(secondDetails.getAttribute("popovertarget") ?? "");
    expect(secondPanel).toHaveTextContent("park.weather.temperatureTitle");
    expect(secondPanel).not.toHaveTextContent("park.weather.conditions.");
    expect(secondPanel).not.toHaveTextContent("park.weather.precipitationTitle");
    expect(within(about).getByRole("link", { name: /^park.officialLink/ })).toBeInTheDocument();
    expect(within(location).queryByRole("link", { name: /^park.officialLink/ })).toBeNull();
    const source = within(about).getByRole("button", { name: "park.weather.source" });
    const sourcePanel = document.getElementById(source.getAttribute("popovertarget") ?? "");
    expect(sourcePanel).toHaveAttribute("popover", "auto");
    expect(sourcePanel).toHaveAttribute("aria-label", "park.weather.source");
    expect(within(about).getByText("park.weather.fmi")).toHaveAttribute(
      "href",
      "https://www.ilmatieteenlaitos.fi/avoin-data",
    );
    expect(within(first).getByTitle("park.weather.windTitle")).toBeVisible();
    expect(within(first).getByTitle("park.weather.temperatureFeelsLike")).toBeVisible();
    expect(within(second).getByTitle("park.weather.temperatureTitle")).toBeVisible();

    const expiredAt = Date.now() + 61 * 60_000;
    const clock = vi.spyOn(Date, "now").mockReturnValue(expiredAt);
    const network = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    try {
      await act(async () => {
        window.dispatchEvent(new Event("pageshow"));
      });
      expect(screen.queryByRole("region", { name: "park.sectionNav.about" })).toBeNull();
      expect(screen.queryByRole("link", { name: "park.sectionNav.about" })).toBeNull();
      expect(within(location).getByRole("link", { name: /^park.officialLink/ })).toBeVisible();
    } finally {
      clock.mockRestore();
      network.mockRestore();
    }
  });

  it("renders the park detail page with main content and visit history", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        boundaryGeoJson: { type: "FeatureCollection", features: [] },
        map: { url: "https://example.com/brochure.pdf" },
      })
      .mockResolvedValueOnce({
        visitedSummary: {
          visited: true,
          visitCount: 1,
          lastVisitedOn: "2024-06-15",
        },
        visits: [personalVisit],
      });

    await renderPublicRoute(
      await ParkDetailPage({
        params: Promise.resolve({ slug: "pallas" }),
      }),
    );

    expect(screen.getByRole("heading", { name: "Pallas-Yllästunturi" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "layout.breadcrumbs.label" })).getByText(
        publicPark.name,
      ),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "park.sectionNav.location" })).toHaveAttribute(
      "href",
      "#park-location",
    );
    expect(screen.getByRole("link", { name: "park.sectionNav.visits" })).toHaveAttribute(
      "href",
      "#visit-history",
    );
    expect(connectionMock).not.toHaveBeenCalled();
    expect(screen.getByText("Maailmanperintökohde")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "park.copyParkPageLink" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "park.showOnMap" })).toHaveAttribute(
      "href",
      "/paikat?park=pallas",
    );
    expect(await screen.findByTestId("park-boundary-map")).toHaveTextContent("Pallas-Yllästunturi");
    const location = screen
      .getByRole("heading", { name: "park.sectionNav.location" })
      .closest("section") as HTMLElement;
    expect(within(location).getByText(publicPark.address)).toBeInTheDocument();
    const about = screen
      .getByRole("heading", { name: "park.sectionNav.about" })
      .closest("section") as HTMLElement;
    expect(within(about).getByRole("heading", { name: "park.materialsTitle" })).toBeInTheDocument();
    expect(within(about).getByRole("link", { name: /park.pdfBrochure/ })).toHaveAttribute(
      "href",
      "https://example.com/brochure.pdf",
    );
    expect(screen.getByTestId("visit-accordion")).toHaveTextContent(
      "visits:1|editable:false|open:none",
    );
    expect(screen.getByTestId("park-admin-section")).toBeInTheDocument();
  });

  it("keeps key facts in the covered hero and location details below it", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        areaKm2: 14.2345,
        featuredImage: personalVisit.images[0],
      })
      .mockResolvedValueOnce({ visits: [] });
    await renderPublicRoute(await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }));
    const title = screen.getByRole("heading", { name: "Pallas-Yllästunturi" });
    expect(title.closest("section")).toHaveAttribute("data-featured-image", "true");
    expect(
      document.querySelector(`img[src="${personalVisit.images[0].fullUrl}"]`),
    ).toBeInTheDocument();
    expect(screen.getByText(publicPark.address)).toBeInTheDocument();
    expect(screen.getByText("1938")).toBeInTheDocument();
    const hero = title.closest("section") as HTMLElement;
    const trail = within(hero).getByRole("navigation", { name: "layout.breadcrumbs.label" });
    expect(trail.parentElement?.firstElementChild).toBe(trail);
    expect(within(hero).getByText("park.eyebrow")).toBeInTheDocument();
    expect(within(hero).getByText("14,23 km²")).toBeInTheDocument();
    const user = userEvent.setup();
    const yearBadge = within(hero).getByText("1938").parentElement as HTMLElement;
    await user.hover(yearBadge);
    expect(screen.getByRole("tooltip")).toHaveTextContent("park.established");
    await user.unhover(yearBadge);
    const areaBadge = within(hero).getByText("14,23 km²").parentElement as HTMLElement;
    await user.click(areaBadge);
    expect(areaBadge).toHaveFocus();
    expect(screen.getByRole("tooltip")).toHaveTextContent("park.area");
    const location = screen
      .getByRole("heading", { name: "park.sectionNav.location" })
      .closest("section") as HTMLElement;
    expect(within(location).getByText(publicPark.address)).toBeInTheDocument();
    expect(within(location).getByRole("link", { name: /park.officialLink/ })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    expect(screen.getByRole("link", { name: /park.officialLink/ })).toHaveAttribute(
      "href",
      publicPark.parkUrl,
    );
  });

  it.each([
    { parkUrl: "https://example.com/park", mapUrl: "https://example.com/map.pdf" },
    { parkUrl: "https://example.com/park", mapUrl: null },
    { parkUrl: null, mapUrl: "https://example.com/map.pdf" },
  ])(
    "puts materials beneath the address without an about section for an unvisited park: %j",
    async ({ parkUrl, mapUrl }) => {
      vi.mocked(apiFetch)
        .mockResolvedValueOnce({
          ...publicPark,
          description: "  ",
          parkUrl,
          map: mapUrl ? { url: mapUrl } : null,
        })
        .mockResolvedValueOnce({ visits: [] });
      await renderPublicRoute(
        await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }),
      );
      const location = screen
        .getByRole("heading", { name: "park.sectionNav.location" })
        .closest("section") as HTMLElement;
      expect(screen.queryByRole("heading", { name: "park.sectionNav.about" })).toBeNull();
      expect(screen.queryByRole("link", { name: "park.sectionNav.about" })).toBeNull();
      expect(screen.queryByRole("heading", { name: "park.materialsTitle" })).toBeNull();
      const address = within(location).getByText(publicPark.address);
      for (const [url, label] of [
        [parkUrl, /park.officialLink/],
        [mapUrl, /park.pdfBrochure/],
      ] as const) {
        if (url !== null) {
          const link = within(location).getByRole("link", { name: label });
          expect(link).toHaveAttribute("href", url);
          expect(link).toHaveAttribute("target", "_blank");
          expect(link).toHaveAttribute("rel", "noopener noreferrer");
          expect(
            address.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING,
          ).toBeTruthy();
        } else {
          expect(screen.queryByRole("link", { name: label })).toBeNull();
        }
      }
    },
  );

  it.each([
    { parkUrl: "https://example.com/park", mapUrl: "https://example.com/map.pdf" },
    { parkUrl: "https://example.com/park", mapUrl: null },
    { parkUrl: null, mapUrl: "https://example.com/map.pdf" },
  ])(
    "keeps eligible area materials inside the switching details panel: %j",
    async ({ parkUrl, mapUrl }) => {
      vi.stubGlobal("matchMedia", () => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
      try {
        vi.mocked(apiFetch)
          .mockResolvedValueOnce({
            ...publicPark,
            description: "",
            parkUrl,
            map: mapUrl ? { url: mapUrl } : null,
            boundaryGeoJson: { type: "FeatureCollection", features: [] },
            linkedTrails: [
              {
                name: "Polku",
                slug: "polku",
                address: null,
                lengthKm: null,
                boundaryGeoJson: { type: "FeatureCollection", features: [] },
              },
            ],
          })
          .mockResolvedValueOnce({ visits: [] });
        await renderPublicRoute(
          await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }),
        );
        const panel = screen.getByTestId("selection-details");
        expect(within(panel).getByText(publicPark.address)).toBeInTheDocument();
        if (parkUrl)
          expect(within(panel).getByRole("link", { name: /park.officialLink/ })).toHaveAttribute(
            "href",
            parkUrl,
          );
        if (mapUrl)
          expect(within(panel).getByRole("link", { name: /park.pdfBrochure/ })).toHaveAttribute(
            "href",
            mapUrl,
          );
        await userEvent.click(screen.getByRole("button", { name: "Polku" }));
        expect(within(panel).queryByText(publicPark.address)).not.toBeInTheDocument();
        expect(within(panel).queryByRole("link")).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "map.wholeArea" }));
        expect(within(panel).getByText(publicPark.address)).toBeInTheDocument();
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it("omits section navigation when the park has no about content or visits", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ ...publicPark, description: null })
      .mockResolvedValueOnce({ visits: [] });
    await renderPublicRoute(await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }));
    expect(
      screen.queryByRole("navigation", { name: "park.sectionNavigationLabel" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "park.sectionNav.visits" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "park.sectionNav.visits" }),
    ).not.toBeInTheDocument();
  });

  it("keeps navigation for About but omits the visits link without visits", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ ...publicPark, description: "Polkuja järven rannalla." })
      .mockResolvedValueOnce({ visits: [] });
    await renderPublicRoute(await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }));
    expect(screen.getByRole("link", { name: "park.sectionNav.about" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "park.sectionNav.visits" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "park.sectionNav.visits" }),
    ).not.toBeInTheDocument();
  });

  it("keeps description and materials in the about section even without visits", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ ...publicPark, description: "Polkuja järven rannalla." })
      .mockResolvedValueOnce({ visits: [] });
    await renderPublicRoute(await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }));
    const about = screen.getByRole("region", { name: "park.sectionNav.about" });
    expect(within(about).getByText("Polkuja järven rannalla.")).toBeInTheDocument();
    expect(within(about).getByRole("link", { name: /park.officialLink/ })).toHaveAttribute(
      "href",
      publicPark.parkUrl,
    );
    expect(within(about).queryByRole("list", { name: "park.experiencedSeasons" })).toBeNull();
    expect(screen.getAllByRole("link", { name: /park.officialLink/ })).toHaveLength(1);
  });

  it("leaves About-owned materials in About while linked trail selection changes", async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    try {
      vi.mocked(apiFetch)
        .mockResolvedValueOnce({
          ...publicPark,
          description: "Puiston kuvaus",
          boundaryGeoJson: { type: "FeatureCollection", features: [] },
          linkedTrails: [
            {
              name: "Polku",
              slug: "polku",
              address: null,
              lengthKm: null,
              boundaryGeoJson: { type: "FeatureCollection", features: [] },
            },
          ],
        })
        .mockResolvedValueOnce({ visits: [] });
      await renderPublicRoute(
        await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }),
      );
      const panel = screen.getByTestId("selection-details");
      const about = screen.getByRole("region", { name: "park.sectionNav.about" });
      expect(
        within(panel).queryByRole("link", { name: /park.officialLink/ }),
      ).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Polku" }));
      expect(within(about).getByRole("link", { name: /park.officialLink/ })).toHaveAttribute(
        "href",
        publicPark.parkUrl,
      );
      expect(screen.getAllByRole("link", { name: /park.officialLink/ })).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("preserves the fallback for a cached park detail from before cover selection existed", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ ...publicPark, featuredImage: undefined })
      .mockResolvedValueOnce({ visits: [] });
    await renderPublicRoute(await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }));
    expect(
      screen.getByRole("heading", { name: "Pallas-Yllästunturi" }).closest("section"),
    ).not.toHaveAttribute("data-featured-image");
    expect(screen.getByRole("heading", { name: "park.sectionNav.location" })).toBeInTheDocument();
  });

  it("keeps a minimal park usable without optional facts or external links", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        areaKm2: null,
        establishmentYear: null,
        parkUrl: null,
      })
      .mockResolvedValueOnce({ visits: [] });
    await renderPublicRoute(await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }));
    expect(screen.getByRole("heading", { name: publicPark.name })).toBeInTheDocument();
    expect(screen.getByText(publicPark.displayTypeName as string)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "park.copyParkPageLink" })).toBeInTheDocument();
    expect(screen.getByText(publicPark.address)).toBeInTheDocument();
    expect(screen.queryByText("park.established")).not.toBeInTheDocument();
    expect(screen.queryByText("park.area")).not.toBeInTheDocument();
    expect(screen.queryByText("park.length")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /park.officialLink/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /park.pdfBrochure/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "park.sectionNav.about" })).toBeNull();
    expect(screen.queryByRole("link", { name: "park.sectionNav.about" })).toBeNull();
  });

  it("shows the trail length in kilometres", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ ...publicPark, areaKm2: null, lengthKm: 2.4 })
      .mockResolvedValueOnce({ visits: [] });
    await renderPublicRoute(await ParkDetailPage({ params: Promise.resolve({ slug: "pallas" }) }));
    expect(screen.getByText("2,4 km")).toBeInTheDocument();
    expect(screen.getByText("park.length")).toBeInTheDocument();
  });

  it("copies the park page link from the park detail header", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        boundaryGeoJson: null,
      })
      .mockResolvedValueOnce({
        visitedSummary: {
          visited: true,
          visitCount: 1,
          lastVisitedOn: "2024-06-15",
        },
        visits: [personalVisit],
      });

    await renderPublicRoute(
      await ParkDetailPage({
        params: Promise.resolve({ slug: "pallas" }),
      }),
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "park.copyParkPageLink" }));
    });

    expect(mockWriteText).toHaveBeenCalledWith("http://localhost:3000/paikka/pallas");
    expect(screen.getByRole("button", { name: "park.copyParkPageLink" })).toHaveAttribute(
      "aria-describedby",
    );
    expect(screen.getByText("park.parkPageLinkCopied")).toBeInTheDocument();
  });

  it("resolves a targeted visit in the browser while sharing the park render", async () => {
    window.history.replaceState({}, "", "/paikka/pallas?visit=10#visit-history");
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        boundaryGeoJson: null,
      })
      .mockResolvedValueOnce({
        visitedSummary: {
          visited: true,
          visitCount: 1,
          lastVisitedOn: "2024-06-15",
        },
        visits: [personalVisit],
      });

    await renderPublicRoute(
      await ParkDetailPage({
        params: Promise.resolve({ slug: "pallas" }),
      }),
    );

    expect(screen.getByTestId("visit-accordion")).toHaveTextContent(
      "visits:1|editable:false|open:10",
    );
  });

  it("renders the park logo when present", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        logo: {
          key: "pallas-logo.png",
          updatedAt: "2024-01-01T00:00:00Z",
          url: "https://example.com/pallas-logo.png",
        },
        boundaryGeoJson: null,
      })
      .mockResolvedValueOnce({
        visitedSummary: {
          visited: false,
          visitCount: 0,
          lastVisitedOn: null,
        },
        visits: [],
      });

    await renderPublicRoute(
      await ParkDetailPage({
        params: Promise.resolve({ slug: "pallas" }),
      }),
    );

    const logo = screen.getByRole("img", { name: "Pallas-Yllästunturi" });
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveAttribute("src", "https://example.com/pallas-logo.png");
    expect(logo.parentElement).toHaveClass("h-28", "w-48");
  });

  it("does not render a logo when the park has no logo", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        boundaryGeoJson: null,
      })
      .mockResolvedValueOnce({
        visitedSummary: {
          visited: false,
          visitCount: 0,
          lastVisitedOn: null,
        },
        visits: [],
      });

    await renderPublicRoute(
      await ParkDetailPage({
        params: Promise.resolve({ slug: "pallas" }),
      }),
    );

    expect(screen.queryByRole("img", { name: "Pallas-Yllästunturi" })).not.toBeInTheDocument();
  });

  it("shows the park fallback without caching an upstream failure", async () => {
    vi.mocked(apiFetch)
      .mockRejectedValueOnce(new Error("backend offline"))
      .mockResolvedValueOnce(null);
    await expect(
      ParkDetailPage({ params: Promise.resolve({ slug: "missing-park" }) }),
    ).rejects.toThrow("backend offline");
    await renderPublicRoute(<PublicParkError />);
    expect(screen.getByText("park.detailTitle")).toBeInTheDocument();
  });

  it("never attempts authenticated reads when the shared public park is unavailable", async () => {
    vi.mocked(apiFetch).mockRejectedValue(new ApiError(404, "hidden"));
    await renderPublicRoute(await ParkDetailPage({ params: Promise.resolve({ slug: "hidden" }) }));
    expect(screen.getByText("park.detailTitle")).toBeInTheDocument();
    expect(apiAuthFetch).not.toHaveBeenCalled();
  });

  it("falls back to an authenticated park fetch when a removed park is hidden from the public API", async () => {
    // Public detail and visits both 404 for the hidden park; both reads are
    // redone with the authenticated fetch.
    vi.mocked(apiFetch).mockRejectedValueOnce(Object.assign(new Error("hidden"), { status: 404 }));
    vi.mocked(apiFetch).mockRejectedValueOnce(Object.assign(new Error("hidden"), { status: 404 }));
    vi.mocked(apiAuthFetch).mockResolvedValueOnce({
      ...publicPark,
      boundaryGeoJson: null,
    });
    vi.mocked(apiAuthFetch).mockResolvedValueOnce({
      visitedSummary: {
        visited: false,
        visitCount: 0,
        lastVisitedOn: null,
      },
      visits: [],
    });

    await renderPublicRoute(
      await AuthenticatedParkPage({
        params: Promise.resolve({ slug: "pallas" }),
      }),
    );

    expect(apiAuthFetch).toHaveBeenCalledWith("/api/parks/pallas?includeBoundary=true", {
      cache: "no-store",
    });
    expect(apiAuthFetch).toHaveBeenCalledWith("/api/parks/pallas/visits", {
      cache: "no-store",
    });
    expect(screen.getByRole("heading", { name: "Pallas-Yllästunturi" })).toBeInTheDocument();
  });

  it("opens a linked area's detail for admins while keeping it off the public route", async () => {
    vi.mocked(apiFetch).mockRejectedValue(new ApiError(404, "linked area"));
    vi.mocked(apiAuthFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        mainPark: { id: 1, name: "Petikon luontovirkistysalue", slug: "petikko" },
      })
      .mockRejectedValueOnce(new ApiError(404, "linked area visits"));
    const params = Promise.resolve({ slug: publicPark.slug });

    const publicView = await renderPublicRoute(await ParkDetailPage({ params }));
    expect(screen.queryByRole("heading", { name: publicPark.name })).not.toBeInTheDocument();
    expect(apiAuthFetch).not.toHaveBeenCalled();
    publicView.unmount();

    await renderPublicRoute(await AuthenticatedParkPage({ params }));
    expect(screen.getByRole("heading", { name: publicPark.name })).toBeInTheDocument();
  });

  it("renders the public visits page with selected year and month filters", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({ visits: [timelineVisit] });

    await renderPublicRoute(
      await PublicVisitsPage({
        searchParams: Promise.resolve({ year: "2024", month: "6" }),
      }),
    );

    expect(screen.getByTestId("public-visits-timeline")).toHaveTextContent(
      "total:1|filtered:1|year:2024|month:6|error:none|view:timeline|markers:0|top:none",
    );
  });

  it("renders the visits map view from the timeline and map summary join", async () => {
    const hiddenParkVisit = {
      ...timelineVisit,
      id: 11,
      visitedOn: "2024-07-01",
      tripStopOrder: null,
      park: { name: "Piilotettu", slug: "piilotettu", typeLabel: "Kansallispuisto" },
    } satisfies FrontendTimelineVisit;

    vi.mocked(apiPublicFetch)
      .mockResolvedValueOnce({ visits: [timelineVisit, hiddenParkVisit] })
      .mockResolvedValueOnce({
        parks: [
          {
            ...publicPark,
            visitedSummary: { visited: true, visitCount: 1, lastVisitedOn: "2024-06-15" },
          },
        ],
        updatedAt: visitWithPark.updatedAt,
        version: 4,
      });

    await renderPublicRoute(
      await PublicVisitsMapPage({
        searchParams: Promise.resolve({ year: "2024", month: "6" }),
      }),
    );

    expect(apiPublicFetch).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("public-visits-timeline")).toHaveTextContent(
      "total:2|filtered:2|year:2024|month:all|error:none|view:map|markers:1|top:pallas:1",
    );
  });

  it("falls back to the timeline view for unknown view params without fetching the map summary", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({ visits: [timelineVisit] });

    await renderPublicRoute(
      await PublicVisitsPage({
        searchParams: Promise.resolve({ view: "bogus" }),
      }),
    );

    expect(apiPublicFetch).toHaveBeenCalledTimes(1);
    expect(apiPublicFetch).toHaveBeenCalledWith(
      "/api/visits-timeline",
      expect.objectContaining({ cache: "force-cache" }),
    );
    expect(screen.getByTestId("public-visits-timeline")).toHaveTextContent(
      "total:1|filtered:1|year:all|month:all|error:none|view:timeline|markers:0|top:none",
    );
  });

  it("renders Magneettijahti from its direct route", async () => {
    vi.mocked(apiPublicFetch)
      .mockResolvedValueOnce({ visits: [timelineVisit] })
      .mockResolvedValueOnce({ parks: [] });

    await renderPublicRoute(await PublicVisitsMagnetHuntPage());

    expect(apiPublicFetch).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("public-visits-timeline")).toHaveTextContent(
      "total:1|filtered:1|year:all|month:all|error:none|view:parks|markers:0|top:none",
    );
  });

  it.each([
    ["map", "/kaynnit/kartta?year=2024"],
    ["parks", "/kaynnit/magneettijahti"],
  ])("redirects saved visits links for %s", async (view, destination) => {
    await expect(
      PublicVisitsPage({ searchParams: Promise.resolve({ view, year: "2024", month: "6" }) }),
    ).rejects.toThrow(`NEXT_REDIRECT:${destination}`);
    expect(apiPublicFetch).not.toHaveBeenCalled();
  });

  it.each([
    [generatePublicVisitsMetadata, "visits.title", "/kaynnit"],
    [generatePublicVisitsMapMetadata, "visits.views.map", "/kaynnit/kartta"],
    [generatePublicVisitsMagnetHuntMetadata, "visits.views.parks", "/kaynnit/magneettijahti"],
  ])(
    "builds translated metadata for each public visits route",
    async (generateMetadata, title, pagePath) => {
      await expect(generateMetadata()).resolves.toEqual(
        createExpectedShareMetadata(title, {
          pagePath,
          description: "metadata.visitsDescription",
        }),
      );
    },
  );

  it("calls notFound for malformed or missing date-range review shares", async () => {
    await expect(
      PublicDateRangeReviewPage({ params: Promise.resolve({ shareId: "not-a-share-id" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");

    vi.mocked(apiFetch).mockRejectedValueOnce(new ApiError(404, "missing"));

    await expect(
      PublicDateRangeReviewPage({ params: Promise.resolve({ shareId: yearReviewShareId }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(mockNotFound).toHaveBeenCalledTimes(2);
  });

  it("renders a published date-range review share from the backend snapshot", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(dateRangeReviewShare);

    await renderPublicRoute(
      await PublicDateRangeReviewPage({ params: Promise.resolve({ shareId: yearReviewShareId }) }),
    );

    expect(screen.getByTestId("date-range-review-story")).toHaveTextContent(
      "mode:public|name:Kesaloma 2026|visits:4|cards:4|published:2026-08-01T11:00:00Z",
    );
  });

  it("builds translated metadata for the public date-range review page", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(dateRangeReviewShare);

    await expect(
      generatePublicDateRangeReviewMetadata({
        params: Promise.resolve({ shareId: yearReviewShareId }),
      }),
    ).resolves.toEqual(
      createExpectedShareMetadata("dateRangeReview.shareTitle", {
        description: "dateRangeReview.shareDescription",
        pagePath: "/ajanjaksokatsaus/jako/93d27350-b7a4-48ba-a93f-16f38d44aa03",
        socialImagePath: "/ajanjaksokatsaus/jako/93d27350-b7a4-48ba-a93f-16f38d44aa03/kuva",
      }),
    );
  });

  it("prefers the direct featured photo in public date-range review metadata when one exists", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ...dateRangeReviewShare,
      story: {
        ...dateRangeReviewShare.story,
        cards: dateRangeReviewShare.story.cards.map((card) =>
          card.kind === "photo-highlight"
            ? {
                ...card,
                featuredImage: {
                  alt: "Kesaloman suosikkikuva",
                  fullHeight: 1200,
                  fullUrl: "https://images.example/date-range-photo-full.jpg",
                  fullWidth: 1600,
                  thumbHeight: 900,
                  thumbUrl: "https://images.example/date-range-photo-thumb.jpg",
                  thumbWidth: 1200,
                },
              }
            : card,
        ),
      },
    });

    await expect(
      generatePublicDateRangeReviewMetadata({
        params: Promise.resolve({ shareId: yearReviewShareId }),
      }),
    ).resolves.toEqual(
      createExpectedShareMetadata("dateRangeReview.shareTitle", {
        description: "dateRangeReview.shareDescription",
        pagePath: "/ajanjaksokatsaus/jako/93d27350-b7a4-48ba-a93f-16f38d44aa03",
        socialImagePath: "https://images.example/date-range-photo-full.jpg",
      }),
    );
  });

  it("calls notFound for malformed or missing year review shares", async () => {
    await expect(
      PublicYearReviewPage({ params: Promise.resolve({ shareId: "not-a-share-id" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");

    vi.mocked(apiFetch).mockRejectedValueOnce(new ApiError(404, "missing"));

    await expect(
      PublicYearReviewPage({ params: Promise.resolve({ shareId: yearReviewShareId }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(mockNotFound).toHaveBeenCalledTimes(2);
  });

  it("renders a published year review share from the backend snapshot", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(yearReviewShare);

    await renderPublicRoute(
      await PublicYearReviewPage({ params: Promise.resolve({ shareId: yearReviewShareId }) }),
    );

    expect(screen.getByTestId("year-review-story")).toHaveTextContent(
      "mode:public|year:2024|visits:1|cards:3|published:2024-12-31T11:00:00Z",
    );
  });

  it("builds translated metadata for the public year review page", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(yearReviewShare);

    await expect(
      generatePublicYearReviewMetadata({ params: Promise.resolve({ shareId: yearReviewShareId }) }),
    ).resolves.toEqual(
      createExpectedShareMetadata("yearReview.shareTitle", {
        description: "yearReview.shareDescription",
        pagePath: "/vuosikatsaus/jako/93d27350-b7a4-48ba-a93f-16f38d44aa03",
        socialImagePath: "/vuosikatsaus/jako/93d27350-b7a4-48ba-a93f-16f38d44aa03/kuva",
      }),
    );
  });

  it("prefers the direct featured photo in public year review metadata when one exists", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ...yearReviewShare,
      story: {
        ...yearReviewShare.story,
        cards: [
          ...yearReviewShare.story.cards,
          {
            featuredImage: {
              alt: "Pallas-Yllästunturin huippukuva",
              fullHeight: 1200,
              fullUrl: "https://images.example/year-review-photo-full.jpg",
              fullWidth: 1600,
              thumbHeight: 900,
              thumbUrl: "https://images.example/year-review-photo-thumb.jpg",
              thumbWidth: 1200,
            },
            kind: "photo-highlight",
            totalImageCount: 2,
            visit: null,
          },
        ],
      },
    });

    await expect(
      generatePublicYearReviewMetadata({ params: Promise.resolve({ shareId: yearReviewShareId }) }),
    ).resolves.toEqual(
      createExpectedShareMetadata("yearReview.shareTitle", {
        description: "yearReview.shareDescription",
        pagePath: "/vuosikatsaus/jako/93d27350-b7a4-48ba-a93f-16f38d44aa03",
        socialImagePath: "https://images.example/year-review-photo-full.jpg",
      }),
    );
  });

  it("renders the admin year review preview with year links and share actions", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({ visits: [timelineVisit] });
    vi.mocked(apiAuthFetch).mockResolvedValueOnce(yearReviewPreview);

    await renderControlPanelRoute(
      await ControlPanelYearReviewPage({ searchParams: Promise.resolve({}) }),
    );

    expect(screen.getByTestId("year-review-story")).toHaveTextContent(
      "mode:preview|year:2024|visits:1|cards:3|published:none",
    );
    const yearNav = screen.getByRole("navigation", { name: "yearReview.selectYear" });
    expect(within(yearNav).getByRole("link", { name: "2024" })).toHaveAttribute(
      "href",
      "/hallinta/vuosikatsaus?year=2024",
    );
    expect(
      screen.getByRole("button", { name: "controlPanel.yearReview.copyShareLink" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "controlPanel.yearReview.openSharePage" }),
    ).toHaveAttribute("href", `/vuosikatsaus/jako/${yearReviewShareId}`);
  });

  it("renders the admin date-range review preview with publish actions", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({
      visits: [
        { ...timelineVisit, id: 1, visitedOn: "2026-07-20", createdAt: "2026-07-20T12:00:00Z" },
        { ...timelineVisit, id: 2, visitedOn: "2026-07-28", createdAt: "2026-07-28T12:00:00Z" },
        { ...timelineVisit, id: 3, visitedOn: "2026-06-14", createdAt: "2026-06-14T12:00:00Z" },
      ],
    });
    vi.mocked(apiAuthFetch).mockResolvedValueOnce(dateRangeReviewPreview);

    await renderControlPanelRoute(
      await ControlPanelDateRangeReviewPage({ searchParams: Promise.resolve({}) }),
    );

    expect(screen.getByLabelText("dateRangeReview.form.nameLabel")).toHaveValue(
      "2026-06-14 - 2026-07-28",
    );
    expect(screen.getByTestId("date-range-review-story")).toHaveTextContent(
      "mode:preview|name:Kesaloma 2026|visits:4|cards:4|published:none",
    );
    expect(
      screen.getByRole("button", { name: "controlPanel.dateRangeReview.copyShareLink" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "controlPanel.dateRangeReview.openSharePage" }),
    ).toHaveAttribute("href", `/ajanjaksokatsaus/jako/${yearReviewShareId}`);
  });

  it("renders the admin date-range review active shares tab", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({
      visits: [
        { ...timelineVisit, id: 1, visitedOn: "2026-07-20", createdAt: "2026-07-20T12:00:00Z" },
        { ...timelineVisit, id: 2, visitedOn: "2026-07-28", createdAt: "2026-07-28T12:00:00Z" },
        { ...timelineVisit, id: 3, visitedOn: "2026-06-14", createdAt: "2026-06-14T12:00:00Z" },
      ],
    });
    vi.mocked(apiAuthFetch).mockResolvedValueOnce(adminDateRangeReviewShares);

    await renderControlPanelRoute(
      await ControlPanelDateRangeReviewPage({
        searchParams: Promise.resolve({ tab: "shares" }),
      }),
    );

    expect(
      screen.getByRole("link", { name: "controlPanel.dateRangeReview.tabs.preview" }),
    ).toHaveAttribute("href", "/hallinta/ajanjaksokatsaus?tab=preview");
    expect(
      screen.getByRole("link", { name: "controlPanel.dateRangeReview.tabs.shares" }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("date-range-review-share-list")).toHaveTextContent(
      "shares:1|first:Kesaloma 2026",
    );
    expect(screen.queryByTestId("date-range-review-story")).not.toBeInTheDocument();
  });

  it("renders the admin date-range review error state when preview generation fails", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({
      visits: [
        { ...timelineVisit, id: 1, visitedOn: "2026-07-20", createdAt: "2026-07-20T12:00:00Z" },
        { ...timelineVisit, id: 2, visitedOn: "2026-07-28", createdAt: "2026-07-28T12:00:00Z" },
        { ...timelineVisit, id: 3, visitedOn: "2026-06-14", createdAt: "2026-06-14T12:00:00Z" },
      ],
    });
    vi.mocked(apiAuthFetch).mockRejectedValueOnce(new ApiError(422, "Virheellinen ajanjakso"));

    await renderControlPanelRoute(
      await ControlPanelDateRangeReviewPage({
        searchParams: Promise.resolve({
          endDate: "2026-07-28",
          name: "Kesaloma 2026",
          startDate: "2026-06-14",
        }),
      }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Virheellinen ajanjakso");
    expect(screen.queryByTestId("date-range-review-story")).not.toBeInTheDocument();
  });

  it("renders the not-enough-visits empty state for admin date-range review", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({
      visits: [
        { ...timelineVisit, id: 1, visitedOn: "2026-07-20", createdAt: "2026-07-20T12:00:00Z" },
        { ...timelineVisit, id: 2, visitedOn: "2026-07-28", createdAt: "2026-07-28T12:00:00Z" },
      ],
    });

    await renderControlPanelRoute(
      await ControlPanelDateRangeReviewPage({ searchParams: Promise.resolve({}) }),
    );

    expect(
      screen.getByRole("heading", {
        name: "controlPanel.dateRangeReview.notEnoughVisitsTitle",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("date-range-review-story")).not.toBeInTheDocument();
  });

  it("renders the generic empty state when there are enough visits but no automatic preview range", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({
      visits: [
        { ...timelineVisit, id: 1, visitedOn: "2026-08-01", createdAt: "2026-08-01T12:00:00Z" },
        { ...timelineVisit, id: 2, visitedOn: "2025-12-01", createdAt: "2025-12-01T12:00:00Z" },
        { ...timelineVisit, id: 3, visitedOn: "2025-01-01", createdAt: "2025-01-01T12:00:00Z" },
      ],
    });

    await renderControlPanelRoute(
      await ControlPanelDateRangeReviewPage({ searchParams: Promise.resolve({}) }),
    );

    expect(
      screen.getByRole("heading", {
        name: "dateRangeReview.emptyState.title",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("date-range-review-story")).not.toBeInTheDocument();
  });

  it("builds translated metadata for the admin date-range review page", async () => {
    await expect(generateControlPanelDateRangeReviewMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.dateRangeReview.title"),
    );
  });

  it("renders the current year draft preview even when there are no visits yet", async () => {
    vi.mocked(apiPublicFetch).mockResolvedValueOnce({ visits: [] });
    vi.mocked(apiAuthFetch).mockResolvedValueOnce(emptyYearReviewPreview);

    await renderControlPanelRoute(
      await ControlPanelYearReviewPage({ searchParams: Promise.resolve({}) }),
    );

    expect(screen.getByTestId("year-review-story")).toHaveTextContent(
      "mode:preview|year:2026|visits:0|cards:2|published:none",
    );
  });

  it("builds translated metadata for the admin year review page", async () => {
    await expect(generateControlPanelYearReviewMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.yearReview.title"),
    );
  });

  it("builds park detail metadata, titles, and descriptions from the fetched park name and falls back to the slug", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ name: "Pallas-Yllästunturi" })
      .mockRejectedValueOnce(new ApiError(404, "missing"));

    await expect(
      generateParkDetailMetadata({ params: Promise.resolve({ slug: "pallas-yllastunturi" }) }),
    ).resolves.toEqual(
      createExpectedShareMetadata("Pallas-Yllästunturi", {
        description: "Tarkastele paikan Pallas-Yllästunturi tietoja ja vierailuja Reissuvihkossa.",
        pagePath: "/paikka/pallas-yllastunturi",
      }),
    );

    await expect(
      generateParkDetailMetadata({ params: Promise.resolve({ slug: "repovesi-kansallispuisto" }) }),
    ).resolves.toEqual({
      ...createExpectedShareMetadata("repovesi kansallispuisto", {
        pagePath: "/paikka/repovesi-kansallispuisto",
        description:
          "Tarkastele paikan repovesi kansallispuisto tietoja ja vierailuja Reissuvihkossa.",
      }),
      robots: { index: false, follow: false },
    });
  });

  it("renders the control panel overview page", async () => {
    vi.mocked(apiAuthFetch)
      .mockResolvedValueOnce({ visitId: null, candidates: [] })
      .mockResolvedValueOnce({ parkSlug: null, candidates: [] });
    await renderControlPanelRoute(await ControlPanelPage());
    expect(apiAuthFetch).toHaveBeenCalledWith("/api/admin/home-featured-visit", {
      cache: "no-store",
    });
    expect(apiAuthFetch).toHaveBeenCalledWith("/api/admin/home-featured-park", {
      cache: "no-store",
    });
    expect(
      screen.getByRole("searchbox", { name: "controlPanel.dashboard.featuredPark.searchLabel" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", { name: "controlPanel.dashboard.featuredVisit.searchLabel" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "controlPanel.dashboard.title" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "controlPanel.title" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "controlPanel.dashboard.title" })).toHaveAttribute(
      "href",
      "/hallinta",
    );
    expect(screen.getByRole("link", { name: "controlPanel.parks.title" })).toHaveAttribute(
      "href",
      "/hallinta/paikat",
    );
    expect(screen.getByRole("link", { name: "controlPanel.trips.title" })).toHaveAttribute(
      "href",
      "/hallinta/retket",
    );
    expect(screen.getByRole("link", { name: "controlPanel.visits.title" })).toHaveAttribute(
      "href",
      "/hallinta/kaynnit",
    );
    expect(screen.getByText("controlPanel.dashboard.description")).toBeInTheDocument();
  });

  it("keeps the control panel layout full width on large screens", async () => {
    const { container } = render(
      ControlPanelLayout({ children: <div data-testid="control-panel-child" /> }),
    );
    const layoutRoot = container.firstElementChild;

    expect(layoutRoot).not.toBeNull();
    expect(layoutRoot).toHaveClass("w-full", "xl:px-6", "2xl:px-8");
    expect(layoutRoot).not.toHaveClass("container");
    expect(screen.getByTestId("control-panel-child")).toBeInTheDocument();
  });

  it("builds metadata for the control panel dashboard", async () => {
    await expect(generateControlPanelMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.title"),
    );
  });

  it("renders the parks list page", async () => {
    vi.mocked(apiAuthFetch).mockResolvedValueOnce({
      visibleParks: [adminVisibilityPark],
      removedParks: [],
      linkedTrails: [
        {
          ...adminVisibilityPark,
          name: "Klassarinkierros",
          slug: "klassarinkierros",
          type: { code: 4404, id: 4404, name: "Luontopolku", slug: "nature-trail" },
          linkedAreas: [{ name: adminVisibilityPark.name, slug: adminVisibilityPark.slug }],
        },
      ],
    });

    await renderControlPanelRoute(await ParksPage());

    expect(apiAuthFetch).toHaveBeenNthCalledWith(1, "/api/admin/parks/visibility", {
      cache: "force-cache",
      headers: { "X-Reissuvihko-Cache-Version": "2" },
      next: {
        tags: ["admin-park-visibility"],
      },
    });
    expect(screen.getByRole("navigation", { name: "controlPanel.title" })).toBeInTheDocument();
    expect(screen.getByTestId("park-management")).toHaveTextContent("parks:1|removed:0|linked:1");
  });

  it("builds metadata for the parks list page", async () => {
    await expect(generateParksMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.parks.title"),
    );
  });

  it("renders the park edit page with navigation helpers", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ featuredImage: null, hasImages: true });
    vi.mocked(apiAuthFetch)
      .mockResolvedValueOnce(publicPark)
      .mockResolvedValueOnce({
        trails: [
          { trailId: 1, name: "Metsäpolku", slug: "metsapolku", effective: true },
          { trailId: 2, name: "Pois jätetty", slug: "pois", effective: false },
        ],
      })
      .mockResolvedValueOnce({ areas: [] });

    await renderControlPanelRoute(
      await EditParkPage({
        params: Promise.resolve({ slug: "pallas" }),
        searchParams: Promise.resolve({ updated: "1" }),
      }),
    );

    expect(
      screen.getByRole("heading", { name: "controlPanel.parks.edit.title" }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "layout.breadcrumbs.label" })).getByRole(
        "link",
        { name: "layout.nav.map" },
      ),
    ).toHaveAttribute("href", "/hallinta/paikat");
    expect(
      screen.getByRole("link", { name: "controlPanel.parks.edit.viewParkPage" }),
    ).toHaveAttribute("href", "/paikka/pallas");
    expect(screen.getByText("controlPanel.parks.edit.updatedNotice")).toBeInTheDocument();
    expect(apiAuthFetch).toHaveBeenNthCalledWith(1, "/api/parks/pallas");
    expect(
      screen.getByRole("tab", { name: "controlPanel.parks.edit.tabs.details" }),
    ).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("link", { name: "Metsäpolku" })).not.toBeInTheDocument();
    const user = userEvent.setup();
    screen.getByRole("tab", { name: "controlPanel.parks.edit.tabs.details" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "controlPanel.parks.edit.tabs.areas" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "controlPanel.parks.edit.tabs.trails" })).toHaveFocus();
    expect(screen.getByRole("link", { name: "Metsäpolku" })).toHaveAttribute(
      "href",
      "/hallinta/paikat/metsapolku/muokkaa",
    );
    expect(screen.queryByRole("link", { name: "Pois jätetty" })).not.toBeInTheDocument();
    await user.keyboard("{Home}");
    expect(screen.getByTestId("park-form")).toBeVisible();
    expect(screen.getByTestId("park-form")).toHaveTextContent(
      "slug:pallas|name:Pallas-Yllästunturi",
    );
  });

  it("opens a trail editor with links to its areas", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ featuredImage: null, hasImages: false });
    vi.mocked(apiAuthFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        slug: "metsapolku",
        category: { name: "Reitit", slug: "trails-and-routes" },
      })
      .mockResolvedValueOnce({ areas: [{ name: "Kansallispuisto", slug: "pallas" }] });

    await renderControlPanelRoute(
      await EditParkPage({
        params: Promise.resolve({ slug: "metsapolku" }),
        searchParams: Promise.resolve({}),
      }),
    );

    expect(screen.getByTestId("park-form")).toHaveTextContent("slug:metsapolku");
    expect(screen.getByTestId("park-form")).toHaveTextContent("areas:pallas");
    expect(
      screen.queryByRole("heading", { name: "controlPanel.parks.edit.areaTrails.title" }),
    ).not.toBeInTheDocument();
    expect(apiAuthFetch).toHaveBeenLastCalledWith("/api/admin/parks/metsapolku/areas", {
      cache: "no-store",
    });
    expect(screen.getByRole("link", { name: "Kansallispuisto" })).toHaveAttribute(
      "href",
      "/hallinta/paikat/pallas/muokkaa",
    );
  });

  it("offers a cache refresh retry when a park save could not refresh public pages", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ featuredImage: null, hasImages: false });
    vi.mocked(apiAuthFetch)
      .mockResolvedValueOnce(publicPark)
      .mockResolvedValueOnce({ trails: [] })
      .mockResolvedValueOnce({ areas: [] });
    await renderControlPanelRoute(
      await EditParkPage({
        params: Promise.resolve({ slug: "pallas" }),
        searchParams: Promise.resolve({ updated: "1", refreshFailed: "1", previousSlug: "vanha" }),
      }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "controlPanel.parks.edit.refreshFailedNotice",
    );
    expect(
      screen.getByRole("button", { name: "controlPanel.parks.edit.retryCacheRefresh" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("controlPanel.parks.edit.updatedNotice")).not.toBeInTheDocument();
  });

  it("links to the area's page and the parent's editor from the linked area editor", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ featuredImage: null, hasImages: false });
    vi.mocked(apiAuthFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        mainPark: { id: 1, name: "Petikon luontovirkistysalue", slug: "petikko" },
      })
      .mockResolvedValueOnce({ trails: [] })
      .mockResolvedValueOnce({ areas: [] });

    await renderControlPanelRoute(
      await EditParkPage({
        params: Promise.resolve({ slug: publicPark.slug }),
        searchParams: Promise.resolve({}),
      }),
    );

    const parentArea = screen.getByRole("region", {
      name: "controlPanel.parks.edit.mainParkTitle",
    });
    expect(
      within(parentArea).getByRole("link", { name: "Petikon luontovirkistysalue" }),
    ).toHaveAttribute("href", "/hallinta/paikat/petikko/muokkaa");
    expect(
      screen.getByRole("link", { name: "controlPanel.parks.edit.viewParkPage" }),
    ).toHaveAttribute("href", `/paikka/${publicPark.slug}`);
  });

  it("shows no area links for an unlinked trail", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ featuredImage: null, hasImages: false });
    vi.mocked(apiAuthFetch)
      .mockResolvedValueOnce({
        ...publicPark,
        slug: "polku",
        category: { name: "Reitit", slug: "trails-and-routes" },
      })
      .mockResolvedValueOnce({ areas: [] });
    await renderControlPanelRoute(
      await EditParkPage({
        params: Promise.resolve({ slug: "polku" }),
        searchParams: Promise.resolve({}),
      }),
    );
    expect(
      screen.queryByRole("heading", { name: "controlPanel.parks.edit.linkedAreasTitle" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getByTestId("park-form")).toBeVisible();
  });

  it("builds metadata for the park edit page", async () => {
    await expect(generateEditParkMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.parks.edit.title"),
    );
  });

  it("renders the visits list page", async () => {
    vi.mocked(apiAuthFetch).mockResolvedValueOnce({ visits: [visitWithPark] });

    await renderControlPanelRoute(await VisitsPage());

    expect(screen.getByRole("heading", { name: "controlPanel.visits.title" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "controlPanel.title" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "controlPanel.visits.addVisit" })).toHaveAttribute(
      "href",
      "/hallinta/kaynnit/uusi",
    );
    expect(screen.getByTestId("visit-list")).toHaveTextContent("visits:1");
  });

  it("renders the trips list page", async () => {
    vi.mocked(apiAuthFetch).mockResolvedValueOnce({ trips: [trip] });

    await renderControlPanelRoute(await TripsPage());

    expect(screen.getByRole("heading", { name: "controlPanel.trips.title" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "controlPanel.trips.addTrip" })).toHaveAttribute(
      "href",
      "/hallinta/retket/uusi",
    );
    expect(screen.getByTestId("trip-management")).toHaveTextContent("trips:1");
  });

  it("builds metadata for the trips list page", async () => {
    await expect(generateTripsMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.trips.title"),
    );
  });

  it("renders the new trip page", async () => {
    await renderControlPanelRoute(await NewTripPage());

    expect(
      screen.getByRole("heading", { name: "controlPanel.trips.newTrip.title" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("trip-form")).toHaveTextContent("trip:new");
  });

  it("builds metadata for the new trip page", async () => {
    await expect(generateNewTripMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.trips.newTrip.title"),
    );
  });

  it("renders the edit trip page with the created notice", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ featuredImage: null });
    vi.mocked(apiAuthFetch)
      .mockResolvedValueOnce(trip)
      .mockResolvedValueOnce({ visits: [visitWithPark] });

    await renderControlPanelRoute(
      await EditTripPage({
        params: Promise.resolve({ id: "7" }),
        searchParams: Promise.resolve({ created: "1", status: "published" }),
      }),
    );

    expect(
      screen.getByRole("heading", { name: "controlPanel.trips.editTrip.title" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "controlPanel.trips.editTrip.viewTripPage" }),
    ).toHaveAttribute("href", "/retki/keski-suomen-kesaretki");
    expect(
      screen.getByText("controlPanel.trips.editTrip.publishedCreatedNotice"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("trip-form")).toHaveTextContent("trip:7");
    expect(screen.getByTestId("trip-visit-assignments")).toHaveTextContent("trip:7|visits:1");
  });

  it("builds metadata for the edit trip page", async () => {
    await expect(generateEditTripMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.trips.editTrip.title"),
    );
  });

  it("renders an authenticated preview of a saved trip", async () => {
    vi.mocked(apiAuthFetch).mockResolvedValueOnce(trip);

    await renderControlPanelRoute(
      await TripPreviewPage({ params: Promise.resolve({ id: String(trip.id) }) }),
    );

    expect(screen.getByText("controlPanel.trips.preview.banner")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "controlPanel.trips.preview.backToEdit" }),
    ).toHaveAttribute("href", `/hallinta/retket/${trip.id}/muokkaa`);
    expect(screen.getByTestId("public-trip-page")).toHaveTextContent(`slug:${trip.slug}`);
    expect(apiAuthFetch).toHaveBeenCalledWith(`/api/admin/trips/${trip.id}/preview`, {
      cache: "no-store",
    });
  });

  it("rejects invalid and missing trip previews", async () => {
    await expect(TripPreviewPage({ params: Promise.resolve({ id: "0" }) })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    expect(apiAuthFetch).not.toHaveBeenCalled();

    vi.mocked(apiAuthFetch).mockRejectedValueOnce(new ApiError(404, "Not found"));
    await expect(
      TripPreviewPage({ params: Promise.resolve({ id: String(trip.id) }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("builds private metadata for trip previews", async () => {
    await expect(generateTripPreviewMetadata()).resolves.toEqual({
      title: "controlPanel.trips.preview.title",
      robots: { index: false, follow: false },
    });
  });

  it("calls notFound when the edit trip page cannot find the requested trip", async () => {
    vi.mocked(apiAuthFetch)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ visits: [visitWithPark] });

    await expect(
      EditTripPage({
        params: Promise.resolve({ id: "999" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(mockNotFound).toHaveBeenCalled();
  });

  it("builds metadata for the visits list page", async () => {
    await expect(generateVisitsMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.visits.title"),
    );
  });

  it("renders the new visit page with the selected park preset", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({ parks: [publicPark] });

    await renderControlPanelRoute(
      await NewVisitPage({
        searchParams: Promise.resolve({ park: "pallas" }),
      }),
    );

    expect(
      screen.getByRole("heading", { name: "controlPanel.visits.newVisit.title" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("visit-form")).toHaveTextContent("parks:1|edit:new|default:pallas");
  });

  it("builds metadata for the new visit page", async () => {
    await expect(generateNewVisitMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.visits.newVisit.title"),
    );
  });

  it("renders the edit visit page with the created notice and edit helpers", async () => {
    vi.mocked(apiAuthFetch).mockResolvedValueOnce(visitWithPark);

    await renderControlPanelRoute(
      await EditVisitPage({
        params: Promise.resolve({ id: "10" }),
        searchParams: Promise.resolve({ created: "1", status: "published" }),
      }),
    );

    expect(
      screen.getByRole("heading", { name: "controlPanel.visits.editVisit.title" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "controlPanel.visits.editVisit.viewParkPage" }),
    ).toHaveAttribute("href", "/paikka/pallas");
    expect(
      screen.getByText("controlPanel.visits.editVisit.publishedCreatedNotice"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("visit-form")).toHaveTextContent("parks:0|edit:10|default:none");
    expect(screen.getByTestId("visit-image-section")).toHaveTextContent("visit:10|images:1");
    expect(apiAuthFetch).toHaveBeenCalledWith("/api/admin/visits/10", { cache: "no-store" });
    expect(apiAuthFetch).toHaveBeenCalledTimes(1);
  });

  it("builds metadata for the edit visit page", async () => {
    await expect(generateEditVisitMetadata()).resolves.toEqual(
      createExpectedShareMetadata("controlPanel.visits.editVisit.title"),
    );
  });

  it("renders an authenticated preview of a saved visit", async () => {
    vi.mocked(apiAuthFetch).mockResolvedValueOnce({ ...visitWithPark, status: "draft" });

    await renderControlPanelRoute(
      await VisitPreviewPage({ params: Promise.resolve({ id: String(visitWithPark.id) }) }),
    );

    expect(screen.getByText("controlPanel.visits.preview.banner")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: publicPark.name })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "controlPanel.visits.preview.backToEdit" }),
    ).toHaveAttribute("href", `/hallinta/kaynnit/${visitWithPark.id}/muokkaa`);
    expect(screen.getByTestId("visit-accordion")).toHaveTextContent("visits:1|editable:undefined");
    expect(apiAuthFetch).toHaveBeenCalledWith(`/api/admin/visits/${visitWithPark.id}`, {
      cache: "no-store",
    });
  });

  it("rejects invalid and missing visit previews", async () => {
    await expect(
      VisitPreviewPage({ params: Promise.resolve({ id: "not-a-number" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(apiAuthFetch).not.toHaveBeenCalled();

    vi.mocked(apiAuthFetch).mockRejectedValueOnce(new ApiError(404, "Not found"));
    await expect(
      VisitPreviewPage({ params: Promise.resolve({ id: String(visitWithPark.id) }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("builds private metadata for visit previews", async () => {
    await expect(generateVisitPreviewMetadata()).resolves.toEqual({
      title: "controlPanel.visits.preview.title",
      robots: { index: false, follow: false },
    });
  });

  it("calls notFound when the edit visit page cannot find the requested visit", async () => {
    vi.mocked(apiAuthFetch).mockResolvedValueOnce(null);

    await expect(
      EditVisitPage({
        params: Promise.resolve({ id: "999" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(mockNotFound).toHaveBeenCalled();
  });

  it("renders the login page with an access error", async () => {
    render(
      await LoginPage({
        searchParams: Promise.resolve({ error: "access_denied" }),
      }),
    );

    expect(screen.getByRole("heading", { name: "auth.login" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("auth.accessDenied");
    expect(screen.getByRole("link", { name: "auth.loginToControlPanel" })).toHaveAttribute(
      "href",
      "/auth/login",
    );
  });

  it("renders the not found page with a link back home", async () => {
    render(await NotFoundPage());

    expect(screen.getByRole("heading", { name: "errors.notFound.title" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "errors.notFound.goHome" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
