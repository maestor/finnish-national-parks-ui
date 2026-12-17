import {
  buildPublicVisitsMetadata,
  type PublicVisitsFilters,
  renderPublicVisitsPage,
} from "./public-visits-page";

export const generateMetadata = () => buildPublicVisitsMetadata("map");

const PublicVisitsMapPage = async ({
  searchParams,
}: {
  searchParams: Promise<PublicVisitsFilters>;
}) => renderPublicVisitsPage("map", await searchParams);

export default PublicVisitsMapPage;
