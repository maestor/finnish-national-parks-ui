import type { ReactNode } from "react";
import { PUBLIC_META_BADGE_CLASS_NAME } from "@/components/layout/public-page-styles";
import { ParkLocationIcon } from "./park-location-icon";

export const ParkLocationBadge = ({
  kind,
  children,
}: {
  kind: "address" | "area" | "restStop" | "trail";
  children: ReactNode;
}) => {
  return (
    <span className={`${PUBLIC_META_BADGE_CLASS_NAME} max-w-full`}>
      <ParkLocationIcon kind={kind} className="size-3.5 shrink-0" />
      {children}
    </span>
  );
};
