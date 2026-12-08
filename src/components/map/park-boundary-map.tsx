"use client";

import type { FeatureCollection } from "geojson";
import { Map as MapIcon } from "lucide-react";
import * as maplibregl from "maplibre-gl";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { resolveTooltipPosition, TOOLTIP_CONTENT_CLASS_NAME } from "@/components/ui/tooltip";
import { formatParkAreaValue, type ParkDetail } from "@/lib/parks";
import { ThreeDotPulse } from "../ui/three-dot-pulse";
import { MAP_FLOATING_CONTROL_BUTTON_CLASS_NAME } from "./map-floating-control-styles";
import { getMapOptions } from "./map-options";
import "maplibre-gl/dist/maplibre-gl.css";

type BoundaryGeoJson = NonNullable<ParkDetail["boundaryGeoJson"]>;

interface ParkBoundaryMapProps {
  boundaryGeoJson: BoundaryGeoJson;
  boundingBox: {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
  };
  markerPoint: {
    lat: number;
    lon: number;
  };
  parkName: string;
  linkedTrails?: NonNullable<ParkDetail["linkedTrails"]>;
  linkedAreas?: ParkDetail["linkedAreas"];
  visitedSlugs?: string[];
  selectedSlug?: string | null;
  previewSlug?: string | null;
  cameraRequest?: { slug: string | null; sequence: number } | null;
  onPreview?: (slug: string | null) => void;
  onPick?: (slug: string) => void;
  onReset?: () => void;
}

const EMPTY_AREAS: NonNullable<ParkDetail["linkedAreas"]> = [];
const EMPTY_TRAILS: NonNullable<ParkDetail["linkedTrails"]> = [];
const SOURCE_ID = "park-boundary";
const FILL_LAYER_ID = "park-boundary-fill";
const OUTLINE_LAYER_ID = "park-boundary-outline";
const AREA_SOURCE_ID = "park-subareas";
const AREA_FILL_ID = "park-subareas-fill";
const AREA_HALO_ID = "park-subareas-halo";
const AREA_OUTLINE_ID = "park-subareas-outline";
const AREA_VISITED_HALO_ID = "park-subareas-visited-halo";
const AREA_VISITED_LINE_ID = "park-subareas-visited-line";
const AREA_PREVIEW_HALO_ID = "park-subareas-preview-halo";
const AREA_PREVIEW_LINE_ID = "park-subareas-preview-line";
const AREA_ACTIVE_HALO_ID = "park-subareas-active-halo";
const AREA_ACTIVE_LINE_ID = "park-subareas-active-line";
const AREA_FILL_OPACITY = 0.14;
const AREA_HIGHLIGHT_FILL_OPACITY = 0.32;
const TRAIL_SOURCE_ID = "park-trails";
const TRAIL_HALO_ID = "park-trails-halo";
const TRAIL_LINE_ID = "park-trails-line";
const TRAIL_VISITED_HALO_ID = "park-trails-visited-halo";
const TRAIL_VISITED_LINE_ID = "park-trails-visited-line";
const TRAIL_PREVIEW_HALO_ID = "park-trails-preview-halo";
const TRAIL_PREVIEW_LINE_ID = "park-trails-preview-line";
const TRAIL_ACTIVE_HALO_ID = "park-trails-active-halo";
const TRAIL_ACTIVE_LINE_ID = "park-trails-active-line";
const TRAIL_HIT_ID = "park-trails-hit";
const TRAIL_HALO_COLOR = "#fff8e7";
const TRAIL_PREVIEW_COLOR = "#a75b34";
const TRAIL_HALO_WIDTH = 5.5;
const TRAIL_HALO_OPACITY = 0.95;
const TRAIL_LINE_LAYOUT = { "line-cap": "round", "line-join": "round" } as const;
const MAP_PADDING: maplibregl.PaddingOptions = {
  top: 4,
  right: 40,
  bottom: 40,
  left: 40,
};
const MAP_MIN_ZOOM = 3;
const MAP_MAX_ZOOM = 16;
const ZOOM_OUT_LEVELS_FROM_FIT = 3;

export const ParkBoundaryMap = ({
  boundaryGeoJson,
  boundingBox,
  markerPoint,
  parkName,
  linkedTrails = EMPTY_TRAILS,
  linkedAreas = EMPTY_AREAS,
  visitedSlugs = [],
  selectedSlug = null,
  previewSlug = null,
  cameraRequest = null,
  onPreview,
  onPick,
  onReset,
}: ParkBoundaryMapProps) => {
  const hasPreview =
    linkedAreas.some(({ slug }) => slug === previewSlug) ||
    linkedTrails.some(({ slug }) => slug === previewSlug);
  const highlightedSlug = hasPreview ? previewSlug : selectedSlug;
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const destroyedRef = useRef(false);
  const t = useTranslations("map");
  const parkT = useTranslations("park");
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const callbacksRef = useRef({ onPreview, onPick });
  callbacksRef.current = { onPreview, onPick };
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const hoverElement = useRef<HTMLSpanElement>(null);
  const hoverPoint = useRef<{ x: number; y: number } | null>(null);
  const positionLabel = useCallback(() => {
    const label = hoverElement.current;
    const container = mapContainerRef.current;
    const point = hoverPoint.current;
    if (!label || !container || !point) return;
    const pos = resolveTooltipPosition({
      preferredSide: "top",
      tooltipHeight: label.offsetHeight,
      tooltipWidth: label.offsetWidth,
      triggerRect: { left: point.x, top: point.y, width: 0, height: 0 },
      viewportHeight: container.clientHeight,
      viewportWidth: container.clientWidth,
    });
    label.style.left = `${pos.left}px`;
    label.style.top = `${pos.top}px`;
  }, []);
  useEffect(() => {
    if (hoverLabel !== null) positionLabel();
  }, [hoverLabel, positionLabel]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    destroyedRef.current = false;

    const map = new maplibregl.Map({
      ...getMapOptions(container),
      minZoom: MAP_MIN_ZOOM,
      maxZoom: MAP_MAX_ZOOM,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    map.on("load", () => {
      setIsMapLoaded(true);
    });

    mapRef.current = map;

    return () => {
      destroyedRef.current = true;
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
      setIsMapLoaded(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    const boundaryData: FeatureCollection = {
      ...boundaryGeoJson,
      features: boundaryGeoJson.features.map((feature) => ({ ...feature, properties: {} })),
    };
    map.addSource(SOURCE_ID, {
      type: "geojson",
      data: boundaryData,
    });

    map.addLayer({
      id: FILL_LAYER_ID,
      type: "fill",
      source: SOURCE_ID,
      paint: {
        "fill-color": "hsl(142 76% 36%)",
        "fill-opacity": 0.2,
      },
    });

    map.addLayer({
      id: OUTLINE_LAYER_ID,
      type: "line",
      source: SOURCE_ID,
      paint: {
        "line-color": "hsl(142 76% 36%)",
        "line-width": 2,
      },
    });

    // Fit to bounding box with padding
    const bounds: maplibregl.LngLatBoundsLike = [
      [boundingBox.minLon, boundingBox.minLat],
      [boundingBox.maxLon, boundingBox.maxLat],
    ];

    map.fitBounds(bounds, { padding: MAP_PADDING, duration: 0 });

    const fittedCamera = map.cameraForBounds(bounds, { padding: MAP_PADDING });
    if (typeof fittedCamera?.zoom === "number") {
      map.setMinZoom(Math.max(MAP_MIN_ZOOM, fittedCamera.zoom - ZOOM_OUT_LEVELS_FROM_FIT));
    }

    // Add marker at park center
    markerRef.current?.remove();
    markerRef.current = new maplibregl.Marker()
      .setLngLat([markerPoint.lon, markerPoint.lat])
      .addTo(map);

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      if (destroyedRef.current) return;
      if (map.getLayer(FILL_LAYER_ID)) {
        map.removeLayer(FILL_LAYER_ID);
      }
      if (map.getLayer(OUTLINE_LAYER_ID)) {
        map.removeLayer(OUTLINE_LAYER_ID);
      }
      if (map.getSource(SOURCE_ID)) {
        map.removeSource(SOURCE_ID);
      }
    };
  }, [boundaryGeoJson, boundingBox, markerPoint, isMapLoaded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || linkedAreas.length === 0) return;

    const data: FeatureCollection = {
      type: "FeatureCollection",
      features: linkedAreas.flatMap(({ slug, isRestStop = false, boundaryGeoJson }) =>
        boundaryGeoJson.features
          .filter(({ geometry }) => geometry.type === "Polygon")
          .map((feature) => ({ ...feature, properties: { slug, isRestStop } })),
      ),
    };
    const beforeTrail = map.getLayer(TRAIL_HALO_ID) ? TRAIL_HALO_ID : undefined;
    map.addSource(AREA_SOURCE_ID, { type: "geojson", data });
    map.addLayer(
      {
        id: AREA_FILL_ID,
        type: "fill",
        source: AREA_SOURCE_ID,
        paint: {
          "fill-color": ["case", ["get", "isRestStop"], "#8b5cf6", "#2174ba"],
          "fill-opacity": AREA_FILL_OPACITY,
        },
      },
      beforeTrail,
    );
    map.addLayer(
      {
        id: AREA_HALO_ID,
        type: "line",
        source: AREA_SOURCE_ID,
        layout: TRAIL_LINE_LAYOUT,
        paint: { "line-color": TRAIL_HALO_COLOR, "line-width": 4.5, "line-opacity": 0.65 },
      },
      beforeTrail,
    );
    map.addLayer(
      {
        id: AREA_OUTLINE_ID,
        type: "line",
        source: AREA_SOURCE_ID,
        layout: TRAIL_LINE_LAYOUT,
        paint: {
          "line-color": ["case", ["get", "isRestStop"], "#6d28d9", "#155f9c"],
          "line-width": 3,
        },
      },
      beforeTrail,
    );
    const addAreaStateLayer = (
      id: string,
      color: string | maplibregl.ExpressionSpecification,
      width: number,
      opacity: number,
    ) => {
      map.addLayer(
        {
          id,
          type: "line",
          source: AREA_SOURCE_ID,
          layout: TRAIL_LINE_LAYOUT,
          filter: ["==", ["get", "slug"], ""],
          paint: { "line-color": color, "line-width": width, "line-opacity": opacity },
        },
        beforeTrail,
      );
    };
    addAreaStateLayer(AREA_VISITED_HALO_ID, TRAIL_HALO_COLOR, TRAIL_HALO_WIDTH, TRAIL_HALO_OPACITY);
    addAreaStateLayer(
      AREA_VISITED_LINE_ID,
      ["case", ["get", "isRestStop"], "#6d28d9", "#155f9c"],
      3.5,
      1,
    );
    addAreaStateLayer(AREA_PREVIEW_HALO_ID, TRAIL_HALO_COLOR, 7.5, 1);
    addAreaStateLayer(
      AREA_PREVIEW_LINE_ID,
      ["case", ["get", "isRestStop"], "#8b5cf6", "#2174ba"],
      4.5,
      1,
    );
    addAreaStateLayer(AREA_ACTIVE_HALO_ID, TRAIL_HALO_COLOR, TRAIL_HALO_WIDTH, TRAIL_HALO_OPACITY);
    addAreaStateLayer(
      AREA_ACTIVE_LINE_ID,
      ["case", ["get", "isRestStop"], "#5b21b6", "#0b4578"],
      3.5,
      1,
    );
    return () => {
      if (destroyedRef.current) return;
      map.removeLayer(AREA_ACTIVE_LINE_ID);
      map.removeLayer(AREA_ACTIVE_HALO_ID);
      map.removeLayer(AREA_PREVIEW_LINE_ID);
      map.removeLayer(AREA_PREVIEW_HALO_ID);
      map.removeLayer(AREA_VISITED_LINE_ID);
      map.removeLayer(AREA_VISITED_HALO_ID);
      map.removeLayer(AREA_OUTLINE_ID);
      map.removeLayer(AREA_HALO_ID);
      map.removeLayer(AREA_FILL_ID);
      map.removeSource(AREA_SOURCE_ID);
    };
  }, [isMapLoaded, linkedAreas]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || linkedAreas.length === 0) return;
    const fadeOtherAreas = hasPreview || linkedAreas.some(({ slug }) => slug === highlightedSlug);
    const focused: maplibregl.ExpressionSpecification = [
      "==",
      ["get", "slug"],
      highlightedSlug ?? "",
    ];
    const inactiveFilter: maplibregl.FilterSpecification | null = fadeOtherAreas
      ? ["!=", ["get", "slug"], highlightedSlug ?? ""]
      : null;
    const visited: maplibregl.ExpressionSpecification = [
      "in",
      ["get", "slug"],
      ["literal", visitedSlugs],
    ];
    const visitedFilter: maplibregl.FilterSpecification = [
      "all",
      visited,
      ["!=", ["get", "slug"], highlightedSlug ?? ""],
    ];
    const previewFilter: maplibregl.FilterSpecification = [
      "==",
      ["get", "slug"],
      highlightedSlug !== selectedSlug ? (highlightedSlug ?? "") : "",
    ];
    const activeFilter: maplibregl.FilterSpecification = [
      "==",
      ["get", "slug"],
      highlightedSlug === selectedSlug ? (selectedSlug ?? "") : "",
    ];
    map.setFilter(AREA_HALO_ID, inactiveFilter);
    map.setFilter(AREA_OUTLINE_ID, inactiveFilter);
    map.setPaintProperty(AREA_HALO_ID, "line-opacity", fadeOtherAreas ? 0.25 : 0.65);
    map.setPaintProperty(AREA_OUTLINE_ID, "line-width", fadeOtherAreas ? 2.5 : 3);
    map.setPaintProperty(AREA_OUTLINE_ID, "line-opacity", fadeOtherAreas ? 0.5 : 1);
    map.setFilter(AREA_VISITED_HALO_ID, visitedFilter);
    map.setFilter(AREA_VISITED_LINE_ID, visitedFilter);
    map.setPaintProperty(AREA_VISITED_HALO_ID, "line-opacity", hasPreview ? 0 : TRAIL_HALO_OPACITY);
    map.setPaintProperty(AREA_VISITED_LINE_ID, "line-opacity", hasPreview ? 0 : 1);
    map.setFilter(AREA_PREVIEW_HALO_ID, previewFilter);
    map.setFilter(AREA_PREVIEW_LINE_ID, previewFilter);
    map.setFilter(AREA_ACTIVE_HALO_ID, activeFilter);
    map.setFilter(AREA_ACTIVE_LINE_ID, activeFilter);
    map.setPaintProperty(AREA_FILL_ID, "fill-opacity", [
      "case",
      focused,
      AREA_HIGHLIGHT_FILL_OPACITY,
      visited,
      fadeOtherAreas ? 0.12 : AREA_HIGHLIGHT_FILL_OPACITY,
      fadeOtherAreas ? 0.05 : AREA_FILL_OPACITY,
    ]);
  }, [selectedSlug, highlightedSlug, hasPreview, isMapLoaded, linkedAreas, visitedSlugs]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || linkedTrails.length === 0) return;
    const data: FeatureCollection = {
      type: "FeatureCollection",
      features: linkedTrails.flatMap((trail) =>
        trail.boundaryGeoJson.features
          .filter((feature) => feature.geometry.type === "LineString")
          .map((feature) => ({ ...feature, properties: { slug: trail.slug } })),
      ),
    };
    map.addSource(TRAIL_SOURCE_ID, { type: "geojson", data });
    map.addLayer({
      id: TRAIL_HALO_ID,
      type: "line",
      source: TRAIL_SOURCE_ID,
      layout: TRAIL_LINE_LAYOUT,
      paint: { "line-color": TRAIL_HALO_COLOR, "line-width": 4.1, "line-opacity": 0.65 },
    });
    map.addLayer({
      id: TRAIL_LINE_ID,
      type: "line",
      source: TRAIL_SOURCE_ID,
      layout: TRAIL_LINE_LAYOUT,
      paint: { "line-color": "#8d4b32", "line-width": 3 },
    });
    map.addLayer({
      id: TRAIL_VISITED_HALO_ID,
      type: "line",
      source: TRAIL_SOURCE_ID,
      layout: TRAIL_LINE_LAYOUT,
      filter: ["==", ["get", "slug"], ""],
      paint: {
        "line-color": TRAIL_HALO_COLOR,
        "line-width": TRAIL_HALO_WIDTH,
        "line-opacity": TRAIL_HALO_OPACITY,
      },
    });
    map.addLayer({
      id: TRAIL_VISITED_LINE_ID,
      type: "line",
      source: TRAIL_SOURCE_ID,
      layout: TRAIL_LINE_LAYOUT,
      filter: ["==", ["get", "slug"], ""],
      paint: { "line-color": TRAIL_PREVIEW_COLOR, "line-width": 3.5 },
    });
    map.addLayer({
      id: TRAIL_PREVIEW_HALO_ID,
      type: "line",
      source: TRAIL_SOURCE_ID,
      layout: TRAIL_LINE_LAYOUT,
      filter: ["==", ["get", "slug"], ""],
      paint: { "line-color": TRAIL_HALO_COLOR, "line-width": 7.5, "line-opacity": 1 },
    });
    map.addLayer({
      id: TRAIL_PREVIEW_LINE_ID,
      type: "line",
      source: TRAIL_SOURCE_ID,
      layout: TRAIL_LINE_LAYOUT,
      filter: ["==", ["get", "slug"], ""],
      paint: { "line-color": TRAIL_PREVIEW_COLOR, "line-width": 4.5 },
    });
    map.addLayer({
      id: TRAIL_ACTIVE_HALO_ID,
      type: "line",
      source: TRAIL_SOURCE_ID,
      layout: TRAIL_LINE_LAYOUT,
      filter: ["==", ["get", "slug"], ""],
      paint: {
        "line-color": TRAIL_HALO_COLOR,
        "line-width": TRAIL_HALO_WIDTH,
        "line-opacity": TRAIL_HALO_OPACITY,
      },
    });
    map.addLayer({
      id: TRAIL_ACTIVE_LINE_ID,
      type: "line",
      source: TRAIL_SOURCE_ID,
      layout: TRAIL_LINE_LAYOUT,
      filter: ["==", ["get", "slug"], ""],
      paint: { "line-color": "#65321f", "line-width": 3.5 },
    });
    map.addLayer({
      id: TRAIL_HIT_ID,
      type: "line",
      source: TRAIL_SOURCE_ID,
      paint: { "line-color": "#000000", "line-opacity": 0, "line-width": 18 },
    });
    return () => {
      if (destroyedRef.current) return;
      for (const id of [
        TRAIL_HIT_ID,
        TRAIL_ACTIVE_LINE_ID,
        TRAIL_ACTIVE_HALO_ID,
        TRAIL_PREVIEW_LINE_ID,
        TRAIL_VISITED_HALO_ID,
        TRAIL_VISITED_LINE_ID,
        TRAIL_PREVIEW_HALO_ID,
        TRAIL_LINE_ID,
        TRAIL_HALO_ID,
      ])
        map.removeLayer(id);
      map.removeSource(TRAIL_SOURCE_ID);
    };
  }, [isMapLoaded, linkedTrails]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || (linkedTrails.length === 0 && linkedAreas.length === 0)) return;
    const canvas = map.getCanvas();
    let hoveredSlug: string | null = null;
    let touchStart: { x: number; y: number } | null = null;
    let lastTouch = 0;
    const closestTrail = (point: maplibregl.Point, overArea: boolean) => {
      const hits = map.queryRenderedFeatures(
        [
          [point.x - 9, point.y - 9],
          [point.x + 9, point.y + 9],
        ],
        { layers: [TRAIL_HIT_ID] },
      );
      const distances = new Map<string, number>();
      for (const feature of hits) {
        const slug = feature.properties?.slug;
        if (typeof slug !== "string" || feature.geometry.type !== "LineString") continue;
        const points = feature.geometry.coordinates.map((coordinate) =>
          map.project([coordinate[0], coordinate[1]]),
        );
        let distance = Number.POSITIVE_INFINITY;
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1];
          const b = points[i];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const fraction = Math.max(
            0,
            Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
          );
          distance = Math.min(
            distance,
            Math.hypot(point.x - a.x - fraction * dx, point.y - a.y - fraction * dy),
          );
        }
        // Keep the wider trail hit target from swallowing nearby area interiors.
        if (!overArea || distance <= 2) {
          distances.set(slug, Math.min(distances.get(slug) ?? Infinity, distance));
        }
      }
      return [...distances].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
    };
    const targetAt = (point: maplibregl.Point) => {
      const area =
        linkedAreas.length > 0
          ? map.queryRenderedFeatures(point, { layers: [AREA_FILL_ID] })[0]?.properties?.slug
          : null;
      const areaSlug = typeof area === "string" ? area : null;
      const trail = linkedTrails.length > 0 ? closestTrail(point, areaSlug !== null) : null;
      return trail ?? areaSlug;
    };
    const clearHover = () => {
      canvas.style.cursor = "";
      hoveredSlug = null;
      setHoverLabel(null);
      callbacksRef.current.onPreview?.(null);
    };
    const onMove = (event: maplibregl.MapMouseEvent) => {
      if (Date.now() - lastTouch < 700) return;
      const slug = targetAt(event.point);
      canvas.style.cursor = slug === null ? "" : "pointer";
      hoveredSlug = slug;
      callbacksRef.current.onPreview?.(slug);
      hoverPoint.current = event.point;
      setHoverLabel(slug ?? null);
      positionLabel();
    };
    const onClick = (event: maplibregl.MapMouseEvent) => {
      if (Date.now() - lastTouch < 700) return;
      const slug = hoveredSlug ?? targetAt(event.point);
      if (slug !== null) callbacksRef.current.onPick?.(slug);
    };
    const onTouchStart = (event: maplibregl.MapTouchEvent) => {
      lastTouch = Date.now();
      clearHover();
      touchStart = event.points.length === 1 ? event.points[0] : null;
    };
    const onTouchEnd = (event: maplibregl.MapTouchEvent) => {
      lastTouch = Date.now();
      const start = touchStart;
      touchStart = null;
      if (!start || event.originalEvent.changedTouches.length !== 1) return;
      const rect = canvas.getBoundingClientRect();
      const touch = event.originalEvent.changedTouches[0];
      const point = new maplibregl.Point(touch.clientX - rect.left, touch.clientY - rect.top);
      if (Math.hypot(point.x - start.x, point.y - start.y) > 8) return;
      const slug = targetAt(point);
      if (slug !== null) callbacksRef.current.onPick?.(slug);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") clearHover();
    };
    window.addEventListener("blur", clearHover);
    window.addEventListener("keydown", onKey);
    map.on("mousemove", onMove);
    map.on("mouseout", clearHover);
    map.on("movestart", clearHover);
    map.on("click", onClick);
    map.on("touchstart", onTouchStart);
    map.on("touchend", onTouchEnd);
    return () => {
      window.removeEventListener("blur", clearHover);
      window.removeEventListener("keydown", onKey);
      map.off("mousemove", onMove);
      map.off("mouseout", clearHover);
      map.off("movestart", clearHover);
      map.off("click", onClick);
      map.off("touchstart", onTouchStart);
      map.off("touchend", onTouchEnd);
      canvas.style.cursor = "";
    };
  }, [isMapLoaded, linkedTrails, linkedAreas, positionLabel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || !cameraRequest) return;
    const duration = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 600;
    if (cameraRequest.slug === null) {
      const bounds: maplibregl.LngLatBoundsLike = [
        [boundingBox.minLon, boundingBox.minLat],
        [boundingBox.maxLon, boundingBox.maxLat],
      ];
      map.setMinZoom(MAP_MIN_ZOOM);
      map.fitBounds(bounds, { padding: MAP_PADDING, duration });
      const camera = map.cameraForBounds(bounds, { padding: MAP_PADDING });
      if (typeof camera?.zoom === "number")
        map.setMinZoom(Math.max(MAP_MIN_ZOOM, camera.zoom - ZOOM_OUT_LEVELS_FROM_FIT));
      return;
    }
    const trail = linkedTrails.find((item) => item.slug === cameraRequest.slug);
    const area = linkedAreas.find((item) => item.slug === cameraRequest.slug);
    const bounds = new maplibregl.LngLatBounds();
    for (const { geometry } of trail?.boundaryGeoJson.features ?? []) {
      if (geometry.type === "LineString") {
        for (const [lng, lat] of geometry.coordinates) bounds.extend([lng, lat]);
      }
    }
    for (const { geometry } of area?.boundaryGeoJson.features ?? []) {
      if (geometry.type === "Polygon") {
        for (const [lng, lat] of geometry.coordinates.flat()) bounds.extend([lng, lat]);
      }
    }
    if (!bounds.isEmpty()) {
      map.setMinZoom(MAP_MIN_ZOOM);
      map.fitBounds(bounds.toArray(), {
        padding: MAP_PADDING,
        maxZoom: MAP_MAX_ZOOM,
        duration,
      });
    }
  }, [isMapLoaded, linkedTrails, linkedAreas, cameraRequest, boundingBox]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || linkedTrails.length === 0) return;
    const fadeOtherTrails = hasPreview || linkedTrails.some(({ slug }) => slug === highlightedSlug);
    const inactiveFilter: maplibregl.FilterSpecification | null = fadeOtherTrails
      ? ["!=", ["get", "slug"], highlightedSlug ?? ""]
      : null;
    map.setFilter(TRAIL_HALO_ID, inactiveFilter);
    map.setFilter(TRAIL_LINE_ID, inactiveFilter);
    map.setPaintProperty(TRAIL_HALO_ID, "line-opacity", fadeOtherTrails ? 0.25 : 0.65);
    map.setPaintProperty(TRAIL_LINE_ID, "line-width", fadeOtherTrails ? 2.5 : 3);
    map.setPaintProperty(TRAIL_LINE_ID, "line-opacity", fadeOtherTrails ? 0.5 : 1);
    const selectedFilter: maplibregl.FilterSpecification = [
      "==",
      ["get", "slug"],
      highlightedSlug === selectedSlug ? (selectedSlug ?? "") : "",
    ];
    const previewFilter: maplibregl.FilterSpecification = [
      "==",
      ["get", "slug"],
      highlightedSlug !== selectedSlug ? (highlightedSlug ?? "") : "",
    ];
    const visitedFilter: maplibregl.FilterSpecification = [
      "all",
      ["in", ["get", "slug"], ["literal", visitedSlugs]],
      ["!=", ["get", "slug"], highlightedSlug ?? ""],
    ];
    map.setPaintProperty(
      TRAIL_VISITED_HALO_ID,
      "line-opacity",
      hasPreview ? 0 : TRAIL_HALO_OPACITY,
    );
    map.setPaintProperty(TRAIL_VISITED_LINE_ID, "line-opacity", hasPreview ? 0 : 1);
    map.setFilter(TRAIL_VISITED_HALO_ID, visitedFilter);
    map.setFilter(TRAIL_VISITED_LINE_ID, visitedFilter);
    map.setFilter(TRAIL_ACTIVE_HALO_ID, selectedFilter);
    map.setFilter(TRAIL_ACTIVE_LINE_ID, selectedFilter);
    map.setFilter(TRAIL_PREVIEW_HALO_ID, previewFilter);
    map.setFilter(TRAIL_PREVIEW_LINE_ID, previewFilter);
  }, [selectedSlug, highlightedSlug, hasPreview, isMapLoaded, linkedTrails, visitedSlugs]);

  const hoveredTrail = linkedTrails.find((trail) => trail.slug === hoverLabel);
  const hoveredArea = linkedAreas.find((area) => area.slug === hoverLabel);
  const hoveredName = hoveredTrail?.name ?? hoveredArea?.name;
  const hoveredLength = hoveredTrail?.lengthKm;
  const hoveredAreaSize = hoveredArea?.areaKm2;

  return (
    <div>
      <div
        className={
          linkedTrails.length || linkedAreas.length
            ? "relative h-park-map-mobile w-full overflow-hidden rounded-lg border md:h-park-map-desktop"
            : "relative h-80 w-full overflow-hidden rounded-lg border md:h-park-map-desktop"
        }
      >
        <div
          ref={mapContainerRef}
          className="h-full w-full"
          role="application"
          aria-label={t("boundaryAriaLabel", { parkName })}
        />
        {hoveredName !== undefined && (
          <span
            ref={hoverElement}
            className={`${TOOLTIP_CONTENT_CLASS_NAME} absolute z-10 max-w-[min(calc(100%-1rem),20rem)]`}
          >
            <strong className="font-semibold">
              {hoveredName}
              {hoveredLength != null && hoveredLength !== 0
                ? ` · ${hoveredLength.toLocaleString("fi-FI")} km`
                : ""}
              {hoveredAreaSize != null && hoveredAreaSize > 0
                ? ` · ${parkT("areaSize", { size: formatParkAreaValue(hoveredAreaSize) })}`
                : ""}
            </strong>
          </span>
        )}
        {(linkedTrails.length > 0 || linkedAreas.length > 0) && (
          <Button
            type="button"
            variant="ghost"
            className={`absolute top-3 left-3 md:top-auto md:bottom-3 ${MAP_FLOATING_CONTROL_BUTTON_CLASS_NAME}`}
            aria-label={t("wholeArea")}
            onClick={onReset}
          >
            <MapIcon aria-hidden="true" />
          </Button>
        )}
        {!isMapLoaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-muted/50">
            <div className="flex flex-col items-center gap-2">
              <ThreeDotPulse size="lg" />
              <span className="text-sm text-muted-foreground">{t("loading")}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
