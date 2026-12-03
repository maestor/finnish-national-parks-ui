"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { appRoutes, normalizeAppPath } from "@/lib/routes";
import { SearchParamsObserver } from "./search-params-observer";

export interface HomeParkFocusRequest {
  requestId: number;
  slug: string;
}

interface HomeMapControlsContextValue {
  isMobileFiltersOpen: boolean;
  homeParkFocusRequest: HomeParkFocusRequest | null;
  toggleMobileFilters: () => void;
  closeMobileFilters: () => void;
  focusParkOnHome: (slug: string) => void;
  clearHomeParkFocusRequest: (requestId?: number) => void;
}

const HomeMapControlsContext = createContext<HomeMapControlsContextValue>({
  isMobileFiltersOpen: false,
  homeParkFocusRequest: null,
  toggleMobileFilters: () => {},
  closeMobileFilters: () => {},
  focusParkOnHome: () => {},
  clearHomeParkFocusRequest: () => {},
});

export const HomeMapControlsProvider = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  const pathname = usePathname();
  const normalizedPathname = normalizeAppPath(pathname);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const searchParams = useMemo(() => new URLSearchParams(query), [query]);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [homeParkFocusRequest, setHomeParkFocusRequest] = useState<HomeParkFocusRequest | null>(
    null,
  );
  const nextHomeParkFocusRequestIdRef = useRef(0);
  const pendingHomeParkFocusRequestIdRef = useRef<number | null>(null);
  const lastHandledParkParamRef = useRef<string | null>(null);
  const pendingParkParamCleanupRef = useRef<string | null>(null);

  const closeMobileFilters = useCallback(() => {
    setIsMobileFiltersOpen(false);
  }, []);

  const toggleMobileFilters = useCallback(() => {
    setIsMobileFiltersOpen((current) => !current);
  }, []);

  const focusParkOnHome = useCallback((slug: string) => {
    const requestId = ++nextHomeParkFocusRequestIdRef.current;
    pendingHomeParkFocusRequestIdRef.current = requestId;

    setHomeParkFocusRequest({ requestId, slug });
  }, []);

  const clearHomeParkFocusRequest = useCallback(
    (requestId?: number) => {
      if (requestId !== undefined && pendingHomeParkFocusRequestIdRef.current !== requestId) {
        return;
      }

      pendingHomeParkFocusRequestIdRef.current = null;
      setHomeParkFocusRequest(null);

      if (normalizedPathname !== appRoutes.parks || !pendingParkParamCleanupRef.current) {
        return;
      }

      const nextSearchParams = new URLSearchParams(searchParams.toString());
      nextSearchParams.delete("park");
      const nextSearch = nextSearchParams.toString();

      pendingParkParamCleanupRef.current = null;
      router.replace(nextSearch ? `${appRoutes.parks}?${nextSearch}` : appRoutes.parks, {
        scroll: false,
      });
    },
    [normalizedPathname, router, searchParams],
  );

  useEffect(() => {
    const parkSlug = normalizedPathname === appRoutes.parks ? searchParams.get("park") : null;

    if (!parkSlug) {
      lastHandledParkParamRef.current = null;
      pendingParkParamCleanupRef.current = null;
      return;
    }

    if (lastHandledParkParamRef.current === parkSlug) {
      return;
    }

    lastHandledParkParamRef.current = parkSlug;
    pendingParkParamCleanupRef.current = parkSlug;
    focusParkOnHome(parkSlug);
  }, [focusParkOnHome, normalizedPathname, searchParams]);

  return (
    <HomeMapControlsContext.Provider
      value={{
        isMobileFiltersOpen,
        homeParkFocusRequest,
        toggleMobileFilters,
        closeMobileFilters,
        focusParkOnHome,
        clearHomeParkFocusRequest,
      }}
    >
      <SearchParamsObserver onChange={setQuery} />
      {children}
    </HomeMapControlsContext.Provider>
  );
};

export const useHomeMapControls = () => useContext(HomeMapControlsContext);
