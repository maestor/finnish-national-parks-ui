"use client";

import {
  CalendarDays,
  Camera,
  Compass,
  MapPinned,
  Route,
  Sparkles,
  Trees,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { PUBLIC_PANEL_CLASS_NAME } from "@/components/layout/public-page-styles";
import {
  getReviewStoryParkGridClassName,
  REVIEW_STORY_METRIC_TILE_CLASS_NAME as METRIC_TILE_CLASS_NAME,
  ReviewStoryFooter,
  ReviewStoryPlaceCard,
  ReviewStorySectionHeader,
  ReviewStoryTrails,
} from "@/components/story/review-story-shared";
import { useStoryProgressNavigation } from "@/components/story/use-story-progress-navigation";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { PROGRESS_FILL_CLASS_NAME, PROGRESS_TRACK_CLASS_NAME } from "@/components/ui/theme-styles";
import { VisitAreaNames } from "@/components/visits/visit-target";
import { cn } from "@/lib/cn";
import { formatFinnishDateRange, formatFinnishLongDate } from "@/lib/fi-date";
import { getVisitAreas, getVisitTrails } from "@/lib/public-visits";
import { appRoutes } from "@/lib/routes";
import { SEASON_EMOJIS } from "@/lib/seasons";
import type {
  YearReviewCard,
  YearReviewMostVisitedPark,
  YearReviewProfileCard,
  YearReviewSeason,
  YearReviewStory as YearReviewStoryData,
  YearReviewStoryImage,
} from "@/lib/year-review";

interface YearReviewStoryProps {
  headingLevel?: 1 | 2;
  mode: "preview" | "public";
  publishedAt?: string | null;
  story: YearReviewStoryData;
}

type RenderableYearReviewCard = YearReviewCard | { kind: "empty"; year: number };

const MONTH_FORMATTER = new Intl.DateTimeFormat("fi-FI", {
  month: "long",
  timeZone: "Europe/Helsinki",
});

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("fi-FI", {
  timeZone: "Europe/Helsinki",
  weekday: "long",
});

const formatVisitDate = (value: string) => formatFinnishLongDate(value);

const formatMonth = (month: number) =>
  MONTH_FORMATTER.format(new Date(Date.UTC(2024, month - 1, 1, 12)));

const formatWeekday = (weekday: number) =>
  WEEKDAY_FORMATTER.format(new Date(Date.UTC(2024, 0, 7 + weekday, 12)));

const getSeasonLabelKey = (season: YearReviewSeason) => `seasons.${season}` as const;

const SEASON_CARD_META: Record<
  YearReviewSeason,
  {
    barClassName: string;
    emoji: string;
  }
> = {
  spring: {
    barClassName: "bg-emerald-300",
    emoji: SEASON_EMOJIS.spring,
  },
  summer: {
    barClassName: "bg-amber-300",
    emoji: SEASON_EMOJIS.summer,
  },
  autumn: {
    barClassName: "bg-amber-600",
    emoji: SEASON_EMOJIS.autumn,
  },
  winter: {
    barClassName: "bg-sky-300",
    emoji: SEASON_EMOJIS.winter,
  },
};

const findProfileCard = (story: YearReviewStoryData): YearReviewProfileCard | null =>
  story.cards.find((card): card is YearReviewProfileCard => card.kind === "profile") ?? null;

const REPEAT_SPOTLIGHT_MIN_VISITS = 3;

const getSummaryHighlights = (story: YearReviewStoryData) => [
  {
    labelKey: "stats.trips",
    value: story.summary.tripCount ?? null,
  },
  {
    labelKey: "stats.visits",
    value: story.summary.visitCount,
  },
  {
    labelKey: "stats.newParks",
    value: story.summary.newParkCount,
  },
  {
    labelKey: "stats.images",
    value: story.summary.imageCount,
  },
  {
    labelKey: "stats.activeMonths",
    value: story.summary.activeMonthCount,
  },
];

const getIntroHighlights = (story: YearReviewStoryData) =>
  getSummaryHighlights(story)
    .filter((item) => item.labelKey !== "stats.visits")
    .slice(0, 3);

const getRepeatSpotlight = (
  mostVisitedPark: YearReviewMostVisitedPark | null,
): YearReviewMostVisitedPark | null => {
  if (mostVisitedPark === null || mostVisitedPark.visitCount < REPEAT_SPOTLIGHT_MIN_VISITS) {
    return null;
  }

  return mostVisitedPark;
};

const getPhotoHighlightImageAlt = (
  card: Extract<YearReviewCard, { kind: "photo-highlight" }>,
  photoTitle: string,
) => {
  if (card.featuredImage?.alt) {
    return card.featuredImage.alt;
  }

  if (card.visit) {
    return `${card.visit.park.name}, ${formatVisitDate(card.visit.visitedOn)}`;
  }

  return photoTitle;
};

const getCardKey = (card: RenderableYearReviewCard) => {
  switch (card.kind) {
    case "empty":
      return `empty-${card.year}`;
    case "intro":
      return `intro-${card.year}`;
    case "milestone":
      return `milestone-${card.milestone}-${card.visit.id}`;
    case "photo-highlight":
      return `photo-${card.visit?.id ?? "none"}-${card.totalImageCount}`;
    case "profile":
      return "profile";
    case "trip-highlight":
      return `trip-${card.trip.id}`;
    case "new-parks":
      return `new-parks-${card.parks.map((parkMoment) => parkMoment.park.slug).join("-")}`;
    case "seasonal":
      return "seasonal";
    case "summary":
      return "summary";
  }
};

const CARD_CONTAINER_CLASS_NAME =
  "group relative isolate overflow-hidden rounded-panel border border-border px-6 py-6 text-foreground shadow-[0_28px_72px_rgba(var(--shadow-rgb),0.18)] backdrop-blur-xl transition-all duration-500 dark:shadow-[0_32px_80px_rgba(var(--shadow-rgb),0.34)] sm:px-8 sm:py-8";

const CARD_INNER_GRID_CLASS_NAME =
  "relative z-10 flex min-h-112 flex-col justify-between gap-8 sm:min-h-128";

const STORY_EYEBROW_BADGE_CLASS_NAME =
  "inline-flex items-center gap-2 rounded-full border border-border bg-control px-3 py-1 text-sm font-medium text-muted-foreground shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.18)] backdrop-blur-sm";

const STORY_BLOCK_REVEAL_CLASS_NAME = "year-review-reveal motion-safe:animate-year-review-enter";

const STORY_MEDIA_REVEAL_CLASS_NAME =
  "year-review-media-reveal motion-safe:animate-year-review-media";

const STORY_BLOCK_PENDING_CLASS_NAME = "year-review-reveal";

const STORY_MEDIA_PENDING_CLASS_NAME = "year-review-media-reveal";

const CARD_THEME_CLASS_NAMES: Record<RenderableYearReviewCard["kind"], string> = {
  empty: "theme-memory text-foreground",
  intro: "theme-memory text-foreground",
  milestone: "theme-memory text-foreground",
  "photo-highlight": "theme-memory text-foreground",
  profile: "theme-memory text-foreground",
  "trip-highlight": "theme-memory text-foreground",
  "new-parks": "theme-memory text-foreground",
  seasonal: "theme-memory text-foreground",
  summary: "theme-memory text-foreground",
};

const getRevealStyle = (shouldAnimate: boolean, delayMs: number): CSSProperties | undefined =>
  shouldAnimate ? { animationDelay: `${delayMs}ms` } : undefined;

const getRevealClassName = (shouldAnimate: boolean) => {
  if (shouldAnimate) {
    return STORY_BLOCK_REVEAL_CLASS_NAME;
  }

  return STORY_BLOCK_PENDING_CLASS_NAME;
};

const getMediaRevealClassName = (shouldAnimate: boolean) => {
  if (shouldAnimate) {
    return STORY_MEDIA_REVEAL_CLASS_NAME;
  }

  return STORY_MEDIA_PENDING_CLASS_NAME;
};

const getStoryImageDimensions = (image: YearReviewStoryImage) => ({
  height: image.fullHeight ?? image.thumbHeight ?? 900,
  width: image.fullWidth ?? image.thumbWidth ?? 1200,
});

const getStoryThumbDimensions = (image: YearReviewStoryImage) => ({
  height: image.thumbHeight ?? image.fullHeight ?? 900,
  width: image.thumbWidth ?? image.fullWidth ?? 1200,
});

const isPortraitStoryImage = (image: YearReviewStoryImage) => {
  const { height, width } = getStoryImageDimensions(image);
  return height > width;
};

interface StoryFeaturedImagePanelProps {
  active: boolean;
  alt: string;
  children?: ReactNode;
  delayMs: number;
  image: YearReviewStoryImage;
  landscapeImageClassName: string;
  portraitImageClassName?: string;
  resolution?: "full" | "thumb";
  sizes: string;
  shouldAnimateEntry: boolean;
  wrapperClassName?: string;
}

const StoryFeaturedImagePanel = ({
  active,
  alt,
  children,
  delayMs,
  image,
  landscapeImageClassName,
  portraitImageClassName,
  resolution = "full",
  sizes,
  shouldAnimateEntry,
  wrapperClassName,
}: StoryFeaturedImagePanelProps) => {
  const isPortrait = isPortraitStoryImage(image);
  const dimensions =
    resolution === "thumb" ? getStoryThumbDimensions(image) : getStoryImageDimensions(image);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border border-border bg-control shadow-[0_24px_56px_rgba(var(--shadow-rgb),0.24)]",
        getMediaRevealClassName(shouldAnimateEntry),
        isPortrait && "mx-auto w-full max-w-96 bg-control",
        wrapperClassName,
      )}
      style={getRevealStyle(shouldAnimateEntry, delayMs)}
    >
      <AppImage
        src={resolution === "thumb" ? image.thumbUrl : image.fullUrl}
        alt={alt}
        width={dimensions.width}
        height={dimensions.height}
        sizes={sizes}
        unoptimized={resolution === "thumb"}
        className={cn(
          "w-full motion-safe:transition-transform motion-safe:duration-1000 motion-safe:ease-out",
          isPortrait
            ? (portraitImageClassName ?? "h-112 object-contain p-3")
            : landscapeImageClassName,
          !isPortrait && (active ? "motion-safe:scale-100" : "motion-safe:scale-105"),
        )}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-hero/84 via-hero/16 to-transparent" />
      {children}
    </div>
  );
};

const YearReviewStory = ({ headingLevel = 2, mode, story }: YearReviewStoryProps) => {
  const t = useTranslations("yearReview");
  const layoutT = useTranslations("layout");
  const cards: RenderableYearReviewCard[] =
    story.summary.visitCount === 0 ? [{ kind: "empty", year: story.year }] : story.cards;
  const cardKeys = cards.map((card) => getCardKey(card));
  const firstCardKey = cardKeys[0] ?? null;
  const [entryAnimationCardKey, setEntryAnimationCardKey] = useState<string | null>(firstCardKey);
  const seenCardKeysRef = useRef<Set<string>>(new Set());
  const {
    activeIndex,
    handleStepButtonNavigation,
    navigationRef,
    progressButtonRefs,
    scrollToCard,
    sectionRefs,
    storyRef,
    visibleIndex,
  } = useStoryProgressNavigation({
    cardCount: cards.length,
  });
  const profileCard = findProfileCard(story);
  const repeatSpotlight = getRepeatSpotlight(profileCard?.mostVisitedPark ?? null);
  const HeadingTag = headingLevel === 1 ? "h1" : "h2";
  const currentVisibleCardKey = cardKeys[visibleIndex] ?? null;

  useEffect(() => {
    seenCardKeysRef.current = new Set();
    setEntryAnimationCardKey(firstCardKey);
  }, [firstCardKey]);

  useEffect(() => {
    if (!currentVisibleCardKey) {
      setEntryAnimationCardKey(null);
      return;
    }

    if (!seenCardKeysRef.current.has(currentVisibleCardKey)) {
      seenCardKeysRef.current.add(currentVisibleCardKey);
      setEntryAnimationCardKey(currentVisibleCardKey);
      return;
    }

    setEntryAnimationCardKey((previousKey) =>
      previousKey === currentVisibleCardKey ? previousKey : null,
    );
  }, [currentVisibleCardKey]);

  return (
    <div
      ref={storyRef}
      data-testid="year-review-story"
      className={cn("space-y-5", mode === "public" && "pb-24 sm:pb-32")}
    >
      <div
        ref={navigationRef}
        className={cn(PUBLIC_PANEL_CLASS_NAME, "sticky z-20 px-4 py-4 sm:px-5")}
        style={{ top: "var(--page-sticky-nav-top, 0rem)" }}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">
              {mode === "preview" && (
                <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.22em] text-link">
                  {t("story.previewBadge")}
                </span>
              )}
              {t("story.progress", { current: activeIndex + 1, total: cards.length })}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(event) => {
                handleStepButtonNavigation(Math.max(0, activeIndex - 1), event.currentTarget);
              }}
              disabled={activeIndex === 0}
            >
              {t("story.previous")}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={(event) => {
                handleStepButtonNavigation(
                  Math.min(cards.length - 1, activeIndex + 1),
                  event.currentTarget,
                );
              }}
              disabled={activeIndex === cards.length - 1}
            >
              {t("story.next")}
            </Button>
          </div>
        </div>

        <nav className="mt-4" aria-label={t("story.progressNavigator")}>
          <div className="flex gap-2">
            {cards.map((card, index) => (
              <button
                key={getCardKey(card)}
                ref={(element) => {
                  progressButtonRefs.current[index] = element;
                }}
                type="button"
                onClick={() => scrollToCard(index)}
                aria-label={t("story.goToCard", { current: index + 1, total: cards.length })}
                aria-current={index === activeIndex ? "step" : undefined}
                className={cn(
                  PROGRESS_TRACK_CLASS_NAME,
                  "relative h-1.5 flex-1 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  index === activeIndex && "shadow-[0_0_18px_rgba(var(--highlight-rgb),0.32)]",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    PROGRESS_FILL_CLASS_NAME,
                    "absolute inset-y-0 left-0 transition-all duration-500 motion-safe:duration-700",
                    index === activeIndex ? "w-full" : "w-0",
                  )}
                />
              </button>
            ))}
          </div>
        </nav>
      </div>

      <div className="space-y-5">
        {cards.map((card, index) => {
          const isActive = index === activeIndex;
          const cardKey = cardKeys[index];
          const shouldAnimateCardEntry = entryAnimationCardKey === cardKey;
          const hasCardBeenSeen = shouldAnimateCardEntry || seenCardKeysRef.current.has(cardKey);
          const milestoneHasPortraitFeaturedImage =
            card.kind === "milestone" &&
            card.featuredImage !== null &&
            isPortraitStoryImage(card.featuredImage);
          const tripHasPortraitFeaturedImage =
            card.kind === "trip-highlight" &&
            card.featuredImage !== null &&
            isPortraitStoryImage(card.featuredImage);

          return (
            <section
              key={getCardKey(card)}
              ref={(element) => {
                sectionRefs.current[index] = element;
              }}
              data-card-index={index}
              data-testid={`year-review-story-card-${index}`}
              data-story-entry-state={
                shouldAnimateCardEntry ? "entry" : hasCardBeenSeen ? "seen" : "upcoming"
              }
              aria-label={t("story.progress", { current: index + 1, total: cards.length })}
              className={cn(CARD_CONTAINER_CLASS_NAME, CARD_THEME_CLASS_NAMES[card.kind])}
            >
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div
                  className={cn(
                    "absolute -top-12 right-0 h-44 w-44 rounded-full bg-control blur-3xl transition-opacity duration-500",
                    isActive ? "opacity-100 motion-safe:animate-year-review-float" : "opacity-55",
                  )}
                />
                <div
                  className={cn(
                    "absolute bottom-0 left-0 h-52 w-52 rounded-full bg-primary/18 blur-3xl transition-opacity duration-500",
                    isActive ? "opacity-100 motion-safe:animate-year-review-glow" : "opacity-45",
                  )}
                />
                <div className="absolute inset-x-0 top-0 h-px bg-control" />
              </div>

              <div className={CARD_INNER_GRID_CLASS_NAME}>
                {card.kind === "empty" && (
                  <>
                    <div
                      className={cn("space-y-4", getRevealClassName(shouldAnimateCardEntry))}
                      style={getRevealStyle(shouldAnimateCardEntry, 0)}
                    >
                      <div className={STORY_EYEBROW_BADGE_CLASS_NAME}>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        <span>{t("eyebrow")}</span>
                      </div>
                      <HeadingTag className="max-w-3xl text-4xl font-black tracking-tight text-foreground sm:text-6xl">
                        {card.year}
                      </HeadingTag>
                      <div className="max-w-2xl space-y-3">
                        <h3 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                          {t("story.emptyTitle")}
                        </h3>
                        <p className="text-sm leading-6 text-muted-foreground sm:text-base">
                          {t("story.emptyDescription")}
                        </p>
                      </div>
                    </div>

                    <div
                      className={cn(
                        "grid gap-3 sm:grid-cols-3",
                        getRevealClassName(shouldAnimateCardEntry),
                      )}
                      style={getRevealStyle(shouldAnimateCardEntry, 160)}
                    >
                      {getSummaryHighlights(story)
                        .slice(0, 3)
                        .map((item) => (
                          <div key={item.labelKey} className={METRIC_TILE_CLASS_NAME}>
                            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                              {t(item.labelKey)}
                            </p>
                            <p className="mt-2 text-3xl font-black tracking-tight text-foreground">
                              {item.value ?? t("story.notAvailable")}
                            </p>
                          </div>
                        ))}
                    </div>
                  </>
                )}

                {card.kind === "intro" && (
                  <>
                    <div
                      className={cn("space-y-4", getRevealClassName(shouldAnimateCardEntry))}
                      style={getRevealStyle(shouldAnimateCardEntry, 0)}
                    >
                      <div className={STORY_EYEBROW_BADGE_CLASS_NAME}>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        <span>{t("eyebrow")}</span>
                      </div>
                      <HeadingTag className="max-w-3xl text-4xl font-black tracking-tight text-foreground sm:text-6xl">
                        {t("story.introTitle", { year: card.year })}
                      </HeadingTag>
                      <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                        {t("story.introCaption")}
                      </p>
                    </div>

                    <div
                      className={cn(
                        "grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.95fr)] lg:items-end",
                        getRevealClassName(shouldAnimateCardEntry),
                      )}
                      style={getRevealStyle(shouldAnimateCardEntry, 160)}
                    >
                      <div>
                        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                          {t("story.primaryStatLabel")}
                        </p>
                        <div className="mt-3 flex items-end gap-3">
                          <p className="text-7xl font-black tracking-[-0.04em] text-foreground sm:text-8xl">
                            {card.primaryStat.value}
                          </p>
                          <p className="pb-2 text-sm font-semibold uppercase tracking-[0.22em] text-muted-foreground sm:text-base">
                            {t("story.visitCountLabel", { count: card.primaryStat.value })}
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
                        {getIntroHighlights(story).map((item) => (
                          <div key={item.labelKey} className={METRIC_TILE_CLASS_NAME}>
                            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                              {t(item.labelKey)}
                            </p>
                            <p className="mt-2 text-3xl font-black tracking-tight text-foreground">
                              {item.value ?? t("story.notAvailable")}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {card.kind === "milestone" && (
                  <>
                    <div
                      className={getRevealClassName(shouldAnimateCardEntry)}
                      style={getRevealStyle(shouldAnimateCardEntry, 0)}
                    >
                      <ReviewStorySectionHeader
                        badge={
                          card.milestone === "first-visit"
                            ? t("story.firstVisitTitle")
                            : t("story.lastVisitTitle")
                        }
                        icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
                        title={
                          <h3 className="max-w-3xl text-3xl font-black tracking-tight text-foreground sm:text-5xl">
                            {card.visit.park.name}
                          </h3>
                        }
                        caption={formatVisitDate(card.visit.visitedOn)}
                      />
                    </div>

                    <div
                      className={cn(
                        "grid gap-4",
                        getRevealClassName(shouldAnimateCardEntry),
                        milestoneHasPortraitFeaturedImage
                          ? "lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:items-start"
                          : card.featuredImage
                            ? "lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]"
                            : "lg:grid-cols-[minmax(0,1fr)_minmax(0,0.82fr)]",
                      )}
                      data-story-layout={
                        milestoneHasPortraitFeaturedImage ? "portrait-split" : undefined
                      }
                      style={getRevealStyle(shouldAnimateCardEntry, 180)}
                    >
                      {milestoneHasPortraitFeaturedImage && card.featuredImage ? (
                        <StoryFeaturedImagePanel
                          active={isActive}
                          alt={
                            card.featuredImage.alt ??
                            `${card.visit.park.name}, ${formatVisitDate(card.visit.visitedOn)}`
                          }
                          delayMs={300}
                          image={card.featuredImage}
                          landscapeImageClassName="h-72 object-cover sm:h-80"
                          portraitImageClassName="h-104 object-contain p-3"
                          sizes="(min-width: 1024px) 28rem, 100vw"
                          resolution="full"
                          shouldAnimateEntry={shouldAnimateCardEntry}
                          wrapperClassName="lg:max-w-none"
                        />
                      ) : null}

                      <div className="grid content-start gap-3">
                        {getVisitAreas(card.visit).length > 0 && (
                          <div className={METRIC_TILE_CLASS_NAME}>
                            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                              {t("story.areasLabel")}
                            </p>
                            <VisitAreaNames
                              visit={card.visit}
                              className="mt-2 block text-foreground"
                              primaryClassName="text-xl font-semibold"
                            />
                          </div>
                        )}
                        <ReviewStoryTrails
                          trails={getVisitTrails(card.visit)}
                          className={METRIC_TILE_CLASS_NAME}
                          variant="tile"
                        />
                        {card.visit.trip !== null && (
                          <div className={METRIC_TILE_CLASS_NAME}>
                            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                              {t("story.tripLabel")}
                            </p>
                            <Link
                              href={appRoutes.trip(card.visit.trip.slug)}
                              className="mt-2 inline-flex text-xl font-semibold text-foreground underline decoration-input underline-offset-4 transition-colors hover:text-foreground"
                            >
                              {card.visit.trip.name}
                            </Link>
                          </div>
                        )}

                        <div className={METRIC_TILE_CLASS_NAME}>
                          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            {t("stats.images")}
                          </p>
                          <p className="mt-2 text-4xl font-black tracking-tight text-foreground">
                            {card.visit.imageCount}
                          </p>
                        </div>
                      </div>

                      {card.featuredImage && !milestoneHasPortraitFeaturedImage ? (
                        <StoryFeaturedImagePanel
                          active={isActive}
                          alt={
                            card.featuredImage.alt ??
                            `${card.visit.park.name}, ${formatVisitDate(card.visit.visitedOn)}`
                          }
                          delayMs={300}
                          image={card.featuredImage}
                          landscapeImageClassName="h-72 object-cover sm:h-80"
                          sizes="(min-width: 1024px) 28rem, 100vw"
                          shouldAnimateEntry={shouldAnimateCardEntry}
                        />
                      ) : null}
                    </div>
                  </>
                )}

                {card.kind === "photo-highlight" && (
                  <>
                    <div
                      className={getRevealClassName(shouldAnimateCardEntry)}
                      style={getRevealStyle(shouldAnimateCardEntry, 0)}
                    >
                      <ReviewStorySectionHeader
                        badge={t("story.photoTitle")}
                        icon={<Camera className="h-5 w-5" aria-hidden="true" />}
                        title={
                          <h3 className="text-3xl font-black tracking-tight text-foreground sm:text-5xl">
                            {t("story.photoHeading")}
                          </h3>
                        }
                        caption={t("story.photoCaption", { count: card.totalImageCount })}
                      />
                    </div>

                    <div
                      className={cn(
                        "grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start",
                        getRevealClassName(shouldAnimateCardEntry),
                      )}
                      style={getRevealStyle(shouldAnimateCardEntry, 180)}
                    >
                      {card.featuredImage ? (
                        <StoryFeaturedImagePanel
                          active={isActive}
                          alt={getPhotoHighlightImageAlt(card, t("story.photoHeading"))}
                          delayMs={260}
                          image={card.featuredImage}
                          landscapeImageClassName="h-80 object-cover sm:h-96"
                          portraitImageClassName="h-112 object-contain p-3 sm:h-120"
                          sizes="(min-width: 1024px) 32rem, 100vw"
                          shouldAnimateEntry={shouldAnimateCardEntry}
                        />
                      ) : null}

                      <div className="space-y-3">
                        {card.visit ? (
                          <>
                            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                              {t("story.photoVisitTitle")}
                            </p>
                            <div className="space-y-2">
                              <Link
                                href={appRoutes.park(card.visit.park.slug)}
                                className="text-2xl font-bold tracking-tight hover:underline"
                              >
                                {card.visit.park.name}
                              </Link>
                              <p className="text-sm text-muted-foreground">
                                {formatVisitDate(card.visit.visitedOn)}
                              </p>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className={METRIC_TILE_CLASS_NAME}>
                                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                                  {t("story.photoVisitCount")}
                                </p>
                                <p className="mt-2 text-4xl font-black tracking-tight text-foreground">
                                  {card.visit.imageCount}
                                </p>
                              </div>
                              <div className={METRIC_TILE_CLASS_NAME}>
                                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                                  {t("stats.images")}
                                </p>
                                <p className="mt-2 text-4xl font-black tracking-tight text-foreground">
                                  {card.totalImageCount}
                                </p>
                              </div>
                            </div>
                            <VisitAreaNames
                              visit={card.visit}
                              label={t("story.areasLabel")}
                              className="block text-sm text-muted-foreground"
                            />
                            <ReviewStoryTrails trails={getVisitTrails(card.visit)} />
                            {card.visit.trip !== null && (
                              <p className="text-sm text-muted-foreground">
                                <span className="font-semibold">{t("story.tripLabel")}:</span>{" "}
                                <Link
                                  href={appRoutes.trip(card.visit.trip.slug)}
                                  className="hover:underline"
                                >
                                  {card.visit.trip.name}
                                </Link>
                              </p>
                            )}
                          </>
                        ) : (
                          <div className={METRIC_TILE_CLASS_NAME}>
                            <p className="text-sm text-muted-foreground">
                              {t("story.notAvailable")}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {card.kind === "profile" && (
                  <>
                    <div
                      className={getRevealClassName(shouldAnimateCardEntry)}
                      style={getRevealStyle(shouldAnimateCardEntry, 0)}
                    >
                      <ReviewStorySectionHeader
                        badge={t("story.profileTitle")}
                        icon={<Compass className="h-5 w-5" aria-hidden="true" />}
                        title={
                          <h3 className="text-3xl font-black tracking-tight text-foreground sm:text-5xl">
                            {t("story.profileCaption")}
                          </h3>
                        }
                      />
                    </div>

                    <div
                      className={cn(
                        "grid gap-3 sm:grid-cols-2 xl:grid-cols-4",
                        getRevealClassName(shouldAnimateCardEntry),
                      )}
                      style={getRevealStyle(shouldAnimateCardEntry, 180)}
                    >
                      <div className={METRIC_TILE_CLASS_NAME}>
                        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                          {t("stats.newParks")}
                        </p>
                        <p className="mt-2 text-4xl font-black tracking-tight text-foreground">
                          {story.summary.newParkCount}
                        </p>
                      </div>
                      <div className={METRIC_TILE_CLASS_NAME}>
                        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                          {t("stats.parks")}
                        </p>
                        <p className="mt-2 text-4xl font-black tracking-tight text-foreground">
                          {story.summary.distinctParkCount}
                        </p>
                      </div>
                      <div className={METRIC_TILE_CLASS_NAME}>
                        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                          {repeatSpotlight ? t("story.returnedPlace") : t("story.topType")}
                        </p>
                        <p className="mt-2 text-xl font-semibold text-foreground">
                          {repeatSpotlight?.name ?? card.topTypeLabel ?? t("story.notAvailable")}
                        </p>
                        {repeatSpotlight && (
                          <p className="mt-2 text-sm text-muted-foreground">
                            {repeatSpotlight.visitCount}{" "}
                            {t("story.visitCountLabel", { count: repeatSpotlight.visitCount })}
                          </p>
                        )}
                      </div>
                      <div className={METRIC_TILE_CLASS_NAME}>
                        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                          {t("story.busiestRhythm")}
                        </p>
                        <div className="mt-2 space-y-2 text-sm text-muted-foreground">
                          <p>
                            <span className="font-semibold text-foreground">
                              {t("story.busiestMonth")}
                            </span>
                            {`: ${
                              card.busiestMonth === null
                                ? t("story.notAvailable")
                                : formatMonth(card.busiestMonth)
                            }`}
                          </p>
                          <p>
                            <span className="font-semibold text-foreground">
                              {t("story.busiestWeekday")}
                            </span>
                            {`: ${
                              card.busiestWeekday === null
                                ? t("story.notAvailable")
                                : formatWeekday(card.busiestWeekday)
                            }`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {card.kind === "trip-highlight" && (
                  <>
                    <div
                      className={getRevealClassName(shouldAnimateCardEntry)}
                      style={getRevealStyle(shouldAnimateCardEntry, 0)}
                    >
                      <ReviewStorySectionHeader
                        badge={t("story.tripHighlightTitle")}
                        icon={<MapPinned className="h-5 w-5" aria-hidden="true" />}
                        title={
                          <h3 className="max-w-3xl text-3xl font-black tracking-tight text-foreground sm:text-5xl">
                            {card.trip.name}
                          </h3>
                        }
                        caption={t("story.tripHighlightCaption")}
                      />
                    </div>

                    <div
                      className={cn(
                        "grid gap-3",
                        getRevealClassName(shouldAnimateCardEntry),
                        tripHasPortraitFeaturedImage
                          ? "lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:items-start"
                          : card.featuredImage
                            ? "lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]"
                            : "lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]",
                      )}
                      data-story-layout={
                        tripHasPortraitFeaturedImage ? "portrait-media-right" : undefined
                      }
                      style={getRevealStyle(shouldAnimateCardEntry, 180)}
                    >
                      <div className="grid gap-3 sm:grid-cols-2 lg:content-start">
                        <div className={METRIC_TILE_CLASS_NAME}>
                          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            {t("stats.visits")}
                          </p>
                          <p className="mt-2 text-4xl font-black tracking-tight text-foreground">
                            {card.trip.visitCount}
                          </p>
                        </div>
                        <div className={METRIC_TILE_CLASS_NAME}>
                          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            {t("stats.images")}
                          </p>
                          <p className="mt-2 text-4xl font-black tracking-tight text-foreground">
                            {card.trip.imageCount}
                          </p>
                        </div>

                        <div className={cn(METRIC_TILE_CLASS_NAME, "sm:col-span-2")}>
                          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            {t("story.tripLabel")}
                          </p>
                          <Link
                            href={appRoutes.trip(card.trip.slug)}
                            className="mt-2 inline-flex text-2xl font-semibold text-foreground underline decoration-input underline-offset-4 transition-colors hover:text-foreground"
                          >
                            {card.trip.name}
                          </Link>
                          {card.trip.dateRange !== null && (
                            <p className="mt-2 text-sm text-muted-foreground">
                              {formatFinnishDateRange(
                                card.trip.dateRange.start,
                                card.trip.dateRange.end,
                              )}
                            </p>
                          )}
                        </div>
                      </div>

                      {tripHasPortraitFeaturedImage && card.featuredImage ? (
                        <StoryFeaturedImagePanel
                          active={isActive}
                          alt={card.featuredImage.alt ?? card.trip.name}
                          delayMs={300}
                          image={card.featuredImage}
                          landscapeImageClassName="h-80 object-cover"
                          portraitImageClassName="h-104 object-contain p-3"
                          sizes="(min-width: 1024px) 28rem, 100vw"
                          shouldAnimateEntry={shouldAnimateCardEntry}
                          wrapperClassName="lg:max-w-none"
                        />
                      ) : null}

                      {card.featuredImage && !tripHasPortraitFeaturedImage ? (
                        <StoryFeaturedImagePanel
                          active={isActive}
                          alt={card.featuredImage.alt ?? card.trip.name}
                          delayMs={300}
                          image={card.featuredImage}
                          landscapeImageClassName="h-80 object-cover"
                          portraitImageClassName="h-112 object-contain p-3"
                          sizes="(min-width: 1024px) 28rem, 100vw"
                          shouldAnimateEntry={shouldAnimateCardEntry}
                        />
                      ) : null}
                    </div>
                  </>
                )}

                {card.kind === "new-parks" && (
                  <>
                    <div
                      className={getRevealClassName(shouldAnimateCardEntry)}
                      style={getRevealStyle(shouldAnimateCardEntry, 0)}
                    >
                      <ReviewStorySectionHeader
                        badge={t("story.newParksTitle")}
                        icon={<Trees className="h-5 w-5" aria-hidden="true" />}
                        title={
                          <h3 className="text-3xl font-black tracking-tight text-foreground sm:text-5xl">
                            {t("story.newParksHeading", { count: card.parks.length })}
                          </h3>
                        }
                        caption={t("story.newParksCaption")}
                      />
                    </div>

                    <div className={getReviewStoryParkGridClassName(card.parks.length)}>
                      {card.parks.map((parkMoment, parkIndex) => (
                        <ReviewStoryPlaceCard
                          key={parkMoment.park.slug}
                          className={cn(
                            "row-span-4 grid grid-rows-subgrid gap-0 overflow-hidden rounded-card border border-border bg-control shadow-[0_24px_56px_rgba(var(--shadow-rgb),0.2)]",
                            getMediaRevealClassName(shouldAnimateCardEntry),
                          )}
                          contentClassName="row-span-3 grid grid-rows-subgrid items-start gap-3 space-y-0"
                          style={{
                            ...getRevealStyle(shouldAnimateCardEntry, 180 + parkIndex * 90),
                            // Layout containment prevents sharing subgrid rows across cards.
                            contentVisibility: "visible",
                          }}
                          href={appRoutes.park(parkMoment.park.slug)}
                          image={
                            <div>
                              {parkMoment.featuredImage ? (
                                <StoryFeaturedImagePanel
                                  active={isActive}
                                  alt={
                                    parkMoment.featuredImage.alt ??
                                    `${parkMoment.park.name}, ${formatVisitDate(parkMoment.visitedOn)}`
                                  }
                                  delayMs={180 + parkIndex * 90}
                                  image={parkMoment.featuredImage}
                                  landscapeImageClassName="h-72 object-cover"
                                  portraitImageClassName="h-72 object-contain p-3"
                                  resolution="thumb"
                                  sizes="(min-width: 1280px) 20rem, (min-width: 768px) 24rem, 100vw"
                                  shouldAnimateEntry={shouldAnimateCardEntry}
                                  wrapperClassName="max-w-none rounded-none border-0 bg-transparent shadow-none"
                                />
                              ) : null}
                            </div>
                          }
                          name={parkMoment.park.name}
                          dateText={formatVisitDate(parkMoment.visitedOn)}
                          extraContent={
                            <>
                              <VisitAreaNames
                                visit={parkMoment}
                                label={t("story.areasLabel")}
                                className="block text-sm text-muted-foreground"
                              />
                              <ReviewStoryTrails trails={getVisitTrails(parkMoment)} />
                            </>
                          }
                        />
                      ))}
                    </div>
                  </>
                )}

                {card.kind === "seasonal" && (
                  <>
                    <div
                      className={getRevealClassName(shouldAnimateCardEntry)}
                      style={getRevealStyle(shouldAnimateCardEntry, 0)}
                    >
                      <ReviewStorySectionHeader
                        badge={t("story.seasonalTitle")}
                        icon={<Trees className="h-5 w-5" aria-hidden="true" />}
                        title={
                          <h3 className="text-3xl font-black tracking-tight text-foreground sm:text-5xl">
                            {t("story.seasonalCaption")}
                          </h3>
                        }
                        caption={
                          card.strongestSeason
                            ? t("story.strongestSeasonValue", {
                                season: t(getSeasonLabelKey(card.strongestSeason)),
                              })
                            : t("story.notAvailable")
                        }
                      />
                    </div>

                    <div className="grid gap-3">
                      {(["spring", "summer", "autumn", "winter"] as YearReviewSeason[]).map(
                        (season, seasonIndex) => {
                          const value = card.visitsBySeason[season];
                          const seasonMeta = SEASON_CARD_META[season];
                          const widthPercent =
                            story.summary.visitCount > 0
                              ? Math.round((value / story.summary.visitCount) * 100)
                              : 0;

                          return (
                            <div
                              key={season}
                              className={cn(
                                METRIC_TILE_CLASS_NAME,
                                getRevealClassName(shouldAnimateCardEntry),
                              )}
                              style={getRevealStyle(shouldAnimateCardEntry, 150 + seasonIndex * 90)}
                            >
                              <div className="flex items-center justify-between gap-4">
                                <p className="flex items-center gap-2 font-semibold text-foreground">
                                  <span aria-hidden="true" className="text-base leading-none">
                                    {seasonMeta.emoji}
                                  </span>
                                  {t(getSeasonLabelKey(season))}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {`${value} ${t("stats.visitCount")} (${widthPercent}%)`}
                                </p>
                              </div>
                              <div className="mt-3 h-3 rounded-full bg-control">
                                <div
                                  className={cn(
                                    "h-3 rounded-full transition-[width] duration-700",
                                    seasonMeta.barClassName,
                                  )}
                                  style={{
                                    transitionDelay: shouldAnimateCardEntry
                                      ? `${240 + seasonIndex * 90}ms`
                                      : undefined,
                                    width: `${hasCardBeenSeen ? widthPercent : 0}%`,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        },
                      )}
                    </div>
                  </>
                )}

                {card.kind === "summary" && (
                  <>
                    <div
                      className={getRevealClassName(shouldAnimateCardEntry)}
                      style={getRevealStyle(shouldAnimateCardEntry, 0)}
                    >
                      <ReviewStorySectionHeader
                        badge={t("story.summaryTitle")}
                        icon={<Trophy className="h-5 w-5" aria-hidden="true" />}
                        title={
                          <h3 className="text-3xl font-black tracking-tight text-foreground sm:text-5xl">
                            {story.year}
                          </h3>
                        }
                        caption={t("story.summaryCaption")}
                      />
                    </div>

                    <div
                      className={cn(
                        "grid gap-3 sm:grid-cols-2 xl:grid-cols-5",
                        getRevealClassName(shouldAnimateCardEntry),
                      )}
                      style={getRevealStyle(shouldAnimateCardEntry, 180)}
                    >
                      {getSummaryHighlights(story).map((item) => (
                        <div key={item.labelKey} className={METRIC_TILE_CLASS_NAME}>
                          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            {t(item.labelKey)}
                          </p>
                          <p className="mt-2 text-2xl font-black tracking-tight text-foreground">
                            {item.value ?? t("story.notAvailable")}
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <ReviewStoryFooter
        browseAppLabel={t("story.browseApp")}
        footer={t("story.footer")}
        footerHint={t("story.footerHint")}
        footerIcon={
          <Route className="mr-2 inline h-4 w-4 align-text-bottom text-link" aria-hidden="true" />
        }
        mode={mode}
        siteTitle={layoutT("siteTitle")}
      />
    </div>
  );
};

export { YearReviewStory };
