import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { AuthUser } from "@/hooks/use-auth";
import { ApiError, apiAuthFetch } from "@/lib/api";
import { appRoutes } from "@/lib/routes";

export const privateOptions = { cache: "no-store", redirect: "error" } as const;
export const checkAccess = async (path: string) => {
  const h = await headers();
  if (h.has("next-router-prefetch") || h.get("purpose") === "prefetch") return <></>;
  const user = await apiAuthFetch<AuthUser>("/auth/me", privateOptions).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) redirect(appRoutes.login);
    return null;
  });
  if (user?.isSuperAdmin === true) return null;
  const t = await getTranslations("system");
  return (
    <p role="alert">
      {user ? (
        t("denied")
      ) : (
        <>
          {t("error")}{" "}
          <a className="text-link underline" href={path}>
            {t("retry")}
          </a>
        </>
      )}
    </p>
  );
};
