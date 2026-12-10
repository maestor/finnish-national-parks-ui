import { MapPin, Park, Route } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import { getVisitAreas, getVisitTrails, type VisitLocations } from "@/lib/public-visits";

export const VisitAreaNames = ({
  visit,
  label,
  className,
  primaryClassName,
}: {
  visit: VisitLocations;
  label?: string | ((count: number) => string);
  className?: string;
  primaryClassName?: string;
}) => {
  const t = useTranslations("park");
  const areas = getVisitAreas(visit);
  const names = areas.map(({ name }) => name).join(", ");
  if (!names) return null;
  const areaLabel = typeof label === "function" ? label(areas.length) : label;
  return (
    <span className={className}>
      <span className="min-w-0 wrap-anywhere">
        {areaLabel !== undefined && (
          <>
            <span className="font-semibold">{areaLabel}:</span>{" "}
          </>
        )}
        <span className={primaryClassName}>
          {areas.map((area, index) => (
            <span key={area.id ?? `manual-${area.name}`}>
              {index > 0 && ", "}
              {area.name}
              {area.isRestStop === true && (
                <>
                  {" "}
                  <Park className="inline size-3.5" aria-hidden="true" />
                  <span className="sr-only"> ({t("restStop")})</span>
                </>
              )}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
};

interface VisitLocationBadgeProps {
  locations: { name: string }[];
  kind: "area" | "trail";
  className: string;
  primaryClassName?: string;
}

export const VisitLocationBadge = ({
  locations,
  kind,
  className,
  primaryClassName,
}: VisitLocationBadgeProps) => {
  const t = useTranslations("park");
  const first = locations[0];
  if (!first) return null;

  const count = locations.length - 1;
  const Icon = kind === "area" ? MapPin : Route;
  const countLabel = kind === "area" ? "additionalAreas" : "additionalTrails";
  return (
    <span className={className}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span className={cn("min-w-0 wrap-anywhere", primaryClassName)}>
        {first.name}
        {count > 0 && (
          <>
            {" "}
            <span className="text-xs font-medium text-muted-foreground">
              <span aria-hidden="true">+{count}</span>
              <span className="sr-only">{t(countLabel, { count })}</span>
            </span>
          </>
        )}
      </span>
    </span>
  );
};

export const VisitLocationBadges = ({
  visit,
  className,
}: {
  visit: VisitLocations;
  className: string;
}) => (
  <>
    <VisitLocationBadge kind="area" locations={getVisitAreas(visit)} className={className} />
    <VisitLocationBadge kind="trail" locations={getVisitTrails(visit)} className={className} />
  </>
);
