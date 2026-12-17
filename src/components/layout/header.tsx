"use client";

import {
  Footprints,
  House,
  LogIn,
  LogOut,
  MapPin,
  MapPinned,
  Menu,
  Settings,
  TentTree,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LoginLink } from "@/components/auth/login-link";
import { HeaderBrandMark } from "@/components/layout/header-brand-mark";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/cn";
import { appRoutePatterns, appRoutes, normalizeAppPath } from "@/lib/routes";
import { HomeParkSearch } from "./home-park-search";
import { ThemeToggle } from "./theme-toggle";

const DESKTOP_NAV_LINK_CLASS =
  "inline-flex items-center rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const DESKTOP_ACTIVE_NAV_LINK_CLASS = "bg-control text-foreground shadow-sm";
const DESKTOP_ICON_BUTTON_CLASS =
  "inline-flex h-9 w-9 items-center justify-center rounded-full border border-input bg-control text-icon [&_.lucide]:stroke-[2.25] shadow-[0_10px_24px_rgba(var(--shadow-rgb),0.2)] backdrop-blur-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:shadow-[0_16px_32px_rgba(var(--shadow-rgb),0.34)]";
const MOBILE_SHEET_ITEM_CLASS =
  "flex w-full items-center gap-3 [&_.lucide]:text-icon [&_.lucide]:stroke-[2.25] rounded-[1.35rem] border border-transparent px-3 py-3 text-left text-sm font-medium text-foreground transition-colors hover:border-border hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const MOBILE_TOPBAR_ICON_BUTTON_CLASS =
  "inline-flex h-11 w-11 items-center justify-center rounded-full border border-input bg-control text-icon [&_.lucide]:stroke-[2.25] shadow-[0_12px_28px_rgba(var(--shadow-rgb),0.22)] backdrop-blur-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:shadow-[0_16px_32px_rgba(var(--shadow-rgb),0.38)]";
const MOBILE_MENU_ANIMATION_MS = 180;
const HEADER_HIDE_SCROLL_THRESHOLD_PX = 96;
const HEADER_SCROLL_DELTA_THRESHOLD_PX = 12;
const PAGE_STICKY_NAV_TOP_VISIBLE = "3.5rem";
const PAGE_STICKY_NAV_TOP_HIDDEN = "0rem";
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

interface DesktopNavItem {
  ariaCurrent?: "page" | "location";
  href: string;
  isCurrent: boolean;
  label: string;
}

export const Header = () => {
  const t = useTranslations("layout");
  const auth = useAuth();
  const pathname = usePathname();
  const normalizedPathname = normalizeAppPath(pathname);
  const isControlPanel = appRoutePatterns.isControlPanelPath(pathname);
  const isPublicVisitsPath = appRoutePatterns.isVisitsPath(pathname);
  const isPublicTripsPath = appRoutePatterns.isTripsPath(pathname);
  const isDateRangeReviewSharePage = appRoutePatterns.isDateRangeReviewSharePath(pathname);
  const isYearReviewSharePage = appRoutePatterns.isYearReviewSharePath(pathname);
  const isImmersiveSharePage = isDateRangeReviewSharePage || isYearReviewSharePage;
  const [isMobileMenuMounted, setIsMobileMenuMounted] = useState(false);
  const [isMobileMenuVisible, setIsMobileMenuVisible] = useState(false);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const openAnimationFrameRef = useRef<number | null>(null);
  const lastScrollYRef = useRef(0);
  const hasUserScrollIntentRef = useRef(true);

  const openMobileMenu = () => {
    if (openAnimationFrameRef.current !== null) {
      cancelAnimationFrame(openAnimationFrameRef.current);
      openAnimationFrameRef.current = null;
    }

    setIsMobileMenuMounted(true);
    openAnimationFrameRef.current = requestAnimationFrame(() => {
      setIsMobileMenuVisible(true);
      openAnimationFrameRef.current = null;
    });
  };

  const closeMobileMenu = useCallback(() => {
    if (openAnimationFrameRef.current !== null) {
      cancelAnimationFrame(openAnimationFrameRef.current);
      openAnimationFrameRef.current = null;
    }

    setIsMobileMenuVisible(false);
  }, []);

  useEffect(() => {
    if (!isMobileMenuMounted) {
      return;
    }

    if (isMobileMenuVisible) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setIsMobileMenuMounted(false);
    }, MOBILE_MENU_ANIMATION_MS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isMobileMenuMounted, isMobileMenuVisible]);

  useEffect(() => {
    if (!isMobileMenuVisible) {
      return;
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMobileMenu();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeMobileMenu, isMobileMenuVisible]);

  useEffect(() => {
    return () => {
      if (openAnimationFrameRef.current !== null) {
        cancelAnimationFrame(openAnimationFrameRef.current);
      }
    };
  }, []);

  useEffect(() => {
    void pathname;
    setIsHeaderVisible(!isImmersiveSharePage);
    lastScrollYRef.current = window.scrollY;
    hasUserScrollIntentRef.current = window.location.hash === "";
  }, [isImmersiveSharePage, pathname]);

  useEffect(() => {
    if (isImmersiveSharePage) {
      setIsHeaderVisible(false);
      return;
    }

    if (isMobileMenuVisible) {
      setIsHeaderVisible(true);
      return;
    }

    const handleScroll = () => {
      const currentScrollY = Math.max(window.scrollY, 0);
      // Native fragment scrolling and hydration corrections are not user gestures.
      if (!hasUserScrollIntentRef.current) {
        lastScrollYRef.current = currentScrollY;
        return;
      }
      const scrollDelta = currentScrollY - lastScrollYRef.current;

      if (Math.abs(scrollDelta) < HEADER_SCROLL_DELTA_THRESHOLD_PX) {
        return;
      }

      const shouldShowHeader = currentScrollY <= HEADER_HIDE_SCROLL_THRESHOLD_PX || scrollDelta < 0;

      setIsHeaderVisible((current) => (current === shouldShowHeader ? current : shouldShowHeader));
      lastScrollYRef.current = currentScrollY;
    };

    const handleUserScrollIntent = () => {
      hasUserScrollIntentRef.current = true;
    };
    const handleScrollKey = (event: KeyboardEvent) => {
      if (
        !SCROLL_KEYS.has(event.key) ||
        event.defaultPrevented ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.closest("input, textarea, select")))
      ) {
        return;
      }
      handleUserScrollIntent();
    };

    lastScrollYRef.current = window.scrollY;
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", handleUserScrollIntent, { passive: true });
    window.addEventListener("touchmove", handleUserScrollIntent, { passive: true });
    window.addEventListener("pointerdown", handleUserScrollIntent, { passive: true });
    window.addEventListener("keydown", handleScrollKey);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", handleUserScrollIntent);
      window.removeEventListener("touchmove", handleUserScrollIntent);
      window.removeEventListener("pointerdown", handleUserScrollIntent);
      window.removeEventListener("keydown", handleScrollKey);
    };
  }, [isImmersiveSharePage, isMobileMenuVisible]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--page-sticky-nav-top",
      isImmersiveSharePage
        ? PAGE_STICKY_NAV_TOP_HIDDEN
        : isHeaderVisible
          ? PAGE_STICKY_NAV_TOP_VISIBLE
          : PAGE_STICKY_NAV_TOP_HIDDEN,
    );

    return () => {
      document.documentElement.style.removeProperty("--page-sticky-nav-top");
    };
  }, [isHeaderVisible, isImmersiveSharePage]);

  const desktopNavItems = useMemo<DesktopNavItem[]>(
    () => [
      {
        href: appRoutes.parks,
        label: t("nav.map"),
        isCurrent: normalizedPathname === appRoutes.parks,
        ariaCurrent: normalizedPathname === appRoutes.parks ? "page" : undefined,
      },
      {
        href: appRoutes.visits,
        label: t("nav.visits"),
        isCurrent: isPublicVisitsPath,
        ariaCurrent:
          normalizedPathname === appRoutes.visits
            ? "page"
            : isPublicVisitsPath
              ? "location"
              : undefined,
      },
      {
        href: appRoutes.trips,
        label: t("nav.trips"),
        isCurrent: isPublicTripsPath,
        ariaCurrent:
          normalizedPathname === appRoutes.trips
            ? "page"
            : isPublicTripsPath
              ? "location"
              : undefined,
      },
      {
        href: appRoutes.tripPlanner,
        label: t("nav.tripPlanner"),
        isCurrent: normalizedPathname === appRoutes.tripPlanner,
        ariaCurrent: normalizedPathname === appRoutes.tripPlanner ? "page" : undefined,
      },
      ...(auth.isAuthenticated
        ? [
            {
              href: appRoutes.controlPanel.root,
              label: t("nav.controlPanel"),
              isCurrent: isControlPanel,
              ariaCurrent: isControlPanel ? ("page" as const) : undefined,
            },
          ]
        : []),
    ],
    [
      auth.isAuthenticated,
      isControlPanel,
      isPublicTripsPath,
      isPublicVisitsPath,
      normalizedPathname,
      t,
    ],
  );

  if (isImmersiveSharePage) {
    return null;
  }

  const mobileMenu =
    isMobileMenuMounted && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-50 flex items-start justify-end p-2 md:hidden">
            <button
              type="button"
              className={cn(
                "absolute inset-0 theme-overlay backdrop-blur-[2px] transition-opacity duration-180 ease-out motion-reduce:transition-none",
                isMobileMenuVisible ? "opacity-100" : "opacity-0",
              )}
              onClick={closeMobileMenu}
              aria-label={t("nav.closeMenu")}
            />
            <dialog
              open
              id="mobile-header-menu"
              aria-modal="true"
              aria-labelledby="mobile-header-menu-title"
              className={cn(
                "relative inset-auto m-0 flex h-[calc(100dvh-1rem)] w-[min(22rem,calc(100vw-1rem))] max-w-none flex-col gap-4 overflow-hidden rounded-[2rem] border border-border bg-control p-4 shadow-[0_32px_72px_rgba(var(--shadow-rgb),0.3)] backdrop-blur-2xl transition-transform duration-180 ease-out motion-reduce:transition-none dark:shadow-[0_36px_76px_rgba(var(--shadow-rgb),0.48)]",
                isMobileMenuVisible ? "translate-x-0" : "translate-x-full",
              )}
            >
              <div className="rounded-[1.6rem] border border-border theme-memory p-3 shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.45)] dark:shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.08)]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <HeaderBrandMark className="h-10 w-10" />
                    <div className="min-w-0">
                      <p id="mobile-header-menu-title" className="truncate text-base font-semibold">
                        {t("nav.menu")}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">{t("siteTitle")}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeMobileMenu}
                    className={MOBILE_TOPBAR_ICON_BUTTON_CLASS}
                    aria-label={t("nav.closeMenu")}
                  >
                    <X className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="rounded-[1.6rem] border border-border bg-control p-2 shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.42)] dark:shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.06)]">
                <nav className="flex flex-col gap-1">
                  <Link
                    href={appRoutes.home}
                    className={MOBILE_SHEET_ITEM_CLASS}
                    onClick={closeMobileMenu}
                  >
                    <House className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("nav.home")}</span>
                  </Link>
                  <Link
                    href={appRoutes.parks}
                    prefetch={false}
                    className={MOBILE_SHEET_ITEM_CLASS}
                    onClick={closeMobileMenu}
                  >
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("nav.map")}</span>
                  </Link>
                  <Link
                    href={appRoutes.visits}
                    prefetch={false}
                    className={MOBILE_SHEET_ITEM_CLASS}
                    onClick={closeMobileMenu}
                  >
                    <Footprints className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("nav.visits")}</span>
                  </Link>
                  <Link
                    href={appRoutes.trips}
                    prefetch={false}
                    className={MOBILE_SHEET_ITEM_CLASS}
                    onClick={closeMobileMenu}
                  >
                    <TentTree className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("nav.trips")}</span>
                  </Link>
                  <Link
                    href={appRoutes.tripPlanner}
                    prefetch={false}
                    className={MOBILE_SHEET_ITEM_CLASS}
                    onClick={closeMobileMenu}
                  >
                    <MapPinned className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("nav.tripPlanner")}</span>
                  </Link>
                  {auth.isAuthenticated === true && (
                    <Link
                      href={appRoutes.controlPanel.root}
                      className={MOBILE_SHEET_ITEM_CLASS}
                      onClick={closeMobileMenu}
                    >
                      <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t("nav.controlPanel")}</span>
                    </Link>
                  )}
                </nav>
              </div>

              <div className="rounded-[1.6rem] border border-border bg-control p-2 shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.42)] dark:shadow-[inset_0_1px_0_rgba(var(--highlight-rgb),0.06)]">
                <div className="flex flex-col gap-1">
                  <ThemeToggle
                    showLabel
                    className={MOBILE_SHEET_ITEM_CLASS}
                    onToggle={closeMobileMenu}
                  />
                  {!auth.isLoading &&
                    (auth.isAuthenticated ? (
                      <button
                        type="button"
                        onClick={() => {
                          closeMobileMenu();
                          auth.logout();
                        }}
                        className={MOBILE_SHEET_ITEM_CLASS}
                      >
                        <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t("nav.logout")}</span>
                      </button>
                    ) : (
                      <LoginLink
                        returnToCurrentPage
                        className={MOBILE_SHEET_ITEM_CLASS}
                        onClick={closeMobileMenu}
                      >
                        <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t("nav.login")}</span>
                      </LoginLink>
                    ))}
                </div>
              </div>
            </dialog>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 w-full border-b border-border/70 bg-background/90 backdrop-blur transition-transform duration-300 ease-out motion-reduce:transition-none supports-[backdrop-filter]:bg-background/70",
          isHeaderVisible ? "translate-y-0" : "-translate-y-full",
        )}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 theme-header" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.22),transparent_32%)]"
        />
        <div className="relative container mx-auto flex h-14 items-center gap-2 px-4 md:gap-3">
          <Link
            href={appRoutes.home}
            className="flex min-w-0 items-center gap-3 rounded-full border border-border bg-control py-1 pl-2 pr-3 text-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-accent"
          >
            <HeaderBrandMark testId="header-brand-mark" />
            <span className="truncate font-bold tracking-tight">{t("siteTitle")}</span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {desktopNavItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={
                  item.href === appRoutes.parks ||
                  item.href === appRoutes.visits ||
                  item.href === appRoutes.tripPlanner
                    ? false
                    : undefined
                }
                aria-current={item.ariaCurrent}
                className={cn(
                  DESKTOP_NAV_LINK_CLASS,
                  item.isCurrent && DESKTOP_ACTIVE_NAV_LINK_CLASS,
                )}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
            <div className="min-w-0 md:flex-1 md:max-w-md">
              <HomeParkSearch />
            </div>
            <button
              type="button"
              onClick={openMobileMenu}
              className={cn(MOBILE_TOPBAR_ICON_BUTTON_CLASS, "md:hidden")}
              aria-label={t("nav.menu")}
              aria-expanded={isMobileMenuVisible}
              aria-controls="mobile-header-menu"
            >
              <Menu className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
            </button>

            <div className="hidden items-center gap-2 md:flex">
              <ThemeToggle className={DESKTOP_ICON_BUTTON_CLASS} />
              {!auth.isLoading &&
                (auth.isAuthenticated ? (
                  <button
                    type="button"
                    onClick={auth.logout}
                    className={cn(DESKTOP_ICON_BUTTON_CLASS, "cursor-pointer")}
                    aria-label={t("nav.logout")}
                    title={t("nav.logout")}
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <LoginLink
                    returnToCurrentPage
                    className={DESKTOP_ICON_BUTTON_CLASS}
                    ariaLabel={t("nav.login")}
                    title={t("nav.login")}
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                  </LoginLink>
                ))}
            </div>
          </div>
        </div>
      </header>

      {mobileMenu}
    </>
  );
};
