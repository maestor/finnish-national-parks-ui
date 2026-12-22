import { ArrowUpRight, CalendarDays, Camera, Flag, Footprints } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { VisitAreaNames } from "@/components/visits/visit-target";
import { formatFinnishDateRange } from "@/lib/fi-date";
import { getVisitTrails, type VisitLocations } from "@/lib/public-visits";
import { appRoutes } from "@/lib/routes";
import { FeatureStat } from "./review-story-presentation";
import { ReviewStorySectionHeader, ReviewStoryTrails } from "./review-story-shared";

interface NamedLink {
  name: string;
  slug: string;
}

interface PhotoVisitProps {
  visit: VisitLocations & {
    park: NamedLink;
    trip: NamedLink | null;
    imageCount: number;
    visitedOn: string;
  };
  dateText: string;
  title: string;
  countLabel: string;
  tripLabel: string;
}

export const PhotoVisit = ({ visit, dateText, title, countLabel, tripLabel }: PhotoVisitProps) => {
  const reviewT = useTranslations("reviewStory");
  return (
    <div className="space-y-3 border-t border-border pt-5">
      <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
        {title}
      </p>
      <Link
        href={appRoutes.park(visit.park.slug)}
        className="block text-2xl font-bold tracking-tight hover:underline"
      >
        {visit.park.name}
      </Link>
      <time className="block text-sm text-muted-foreground" dateTime={visit.visitedOn}>
        {dateText}
      </time>
      <FeatureStat icon={Camera} label={countLabel} value={visit.imageCount} />
      <VisitAreaNames
        visit={visit}
        label={(count) => reviewT("areasLabel", { count })}
        className="block text-sm text-muted-foreground"
      />
      <ReviewStoryTrails trails={getVisitTrails(visit)} />
      {visit.trip !== null && (
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold">{tripLabel}:</span>{" "}
          <Link href={appRoutes.trip(visit.trip.slug)} className="hover:underline">
            {visit.trip.name}
          </Link>
        </p>
      )}
    </div>
  );
};

interface TripDetailsProps {
  trip: NamedLink & {
    dateRange: { start: string; end: string } | null;
    visitCount: number;
    imageCount: number;
  };
  badge: string;
  caption?: string;
  visitLabel: string;
  imageLabel: string;
}
export const TripDetails = ({ trip, badge, caption, visitLabel, imageLabel }: TripDetailsProps) => (
  <>
    <ReviewStorySectionHeader
      badge={badge}
      icon={<Flag aria-hidden="true" />}
      title={
        <h3>
          <Link href={appRoutes.trip(trip.slug)} className="hover:underline underline-offset-4">
            {trip.name} <ArrowUpRight aria-hidden="true" className="inline size-7 text-link" />
          </Link>
        </h3>
      }
      caption={caption}
    />
    {trip.dateRange !== null && (
      <p className="flex items-center gap-3 font-semibold">
        <CalendarDays aria-hidden="true" className="size-5 text-primary" />
        {formatFinnishDateRange(trip.dateRange.start, trip.dateRange.end)}
      </p>
    )}
    <div className="flex flex-wrap gap-x-8 gap-y-4 border-t border-border pt-5">
      <FeatureStat icon={Footprints} label={visitLabel} value={trip.visitCount} />
      <FeatureStat icon={Camera} label={imageLabel} value={trip.imageCount} />
    </div>
  </>
);
