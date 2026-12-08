import { MapPin, MapPinCheck, Park, Route } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getVisitAreas, getVisitTrails, type VisitLocations } from "@/lib/public-visits";
import { appRoutes } from "@/lib/routes";

type Navigation = { areaSlugs: string[]; trailSlugs: string[]; navigate: (slug: string) => void };

export const VisitLocationSections = ({
  visit,
  headingLevel,
  navigation,
}: {
  visit: VisitLocations;
  headingLevel: 3 | 4;
  navigation?: Navigation | null;
}) => {
  const t = useTranslations("park");
  const locations = [
    ...getVisitAreas(visit).map((location) => ({ ...location, kind: "area" as const })),
    ...getVisitTrails(visit).map((location) => ({ ...location, kind: "trail" as const })),
  ];
  if (locations.length === 0) return null;

  const Heading = headingLevel === 3 ? "h3" : "h4";
  const badgeClassName =
    "inline-flex items-center gap-1.5 rounded-full border border-border theme-memory px-2.5 py-1 text-sm leading-none font-semibold text-emerald-900 shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.55)] dark:text-emerald-200 dark:shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.08)] max-w-full leading-snug";
  const interactiveBadgeClassName = `${badgeClassName} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`;

  return (
    <section className="space-y-3">
      <Heading className="flex items-center gap-2 border-b border-border pb-2 text-base font-semibold">
        <MapPinCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        {t("areasAndTrailsTitle")}
      </Heading>
      <ul className="flex flex-wrap gap-2">
        {locations.map((location) => {
          const { id, kind, name, slug, isRestStop } = location;
          const Icon =
            kind === "area" && isRestStop === true ? Park : kind === "area" ? MapPin : Route;
          const mapSlugs = kind === "area" ? navigation?.areaSlugs : navigation?.trailSlugs;
          const content = (
            <>
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 wrap-break-word">{name}</span>
              {kind === "area" && isRestStop === true && (
                <span className="sr-only">{t("restStop")}</span>
              )}
            </>
          );
          return (
            <li
              key={`${kind}-${id === undefined ? `manual-${name}` : id}`}
              className="min-w-0 max-w-full"
            >
              {slug !== undefined && navigation && mapSlugs?.includes(slug) ? (
                <button
                  type="button"
                  aria-label={t("showLocationOnMap", { name })}
                  onClick={() => navigation.navigate(slug)}
                  className={`${interactiveBadgeClassName} relative cursor-pointer after:absolute after:inset-x-0 after:-inset-y-1 hover:brightness-110`}
                >
                  {content}
                </button>
              ) : kind === "area" && slug !== undefined ? (
                <Link href={appRoutes.park(slug)} className={interactiveBadgeClassName}>
                  {content}
                </Link>
              ) : (
                <span className={badgeClassName}>{content}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
