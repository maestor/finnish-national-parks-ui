import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DateRangeReviewStory } from "./date-range-review-story";

vi.mock("@/components/ui/app-image", () => ({
  AppImage: ({
    alt,
    height,
    sizes,
    src,
    unoptimized,
    width,
  }: {
    alt: string;
    height: number;
    sizes?: string;
    src: string;
    unoptimized?: boolean;
    width: number;
  }) => (
    <div
      aria-label={alt}
      data-height={height}
      data-sizes={sizes}
      data-src={src}
      data-unoptimized={unoptimized ? "true" : undefined}
      data-width={width}
      role="img"
    />
  ),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, string | number>) => {
    if (key === "areasLabel") {
      return values?.count === 1 ? "Alue" : "Alueet";
    }

    if (key === "story.progress") {
      return `${values?.name ?? ""} ${values?.current}/${values?.total}`;
    }

    if (key === "story.revisitedParkPreviousVisit") {
      return `Edellinen käynti ${values?.date ?? ""}`;
    }

    if (key === "story.revisitedParkTotalVisits") {
      return `Käyntejä yhteensä ${values?.count ?? ""}`;
    }

    if (
      key === "story.photoCaption" ||
      key === "story.newParksHeading" ||
      key === "story.visitCountLabel" ||
      key === "story.tripCountLabel"
    ) {
      return `${key}:${values?.count ?? ""}`;
    }

    return key;
  },
}));

const overview = {
  endDate: "2026-08-06",
  name: "Kesaloma 2026",
  shareSlug: "kesaloma-2026",
  startDate: "2026-07-31",
};

const story = {
  summary: {
    distinctParkCount: 4,
    imageCount: 8,
    newNationalParkCount: 2,
    revisitedParkCount: 1,
    tripCount: 3,
    visitCount: 6,
  },
  cards: [
    {
      dateRange: {
        endDate: "2026-08-06",
        startDate: "2026-07-31",
      },
      kind: "intro" as const,
      name: "Kesaloma 2026",
      primaryStat: {
        key: "visitCount" as const,
        value: 6,
      },
      tripCount: 3,
    },
    {
      featuredImage: null,
      kind: "photo-highlight" as const,
      totalImageCount: 8,
      visit: null,
    },
    {
      kind: "new-parks" as const,
      parks: [],
    },
    {
      kind: "revisited-parks" as const,
      parks: [
        {
          featuredImage: null,
          park: {
            name: "Repovesi",
            slug: "repovesi",
          },
          previousVisitDate: "2024-08-24",
          revisitCount: 1,
          visitedOn: "2026-08-04",
        },
      ],
    },
    {
      featuredImage: null,
      kind: "trip-summary" as const,
      trip: {
        dateRange: {
          end: "2026-08-01",
          start: "2026-08-01",
        },
        id: 1,
        imageCount: 2,
        name: "Saaristoretki",
        slug: "saaristoretki",
        visits: [
          {
            park: {
              name: "Örön linnakesaari",
              slug: "oro",
              typeLabel: "Historiakohde",
              typeSlug: "historiakohde",
            },
            visitedOn: "2026-08-01",
          },
          {
            park: {
              name: "Teijon kansallispuisto",
              slug: "teijo",
              typeLabel: "Kansallispuisto",
              typeSlug: "kansallispuisto",
            },
            visitedOn: "2026-08-01",
          },
        ],
        visitCount: 2,
      },
    },
    {
      featuredImage: null,
      kind: "trip-summary" as const,
      trip: {
        dateRange: {
          end: "2026-08-03",
          start: "2026-08-02",
        },
        id: 2,
        imageCount: 3,
        name: "Kymenlaakson kierros",
        slug: "kymenlaakson-kierros",
        visits: [
          {
            park: {
              name: "Repoveden kansallispuisto",
              slug: "repovesi",
              typeLabel: "Kansallispuisto",
              typeSlug: "kansallispuisto",
            },
            visitedOn: "2026-08-02",
          },
          {
            park: {
              name: "Langinkoski",
              slug: "langinkoski",
              typeLabel: "Historiakohde",
              typeSlug: "historiakohde",
            },
            visitedOn: "2026-08-03",
          },
        ],
        visitCount: 2,
      },
    },
    {
      featuredImage: null,
      kind: "trip-summary" as const,
      trip: {
        dateRange: {
          end: "2026-08-06",
          start: "2026-08-05",
        },
        id: 3,
        imageCount: 3,
        name: "Hankoretki",
        slug: "hankoretki",
        visits: [
          {
            park: {
              name: "Tulliniemen luontopolku",
              slug: "tulliniemi",
              typeLabel: "Luontokohde",
              typeSlug: "luontokohde",
            },
            visitedOn: "2026-08-05",
          },
          {
            park: {
              name: "Bengtskär",
              slug: "bengtskar",
              typeLabel: "Majakka",
              typeSlug: "majakka",
            },
            visitedOn: "2026-08-06",
          },
        ],
        visitCount: 2,
      },
    },
    {
      kind: "other-visits" as const,
      visits: [
        {
          park: {
            name: "Aulanko",
            slug: "aulanko",
            typeLabel: "Luontokohde",
            typeSlug: "luontokohde",
          },
          visitedOn: "2026-08-06",
        },
        {
          park: {
            name: "Porvoon vanhakaupunki",
            slug: "porvoon-vanhakaupunki",
            typeLabel: "Historiakohde",
            typeSlug: "historiakohde",
          },
          visitedOn: "2026-08-04",
        },
      ],
    },
  ],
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

const triggerIntersections = (
  entries: Array<{
    intersectionRatio: number;
    isIntersecting?: boolean;
    target: Element;
    top?: number;
  }>,
) => {
  if (intersectionCallbacks.length === 0) {
    throw new Error("Expected intersection observer callbacks to be registered.");
  }

  act(() => {
    for (const callback of intersectionCallbacks) {
      callback(
        entries.map((entry) => ({
          boundingClientRect: {
            bottom: (entry.top ?? 0) + 100,
            height: 100,
            left: 0,
            right: 0,
            toJSON: () => ({}),
            top: entry.top ?? 0,
            width: 0,
            x: 0,
            y: entry.top ?? 0,
          },
          intersectionRatio: entry.intersectionRatio,
          isIntersecting: entry.isIntersecting ?? true,
          target: entry.target,
        })) as IntersectionObserverEntry[],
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

describe("DateRangeReviewStory", () => {
  it("keeps the same period facts and links in preview and public mode", () => {
    const { rerender } = render(
      <DateRangeReviewStory mode="preview" overview={overview} story={story} />,
    );
    const facts = () =>
      screen.getAllByTestId(/^date-range-review-story-card-/).map((card) => ({
        text: card.textContent,
        links: within(card)
          .queryAllByRole("link")
          .map((link) => link.getAttribute("href")),
      }));
    const preview = facts();
    expect(screen.getByText("story.footerHint")).toBeVisible();
    rerender(
      <DateRangeReviewStory mode="public" headingLevel={1} overview={overview} story={story} />,
    );
    expect(screen.getByRole("heading", { level: 1, name: overview.name })).toBeVisible();
    expect(facts()).toEqual(preview);
    expect(screen.queryByText("story.footerHint")).toBeNull();
  });

  it("keeps a portrait photo and the period name when the visit is absent", () => {
    const dates = { startDate: "2025-12-29", endDate: "2026-01-03" };
    const period = { ...overview, ...dates, name: "Vuodenvaihde Saaristomerellä" };
    render(
      <DateRangeReviewStory
        mode="preview"
        overview={period}
        story={{
          summary: { ...story.summary, imageCount: 1 },
          cards: [
            {
              kind: "intro",
              dateRange: dates,
              name: period.name,
              tripCount: 3,
              primaryStat: { key: "visitCount", value: 6 },
            },
            {
              kind: "photo-highlight",
              visit: null,
              totalImageCount: 1,
              featuredImage: {
                alt: null,
                fullHeight: null,
                fullWidth: null,
                thumbWidth: 300,
                thumbHeight: 450,
                fullUrl: "https://images.example/winter.jpg",
                thumbUrl: "https://images.example/winter-thumb.jpg",
              },
            },
          ],
        }}
      />,
    );
    expect(screen.getByText("29.12.2025 - 3.1.2026")).toBeVisible();
    expect(screen.getByRole("img", { name: period.name })).toHaveAttribute("data-height", "450");
    expect(screen.getByRole("heading", { name: "story.photoCaption:1" })).toBeVisible();
    expect(screen.getByText("story.photoFallback")).toBeVisible();
  });

  it("shows additional and linked locations on visit and park cards", () => {
    const trails = [{ id: 91, name: "Metsäpolku", slug: "metsapolku" }];
    const trailStory = {
      ...story,
      cards: story.cards.map((card) => {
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
        if (card.kind === "revisited-parks")
          return { ...card, parks: card.parks.map((park) => ({ ...park, trails })) };
        if (card.kind === "trip-summary")
          return {
            ...card,
            trip: {
              ...card.trip,
              visits: [
                {
                  park: {
                    name: "Nuuksio",
                    slug: "nuuksio",
                    typeLabel: "Kansallispuisto",
                    typeSlug: "national-park",
                  },
                  visitedOn: "2024-06-01",
                  trails,
                },
              ],
            },
          };
        if (card.kind === "other-visits")
          return { ...card, visits: card.visits.map((visit) => ({ ...visit, trails })) };
        return card;
      }),
    };
    render(<DateRangeReviewStory story={trailStory} mode="public" overview={overview} />);
    expect(screen.getByText("Leiripaikka").parentElement?.previousElementSibling).toHaveTextContent(
      /^Alue:$/,
    );
    expect(screen.getByText("Rantaniitty").parentElement?.previousElementSibling).toHaveTextContent(
      /^Alueet:$/,
    );
    expect(screen.getByText("trailsLabel:").parentElement).toHaveTextContent(
      "Metsäpolku, Rantapolku",
    );
    expect(screen.getAllByText("trailLabel:")).toHaveLength(7);
    for (const label of screen.getAllByText("trailLabel:")) {
      expect(label.parentElement).toHaveTextContent("Metsäpolku");
    }
  });

  it("renders the sticky navigation title, shared Finnish date ranges, and corrected revisited totals", () => {
    render(
      <DateRangeReviewStory
        mode="public"
        overview={overview}
        publishedAt="2026-08-07T09:00:00Z"
        story={story}
      />,
    );

    const revisitedCard = screen.getByTestId("date-range-review-story-card-3");
    const firstTripCard = screen.getByTestId("date-range-review-story-card-4");
    const otherVisitsCard = screen.getByTestId("date-range-review-story-card-7");

    const cover = within(screen.getByTestId("date-range-review-story-card-0"));
    expect(cover.getByRole("heading", { name: overview.name })).toBeVisible();
    for (const [label, value] of Object.entries({
      newNationalParks: 2,
      revisitedParks: 1,
      parks: 4,
      images: 8,
    })) {
      expect(cover.getByText(`stats.${label}`).nextElementSibling).toHaveTextContent(String(value));
    }
    expect(screen.getByRole("heading", { name: "story.photoCaption:8" })).toBeVisible();
    expect(screen.getByText("story.photoFallback")).toBeVisible();
    for (const number of [1, 2, 3]) {
      expect(
        within(screen.getByTestId(`date-range-review-story-card-${number + 3}`)).getByText(
          `${number}. story.tripLabel`,
        ),
      ).toBeVisible();
    }
    expect(screen.getByText("Kesaloma 2026 1/8")).toBeInTheDocument();
    expect(screen.getAllByText("Kesaloma 2026")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "story.previous" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "story.next" })).toBeInTheDocument();
    expect(screen.getByText("story.visitCountLabel:6")).toBeInTheDocument();
    expect(screen.getByText("story.tripCountLabel:3")).toBeInTheDocument();
    expect(screen.getByText("31.7.-6.8.2026")).toBeInTheDocument();
    expect(within(revisitedCard).queryByText("Käynti 4. elokuuta 2026")).not.toBeInTheDocument();
    expect(within(revisitedCard).getByText("4. elokuuta 2026")).toBeInTheDocument();
    expect(
      within(revisitedCard).getByText("Edellinen käynti 24. elokuuta 2024"),
    ).toBeInTheDocument();
    expect(within(revisitedCard).getByText("Käyntejä yhteensä 2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Saaristoretki" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Örön linnakesaari" })).toBeInTheDocument();
    expect(screen.getByText("story.otherVisitsTitle")).toBeInTheDocument();
    expect(screen.getByText("story.otherVisitsHeading")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Aulanko" })).toBeInTheDocument();
    expect(screen.getByText("story.footer")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "story.browseApp" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "siteTitle" })).toHaveAttribute("href", "/");
    expect(screen.queryByText("story.footerHint")).not.toBeInTheDocument();
    expect(within(firstTripCard).queryByText("Käynti 1.8.2026")).not.toBeInTheDocument();
    expect(within(firstTripCard).getAllByText("1.8.2026")).toHaveLength(3);
    expect(within(otherVisitsCard).queryByText("Käynti 6.8.2026")).not.toBeInTheDocument();
    expect(within(otherVisitsCard).getByText("6.8.2026")).toBeInTheDocument();
  });

  it("keeps the second card active after the first next click with shorter cards", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();

    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      value: scrollTo,
      writable: true,
    });
    setScrollState({ scrollY: 0 });
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);

    render(
      <DateRangeReviewStory
        mode="public"
        overview={overview}
        publishedAt="2026-08-07T09:00:00Z"
        story={story}
      />,
    );

    const storyElement = screen.getByTestId("date-range-review-story");
    const navigationPanel = screen.getByLabelText("story.progressNavigator").closest("div");
    const secondCard = screen.getByTestId("date-range-review-story-card-1");
    const thirdCard = screen.getByTestId("date-range-review-story-card-2");

    if (!(navigationPanel && secondCard && thirdCard)) {
      throw new Error("Expected the navigation panel and target cards to exist.");
    }

    vi.spyOn(storyElement, "getBoundingClientRect").mockImplementation(() => ({
      bottom: 1008 - window.scrollY,
      height: 960,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 48 - window.scrollY,
      width: 0,
      x: 0,
      y: 48 - window.scrollY,
    }));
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
    vi.spyOn(secondCard, "getBoundingClientRect").mockImplementation(() => ({
      bottom: 880 - window.scrollY,
      height: 320,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 560 - window.scrollY,
      width: 0,
      x: 0,
      y: 560 - window.scrollY,
    }));
    vi.spyOn(thirdCard, "getBoundingClientRect").mockImplementation(() => ({
      bottom: 1272 - window.scrollY,
      height: 420,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 852 - window.scrollY,
      width: 0,
      x: 0,
      y: 852 - window.scrollY,
    }));

    const nextButton = screen.getByRole("button", { name: "story.next" });

    await user.click(nextButton);

    expect(screen.getByText("Kesaloma 2026 2/8")).toBeInTheDocument();

    triggerIntersections([
      {
        intersectionRatio: 0.32,
        target: secondCard,
        top: 128,
      },
      {
        intersectionRatio: 0.84,
        target: thirdCard,
        top: 420,
      },
    ]);

    expect(screen.getByText("Kesaloma 2026 2/8")).toBeInTheDocument();
    expect(screen.queryByText("Kesaloma 2026 1/8")).not.toBeInTheDocument();

    setScrollState({ scrollY: 432 });

    triggerIntersections([
      {
        intersectionRatio: 0.32,
        target: secondCard,
        top: 128,
      },
      {
        intersectionRatio: 0.84,
        target: thirdCard,
        top: 420,
      },
    ]);

    expect(screen.getByText("Kesaloma 2026 2/8")).toBeInTheDocument();
    expect(screen.queryByText("Kesaloma 2026 3/8")).not.toBeInTheDocument();
  });

  it("renders the empty state when the period has no visits", () => {
    render(
      <DateRangeReviewStory
        mode="public"
        overview={overview}
        story={{
          cards: [],
          summary: {
            distinctParkCount: 0,
            imageCount: 0,
            newNationalParkCount: 0,
            revisitedParkCount: 0,
            tripCount: 0,
            visitCount: 0,
          },
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: overview.name })).toBeVisible();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.getByText("story.emptyDescription")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "story.next" })).not.toBeInTheDocument();
  });

  it("renders legacy trip summary cards even when the visit list array is missing", () => {
    const legacyTripSummaryStory = {
      ...story,
      cards: story.cards.map((card, index) =>
        index === 4 && card.kind === "trip-summary"
          ? {
              ...card,
              trip: {
                ...card.trip,
                visits: undefined,
              },
            }
          : card,
      ),
    } as unknown as typeof story;

    render(
      <DateRangeReviewStory
        mode="public"
        overview={overview}
        publishedAt="2026-08-07T09:00:00Z"
        story={legacyTripSummaryStory}
      />,
    );

    expect(screen.getByRole("link", { name: "Saaristoretki" })).toBeInTheDocument();
    const summary = within(screen.getByTestId("date-range-review-story-card-4"));
    expect(summary.getByText("story.tripSummaryVisits").nextElementSibling).toHaveTextContent("2");
    expect(summary.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("link", { name: "Örön linnakesaari" })).not.toBeInTheDocument();
  });

  it("renders photo, park, and trip detail branches when optional content exists", () => {
    render(
      <DateRangeReviewStory
        mode="public"
        overview={overview}
        story={{
          cards: [
            story.cards[0],
            {
              featuredImage: {
                alt: "Kesamuisto",
                fullHeight: 900,
                fullUrl: "https://images.example/photo.jpg",
                fullWidth: 1400,
                thumbHeight: null,
                thumbUrl: "https://images.example/photo-thumb.jpg",
                thumbWidth: null,
              },
              kind: "photo-highlight",
              totalImageCount: 9,
              visit: {
                id: 10,
                imageCount: 4,
                park: {
                  name: "Nuuksion kansallispuisto",
                  slug: "nuuksio",
                },
                route: "Haukanholma",
                trip: {
                  id: 20,
                  name: "Nuuksioviikonloppu",
                  slug: "nuuksioviikonloppu",
                },
                visitedOn: "2026-08-02",
              },
            },
            {
              kind: "new-parks",
              parks: [
                {
                  featuredImage: {
                    alt: "Puistokuva",
                    fullHeight: 900,
                    fullUrl: "https://images.example/park.jpg",
                    fullWidth: 1400,
                    thumbHeight: 400,
                    thumbUrl: "https://images.example/park-thumb.jpg",
                    thumbWidth: 600,
                  },
                  park: {
                    name: "Lemmenjoen kansallispuisto",
                    slug: "lemmenjoki",
                  },
                  visitedOn: "2026-08-03",
                },
              ],
            },
            {
              kind: "revisited-parks",
              parks: [
                {
                  featuredImage: {
                    alt: "Paluukuva",
                    fullHeight: 900,
                    fullUrl: "https://images.example/revisit.jpg",
                    fullWidth: 1400,
                    thumbHeight: 240,
                    thumbUrl: "https://images.example/revisit-thumb.jpg",
                    thumbWidth: 360,
                  },
                  park: {
                    name: "Oulangan kansallispuisto",
                    slug: "oulanka",
                  },
                  previousVisitDate: "2024-07-10",
                  revisitCount: 2,
                  visitedOn: "2026-08-04",
                },
              ],
            },
            {
              featuredImage: {
                alt: "Retkikuva",
                fullHeight: 900,
                fullUrl: "https://images.example/trip.jpg",
                fullWidth: 1400,
                thumbHeight: null,
                thumbUrl: "https://images.example/trip-thumb.jpg",
                thumbWidth: null,
              },
              kind: "trip-summary",
              trip: {
                dateRange: null,
                id: 30,
                imageCount: 5,
                name: "Yopymisretki",
                slug: "yopymisretki",
                visits: [
                  {
                    park: {
                      name: "Patvinsuon kansallispuisto",
                      slug: "patvinsuo",
                      typeLabel: "Kansallispuisto",
                      typeSlug: "kansallispuisto",
                    },
                    visitedOn: "2026-08-05",
                  },
                ],
                visitCount: 3,
              },
            },
            {
              kind: "other-visits",
              visits: [
                {
                  park: {
                    name: "Aavasaksa",
                    slug: "aavasaksa",
                    typeLabel: "Maisemakohde",
                    typeSlug: "maisemakohde",
                  },
                  visitedOn: "2026-08-06",
                },
              ],
            },
          ],
          summary: {
            distinctParkCount: 4,
            imageCount: 9,
            newNationalParkCount: 1,
            revisitedParkCount: 1,
            tripCount: 1,
            visitCount: 4,
          },
        }}
      />,
    );

    expect(screen.getByText("story.tripLabel")).toBeVisible();
    expect(screen.getByText("Käyntejä yhteensä 3")).toBeVisible();
    expect(screen.getByRole("heading", { name: "story.newParksHeading:1" })).toBeVisible();
    expect(screen.getByText("story.photoVisitCount").nextElementSibling).toHaveTextContent("4");
    expect(screen.getByRole("img", { name: "Kesamuisto" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nuuksion kansallispuisto" })).toBeInTheDocument();
    expect(screen.getByText(/Haukanholma/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nuuksioviikonloppu" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Puistokuva" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Paluukuva" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Retkikuva" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Patvinsuon kansallispuisto" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Aavasaksa" })).toBeInTheDocument();
    expect(screen.queryByText("Käynti 3.8.2026")).not.toBeInTheDocument();
    expect(screen.queryByText("Käynti 4.8.2026")).not.toBeInTheDocument();
    expect(screen.queryByText("story.photoFallback")).not.toBeInTheDocument();

    const photoImage = screen.getByRole("img", { name: "Kesamuisto" });
    expect(photoImage).toHaveAttribute("data-src", "https://images.example/photo.jpg");
    expect(photoImage).toHaveAttribute("data-sizes", "(min-width: 1024px) 32rem, 100vw");
    expect(photoImage).not.toHaveAttribute("data-unoptimized");

    const newParkImage = screen.getByRole("img", { name: "Puistokuva" });
    expect(newParkImage).toHaveAttribute("data-src", "https://images.example/park-thumb.jpg");
    expect(newParkImage).toHaveAttribute(
      "data-sizes",
      "(min-width: 1280px) 20rem, (min-width: 768px) 24rem, 100vw",
    );
    expect(newParkImage).toHaveAttribute("data-width", "600");
    expect(newParkImage).toHaveAttribute("data-height", "400");
    expect(newParkImage).toHaveAttribute("data-unoptimized", "true");

    const revisitedParkImage = screen.getByRole("img", { name: "Paluukuva" });
    expect(revisitedParkImage).toHaveAttribute("data-src", "https://images.example/revisit.jpg");
    expect(revisitedParkImage).toHaveAttribute("data-width", "1400");
    expect(revisitedParkImage).toHaveAttribute("data-height", "900");
    expect(revisitedParkImage).not.toHaveAttribute("data-unoptimized");

    const tripImage = screen.getByRole("img", { name: "Retkikuva" });
    expect(tripImage).toHaveAttribute("data-src", "https://images.example/trip.jpg");
    expect(tripImage).toHaveAttribute("data-sizes", "(min-width: 1024px) 32rem, 100vw");
    expect(tripImage).not.toHaveAttribute("data-unoptimized");
  });

  it.each([6, 7])("lays out %i new places", (count) => {
    render(
      <DateRangeReviewStory
        mode="public"
        overview={overview}
        story={{
          cards: [
            story.cards[0],
            {
              kind: "new-parks",
              parks: Array.from({ length: count }, (_, index) => ({
                featuredImage: {
                  alt: `Puisto ${index + 1}`,
                  fullHeight: 900,
                  fullUrl: `https://images.example/park-${index + 1}.jpg`,
                  fullWidth: 1400,
                  thumbHeight: null,
                  thumbUrl: `https://images.example/park-${index + 1}-thumb.jpg`,
                  thumbWidth: null,
                },
                park: {
                  name: `Puisto ${index + 1}`,
                  slug: `puisto-${index + 1}`,
                },
                visitedOn: `2026-08-${String(index + 1).padStart(2, "0")}`,
              })),
            },
          ],
          summary: {
            distinctParkCount: 7,
            imageCount: 7,
            newNationalParkCount: 7,
            revisitedParkCount: 0,
            tripCount: 0,
            visitCount: 7,
          },
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: `story.newParksHeading:${count}` })).toBeVisible();
    const denseGrid = screen.getByTestId("date-range-review-park-grid-1");

    expect(denseGrid).toHaveAttribute("data-layout", count === 7 ? "dense" : "default");
    expect(screen.getByRole("link", { name: `Puisto ${count}` })).toBeInTheDocument();
  });

  it.each([7, 8])("keeps all %i stops in the trip itinerary", (count) => {
    render(
      <DateRangeReviewStory
        mode="public"
        overview={overview}
        story={{
          cards: [
            story.cards[0],
            {
              featuredImage: {
                alt: "Roadtrip",
                fullHeight: 900,
                fullUrl: "https://images.example/roadtrip.jpg",
                fullWidth: 1400,
                thumbHeight: null,
                thumbUrl: "https://images.example/roadtrip-thumb.jpg",
                thumbWidth: null,
              },
              kind: "trip-summary",
              trip: {
                dateRange: {
                  end: "2026-08-15",
                  start: "2026-08-11",
                },
                id: 30,
                imageCount: 12,
                name: "Kesäloman roadtrip 2026",
                slug: "kesaloman-roadtrip-2026",
                visits: Array.from({ length: count }, (_, index) => ({
                  park: {
                    name: `Retkikohde ${index + 1}`,
                    slug: `retkikohde-${index + 1}`,
                    typeLabel: "Kansallispuisto",
                    typeSlug: "kansallispuisto",
                  },
                  visitedOn: `2026-08-${String(index + 1).padStart(2, "0")}`,
                })),
                visitCount: 10,
              },
            },
          ],
          summary: {
            distinctParkCount: 10,
            imageCount: 12,
            newNationalParkCount: 0,
            revisitedParkCount: 0,
            tripCount: 1,
            visitCount: 10,
          },
        }}
      />,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(count);
    const tripLayout = screen.getByTestId("date-range-review-trip-layout-1");

    expect(tripLayout).toHaveAttribute("data-layout", count === 8 ? "dense" : "default");
    expect(screen.getByRole("link", { name: `Retkikohde ${count}` })).toBeInTheDocument();
  });
});
