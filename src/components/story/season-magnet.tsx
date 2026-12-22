import { useId } from "react";
import type { Season } from "@/lib/seasons";

const palettes = {
  spring: { sky: "#c8ebe2", sun: "#fff5b4", ridge: "#98c982", lake: "#6ab4bc", forest: "#17584a" },
  summer: { sky: "#ffe0a2", sun: "#ff974e", ridge: "#7db9a2", lake: "#4c9fa1", forest: "#104348" },
  autumn: { sky: "#fbc199", sun: "#fff1b8", ridge: "#d76f40", lake: "#a55344", forest: "#512f3d" },
  winter: { sky: "#adcde8", sun: "#fff9df", ridge: "#f3f8ff", lake: "#799ec9", forest: "#213855" },
};

export const SeasonMagnet = ({ season, className }: { season: Season; className: string }) => {
  const id = useId();
  const colors = palettes[season];
  return (
    <svg aria-hidden="true" viewBox="0 0 120 120" className={className}>
      <clipPath id={id}>
        <circle cx="56" cy="56" r="56" />
      </clipPath>
      <g transform="translate(4 4)" clipPath={`url(#${id})`}>
        <path fill={colors.sky} d="M0 0H112V112H0Z" />
        <circle cx="70" cy="37" r="20" fill={colors.sun} />
        <path fill={colors.ridge} d="M0 40Q24 29 52 47T112 36V69H0Z" />
        <path fill={colors.lake} d="M0 53Q25 70 60 54T112 49V112H0Z" />
        <path
          stroke="#fff3c8"
          strokeWidth="2"
          strokeLinecap="round"
          d="M54 62h30m-25 6h17m-11 7h8m-12 8h6"
        />
        <path
          fill={colors.forest}
          d="M0 64L54 89L112 70V112H0Z
      M11 73L22 54H16L25 39H20L31 12L42 39H37L46 54H40L51 73Z
      M29 69H33V84H29Z
      M74 84L84 68H79L88 53H83L92 34L101 53H96L105 68H100L110 84Z"
        />
      </g>
      <circle cx="60" cy="60" r="56" stroke="#fff9e8" strokeWidth="6" fill="none" />
      <circle cx="60" cy="60" r="53" stroke={colors.forest} strokeWidth="2" fill="none" />
    </svg>
  );
};
