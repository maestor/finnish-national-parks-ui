import { z } from "zod";
import { appRoutes } from "@/lib/routes";
import type { TripPlannerUiResult } from "@/lib/trip-planner";
import { tripPlannerParkTypes, tripPlannerVisitStatuses } from "./trip-planner-filters";

const STORAGE_KEY = "matkaopas-search";
const SESSION_DURATION_MS = 30 * 60 * 1000;
const MAX_STORED_CHARACTERS = 512 * 1024;
const SESSION_FRAGMENT = "#matkaopas=";
const HISTORY_RETURN_KEY = "matkaopasReturn";
const version = 1;

const coordinate = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
const location = z.object({ coordinate, displayName: z.string(), label: z.string() });
const boundingBox = z.object({
  minLat: z.number(),
  minLon: z.number(),
  maxLat: z.number(),
  maxLon: z.number(),
});
const park = z.object({
  address: z.string(),
  boundingBox,
  category: z.object({
    slug: z.enum([
      "outdoor-recreation-area",
      "cultural-history-area",
      "hiking-and-wilderness-areas",
      "national-park",
      "nature-reserve-area",
      "trails-and-routes",
    ]),
  }),
  displayTypeName: z.string().nullish(),
  distanceKm: z.number().nonnegative(),
  markerPoint: coordinate,
  name: z.string(),
  slug: z.string().min(1),
  type: z.object({
    name: z.string(),
    slug: z.enum([
      "outdoor-recreation-area",
      "cultural-history-area",
      "hiking-area",
      "wilderness-area",
      "national-park",
      "nature-reserve-area",
      "walking-trail",
      "nature-trail",
      "hiking-trail",
    ]),
  }),
  visitedSummary: z.object({ visited: z.boolean(), visitCount: z.number().int().nonnegative() }),
});
const commonResult = {
  defaultDistanceKm: z.number().positive(),
  maxDistanceKm: z.number().positive(),
  origin: location,
  parks: z.array(park),
};
const result: z.ZodType<TripPlannerUiResult> = z.discriminatedUnion("mode", [
  z.object({
    ...commonResult,
    mode: z.literal("route"),
    destination: location,
    route: z.object({
      boundingBox,
      distanceMeters: z.number().nonnegative(),
      durationSeconds: z.number().nonnegative(),
      geometry: z.object({
        type: z.literal("LineString"),
        coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
      }),
      mode: z.literal("drive"),
    }),
    searchArea: z.null(),
  }),
  z.object({
    ...commonResult,
    mode: z.literal("nearby"),
    destination: z.null(),
    route: z.null(),
    searchArea: z.object({ boundingBox, center: coordinate, maxDistanceKm: z.number().positive() }),
  }),
]);
const camera = z.object({ center: coordinate, zoom: z.number().min(4).max(15) });
const anchor = z.discriminatedUnion("view", [
  z.object({ view: z.literal("list"), slug: z.string(), offset: z.number() }),
  z.object({ view: z.literal("map"), offset: z.number() }),
]);
const sessionId = z.uuid();
const snapshot = z.object({
  id: sessionId,
  result,
  view: z.enum(["map", "list"]),
  visitStatus: z.enum(tripPlannerVisitStatuses),
  parkType: z.enum(tripPlannerParkTypes),
  filtersExpanded: z.boolean(),
  distanceKm: z.number().positive(),
  camera: camera.nullable(),
  selectedSlug: z.string().nullable(),
  anchor: anchor.nullable(),
  departureSlug: z.string().nullable(),
});
const storedSearch = z.object({
  version: z.literal(version),
  expiresAt: z.number(),
  snapshot,
});

export type TripPlannerCamera = z.infer<typeof camera>;
export type TripPlannerAnchor = z.infer<typeof anchor>;
export type TripPlannerSnapshot = z.infer<typeof snapshot>;

let memoryFallback: z.infer<typeof storedSearch> | null = null;
let expirationTimer: ReturnType<typeof setTimeout> | undefined;
let pendingDetailHref: string | null = null;

export const clearTripPlannerSession = () => {
  memoryFallback = null;
  pendingDetailHref = null;
  clearTimeout(expirationTimer);
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // The browser may have disabled storage.
  }
};

const getUnexpiredSearch = () => {
  let entry = memoryFallback;
  if (!entry) {
    try {
      const serialized = window.sessionStorage.getItem(STORAGE_KEY);
      if (serialized) {
        const parsed =
          serialized.length <= MAX_STORED_CHARACTERS
            ? storedSearch.safeParse(JSON.parse(serialized))
            : null;
        if (parsed?.success) entry = parsed.data;
        else clearTripPlannerSession();
      }
    } catch {
      clearTripPlannerSession();
    }
  }

  if (!entry) return null;
  const remainingMs = entry.expiresAt - Date.now();
  if (remainingMs > 0 && remainingMs <= SESSION_DURATION_MS) return entry;

  if (memoryFallback) {
    // A cached document can still hold an older in-memory result.
    memoryFallback = null;
    pendingDetailHref = null;
  } else {
    clearTripPlannerSession();
  }
  return null;
};

const scheduleExpiry = (expiresAt: number) => {
  clearTimeout(expirationTimer);
  expirationTimer = setTimeout(
    () => {
      // Re-check the entry because another document in the tab can replace it.
      const current = getUnexpiredSearch();
      if (current) scheduleExpiry(current.expiresAt);
    },
    Math.max(0, expiresAt - Date.now()),
  );
};

export const saveTripPlannerSession = (search: TripPlannerSnapshot) => {
  const entry = { version, expiresAt: Date.now() + SESSION_DURATION_MS, snapshot: search } as const;
  const serialized = JSON.stringify(entry);
  memoryFallback = entry;
  scheduleExpiry(entry.expiresAt);

  try {
    if (serialized.length > MAX_STORED_CHARACTERS) {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(STORAGE_KEY, serialized);
      memoryFallback = null;
    }
  } catch {
    // Prefer the current in-memory result after quota or access errors.
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage access can be blocked for both writes and removals.
    }
  }
};

export const readTripPlannerSession = (id: string) => {
  const entry = getUnexpiredSearch();
  if (!entry) return null;
  scheduleExpiry(entry.expiresAt);
  return entry.snapshot.id === id ? { snapshot: entry.snapshot, expiresAt: entry.expiresAt } : null;
};

export const readTripPlannerId = () => {
  const { hash } = window.location;
  if (!hash.startsWith(SESSION_FRAGMENT)) return null;
  const parsed = sessionId.safeParse(hash.slice(SESSION_FRAGMENT.length));
  return parsed.data ?? null;
};

export const tripPlannerHref = (path: string, id: string) => `${path}${SESSION_FRAGMENT}${id}`;

export const tripPlannerPlaceHref = (slug: string, id?: string) =>
  id ? tripPlannerHref(appRoutes.park(slug), id) : appRoutes.park(slug);

export const isSameTabTripPlannerClick = (event: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

export const markTripPlannerDeparture = (href: string) => {
  pendingDetailHref = href;
};

export const recordTripPlannerDetailEntry = (href: string) => {
  if (pendingDetailHref === href) {
    pendingDetailHref = null;
    window.history.replaceState({ [HISTORY_RETURN_KEY]: href }, "");
  }
};

export const canGoBackToTripPlanner = (href: string) =>
  window.history.state?.[HISTORY_RETURN_KEY] === href;
