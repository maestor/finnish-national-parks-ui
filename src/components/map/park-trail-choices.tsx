"use client";
import { CircleCheckBig } from "lucide-react";
import { useTranslations } from "next-intl";
import { ParkLocationIcon } from "@/components/park/park-location-icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

interface Props {
  trails: { name: string; slug: string; isRestStop?: boolean }[];
  kind?: "area" | "trail";
  visitedSlugs?: string[];
  areaLabel?: string;
  selectedSlug: string | null;
  previewSlug: string | null;
  onSelect: (slug: string | null) => void;
  onPreview: (slug: string | null) => void;
}
export const ParkTrailChoices = ({
  trails,
  kind = "trail",
  visitedSlugs = [],
  areaLabel,
  selectedSlug,
  previewSlug,
  onSelect,
  onPreview,
}: Props) => {
  const t = useTranslations("map");
  const choices = areaLabel
    ? [{ slug: null, name: areaLabel, isRestStop: false }, ...trails]
    : trails;
  return (
    <div>
      {choices.map(({ slug, name, isRestStop }) => {
        const showRestStop = kind === "area" && isRestStop === true;
        const visited = slug !== null && visitedSlugs.includes(slug);
        const visitedLabel = visited ? t("visitedLocation") : "";
        return (
          <Button
            key={slug ?? "area"}
            variant="ghost"
            type="button"
            aria-pressed={selectedSlug === slug}
            aria-label={
              showRestStop ? `${name}, ${t("restStop")} ${visitedLabel}`.trimEnd() : undefined
            }
            className={cn(
              "h-auto min-h-11 w-full justify-start whitespace-normal px-2 text-left",
              previewSlug === slug && slug !== null && "bg-accent",
              selectedSlug === slug &&
                "bg-accent text-accent-foreground ring-1 ring-inset ring-ring",
            )}
            onClick={() => onSelect(slug)}
            onMouseEnter={() => onPreview(slug)}
            onMouseLeave={() => onPreview(null)}
            onFocus={() => onPreview(slug)}
            onBlur={() => onPreview(null)}
          >
            <ParkLocationIcon
              kind={slug === null ? "overview" : showRestStop ? "restStop" : kind}
              className="size-4 shrink-0"
            />
            <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
            {visited === true && (
              <>
                {" "}
                <CircleCheckBig
                  className="size-4 shrink-0 text-emerald-700 dark:text-emerald-300"
                  aria-hidden="true"
                />
                <span className="sr-only">{visitedLabel}</span>
              </>
            )}
          </Button>
        );
      })}
    </div>
  );
};
