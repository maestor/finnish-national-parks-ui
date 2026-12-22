import { Camera, type LucideIcon, Route, TentTree, Trees } from "lucide-react";
import type { ReactNode } from "react";
import { AppImage } from "@/components/ui/app-image";
import { cn } from "@/lib/cn";
import { getMediaRevealClassName, getRevealClassName, getRevealStyle } from "./review-story-shared";

export const HighlightStat = ({
  label,
  icon: Icon,
  value,
  className,
}: {
  label: string;
  icon: LucideIcon;
  value: number | string;
  className?: string;
}) => (
  <div
    data-story-metric=""
    className={cn("row-span-2 grid grid-rows-subgrid gap-1 text-center", className)}
  >
    <p
      data-metric-label=""
      className="flex flex-col items-center gap-2 text-sm font-medium text-muted-foreground [overflow-wrap:anywhere]"
    >
      <Icon
        aria-hidden="true"
        className="size-10 rounded-full bg-primary/10 p-2 text-primary sm:size-12 sm:p-2.5"
      />
      {label}
    </p>
    <p
      data-metric-value=""
      className={cn(
        "font-black tracking-tight",
        typeof value === "number" ? "text-3xl sm:text-4xl" : "text-sm",
      )}
    >
      {value}
    </p>
  </div>
);

export const FeatureStat = ({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
}) => (
  <div className="grid grid-cols-[auto_1fr] items-center gap-x-3">
    <Icon
      aria-hidden="true"
      className="row-span-2 size-12 rounded-full bg-primary/10 p-3 text-primary"
    />
    <p className="text-sm font-medium text-muted-foreground">{label}</p>
    <p className="text-4xl font-black tracking-tight">{value}</p>
  </div>
);

const TrailLandscape = ({ scene }: { scene: "first-visit" | "last-visit" | "trip" }) => {
  const evening = scene === "last-visit";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 540 110"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-x-0 bottom-0 h-24 w-full sm:h-28"
    >
      <circle cx="374" cy="50" r="31" fill={evening ? "#f49a77" : "#ffd278"} />
      <path fill={evening ? "#987b99" : "#80b9ac"} d="M0 25Q70 7 162 44T350 50T540 26V110H0Z" />
      <path fill={evening ? "#53567a" : "#438781"} d="M0 35Q95 76 189 52T371 63T540 44V110H0Z" />
      <path
        fill={evening ? "#293954" : "#1d5b55"}
        d="M0 55Q75 40 170 76Q270 99 366 77T540 51V110H0Z"
      />
      <path
        fill="#ffe1a3"
        d="M183 110Q201 91 290 87T312 63Q300 58 338 53Q311 58 326 63Q407 86 301 94Q251 98 246 110Z"
      />
      <g className={evening ? "text-slate-900" : "text-teal-950"} fill="currentColor">
        <path d="M0 70L170 110H0ZM540 60L363 110H540Z" />
        <path
          d="M66 91L82 64H73L88 40H81L95 10L109 40H102L117 64H108L124 100Z
               M108 98L121 80H114L126 62H120L134 33L148 62H142L154 80H147L160 108Z
               M390 103L401 84H395L408 63H402L416 37L430 63H424L437 84H431L442 89Z
               M423 95L438 61H429L444 38H437L451 6L465 38H458L473 61H464L479 79Z"
        />
        {scene === "trip" && (
          <g transform="translate(270 11)">
            <path stroke="currentColor" strokeWidth="4" strokeLinecap="round" d="M0 0V52" />
            <path fill="#fcb553" d="M2 0L42 11L2 22Z" />
          </g>
        )}
      </g>
    </svg>
  );
};

const StoryEmblem = ({ icon: Icon }: { icon: LucideIcon }) => (
  <div
    aria-hidden="true"
    className="relative grid h-full min-h-52 place-items-center overflow-hidden bg-primary/5 text-primary"
  >
    <div className="absolute size-72 rounded-full border border-primary/15 shadow-[0_0_0_30px_var(--color-primary)] opacity-10" />
    <div className="grid size-44 -rotate-6 place-items-center rounded-full border-2 border-dashed border-primary/50 outline-4 outline-offset-4 outline-primary/20">
      <Icon className="size-24" strokeWidth={1.2} />
    </div>
  </div>
);

export const CARD_CONTAINER_CLASS_NAME =
  "group relative isolate overflow-hidden rounded-panel border border-border px-6 py-6 text-foreground shadow-[0_28px_72px_rgba(var(--shadow-rgb),0.18)] backdrop-blur-xl transition-all duration-500 dark:shadow-[0_32px_80px_rgba(var(--shadow-rgb),0.34)] sm:px-8 sm:py-8";

export const CARD_INNER_GRID_CLASS_NAME =
  "relative z-10 flex min-h-112 flex-col justify-between gap-8 sm:min-h-128";

export const STORY_EYEBROW_BADGE_CLASS_NAME =
  "inline-flex items-center gap-2 rounded-full border border-border bg-control px-3 py-1 text-sm font-medium text-muted-foreground shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.18)] backdrop-blur-sm";

interface StoryImage {
  fullHeight: number | null;
  fullWidth: number | null;
  fullUrl: string;
  thumbHeight: number | null;
  thumbWidth: number | null;
  thumbUrl: string;
}
const getStoryImageDimensions = (image: StoryImage) => ({
  height: image.fullHeight ?? image.thumbHeight ?? 900,
  width: image.fullWidth ?? image.thumbWidth ?? 1200,
});

const getStoryThumbDimensions = (image: StoryImage) => ({
  height: image.thumbHeight ?? image.fullHeight ?? 900,
  width: image.thumbWidth ?? image.fullWidth ?? 1200,
});

const isPortraitStoryImage = (image: StoryImage) => {
  const { height, width } = getStoryImageDimensions(image);
  return height > width;
};

interface StoryFeaturedImagePanelProps {
  active: boolean;
  alt: string;
  delayMs: number;
  image: StoryImage;
  resolution?: "full" | "thumb";
  sizes: string;
  shouldAnimateEntry: boolean;
  wrapperClassName: string;
}

const StoryFeaturedImagePanel = ({
  active,
  alt,
  delayMs,
  image,
  resolution = "full",
  sizes,
  shouldAnimateEntry,
  wrapperClassName,
}: StoryFeaturedImagePanelProps) => {
  const dimensions =
    resolution === "thumb" ? getStoryThumbDimensions(image) : getStoryImageDimensions(image);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border border-border bg-control shadow-[0_24px_56px_rgba(var(--shadow-rgb),0.24)]",
        getMediaRevealClassName(shouldAnimateEntry),
        wrapperClassName,
      )}
      style={getRevealStyle(shouldAnimateEntry, delayMs)}
    >
      <AppImage
        src={resolution === "thumb" ? image.thumbUrl : image.fullUrl}
        alt={alt}
        width={dimensions.width}
        height={dimensions.height}
        sizes={sizes}
        unoptimized={resolution === "thumb"}
        className={cn(
          "h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-1000 motion-safe:ease-out",
          active ? "motion-safe:scale-100" : "motion-safe:scale-105",
        )}
      />
    </div>
  );
};

interface StoryMediaProps {
  active: boolean;
  alt: string;
  image: StoryImage | null;
  shouldAnimateEntry: boolean;
}
export const StoryFeature = ({
  active: isActive,
  alt,
  image,
  shouldAnimateEntry: shouldAnimateCardEntry,
  scene,
  children,
}: StoryMediaProps & {
  scene: "photo" | "trip" | "first-visit" | "last-visit";
  children: ReactNode;
}) => {
  const portrait = image && isPortraitStoryImage(image);
  const photoLeft = scene === "photo" || scene === "first-visit";
  return (
    <div
      className={cn(
        "grid lg:min-h-128 [overflow-wrap:anywhere]",
        photoLeft ? "lg:grid-cols-[46%_54%]" : "lg:grid-cols-[54%_46%]",
      )}
      data-story-layout={
        portrait ? (scene !== "trip" ? "portrait-split" : "portrait-media-right") : undefined
      }
    >
      <div
        className={cn(
          "relative min-w-0",
          !photoLeft && "lg:order-last",
          scene === "photo" &&
            "bg-slate-950 px-2 py-6 before:absolute before:inset-x-2 before:top-2 before:h-2 before:bg-[repeating-linear-gradient(to_right,#d0ddd7_0_10px,transparent_10px_20px)] after:absolute after:inset-x-2 after:bottom-2 after:h-2 after:bg-[repeating-linear-gradient(to_right,#d0ddd7_0_10px,transparent_10px_20px)]",
        )}
      >
        {image ? (
          <StoryFeaturedImagePanel
            active={isActive}
            alt={alt}
            delayMs={0}
            image={image}
            sizes="(min-width: 1024px) 32rem, 100vw"
            shouldAnimateEntry={shouldAnimateCardEntry}
            wrapperClassName={cn(
              "rounded-none border-0 shadow-none lg:absolute lg:inset-0 lg:h-auto",
              portrait ? "h-80 sm:h-112" : "h-60 sm:h-96",
              scene === "photo" && "lg:inset-x-2 lg:inset-y-6",
            )}
          />
        ) : (
          <StoryEmblem icon={scene === "photo" ? Camera : scene === "trip" ? Route : TentTree} />
        )}
      </div>
      <div
        className={cn(
          "relative flex min-w-0 flex-col justify-center gap-6 p-6 sm:p-10",
          scene !== "photo" && "pb-28 sm:pb-32",
          getRevealClassName(shouldAnimateCardEntry),
        )}
        style={getRevealStyle(shouldAnimateCardEntry, 160)}
      >
        {children}
        {scene !== "photo" && <TrailLandscape scene={scene} />}
      </div>
    </div>
  );
};

export const GalleryPhoto = ({
  image,
  children,
  delayMs,
  compact = false,
  fullImageSizes,
  sideBySide = false,
  ...props
}: StoryMediaProps & {
  children: ReactNode;
  delayMs: number;
  compact?: boolean;
  fullImageSizes?: string;
  sideBySide?: boolean;
}) => {
  const height = sideBySide
    ? image && isPortraitStoryImage(image)
      ? "aspect-square"
      : "aspect-4/3"
    : compact
      ? "h-40 sm:h-44"
      : "h-60";
  return (
    <div className="relative">
      {image ? (
        <StoryFeaturedImagePanel
          {...props}
          delayMs={delayMs}
          image={image}
          resolution={fullImageSizes ? "full" : "thumb"}
          sizes={fullImageSizes ?? "(min-width: 1280px) 20rem, (min-width: 768px) 24rem, 100vw"}
          wrapperClassName={cn(height, "rounded-2xl border-0 shadow-sm")}
        />
      ) : (
        <div className={cn(height, "overflow-hidden rounded-2xl")}>
          <StoryEmblem icon={Trees} />
        </div>
      )}
      {children}
    </div>
  );
};
