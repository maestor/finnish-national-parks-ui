import type * as maplibregl from "maplibre-gl";
import { MAP_PIN_PATH } from "./map-pin-path";

export const MAP_POINT_SOURCE_ID = "public-map-points";
export const MAP_POINT_LAYER_ID = "public-map-points";
export const MAP_POINT_ICON_ID = "public-map-pin";

const MAP_POINT_ICON_SIZE = 48;

export interface MapPointLayerPoint extends MapPointFeatureProperties {
  latitude: number;
  longitude: number;
}

interface MapPointFeatureProperties {
  visited?: boolean;
  color: string;
  id: string;
}

interface MapPointFeatureCollection {
  features: Array<{
    geometry: {
      coordinates: [number, number];
      type: "Point";
    };
    id: string;
    properties: MapPointFeatureProperties;
    type: "Feature";
  }>;
  type: "FeatureCollection";
}

const createMapPointFeatureCollection = (
  points: MapPointLayerPoint[],
): MapPointFeatureCollection => ({
  type: "FeatureCollection",
  features: points.map((point) => ({
    type: "Feature",
    id: point.id,
    properties: {
      color: point.color,
      visited: point.visited,
      id: point.id,
    },
    geometry: {
      type: "Point",
      coordinates: [point.longitude, point.latitude],
    },
  })),
});

const getPointSource = (map: maplibregl.Map): maplibregl.GeoJSONSource | undefined => {
  const source = map.getSource(MAP_POINT_SOURCE_ID);
  return source?.type === "geojson" ? (source as maplibregl.GeoJSONSource) : undefined;
};

export const syncMapPointLayer = (
  map: maplibregl.Map,
  points: MapPointLayerPoint[],
  { cluster = false } = {},
) => {
  const data = createMapPointFeatureCollection(points);
  const source = getPointSource(map);

  if (source) {
    source.setData(data);
  } else {
    map.addSource(MAP_POINT_SOURCE_ID, {
      type: "geojson",
      data,
      ...(cluster && {
        cluster,
        clusterRadius: 38,
        clusterMaxZoom: 14,
        clusterProperties: { visitedCount: ["+", ["case", ["get", "visited"], 1, 0]] },
      }),
    });
  }

  if (map.getLayer(MAP_POINT_LAYER_ID)) return;

  if (cluster) {
    const grouped: maplibregl.ExpressionSpecification = ["has", "point_count"];
    map.addLayer({
      id: MAP_POINT_LAYER_ID,
      type: "circle",
      source: MAP_POINT_SOURCE_ID,
      paint: {
        "circle-radius": [
          "case",
          grouped,
          ["step", ["get", "point_count"], 13, 10, 15, 100, 18],
          ["boolean", ["feature-state", "selected"], false],
          13,
          10,
        ],
        "circle-color": [
          "case",
          grouped,
          [
            "case",
            ["==", ["get", "visitedCount"], 0],
            "#475569",
            ["==", ["get", "visitedCount"], ["get", "point_count"]],
            "#126748",
            "#145ee0",
          ],
          ["get", "color"],
        ],
        "circle-stroke-width": 2,
        "circle-stroke-color": "#ffffff",
      },
    });
    const unvisited: maplibregl.ExpressionSpecification = [
      "!",
      ["any", grouped, ["get", "visited"]],
    ];
    map.addLayer({
      id: "park-labels",
      type: "symbol",
      source: MAP_POINT_SOURCE_ID,
      layout: {
        "text-field": [
          "case",
          grouped,
          ["to-string", ["get", "point_count"]],
          ["get", "visited"],
          "✓",
          "◇",
        ],
        "text-font": ["Arial Bold"],
        "text-size": ["case", unvisited, 17, 13],
        "text-offset": ["case", unvisited, ["literal", [0, -0.13]], ["literal", [0, 0]]],
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: { "text-color": "#ffffff" },
    });
  } else {
    map.addLayer({
      id: MAP_POINT_LAYER_ID,
      type: "symbol",
      source: MAP_POINT_SOURCE_ID,
      layout: {
        "icon-allow-overlap": true,
        "icon-anchor": "bottom",
        "icon-ignore-placement": true,
        "icon-image": MAP_POINT_ICON_ID,
        "icon-size": 1.1,
      },
      paint: {
        "icon-color": ["get", "color"],
        "icon-halo-blur": 0.2,
        "icon-halo-color": "#ffffff",
        "icon-halo-width": ["case", ["boolean", ["feature-state", "selected"], false], 2.5, 1],
        "icon-opacity": 0.98,
      },
    });
  }
};

const createMapPointIconImage = (): ImageData | undefined => {
  if (typeof document === "undefined" || typeof Path2D === "undefined") {
    return undefined;
  }

  const canvas = document.createElement("canvas");
  canvas.width = MAP_POINT_ICON_SIZE;
  canvas.height = MAP_POINT_ICON_SIZE;
  const context = canvas.getContext("2d");

  if (!context) {
    return undefined;
  }

  context.scale(2, 2);
  context.fillStyle = "#ffffff";
  context.fill(new Path2D(MAP_PIN_PATH));
  return context.getImageData(0, 0, MAP_POINT_ICON_SIZE, MAP_POINT_ICON_SIZE);
};

export const prepareMapPointIcon = (map: maplibregl.Map): boolean => {
  if (typeof map.hasImage !== "function" || typeof map.addImage !== "function") {
    return false;
  }

  if (map.hasImage(MAP_POINT_ICON_ID)) {
    return true;
  }

  const image = createMapPointIconImage();
  if (!image) {
    return false;
  }

  map.addImage(MAP_POINT_ICON_ID, image, { pixelRatio: 2, sdf: true });
  return true;
};

export const setMapPopupInteractivity = (popup: maplibregl.Popup, isInteractive: boolean) => {
  popup.getElement().style.pointerEvents = isInteractive ? "auto" : "none";
};

export const setMapPointSelection = (
  map: maplibregl.Map,
  previousId: string | null,
  nextId: string | null,
) => {
  if (previousId && previousId !== nextId) {
    map.removeFeatureState({ source: MAP_POINT_SOURCE_ID, id: previousId });
  }

  if (nextId) {
    map.setFeatureState({ source: MAP_POINT_SOURCE_ID, id: nextId }, { selected: true });
  }
};

export const bindMapPointLayerEvents = (
  map: maplibregl.Map,
  handlers: {
    onBackgroundClick: () => void;
    onPointClick: (id: string) => void;
    onPointEnter: (id: string) => void;
    onPointLeave: () => void;
  },
) => {
  // After a filter change the first hit must reconcile any existing hover popup.
  let hoveredPointId: string | null | undefined;
  const canvas = map.getCanvas();

  const hit = (event: maplibregl.MapMouseEvent) =>
    map.queryRenderedFeatures(event.point, { layers: [MAP_POINT_LAYER_ID] })[0];

  let disposed = false;
  const handleClick = async (event: maplibregl.MapMouseEvent) => {
    const feature = hit(event);
    const id = feature?.properties.id;
    if (typeof id === "string") {
      handlers.onPointClick(id);
      return;
    }
    handlers.onBackgroundClick();
    const clusterId = feature?.properties.cluster_id;
    if (typeof clusterId === "number" && feature.geometry.type === "Point") {
      const [lng, lat] = feature.geometry.coordinates;
      const zoom = await getPointSource(map)
        ?.getClusterExpansionZoom(clusterId)
        .catch(() => undefined);
      if (!disposed && zoom !== undefined) map.easeTo({ center: [lng, lat], zoom });
    }
  };

  const updateHover = (id: string | null) => {
    if (id === hoveredPointId) return;
    hoveredPointId = id;

    if (id === null) {
      handlers.onPointLeave();
    } else {
      handlers.onPointEnter(id);
    }
  };
  const handleMove = (event: maplibregl.MapMouseEvent) => {
    const feature = hit(event);
    canvas.style.cursor = feature ? "pointer" : "";
    updateHover(feature?.properties.id ?? null);
  };
  const handleOut = () => {
    canvas.style.cursor = "";
    updateHover(null);
  };

  map.on("click", handleClick);
  map.on("mousemove", handleMove);
  map.on("mouseout", handleOut);
  return () => {
    disposed = true;
    map.off("click", handleClick);
    map.off("mousemove", handleMove);
    map.off("mouseout", handleOut);
    canvas.style.cursor = "";
  };
};
