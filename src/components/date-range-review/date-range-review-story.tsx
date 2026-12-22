"use client";

import {
  CalendarDays,
  Camera,
  Footprints,
  Magnet,
  MapPin,
  MapPinned,
  Mountain,
  RotateCcw,
  Route,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { PUBLIC_PANEL_CLASS_NAME } from "@/components/layout/public-page-styles";
import { ParkTypeBadge } from "@/components/park/park-type-badge";
import { Lakeshore } from "@/components/story/lakeshore";
import { PhotoVisit, TripDetails } from "@/components/story/review-story-details";
import {
  CARD_CONTAINER_CLASS_NAME,
  CARD_INNER_GRID_CLASS_NAME,
  GalleryPhoto,
  HighlightStat,
  STORY_EYEBROW_BADGE_CLASS_NAME,
  StoryFeature,
} from "@/components/story/review-story-presentation";
import {
  getRevealClassName,
  getRevealStyle,
  getReviewStoryParkGridClassName,
  ReviewStoryFooter,
  ReviewStoryPlaceCard,
  ReviewStorySectionHeader,
  ReviewStoryTrails,
  useReviewStoryEntryAnimation,
} from "@/components/story/review-story-shared";
import { SeasonMagnet } from "@/components/story/season-magnet";
import { useStoryProgressNavigation } from "@/components/story/use-story-progress-navigation";
import { Button } from "@/components/ui/button";
import { PROGRESS_FILL_CLASS_NAME, PROGRESS_TRACK_CLASS_NAME } from "@/components/ui/theme-styles";
import { VisitAreaNames } from "@/components/visits/visit-target";
import { cn } from "@/lib/cn";
import type {
  DateRangeReviewCard,
  DateRangeReviewOverview,
  DateRangeReviewStory as DateRangeReviewStoryData,
  DateRangeReviewStoryVisit,
} from "@/lib/date-range-review";
import { formatFinnishDate, formatFinnishDateRange, formatFinnishLongDate } from "@/lib/fi-date";
import { getVisitTrails } from "@/lib/public-visits";
import { appRoutes } from "@/lib/routes";
import { getVisitSeason } from "@/lib/seasons";

interface DateRangeReviewStoryProps {
  headingLevel?: 1 | 2;
  mode: "preview" | "public";
  overview: DateRangeReviewOverview;
  publishedAt?: string | null;
  story: DateRangeReviewStoryData;
}

const getCardKey = (card: DateRangeReviewCard) => {
  switch (card.kind) {
    case "intro":
      return `intro-${card.name}-${card.dateRange.startDate}-${card.dateRange.endDate}`;
    case "photo-highlight":
      return `photo-${card.visit?.id ?? "none"}-${card.totalImageCount}`;
    case "new-parks":
      return `new-${card.parks.map((parkMoment) => parkMoment.park.slug).join("-")}`;
    case "revisited-parks":
      return `revisited-${card.parks
        .map((parkMoment) => `${parkMoment.park.slug}-${parkMoment.visitedOn}`)
        .join("-")}`;
    case "trip-summary":
      return `trip-${card.trip.id}`;
    case "other-visits":
      return `other-${card.visits
        .map((visit) => `${visit.park.slug}-${visit.visitedOn}`)
        .join("-")}`;
  }
};

const getSummaryItems = (
  summary: DateRangeReviewStoryData["summary"],
  t: (key: string, values?: Record<string, string | number>) => string,
) => [
  { icon: Mountain, label: t("stats.newNationalParks"), value: summary.newNationalParkCount },
  { icon: RotateCcw, label: t("stats.revisitedParks"), value: summary.revisitedParkCount },
  { icon: MapPinned, label: t("stats.parks"), value: summary.distinctParkCount },
  { icon: Camera, label: t("stats.images"), value: summary.imageCount },
];

const getTripSummaryBadge = (
  cards: DateRangeReviewCard[],
  currentIndex: number,
  t: (key: string, values?: Record<string, string | number>) => string,
) => {
  const tripCount = cards.filter((card) => card.kind === "trip-summary").length;

  if (tripCount <= 1) {
    return t("story.tripLabel");
  }

  const tripNumber = cards
    .slice(0, currentIndex + 1)
    .filter((card) => card.kind === "trip-summary").length;

  return `${tripNumber}. ${t("story.tripLabel")}`;
};

const DENSE_PARK_GRID_THRESHOLD = 7;
const DENSE_TRIP_VISIT_LIST_THRESHOLD = 8;

const getRevisitImageSizes = (count: number) =>
  count <= 2
    ? "(min-width: 1024px) 29rem, (min-width: 768px) 46vw, 100vw"
    : "(min-width: 1280px) 20rem, (min-width: 768px) 46vw, 100vw";

const ReviewVisitList = ({
  compact = false,
  title,
  visits,
}: {
  compact?: boolean;
  title: string;
  visits?: DateRangeReviewStoryVisit[];
}) => {
  const reviewT = useTranslations("reviewStory");
  const normalizedVisits = visits ?? [];

  if (normalizedVisits.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        {title}
      </p>
      <ul
        aria-label={title}
        className={cn("grid gap-x-8 wrap-anywhere", compact && "xl:grid-cols-2")}
      >
        {normalizedVisits.map((visit) => (
          <li
            key={`${visit.park.slug}-${visit.visitedOn}`}
            className={cn(
              "relative min-w-0 pl-9 before:absolute before:left-3 before:top-3 before:bottom-0 before:border-l before:border-primary/30 last:before:hidden",
              compact ? "pb-4 xl:nth-last-2:before:hidden" : "pb-5",
            )}
          >
            <MapPin
              aria-hidden="true"
              className="absolute left-0 top-0 size-6 rounded-full bg-control p-1 text-primary"
            />
            <div className="space-y-1">
              <Link
                href={appRoutes.park(visit.park.slug)}
                className={cn(
                  "font-semibold tracking-tight hover:underline",
                  compact ? "text-sm leading-5" : "text-base",
                )}
              >
                {visit.park.name}
              </Link>
              <div className="flex flex-wrap items-center gap-1.5">
                <ParkTypeBadge
                  className={cn(
                    "border-border bg-control text-foreground shadow-none",
                    compact ? "px-1.5 py-0.5 text-[0.6875rem]" : "px-2 py-0.5 text-xs",
                  )}
                  label={visit.park.typeLabel}
                />
                <span className={cn("text-muted-foreground", compact ? "text-xs" : "text-sm")}>
                  {formatFinnishDate(visit.visitedOn)}
                </span>
              </div>
              <VisitAreaNames
                visit={visit}
                label={(count) => reviewT("areasLabel", { count })}
                className="block text-sm text-muted-foreground"
              />
              <ReviewStoryTrails trails={getVisitTrails(visit)} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

const getScrollBehavior = () => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "auto" as const;
  }

  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
};

export const DateRangeReviewStory = ({
  headingLevel = 2,
  mode,
  overview,
  story,
}: DateRangeReviewStoryProps) => {
  const t = useTranslations("dateRangeReview");
  const reviewT = useTranslations("reviewStory");
  const formatAreaLabel = (count: number) => reviewT("areasLabel", { count });
  const layoutT = useTranslations("layout");
  const HeadingTag = headingLevel === 1 ? "h1" : "h2";
  const cards = story.cards;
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
    getScrollBehavior,
  });
  const currentVisibleCardKey = cardKeys[visibleIndex] ?? null;
  const getCardEntryState = useReviewStoryEntryAnimation(firstCardKey, currentVisibleCardKey);

  if (story.summary.visitCount === 0) {
    return (
      <div data-testid="date-range-review-story" className="space-y-5">
        <section className={cn(CARD_CONTAINER_CLASS_NAME, "theme-memory")}>
          <Lakeshore />
          <div
            className={cn(
              CARD_INNER_GRID_CLASS_NAME,
              "justify-center pb-40 sm:pb-52 wrap-anywhere",
            )}
          >
            <div className={`${STORY_EYEBROW_BADGE_CLASS_NAME} self-start`}>
              <Sparkles aria-hidden="true" className="size-4" />
              {t("eyebrow")}
            </div>
            <HeadingTag className="text-4xl font-black tracking-tight sm:text-6xl">
              {overview.name}
            </HeadingTag>
            <p className="text-muted-foreground">{t("story.emptyDescription")}</p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div
      ref={storyRef}
      data-testid="date-range-review-story"
      className={cn("space-y-5", mode === "public" && "pb-24 sm:pb-32")}
    >
      <div
        ref={navigationRef}
        className={cn(PUBLIC_PANEL_CLASS_NAME, "sticky z-20 px-4 py-4 sm:px-5")}
        style={{ top: "var(--page-sticky-nav-top, 0rem)" }}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="truncate text-sm text-muted-foreground sm:text-base">
              {t("story.progress", {
                current: activeIndex + 1,
                name: overview.name,
                total: cards.length,
              })}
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
          const cardKey = cardKeys[index];
          const entryState = getCardEntryState(cardKey);
          const shouldAnimateCardEntry = entryState === "entry";

          const isActive = index === activeIndex;
          const finalList = card.kind === "other-visits" && index === cards.length - 1;
          const isFeature = card.kind === "trip-summary" || card.kind === "photo-highlight";
          const denseGallery =
            (card.kind === "new-parks" || card.kind === "revisited-parks") &&
            card.parks.length >= DENSE_PARK_GRID_THRESHOLD;
          const singleRevisit = card.kind === "revisited-parks" && card.parks.length === 1;
          const denseTrip =
            card.kind === "trip-summary" &&
            (card.trip.visits?.length ?? 0) >= DENSE_TRIP_VISIT_LIST_THRESHOLD;
          return (
            <section
              key={cardKey}
              ref={(element) => {
                sectionRefs.current[index] = element;
              }}
              data-card-index={index}
              data-testid={`date-range-review-story-card-${index}`}
              data-story-entry-state={entryState}
              className={cn(
                CARD_CONTAINER_CLASS_NAME,
                "theme-memory wrap-anywhere",
                isFeature && "p-0 sm:p-0",
              )}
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

              {(card.kind === "intro" || finalList) && <Lakeshore evening={finalList} />}
              <div
                className={cn(
                  "relative",
                  !isFeature && "space-y-6",
                  (card.kind === "intro" || finalList) && "pb-40 sm:pb-52",
                )}
              >
                {card.kind === "intro" && (
                  <>
                    <div className={cn("space-y-4", getRevealClassName(shouldAnimateCardEntry))}>
                      <div className={STORY_EYEBROW_BADGE_CLASS_NAME}>
                        <Sparkles aria-hidden="true" className="size-4" />
                        {t("eyebrow")}
                      </div>
                      <HeadingTag className="text-4xl font-black tracking-tight sm:text-6xl">
                        {card.name}
                      </HeadingTag>
                      <p className="flex items-center gap-2 font-semibold text-muted-foreground">
                        <CalendarDays aria-hidden="true" className="size-5 text-primary" />
                        {formatFinnishDateRange(card.dateRange.startDate, card.dateRange.endDate)}
                      </p>
                    </div>
                    <div
                      className={cn(
                        "grid gap-8 lg:grid-cols-[2fr_3fr] lg:items-center",
                        getRevealClassName(shouldAnimateCardEntry),
                      )}
                      style={getRevealStyle(shouldAnimateCardEntry, 160)}
                    >
                      <div className="flex flex-wrap gap-x-10 gap-y-3">
                        {[
                          { count: card.primaryStat.value, label: "story.visitCountLabel" },
                          { count: card.tripCount, label: "story.tripCountLabel" },
                        ].map(({ count, label }) => (
                          <div key={label}>
                            <p className="text-6xl font-black tracking-tight sm:text-7xl">
                              {count}
                            </p>
                            <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
                              {t(label, { count })}
                            </p>
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4">
                        {getSummaryItems(story.summary, t).map((item) => (
                          <HighlightStat key={item.label} {...item} />
                        ))}
                      </div>
                    </div>
                  </>
                )}
                {isFeature === true && (
                  <div
                    data-testid={
                      card.kind === "trip-summary"
                        ? `date-range-review-trip-layout-${index}`
                        : undefined
                    }
                    data-layout={
                      card.kind === "trip-summary" ? (denseTrip ? "dense" : "default") : undefined
                    }
                  >
                    <StoryFeature
                      scene={card.kind === "trip-summary" ? "trip" : "photo"}
                      active={isActive}
                      shouldAnimateEntry={shouldAnimateCardEntry}
                      image={card.featuredImage}
                      alt={
                        card.featuredImage?.alt ??
                        (card.kind === "trip-summary"
                          ? card.trip.name
                          : card.visit
                            ? `${card.visit.park.name}, ${formatFinnishDate(card.visit.visitedOn)}`
                            : overview.name)
                      }
                    >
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
                            <PhotoVisit
                              visit={card.visit}
                              dateText={formatFinnishDate(card.visit.visitedOn)}
                              title={t("story.photoVisitTitle")}
                              countLabel={t("story.photoVisitCount")}
                              tripLabel={t("story.tripLabel")}
                            />
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              {t("story.photoFallback")}
                            </p>
                          )}
                        </>
                      )}
                      {card.kind === "trip-summary" && (
                        <TripDetails
                          trip={card.trip}
                          badge={getTripSummaryBadge(cards, index, t)}
                          visitLabel={t("story.tripSummaryVisits")}
                          imageLabel={t("story.tripSummaryImages")}
                        />
                      )}
                    </StoryFeature>
                    {card.kind === "trip-summary" && !!card.trip.visits?.length && (
                      <div
                        className={cn("p-6 sm:p-8", getRevealClassName(shouldAnimateCardEntry))}
                        style={getRevealStyle(shouldAnimateCardEntry, 260)}
                      >
                        <ReviewVisitList
                          compact={denseTrip}
                          title={t("story.tripSummaryVisitListTitle")}
                          visits={card.trip.visits}
                        />
                      </div>
                    )}
                  </div>
                )}
                {(card.kind === "new-parks" || card.kind === "revisited-parks") && (
                  <>
                    <div className={getRevealClassName(shouldAnimateCardEntry)}>
                      <ReviewStorySectionHeader
                        badge={
                          card.kind === "new-parks"
                            ? t("story.newParksTitle")
                            : t("story.revisitedParksBadge")
                        }
                        icon={
                          card.kind === "new-parks" ? (
                            <Magnet aria-hidden="true" />
                          ) : (
                            <RotateCcw aria-hidden="true" />
                          )
                        }
                        title={
                          <h3>
                            {card.kind === "new-parks"
                              ? t("story.newParksHeading", { count: card.parks.length })
                              : t("story.revisitedParksTitle")}
                          </h3>
                        }
                        caption={
                          card.kind === "new-parks"
                            ? t("story.newParksCaption")
                            : t("story.revisitedParksCaption")
                        }
                      />
                    </div>
                    <div
                      data-testid={`date-range-review-park-grid-${index}`}
                      data-layout={denseGallery ? "dense" : "default"}
                      className={
                        denseGallery
                          ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                          : getReviewStoryParkGridClassName(card.parks.length)
                      }
                    >
                      {card.parks.map((park, parkIndex) => {
                        const delayMs = 180 + parkIndex * 90;
                        const date = formatFinnishLongDate(park.visitedOn);
                        const returning = "previousVisitDate" in park;
                        return (
                          <ReviewStoryPlaceCard
                            key={`${park.park.slug}-${park.visitedOn}`}
                            href={appRoutes.park(park.park.slug)}
                            sideBySide={singleRevisit}
                            name={park.park.name}
                            dateText={date}
                            delayMs={delayMs}
                            shouldAnimateEntry={shouldAnimateCardEntry}
                            image={
                              <GalleryPhoto
                                active={isActive}
                                shouldAnimateEntry={shouldAnimateCardEntry}
                                delayMs={delayMs}
                                compact={denseGallery}
                                sideBySide={singleRevisit}
                                fullImageSizes={
                                  returning && !denseGallery
                                    ? getRevisitImageSizes(card.parks.length)
                                    : undefined
                                }
                                image={park.featuredImage}
                                alt={park.featuredImage?.alt ?? `${park.park.name}, ${date}`}
                              >
                                {!returning && (
                                  <SeasonMagnet
                                    season={getVisitSeason(park.visitedOn)}
                                    className="absolute -bottom-3 right-3 size-16 drop-shadow-md"
                                  />
                                )}
                              </GalleryPhoto>
                            }
                            extraContent={
                              <div className="grid gap-1 empty:hidden">
                                <VisitAreaNames
                                  visit={park}
                                  label={formatAreaLabel}
                                  className="block text-sm text-muted-foreground"
                                />
                                <ReviewStoryTrails trails={getVisitTrails(park)} />
                                {returning === true && (
                                  <p className="mt-1 border-t border-border pt-2 text-sm leading-6 text-muted-foreground">
                                    <span>
                                      {t("story.revisitedParkPreviousVisit", {
                                        date: formatFinnishLongDate(park.previousVisitDate),
                                      })}
                                    </span>{" "}
                                    ·{" "}
                                    <span>
                                      {t("story.revisitedParkTotalVisits", {
                                        count: park.revisitCount + 1,
                                      })}
                                    </span>
                                  </p>
                                )}
                              </div>
                            }
                          />
                        );
                      })}
                    </div>
                  </>
                )}
                {card.kind === "other-visits" && (
                  <>
                    <div className={getRevealClassName(shouldAnimateCardEntry)}>
                      <ReviewStorySectionHeader
                        badge={t("story.otherVisitsTitle")}
                        icon={<Footprints aria-hidden="true" />}
                        title={<h3>{t("story.otherVisitsHeading")}</h3>}
                        caption={t("story.otherVisitsCaption")}
                      />
                    </div>
                    <div
                      className={getRevealClassName(shouldAnimateCardEntry)}
                      style={getRevealStyle(shouldAnimateCardEntry, 180)}
                    >
                      <ReviewVisitList
                        title={t("story.otherVisitsListTitle")}
                        visits={card.visits}
                      />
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
