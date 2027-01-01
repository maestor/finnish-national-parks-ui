"use client";
import { useEffect } from "react";
import type { AuthSessionResponse } from "@/hooks/use-auth";
import { apiFetch } from "@/lib/api";

export const SessionWatch = () => {
  useEffect(() => {
    let active = true;
    const verify = async () => {
      const session = await apiFetch<AuthSessionResponse>("/auth/session", {
        cache: "no-store",
      }).catch(() => null);
      if (active && session?.user?.isSuperAdmin !== true) {
        document.body.hidden = true;
        window.location.replace(window.location.href);
      }
    };
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    const hide = () => {
      document.body.hidden = true;
    };
    const timer = setInterval(verify, 60000);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restored);
    window.addEventListener("focus", verify);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", verify);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("pagehide", hide);
    };
  }, []);
  return null;
};
