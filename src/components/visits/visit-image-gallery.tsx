"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
} from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AppImage } from "@/components/ui/app-image";
import { cn } from "@/lib/cn";
import type { VisitImage } from "@/lib/parks";
import styles from "./visit-image-gallery.module.css";

interface VisitImageGalleryProps {
  images: VisitImage[];
  privateMedia?: boolean;
  className?: string;
  dialogLabel?: string;
  centerThumbnailsWhenStatic?: boolean;
  thumbnailLayout?: "carousel" | "grid";
  getThumbnailProps?: (image: VisitImage, index: number) => HTMLAttributes<HTMLDivElement>;
  getThumbnailButtonProps?: (
    image: VisitImage,
    index: number,
  ) => ButtonHTMLAttributes<HTMLButtonElement>;
  onThumbnailClick?: (
    image: VisitImage,
    index: number,
    event: MouseEvent<HTMLButtonElement>,
  ) => void;
  renderThumbnailOverlay?: (image: VisitImage, index: number) => ReactNode;
}

const THUMBNAIL_SCROLL_AMOUNT = 320;
const SWIPE_THRESHOLD = 48;
const LIGHTBOX_BUTTON_CLASS =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-input bg-hero text-hero-foreground transition-colors hover:bg-hero/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-focus";

interface LightboxSlide {
  index: number;
  transition?: { fromIndex: number; direction: -1 | 1 };
}

export const VisitImageGallery = ({
  images,
  privateMedia = false,
  className,
  dialogLabel,
  centerThumbnailsWhenStatic = false,
  thumbnailLayout = "carousel",
  getThumbnailProps,
  getThumbnailButtonProps,
  onThumbnailClick,
  renderThumbnailOverlay,
}: VisitImageGalleryProps) => {
  const t = useTranslations("imageGallery");
  const [slide, setSlide] = useState<LightboxSlide | null>(null);
  const [canScrollThumbnails, setCanScrollThumbnails] = useState(false);
  const hasMultipleImages = images.length > 1;
  const usesCarouselLayout = thumbnailLayout === "carousel";
  const shouldShowCarouselButtons = usesCarouselLayout === true && canScrollThumbnails === true;
  const hasThumbnailOverlay = renderThumbnailOverlay !== undefined;
  const thumbnailsRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedElementRef = useRef<HTMLElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isLightboxOpen = slide !== null && images[slide.index] !== undefined;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isLightboxOpen || !dialog) {
      return;
    }

    const opener = previouslyFocusedElementRef.current;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    closeButtonRef.current?.focus();

    return () => {
      dialog.close();
      document.body.style.overflow = originalOverflow;
      opener?.focus();
    };
  }, [isLightboxOpen]);

  useEffect(() => {
    if (!usesCarouselLayout) {
      setCanScrollThumbnails(false);
      return;
    }

    const node = thumbnailsRef.current;
    if (!node) {
      return;
    }

    const updateScrollableState = () => {
      setCanScrollThumbnails(node.scrollWidth - node.clientWidth > 8);
    };

    updateScrollableState();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateScrollableState);
      return () => {
        window.removeEventListener("resize", updateScrollableState);
      };
    }

    const resizeObserver = new ResizeObserver(() => {
      updateScrollableState();
    });

    resizeObserver.observe(node);
    window.addEventListener("resize", updateScrollableState);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateScrollableState);
    };
  }, [usesCarouselLayout]);

  const moveSlide = (direction: -1 | 1) => {
    setSlide(
      (current) =>
        current && {
          index: (current.index + direction + images.length) % images.length,
          transition: { fromIndex: current.index, direction },
        },
    );
  };

  const closeLightbox = () => {
    touchStartRef.current = null;
    setSlide(null);
  };

  const handleLightboxKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (hasMultipleImages && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      moveSlide(event.key === "ArrowLeft" ? -1 : 1);
    }
  };

  const scrollThumbnails = (direction: "previous" | "next") => {
    const node = thumbnailsRef.current;
    if (!node) {
      return;
    }

    node.scrollBy({
      left: direction === "previous" ? -THUMBNAIL_SCROLL_AMOUNT : THUMBNAIL_SCROLL_AMOUNT,
      behavior: "smooth",
    });
  };

  const handleLightboxTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    const touch = event.changedTouches[0];
    if (!touch) {
      return;
    }

    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleLightboxTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    if (!hasMultipleImages || !touchStartRef.current) {
      touchStartRef.current = null;
      return;
    }

    const touch = event.changedTouches[0];
    if (!touch) {
      touchStartRef.current = null;
      return;
    }

    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(deltaX) < SWIPE_THRESHOLD || Math.abs(deltaY) > Math.abs(deltaX)) {
      return;
    }

    moveSlide(deltaX < 0 ? 1 : -1);
  };

  const lightbox =
    isLightboxOpen && slide && typeof document !== "undefined"
      ? createPortal(
          <dialog
            ref={dialogRef}
            aria-label={dialogLabel ?? t("dialogLabel")}
            aria-modal="true"
            onKeyDown={handleLightboxKeyDown}
            onCancel={(event) => {
              event.preventDefault();
              closeLightbox();
            }}
            className="fixed inset-0 m-0 h-dvh w-full max-h-none max-w-none overflow-hidden border-none bg-transparent p-0 backdrop:bg-transparent"
          >
            <button
              type="button"
              tabIndex={-1}
              className="theme-overlay absolute inset-0 backdrop-blur-md"
              onClick={closeLightbox}
              aria-label={t("closeBackdrop")}
            />
            <div className="pointer-events-none relative grid h-full place-items-center px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-6">
              <div className="pointer-events-auto relative flex h-full max-h-200 w-full max-w-6xl flex-col rounded-2xl border border-input bg-hero p-2 text-hero-foreground shadow-panel sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:grid-rows-[auto_minmax(0,1fr)] sm:gap-2 sm:rounded-[2rem] sm:p-3">
                <div className="flex h-11 shrink-0 justify-end sm:col-span-3">
                  <button
                    type="button"
                    ref={closeButtonRef}
                    onClick={closeLightbox}
                    className={LIGHTBOX_BUTTON_CLASS}
                    aria-label={t("close")}
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </div>

                <div
                  className="relative my-2 min-h-0 flex-1 touch-pan-y touch-pinch-zoom overflow-hidden rounded-xl sm:col-start-2 sm:row-start-2 sm:m-0"
                  data-direction={slide.transition?.direction === -1 ? "previous" : "next"}
                  onTouchStart={handleLightboxTouchStart}
                  onTouchEnd={handleLightboxTouchEnd}
                >
                  {[slide.transition?.fromIndex, slide.index].map((index) => {
                    if (index === undefined || !images[index]) return null;

                    const image = images[index];
                    const isActive = index === slide.index;
                    return (
                      <div
                        key={image.id}
                        aria-hidden={!isActive}
                        className={cn(
                          "absolute inset-0",
                          slide.transition && (isActive ? styles.entering : styles.leaving),
                        )}
                      >
                        <AppImage
                          src={image.thumbUrl}
                          alt=""
                          fill
                          sizes="(max-width: 640px) 100vw, 1024px"
                          unoptimized
                          privateMedia={privateMedia}
                          draggable={false}
                          className="object-contain select-none"
                        />
                        <AppImage
                          src={image.fullUrl}
                          alt={t("activeImage", { index: index + 1 })}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1152px) 90vw, 1024px"
                          loading="eager"
                          privateMedia={privateMedia}
                          draggable={false}
                          className="object-contain select-none"
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="flex shrink-0 items-center justify-center gap-3 sm:contents">
                  {hasMultipleImages && (
                    <button
                      type="button"
                      onClick={() => moveSlide(-1)}
                      className={cn(
                        LIGHTBOX_BUTTON_CLASS,
                        "sm:col-start-1 sm:row-start-2 sm:self-center",
                      )}
                      aria-label={t("previous")}
                    >
                      <ChevronLeft className="size-5" aria-hidden="true" />
                    </button>
                  )}
                  <p
                    role="status"
                    className="rounded-full border border-input px-3 py-1 text-center text-sm tabular-nums sm:absolute sm:left-4 sm:top-5"
                  >
                    {t("position", { current: slide.index + 1, total: images.length })}
                  </p>
                  {hasMultipleImages && (
                    <button
                      type="button"
                      onClick={() => moveSlide(1)}
                      className={cn(
                        LIGHTBOX_BUTTON_CLASS,
                        "sm:col-start-3 sm:row-start-2 sm:self-center",
                      )}
                      aria-label={t("next")}
                    >
                      <ChevronRight className="size-5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </dialog>,
          document.body,
        )
      : null;

  return (
    <>
      <div className={cn("space-y-3", className)}>
        <div className="relative">
          {shouldShowCarouselButtons === true && (
            <>
              <button
                type="button"
                onClick={() => scrollThumbnails("previous")}
                className="absolute left-2 top-1/2 z-10 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-sm backdrop-blur transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-focus"
                aria-label={t("scrollPrevious")}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollThumbnails("next")}
                className="absolute right-2 top-1/2 z-10 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-sm backdrop-blur transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-focus"
                aria-label={t("scrollNext")}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}

          <div
            ref={thumbnailsRef}
            className={cn(
              usesCarouselLayout
                ? "flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 pt-0.5"
                : "flex flex-wrap gap-3",
              usesCarouselLayout &&
                (canScrollThumbnails || !centerThumbnailsWhenStatic
                  ? "justify-start px-0.5"
                  : "justify-center px-0.5"),
              usesCarouselLayout && canScrollThumbnails && "px-10",
            )}
          >
            {images.map((image, index) => {
              const thumbnailProps = getThumbnailProps?.(image, index);
              const thumbnailButtonProps = getThumbnailButtonProps?.(image, index);

              return (
                <div
                  key={image.id}
                  {...thumbnailProps}
                  className={cn(
                    "group relative",
                    usesCarouselLayout
                      ? "w-28 shrink-0 snap-start sm:w-32 md:w-36"
                      : "w-28 shrink-0 sm:w-32",
                    thumbnailProps?.className,
                  )}
                >
                  <button
                    type="button"
                    {...thumbnailButtonProps}
                    onClick={(event) => {
                      thumbnailButtonProps?.onClick?.(event);
                      if (event.defaultPrevented) {
                        return;
                      }

                      onThumbnailClick?.(image, index, event);
                      if (event.defaultPrevented) {
                        return;
                      }

                      previouslyFocusedElementRef.current = event.currentTarget;
                      setSlide({ index });
                    }}
                    className={cn(
                      "block w-full overflow-hidden rounded-xl border bg-muted text-left shadow-sm transition-transform hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-focus focus-visible:ring-offset-2",
                      thumbnailButtonProps?.className,
                    )}
                    aria-label={t("open", { index: index + 1 })}
                  >
                    <div className="relative aspect-square h-full w-full">
                      <AppImage
                        src={image.thumbUrl}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 112px, 144px"
                        className="object-cover"
                        draggable={false}
                        unoptimized
                        privateMedia={privateMedia}
                      />
                    </div>
                  </button>
                  {hasThumbnailOverlay && (
                    <div className="pointer-events-none absolute inset-0">
                      {renderThumbnailOverlay(image, index)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {lightbox}
    </>
  );
};
