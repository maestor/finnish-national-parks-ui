import { connection } from "next/server";
import { buildPublicVisitsMetadata, renderPublicVisitsPage } from "./public-visits-page";

export const generateMetadata = () => buildPublicVisitsMetadata("parks");

const PublicVisitsMagnetHuntPage = async () => {
  await connection();
  return renderPublicVisitsPage("parks", {});
};

export default PublicVisitsMagnetHuntPage;
