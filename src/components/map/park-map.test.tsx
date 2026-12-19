import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type FilterableMapPark, getParkTypeDisplayName } from "@/lib/parks";
import { ParkMap } from "./park-map";

const { homeMapControlsState } = vi.hoisted(() => ({
  homeMapControlsState: {
    value: {
      clearHomeParkFocusRequest: vi.fn(),
    },
  },
}));

const loadHandlers: Array<() => void> = [];
type MapEventHandler = (event?: unknown) => void;
const mapEventHandlers = new Map<string, MapEventHandler[]>();
const markerElements: HTMLElement[] = [];
let virtualPointElements: HTMLElement[] = [];
const popupInstances: Array<{
  addTo: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  setDOMContent: ReturnType<typeof vi.fn>;
}> = [];
let mapOptions: Record<string, unknown> | null = null;
let mapInstance: ReturnType<typeof createMockMap> | null = null;
const fitBoundsMock = vi.fn();
const easeToMock = vi.fn();
let renderedPointSlug: string | null = null;

const parks: FilterableMapPark[] = [
  {
    slug: "pallas",
    name: "Pallas-Yllästunturin kansallispuisto",
    areaKm2: 1020,
    address: "Pallasjärventie 14, 99300 Muonio",
    logo: {
      key: "pallas-logo.png",
      updatedAt: "2024-01-01T00:00:00Z",
      url: "https://example.com/pallas-logo.png",
    },
    parkUrl: "https://example.com/pallas",
    map: {
      key: "pallas-map.pdf",
      updatedAt: "2024-01-01T00:00:00Z",
      url: "https://example.com/pallas-map.pdf",
    },
    category: { name: "Kansallispuistot", slug: "national-park" },
    establishmentYear: 1938,
    hasMagnet: true,
    locationLabel: "Pallasjärventie 14",
    boundingBox: { minLat: 67, minLon: 23, maxLat: 68, maxLon: 24 },
    markerPoint: { lat: 67.5, lon: 23.5 },
    postalCode: "99300",
    postalOffice: "Muonio",
    type: { code: 1, id: 1, name: "Kansallispuisto", slug: "national-park" },
    visitedSummary: { visited: false, visitCount: 0, lastVisitedOn: null },
  },
  {
    slug: "hetta",
    name: "Hetta",
    displayTypeName: "Maailmanperintökohde",
    areaKm2: 10,
    address: "Hettantie 1, 99400 Enontekiö",
    logo: null,
    parkUrl: null,
    map: null,
    category: { name: "Muut LS-alueet", slug: "nature-reserve-area" },
    establishmentYear: null,
    hasMagnet: false,
    locationLabel: "Hettantie 1",
    boundingBox: { minLat: 67.1, minLon: 23.1, maxLat: 67.2, maxLon: 23.2 },
    markerPoint: { lat: 67.15, lon: 23.15 },
    postalCode: "99400",
    postalOffice: "Enontekiö",
    type: { code: 4, id: 4, name: "Muu luonnonsuojelualue", slug: "nature-reserve-area" },
    visitedSummary: { visited: false, visitCount: 0, lastVisitedOn: null },
  },
];

const parkGroup = {
  properties: { cluster_id: 42, point_count: 2 },
  geometry: { type: "Point", coordinates: [23.3, 67.3] },
};

const triggerMapLoad = () => {
  act(() => {
    for (const handler of loadHandlers.splice(0)) {
      handler();
    }
  });
};

const triggerMapEvent = (event: string, slug: string | null = null) => {
  act(() => {
    renderedPointSlug = slug;
    for (const handler of mapEventHandlers.get(event) ?? []) {
      handler({ point: { x: 0, y: 0 } });
    }
    renderedPointSlug = null;
  });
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
    }),
    getElement: vi.fn(() => wrapper),
  };

  popup.setLngLat.mockReturnThis();
  popupInstances.push(popup);
  return popup;
};

const createMockMarker = (options?: { element?: HTMLElement }) => {
  const element = options?.element ?? document.createElement("button");
  markerElements.push(element);

  const marker = {
    setLngLat: vi.fn(),
    addTo: vi.fn(),
    remove: vi.fn(),
    getElement: vi.fn(() => element),
  };

  marker.setLngLat.mockReturnThis();
  marker.addTo.mockReturnThis();
  return marker;
};

const createMockMap = (container: HTMLElement) => {
  const sources = new Map<
    string,
    {
      type: "geojson";
      setData: ReturnType<typeof vi.fn>;
      getClusterExpansionZoom: ReturnType<typeof vi.fn>;
    }
  >();
  const layers = new Set<string>();

  const syncVirtualPointElements = (data: {
    features: Array<{ properties?: { id?: string } }>;
  }) => {
    for (const element of virtualPointElements) {
      const index = markerElements.indexOf(element);
      if (index >= 0) {
        markerElements.splice(index, 1);
      }
    }

    virtualPointElements = data.features.flatMap((feature) => {
      const slug = feature.properties?.id;
      const park = parks.find(({ slug: parkSlug }) => parkSlug === slug);
      if (!slug || !park) {
        return [];
      }

      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", `${park.name}, ${getParkTypeDisplayName(park)}`);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      button.appendChild(svg);
      button.addEventListener("click", () => triggerMapEvent("click", slug));
      button.addEventListener("mousemove", () => triggerMapEvent("mousemove", slug));
      button.addEventListener("mouseleave", () => triggerMapEvent("mousemove", null));
      markerElements.push(button);
      return [button];
    });
  };

  return {
    on: vi.fn((event: string, handler: MapEventHandler) => {
      const handlers = mapEventHandlers.get(event) ?? [];
      handlers.push(handler);
      mapEventHandlers.set(event, handlers);
      if (event === "load") loadHandlers.push(handler);
    }),
    off: vi.fn((event: string, handler: MapEventHandler) => {
      mapEventHandlers.set(
        event,
        (mapEventHandlers.get(event) ?? []).filter((entry) => entry !== handler),
      );
    }),
    remove: vi.fn(),
    resize: vi.fn(),
    addControl: vi.fn((control: { __kind?: string }) => {
      if (control.__kind === "attribution") {
        const attribution = document.createElement("details");
        attribution.className =
          "maplibregl-ctrl maplibregl-ctrl-attrib maplibregl-compact maplibregl-compact-show";
        attribution.setAttribute("open", "");

        const button = document.createElement("summary");
        button.className = "maplibregl-ctrl-attrib-button";
        attribution.appendChild(button);

        const inner = document.createElement("div");
        inner.className = "maplibregl-ctrl-attrib-inner";
        inner.textContent = "MapLibre | © OpenStreetMap contributors | Improve this map";
        attribution.appendChild(inner);

        container.appendChild(attribution);
      }
    }),
    getContainer: vi.fn(() => container),
    getCanvas: vi.fn(() => container),
    getSource: vi.fn((sourceId: string) => sources.get(sourceId)),
    getLayer: vi.fn((layerId: string) => (layers.has(layerId) ? { id: layerId } : undefined)),
    addSource: vi.fn(
      (
        sourceId: string,
        options: { data: { features: Array<{ properties?: { id?: string } }> } },
      ) => {
        const source = {
          type: "geojson" as const,
          setData: vi.fn((data: { features: Array<{ properties?: { id?: string } }> }) => {
            syncVirtualPointElements(data);
          }),
          getClusterExpansionZoom: vi.fn(async () => 8),
        };
        sources.set(sourceId, source);
        syncVirtualPointElements(options.data);
      },
    ),
    addLayer: vi.fn((layer: { id: string }) => {
      layers.add(layer.id);
    }),
    queryRenderedFeatures: vi.fn((): Array<typeof parkGroup | { properties: { id: string } }> => {
      if (!renderedPointSlug) {
        return [];
      }
      return [{ properties: { id: renderedPointSlug } }];
    }),
    setFeatureState: vi.fn(),
    removeFeatureState: vi.fn(),
    fitBounds: fitBoundsMock,
    easeTo: easeToMock,
  };
};

vi.mock("../providers/home-map-controls-provider", () => ({
  useHomeMapControls: () => homeMapControlsState.value,
}));

vi.mock("maplibre-gl", () => ({
  // biome-ignore lint: Vitest v4 constructor mocks must be constructible.
  Map: vi.fn(function (options?: Record<string, unknown>) {
    mapOptions = options ?? null;
    const container = options?.container as HTMLElement;
    mapInstance = createMockMap(container);
    return mapInstance;
  }),
  // biome-ignore lint: Vitest v4 constructor mocks must be constructible.
  Marker: vi.fn(function (options?: { element?: HTMLElement }) {
    return createMockMarker(options);
  }),
  // biome-ignore lint: Vitest v4 constructor mocks must be constructible.
  Popup: vi.fn(function () {
    return createMockPopup();
  }),
  // biome-ignore lint: Vitest v4 constructor mocks must be constructible.
  AttributionControl: vi.fn(function (options?: Record<string, unknown>) {
    return { __kind: "attribution", options };
  }),
  NavigationControl: vi.fn(),
  setWorkerUrl: vi.fn(),
}));

describe("ParkMap", () => {
  beforeEach(() => {
    loadHandlers.length = 0;
    mapEventHandlers.clear();
    markerElements.length = 0;
    virtualPointElements = [];
    popupInstances.length = 0;
    mapOptions = null;
    mapInstance = null;
    homeMapControlsState.value = {
      clearHomeParkFocusRequest: vi.fn(),
    };
    fitBoundsMock.mockReset();
    easeToMock.mockReset();
    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn(),
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("zooms to the split of a group without opening a park popup", async () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();
    expect(mapInstance?.addSource).toHaveBeenCalledWith(
      "public-map-points",
      expect.objectContaining({ cluster: true }),
    );
    mapInstance?.queryRenderedFeatures
      .mockReturnValueOnce([parkGroup])
      .mockReturnValueOnce([parkGroup]);
    triggerMapEvent("mousemove");
    expect(mapInstance?.getCanvas().style.cursor).toBe("pointer");
    triggerMapEvent("click");
    await vi.waitFor(() =>
      expect(easeToMock).toHaveBeenCalledWith(
        expect.objectContaining({ center: [23.3, 67.3], zoom: 8 }),
      ),
    );
    expect(popupInstances).toHaveLength(0);
  });

  it("ignores a pending group zoom after filtering out its places", async () => {
    const { rerender } = render(<ParkMap parks={parks} />);
    triggerMapLoad();
    mapInstance?.queryRenderedFeatures.mockReturnValueOnce([parkGroup]);
    triggerMapEvent("click");
    rerender(<ParkMap parks={[]} />);
    await act(async () => {});
    expect(easeToMock).not.toHaveBeenCalled();
  });

  it("keeps singles selectable when a group no longer exists in the source", async () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();
    mapInstance
      ?.getSource("public-map-points")
      ?.getClusterExpansionZoom.mockRejectedValueOnce(new Error("Cluster not found"));
    mapInstance?.queryRenderedFeatures.mockReturnValueOnce([parkGroup]);
    await act(async () => triggerMapEvent("click"));
    expect(easeToMock).not.toHaveBeenCalled();
    triggerMapEvent("click", "hetta");
    expect(screen.getByText("Hetta")).toBeInTheDocument();
  });

  it("renders map container with accessible label", () => {
    render(<ParkMap parks={[]} />);
    expect(screen.getByRole("application", { name: "map.ariaLabel" })).toBeInTheDocument();
  });

  it("shows loading spinner before map is loaded", () => {
    render(<ParkMap parks={[]} />);
    expect(screen.getByText("map.loading")).toBeInTheDocument();
  });

  it.each([
    [1, 1],
    [2, 1.5],
  ])("limits map rendering work on a %sx display", (devicePixelRatio, expectedRatio) => {
    vi.stubGlobal("devicePixelRatio", devicePixelRatio);
    try {
      render(<ParkMap parks={parks} />);
      expect(mapOptions).toMatchObject({
        pixelRatio: expectedRatio,
        canvasContextAttributes: { powerPreference: "low-power" },
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("initializes the map against Finland bounds", () => {
    render(<ParkMap parks={[]} />);

    expect(mapOptions).toMatchObject({
      attributionControl: false,
      bounds: [
        [19.0, 59.5],
        [32.0, 70.5],
      ],
      fitBoundsOptions: {
        duration: 0,
        padding: 24,
      },
    });
  });

  it("uses the configured basemap with the shared rendering defaults", () => {
    const style = "https://maps.example.org/style.json";
    vi.stubEnv("NEXT_PUBLIC_MAP_STYLE_URL", style);
    try {
      render(<ParkMap parks={parks} />);
      expect(mapOptions).toMatchObject({
        style,
        canvasContextAttributes: { powerPreference: "low-power" },
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("adds a compact attribution control that starts collapsed behind the info button", async () => {
    const maplibregl = await import("maplibre-gl");

    render(<ParkMap parks={[]} />);

    expect(maplibregl.AttributionControl).toHaveBeenCalledWith({
      compact: true,
      customAttribution: '<a href="https://maplibre.org/" target="_blank">MapLibre</a>',
    });
    expect(mapInstance?.addControl).toHaveBeenCalledTimes(2);
    expect(document.querySelectorAll(".maplibregl-compact-show")).toHaveLength(0);
    expect(document.querySelector(".maplibregl-ctrl-attrib")).not.toHaveAttribute("open");
    expect(document.querySelector(".maplibregl-ctrl-attrib-button")).toBeInTheDocument();
    expect(document.querySelector(".maplibregl-ctrl-attrib-inner")).toHaveTextContent(
      "MapLibre | © OpenStreetMap contributors | Improve this map",
    );
  });

  it("keeps the compact attribution collapsed through the initial resize cycle", () => {
    render(<ParkMap parks={[]} />);

    triggerMapEvent("resize");

    expect(document.querySelectorAll(".maplibregl-compact-show")).toHaveLength(0);
    expect(document.querySelector(".maplibregl-ctrl-attrib")).not.toHaveAttribute("open");
  });

  it("initializes the map against the current filtered park bounds on first load", () => {
    render(<ParkMap parks={[parks[0], parks[1]].filter(Boolean)} />);

    expect(mapOptions).toMatchObject({
      bounds: [
        [23, 67],
        [24, 68],
      ],
      fitBoundsOptions: {
        duration: 0,
        padding: {
          top: 104,
          right: 48,
          bottom: 48,
          left: 48,
        },
      },
    });
  });

  it("displays error message when error prop is provided", () => {
    render(<ParkMap parks={[]} error="API error" />);
    expect(screen.getByText("map.loadError")).toBeInTheDocument();
    expect(screen.getByText("API error")).toBeInTheDocument();
  });

  it("does not show loading spinner when error is present", () => {
    render(<ParkMap parks={[]} error="API error" />);
    expect(screen.queryByText("map.loading")).not.toBeInTheDocument();
  });

  it("renders a current location button for the shared map", () => {
    render(<ParkMap parks={[]} />);

    expect(screen.getByRole("button", { name: "map.locateUser" })).toBeDisabled();

    triggerMapLoad();

    expect(screen.getByRole("button", { name: "map.locateUser" })).toBeEnabled();
  });

  it("renders additional floating controls next to the location button", () => {
    render(
      <ParkMap parks={[]} floatingControls={<button type="button">custom-map-control</button>} />,
    );

    expect(screen.getByRole("button", { name: "custom-map-control" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "map.locateUser" })).toBeInTheDocument();
  });

  it("can pin the mobile control stack to the viewport bottom edge", () => {
    const { container } = render(<ParkMap parks={[]} pinMobileControlsToViewport />);

    const locateButton = screen.getByRole("button", { name: "map.locateUser" });
    const controlsStack = locateButton.closest("div")?.parentElement;

    expect(controlsStack).not.toBeNull();
    expect(controlsStack).toHaveClass("fixed");
    expect(controlsStack).toHaveClass("bottom-[calc(env(safe-area-inset-bottom,0px)+1rem)]");
    expect(controlsStack).toHaveClass("md:absolute");
    expect(container.querySelector(".fixed")).toBe(controlsStack);
  });

  it("shows the park logo in the popup when a logo exists", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(markerElements[0]);

    const logo = document.querySelector('img[src="https://example.com/pallas-logo.png"]');
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveClass("h-12", "w-auto");
  });

  it("rounds the park area in the map popup", () => {
    render(<ParkMap parks={parks.map((park) => ({ ...park, areaKm2: 7.3962 }))} />);
    triggerMapLoad();
    fireEvent.click(markerElements[0]);
    expect(document.querySelector(".maplibregl-popup")).toHaveTextContent("7,4 km²");
  });

  it("shows trail length in the map popup", () => {
    render(<ParkMap parks={parks.map((park) => ({ ...park, areaKm2: null, lengthKm: 2.4 }))} />);
    triggerMapLoad();
    fireEvent.click(markerElements[0]);
    expect(document.querySelector(".maplibregl-popup")).toHaveTextContent("2,4 km");
  });

  it("builds popup content only when a park popup is first shown", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    // Building popup DOM eagerly would also fetch every park logo up front.
    for (const popup of popupInstances) {
      expect(popup.setDOMContent).not.toHaveBeenCalled();
    }

    fireEvent.click(markerElements[0]);

    const contentCalls = popupInstances.flatMap((popup) => popup.setDOMContent.mock.calls);
    expect(contentCalls).toHaveLength(1);
    const contentNode = contentCalls[0][0] as HTMLElement;
    expect(
      contentNode.querySelector('img[src="https://example.com/pallas-logo.png"]'),
    ).not.toBeNull();
  });

  it("does not show a logo in the popup when the park has no logo", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(markerElements[1]);

    expect(
      document.querySelector('img[src="https://example.com/pallas-logo.png"]'),
    ).not.toBeInTheDocument();
    expect(document.body).toHaveTextContent("Hetta");
  });

  it("closes a hover preview after the leave delay", async () => {
    vi.useFakeTimers();

    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.mouseMove(markerElements[0]);
    expect(document.body).toHaveTextContent("Pallas-Yllästunturin kansallispuisto");

    fireEvent.mouseLeave(markerElements[0]);
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(document.querySelector(".maplibregl-popup")).not.toBeInTheDocument();
  });

  it("allows direct hover transitions while a hover popup is open", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.mouseMove(markerElements[0]);
    expect(document.querySelector(".maplibregl-popup")).toHaveStyle({ pointerEvents: "none" });

    fireEvent.mouseMove(markerElements[0]);
    fireEvent.mouseMove(markerElements[1]);

    expect(mapInstance?.queryRenderedFeatures).toHaveBeenCalledTimes(3);
    expect(document.querySelector(".maplibregl-popup h3")).toHaveTextContent("Hetta");
  });

  it("keeps a clicked popup locked when hovering another marker", async () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.mouseMove(markerElements[0]);
    expect(document.body).toHaveTextContent("Pallas-Yllästunturin kansallispuisto");

    fireEvent.click(markerElements[0]);
    fireEvent.mouseMove(markerElements[1]);

    expect(document.body).toHaveTextContent("Pallas-Yllästunturin kansallispuisto");
    expect(document.body).not.toHaveTextContent("Hetta");
  });

  it("zooms toward a park when a marker is activated", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(markerElements[0]);

    expect(fitBoundsMock).toHaveBeenCalledWith(
      [
        [23, 67],
        [24, 68],
      ],
      expect.objectContaining({
        duration: 1200,
        maxZoom: 11,
      }),
    );
  });

  it("opens the popup when a marker is clicked without hovering first", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(markerElements[0]);

    expect(document.body).toHaveTextContent("Pallas-Yllästunturin kansallispuisto");
    expect(screen.getByRole("link", { name: "map.openParkPage" })).toHaveAttribute(
      "href",
      "/paikka/pallas",
    );
  });

  it("uses the custom display type name in map labels when available", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    expect(markerElements[1]).toHaveAttribute("aria-label", "Hetta, Maailmanperintökohde");

    fireEvent.click(markerElements[1]);

    expect(document.body).toHaveTextContent("Maailmanperintökohde");
    expect(document.body).not.toHaveTextContent("Muu luonnonsuojelualue");
  });

  it("renders custom display type names as text instead of executable markup", () => {
    const hostileParks: FilterableMapPark[] = [
      {
        ...parks[1],
        displayTypeName: '<script data-testid="injected-script">bad()</script>Turvallinen nimi',
      },
    ];

    render(<ParkMap parks={hostileParks} />);
    triggerMapLoad();

    fireEvent.click(markerElements[0]);

    expect(document.querySelector('[data-testid="injected-script"]')).not.toBeInTheDocument();
    expect(document.body).toHaveTextContent(
      '<script data-testid="injected-script">bad()</script>Turvallinen nimi',
    );
  });

  it("activates a park from an external home search focus request", () => {
    const { rerender } = render(<ParkMap parks={parks} />);
    triggerMapLoad();

    rerender(
      <ParkMap
        parks={parks}
        homeParkFocusRequest={{
          requestId: 1,
          slug: "hetta",
        }}
      />,
    );

    expect(fitBoundsMock).toHaveBeenCalledWith(
      [
        [23.1, 67.1],
        [23.2, 67.2],
      ],
      expect.objectContaining({
        duration: 1200,
        maxZoom: 11,
      }),
    );
    expect(document.body).toHaveTextContent("Hetta");
  });

  it("requests a fast current position suitable for map centering and focuses on success", () => {
    const getCurrentPositionMock = vi.fn(
      (
        onSuccess: PositionCallback,
        _onError?: PositionErrorCallback | null,
        _options?: PositionOptions,
      ) => {
        onSuccess({
          coords: {
            accuracy: 15,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            latitude: 60.192059,
            longitude: 24.945831,
            speed: null,
            toJSON: () => ({}),
          },
          timestamp: Date.now(),
          toJSON: () => ({}),
        });
      },
    );

    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: getCurrentPositionMock,
      },
    });

    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(screen.getByRole("button", { name: "map.locateUser" }));

    expect(getCurrentPositionMock).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({
        enableHighAccuracy: false,
        maximumAge: 300000,
        timeout: 10000,
      }),
    );
    expect(easeToMock).toHaveBeenCalledWith(
      expect.objectContaining({
        center: [24.945831, 60.192059],
        duration: 900,
        zoom: 9,
      }),
    );
    expect(
      screen.getByRole("button", {
        name: "map.showFilteredParks",
      }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("turns off location mode instead of requesting geolocation again on a second click", () => {
    const getCurrentPositionMock = vi.fn(
      (
        onSuccess: PositionCallback,
        _onError?: PositionErrorCallback | null,
        _options?: PositionOptions,
      ) => {
        onSuccess({
          coords: {
            accuracy: 15,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            latitude: 60.192059,
            longitude: 24.945831,
            speed: null,
            toJSON: () => ({}),
          },
          timestamp: Date.now(),
          toJSON: () => ({}),
        });
      },
    );

    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: getCurrentPositionMock,
      },
    });

    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    const locateButton = screen.getByRole("button", { name: "map.locateUser" });
    fireEvent.click(locateButton);
    fireEvent.click(screen.getByRole("button", { name: "map.showFilteredParks" }));

    expect(getCurrentPositionMock).toHaveBeenCalledTimes(1);
  });

  it("does not reset the map view while location mode is active", () => {
    const getCurrentPositionMock = vi.fn(
      (
        onSuccess: PositionCallback,
        _onError?: PositionErrorCallback | null,
        _options?: PositionOptions,
      ) => {
        onSuccess({
          coords: {
            accuracy: 15,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            latitude: 60.192059,
            longitude: 24.945831,
            speed: null,
            toJSON: () => ({}),
          },
          timestamp: Date.now(),
          toJSON: () => ({}),
        });
      },
    );

    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: getCurrentPositionMock,
      },
    });

    const { rerender } = render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(screen.getByRole("button", { name: "map.locateUser" }));

    rerender(<ParkMap parks={[parks[1]]} resetViewRequestId={1} />);

    expect(fitBoundsMock).not.toHaveBeenCalled();
    expect(easeToMock).toHaveBeenCalledTimes(1);
  });

  it("returns to the current filtered park bounds when location mode is turned off", () => {
    const getCurrentPositionMock = vi.fn(
      (
        onSuccess: PositionCallback,
        _onError?: PositionErrorCallback | null,
        _options?: PositionOptions,
      ) => {
        onSuccess({
          coords: {
            accuracy: 15,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            latitude: 60.192059,
            longitude: 24.945831,
            speed: null,
            toJSON: () => ({}),
          },
          timestamp: Date.now(),
          toJSON: () => ({}),
        });
      },
    );

    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: getCurrentPositionMock,
      },
    });

    const { rerender } = render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(screen.getByRole("button", { name: "map.locateUser" }));

    rerender(<ParkMap parks={[parks[1]]} resetViewRequestId={1} />);

    fireEvent.click(screen.getByRole("button", { name: "map.showFilteredParks" }));

    expect(getCurrentPositionMock).toHaveBeenCalledTimes(1);
    expect(fitBoundsMock).toHaveBeenCalledWith(
      [
        [23.1, 67.1],
        [23.2, 67.2],
      ],
      expect.objectContaining({
        duration: 800,
        maxZoom: 11,
        padding: {
          top: 104,
          right: 48,
          bottom: 48,
          left: 48,
        },
      }),
    );
    expect(screen.getByRole("button", { name: "map.locateUser" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("shows a locating status and disables the button while waiting for geolocation", () => {
    let successCallback: PositionCallback | null = null;

    const getCurrentPositionMock = vi.fn(
      (
        onSuccess: PositionCallback,
        _onError?: PositionErrorCallback | null,
        _options?: PositionOptions,
      ) => {
        successCallback = onSuccess;
      },
    );

    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: getCurrentPositionMock,
      },
    });

    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    const locateButton = screen.getByRole("button", { name: "map.locateUser" });
    fireEvent.click(locateButton);

    expect(locateButton).toBeDisabled();
    expect(screen.getByText("map.locating")).toBeInTheDocument();

    act(() => {
      successCallback?.({
        coords: {
          accuracy: 15,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          latitude: 60.192059,
          longitude: 24.945831,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      });
    });

    expect(locateButton).toBeEnabled();
    expect(screen.queryByText("map.locating")).not.toBeInTheDocument();
  });

  it("shows a permission error when location access is denied", () => {
    const getCurrentPositionMock = vi.fn(
      (_onSuccess: PositionCallback, onError?: PositionErrorCallback | null) => {
        onError?.({
          code: 1,
          message: "permission denied",
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        });
      },
    );

    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: getCurrentPositionMock,
      },
    });

    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(screen.getByRole("button", { name: "map.locateUser" }));

    expect(screen.getByText("map.locationPermissionDenied")).toBeInTheDocument();
  });

  it("shows an unsupported message when the browser cannot provide geolocation", () => {
    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: undefined,
    });

    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(screen.getByRole("button", { name: "map.locateUser" }));

    expect(screen.getByText("map.locationUnsupported")).toBeInTheDocument();
  });

  it("shows a timeout message when geolocation times out", () => {
    const getCurrentPositionMock = vi.fn(
      (_onSuccess: PositionCallback, onError?: PositionErrorCallback | null) => {
        onError?.({
          code: 3,
          message: "timed out",
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        });
      },
    );

    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: getCurrentPositionMock,
      },
    });

    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(screen.getByRole("button", { name: "map.locateUser" }));

    expect(screen.getByText("map.locationTimeout")).toBeInTheDocument();
  });

  it("shows a generic unavailable message when geolocation fails without a specific status", () => {
    const getCurrentPositionMock = vi.fn(
      (_onSuccess: PositionCallback, onError?: PositionErrorCallback | null) => {
        onError?.({
          code: 999,
          message: "unknown",
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        });
      },
    );

    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: getCurrentPositionMock,
      },
    });

    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(screen.getByRole("button", { name: "map.locateUser" }));

    expect(screen.getByText("map.locationUnavailable")).toBeInTheDocument();
  });

  it("keeps the active popup visible when parks change but the active slug is still present", () => {
    const { rerender } = render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(markerElements[0]);
    expect(document.body).toHaveTextContent("Pallas-Yllästunturin kansallispuisto");

    rerender(<ParkMap parks={[{ ...parks[0], name: "Pallas-Yllästunturi" }]} />);

    expect(screen.getByRole("heading", { name: /^Pallas-Yllästunturi$/ })).toBeVisible();
    expect(document.querySelectorAll(".maplibregl-popup")).toHaveLength(1);
  });

  it("clears the hover popup for a filtered-out park and previews the next hit", () => {
    const { rerender } = render(<ParkMap parks={parks} />);
    triggerMapLoad();

    triggerMapEvent("mousemove", "pallas");
    expect(
      screen.getByRole("heading", { name: "Pallas-Yllästunturin kansallispuisto" }),
    ).toBeVisible();

    rerender(<ParkMap parks={[parks[1]]} />);
    expect(document.querySelector(".maplibregl-popup")).not.toBeInTheDocument();

    triggerMapEvent("mousemove", "hetta");
    expect(screen.getByRole("heading", { name: "Hetta" })).toBeVisible();
    expect(document.querySelectorAll(".maplibregl-popup")).toHaveLength(1);
  });

  it("fits the currently visible parks when the filter requests a map reset", () => {
    const { rerender } = render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(markerElements[0]);
    expect(document.body).toHaveTextContent("Pallas-Yllästunturin kansallispuisto");

    rerender(<ParkMap parks={[parks[1], parks[0]].filter(Boolean)} resetViewRequestId={1} />);

    expect(fitBoundsMock).toHaveBeenLastCalledWith(
      [
        [23, 67],
        [24, 68],
      ],
      expect.objectContaining({
        duration: 800,
        maxZoom: 11,
        padding: {
          top: 104,
          right: 48,
          bottom: 48,
          left: 48,
        },
      }),
    );
    expect(document.querySelector(".maplibregl-popup")).not.toBeInTheDocument();
  });

  it("falls back to the Finland overview when a reset is requested without visible parks", () => {
    const { rerender } = render(<ParkMap parks={parks} />);
    triggerMapLoad();

    rerender(<ParkMap parks={[]} resetViewRequestId={1} />);

    expect(easeToMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        center: [25.5, 65],
        duration: 800,
        zoom: 4,
      }),
    );
    expect(fitBoundsMock).not.toHaveBeenCalledWith(
      [
        [19.0, 59.5],
        [32.0, 70.5],
      ],
      expect.anything(),
    );
  });

  it("returns to the Finland overview when location mode is turned off without visible parks", () => {
    const getCurrentPositionMock = vi.fn(
      (
        onSuccess: PositionCallback,
        _onError?: PositionErrorCallback | null,
        _options?: PositionOptions,
      ) => {
        onSuccess({
          coords: {
            accuracy: 15,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            latitude: 60.192059,
            longitude: 24.945831,
            speed: null,
            toJSON: () => ({}),
          },
          timestamp: Date.now(),
          toJSON: () => ({}),
        });
      },
    );

    Object.defineProperty(window.navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: getCurrentPositionMock,
      },
    });

    const { rerender } = render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(screen.getByRole("button", { name: "map.locateUser" }));
    rerender(<ParkMap parks={[]} resetViewRequestId={1} />);

    fireEvent.click(screen.getByRole("button", { name: "map.showFilteredParks" }));

    expect(easeToMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        center: [25.5, 65],
        duration: 800,
        zoom: 4,
      }),
    );
  });

  it("clears an active popup when the filtered park disappears", () => {
    const { rerender } = render(<ParkMap parks={parks} />);
    triggerMapLoad();
    const [, remainingPark] = parks;

    fireEvent.click(markerElements[0]);
    expect(document.body).toHaveTextContent("Pallas-Yllästunturin kansallispuisto");

    if (!remainingPark) {
      throw new Error("Expected a remaining park for the filtered rerender test");
    }

    rerender(<ParkMap parks={[remainingPark]} />);
    expect(document.querySelector(".maplibregl-popup")).not.toBeInTheDocument();

    rerender(<ParkMap parks={parks} />);
    expect(document.body).not.toHaveTextContent("Pallas-Yllästunturin kansallispuisto");
  });

  it("shows a PDF brochure link in the popup when a map is available", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.mouseMove(markerElements[0]);

    expect(screen.getByRole("link", { name: "map.pdfBrochure" })).toHaveAttribute(
      "href",
      "https://example.com/pallas-map.pdf",
    );
  });

  it("links to the identified latest visit from the popup", () => {
    render(
      <ParkMap
        parks={[
          {
            ...parks[0],
            lastVisitId: 42,
            visitedSummary: { visited: true, visitCount: 1, lastVisitedOn: "2026-04-20" },
          },
        ]}
      />,
    );
    triggerMapLoad();
    fireEvent.click(markerElements[0]);

    expect(screen.getByRole("link", { name: "map.latestVisit" })).toHaveAttribute(
      "href",
      "/paikka/pallas?visit=42#visit-history",
    );
  });

  it("keeps the park link usable for cached map data without a visit ID", () => {
    render(
      <ParkMap
        parks={[
          {
            ...parks[0],
            visitedSummary: { visited: true, visitCount: 1, lastVisitedOn: "2026-04-20" },
          },
        ]}
      />,
    );
    triggerMapLoad();
    fireEvent.click(markerElements[0]);

    expect(screen.getByRole("link", { name: "map.openParkPage" })).toHaveAttribute(
      "href",
      "/paikka/pallas",
    );
    expect(screen.queryByRole("link", { name: "map.latestVisit" })).not.toBeInTheDocument();
  });

  it("closes an active popup when clicking on the map canvas outside markers and popups", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(markerElements[0]);
    expect(document.body).toHaveTextContent("Pallas-Yllästunturin kansallispuisto");

    triggerMapEvent("click");

    expect(document.querySelector(".maplibregl-popup")).not.toBeInTheDocument();
  });

  it("does not close an active popup when clicking outside the map container", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(markerElements[0]);
    expect(document.body).toHaveTextContent("Pallas-Yllästunturin kansallispuisto");

    fireEvent.mouseDown(document.body);

    expect(document.querySelector(".maplibregl-popup")).toBeInTheDocument();
  });

  it("closes an active popup when pressing escape", () => {
    render(<ParkMap parks={parks} />);
    triggerMapLoad();

    fireEvent.click(markerElements[0]);
    expect(document.body).toHaveTextContent("Pallas-Yllästunturin kansallispuisto");

    fireEvent.keyDown(document, { key: "Escape" });

    expect(document.querySelector(".maplibregl-popup")).not.toBeInTheDocument();
  });

  it("notifies parent when active slug changes via marker click", () => {
    const onActiveSlugChange = vi.fn();
    render(<ParkMap parks={parks} onActiveSlugChange={onActiveSlugChange} />);
    triggerMapLoad();

    fireEvent.click(markerElements[0]);
    expect(onActiveSlugChange).toHaveBeenCalledWith("pallas");

    fireEvent.click(markerElements[0]);
    expect(onActiveSlugChange).toHaveBeenCalledWith(null);
  });

  it("renders removed park markers with red color in admin mode", () => {
    render(
      <ParkMap
        parks={parks}
        removedSlugs={new Set(["pallas"])}
        onToggleRemoved={vi.fn()}
        toggleLabels={{ hide: "Piilota sovelluksesta", show: "Näytä sovelluksessa" }}
      />,
    );
    triggerMapLoad();

    expect(mapInstance?.addSource).toHaveBeenCalledWith(
      "public-map-points",
      expect.objectContaining({
        data: expect.objectContaining({
          features: expect.arrayContaining([
            expect.objectContaining({
              properties: expect.objectContaining({ color: "#ef4444" }),
            }),
          ]),
        }),
      }),
    );
  });

  it("renders visible park markers with green color in admin mode", () => {
    render(
      <ParkMap
        parks={parks}
        removedSlugs={new Set()}
        onToggleRemoved={vi.fn()}
        toggleLabels={{ hide: "Piilota sovelluksesta", show: "Näytä sovelluksessa" }}
      />,
    );
    triggerMapLoad();

    expect(mapInstance?.addSource).toHaveBeenCalledWith(
      "public-map-points",
      expect.objectContaining({
        data: expect.objectContaining({
          features: expect.arrayContaining([
            expect.objectContaining({
              properties: expect.objectContaining({ color: "#16a34a" }),
            }),
          ]),
        }),
      }),
    );
  });

  it("shows a hide button in popup for visible parks when admin toggle is enabled", () => {
    render(
      <ParkMap
        parks={parks}
        removedSlugs={new Set()}
        onToggleRemoved={vi.fn()}
        toggleLabels={{ hide: "Piilota sovelluksesta", show: "Näytä sovelluksessa" }}
      />,
    );
    triggerMapLoad();

    fireEvent.click(markerElements[0]);

    expect(screen.getByRole("button", { name: "Piilota sovelluksesta" })).toBeInTheDocument();
  });

  it("shows a show button in popup for removed parks when admin toggle is enabled", () => {
    render(
      <ParkMap
        parks={parks}
        removedSlugs={new Set(["pallas"])}
        onToggleRemoved={vi.fn()}
        toggleLabels={{ hide: "Piilota sovelluksesta", show: "Näytä sovelluksessa" }}
      />,
    );
    triggerMapLoad();

    fireEvent.click(markerElements[0]);

    expect(screen.getByRole("button", { name: "Näytä sovelluksessa" })).toBeInTheDocument();
  });

  it("keeps the park page link available in the admin popup", () => {
    render(
      <ParkMap
        parks={parks}
        removedSlugs={new Set(["pallas"])}
        onToggleRemoved={vi.fn()}
        toggleLabels={{ hide: "Piilota sovelluksesta", show: "Näytä sovelluksessa" }}
      />,
    );
    triggerMapLoad();

    fireEvent.click(markerElements[0]);

    expect(screen.getByRole("link", { name: "map.openParkPage" })).toHaveAttribute(
      "href",
      "/paikka/pallas",
    );
  });

  it("calls onToggleRemoved when the popup toggle button is clicked", () => {
    const onToggleRemoved = vi.fn();
    render(
      <ParkMap
        parks={parks}
        removedSlugs={new Set()}
        onToggleRemoved={onToggleRemoved}
        toggleLabels={{ hide: "Piilota sovelluksesta", show: "Näytä sovelluksessa" }}
      />,
    );
    triggerMapLoad();

    fireEvent.click(markerElements[0]);

    const toggleBtn = screen.getByRole("button", { name: "Piilota sovelluksesta" });
    fireEvent.click(toggleBtn);

    expect(onToggleRemoved).toHaveBeenCalledWith("pallas", true);
  });
});
