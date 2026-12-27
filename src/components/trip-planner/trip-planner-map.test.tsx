import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TripPlannerRouteResult, TripPlannerUiParkResult } from "@/lib/trip-planner";
import { TripPlannerMap } from "./trip-planner-map";

interface MockMarker {
  addTo: ReturnType<typeof vi.fn>;
  element: HTMLElement;
  remove: ReturnType<typeof vi.fn>;
  setLngLat: ReturnType<typeof vi.fn>;
  wrapper: HTMLElement;
}

const markerInstances: MockMarker[] = [];

const createMockMarker = (options?: { element?: HTMLElement }): MockMarker => {
  const element = options?.element ?? document.createElement("div");
  const wrapper = document.createElement("div");
  wrapper.className = "maplibregl-marker";
  wrapper.appendChild(element);
  const marker: MockMarker = {
    element,
    wrapper,
    setLngLat: vi.fn().mockReturnThis(),
    addTo: vi.fn(() => {
      document.body.appendChild(wrapper);
      return marker;
    }),
    remove: vi.fn(() => {
      wrapper.remove();
    }),
  };

  markerInstances.push(marker);
  return marker;
};

const createMockPopup = () => {
  const content = document.createElement("div");
  content.className = "maplibregl-popup-content";
  const wrapper = document.createElement("div");
  wrapper.className = "maplibregl-popup";
  wrapper.appendChild(content);

  const popup = {
    setLngLat: vi.fn(),
    setDOMContent: vi.fn((node: HTMLElement) => {
      content.replaceChildren(node);
      return popup;
    }),
    addTo: vi.fn(() => {
      document.body.appendChild(wrapper);
      return popup;
    }),
    remove: vi.fn(() => {
      wrapper.remove();
      return popup;
    }),
    getElement: vi.fn(() => wrapper),
  };

  popup.setLngLat.mockReturnThis();
  return popup;
};

const createMockMap = ({ autoLoad = true } = {}) => {
  const listeners: Record<string, Array<(event?: unknown) => void>> = {};
  const sources = new Map<string, { setData: ReturnType<typeof vi.fn> }>();
  const layers = new Set<string>();

  return {
    trigger: (event: string) => {
      for (const handler of listeners[event] ?? []) {
        handler({ point: { x: 0, y: 0 } });
      }
    },
    triggerPoint: (event: string, slug: string | null) => {
      act(() => {
        renderedPointSlug = slug;
        for (const handler of listeners[event] ?? []) {
          handler({ point: { x: 0, y: 0 } });
        }
        renderedPointSlug = null;
      });
    },
    on: vi.fn((event: string, handler: (event?: unknown) => void) => {
      listeners[event] ??= [];
      listeners[event].push(handler);
      if (event === "load" && autoLoad) handler();
    }),
    off: vi.fn((event: string, handler: (event?: unknown) => void) => {
      listeners[event] = (listeners[event] ?? []).filter((entry) => entry !== handler);
    }),
    remove: vi.fn(),
    resize: vi.fn(),
    addControl: vi.fn(),
    getCanvas: vi.fn(() => document.createElement("canvas")),
    addLayer: vi.fn((layer: { id: string }) => {
      layers.add(layer.id);
    }),
    addSource: vi.fn((sourceId: string, options: { data: unknown }) => {
      sources.set(sourceId, { setData: vi.fn() });
      void options;
    }),
    getLayer: vi.fn((layerId: string) => (layers.has(layerId) ? { id: layerId } : undefined)),
    getSource: vi.fn((sourceId: string) => sources.get(sourceId)),
    removeLayer: vi.fn(),
    removeSource: vi.fn(),
    queryRenderedFeatures: vi.fn(() =>
      renderedPointSlug ? [{ properties: { id: renderedPointSlug } }] : [],
    ),
    fitBounds: vi.fn(),
    jumpTo: vi.fn(),
    getCenter: vi.fn(() => ({ wrap: () => ({ lng: 24.5, lat: 60.3 }) })),
    getZoom: vi.fn(() => 9),
  };
};

let mockMap = createMockMap();
let renderedPointSlug: string | null = null;

vi.mock("maplibre-gl", () => ({
  // biome-ignore lint: Vitest v4 constructor mocks must be constructible.
  Map: vi.fn(function () {
    return mockMap;
  }),
  // biome-ignore lint: Vitest v4 constructor mocks must be constructible.
  Marker: vi.fn(function (options?: { element?: HTMLElement }) {
    return createMockMarker(options);
  }),
  // biome-ignore lint: Vitest v4 constructor mocks must be constructible.
  Popup: vi.fn(function () {
    return createMockPopup();
  }),
  NavigationControl: vi.fn(),
  setWorkerUrl: vi.fn(),
}));

const route: TripPlannerRouteResult = {
  boundingBox: {
    minLat: 60.1,
    minLon: 24.0,
    maxLat: 60.6,
    maxLon: 24.9,
  },
  distanceMeters: 100_000,
  durationSeconds: 5_400,
  geometry: {
    coordinates: [
      [24.0, 60.1],
      [24.5, 60.35],
      [24.9, 60.6],
    ],
    type: "LineString",
  },
  mode: "drive",
};

const parks: TripPlannerUiParkResult[] = [
  {
    address: "Nuuksiontie 83, 02820 Espoo",
    boundingBox: { minLat: 60.26, minLon: 24.48, maxLat: 60.35, maxLon: 24.58 },
    category: { slug: "national-park" },
    distanceKm: 4.2,
    markerPoint: { lat: 60.31, lon: 24.53 },
    name: "Nuuksion kansallispuisto",
    slug: "nuuksio",
    type: { name: "Kansallispuisto", slug: "national-park" },
    visitedSummary: { visitCount: 0, visited: false },
  },
  {
    address: "Hossantie 278A, 89920 Suomussalmi",
    boundingBox: { minLat: 60.02, minLon: 23.92, maxLat: 60.68, maxLon: 25.02 },
    category: { slug: "trails-and-routes" },
    distanceKm: 22.3,
    markerPoint: { lat: 60.62, lon: 24.96 },
    name: "Hossan polku",
    slug: "hossan-polku",
    type: { name: "Retkeilyreitti", slug: "hiking-trail" },
    visitedSummary: { visitCount: 1, visited: true },
  },
];

const routeModeProps = {
  destination: {
    coordinate: { lat: 60.6, lon: 24.9 },
    displayName: "Tampere",
    label: "Tampere",
  },
  distanceLabel: "tripPlanner.distanceFromRoute",
  mode: "route" as const,
  origin: {
    coordinate: { lat: 60.1, lon: 24.0 },
    displayName: "Helsinki",
    label: "Helsinki",
  },
  parks,
  route,
  searchArea: null,
};

describe("TripPlannerMap", () => {
  beforeEach(() => {
    markerInstances.length = 0;
    mockMap = createMockMap();
    renderedPointSlug = null;
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders an accessible map container", () => {
    render(<TripPlannerMap {...routeModeProps} />);

    expect(
      screen.getByRole("application", { name: "tripPlanner.map.ariaLabel" }),
    ).toBeInTheDocument();
  });

  it("renders route geometry, fits visible bounds, and places endpoint and park markers", () => {
    render(<TripPlannerMap {...routeModeProps} />);

    expect(mockMap.addSource).toHaveBeenCalledWith(
      "trip-planner-route",
      expect.objectContaining({
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: route.geometry,
        },
      }),
    );
    expect(mockMap.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "trip-planner-route-line",
        source: "trip-planner-route",
        type: "line",
      }),
    );
    expect(mockMap.fitBounds).toHaveBeenCalledWith(
      [
        [23.92, 60.02],
        [25.02, 60.68],
      ],
      expect.objectContaining({
        duration: 0,
      }),
    );
    expect(markerInstances).toHaveLength(2);
  });

  it("renders nearby results without adding route geometry", () => {
    render(
      <TripPlannerMap
        destination={null}
        distanceLabel="tripPlanner.distanceFromOrigin"
        mode="nearby"
        origin={{
          coordinate: { lat: 60.1, lon: 24.0 },
          displayName: "Helsinki",
          label: "Helsinki",
        }}
        parks={parks}
        route={null}
        searchArea={{
          boundingBox: {
            minLat: 59.95,
            minLon: 23.75,
            maxLat: 60.35,
            maxLon: 24.75,
          },
          center: { lat: 60.1, lon: 24.0 },
          maxDistanceKm: 25,
        }}
      />,
    );

    expect(mockMap.addSource).not.toHaveBeenCalledWith("trip-planner-route", expect.anything());
    expect(mockMap.addLayer).not.toHaveBeenCalledWith(
      expect.objectContaining({ id: "trip-planner-route-line" }),
    );
    expect(markerInstances).toHaveLength(1);
  });

  it("automatically frames the visible places even when the route extends beyond them", () => {
    render(<TripPlannerMap {...routeModeProps} parks={parks.slice(0, 1)} />);

    expect(mockMap.fitBounds).toHaveBeenCalledExactlyOnceWith(
      [
        [24.48, 60.26],
        [24.58, 60.35],
      ],
      { padding: { top: 72, right: 20, bottom: 36, left: 20 }, duration: 0 },
    );
  });

  it("keeps the current camera while filtering and fits only visible results on request", () => {
    const { rerender } = render(<TripPlannerMap {...routeModeProps} />);
    expect(mockMap.fitBounds).toHaveBeenCalledOnce();
    rerender(<TripPlannerMap {...routeModeProps} parks={parks.slice(0, 1)} />);
    expect(mockMap.fitBounds).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "tripPlanner.map.fit" }));
    expect(mockMap.fitBounds).toHaveBeenLastCalledWith(
      [
        [24.48, 60.26],
        [24.58, 60.35],
      ],
      { padding: { top: 72, right: 20, bottom: 36, left: 20 }, duration: 0 },
    );
  });

  it("restores the camera and selected popup without fitting and saves settled camera changes", () => {
    const onCameraChange = vi.fn();
    const onOpenPlace = vi.fn((event: MouseEvent) => event.preventDefault());
    const searchId = "41d48f1b-a14b-4514-a0fc-8664d977aa75";
    render(
      <TripPlannerMap
        {...routeModeProps}
        searchId={searchId}
        initialCamera={{ center: { lon: 24.53, lat: 60.31 }, zoom: 8 }}
        initialSelectedSlug="nuuksio"
        onCameraChange={onCameraChange}
        onOpenPlace={onOpenPlace}
      />,
    );
    expect(mockMap.jumpTo).toHaveBeenCalledWith({ center: [24.53, 60.31], zoom: 8 });
    expect(mockMap.fitBounds).not.toHaveBeenCalled();
    const title = screen.getByRole("link", { name: "Nuuksion kansallispuisto" });
    const action = screen.getByRole("link", { name: "map.openParkPage" });
    for (const link of [title, action]) {
      expect(link).toHaveAttribute("href", `/paikka/nuuksio#matkaopas=${searchId}`);
      fireEvent.click(link);
      expect(onOpenPlace).toHaveBeenLastCalledWith(expect.any(MouseEvent), "nuuksio", "map", link);
    }
    mockMap.trigger("move");
    expect(onCameraChange).not.toHaveBeenCalled();
    mockMap.trigger("moveend");
    expect(onCameraChange).toHaveBeenCalledWith({ center: { lon: 24.5, lat: 60.3 }, zoom: 9 });
  });

  it("opens a park popup with a park page link when a park pin is clicked", () => {
    render(<TripPlannerMap {...routeModeProps} />);

    mockMap.triggerPoint("click", "nuuksio");

    expect(screen.getByRole("link", { name: "Nuuksion kansallispuisto" })).toHaveAttribute(
      "href",
      "/paikka/nuuksio",
    );
    expect(screen.getByRole("link", { name: "map.openParkPage" })).toHaveAttribute(
      "href",
      "/paikka/nuuksio",
    );
  });

  it("shows a loading overlay until the map load event fires", async () => {
    mockMap = createMockMap({ autoLoad: false });

    render(<TripPlannerMap {...routeModeProps} />);

    expect(screen.getByText("tripPlanner.map.loading")).toBeInTheDocument();
    expect(mockMap.addSource).not.toHaveBeenCalled();

    await act(async () => {
      mockMap.trigger("load");
    });

    await waitFor(() => {
      expect(screen.queryByText("tripPlanner.map.loading")).not.toBeInTheDocument();
    });
    expect(mockMap.addSource).toHaveBeenCalled();
  });

  it("opens a popup on hover and closes it after hover leaves", async () => {
    vi.useFakeTimers();

    render(<TripPlannerMap {...routeModeProps} />);

    mockMap.triggerPoint("mousemove", "nuuksio");
    expect(screen.getByRole("link", { name: "Nuuksion kansallispuisto" })).toBeInTheDocument();

    mockMap.triggerPoint("mouseout", null);
    await act(async () => {
      vi.advanceTimersByTime(250);
    });

    expect(
      screen.queryByRole("link", { name: "Nuuksion kansallispuisto" }),
    ).not.toBeInTheDocument();
  });

  it("closes an open popup when escape is pressed", async () => {
    render(<TripPlannerMap {...routeModeProps} />);

    mockMap.triggerPoint("mousemove", "nuuksio");
    expect(screen.getByRole("link", { name: "Nuuksion kansallispuisto" })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() => {
      expect(
        screen.queryByRole("link", { name: "Nuuksion kansallispuisto" }),
      ).not.toBeInTheDocument();
    });
  });

  it("keeps the popup open for popup clicks but closes it when the user clicks the map background", () => {
    render(<TripPlannerMap {...routeModeProps} />);

    mockMap.triggerPoint("click", "nuuksio");

    const popupLink = screen.getByRole("link", { name: "Nuuksion kansallispuisto" });
    fireEvent.mouseDown(popupLink);

    expect(screen.getByRole("link", { name: "Nuuksion kansallispuisto" })).toBeInTheDocument();

    act(() => mockMap.trigger("click"));

    expect(
      screen.queryByRole("link", { name: "Nuuksion kansallispuisto" }),
    ).not.toBeInTheDocument();
  });

  it("clears an active popup when the matching park disappears from the result set", async () => {
    const { rerender } = render(<TripPlannerMap {...routeModeProps} />);

    mockMap.triggerPoint("click", "nuuksio");
    expect(screen.getByRole("link", { name: "Nuuksion kansallispuisto" })).toBeInTheDocument();

    rerender(<TripPlannerMap {...routeModeProps} parks={parks.slice(1)} />);

    await waitFor(() => {
      expect(
        screen.queryByRole("link", { name: "Nuuksion kansallispuisto" }),
      ).not.toBeInTheDocument();
    });
  });

  it("updates the existing route source without re-adding the route layer", () => {
    const existingSource = {
      setData: vi.fn(),
    };
    mockMap = createMockMap();
    (mockMap.getLayer as ReturnType<typeof vi.fn>).mockReturnValue({
      id: "trip-planner-route-line",
    });
    (mockMap.getSource as ReturnType<typeof vi.fn>).mockReturnValue(existingSource);

    render(<TripPlannerMap {...routeModeProps} />);

    expect(existingSource.setData).toHaveBeenCalledWith({
      type: "Feature",
      properties: {},
      geometry: route.geometry,
    });
    expect(mockMap.addSource).not.toHaveBeenCalledWith("trip-planner-route", expect.anything());
    expect(mockMap.addLayer).not.toHaveBeenCalledWith(
      expect.objectContaining({ id: "trip-planner-route-line" }),
    );
  });
});
