import { permanentRedirect } from "next/navigation";
import {
  createPublicVisitsHref,
  parsePublicVisitFilterParam,
  resolveLegacyPublicVisitsView,
} from "@/lib/public-visits";
import {
  buildPublicVisitsMetadata,
  type PublicVisitsFilters,
  renderPublicVisitsPage,
} from "./public-visits-page";

interface PublicVisitsPageProps {
  searchParams: Promise<PublicVisitsFilters & { view?: string | string[] }>;
}

export const generateMetadata = () => buildPublicVisitsMetadata("timeline");

const PublicVisitsPage = async ({ searchParams }: PublicVisitsPageProps) => {
  const { view: legacyView, ...filters } = await searchParams;
  const view = resolveLegacyPublicVisitsView(legacyView);
  if (view !== "timeline") {
    permanentRedirect(
      createPublicVisitsHref({ view, year: parsePublicVisitFilterParam(filters.year) }),
    );
  }

  return renderPublicVisitsPage("timeline", filters);
};

export default PublicVisitsPage;
