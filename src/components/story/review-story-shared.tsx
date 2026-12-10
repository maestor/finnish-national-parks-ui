import Link from "next/link";
import { useTranslations } from "next-intl";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { HeaderBrandMark } from "@/components/layout/header-brand-mark";
import {
  PUBLIC_HERO_DESCRIPTION_CLASS_NAME,
  PUBLIC_PANEL_CLASS_NAME,
} from "@/components/layout/public-page-styles";
import { cn } from "@/lib/cn";
import { renderMultilineText } from "@/lib/multiline-text";

const STORY_BLOCK_REVEAL_CLASS_NAME = "year-review-reveal motion-safe:animate-year-review-enter";
const STORY_MEDIA_REVEAL_CLASS_NAME =
  "year-review-media-reveal motion-safe:animate-year-review-media";
const STORY_BLOCK_PENDING_CLASS_NAME = "year-review-reveal";
const STORY_MEDIA_PENDING_CLASS_NAME = "year-review-media-reveal";

export const getRevealStyle = (
  shouldAnimate: boolean,
  delayMs: number,
): CSSProperties | undefined => (shouldAnimate ? { animationDelay: `${delayMs}ms` } : undefined);

export const getRevealClassName = (shouldAnimate: boolean) =>
  shouldAnimate ? STORY_BLOCK_REVEAL_CLASS_NAME : STORY_BLOCK_PENDING_CLASS_NAME;

export const getMediaRevealClassName = (shouldAnimate: boolean) =>
  shouldAnimate ? STORY_MEDIA_REVEAL_CLASS_NAME : STORY_MEDIA_PENDING_CLASS_NAME;

export const useReviewStoryEntryAnimation = (
  firstCardKey: string | null,
  currentVisibleCardKey: string | null,
) => {
  const [entryAnimationCardKey, setEntryAnimationCardKey] = useState<string | null>(firstCardKey);
  const seenCardKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    seenCardKeysRef.current = new Set();
    setEntryAnimationCardKey(firstCardKey);
  }, [firstCardKey]);

  useEffect(() => {
    if (!currentVisibleCardKey) {
      setEntryAnimationCardKey(null);
      return;
    }

    if (!seenCardKeysRef.current.has(currentVisibleCardKey)) {
      seenCardKeysRef.current.add(currentVisibleCardKey);
      setEntryAnimationCardKey(currentVisibleCardKey);
      return;
    }

    setEntryAnimationCardKey((previousKey) =>
      previousKey === currentVisibleCardKey ? previousKey : null,
    );
  }, [currentVisibleCardKey]);

  const getCardEntryState = (cardKey: string): "entry" | "seen" | "upcoming" => {
    if (entryAnimationCardKey === cardKey) {
      return "entry";
    }

    return seenCardKeysRef.current.has(cardKey) ? "seen" : "upcoming";
  };

  return getCardEntryState;
};

export const REVIEW_STORY_METRIC_TILE_CLASS_NAME =
  "flex flex-col justify-between rounded-2xl border border-border bg-control px-4 py-3 shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.18)] backdrop-blur-sm";

export const REVIEW_STORY_COPY_CLASS_NAME =
  "max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base";

export const REVIEW_STORY_MICRO_BADGE_CLASS_NAME =
  "inline-flex items-center gap-2 rounded-full border border-border bg-control px-3 py-1 text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase backdrop-blur-sm";

export const REVIEW_STORY_ICON_SURFACE_CLASS_NAME =
  "inline-flex h-11 w-11 items-center justify-center rounded-[1.1rem] border border-border bg-control text-foreground shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.18)] backdrop-blur-sm";

export const REVIEW_STORY_PANEL_LINK_CLASS_NAME =
  "inline-flex text-xl font-semibold text-foreground underline decoration-input underline-offset-4 transition-colors hover:text-foreground";

export const getReviewStoryParkGridClassName = (count: number) => {
  if (count >= 3) {
    return "grid gap-4 md:grid-cols-2 xl:grid-cols-3";
  }

  if (count === 2) {
    return "grid gap-4 md:grid-cols-2";
  }

  return "grid gap-4";
};

interface ReviewStorySectionHeaderProps {
  badge: string;
  caption?: ReactNode;
  icon: ReactNode;
  title: ReactNode;
  titleClassName?: string;
}

export const ReviewStorySectionHeader = ({
  badge,
  caption,
  icon,
  title,
  titleClassName,
}: ReviewStorySectionHeaderProps) => (
  <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3">
      <div className={REVIEW_STORY_ICON_SURFACE_CLASS_NAME}>{icon}</div>
      <p className={REVIEW_STORY_MICRO_BADGE_CLASS_NAME}>{badge}</p>
    </div>
    <div className="space-y-3">
      <div
        className={cn(
          "text-3xl font-black tracking-tight text-foreground sm:text-5xl",
          titleClassName,
        )}
      >
        {title}
      </div>
      {caption ? <div className={REVIEW_STORY_COPY_CLASS_NAME}>{caption}</div> : null}
    </div>
  </div>
);

interface ReviewStoryPlaceCardProps {
  className?: string;
  contentClassName?: string;
  dateText: ReactNode;
  extraContent?: ReactNode;
  href: string;
  image?: ReactNode;
  linkClassName?: string;
  name: string;
  style?: CSSProperties;
}

export const ReviewStoryPlaceCard = ({
  className,
  contentClassName,
  dateText,
  extraContent,
  href,
  image,
  linkClassName,
  name,
  style,
}: ReviewStoryPlaceCardProps) => (
  <article
    className={cn(
      "overflow-hidden rounded-card border border-border bg-control shadow-[0_24px_56px_rgba(var(--shadow-rgb),0.2)]",
      "public-story-place-card",
      className,
    )}
    style={style}
  >
    {image}
    <div className={cn("space-y-3 p-5", contentClassName)}>
      <Link href={href} className={cn(REVIEW_STORY_PANEL_LINK_CLASS_NAME, linkClassName)}>
        {name}
      </Link>
      <p className="text-sm text-muted-foreground">{dateText}</p>
      {extraContent}
    </div>
  </article>
);

interface ReviewStoryFooterProps {
  browseAppLabel: string;
  footer: string;
  footerHint: string;
  footerIcon: ReactNode;
  mode: "preview" | "public";
  siteTitle: string;
}

export const ReviewStoryFooter = ({
  browseAppLabel,
  footer,
  footerHint,
  footerIcon,
  mode,
  siteTitle,
}: ReviewStoryFooterProps) => (
  <div className={cn(PUBLIC_PANEL_CLASS_NAME, "px-5 py-5")}>
    {mode === "public" ? (
      <div className="flex flex-col gap-4 sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
        <Link
          href="/"
          className="inline-flex items-center gap-3 self-start rounded-full border border-border bg-control px-3 py-2 text-foreground shadow-[0_12px_28px_rgba(var(--shadow-rgb),0.22)] backdrop-blur-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:shadow-[0_16px_32px_rgba(var(--shadow-rgb),0.38)] sm:justify-self-start"
        >
          <HeaderBrandMark className="h-10 w-10" />
          <span className="text-base font-semibold">{siteTitle}</span>
        </Link>
        <p className={cn(PUBLIC_HERO_DESCRIPTION_CLASS_NAME, "sm:text-center")}>
          {footerIcon}
          {renderMultilineText(footer)}
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-full border border-border/60 px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:justify-self-end"
        >
          {browseAppLabel}
        </Link>
      </div>
    ) : (
      <>
        <p className="text-sm text-muted-foreground">{footer}</p>
        <p className={`mt-2 ${PUBLIC_HERO_DESCRIPTION_CLASS_NAME}`}>
          {footerIcon}
          {renderMultilineText(footerHint)}
        </p>
      </>
    )}
  </div>
);

export const ReviewStoryTrails = ({
  trails,
  className,
  variant = "inline",
}: {
  trails?: { name: string }[];
  className?: string;
  variant?: "inline" | "tile";
}) => {
  const t = useTranslations("reviewStory");
  if (!trails?.length) return null;
  const label = t(trails.length === 1 ? "trailLabel" : "trailsLabel");
  const names = trails.map((trail) => trail.name).join(", ");
  if (variant === "tile") {
    return (
      <div className={className}>
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
        <p className="mt-2 text-xl font-semibold text-foreground wrap-anywhere">{names}</p>
      </div>
    );
  }
  return (
    <p className={cn("text-sm leading-6 text-muted-foreground wrap-anywhere", className)}>
      <span className="font-semibold">{label}:</span> {names}
    </p>
  );
};
