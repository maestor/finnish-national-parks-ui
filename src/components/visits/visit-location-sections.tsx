import { MapPin, MapPinCheck, Route } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { Visit } from "@/lib/parks";
import { getVisitDetailAreas } from "@/lib/public-visits";
import { appRoutes } from "@/lib/routes";

type Location = { id: number; name: string; slug: string };
type VisitLocation = Location & { kind: "area" | "trail" };
type Navigation = { areaSlugs: string[]; trailSlugs: string[]; navigate: (slug: string) => void };
type HeadingLevel = 3 | 4;

export const VisitLocationSections = ({
  visit,
  headingLevel,
  navigation,
}: {
  visit: Pick<Visit, "route" | "areas" | "trails">;
  headingLevel: HeadingLevel;
  navigation?: Navigation | null;
}) => {
  const locations: VisitLocation[] = [
    ...(getVisitDetailAreas(visit) ?? []).map((location) => ({
      ...location,
      kind: "area" as const,
    })),
    ...(visit.trails ?? []).map((location) => ({ ...location, kind: "trail" as const })),
  ];

  if (locations.length === 0) return null;

  return (
    <VisitLocationSection
      locations={locations}
      headingLevel={headingLevel}
      navigation={navigation}
    />
  );
};

const VisitLocationSection = ({
  locations,
  headingLevel,
  navigation,
}: {
  locations: VisitLocation[];
  headingLevel: HeadingLevel;
  navigation?: Navigation | null;
}) => {
  const t = useTranslations("park");

  const Heading = headingLevel === 3 ? "h3" : "h4";
  const badgeClassName =
    "inline-flex items-center gap-1.5 rounded-full border border-border theme-memory px-2.5 py-1 text-sm leading-none font-semibold text-emerald-900 shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.55)] dark:text-emerald-200 dark:shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.08)] max-w-full leading-snug";

  return (
    <section className="space-y-3">
      <Heading className="flex items-center gap-2 border-b border-border pb-2 text-base font-semibold">
        <MapPinCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        {t("areasAndTrailsTitle")}
      </Heading>
      <ul className="flex flex-wrap gap-2">
        {locations.map((location) => (
          <li key={`${location.kind}-${location.id}`} className="min-w-0 max-w-full">
            {navigation?.[location.kind === "area" ? "areaSlugs" : "trailSlugs"].includes(
              location.slug,
            ) ? (
              <button
                type="button"
                aria-label={t("showLocationOnMap", { name: location.name })}
                onClick={() => navigation.navigate(location.slug)}
                className={`${badgeClassName} relative cursor-pointer after:absolute after:inset-x-0 after:-inset-y-1 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
              >
                {location.kind === "area" ? (
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Route className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="min-w-0 wrap-break-word">{location.name}</span>
              </button>
            ) : location.kind === "area" ? (
              <Link
                href={appRoutes.park(location.slug)}
                className={`${badgeClassName} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 wrap-break-word">{location.name}</span>
              </Link>
            ) : (
              <span className={badgeClassName}>
                <Route className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 wrap-break-word">{location.name}</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};
