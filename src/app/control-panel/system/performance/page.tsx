import { getTranslations } from "next-intl/server";
import { AppBreadcrumbs } from "@/components/layout/app-breadcrumbs";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { SelectionDetails } from "@/components/ui/selection-details";
import { PANEL_SURFACE_CLASS_NAME } from "@/components/ui/theme-styles";
import { apiAuthFetch } from "@/lib/api";
import type { paths } from "@/lib/api-types";
import { appRoutes } from "@/lib/routes";
import { checkAccess, privateOptions } from "../access";
import { SessionWatch } from "../session-watch";
import { Dispatch } from "./dispatch";

type Overview =
  paths["/api/admin/performance"]["get"]["responses"][200]["content"]["application/json"];
type Run =
  paths["/api/admin/performance/runs/{id}"]["get"]["responses"][200]["content"]["application/json"];
const path = appRoutes.controlPanel.performance;
const options = {
  days: ["7", "30", "90", "365"],
  source: ["scheduled", "manual", "fixture"],
  profile: ["desktop", "mobile", "http", "fixture"],
  scenario: [
    "home",
    "map",
    "visits",
    "park",
    "parkVisits",
    "archive",
    "trip",
    "planner",
    "cache",
    "build",
  ],
  phase: ["first", "repeat", "probe", "isolated"],
};
const date = (v: string) => new Date(v).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki" });
const format = (v: number | null) =>
  v === null ? "—" : v.toLocaleString("fi-FI", { maximumFractionDigits: 3 });
const PerformancePage = async ({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) => {
  const denial = await checkAccess(path);
  if (denial) return denial;
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const [field, values] of Object.entries(options))
    if (values.includes(query[field])) params.set(field, query[field]);
  const t = await getTranslations("systemPrivate");
  const result = await apiAuthFetch<Overview>(
    "/api/admin/performance?" + params,
    privateOptions,
  ).catch(() => null);
  const retry = (
    <a className="text-link underline" href={path}>
      {t("retry")}
    </a>
  );
  if (!result)
    return (
      <p role="alert">
        {t("error")} {retry}
      </p>
    );
  const { history, lastSuccess, stale, observations, dispatch, enabled } = result;
  const latest = history[0];
  const readiness = latest?.rows.filter((r) => r.metric === "ready") ?? [];
  const selected = history.find((r) => r.id === query.run);
  const detail =
    selected && /^\d+$/.test(selected.id)
      ? await apiAuthFetch<Run>("/api/admin/performance/runs/" + selected.id, privateOptions).catch(
          () => null,
        )
      : null;
  const heading = "text-xl font-semibold";
  type Row = Overview["history"][number]["rows"][number];
  const categories: Record<string, (row: Row) => boolean> = {
    ui: (r) => r.metric === "ready" && ["mobile", "desktop"].includes(r.profile),
    api: (r) => r.metric === "ready" && r.profile === "http",
    cache: (r) => r.metric === "passed",
    media: (r) => r.metric === "images",
    maps: (r) => r.scenario === "map" && r.metric === "ready" && r.profile !== "http",
    database: (r) => r.metric === "db",
  };
  return (
    <div className="space-y-5 wrap-anywhere">
      <SessionWatch />
      <AppBreadcrumbs path={path} />
      <h1 className="text-3xl font-bold">{t("performance")}</h1>
      <section className={`${PANEL_SURFACE_CLASS_NAME} space-y-2 rounded-panel p-5`}>
        <h2 className={heading}>{t("latest")}</h2>
        {latest ? (
          <>
            <p>
              {date(latest.at)} · {t(latest.status)} · {t(latest.source)} · {t(latest.environment)}{" "}
              · {format(latest.durationMs)} ms
            </p>
            <p>
              {[...new Set(latest.rows.map((r) => t(r.profile)))].join(", ")} · {t("browser")}{" "}
              {latest.browser ?? "—"} · {latest.runner} · {t(latest.bucket)}
            </p>
            <p>
              {t("samples")} {readiness.reduce((n, r) => n + r.count + r.failures, 0)} ·{" "}
              {t("failures")} {readiness.reduce((n, r) => n + r.failures, 0)}
            </p>
            <p>
              UI {latest.uiRevision ?? "—"} · API {latest.apiRevision ?? "—"}
            </p>
          </>
        ) : (
          <p>{t("empty")}</p>
        )}
        <p>
          {t("success")} {lastSuccess ? date(lastSuccess.at) : "—"}
        </p>
        <p>
          {t("lastScheduled")} {result.lastScheduled ? date(result.lastScheduled.at) : "—"}
        </p>
        {!!stale && <p role="status">{t("stale")}</p>}
        {!!enabled && (
          <Dispatch
            busy={dispatch === "queued" || dispatch === "running"}
            start={t("start")}
            error={t("error")}
          />
        )}
        {!!dispatch && <p role="status">{t(dispatch)}</p>}
      </section>
      <h2 className={heading}>{t("notes")}</h2>
      {!observations.length && <p>{t("none")}</p>}
      {observations.map((r) => (
        <p key={[r.profile, r.scenario, r.phase, r.metric].join()}>
          <a
            className="text-link underline"
            href={`?${new URLSearchParams({ ...Object.fromEntries(params), scenario: r.scenario, profile: r.profile, phase: r.phase, run: latest.id })}#samples`}
          >
            {t(r.scenario)} · {t(r.profile)} · {t(r.phase)}
          </a>{" "}
          {t(r.level)} · {t(r.metric)} {format(r.previous)} → {format(r.median)} {t(r.unit)}.{" "}
          {t(
            r.profile === "http"
              ? "checkApi"
              : r.metric === "images"
                ? "checkImages"
                : r.scenario === "map"
                  ? "checkMap"
                  : "checkPage",
          )}
        </p>
      ))}
      <h2 className={heading}>{t("categories")}</h2>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Object.entries(categories).map(([category, match]) => {
          const row = latest?.rows.find(match);
          const trend =
            row &&
            observations.find(
              (r) =>
                r.phase === row.phase &&
                r.profile === row.profile &&
                r.scenario === row.scenario &&
                r.metric === row.metric,
            );
          return (
            <div key={category} className={`${PANEL_SURFACE_CLASS_NAME} rounded-panel p-4`}>
              <dt className="font-semibold">{t(category)}</dt>
              <dd>
                {row ? (
                  <>
                    {t(row.scenario)} · {t(row.profile)}
                    <br />
                    {t(row.metric)} {format(row.median)} {t(row.unit)} · {t("target")}{" "}
                    {format(row.target)}
                    {!!trend && (
                      <>
                        {" "}
                        · {t(trend.level)} ({format(trend.previous)} → {format(trend.median)})
                      </>
                    )}
                  </>
                ) : (
                  t("missing")
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      <h2 className={heading}>{t("measurements")}</h2>
      <form className="flex flex-wrap items-end gap-3">
        {Object.entries(options).map(([field, values]) => (
          <label key={field} htmlFor={field}>
            {t(field)}
            <Select id={field} name={field} defaultValue={params.get(field) ?? ""}>
              {field !== "days" && <option value="">{t("all")}</option>}
              {values.map((v) => (
                <option key={v} value={v}>
                  {field === "days" ? v : t(v)}
                </option>
              ))}
            </Select>
          </label>
        ))}
        <Button type="submit">{t("apply")}</Button>
      </form>
      <details>
        <summary className="cursor-pointer py-3">{t("method")}</summary>
        <p>{t("scope")}</p>
        <p>{t("protocol")}</p>
      </details>
      {!!result.cohortChanged && <p role="status">{t("changed")}</p>}
      <p>{t("distribution")}</p>
      {result.distribution.map((r) => (
        <p key={r.metric}>
          {t(r.metric)} · {params.get("days") ?? 7} {t("days")} · {r.count} {t("count")} ·{" "}
          {t("median")} {format(r.median)} · p95 {format(r.p95)} {t(r.unit)}
        </p>
      ))}
      {history.map((run) => (
        <details
          key={run.id}
          open={run === (selected ?? latest)}
          className="rounded-panel border border-border p-3"
        >
          <summary className="cursor-pointer py-2">
            {date(run.at)} · {t(run.source)} · {t(run.status)} · {t("score")} {format(run.score)}
          </summary>
          <a className="text-link underline" href={`?${params}&run=${run.id}#samples`}>
            {t("details")}
          </a>
          <div className="overflow-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{date(run.at)}</caption>
              <thead>
                <tr>
                  {[
                    "scenario",
                    "profile",
                    "phase",
                    "metric",
                    "median",
                    "target",
                    "count",
                    "failures",
                  ].map((k) => (
                    <th className="p-2" key={k}>
                      {t(k)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {run.rows.map((r) => (
                  <tr
                    className="border-t border-border"
                    key={[r.scenario, r.profile, r.phase, r.metric].join()}
                  >
                    {[r.scenario, r.profile, r.phase, r.metric].map((k, i) => (
                      <td key={["scenario", "profile", "phase", "metric"][i]} className="p-2">
                        {t(k)}
                      </td>
                    ))}
                    <td>
                      {format(r.median)} {t(r.unit)}
                    </td>
                    <td>{format(r.target)}</td>
                    <td>{r.count}</td>
                    <td>{r.failures}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}
      <div id="samples">
        {!!query.run && (
          <SelectionDetails label={t("details")}>
            {detail ? (
              <>
                <h3>{date(detail.at)}</h3>
                {detail.samples
                  .filter((s) =>
                    ["scenario", "phase", "profile"].every(
                      (k) =>
                        !params.has(k) ||
                        params.get(k) === s[k as "scenario" | "phase" | "profile"],
                    ),
                  )
                  .map((s) => (
                    <p key={[s.scenario, s.profile, s.repetition, s.phase].join()}>
                      {t(s.scenario)} · {t(s.profile)} · {t(s.phase)} #{s.repetition} ·{" "}
                      {s.failure
                        ? t(s.failure)
                        : Object.entries(s.values)
                            .map(
                              ([key, v]) =>
                                t(key) +
                                " " +
                                format(v) +
                                " " +
                                t(selected?.rows.find((r) => r.metric === key)?.unit ?? "unknown"),
                            )
                            .join(" · ")}
                    </p>
                  ))}
              </>
            ) : (
              <p role="alert">
                {t("unavailable")} {retry}
              </p>
            )}
          </SelectionDetails>
        )}
      </div>
    </div>
  );
};
export default PerformancePage;
