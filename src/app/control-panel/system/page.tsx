import { getTranslations } from "next-intl/server";
import { AppBreadcrumbs } from "@/components/layout/app-breadcrumbs";
import { PANEL_SURFACE_CLASS_NAME } from "@/components/ui/theme-styles";
import { appRoutes } from "@/lib/routes";
import { checkAccess } from "./access";

const routes = appRoutes.controlPanel;
const SystemPage = async () => {
  const denial = await checkAccess(routes.system);
  if (denial) return denial;
  const t = await getTranslations();
  const groups = [
    [
      "system.monitor",
      [
        [routes.performance, "system.performance"],
        [routes.architecture, "system.architecture"],
      ],
    ],
    [
      "system.maintenance",
      [
        [routes.admins, "controlPanel.adminUsers.title"],
        [routes.cache, "controlPanel.cacheManagement.title"],
      ],
    ],
  ] as const;
  return (
    <div className="space-y-6">
      <AppBreadcrumbs path={routes.system} />
      <h1 className="text-3xl font-bold">{t("system.system")}</h1>
      {groups.map(([title, links]) => (
        <section key={title}>
          <h2 className="mb-3 text-xl font-semibold">{t(title)}</h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {links.map(([href, label]) => (
              <a
                key={href}
                href={href}
                className={`${PANEL_SURFACE_CLASS_NAME} rounded-panel p-5 text-link hover:underline`}
              >
                {t(label)} →
              </a>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};
export default SystemPage;
