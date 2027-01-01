const CONTROL_PANEL_ROOT = "/hallinta";
const PUBLIC_TRIP_ROOT = "/retki";

export const publicVisitsRoutes = {
  timeline: "/kaynnit",
  map: "/kaynnit/kartta",
  parks: "/kaynnit/magneettijahti",
} as const;

export const appRoutes = {
  home: "/",
  login: "/kirjaudu",
  parks: "/paikat",
  park: (slug: string) => `/paikka/${slug}`,
  trips: "/retket",
  trip: (slug: string) => `/retki/${slug}`,
  visits: publicVisitsRoutes.timeline,
  tripPlanner: "/reissusuunnittelu",
  dateRangeReviewShare: (shareId: string) => `/ajanjaksokatsaus/jako/${shareId}`,
  dateRangeReviewShareImage: (shareId: string) => `/ajanjaksokatsaus/jako/${shareId}/kuva`,
  yearReviewShare: (shareId: string) => `/vuosikatsaus/jako/${shareId}`,
  yearReviewShareImage: (shareId: string) => `/vuosikatsaus/jako/${shareId}/kuva`,
  controlPanel: {
    root: CONTROL_PANEL_ROOT,
    parks: `${CONTROL_PANEL_ROOT}/paikat`,
    parkEdit: (slug: string) => `${CONTROL_PANEL_ROOT}/paikat/${slug}/muokkaa`,
    trips: `${CONTROL_PANEL_ROOT}/retket`,
    newTrip: `${CONTROL_PANEL_ROOT}/retket/uusi`,
    editTrip: (tripId: string | number) => `${CONTROL_PANEL_ROOT}/retket/${tripId}/muokkaa`,
    previewTrip: (tripId: string | number) => `${CONTROL_PANEL_ROOT}/retket/${tripId}/esikatselu`,
    visits: `${CONTROL_PANEL_ROOT}/kaynnit`,
    newVisit: `${CONTROL_PANEL_ROOT}/kaynnit/uusi`,
    editVisit: (visitId: string | number) => `${CONTROL_PANEL_ROOT}/kaynnit/${visitId}/muokkaa`,
    previewVisit: (visitId: string | number) =>
      `${CONTROL_PANEL_ROOT}/kaynnit/${visitId}/esikatselu`,
    dateRangeReview: `${CONTROL_PANEL_ROOT}/ajanjaksokatsaus`,
    yearReview: `${CONTROL_PANEL_ROOT}/vuosikatsaus`,
    system: `/hallinta/jarjestelma`,
    performance: `/hallinta/jarjestelma/suorituskyky`,
    architecture: `/hallinta/jarjestelma/arkkitehtuuri`,
    admins: `${CONTROL_PANEL_ROOT}/kayttajat`,
    cache: `${CONTROL_PANEL_ROOT}/valimuisti`,
  },
} as const;

export const legacyAppRedirects = [
  { source: "/login", destination: appRoutes.login, permanent: true },
  { source: "/parks", destination: appRoutes.parks, permanent: true },
  { source: "/trips", destination: appRoutes.trips, permanent: true },
  { source: "/park/:slug", destination: "/paikka/:slug", permanent: true },
  { source: "/trip/:slug", destination: "/retki/:slug", permanent: true },
  { source: "/visits", destination: appRoutes.visits, permanent: true },
  { source: "/trip-planner", destination: appRoutes.tripPlanner, permanent: true },
  { source: "/control-panel", destination: appRoutes.controlPanel.root, permanent: true },
  {
    source: "/control-panel/parks",
    destination: appRoutes.controlPanel.parks,
    permanent: true,
  },
  {
    source: "/control-panel/parks/:slug/edit",
    destination: "/hallinta/paikat/:slug/muokkaa",
    permanent: true,
  },
  {
    source: "/control-panel/trips",
    destination: appRoutes.controlPanel.trips,
    permanent: true,
  },
  {
    source: "/control-panel/trips/new",
    destination: appRoutes.controlPanel.newTrip,
    permanent: true,
  },
  {
    source: "/control-panel/trips/:id/edit",
    destination: "/hallinta/retket/:id/muokkaa",
    permanent: true,
  },
  {
    source: "/control-panel/visits",
    destination: appRoutes.controlPanel.visits,
    permanent: true,
  },
  {
    source: "/control-panel/visits/new",
    destination: appRoutes.controlPanel.newVisit,
    permanent: true,
  },
  {
    source: "/control-panel/visits/:id/edit",
    destination: "/hallinta/kaynnit/:id/muokkaa",
    permanent: true,
  },
  {
    source: "/control-panel/date-range-review",
    destination: appRoutes.controlPanel.dateRangeReview,
    permanent: true,
  },
  {
    source: "/control-panel/year-review",
    destination: appRoutes.controlPanel.yearReview,
    permanent: true,
  },
  {
    source: "/control-panel/admins",
    destination: appRoutes.controlPanel.admins,
    permanent: true,
  },
  { source: "/control-panel/system", destination: appRoutes.controlPanel.system, permanent: true },
  {
    source: "/control-panel/system/performance",
    destination: appRoutes.controlPanel.performance,
    permanent: true,
  },
  {
    source: "/control-panel/system/architecture",
    destination: appRoutes.controlPanel.architecture,
    permanent: true,
  },
  { source: "/control-panel/cache", destination: appRoutes.controlPanel.cache, permanent: true },
  {
    source: "/date-range-review/share/:shareId",
    destination: "/ajanjaksokatsaus/jako/:shareId",
    permanent: true,
  },
  {
    source: "/year-review/share/:shareId",
    destination: "/vuosikatsaus/jako/:shareId",
    permanent: true,
  },
] as const;

const splitPathAndSuffix = (path: string) => {
  const suffixIndex = path.search(/[?#]/);

  if (suffixIndex === -1) {
    return {
      pathname: path,
      suffix: "",
    };
  }

  return {
    pathname: path.slice(0, suffixIndex),
    suffix: path.slice(suffixIndex),
  };
};

const normalizePathname = (pathname: string) => {
  if (pathname === "/login") {
    return appRoutes.login;
  }

  if (pathname === "/parks") {
    return appRoutes.parks;
  }

  if (pathname === "/visits") {
    return appRoutes.visits;
  }

  if (pathname === "/trips") {
    return appRoutes.trips;
  }

  if (pathname === "/trip-planner") {
    return appRoutes.tripPlanner;
  }

  if (pathname === "/control-panel") {
    return appRoutes.controlPanel.root;
  }

  if (pathname === "/control-panel/parks") {
    return appRoutes.controlPanel.parks;
  }

  if (pathname === "/control-panel/trips") {
    return appRoutes.controlPanel.trips;
  }

  if (pathname === "/control-panel/trips/new") {
    return appRoutes.controlPanel.newTrip;
  }

  if (pathname === "/control-panel/visits") {
    return appRoutes.controlPanel.visits;
  }

  if (pathname === "/control-panel/visits/new") {
    return appRoutes.controlPanel.newVisit;
  }

  if (pathname === "/control-panel/date-range-review") {
    return appRoutes.controlPanel.dateRangeReview;
  }

  if (pathname === "/control-panel/year-review") {
    return appRoutes.controlPanel.yearReview;
  }

  if (pathname === "/control-panel/admins") {
    return appRoutes.controlPanel.admins;
  }
  if (pathname === "/control-panel/system") return appRoutes.controlPanel.system;
  if (pathname === "/control-panel/system/performance") return appRoutes.controlPanel.performance;
  if (pathname === "/control-panel/system/architecture") return appRoutes.controlPanel.architecture;
  if (pathname === "/control-panel/cache") {
    return appRoutes.controlPanel.cache;
  }

  const parkMatch = /^\/park\/([^/]+)$/.exec(pathname);
  if (parkMatch) {
    return appRoutes.park(parkMatch[1]);
  }

  const tripMatch = /^\/trip\/([^/]+)$/.exec(pathname);
  if (tripMatch) {
    return appRoutes.trip(tripMatch[1]);
  }

  const dateRangeReviewShareMatch = /^\/date-range-review\/share\/([^/]+)$/.exec(pathname);
  if (dateRangeReviewShareMatch) {
    return appRoutes.dateRangeReviewShare(dateRangeReviewShareMatch[1]);
  }

  const yearReviewShareMatch = /^\/year-review\/share\/([^/]+)$/.exec(pathname);
  if (yearReviewShareMatch) {
    return appRoutes.yearReviewShare(yearReviewShareMatch[1]);
  }

  const controlPanelParkEditMatch = /^\/control-panel\/parks\/([^/]+)\/edit$/.exec(pathname);
  if (controlPanelParkEditMatch) {
    return appRoutes.controlPanel.parkEdit(controlPanelParkEditMatch[1]);
  }

  const controlPanelTripEditMatch = /^\/control-panel\/trips\/([^/]+)\/edit$/.exec(pathname);
  if (controlPanelTripEditMatch) {
    return appRoutes.controlPanel.editTrip(controlPanelTripEditMatch[1]);
  }

  const controlPanelVisitEditMatch = /^\/control-panel\/visits\/([^/]+)\/edit$/.exec(pathname);
  if (controlPanelVisitEditMatch) {
    return appRoutes.controlPanel.editVisit(controlPanelVisitEditMatch[1]);
  }

  const controlPanelTripPreviewMatch = /^\/control-panel\/trips\/([^/]+)\/preview$/.exec(pathname);
  if (controlPanelTripPreviewMatch) {
    return appRoutes.controlPanel.previewTrip(controlPanelTripPreviewMatch[1]);
  }

  const controlPanelVisitPreviewMatch = /^\/control-panel\/visits\/([^/]+)\/preview$/.exec(
    pathname,
  );
  if (controlPanelVisitPreviewMatch) {
    return appRoutes.controlPanel.previewVisit(controlPanelVisitPreviewMatch[1]);
  }

  return pathname;
};

export const normalizeAppPath = (path: string) => {
  const { pathname, suffix } = splitPathAndSuffix(path);
  return `${normalizePathname(pathname)}${suffix}`;
};

const isExactOrNestedPath = (pathname: string, route: string) =>
  pathname === route || pathname.startsWith(`${route}/`);

export const appRoutePatterns = {
  isControlPanelPath: (path: string) =>
    isExactOrNestedPath(normalizePathname(path), appRoutes.controlPanel.root),
  isLoginPath: (path: string) => normalizePathname(path) === appRoutes.login,
  isParksPath: (path: string) => normalizePathname(path) === appRoutes.parks,
  isTripPlannerPath: (path: string) => normalizePathname(path) === appRoutes.tripPlanner,
  isTripsPath: (path: string) => {
    const normalizedPath = normalizePathname(path);
    return normalizedPath === appRoutes.trips || normalizedPath.startsWith(`${PUBLIC_TRIP_ROOT}/`);
  },
  isVisitsPath: (path: string) => isExactOrNestedPath(normalizePathname(path), appRoutes.visits),
  isDateRangeReviewSharePath: (path: string) =>
    /^\/ajanjaksokatsaus\/jako\/[^/]+$/.test(normalizePathname(path)),
  isYearReviewSharePath: (path: string) =>
    /^\/vuosikatsaus\/jako\/[^/]+$/.test(normalizePathname(path)),
} as const;

export const createPathWithSearchParams = (
  pathname: string,
  params: Record<string, string | number | boolean | null | undefined>,
) => {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) {
      continue;
    }

    searchParams.set(key, String(value));
  }

  const query = searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
};

export const isSystemTool = (path: string) =>
  path === appRoutes.controlPanel.admins ||
  path === appRoutes.controlPanel.cache ||
  path.startsWith(appRoutes.controlPanel.system + "/");
