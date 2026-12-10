import { Map as MapIcon, MapPin, Park, Route } from "lucide-react";
import { parkLocationColors } from "@/components/map/park-location-colors";

const icons = {
  address: MapPin,
  area: MapPin,
  overview: MapIcon,
  restStop: Park,
  trail: Route,
};

export const ParkLocationIcon = ({
  kind,
  className,
}: {
  kind: keyof typeof icons;
  className: string;
}) => {
  const Icon = icons[kind];
  const color = kind === "address" || kind === "overview" ? undefined : parkLocationColors[kind];

  return (
    <Icon
      className={className}
      style={
        color
          ? { color: `light-dark(${color}, color-mix(in srgb, ${color}, white 45%))` }
          : undefined
      }
      aria-hidden="true"
    />
  );
};
