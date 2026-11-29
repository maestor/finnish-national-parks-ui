import { MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import type { Visit } from "@/lib/parks";

type Target = Pick<Visit, "route" | "areas">;

export const hasVisitTarget = (visit: Target) =>
  Boolean(visit.route?.trim() || visit.areas?.length);

export const VisitTarget = ({
  visit,
  label,
  className,
  primaryClassName,
}: {
  visit: Target;
  label?: string;
  className?: string;
  primaryClassName?: string;
}) => {
  if (!hasVisitTarget(visit)) return null;
  const text = visit.route?.trim() || visit.areas?.map(({ name }) => name).join(", ");
  return (
    <span className={className}>
      <span className="min-w-0 wrap-anywhere">
        {label !== undefined && <span className="mr-1 font-semibold">{label}</span>}
        <span className={primaryClassName}>{text}</span>
      </span>
    </span>
  );
};

export const VisitTargetBadges = ({
  visit,
  className,
  primaryClassName,
  variant = "card",
}: {
  visit: Target;
  className: string;
  primaryClassName?: string;
  variant?: "header" | "card";
}) => {
  const t = useTranslations("park");
  const text = visit.route?.trim();
  const areas = visit.areas ?? [];
  const firstArea = areas[0];
  const additionalAreaCount = areas.length - 1;
  const showText = Boolean(text) && (variant === "header" || firstArea === undefined);
  const textClassName = cn("min-w-0 wrap-anywhere", primaryClassName);

  return (
    <>
      {firstArea !== undefined && (
        <span className={className}>
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className={textClassName}>
            {firstArea.name}
            {additionalAreaCount > 0 && (
              <>
                {" "}
                <span className="text-xs font-medium text-muted-foreground">
                  <span aria-hidden="true">+{additionalAreaCount}</span>
                  <span className="sr-only">
                    {t("additionalAreas", { count: additionalAreaCount })}
                  </span>
                </span>
              </>
            )}
          </span>
        </span>
      )}
      {showText === true && (
        <span className={className}>
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className={textClassName}>{text}</span>
        </span>
      )}
    </>
  );
};
