import { CalendarRange, Map as MapIcon, MapPin, Route, Scan } from "lucide-react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache, type ReactNode, Suspense } from "react";
import { AppBreadcrumbs } from "@/components/layout/app-breadcrumbs";
import { PublicMetaBadge } from "@/components/layout/public-meta-badge";
import {
  PUBLIC_EYEBROW_BADGE_CLASS_NAME,
  PUBLIC_HERO_BREADCRUMB_CLASS_NAME,
  PUBLIC_HERO_ICON_BUTTON_CLASS_NAME,
  PUBLIC_HERO_TITLE_CLASS_NAME,
} from "@/components/layout/public-page-styles";
import { DeferredMap } from "@/components/map/deferred-map";
import { LazyParkBoundaryMap } from "@/components/map/lazy-park-boundary-map";
import { StickySectionNavigation } from "@/components/navigation/sticky-section-navigation";
import { ParkAbout } from "@/components/park/park-about";
import {
  ParkAdminControlsProvider,
  ParkAdminSection,
  ParkEditLink,
} from "@/components/park/park-admin-controls";
import { ParkDetailError } from "@/components/park/park-detail-error";
import { ParkHero } from "@/components/park/park-hero";
import { ParkLocation } from "@/components/park/park-location";
import { ParkLocationBadge } from "@/components/park/park-location-badge";
import { ParkMaterialLinks } from "@/components/park/park-material-links";
import { ParkTrailNavigationProvider } from "@/components/park/park-trail-navigation";
import { ParkTypeBadge } from "@/components/park/park-type-badge";
import { ParkVisitHistory } from "@/components/park/park-visit-history";
import {
  LinkedParkSectionNavigation,
  LinkedParkVisitHistory,
  ParkVisitVisibilityProvider,
} from "@/components/park/park-visit-link";
import {
  ParkAboutVisibility,
  ParkLocationMaterials,
  ParkWeatherProvider,
} from "@/components/park/park-weather-state";
import { TripPlannerReturnLink } from "@/components/trip-planner/trip-planner-return-link";
import { AppImage } from "@/components/ui/app-image";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { apiAuthFetch } from "@/lib/api";
import { cn } from "@/lib/cn";
import { fetchPublicParkDetail, fetchPublicParkVisits } from "@/lib/frontend-summaries";
import { buildOptimizedShareImagePath, buildPageMetadata } from "@/lib/page-metadata";
import {
  formatParkAreaValue,
  getParkTypeDisplayName,
  type ParkDetail,
  type ParkVisits,
} from "@/lib/parks";
import { appRoutes, createPathWithSearchParams } from "@/lib/routes";

import { getVisitSeason, SEASONS } from "@/lib/seasons";

interface ParkDetailPageProps {
  params: Promise<{ slug: string }>;
  authenticated?: boolean;
}

const hasStatusCode = (error: unknown, statuses: number[]): error is Error & { status: number } =>
  error instanceof Error &&
  "status" in error &&
  typeof error.status === "number" &&
  statuses.includes(error.status);

const buildParkDetailPath = (slug: string, includeBoundary: boolean) =>
  `/api/parks/${slug}${includeBoundary ? "?includeBoundary=true" : ""}`;

const formatParkMetadataTitle = (slug: string) => slug.replace(/-/g, " ");

// Shared by generateMetadata and the page. Both call it with the same slug and
// always include the boundary. React cache deduplicates the read, including
// requests with the explicit timeout signal and authenticated fallbacks.
const fetchParkDetailForRequest = cache(
  async (
    slug: string,
    authenticated: boolean,
  ): Promise<{
    park: ParkDetail;
    usedAuthenticatedFallback: boolean;
  }> => {
    try {
      return {
        park: await fetchPublicParkDetail(slug, { includeBoundary: true }),
        usedAuthenticatedFallback: false,
      };
    } catch (error) {
      if (!hasStatusCode(error, [401, 404])) {
        throw error;
      }

      if (!authenticated) throw error;
      const park = await apiAuthFetch<ParkDetail>(buildParkDetailPath(slug, true), {
        cache: "no-store",
      });
      return { park, usedAuthenticatedFallback: true };
    }
  },
);

const ignoreReadFailure = (error: unknown) => {
  unstable_rethrow(error);
  if (!hasStatusCode(error, [401, 404])) throw error;
  return null;
};

export const buildParkMetadata = async ({ params, authenticated = false }: ParkDetailPageProps) => {
  const [{ slug }, t] = await Promise.all([params, getTranslations("metadata")]);
  const result = await fetchParkDetailForRequest(slug, authenticated).catch(ignoreReadFailure);
  const parkTitle = result?.park.name ?? formatParkMetadataTitle(slug);
  const shareDescription = t("parkDescription", { park: parkTitle });

  const metadata = buildPageMetadata(parkTitle, t("title"), {
    description: shareDescription,
    pagePath: appRoutes.park(slug),
    socialImagePath:
      result && !result.usedAuthenticatedFallback && result.park.featuredImage
        ? buildOptimizedShareImagePath(result.park.featuredImage.fullUrl)
        : undefined,
  });
  return result && !result.usedAuthenticatedFallback
    ? metadata
    : { ...metadata, robots: { index: false, follow: false } };
};

const ParkDetailContent = ({
  children,
  hasStaticAbout,
  slug,
  trailSlugs,
  areaSlugs,
}: {
  children: ReactNode;
  hasStaticAbout: boolean;
  slug: string;
  trailSlugs: string[];
  areaSlugs: string[];
}) => (
  <ParkTrailNavigationProvider trailSlugs={trailSlugs} areaSlugs={areaSlugs}>
    <ParkWeatherProvider key={slug} parkSlug={slug} hasStaticAbout={hasStaticAbout}>
      {children}
    </ParkWeatherProvider>
  </ParkTrailNavigationProvider>
);

export const ParkDetailPage = async ({ params, authenticated = false }: ParkDetailPageProps) => {
  const { slug } = await params;
  const t = await getTranslations("park");

  // Public detail and visits go out in parallel; only a hidden park (401/404
  // on the detail) redoes the visits read with an authenticated request.
  const [parkResult, publicParkVisits] = await Promise.all([
    fetchParkDetailForRequest(slug, authenticated).catch(ignoreReadFailure),
    fetchPublicParkVisits(slug).catch(ignoreReadFailure),
  ]);
  const publicPark = parkResult?.park ?? null;

  const parkVisits = parkResult?.usedAuthenticatedFallback
    ? await apiAuthFetch<ParkVisits>(`/api/parks/${slug}/visits`, { cache: "no-store" }).catch(
        ignoreReadFailure,
      )
    : publicParkVisits;

  if (!publicPark) return <ParkDetailError />;

  const visits = parkVisits?.visits ?? [];
  const logoUrl = publicPark.logo?.url ?? null;
  const mapUrl = publicPark.map?.url ?? null;
  const parkUrl = publicPark.parkUrl ?? null;
  const description = publicPark.description?.trim() || null;
  const experiencedSeasons = new Set(visits.map((visit) => getVisitSeason(visit.visitedOn)));
  const seasons = SEASONS.filter((season) => experiencedSeasons.has(season));
  const hasStaticAbout = description !== null || seasons.length > 0;
  const boundaryGeoJson = publicPark.boundaryGeoJson ?? null;
  const hasBoundaryGeoJson = boundaryGeoJson !== null;

  const sections = {
    location: { id: "park-location", label: t("sectionNav.location") },
    visits: { id: "visit-history", label: t("sectionNav.visits") },
    about: { id: "park-about", label: t("sectionNav.about") },
  };
  const sectionNavigationProps = {
    ariaLabel: t("sectionNavigationLabel"),
    className: "mt-4",
    items: Object.values(sections),
  };
  const visitHistoryProps = {
    id: sections.visits.id,
    title: sections.visits.label,
    addVisitLabel: t("addVisit"),
    parkSlug: slug,
    visits,
  };

  return (
    <ParkAdminControlsProvider parkSlug={slug}>
      <ParkVisitVisibilityProvider parkSlug={slug} initialVisits={visits}>
        <ParkDetailContent
          slug={slug}
          hasStaticAbout={hasStaticAbout}
          areaSlugs={
            hasBoundaryGeoJson ? (publicPark.linkedAreas ?? []).map(({ slug }) => slug) : []
          }
          trailSlugs={
            hasBoundaryGeoJson ? (publicPark.linkedTrails ?? []).map((trail) => trail.slug) : []
          }
        >
          <article className="mx-auto w-full min-w-0 max-w-5xl px-4 py-6">
            {!authenticated && <TripPlannerReturnLink slug={slug} />}
            <ParkHero
              featuredImage={publicPark.featuredImage ?? null}
              privateMedia={parkResult?.usedAuthenticatedFallback}
            >
              <AppBreadcrumbs
                path={appRoutes.park(slug)}
                entityName={publicPark.name}
                className={PUBLIC_HERO_BREADCRUMB_CLASS_NAME}
              />
              <div
                className={`${PUBLIC_EYEBROW_BADGE_CLASS_NAME} group-data-[featured-image=true]/park-hero:border-input group-data-[featured-image=true]/park-hero:bg-hero group-data-[featured-image=true]/park-hero:bg-none group-data-[featured-image=true]/park-hero:text-hero-foreground`}
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>{t("eyebrow")}</span>
              </div>
              <div
                className={cn(
                  "mt-2 flex flex-wrap items-start gap-y-3",
                  logoUrl !== null && "@min-[36rem]:pr-48",
                )}
              >
                {logoUrl !== null && (
                  <div className="relative mx-auto h-28 w-48 shrink-0 self-center @min-[36rem]:absolute @min-[36rem]:top-1/2 @min-[36rem]:right-0 @min-[36rem]:-translate-y-1/2 @min-[36rem]:group-data-[featured-image=true]/park-hero:right-6">
                    <AppImage
                      src={logoUrl}
                      alt={publicPark.name}
                      fill
                      sizes="192px"
                      className="object-contain"
                      unoptimized
                    />
                  </div>
                )}
                <div className="min-w-0 flex-[1_1_24rem] text-center @min-[36rem]:text-left">
                  <h1 className={`${PUBLIC_HERO_TITLE_CLASS_NAME} wrap-break-word hyphens-auto`}>
                    {publicPark.name}
                  </h1>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2 @min-[36rem]:justify-start">
                    <ParkTypeBadge label={getParkTypeDisplayName(publicPark)} />
                    {publicPark.establishmentYear !== null && (
                      <PublicMetaBadge label={t("established")}>
                        <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{publicPark.establishmentYear}</span>
                      </PublicMetaBadge>
                    )}
                    {publicPark.areaKm2 !== null && (
                      <PublicMetaBadge label={t("area")}>
                        <Scan className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {t("areaSize", { size: formatParkAreaValue(publicPark.areaKm2) })}
                        </span>
                      </PublicMetaBadge>
                    )}
                    {publicPark.lengthKm != null && (
                      <PublicMetaBadge label={t("length")}>
                        <Route className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{publicPark.lengthKm.toLocaleString("fi-FI")} km</span>
                      </PublicMetaBadge>
                    )}
                    <CopyLinkButton
                      href={appRoutes.park(slug)}
                      label={t("copyParkPageLink")}
                      copiedLabel={t("parkPageLinkCopied")}
                      tooltipSide="top"
                      className={PUBLIC_HERO_ICON_BUTTON_CLASS_NAME}
                      iconClassName="h-3.5 w-3.5"
                    />
                    <ParkEditLink />
                  </div>
                </div>
              </div>
            </ParkHero>

            <Suspense
              fallback={
                hasStaticAbout || visits.length > 0 ? (
                  <StickySectionNavigation
                    {...sectionNavigationProps}
                    items={sectionNavigationProps.items.filter((item) =>
                      item.id === "park-about"
                        ? hasStaticAbout
                        : item.id !== "visit-history" || visits.length > 0,
                    )}
                  />
                ) : null
              }
            >
              <LinkedParkSectionNavigation {...sectionNavigationProps} />
            </Suspense>

            <section
              id={sections.location.id}
              tabIndex={-1}
              aria-labelledby="park-location-title"
              className="mt-6 scroll-mt-28 rounded-panel border border-border theme-panel p-5 shadow-[0_24px_48px_rgba(var(--shadow-rgb),0.14)] backdrop-blur-xl dark:shadow-[0_28px_56px_rgba(var(--shadow-rgb),0.3)]"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-link" aria-hidden="true" />
                  <h2 id="park-location-title" className="text-lg font-semibold tracking-tight">
                    {sections.location.label}
                  </h2>
                </div>
                <Link
                  href={createPathWithSearchParams(appRoutes.parks, { park: slug })}
                  prefetch={false}
                  className="inline-flex items-center gap-1 rounded-full theme-action px-3 py-1.5 text-xs font-medium text-action-foreground shadow-[0_14px_28px_rgba(var(--shadow-rgb),0.24)] transition-[filter,transform] hover:brightness-105"
                >
                  <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("showOnMap")}
                </Link>
              </div>
              {(() => {
                const areaContent = (
                  <ParkLocationBadge kind="address">
                    <span className="min-w-0 wrap-break-word">{publicPark.address}</span>
                  </ParkLocationBadge>
                );
                const areaActions =
                  !hasStaticAbout && (parkUrl !== null || mapUrl !== null) ? (
                    <ParkLocationMaterials key="location-materials">
                      <ParkMaterialLinks
                        parkUrl={parkUrl}
                        mapUrl={mapUrl}
                        className="gap-1 min-[350px]:flex-nowrap sm:gap-2 md:shrink-0 md:self-center"
                        linkClassName="gap-1 whitespace-nowrap px-2 sm:gap-2 sm:px-3"
                      />
                    </ParkLocationMaterials>
                  ) : null;
                if (
                  hasBoundaryGeoJson &&
                  ((publicPark.linkedTrails?.length ?? 0) > 0 ||
                    (publicPark.linkedAreas?.length ?? 0) > 0)
                )
                  return (
                    <ParkLocation
                      boundaryGeoJson={boundaryGeoJson}
                      boundingBox={publicPark.boundingBox}
                      markerPoint={publicPark.markerPoint}
                      parkName={publicPark.name}
                      parkSlug={slug}
                      visits={visits}
                      linkedTrails={publicPark.linkedTrails ?? []}
                      linkedAreas={publicPark.linkedAreas ?? []}
                      areaContent={<div className="mt-3">{areaContent}</div>}
                      areaActions={areaActions}
                    />
                  );
                return (
                  <>
                    {hasBoundaryGeoJson && (
                      <DeferredMap className="min-h-80" label={t("boundaryMapTitle")}>
                        <LazyParkBoundaryMap
                          boundaryGeoJson={boundaryGeoJson}
                          boundingBox={publicPark.boundingBox}
                          markerPoint={publicPark.markerPoint}
                          parkName={publicPark.name}
                          linkedTrails={publicPark.linkedTrails}
                        />
                      </DeferredMap>
                    )}
                    <div className="mt-4 flex flex-col items-start gap-3 md:flex-row md:items-center md:justify-between">
                      {areaContent}
                      {areaActions}
                    </div>
                  </>
                );
              })()}
            </section>

            <Suspense fallback={<ParkVisitHistory {...visitHistoryProps} />}>
              <LinkedParkVisitHistory {...visitHistoryProps} />
            </Suspense>

            <ParkAboutVisibility>
              <ParkAbout
                id={sections.about.id}
                title={sections.about.label}
                description={description}
                seasons={seasons}
                parkUrl={parkUrl}
                mapUrl={mapUrl}
              />
            </ParkAboutVisibility>
            <ParkAdminSection />
          </article>
        </ParkDetailContent>
      </ParkVisitVisibilityProvider>
    </ParkAdminControlsProvider>
  );
};
