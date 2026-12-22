"use client";

import {
  ArrowUpRight,
  CalendarDays,
  Camera,
  Compass,
  Flag,
  Footprints,
  type LucideIcon,
  Magnet,
  MapPinned,
  Route,
  Sparkles,
  Sunrise,
  Sunset,
  TentTree,
  Trees,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { PUBLIC_PANEL_CLASS_NAME } from "@/components/layout/public-page-styles";
import {
  getMediaRevealClassName,
  getRevealClassName,
  getRevealStyle,
  getReviewStoryParkGridClassName,
  ReviewStoryFooter,
  ReviewStoryPlaceCard,
  ReviewStorySectionHeader,
  ReviewStoryTrails,
  useReviewStoryEntryAnimation,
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
import { getVisitSeason, SEASON_EMOJIS } from "@/lib/seasons";
import type {
  YearReviewCard,
  YearReviewMostVisitedPark,
  YearReviewProfileCard,
  YearReviewSeason,
  YearReviewStory as YearReviewStoryData,
  YearReviewStoryImage,
} from "@/lib/year-review";
import { getYearReviewSteps, type YearReviewStep } from "@/lib/year-review";
import { Lakeshore } from "./lakeshore";
import { SeasonMagnet } from "./season-magnet";
import { VisitMap } from "./visit-map";

interface YearReviewStoryProps {
  headingLevel?: 1 | 2;
  mode: "preview" | "public";
  publishedAt?: string | null;
  story: YearReviewStoryData;
}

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

const seasonBars = {
  spring: "bg-emerald-700 dark:bg-emerald-300",
  summer: "bg-yellow-700 dark:bg-amber-300",
  autumn: "bg-orange-800 dark:bg-orange-400",
  winter: "bg-sky-700 dark:bg-sky-300",
} satisfies Record<YearReviewSeason, string>;

const findProfileCard = (story: YearReviewStoryData): YearReviewProfileCard | null =>
  story.cards.find((card): card is YearReviewProfileCard => card.kind === "profile") ?? null;

const REPEAT_SPOTLIGHT_MIN_VISITS = 3;

const getSummaryHighlights = (story: YearReviewStoryData) => [
  {
    labelKey: "stats.trips",
    icon: Route,
    value: story.summary.tripCount ?? null,
  },
  {
    labelKey: "stats.visits",
    icon: Footprints,
    value: story.summary.visitCount,
  },
  {
    labelKey: "stats.newParks",
    icon: Trees,
    value: story.summary.newParkCount,
  },
  {
    labelKey: "stats.images",
    icon: Camera,
    value: story.summary.imageCount,
  },
  {
    labelKey: "stats.activeMonths",
    icon: CalendarDays,
    value: story.summary.activeMonthCount,
  },
];

const Highlights = ({ story, intro = false }: { story: YearReviewStoryData; intro?: boolean }) => {
  const t = useTranslations("yearReview");
  const items = getSummaryHighlights(story);
  return (
    <div
      className={cn("grid gap-x-3 gap-y-5", intro ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-5")}
    >
      {items
        .filter(
          (item) =>
            !intro || (item.labelKey !== "stats.visits" && item.labelKey !== "stats.activeMonths"),
        )
        .map(({ labelKey, value, icon: Icon }) => (
          <div
            key={labelKey}
            className={cn(
              "row-span-2 grid grid-rows-subgrid gap-1 text-center",
              !intro && "last:col-span-2 sm:last:col-span-1",
            )}
          >
            <p className="flex flex-col items-center gap-2 text-sm font-medium text-muted-foreground [overflow-wrap:anywhere]">
              <Icon
                aria-hidden="true"
                className="size-10 rounded-full bg-primary/10 p-2 text-primary sm:size-12 sm:p-2.5"
              />
              {t(labelKey)}
            </p>
            <p
              className={cn(
                "font-black tracking-tight",
                value !== null ? "text-3xl sm:text-4xl" : "text-sm",
              )}
            >
              {value ?? t("story.notAvailable")}
            </p>
          </div>
        ))}
    </div>
  );
};

const FeatureStat = ({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
}) => (
  <div className="grid grid-cols-[auto_1fr] items-center gap-x-3">
    <Icon
      aria-hidden="true"
      className="row-span-2 size-12 rounded-full bg-primary/10 p-3 text-primary"
    />
    <p className="text-sm font-medium text-muted-foreground">{label}</p>
    <p className="text-4xl font-black tracking-tight">{value}</p>
  </div>
);

const TrailLandscape = ({ scene }: { scene: "first-visit" | "last-visit" | "trip" }) => {
  const evening = scene === "last-visit";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 540 110"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-x-0 bottom-0 h-24 w-full sm:h-28"
    >
      <circle cx="374" cy="50" r="31" fill={evening ? "#f49a77" : "#ffd278"} />
      <path fill={evening ? "#987b99" : "#80b9ac"} d="M0 25Q70 7 162 44T350 50T540 26V110H0Z" />
      <path fill={evening ? "#53567a" : "#438781"} d="M0 35Q95 76 189 52T371 63T540 44V110H0Z" />
      <path
        fill={evening ? "#293954" : "#1d5b55"}
        d="M0 55Q75 40 170 76Q270 99 366 77T540 51V110H0Z"
      />
      <path
        fill="#ffe1a3"
        d="M183 110Q201 91 290 87T312 63Q300 58 338 53Q311 58 326 63Q407 86 301 94Q251 98 246 110Z"
      />
      <g className={evening ? "text-slate-900" : "text-teal-950"} fill="currentColor">
        <path d="M0 70L170 110H0ZM540 60L363 110H540Z" />
        <path
          d="M66 91L82 64H73L88 40H81L95 10L109 40H102L117 64H108L124 100Z
               M108 98L121 80H114L126 62H120L134 33L148 62H142L154 80H147L160 108Z
               M390 103L401 84H395L408 63H402L416 37L430 63H424L437 84H431L442 89Z
               M423 95L438 61H429L444 38H437L451 6L465 38H458L473 61H464L479 79Z"
        />
        {scene === "trip" && (
          <g transform="translate(270 11)">
            <path stroke="currentColor" strokeWidth="4" strokeLinecap="round" d="M0 0V52" />
            <path fill="#fcb553" d="M2 0L42 11L2 22Z" />
          </g>
        )}
      </g>
    </svg>
  );
};

const StoryEmblem = ({ icon: Icon }: { icon: LucideIcon }) => (
  <div
    aria-hidden="true"
    className="relative grid h-full min-h-52 place-items-center overflow-hidden bg-primary/5 text-primary"
  >
    <div className="absolute size-72 rounded-full border border-primary/15 shadow-[0_0_0_30px_var(--color-primary)] opacity-10" />
    <div className="grid size-44 -rotate-6 place-items-center rounded-full border-2 border-dashed border-primary/50 outline-4 outline-offset-4 outline-primary/20">
      <Icon className="size-24" strokeWidth={1.2} />
    </div>
  </div>
);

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

const getCardKey = (card: YearReviewStep) => {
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
    case "visit-map":
      return "visit-map";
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
  delayMs: number;
  image: YearReviewStoryImage;
  resolution?: "full" | "thumb";
  sizes: string;
  shouldAnimateEntry: boolean;
  wrapperClassName: string;
}

const StoryFeaturedImagePanel = ({
  active,
  alt,
  delayMs,
  image,
  resolution = "full",
  sizes,
  shouldAnimateEntry,
  wrapperClassName,
}: StoryFeaturedImagePanelProps) => {
  const dimensions =
    resolution === "thumb" ? getStoryThumbDimensions(image) : getStoryImageDimensions(image);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border border-border bg-control shadow-[0_24px_56px_rgba(var(--shadow-rgb),0.24)]",
        getMediaRevealClassName(shouldAnimateEntry),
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
          "h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-1000 motion-safe:ease-out",
          active ? "motion-safe:scale-100" : "motion-safe:scale-105",
        )}
      />
    </div>
  );
};

const YearReviewStory = ({ headingLevel = 2, mode, story }: YearReviewStoryProps) => {
  const t = useTranslations("yearReview");
  const reviewT = useTranslations("reviewStory");
  const formatAreaLabel = (count: number) => reviewT("areasLabel", { count });
  const layoutT = useTranslations("layout");
  const cards = getYearReviewSteps(story);
  const cardKeys = cards.map((card) => getCardKey(card));
  const firstCardKey = cardKeys[0] ?? null;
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
  const getCardEntryState = useReviewStoryEntryAnimation(firstCardKey, currentVisibleCardKey);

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
            {cardKeys.map((cardKey, index) => (
              <button
                key={cardKey}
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
          const entryState = getCardEntryState(cardKey);
          const shouldAnimateCardEntry = entryState === "entry";
          const hasCardBeenSeen = entryState !== "upcoming";
          const hasLakeshore =
            card.kind === "intro" || card.kind === "summary" || card.kind === "empty";
          const milestoneAreaCount =
            card.kind === "milestone" ? getVisitAreas(card.visit).length : 0;
          const isFeature =
            card.kind === "milestone" ||
            card.kind === "trip-highlight" ||
            card.kind === "photo-highlight";
          const portrait =
            isFeature && card.featuredImage !== null && isPortraitStoryImage(card.featuredImage);
          const photoLeft =
            card.kind === "photo-highlight" ||
            (card.kind === "milestone" && card.milestone === "first-visit");

          return (
            <section
              key={cardKey}
              ref={(element) => {
                sectionRefs.current[index] = element;
              }}
              data-card-index={index}
              data-testid={`year-review-story-card-${index}`}
              data-story-entry-state={entryState}
              aria-label={t("story.progress", { current: index + 1, total: cards.length })}
              className={cn(
                CARD_CONTAINER_CLASS_NAME,
                "theme-memory text-foreground",
                (card.kind === "visit-map" || isFeature) && "p-0 sm:p-0",
              )}
            >
              {card.kind !== "visit-map" && (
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
              )}

              {hasLakeshore === true && <Lakeshore evening={card.kind === "summary"} />}
              <div
                className={
                  card.kind === "visit-map" || isFeature
                    ? "relative"
                    : cn(
                        CARD_INNER_GRID_CLASS_NAME,
                        hasLakeshore && "justify-center pb-40 sm:pb-52",
                      )
                }
              >
                {card.kind === "empty" && (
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
                        "grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center",
                        getRevealClassName(shouldAnimateCardEntry),
                      )}
                      style={getRevealStyle(shouldAnimateCardEntry, 160)}
                    >
                      <div>
                        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                          {t("story.primaryStatLabel")}
                        </p>
                        <div className="mt-3 flex flex-wrap items-end gap-3">
                          <p className="text-7xl font-black tracking-[-0.04em] text-foreground sm:text-8xl">
                            {card.primaryStat.value}
                          </p>
                          <p className="pb-2 text-sm font-semibold uppercase tracking-[0.22em] text-muted-foreground sm:text-base">
                            {t("story.visitCountLabel", { count: card.primaryStat.value })}
                          </p>
                        </div>
                      </div>

                      <Highlights story={story} intro />
                    </div>
                  </>
                )}

                {isFeature === true && (
                  <div
                    className={cn(
                      "grid lg:min-h-128 [overflow-wrap:anywhere]",
                      photoLeft ? "lg:grid-cols-[46%_54%]" : "lg:grid-cols-[54%_46%]",
                    )}
                    data-story-layout={
                      portrait
                        ? card.kind !== "trip-highlight"
                          ? "portrait-split"
                          : "portrait-media-right"
                        : undefined
                    }
                  >
                    <div
                      className={cn(
                        "relative min-w-0",
                        !photoLeft && "lg:order-last",
                        card.kind === "photo-highlight" &&
                          "bg-slate-950 px-2 py-6 before:absolute before:inset-x-2 before:top-2 before:h-2 before:bg-[repeating-linear-gradient(to_right,#d0ddd7_0_10px,transparent_10px_20px)] after:absolute after:inset-x-2 after:bottom-2 after:h-2 after:bg-[repeating-linear-gradient(to_right,#d0ddd7_0_10px,transparent_10px_20px)]",
                      )}
                    >
                      {card.featuredImage ? (
                        <StoryFeaturedImagePanel
                          active={isActive}
                          alt={
                            card.kind === "photo-highlight"
                              ? getPhotoHighlightImageAlt(card, t("story.photoHeading"))
                              : (card.featuredImage.alt ??
                                (card.kind === "milestone"
                                  ? `${card.visit.park.name}, ${formatVisitDate(card.visit.visitedOn)}`
                                  : card.trip.name))
                          }
                          delayMs={0}
                          image={card.featuredImage}
                          sizes="(min-width: 1024px) 32rem, 100vw"
                          shouldAnimateEntry={shouldAnimateCardEntry}
                          wrapperClassName={cn(
                            "rounded-none border-0 shadow-none lg:absolute lg:inset-0 lg:h-auto",
                            portrait ? "h-80 sm:h-112" : "h-60 sm:h-96",
                            card.kind === "photo-highlight" && "lg:inset-x-2 lg:inset-y-6",
                          )}
                        />
                      ) : (
                        <StoryEmblem
                          icon={
                            card.kind === "milestone"
                              ? TentTree
                              : card.kind === "photo-highlight"
                                ? Camera
                                : Route
                          }
                        />
                      )}
                    </div>
                    <div
                      className={cn(
                        "relative flex min-w-0 flex-col justify-center gap-6 p-6 sm:p-10",
                        card.kind !== "photo-highlight" && "pb-28 sm:pb-32",
                        getRevealClassName(shouldAnimateCardEntry),
                      )}
                      style={getRevealStyle(shouldAnimateCardEntry, 160)}
                    >
                      {card.kind === "milestone" && (
                        <>
                          <ReviewStorySectionHeader
                            badge={
                              card.milestone === "first-visit"
                                ? t("story.firstVisitTitle")
                                : t("story.lastVisitTitle")
                            }
                            icon={
                              card.milestone === "first-visit" ? (
                                <Sunrise aria-hidden="true" />
                              ) : (
                                <Sunset aria-hidden="true" />
                              )
                            }
                            title={<h3>{card.visit.park.name}</h3>}
                            caption={
                              <time dateTime={card.visit.visitedOn}>
                                {formatVisitDate(card.visit.visitedOn)}
                              </time>
                            }
                          />
                          <div className="grid gap-4 border-l-2 border-dashed border-primary/30 pl-5">
                            {milestoneAreaCount > 0 && (
                              <div>
                                <p className="text-sm text-muted-foreground">
                                  {formatAreaLabel(milestoneAreaCount)}
                                </p>
                                <VisitAreaNames
                                  visit={card.visit}
                                  className="block text-foreground"
                                  primaryClassName="text-xl font-semibold"
                                />
                              </div>
                            )}
                            <ReviewStoryTrails
                              trails={getVisitTrails(card.visit)}
                              className="[&>p:first-child]:text-sm [&>p:first-child]:normal-case [&>p:first-child]:tracking-normal [&>p:last-child]:mt-0"
                              variant="tile"
                            />
                            {card.visit.trip !== null && (
                              <div>
                                <p className="text-sm text-muted-foreground">
                                  {t("story.tripLabel")}
                                </p>
                                <Link
                                  href={appRoutes.trip(card.visit.trip.slug)}
                                  className="text-xl font-semibold underline underline-offset-4"
                                >
                                  {card.visit.trip.name}
                                </Link>
                              </div>
                            )}
                            <FeatureStat
                              icon={Camera}
                              label={t("stats.images")}
                              value={card.visit.imageCount}
                            />
                          </div>
                        </>
                      )}
                      {card.kind === "photo-highlight" && (
                        <>
                          <ReviewStorySectionHeader
                            badge={t("story.photoTitle")}
                            icon={<Camera aria-hidden="true" />}
                            title={
                              <h3>{t("story.photoCaption", { count: card.totalImageCount })}</h3>
                            }
                          />
                          {card.visit ? (
                            <div className="space-y-3 border-t border-border pt-5">
                              <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
                                {t("story.photoVisitTitle")}
                              </p>
                              <Link
                                href={appRoutes.park(card.visit.park.slug)}
                                className="block text-2xl font-bold tracking-tight hover:underline"
                              >
                                {card.visit.park.name}
                              </Link>
                              <time
                                className="block text-sm text-muted-foreground"
                                dateTime={card.visit.visitedOn}
                              >
                                {formatVisitDate(card.visit.visitedOn)}
                              </time>
                              <FeatureStat
                                icon={Camera}
                                label={t("story.photoVisitCount")}
                                value={card.visit.imageCount}
                              />
                              <VisitAreaNames
                                visit={card.visit}
                                label={formatAreaLabel}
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
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              {t("story.notAvailable")}
                            </p>
                          )}
                        </>
                      )}
                      {card.kind === "trip-highlight" && (
                        <>
                          <ReviewStorySectionHeader
                            badge={t("story.tripHighlightTitle")}
                            icon={<Flag aria-hidden="true" />}
                            title={
                              <h3>
                                <Link
                                  href={appRoutes.trip(card.trip.slug)}
                                  className="hover:underline underline-offset-4"
                                >
                                  {card.trip.name}{" "}
                                  <ArrowUpRight
                                    aria-hidden="true"
                                    className="inline size-7 text-link"
                                  />
                                </Link>
                              </h3>
                            }
                            caption={t("story.tripHighlightCaption")}
                          />
                          {card.trip.dateRange !== null && (
                            <p className="flex items-center gap-3 font-semibold">
                              <CalendarDays aria-hidden="true" className="size-5 text-primary" />
                              {formatFinnishDateRange(
                                card.trip.dateRange.start,
                                card.trip.dateRange.end,
                              )}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-x-8 gap-y-4 border-t border-border pt-5">
                            <FeatureStat
                              icon={Footprints}
                              label={t("stats.visits")}
                              value={card.trip.visitCount}
                            />
                            <FeatureStat
                              icon={Camera}
                              label={t("stats.images")}
                              value={card.trip.imageCount}
                            />
                          </div>
                        </>
                      )}
                      {card.kind !== "photo-highlight" && (
                        <TrailLandscape
                          scene={card.kind === "milestone" ? card.milestone : "trip"}
                        />
                      )}
                    </div>
                  </div>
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
                        "grid flex-1 items-center gap-8 lg:grid-cols-2",
                        getRevealClassName(shouldAnimateCardEntry),
                      )}
                      style={getRevealStyle(shouldAnimateCardEntry, 180)}
                    >
                      <figure
                        aria-label={t("stats.parks")}
                        className="flex flex-wrap items-center justify-center gap-6"
                      >
                        <div className="relative grid size-48 place-content-center text-center xl:size-60">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 100 100"
                            className="absolute inset-0 size-full -rotate-90 fill-none stroke-10"
                          >
                            <circle
                              cx="50"
                              cy="50"
                              r="44"
                              className="stroke-amber-700 dark:stroke-amber-300"
                            />
                            <circle
                              cx="50"
                              cy="50"
                              r="44"
                              pathLength="100"
                              strokeDasharray={`${(100 * story.summary.newParkCount) / Math.max(1, story.summary.distinctParkCount)} 100`}
                              className="stroke-primary"
                            />
                          </svg>
                          <p className="text-sm">{t("stats.parks")}</p>
                          <p className="text-6xl font-black">{story.summary.distinctParkCount}</p>
                        </div>
                        <figcaption className="grid grid-cols-2 gap-4 sm:grid-cols-1">
                          <div>
                            <p className="text-sm before:mr-2 before:inline-block before:size-3 before:rounded-full before:bg-primary">
                              {t("stats.newParks")}
                            </p>
                            <p className="text-3xl font-bold">{story.summary.newParkCount}</p>
                          </div>
                          <div>
                            <p className="text-sm before:mr-2 before:inline-block before:size-3 before:rounded-full before:bg-amber-700 dark:before:bg-amber-300">
                              {t("stats.revisitedParks")}
                            </p>
                            <p className="text-3xl font-bold">{story.summary.revisitedParkCount}</p>
                          </div>
                        </figcaption>
                      </figure>
                      <div className="min-w-0 space-y-5">
                        <div>
                          <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                            <MapPinned aria-hidden="true" className="size-5" />
                            {repeatSpotlight ? t("story.returnedPlace") : t("story.topType")}
                          </p>
                          <p className="mt-2 text-3xl font-black tracking-tight text-foreground [overflow-wrap:anywhere]">
                            {repeatSpotlight?.name ?? card.topTypeLabel ?? t("story.notAvailable")}
                          </p>
                          {repeatSpotlight && (
                            <p className="mt-2 text-sm text-muted-foreground">
                              {repeatSpotlight.visitCount}{" "}
                              {t("story.visitCountLabel", { count: repeatSpotlight.visitCount })}
                            </p>
                          )}
                        </div>
                        <div className="border-t border-border pt-5">
                          <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                            <CalendarDays aria-hidden="true" className="size-5" />
                            {t("story.busiestRhythm")}
                          </p>
                          <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3">
                            <div>
                              <dt className="text-sm text-muted-foreground">
                                {t("story.busiestMonth")}
                              </dt>
                              <dd className="text-xl font-bold">
                                {card.busiestMonth === null
                                  ? t("story.notAvailable")
                                  : formatMonth(card.busiestMonth)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-sm text-muted-foreground">
                                {t("story.busiestWeekday")}
                              </dt>
                              <dd className="text-xl font-bold">
                                {card.busiestWeekday === null
                                  ? t("story.notAvailable")
                                  : formatWeekday(card.busiestWeekday)}
                              </dd>
                            </div>
                          </dl>
                        </div>
                      </div>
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
                        icon={<Magnet className="h-5 w-5" aria-hidden="true" />}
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
                            "row-span-4 grid grid-rows-subgrid gap-0 overflow-visible rounded-none border-0 bg-transparent shadow-none",
                            getMediaRevealClassName(shouldAnimateCardEntry),
                          )}
                          contentClassName="row-span-3 grid grid-rows-subgrid items-start gap-2 space-y-0 px-1 pb-4 pt-5"
                          linkClassName="font-bold tracking-tight decoration-primary/30 hover:decoration-current wrap-anywhere"
                          style={{
                            ...getRevealStyle(shouldAnimateCardEntry, 180 + parkIndex * 90),
                            // Layout containment prevents sharing subgrid rows across cards.
                            contentVisibility: "visible",
                          }}
                          href={appRoutes.park(parkMoment.park.slug)}
                          image={
                            <div className="relative">
                              {parkMoment.featuredImage ? (
                                <StoryFeaturedImagePanel
                                  active={isActive}
                                  alt={
                                    parkMoment.featuredImage.alt ??
                                    `${parkMoment.park.name}, ${formatVisitDate(parkMoment.visitedOn)}`
                                  }
                                  delayMs={180 + parkIndex * 90}
                                  image={parkMoment.featuredImage}
                                  resolution="thumb"
                                  sizes="(min-width: 1280px) 20rem, (min-width: 768px) 24rem, 100vw"
                                  shouldAnimateEntry={shouldAnimateCardEntry}
                                  wrapperClassName="h-60 rounded-2xl border-0 shadow-sm"
                                />
                              ) : (
                                <div className="h-60 overflow-hidden rounded-2xl">
                                  <StoryEmblem icon={Trees} />
                                </div>
                              )}
                              <SeasonMagnet
                                season={getVisitSeason(parkMoment.visitedOn)}
                                className="absolute -bottom-3 right-3 size-16 drop-shadow-md"
                              />
                            </div>
                          }
                          name={parkMoment.park.name}
                          dateText={formatVisitDate(parkMoment.visitedOn)}
                          extraContent={
                            <div className="grid gap-1 empty:hidden">
                              <VisitAreaNames
                                visit={parkMoment}
                                label={formatAreaLabel}
                                className="block text-sm text-muted-foreground"
                              />
                              <ReviewStoryTrails trails={getVisitTrails(parkMoment)} />
                            </div>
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
                      />
                    </div>
                    <div className="grid flex-1 items-center gap-8 md:grid-cols-[1fr_2fr]">
                      <div
                        className={cn(
                          "flex items-center justify-center gap-4 md:flex-col md:text-center",
                          getRevealClassName(shouldAnimateCardEntry),
                        )}
                        style={getRevealStyle(shouldAnimateCardEntry, 120)}
                      >
                        {card.strongestSeason !== null && (
                          <SeasonMagnet
                            season={card.strongestSeason}
                            className="size-24 shrink-0 drop-shadow-lg md:size-44 lg:size-52"
                          />
                        )}
                        <dl>
                          <dt className="text-sm font-medium text-muted-foreground">
                            {t("story.strongestSeasonLabel")}
                          </dt>
                          <dd className="text-3xl font-black tracking-tight">
                            {card.strongestSeason
                              ? t(getSeasonLabelKey(card.strongestSeason))
                              : t("story.notAvailable")}
                          </dd>
                        </dl>
                      </div>
                      <ul aria-label={t("story.seasonalCaption")} className="grid gap-6">
                        {(["spring", "summer", "autumn", "winter"] as const).map(
                          (season, seasonIndex) => {
                            const value = card.visitsBySeason[season];
                            const percent =
                              story.summary.visitCount > 0
                                ? (value / story.summary.visitCount) * 100
                                : 0;
                            return (
                              <li
                                key={season}
                                className={getRevealClassName(shouldAnimateCardEntry)}
                                style={getRevealStyle(
                                  shouldAnimateCardEntry,
                                  150 + seasonIndex * 90,
                                )}
                              >
                                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                                  <p className="flex items-center gap-2 text-lg font-bold">
                                    <span aria-hidden="true" className="text-xl leading-none">
                                      {SEASON_EMOJIS[season]}
                                    </span>
                                    {t(getSeasonLabelKey(season))}
                                  </p>
                                  <p className="text-sm tabular-nums text-muted-foreground">
                                    <strong className="text-xl font-black text-foreground">
                                      {value}
                                    </strong>{" "}
                                    {t("story.visitCountLabel", { count: value })} (
                                    {Math.round(percent)}%)
                                  </p>
                                </div>
                                <div
                                  aria-hidden="true"
                                  className="mt-2 h-3 rounded-full bg-foreground/10"
                                >
                                  <div
                                    className={cn(
                                      "h-full origin-left rounded-full motion-safe:transition-transform motion-safe:duration-700",
                                      !hasCardBeenSeen && "motion-safe:scale-x-0",
                                      seasonBars[season],
                                    )}
                                    style={{
                                      transitionDelay: shouldAnimateCardEntry
                                        ? `${240 + seasonIndex * 90}ms`
                                        : undefined,
                                      width: `${percent}%`,
                                    }}
                                  />
                                </div>
                              </li>
                            );
                          },
                        )}
                      </ul>
                    </div>
                  </>
                )}

                {card.kind === "visit-map" && <VisitMap map={card.map} year={story.year} />}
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
                      className={getRevealClassName(shouldAnimateCardEntry)}
                      style={getRevealStyle(shouldAnimateCardEntry, 180)}
                    >
                      <Highlights story={story} />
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
