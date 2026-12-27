"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { appRoutes } from "@/lib/routes";
import {
  canGoBackToTripPlanner,
  isSameTabTripPlannerClick,
  readTripPlannerId,
  readTripPlannerSession,
  recordTripPlannerDetailEntry,
  tripPlannerHref,
  tripPlannerPlaceHref,
} from "./trip-planner-session";

export const TripPlannerReturnLink = ({ slug }: { slug: string }) => {
  const t = useTranslations("tripPlanner");
  const router = useRouter();
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timeout);
      const candidate = readTripPlannerId();
      const entry = candidate ? readTripPlannerSession(candidate) : null;

      if (candidate && entry?.snapshot.departureSlug === slug) {
        recordTripPlannerDetailEntry(tripPlannerPlaceHref(slug, candidate));
        setId(candidate);
        timeout = setTimeout(refresh, Math.max(0, entry.expiresAt - Date.now()));
      } else {
        setId(null);
      }
    };

    refresh();
    window.addEventListener("pageshow", refresh);
    window.addEventListener("hashchange", refresh);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("hashchange", refresh);
    };
  }, [slug]);

  if (!id) return null;

  const href = tripPlannerHref(appRoutes.tripPlanner, id);
  return (
    <a
      href={href}
      className="mb-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-border bg-control px-4 text-sm font-semibold text-link hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={(event) => {
        if (!isSameTabTripPlannerClick(event)) return;
        event.preventDefault();

        if (canGoBackToTripPlanner(tripPlannerPlaceHref(slug, id))) {
          window.history.back();
        } else {
          router.replace(href, { scroll: false });
        }
      }}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {t("returnToPlanner")}
    </a>
  );
};
