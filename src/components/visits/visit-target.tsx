import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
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
  icon,
  className,
  primaryClassName,
}: {
  visit: Target;
  icon: ReactNode;
  className: string;
  primaryClassName?: string;
}) => {
  const t = useTranslations("park");
  const text = visit.route?.trim();
  const badge = (key: number | string, content: ReactNode) => (
    <span key={key} className={className}>
      {icon}
      <span className="min-w-0 wrap-anywhere">
        <span className={primaryClassName}>{content}</span>
      </span>
    </span>
  );
  const areas = visit.areas ?? [];
  const shouldShowAreas = !text || areas.length > 1;
  let areaBadges: ReactNode = null;
  if (shouldShowAreas) {
    const firstArea = areas.at(0);
    if (areas.length > 1 && firstArea !== undefined) {
      areaBadges = badge(
        firstArea.id,
        <>
          {firstArea.name}
          <span className="ml-1 text-xs font-medium text-muted-foreground">
            <span aria-hidden="true">+{areas.length - 1}</span>
            <span className="sr-only">{t("additionalAreas", { count: areas.length - 1 })}</span>
          </span>
        </>,
      );
    } else {
      areaBadges = areas.map((area) => badge(area.id, area.name));
    }
  }

  return (
    <>
      {text ? badge("route", text) : null}
      {areaBadges}
    </>
  );
};
