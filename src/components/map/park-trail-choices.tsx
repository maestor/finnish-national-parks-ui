"use client";
import { Check, Map as MapIcon, MapPin, Park, Route } from "lucide-react";
import { useTranslations } from "next-intl";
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
  const DefaultIcon = kind === "area" ? MapPin : Route;
  return (
    <div>
      {choices.map(({ slug, name, isRestStop }) => {
        const showRestStop = kind === "area" && isRestStop === true;
        const Icon = slug === null ? MapIcon : showRestStop ? Park : DefaultIcon;
        return (
          <Button
            key={slug ?? "area"}
            variant="ghost"
            type="button"
            aria-pressed={selectedSlug === slug}
            aria-label={showRestStop ? `${name}, ${t("restStop")}` : undefined}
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
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
            {slug !== null && visitedSlugs.includes(slug) && (
              <>
                {" "}
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="sr-only">{t("visitedLocation")}</span>
              </>
            )}
          </Button>
        );
      })}
    </div>
  );
};
