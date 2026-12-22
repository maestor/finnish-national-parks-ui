import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch } from "./api";
import {
  buildYearReviewShareDescription,
  findYearReviewPhotoHighlightCard,
  findYearReviewProfileCard,
  findYearReviewSeasonalCard,
  isYearReviewShareId,
  readYearReviewShareOrNull,
  type YearReviewStory,
} from "./year-review";

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof import("./api")>("./api");

  return {
    ...actual,
    apiAuthFetch: vi.fn(),
    apiFetch: vi.fn(),
  };
});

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
      kind: "profile",
      busiestMonth: 7,
      busiestWeekday: 6,
      mostVisitedPark: {
        name: "Nuuksio",
        slug: "nuuksio",
        visitCount: 3,
      },
      topRoute: "Haukkalampi",
      topTypeLabel: "Kansallispuisto",
    },
    {
      kind: "summary",
      highlights: ["7 visits"],
    },
  ],
} satisfies YearReviewStory;

describe("year-review helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("accepts UUID share ids and rejects malformed values", () => {
    expect(isYearReviewShareId("93d27350-b7a4-48ba-a93f-16f38d44aa03")).toBe(true);
    expect(isYearReviewShareId("not-a-share-id")).toBe(false);
    expect(isYearReviewShareId("2024")).toBe(false);
  });

  it("returns the profile card when the generated story contains one", () => {
    expect(findYearReviewProfileCard(story)?.mostVisitedPark?.name).toBe("Nuuksio");
  });

  it("returns null when the generated story has no profile card", () => {
    expect(findYearReviewProfileCard({ ...story, cards: [] })).toBeNull();
  });

  it("returns the photo highlight card when the generated story contains one", () => {
    expect(
      findYearReviewPhotoHighlightCard({
        ...story,
        cards: [
          {
            featuredImage: {
              alt: "Kuva Nuuksiosta",
              fullHeight: 1200,
              fullUrl: "https://images.example/full.jpg",
              fullWidth: 1600,
              thumbHeight: 900,
              thumbUrl: "https://images.example/thumb.jpg",
              thumbWidth: 1200,
            },
            kind: "photo-highlight",
            totalImageCount: 18,
            visit: null,
          },
        ],
      })?.featuredImage?.fullUrl,
    ).toBe("https://images.example/full.jpg");
    expect(findYearReviewPhotoHighlightCard(story)).toBeNull();
  });

  it("returns the seasonal card when the generated story contains one", () => {
    expect(
      findYearReviewSeasonalCard({
        ...story,
        cards: [
          {
            kind: "seasonal",
            strongestSeason: "summer",
            visitsBySeason: {
              autumn: 1,
              spring: 2,
              summer: 3,
              winter: 1,
            },
          },
        ],
      })?.strongestSeason,
    ).toBe("summer");
    expect(findYearReviewSeasonalCard(story)).toBeNull();
  });

  it("returns null when the share snapshot is not published", async () => {
    vi.mocked(apiFetch).mockRejectedValueOnce(new ApiError(404, "missing"));

    await expect(
      readYearReviewShareOrNull("93d27350-b7a4-48ba-a93f-16f38d44aa03"),
    ).resolves.toBeNull();
  });

  it("rethrows unexpected share read failures", async () => {
    vi.mocked(apiFetch).mockRejectedValueOnce(new Error("boom"));

    await expect(readYearReviewShareOrNull("93d27350-b7a4-48ba-a93f-16f38d44aa03")).rejects.toThrow(
      "boom",
    );
  });

  it("builds a metadata description through the provided translation callback", () => {
    const description = buildYearReviewShareDescription({
      imageCount: story.summary.imageCount,
      newParkCount: story.summary.newParkCount,
      t: (key, values) =>
        `${key}:${values?.year}:${values?.visitCount}:${values?.newParkCount}:${values?.imageCount}`,
      visitCount: story.summary.visitCount,
      year: story.year,
    });

    expect(description).toBe("shareDescription:2024:7:2:18");
  });
});
