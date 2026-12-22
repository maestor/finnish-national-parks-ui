import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { YearReviewStory } from "./year-review-story";

vi.mock("@/components/ui/app-image", () => ({
  AppImage: ({
    alt,
    className,
    sizes,
    src,
    unoptimized,
  }: {
    alt: string;
    className?: string;
    sizes?: string;
    src: string;
    unoptimized?: boolean;
  }) => (
    <div
      aria-label={alt}
      data-class-name={className}
      data-sizes={sizes}
      data-src={src}
      data-unoptimized={unoptimized ? "true" : undefined}
      role="img"
    />
  ),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, string | number>) => {
    if (key === "areasLabel") {
      return values?.count === 1 ? "Alue" : "Alueet";
    }

    if (key === "story.introTitle") {
      return `Retkivuosi ${values?.year ?? ""}`;
    }

    if (key === "story.progress") {
      return `Kortti ${values?.current}/${values?.total}`;
    }

    if (key === "story.publishedOn") {
      return `Julkaistu ${values?.date ?? ""}`;
    }

    if (key === "story.visitCountLabel") {
      return `${key}:${values?.count ?? ""}`;
    }

    return key;
  },
}));

const story = {
  visitMap: {
    destinations: [
      { name: "Nuuksio", point: { lat: 60.3, lon: 24.5 } },
      { name: "Koli", point: { lat: 63.1, lon: 29.8 } },
      { name: "Seitseminen", point: { lat: 61.93, lon: 23.4 } },
      { name: "Repovesi", point: { lat: 61.2, lon: 26.9 } },
    ],
    events: [
      { destination: 0, month: 1, day: 1 },
      { destination: 1, month: 3, day: 4 },
      { destination: 0, month: 5, day: 4 },
      { destination: 2, month: 6, day: 29 },
      { destination: 0, month: 7, day: 3 },
      { destination: 3, month: 8, day: 12 },
      { destination: 1, month: 9, day: 22 },
    ],
  },
  year: 2024,
  summary: {
    activeMonthCount: 5,
    distinctParkCount: 4,
    imageCount: 18,
    newParkCount: 2,
    revisitedParkCount: 2,
    visitCount: 7,
    visitsBySeason: {
      autumn: 1,
      spring: 2,
      summer: 3,
      winter: 1,
    },
  },
  cards: [
    {
      kind: "intro" as const,
      primaryStat: {
        key: "visitCount" as const,
        value: 7,
      },
      year: 2024,
    },
    {
      featuredImage: null,
      kind: "milestone" as const,
      milestone: "first-visit" as const,
      visit: {
        id: 1,
        imageCount: 3,
        park: {
          name: "Pallas-Yllästunturi",
          slug: "pallas-yllastunturi",
        },
        route: "Huippupolku",
        trip: {
          id: 12,
          name: "Kevätretki",
          slug: "kevatretki",
        },
        visitedOn: "2024-04-06",
      },
    },
    {
      kind: "seasonal" as const,
      strongestSeason: "summer" as const,
      visitsBySeason: {
        autumn: 1,
        spring: 2,
        summer: 3,
        winter: 1,
      },
    },
    {
      kind: "summary" as const,
      highlights: ["7 visits"],
    },
  ],
};

const fallbackStory = {
  visitMap: {
    destinations: [{ name: "Repovesi", point: { lat: 61.2, lon: 26.9 } }],
    events: [
      { destination: 0, month: 6, day: 29 },
      { destination: 0, month: 8, day: 21 },
    ],
  },
  year: 2025,
  summary: {
    activeMonthCount: 2,
    distinctParkCount: 1,
    imageCount: 3,
    newParkCount: 0,
    revisitedParkCount: 1,
    visitCount: 2,
    visitsBySeason: {
      autumn: 0,
      spring: 0,
      summer: 2,
      winter: 0,
    },
  },
  cards: [
    {
      kind: "intro" as const,
      primaryStat: {
        key: "visitCount" as const,
        value: 2,
      },
      year: 2025,
    },
    {
      featuredImage: null,
      kind: "milestone" as const,
      milestone: "last-visit" as const,
      visit: {
        id: 7,
        imageCount: 0,
        park: {
          name: "Repovesi",
          slug: "repovesi",
        },
        route: null,
        trip: null,
        visitedOn: "2025-08-21",
      },
    },
    {
      kind: "photo-highlight" as const,
      featuredImage: {
        alt: "Kuva Repovedeltä",
        fullHeight: 1200,
        fullUrl: "https://images.example/repovesi-full.jpg",
        fullWidth: 1600,
        thumbHeight: 900,
        thumbUrl: "https://images.example/repovesi-thumb.jpg",
        thumbWidth: 1200,
      },
      totalImageCount: 3,
      visit: {
        id: 7,
        imageCount: 3,
        park: {
          name: "Repovesi",
          slug: "repovesi",
        },
        route: null,
        trip: null,
        visitedOn: "2025-08-21",
      },
    },
    {
      kind: "profile" as const,
      busiestMonth: null,
      busiestWeekday: null,
      mostVisitedPark: null,
      topRoute: null,
      topTypeLabel: null,
    },
    {
      kind: "trip-highlight" as const,
      featuredImage: null,
      trip: {
        dateRange: null,
        id: 99,
        imageCount: 3,
        name: "Loppukesän kierros",
        slug: "loppukesan-kierros",
        visitCount: 2,
      },
    },
    {
      kind: "new-parks" as const,
      parks: [
        {
          featuredImage: null,
          park: {
            name: "Lauhanvuori",
            slug: "lauhanvuori",
          },
          visitedOn: "2025-06-12",
        },
      ],
    },
    {
      kind: "seasonal" as const,
      strongestSeason: null,
      visitsBySeason: {
        autumn: 0,
        spring: 0,
        summer: 2,
        winter: 0,
      },
    },
    {
      kind: "summary" as const,
      highlights: ["2 visits"],
    },
  ],
};

const mediaDeliveryStory = {
  ...fallbackStory,
  summary: {
    ...fallbackStory.summary,
    newParkCount: 1,
  },
  cards: fallbackStory.cards.map((card) =>
    card.kind === "new-parks"
      ? {
          ...card,
          parks: [
            {
              ...card.parks[0],
              featuredImage: {
                alt: "Lauhanvuoren kuva",
                fullHeight: 1200,
                fullUrl: "https://images.example/lauhanvuori-full.jpg",
                fullWidth: 1600,
                thumbHeight: 400,
                thumbUrl: "https://images.example/lauhanvuori-thumb.jpg",
                thumbWidth: 600,
              },
            },
          ],
        }
      : card,
  ),
};

const repeatSpotlightStory = {
  ...fallbackStory,
  cards: fallbackStory.cards.map((card) =>
    card.kind === "profile"
      ? {
          ...card,
          mostVisitedPark: {
            name: "Sipoonkorven kansallispuisto",
            slug: "sipoonkorpi",
            visitCount: 3,
          },
          topTypeLabel: "Kansallispuisto",
        }
      : card,
  ),
};

const explorationStory = {
  ...fallbackStory,
  cards: fallbackStory.cards.map((card) =>
    card.kind === "profile"
      ? {
          ...card,
          busiestMonth: 8,
          busiestWeekday: 6,
          mostVisitedPark: {
            name: "Sipoonkorven kansallispuisto",
            slug: "sipoonkorpi",
            visitCount: 2,
          },
          topTypeLabel: "Kansallispuisto",
        }
      : card,
  ),
};

const visitOnlyPhotoStory = {
  ...fallbackStory,
  cards: fallbackStory.cards.map((card) =>
    card.kind === "photo-highlight"
      ? {
          ...card,
          featuredImage: null,
        }
      : card,
  ),
};

const imageOnlyPhotoStory = {
  ...fallbackStory,
  cards: fallbackStory.cards.map((card) =>
    card.kind === "photo-highlight"
      ? {
          ...card,
          featuredImage: {
            alt: null,
            fullHeight: 1200,
            fullUrl: "https://images.example/highlight-full.jpg",
            fullWidth: 1600,
            thumbHeight: 900,
            thumbUrl: "https://images.example/highlight-thumb.jpg",
            thumbWidth: 1200,
          },
          visit: null,
        }
      : card,
  ),
};

const portraitMilestoneStory = {
  ...fallbackStory,
  cards: fallbackStory.cards.map((card) =>
    card.kind === "milestone"
      ? {
          ...card,
          featuredImage: {
            alt: "Pystysuuntainen kuva",
            fullHeight: 1600,
            fullUrl: "https://images.example/portrait-full.jpg",
            fullWidth: 900,
            thumbHeight: 400,
            thumbUrl: "https://images.example/portrait-thumb.jpg",
            thumbWidth: 300,
          },
        }
      : card,
  ),
};

const portraitTripStory = {
  ...fallbackStory,
  cards: fallbackStory.cards.map((card) =>
    card.kind === "trip-highlight"
      ? {
          ...card,
          featuredImage: {
            alt: "Pystysuuntainen retkikuva",
            fullHeight: 1600,
            fullUrl: "https://images.example/trip-portrait-full.jpg",
            fullWidth: 900,
            thumbHeight: 400,
            thumbUrl: "https://images.example/trip-portrait-thumb.jpg",
            thumbWidth: 300,
          },
        }
      : card,
  ),
};

const tripDateRangeStory = {
  ...fallbackStory,
  cards: fallbackStory.cards.map((card) =>
    card.kind === "trip-highlight"
      ? {
          ...card,
          trip: {
            ...card.trip,
            dateRange: {
              end: "2025-08-06",
              start: "2025-08-05",
            },
          },
        }
      : card,
  ),
};

const intersectionCallbacks: IntersectionObserverCallback[] = [];

beforeEach(() => {
  intersectionCallbacks.length = 0;
  Object.defineProperty(window, "requestAnimationFrame", {
    configurable: true,
    value: (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    },
    writable: true,
  });
  Object.defineProperty(window, "cancelAnimationFrame", {
    configurable: true,
    value: vi.fn(),
    writable: true,
  });
});

class MockIntersectionObserver {
  observe = vi.fn();
  disconnect = vi.fn();

  constructor(callback: IntersectionObserverCallback) {
    intersectionCallbacks.push(callback);
  }
}

const triggerIntersection = (target: Element, intersectionRatio = 0.85) => {
  if (intersectionCallbacks.length === 0) {
    throw new Error("Expected intersection observer callbacks to be registered.");
  }

  act(() => {
    for (const callback of intersectionCallbacks) {
      callback(
        [
          {
            intersectionRatio,
            isIntersecting: true,
            target,
          } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );
    }
  });
};

const setScrollState = ({
  innerHeight = 900,
  scrollHeight = 3200,
  scrollY = 0,
}: {
  innerHeight?: number;
  scrollHeight?: number;
  scrollY?: number;
}) => {
  Object.defineProperty(document.documentElement, "scrollHeight", {
    configurable: true,
    value: scrollHeight,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: innerHeight,
    writable: true,
  });
  Object.defineProperty(window, "scrollY", {
    configurable: true,
    value: scrollY,
    writable: true,
  });
};

const dispatchScroll = () => {
  act(() => {
    window.dispatchEvent(new Event("scroll"));
  });
};

const mockStoryPosition = (storyElement: HTMLElement, absoluteTop = 48, height = 960) => {
  return vi.spyOn(storyElement, "getBoundingClientRect").mockImplementation(() => ({
    bottom: absoluteTop + height - window.scrollY,
    height,
    left: 0,
    right: 0,
    toJSON: () => ({}),
    top: absoluteTop - window.scrollY,
    width: 0,
    x: 0,
    y: absoluteTop - window.scrollY,
  }));
};

describe("YearReviewStory", () => {
  it.each([0, 2])("shows %i trips in the intro and first in the five-slot summary", (tripCount) => {
    render(
      <YearReviewStory
        story={{ ...story, summary: { ...story.summary, tripCount } }}
        mode="preview"
      />,
    );
    const intro = within(screen.getByTestId("year-review-story-card-0"));
    expect(intro.getByText("stats.trips").nextElementSibling).toHaveTextContent(String(tripCount));
    expect(intro.queryByText("stats.parks")).not.toBeInTheDocument();
    const summary = within(screen.getByTestId("year-review-story-card-4"));
    const tiles = summary.getByText("stats.trips").parentElement?.parentElement;
    if (!tiles) throw new Error("Expected the summary tiles");
    expect([...tiles.children].map((tile) => tile.firstElementChild?.textContent)).toEqual([
      "stats.trips",
      "stats.visits",
      "stats.newParks",
      "stats.images",
      "stats.activeMonths",
    ]);
    expect(summary.getByText("stats.trips").nextElementSibling).toHaveTextContent(
      String(tripCount),
    );
    expect(summary.getByText("stats.visits").nextElementSibling).toHaveTextContent("7");
  });

  it("keeps the trip total unknown for older published snapshots without the count", () => {
    render(<YearReviewStory story={story} mode="public" />);
    const intro = within(screen.getByTestId("year-review-story-card-0"));
    expect(intro.getByText("stats.trips").nextElementSibling).toHaveTextContent(
      "story.notAvailable",
    );
    const summary = within(screen.getByTestId("year-review-story-card-4"));
    expect(summary.getByText("stats.trips").nextElementSibling).toHaveTextContent(
      "story.notAvailable",
    );
  });

  it("shows additional and linked locations on visit and park cards", () => {
    const trails = [{ id: 91, name: "Metsäpolku", slug: "metsapolku" }];
    const trailStory = {
      ...fallbackStory,
      cards: fallbackStory.cards.map((card) => {
        if (card.kind === "photo-highlight") {
          return {
            ...card,
            visit: {
              id: 99,
              imageCount: 1,
              park: { name: "Nuuksio", slug: "nuuksio" },
              route: "Leiripaikka",
              trip: null,
              visitedOn: "2024-06-01",
              trails,
              additionalTrails: ["Rantapolku"],
            },
          };
        }
        if (card.kind === "new-parks") {
          return {
            ...card,
            parks: [
              {
                featuredImage: null,
                park: { name: "Nuuksio", slug: "nuuksio" },
                visitedOn: "2024-06-01",
                additionalAreas: ["Rantaniitty", "Näköalapaikka"],
                trails,
              },
            ],
          };
        }
        if (card.kind === "milestone") {
          return {
            ...card,
            visit: {
              ...card.visit,
              areas: [{ id: 12, name: "Lapinsalmi", slug: "lapinsalmi" }],
              additionalAreas: ["Katajavuori"],
              trails,
            },
          };
        }
        return card;
      }),
    };
    render(<YearReviewStory story={trailStory} mode="public" />);
    expect(screen.getByText("Leiripaikka").parentElement?.previousElementSibling).toHaveTextContent(
      /^Alue:$/,
    );
    expect(screen.getByText("Rantaniitty").parentElement?.previousElementSibling).toHaveTextContent(
      /^Alueet:$/,
    );
    const milestone = within(screen.getByTestId("year-review-story-card-1"));
    expect(milestone.getByText("Alueet").nextElementSibling).toHaveTextContent(
      "Lapinsalmi, Katajavuori",
    );
    expect(screen.getByText("trailsLabel:").parentElement).toHaveTextContent(
      "Metsäpolku, Rantapolku",
    );
    expect(screen.getByText("trailLabel").nextElementSibling).toHaveTextContent("Metsäpolku");
    expect(screen.getAllByText("trailLabel:")).toHaveLength(1);
    for (const label of screen.getAllByText("trailLabel:")) {
      expect(label.parentElement).toHaveTextContent("Metsäpolku");
    }
  });

  it("places the complete visit map between seasons and summary, including repeat visits", async () => {
    const visitMap = {
      destinations: [
        { name: "Nuuksio", point: { lat: 60.3, lon: 24.5 } },
        { name: "Koli", point: { lat: 63.1, lon: 29.8 } },
      ],
      events: [
        { destination: 0, month: 1, day: 2 },
        { destination: 1, month: 3, day: 4 },
        { destination: 0, month: 7, day: 29 },
        { destination: 0, month: 12, day: 19 },
      ],
    };
    render(
      <YearReviewStory
        mode="public"
        story={{
          ...story,
          visitMap,
          summary: { ...story.summary, visitCount: 4, distinctParkCount: 2 },
        }}
      />,
    );
    const sections = screen.getAllByRole("region");
    expect(sections.at(-3)).toHaveTextContent("story.seasonalTitle");
    expect(sections.at(-2)).toHaveTextContent("story.mapTitle");
    expect(sections.at(-2)).toHaveTextContent("Nuuksio");
    expect(screen.getByRole("status")).toHaveTextContent("story.mapNorth");
    expect(screen.getByRole("status")).toHaveTextContent("Koli");
    const strip = screen.getByRole("list", { name: "story.mapTimelineTitle" });
    expect(
      within(strip)
        .getAllByRole("listitem")
        .map((item) => item.querySelector("strong")?.textContent),
    ).toEqual(["1", "0", "1", "0", "0", "0", "1", "0", "0", "0", "0", "1"]);
    expect(sections.at(-2)).toHaveTextContent("Koli");
    expect(sections.at(-1)).toHaveTextContent("story.summaryTitle");
    const user = userEvent.setup();
    const koli = screen.getByRole("radio", { name: /Koli.*4\.3\./ });
    await user.click(koli);
    expect(koli).toBeChecked();
    expect(screen.getByRole("status")).toHaveTextContent("Koli");
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: /Nuuksio.*29\.7\./ })).toBeChecked();
    expect(screen.getByRole("status")).toHaveTextContent("Nuuksio");
    expect(screen.getByRole("status")).toHaveTextContent("story.visitCountLabel:3");
    const picker = screen.getByRole("combobox", { name: "story.mapPicker" });
    expect(within(picker).getByRole("option", { name: "29.7. · Nuuksio" })).toBeInTheDocument();
    await user.selectOptions(picker, "3");
    expect(screen.getByRole("status")).toHaveTextContent("19.12.");
    const marker = within(screen.getByTestId("visit-map")).getByText("Koli");
    await user.click(marker);
    expect(koli).toBeChecked();
    expect(picker).toHaveValue("1");
    expect(screen.getByRole("status")).toHaveTextContent("Koli");
  });

  it("keeps unmapped visits on the timeline and combines busy months", () => {
    const visitMap = {
      destinations: [{ name: "Saari", point: null }],
      events: Array.from({ length: 10 }, () => ({ month: 7, day: 4, destination: 0 })),
    };
    render(
      <YearReviewStory
        mode="preview"
        story={{
          ...story,
          visitMap,
          summary: { ...story.summary, visitCount: 10, distinctParkCount: 1 },
        }}
      />,
    );
    expect(screen.getByText("story.mapTimelineTitle")).toBeVisible();
    expect(screen.getByText("story.mapMissing")).toBeVisible();
    expect(screen.getByText("10", { selector: "strong" })).toBeVisible();
    expect(screen.getByText(/Saari, 10 story.visitCountLabel:10/)).toBeInTheDocument();
  });

  it("highlights the northernmost destination for a dense year with no repeats", () => {
    const destinations = ["A", "B", "C", "D", "E"].map((name, i) => ({
      name,
      point: { lat: 60.2 + i * 0.01, lon: 24.9 },
    }));
    const visitMap = {
      destinations,
      events: destinations.map((_, destination) => ({ month: 6, day: 4, destination })),
    };
    render(
      <YearReviewStory
        mode="preview"
        story={{
          ...story,
          visitMap,
          summary: { ...story.summary, visitCount: 5, distinctParkCount: 5 },
        }}
      />,
    );
    expect(screen.getByText("story.mapNorth")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("E");
    expect(screen.getByTestId("visit-map").querySelector("clipPath")).toBeInTheDocument();
  });

  it("shows a single destination and skips maps with incomplete snapshot data", () => {
    const visitMap = {
      destinations: [{ name: "Seitseminen", point: { lat: 61.93, lon: 23.4 } }],
      events: [{ month: 1, day: 4, destination: 0 }],
    };
    const single = {
      ...story,
      visitMap,
      summary: { ...story.summary, visitCount: 1, distinctParkCount: 1 },
    };
    const { rerender } = render(<YearReviewStory mode="preview" story={single} />);
    expect(screen.getByText("story.mapNorth")).toBeVisible();
    rerender(
      <YearReviewStory
        mode="preview"
        story={{
          ...single,
          visitMap: { ...visitMap, events: [{ month: 2, day: 4, destination: 1 }] },
        }}
      />,
    );
    expect(screen.queryByText("story.mapTitle")).not.toBeInTheDocument();
  });

  it("renders the story cards with milestone and seasonal details", () => {
    render(
      <YearReviewStory
        story={story}
        mode="public"
        headingLevel={1}
        publishedAt="2024-12-31T11:00:00Z"
      />,
    );

    expect(screen.getByTestId("year-review-story")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Retkivuosi 2024" })).toBeInTheDocument();
    expect(screen.getByText("Pallas-Yllästunturi")).toBeInTheDocument();
    expect(screen.getByText("Huippupolku")).toBeInTheDocument();
    expect(screen.getByText("story.seasonalTitle")).toBeInTheDocument();
    expect(screen.getByText("story.strongestSeasonLabel").nextElementSibling).toHaveTextContent(
      "seasons.summer",
    );
    const rows = within(screen.getByRole("list", { name: "story.seasonalCaption" })).getAllByRole(
      "listitem",
    );
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveTextContent(/🌱.*seasons.spring.*2 story.visitCountLabel:2 \(29%\)/);
    expect(rows[1]).toHaveTextContent(/☀️.*seasons.summer.*3 story.visitCountLabel:3 \(43%\)/);
    expect(rows[2]).toHaveTextContent(/🍂.*seasons.autumn.*1 story.visitCountLabel:1 \(14%\)/);
    expect(rows[3]).toHaveTextContent(/❄️.*seasons.winter.*1 story.visitCountLabel:1 \(14%\)/);
    expect(screen.getByText("story.footer")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "story.browseApp" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "siteTitle" })).toHaveAttribute("href", "/");
    expect(screen.queryByText("story.shareBadge")).not.toBeInTheDocument();
    expect(screen.queryByText("story.footerHint")).not.toBeInTheDocument();
  });

  it("falls back to an empty story card when there are no visits", () => {
    render(
      <YearReviewStory
        story={{
          year: 2026,
          visitMap: { destinations: [], events: [] },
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
          ],
        }}
        mode="preview"
      />,
    );

    expect(screen.getByRole("heading", { name: "2026" })).toBeInTheDocument();
    expect(screen.getByText("story.emptyTitle")).toBeInTheDocument();
  });

  it("renders fallback text for cards with missing optional details", () => {
    render(<YearReviewStory story={fallbackStory} mode="preview" />);

    expect(screen.getAllByText("Repovesi").length).toBeGreaterThan(0);
    expect(screen.getByRole("img", { name: "Kuva Repovedeltä" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Kuva Repovedeltä" })).toHaveAttribute(
      "data-src",
      "https://images.example/repovesi-full.jpg",
    );
    expect(screen.getAllByText("story.notAvailable").length).toBeGreaterThan(0);
    expect(screen.getByText("Loppukesän kierros")).toBeVisible();
    expect(screen.getByText("story.tripHighlightCaption")).toBeInTheDocument();
    expect(screen.getByText("story.newParksTitle")).toBeInTheDocument();
    expect(screen.getByText("Lauhanvuori")).toBeInTheDocument();
  });

  it("uses optimized full media and direct thumbnails for review story images", () => {
    render(<YearReviewStory story={mediaDeliveryStory} mode="preview" />);

    const fullImage = screen.getByRole("img", { name: "Kuva Repovedeltä" });
    expect(fullImage).toHaveAttribute("data-src", "https://images.example/repovesi-full.jpg");
    expect(fullImage).toHaveAttribute("data-sizes", "(min-width: 1024px) 32rem, 100vw");
    expect(fullImage).not.toHaveAttribute("data-unoptimized");

    const thumbnail = screen.getByRole("img", { name: "Lauhanvuoren kuva" });
    expect(thumbnail).toHaveAttribute("data-src", "https://images.example/lauhanvuori-thumb.jpg");
    expect(thumbnail).toHaveAttribute(
      "data-sizes",
      "(min-width: 1280px) 20rem, (min-width: 768px) 24rem, 100vw",
    );
    expect(thumbnail).toHaveAttribute("data-unoptimized", "true");
  });

  it("renders new park dates without the visit prefix", () => {
    render(<YearReviewStory story={fallbackStory} mode="preview" />);

    expect(screen.getByText("12. kesäkuuta 2025")).toBeInTheDocument();
    expect(screen.queryByText("Käynti 12. kesäkuuta 2025")).not.toBeInTheDocument();
  });

  it("fills the frame while keeping the portrait milestone layout", () => {
    render(<YearReviewStory story={portraitMilestoneStory} mode="preview" />);

    expect(
      screen.getByRole("img", { name: "Pystysuuntainen kuva" }).closest("[data-story-layout]"),
    ).toHaveAttribute("data-story-layout", "portrait-split");
    expect(screen.getByRole("img", { name: "Pystysuuntainen kuva" })).toHaveAttribute(
      "data-class-name",
      expect.stringContaining("object-cover"),
    );
    expect(screen.getByRole("img", { name: "Pystysuuntainen kuva" })).toHaveAttribute(
      "data-src",
      "https://images.example/portrait-full.jpg",
    );
  });

  it("places portrait trip highlight imagery to the right of the details column", () => {
    render(<YearReviewStory story={portraitTripStory} mode="preview" />);

    expect(
      screen.getByRole("img", { name: "Pystysuuntainen retkikuva" }).closest("[data-story-layout]"),
    ).toHaveAttribute("data-story-layout", "portrait-media-right");
    expect(screen.getByRole("img", { name: "Pystysuuntainen retkikuva" })).toHaveAttribute(
      "data-src",
      "https://images.example/trip-portrait-full.jpg",
    );
  });

  it("links the trip heading and shows the compact date range", () => {
    render(<YearReviewStory story={tripDateRangeStory} mode="preview" />);

    expect(screen.getByText("5.-6.8.2025")).toBeInTheDocument();
    expect(screen.queryByText("5. elokuuta 2025 - 6. elokuuta 2025")).not.toBeInTheDocument();
    const heading = screen.getByRole("heading", { name: "Loppukesän kierros" });
    expect(within(heading).getByRole("link")).toHaveAttribute(
      "href",
      expect.stringContaining("loppukesan-kierros"),
    );
  });

  it("falls back to the visit details tile when the photo highlight has no featured image", () => {
    render(<YearReviewStory story={visitOnlyPhotoStory} mode="preview" />);

    expect(screen.getAllByText("story.photoVisitTitle").length).toBeGreaterThan(0);
    expect(screen.queryByRole("img", { name: "Kuva Repovedeltä" })).not.toBeInTheDocument();
  });

  it("falls back to the photo title as image alt text when the hero image has no own alt", () => {
    render(<YearReviewStory story={imageOnlyPhotoStory} mode="preview" />);

    expect(screen.getByRole("img", { name: "story.photoHeading" })).toBeInTheDocument();
    expect(screen.getAllByText("story.notAvailable").length).toBeGreaterThan(0);
  });

  it("shows new and familiar places alongside the distinct total in the profile", () => {
    render(<YearReviewStory story={{ ...fallbackStory, summary: story.summary }} mode="public" />);
    const places = within(screen.getByRole("figure", { name: "stats.parks" }));
    expect(places.getByText("stats.newParks").nextElementSibling).toHaveTextContent("2");
    expect(places.getByText("stats.revisitedParks").nextElementSibling).toHaveTextContent("2");
    expect(places.getByText("4")).toBeVisible();
  });

  it("highlights a returned place only when repeat visits are genuinely meaningful", () => {
    render(<YearReviewStory story={repeatSpotlightStory} mode="preview" />);

    expect(screen.getByText("story.returnedPlace")).toBeInTheDocument();
    expect(screen.getByText("Sipoonkorven kansallispuisto")).toBeInTheDocument();
    expect(screen.getByText("3 story.visitCountLabel:3")).toBeInTheDocument();
  });

  it("falls back to the place type when repeats stay below the spotlight threshold", () => {
    render(<YearReviewStory story={explorationStory} mode="preview" />);

    expect(screen.getByText("story.busiestMonth").nextElementSibling).toHaveTextContent("elokuu");
    expect(screen.getByText("story.busiestWeekday").nextElementSibling).toHaveTextContent(
      "lauantai",
    );
    expect(screen.getByText("story.topType")).toBeInTheDocument();
    expect(screen.getByText("Kansallispuisto")).toBeInTheDocument();
    expect(screen.queryByText("story.returnedPlace")).not.toBeInTheDocument();
  });

  it("registers an intersection observer when the browser supports it", () => {
    const observe = vi.fn();
    const disconnect = vi.fn();

    class MockIntersectionObserver {
      observe = observe;
      disconnect = disconnect;
    }

    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);

    const { unmount } = render(<YearReviewStory story={story} mode="public" />);

    expect(observe).toHaveBeenCalled();

    unmount();

    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("does not replay the card entry state after a card has already been seen once", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();

    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      value: scrollTo,
      writable: true,
    });
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    setScrollState({ scrollY: 400 });

    render(<YearReviewStory story={fallbackStory} mode="public" />);

    const storyElement = screen.getByTestId("year-review-story");
    const firstCard = screen.getByTestId("year-review-story-card-0");
    const navigationPanel = screen.getByLabelText("story.progressNavigator").closest("div");
    const secondCard = screen.getByTestId("year-review-story-card-1");

    if (!(navigationPanel && secondCard)) {
      throw new Error("Expected the navigation panel and second story card to exist.");
    }

    mockStoryPosition(storyElement);
    vi.spyOn(navigationPanel, "getBoundingClientRect").mockReturnValue({
      bottom: 108,
      height: 96,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 12,
      width: 0,
      x: 0,
      y: 12,
    });
    vi.spyOn(secondCard, "getBoundingClientRect").mockReturnValue({
      bottom: 448,
      height: 320,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 128,
      width: 0,
      x: 0,
      y: 128,
    });

    expect(firstCard).toHaveAttribute("data-story-entry-state", "entry");
    expect(secondCard).toHaveAttribute("data-story-entry-state", "upcoming");

    await user.click(screen.getByRole("button", { name: "story.next" }));

    await waitFor(() => {
      expect(firstCard).toHaveAttribute("data-story-entry-state", "seen");
      expect(secondCard).toHaveAttribute("data-story-entry-state", "entry");
    });

    setScrollState({ scrollY: 48 });
    dispatchScroll();

    expect(firstCard).toHaveAttribute("data-story-entry-state", "seen");
    expect(secondCard).toHaveAttribute("data-story-entry-state", "seen");
    vi.unstubAllGlobals();
  });

  it("lets people move between cards with the previous and next buttons", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();

    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      value: scrollTo,
      writable: true,
    });
    setScrollState({ scrollY: 400 });
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);

    render(<YearReviewStory story={fallbackStory} mode="public" />);

    const storyElement = screen.getByTestId("year-review-story");
    const navigationPanel = screen.getByLabelText("story.progressNavigator").closest("div");
    const secondCard = screen.getByTestId("year-review-story-card-1");
    const mapCard = screen.getByTestId("year-review-story-card-7");
    const summaryCard = screen.getByTestId("year-review-story-card-8");

    if (!(navigationPanel && secondCard && mapCard && summaryCard)) {
      throw new Error("Expected the navigation panel and story cards to exist.");
    }

    mockStoryPosition(storyElement);
    vi.spyOn(navigationPanel, "getBoundingClientRect").mockReturnValue({
      bottom: 108,
      height: 96,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 12,
      width: 0,
      x: 0,
      y: 12,
    });
    vi.spyOn(summaryCard, "getBoundingClientRect").mockReturnValue({
      bottom: 2160,
      height: 380,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 1780,
      width: 0,
      x: 0,
      y: 1780,
    });

    triggerIntersection(secondCard);

    await user.click(screen.getByRole("button", { name: "story.previous" }));

    expect(scrollTo).toHaveBeenCalledWith({
      behavior: "auto",
      top: 48,
    });

    vi.clearAllMocks();
    setScrollState({ scrollY: 48 });
    dispatchScroll();
    setScrollState({ scrollY: 400 });

    triggerIntersection(mapCard);

    await user.click(screen.getByRole("button", { name: "story.next" }));

    expect(scrollTo).toHaveBeenCalledWith({
      behavior: "auto",
      top: 2052,
    });
    vi.unstubAllGlobals();
  });

  it("updates the previous and next button disabled states with the active card", () => {
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    setScrollState({ scrollY: 400 });

    render(<YearReviewStory story={fallbackStory} mode="public" />);

    const storyElement = screen.getByTestId("year-review-story");
    const previousButton = screen.getByRole("button", { name: "story.previous" });
    const nextButton = screen.getByRole("button", { name: "story.next" });
    const summaryCard = screen.getByTestId("year-review-story-card-8");

    mockStoryPosition(storyElement);

    expect(previousButton).toBeDisabled();
    expect(nextButton).toBeEnabled();

    triggerIntersection(summaryCard);

    expect(previousButton).toBeEnabled();
    expect(nextButton).toBeDisabled();
    vi.unstubAllGlobals();
  });

  it("lets people jump straight to a story card from the progress bars", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();
    const matchMedia = vi.fn().mockReturnValue({
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      dispatchEvent: vi.fn(),
      matches: false,
      media: "(prefers-reduced-motion: reduce)",
      onchange: null,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    });

    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      value: scrollTo,
      writable: true,
    });
    setScrollState({ scrollY: 400 });
    vi.stubGlobal("matchMedia", matchMedia);

    render(<YearReviewStory story={fallbackStory} mode="public" />);

    const cardJumpButtons = screen.getAllByRole("button", { name: "story.goToCard" });
    const firstCardButton = cardJumpButtons[0];
    const storyElement = screen.getByTestId("year-review-story");

    if (!(firstCardButton && storyElement)) {
      throw new Error("Expected the first card jump button and story wrapper to exist.");
    }

    mockStoryPosition(storyElement);

    await user.click(firstCardButton);

    expect(scrollTo).toHaveBeenCalledWith({
      behavior: "auto",
      top: 48,
    });
    vi.clearAllMocks();

    const navigationPanel = screen.getByLabelText("story.progressNavigator").closest("div");
    const targetSection = screen.getByTestId("year-review-story-card-2");

    if (!(navigationPanel && targetSection)) {
      throw new Error("Expected the navigation panel and target section to exist.");
    }

    vi.spyOn(navigationPanel, "getBoundingClientRect").mockReturnValue({
      bottom: 108,
      height: 96,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 12,
      width: 0,
      x: 0,
      y: 12,
    });
    vi.spyOn(targetSection, "getBoundingClientRect").mockReturnValue({
      bottom: 1440,
      height: 520,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 920,
      width: 0,
      x: 0,
      y: 920,
    });

    const targetButton = cardJumpButtons[2];

    expect(targetButton).toBeDefined();

    if (!targetButton) {
      throw new Error("Expected a third card jump button to exist.");
    }

    await user.click(targetButton);

    expect(scrollTo).toHaveBeenCalledWith({
      behavior: "auto",
      top: 1192,
    });
    vi.unstubAllGlobals();
  });

  it("activates the selected story card on the next frame when progress navigation scrolls to it", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();

    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      value: scrollTo,
      writable: true,
    });
    setScrollState({ innerHeight: 708, scrollY: 0 });

    render(<YearReviewStory story={fallbackStory} mode="public" />);

    const navigationPanel = screen.getByLabelText("story.progressNavigator").closest("div");
    const targetSection = screen.getByTestId("year-review-story-card-6");

    if (!(navigationPanel && targetSection)) {
      throw new Error("Expected the navigation panel and target section to exist.");
    }

    const cardJumpButtons = screen.getAllByRole("button", { name: "story.goToCard" });
    const targetButton = cardJumpButtons[6];

    if (!targetButton) {
      throw new Error("Expected a seventh story progress button to exist.");
    }

    vi.spyOn(navigationPanel, "getBoundingClientRect").mockReturnValue({
      bottom: 128,
      height: 128,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 0,
      width: 0,
      x: 0,
      y: 0,
    });
    vi.spyOn(targetSection, "getBoundingClientRect").mockReturnValue({
      bottom: 1663,
      height: 1515,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 148,
      width: 0,
      x: 0,
      y: 148,
    });

    await user.click(targetButton);

    expect(screen.getByText("Kortti 7/9")).toBeInTheDocument();
    await waitFor(() => {
      expect(targetSection).toHaveAttribute("data-story-entry-state", "entry");
    });
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("keeps the progress state aligned at the top and bottom edges", () => {
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    setScrollState({ scrollY: 400 });

    render(<YearReviewStory story={fallbackStory} mode="public" />);

    const storyElement = screen.getByTestId("year-review-story");
    const secondCard = screen.getByTestId("year-review-story-card-1");
    const previousButton = screen.getByRole("button", { name: "story.previous" });
    const nextButton = screen.getByRole("button", { name: "story.next" });

    mockStoryPosition(storyElement);

    triggerIntersection(secondCard);
    expect(screen.getByText("Kortti 2/9")).toBeInTheDocument();

    setScrollState({ scrollY: 0 });
    dispatchScroll();

    expect(screen.getByText("Kortti 1/9")).toBeInTheDocument();
    expect(previousButton).toBeDisabled();
    expect(nextButton).toBeEnabled();

    setScrollState({ scrollY: 2300 });
    dispatchScroll();

    expect(screen.getByText("Kortti 9/9")).toBeInTheDocument();
    expect(previousButton).toBeEnabled();
    expect(nextButton).toBeDisabled();
  });

  it("advances one card at a time from the initial next button presses", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();

    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      value: scrollTo,
      writable: true,
    });
    setScrollState({ scrollY: 0 });
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);

    render(<YearReviewStory story={fallbackStory} mode="public" />);

    const navigationPanel = screen.getByLabelText("story.progressNavigator").closest("div");
    const secondCard = screen.getByTestId("year-review-story-card-1");
    const thirdCard = screen.getByTestId("year-review-story-card-2");

    if (!(navigationPanel && secondCard && thirdCard)) {
      throw new Error("Expected the navigation panel and consecutive story cards to exist.");
    }

    vi.spyOn(navigationPanel, "getBoundingClientRect").mockReturnValue({
      bottom: 108,
      height: 96,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 12,
      width: 0,
      x: 0,
      y: 12,
    });
    vi.spyOn(secondCard, "getBoundingClientRect").mockReturnValue({
      bottom: 1080,
      height: 520,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 560,
      width: 0,
      x: 0,
      y: 560,
    });
    vi.spyOn(thirdCard, "getBoundingClientRect").mockReturnValue({
      bottom: 1620,
      height: 520,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 1100,
      width: 0,
      x: 0,
      y: 1100,
    });

    const nextButton = screen.getByRole("button", { name: "story.next" });

    await user.click(nextButton);
    expect(screen.getByText("Kortti 2/9")).toBeInTheDocument();
    expect(scrollTo).toHaveBeenLastCalledWith({
      behavior: "auto",
      top: 432,
    });

    await user.click(nextButton);
    expect(screen.getByText("Kortti 3/9")).toBeInTheDocument();
    expect(scrollTo).toHaveBeenLastCalledWith({
      behavior: "auto",
      top: 972,
    });
  });

  it("keeps the target card active while leaving the last card with the previous button", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();

    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      value: scrollTo,
      writable: true,
    });
    setScrollState({ scrollY: 2300 });
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);

    render(<YearReviewStory story={fallbackStory} mode="public" />);

    const storyElement = screen.getByTestId("year-review-story");
    const navigationPanel = screen.getByLabelText("story.progressNavigator").closest("div");
    const previousTargetCard = screen.getByTestId("year-review-story-card-7");
    const previousButton = screen.getByRole("button", { name: "story.previous" });
    const nextButton = screen.getByRole("button", { name: "story.next" });

    if (!(navigationPanel && previousTargetCard)) {
      throw new Error("Expected the navigation panel and previous target card to exist.");
    }

    mockStoryPosition(storyElement);
    dispatchScroll();

    expect(screen.getByText("Kortti 9/9")).toBeInTheDocument();
    expect(previousButton).toBeEnabled();
    expect(nextButton).toBeDisabled();

    vi.spyOn(navigationPanel, "getBoundingClientRect").mockReturnValue({
      bottom: 108,
      height: 96,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 12,
      width: 0,
      x: 0,
      y: 12,
    });
    vi.spyOn(previousTargetCard, "getBoundingClientRect").mockReturnValue({
      bottom: 360,
      height: 260,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 100,
      width: 0,
      x: 0,
      y: 100,
    });

    await user.click(previousButton);

    expect(screen.getByText("Kortti 8/9")).toBeInTheDocument();
    expect(nextButton).toBeEnabled();

    dispatchScroll();

    expect(screen.getByText("Kortti 8/9")).toBeInTheDocument();
    expect(nextButton).toBeEnabled();
    expect(scrollTo).toHaveBeenCalledWith({
      behavior: "auto",
      top: 2272,
    });
  });
});
