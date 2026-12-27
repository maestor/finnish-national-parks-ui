"use client";

import { Map as MapIcon } from "lucide-react";
import * as maplibregl from "maplibre-gl";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { getParkTypeDisplayName } from "@/lib/parks";
import type {
  TripPlannerResolvedLocation,
  TripPlannerRouteResult,
  TripPlannerSearchAreaResult,
  TripPlannerUiParkResult,
} from "@/lib/trip-planner";
import { MAP_FLOATING_CONTROL_BUTTON_CLASS_NAME } from "../map/map-floating-control-styles";
import { getMapOptions } from "../map/map-options";
import {
  bindMapPointLayerEvents,
  prepareMapPointIcon,
  setMapPopupInteractivity,
  syncMapPointLayer,
} from "../map/map-point-layer";
import { ThreeDotPulse } from "../ui/three-dot-pulse";
import { type TripPlannerCamera, tripPlannerPlaceHref } from "./trip-planner-session";
import "maplibre-gl/dist/maplibre-gl.css";

interface TripPlannerMapProps {
  destination: TripPlannerResolvedLocation | null;
  distanceLabel: string;
  mode: "nearby" | "route";
  origin: TripPlannerResolvedLocation;
  parks: TripPlannerUiParkResult[];
  route: TripPlannerRouteResult | null;
  searchArea: TripPlannerSearchAreaResult | null;
  initialCamera?: TripPlannerCamera | null;
  initialSelectedSlug?: string | null;
  onCameraChange?: (camera: TripPlannerCamera) => void;
  onSelectionChange?: (slug: string | null) => void;
  searchId?: string;
  onOpenPlace?: (event: MouseEvent, slug: string, view: "map", link: HTMLAnchorElement) => void;
}

interface PopupLabels {
  distance: string;
  openParkPage: string;
}

const DISTANCE_FORMATTER = new Intl.NumberFormat("fi-FI", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});
const HOVER_CLOSE_DELAY = 250;
// The fit and zoom controls occupy the top corners, and attribution sits at the bottom.
const MAP_FIT_PADDING = { top: 72, right: 20, bottom: 36, left: 20 };
const ROUTE_LINE_LAYER_ID = "trip-planner-route-line";
const ROUTE_SOURCE_ID = "trip-planner-route";
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const POPUP_DETAIL_ROW_CLASS_NAME =
  "rounded-xl border border-border theme-panel px-3 py-2 shadow-[0_10px_20px_rgba(var(--shadow-rgb),0.1),inset_0_1px_0_rgba(var(--highlight-rgb),0.55)] dark:shadow-[0_14px_24px_rgba(var(--shadow-rgb),0.22),inset_0_1px_0_rgba(var(--highlight-rgb),0.06)]";

const getVisibleBounds = (
  baseBoundingBox:
    | TripPlannerRouteResult["boundingBox"]
    | TripPlannerSearchAreaResult["boundingBox"],
  parks: TripPlannerUiParkResult[],
): maplibregl.LngLatBoundsLike => {
  const combinedBounds = parks.reduce(
    (currentBounds, park) => ({
      minLon: Math.min(currentBounds.minLon, park.boundingBox.minLon),
      minLat: Math.min(currentBounds.minLat, park.boundingBox.minLat),
      maxLon: Math.max(currentBounds.maxLon, park.boundingBox.maxLon),
      maxLat: Math.max(currentBounds.maxLat, park.boundingBox.maxLat),
    }),
    {
      minLon: baseBoundingBox.minLon,
      minLat: baseBoundingBox.minLat,
      maxLon: baseBoundingBox.maxLon,
      maxLat: baseBoundingBox.maxLat,
    },
  );

  return [
    [combinedBounds.minLon, combinedBounds.minLat],
    [combinedBounds.maxLon, combinedBounds.maxLat],
  ];
};

const createSvgPin = (fill: string, className = "pointer-events-none h-7 w-7 drop-shadow-md") => {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", fill);
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("xmlns", SVG_NAMESPACE);

  const path = document.createElementNS(SVG_NAMESPACE, "path");
  path.setAttribute(
    "d",
    "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z",
  );
  svg.appendChild(path);

  return svg;
};

const createStrokeIcon = (pathDefinition: string) => {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("class", "h-3.5 w-3.5 shrink-0");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("xmlns", SVG_NAMESPACE);

  const path = document.createElementNS(SVG_NAMESPACE, "path");
  path.setAttribute("d", pathDefinition);
  svg.appendChild(path);

  return svg;
};

const createEndpointMarkerElement = (label: string, toneClassName: string) => {
  const marker = document.createElement("div");
  marker.className =
    "flex h-4 w-4 items-center justify-center rounded-full border-2 border-border shadow-sm";
  marker.classList.add(toneClassName);
  marker.setAttribute("aria-hidden", "true");
  marker.title = label;
  return marker;
};

const createPopupNode = (
  park: TripPlannerUiParkResult,
  labels: PopupLabels,
  searchId: TripPlannerMapProps["searchId"],
  onOpenPlace: TripPlannerMapProps["onOpenPlace"],
) => {
  const bindPlaceLink = (link: HTMLAnchorElement) => {
    link.href = tripPlannerPlaceHref(park.slug, searchId);
    link.addEventListener("click", (event) => {
      event.stopPropagation();
      onOpenPlace?.(event, park.slug, "map", link);
    });
  };
  const container = document.createElement("div");
  container.className = "trip-planner-map-popup-card max-w-[280px] p-3 text-foreground";

  const body = document.createElement("div");
  body.className = "trip-planner-map-popup-body";

  const header = document.createElement("header");
  header.className = "flex items-start gap-3";

  const pinIcon = document.createElement("span");
  pinIcon.className = "shrink-0";
  pinIcon.appendChild(
    createSvgPin(park.visitedSummary.visited ? "#16a34a" : "#64748b", "mt-0.5 h-4 w-4 shrink-0"),
  );

  const title = document.createElement("h3");
  title.className = "min-w-0 wrap-anywhere text-sm leading-tight font-semibold";

  const titleLink = document.createElement("a");
  bindPlaceLink(titleLink);
  titleLink.className =
    "inline-flex min-h-11 items-center text-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  titleLink.textContent = park.name;
  title.appendChild(titleLink);
  header.append(pinIcon, title);
  body.appendChild(header);

  const details = document.createElement("div");
  details.className = "mt-3 space-y-2 text-xs text-muted-foreground";

  const typeRow = document.createElement("p");
  typeRow.className = `flex items-center gap-1.5 ${POPUP_DETAIL_ROW_CLASS_NAME}`;
  typeRow.appendChild(createStrokeIcon("m8 3 4 8 5-5 5 15H2L8 3z"));
  const typeText = document.createElement("span");
  typeText.textContent = getParkTypeDisplayName(park);
  typeRow.appendChild(typeText);
  details.appendChild(typeRow);

  const addressRow = document.createElement("p");
  addressRow.className = `truncate ${POPUP_DETAIL_ROW_CLASS_NAME}`;
  addressRow.textContent = park.address;
  addressRow.title = park.address;
  details.appendChild(addressRow);

  const distanceRow = document.createElement("p");
  distanceRow.className = POPUP_DETAIL_ROW_CLASS_NAME;
  distanceRow.textContent = `${labels.distance} ${DISTANCE_FORMATTER.format(park.distanceKm)} km`;
  details.appendChild(distanceRow);

  body.appendChild(details);
  container.appendChild(body);

  const actionLink = document.createElement("a");
  bindPlaceLink(actionLink);
  actionLink.className =
    "inline-flex min-h-11 items-center self-center rounded-full border border-border bg-control px-3 py-1.5 text-xs font-medium text-link shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.55)] transition-colors hover:bg-accent";
  actionLink.textContent = labels.openParkPage;
  const actionRow = document.createElement("div");
  actionRow.className = "mt-3 flex shrink-0 justify-center";
  actionRow.appendChild(actionLink);
  container.appendChild(actionRow);

  return container;
};

export const TripPlannerMap = ({
  destination,
  distanceLabel,
  mode,
  origin,
  parks,
  route,
  searchArea,
  initialCamera = null,
  initialSelectedSlug = null,
  onCameraChange,
  onSelectionChange,
  searchId,
  onOpenPlace,
}: TripPlannerMapProps) => {
  const t = useTranslations("tripPlanner");
  const mapT = useTranslations("map");
  const openParkPageLabel = mapT("openParkPage");
  const mapLocale = useRef({
    "NavigationControl.ZoomIn": t("map.zoomIn"),
    "NavigationControl.ZoomOut": t("map.zoomOut"),
    "CooperativeGesturesHandler.WindowsHelpText": t("map.scrollHelp"),
    "CooperativeGesturesHandler.MacHelpText": t("map.scrollHelpMac"),
    "CooperativeGesturesHandler.MobileHelpText": t("map.touchHelp"),
  });
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRefs = useRef<maplibregl.Marker[]>([]);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const popupSlugRef = useRef<string | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeSlugRef = useRef<string | null>(null);
  const hoveredSlugRef = useRef<string | null>(null);
  const destroyedRef = useRef(false);
  const initialCameraRef = useRef(initialCamera);
  const hasSetCameraRef = useRef(false);
  const [activeSlug, setActiveSlug] = useState(initialSelectedSlug);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  useEffect(() => {
    activeSlugRef.current = activeSlug;
    onSelectionChange?.(activeSlug);
  }, [activeSlug, onSelectionChange]);

  useEffect(() => {
    hoveredSlugRef.current = hoveredSlug;
  }, [hoveredSlug]);

  useEffect(() => {
    const visibleSlugs = new Set(parks.map((park) => park.slug));

    if (activeSlug && !visibleSlugs.has(activeSlug)) {
      setActiveSlug(null);
    }

    if (hoveredSlug && !visibleSlugs.has(hoveredSlug)) {
      setHoveredSlug(null);
    }
  }, [activeSlug, hoveredSlug, parks]);

  const cancelClose = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
    }

    hoverTimerRef.current = setTimeout(() => {
      setHoveredSlug(null);
    }, HOVER_CLOSE_DELAY);
  }, []);

  const syncPopupVisibility = useCallback(
    (currentActiveSlug: string | null, currentHoveredSlug: string | null) => {
      const map = mapRef.current;
      if (!map) {
        return;
      }

      const slugToShow = currentActiveSlug ?? currentHoveredSlug;
      const park = slugToShow ? parks.find(({ slug }) => slug === slugToShow) : undefined;
      if (!slugToShow || !park) {
        popupRef.current?.remove();
        popupSlugRef.current = null;
        return;
      }

      const popup =
        popupRef.current ??
        new maplibregl.Popup({
          className: "trip-planner-map-popup",
          closeButton: false,
          closeOnClick: false,
          focusAfterOpen: false,
          maxWidth: "280px",
          offset: {
            bottom: [0, -30],
            center: [0, 12],
            left: [16, -16],
            right: [-16, -16],
            top: [0, 0],
            "bottom-left": [0, -32],
            "bottom-right": [0, -32],
            "top-left": [0, 0],
            "top-right": [0, 0],
          },
        });

      popupRef.current = popup;
      popup.setLngLat([park.markerPoint.lon, park.markerPoint.lat]);
      if (popupSlugRef.current !== slugToShow) {
        popup.setDOMContent(
          createPopupNode(
            park,
            {
              distance: distanceLabel,
              openParkPage: openParkPageLabel,
            },
            searchId,
            onOpenPlace,
          ),
        );
        popupSlugRef.current = slugToShow;
      }
      popup.addTo(map);
      setMapPopupInteractivity(popup, currentActiveSlug !== null);
    },
    [distanceLabel, openParkPageLabel, parks, searchId, onOpenPlace],
  );

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) {
      return;
    }

    destroyedRef.current = false;
    hasSetCameraRef.current = false;

    const map = new maplibregl.Map({
      ...getMapOptions(container),
      minZoom: 4,
      maxZoom: 15,
      cooperativeGestures: true,
      locale: mapLocale.current,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    if (onCameraChange) {
      map.on("moveend", () => {
        const { lng, lat } = map.getCenter().wrap();
        onCameraChange({ center: { lon: lng, lat }, zoom: map.getZoom() });
      });
    }
    map.on("load", () => {
      prepareMapPointIcon(map);
      setIsMapLoaded(true);
    });

    mapRef.current = map;

    return () => {
      destroyedRef.current = true;
      cancelClose();

      for (const marker of markerRefs.current) {
        marker.remove();
      }
      markerRefs.current = [];

      popupRef.current?.remove();
      popupRef.current = null;
      popupSlugRef.current = null;

      map.remove();
      mapRef.current = null;
      setIsMapLoaded(false);
    };
  }, [cancelClose, onCameraChange]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) {
      return;
    }

    if (route) {
      const routeFeature = {
        type: "Feature" as const,
        properties: {},
        geometry: route.geometry,
      };

      const existingSource = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
      if (existingSource) {
        existingSource.setData(routeFeature);
      } else {
        map.addSource(ROUTE_SOURCE_ID, {
          type: "geojson",
          data: routeFeature,
        });
      }

      if (!map.getLayer(ROUTE_LINE_LAYER_ID)) {
        map.addLayer({
          id: ROUTE_LINE_LAYER_ID,
          type: "line",
          source: ROUTE_SOURCE_ID,
          paint: {
            "line-color": "hsl(142 76% 36%)",
            "line-opacity": 0.9,
            "line-width": 5,
          },
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
        });
      }
    } else {
      if (map.getLayer(ROUTE_LINE_LAYER_ID)) {
        map.removeLayer(ROUTE_LINE_LAYER_ID);
      }

      if (map.getSource(ROUTE_SOURCE_ID)) {
        map.removeSource(ROUTE_SOURCE_ID);
      }
    }

    return () => {
      if (destroyedRef.current) {
        return;
      }

      if (map.getLayer(ROUTE_LINE_LAYER_ID)) {
        map.removeLayer(ROUTE_LINE_LAYER_ID);
      }

      if (map.getSource(ROUTE_SOURCE_ID)) {
        map.removeSource(ROUTE_SOURCE_ID);
      }
    };
  }, [isMapLoaded, route]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) {
      return;
    }

    for (const marker of markerRefs.current) {
      marker.remove();
    }
    markerRefs.current = [];

    popupRef.current?.remove();
    popupSlugRef.current = null;

    const nextMarkers = [
      new maplibregl.Marker({
        element: createEndpointMarkerElement(origin.displayName, "bg-sky-500"),
        anchor: "center",
      }).setLngLat([origin.coordinate.lon, origin.coordinate.lat]),
    ];

    if (destination) {
      nextMarkers.push(
        new maplibregl.Marker({
          element: createEndpointMarkerElement(destination.displayName, "bg-emerald-600"),
          anchor: "center",
        }).setLngLat([destination.coordinate.lon, destination.coordinate.lat]),
      );
    }

    syncMapPointLayer(
      map,
      parks.map((park) => ({
        color: park.visitedSummary.visited ? "#16a34a" : "#64748b",
        id: park.slug,
        latitude: park.markerPoint.lat,
        longitude: park.markerPoint.lon,
      })),
    );

    const cleanupPointEvents = bindMapPointLayerEvents(map, {
      onBackgroundClick: () => {
        setActiveSlug(null);
        setHoveredSlug(null);
      },
      onPointClick: (slug) => {
        cancelClose();
        setHoveredSlug(null);
        setActiveSlug((current) => (current === slug ? null : slug));
      },
      onPointEnter: (slug) => {
        if (activeSlugRef.current && activeSlugRef.current !== slug) {
          return;
        }

        cancelClose();
        setHoveredSlug(slug);
      },
      onPointLeave: scheduleClose,
    });

    for (const marker of nextMarkers) {
      marker.addTo(map);
    }

    markerRefs.current = nextMarkers;
    syncPopupVisibility(activeSlugRef.current, hoveredSlugRef.current);

    return cleanupPointEvents;
  }, [cancelClose, destination, isMapLoaded, origin, parks, scheduleClose, syncPopupVisibility]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || hasSetCameraRef.current) return;
    hasSetCameraRef.current = true;

    const storedCamera = initialCameraRef.current;
    if (storedCamera) {
      map.jumpTo({
        center: [storedCamera.center.lon, storedCamera.center.lat],
        zoom: storedCamera.zoom,
      });
      return;
    }

    const base = parks[0]?.boundingBox ??
      route?.boundingBox ??
      searchArea?.boundingBox ?? {
        minLat: origin.coordinate.lat,
        minLon: origin.coordinate.lon,
        maxLat: origin.coordinate.lat,
        maxLon: origin.coordinate.lon,
      };
    map.fitBounds(getVisibleBounds(base, parks), { padding: MAP_FIT_PADDING, duration: 0 });
  }, [isMapLoaded, origin, parks, route, searchArea]);

  useEffect(() => {
    if (isMapLoaded) syncPopupVisibility(activeSlug, hoveredSlug);
  }, [activeSlug, hoveredSlug, isMapLoaded, syncPopupVisibility]);

  const fitVisiblePlaces = () => {
    const first = parks[0];
    if (!first) return;
    mapRef.current?.fitBounds(getVisibleBounds(first.boundingBox, parks), {
      padding: MAP_FIT_PADDING,
      duration: 0,
    });
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveSlug(null);
        setHoveredSlug(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="relative h-[min(500px,max(240px,65svh))] overflow-hidden rounded-panel border border-border bg-control">
      <div
        ref={mapContainerRef}
        className="h-full w-full"
        role="application"
        aria-label={mode === "route" ? t("map.ariaLabel") : t("map.ariaLabelNearby")}
      />

      {parks.length > 0 && isMapLoaded === true && (
        <Button
          className={`absolute top-3 left-3 ${MAP_FLOATING_CONTROL_BUTTON_CLASS_NAME}`}
          type="button"
          variant="ghost"
          aria-label={t("map.fit")}
          title={t("map.fit")}
          onClick={fitVisiblePlaces}
        >
          <MapIcon aria-hidden="true" />
        </Button>
      )}

      {!isMapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/65 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2">
            <ThreeDotPulse size="lg" />
            <span className="text-sm text-muted-foreground">
              {mode === "route" ? t("map.loading") : t("map.loadingNearby")}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
