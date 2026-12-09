import { MapPin, Park, Route } from "lucide-react";
import type { ReactNode } from "react";
import { PUBLIC_META_BADGE_CLASS_NAME } from "@/components/layout/public-page-styles";

export const ParkLocationBadge = ({
  kind,
  children,
}: {
  kind: "address" | "area" | "restStop" | "trail";
  children: ReactNode;
}) => {
  const Icon = kind === "trail" ? Route : kind === "restStop" ? Park : MapPin;
  return (
    <span className={`${PUBLIC_META_BADGE_CLASS_NAME} max-w-full`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {children}
    </span>
  );
};
