import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { AppBreadcrumbs } from "@/components/layout/app-breadcrumbs";
import { SelectionDetails } from "@/components/ui/selection-details";
import { PANEL_SURFACE_CLASS_NAME } from "@/components/ui/theme-styles";
import { ApiError, apiAuthFetch } from "@/lib/api";
import type { paths } from "@/lib/api-types";
import { appRoutes } from "@/lib/routes";
import peer from "../../../../../architecture-api.json";
import lock from "../../../../../package-lock.json";
import { checkAccess, privateOptions } from "../access";
import ui from "../inventory.json";
import { SessionWatch } from "../session-watch";
import { Register } from "./register";

type Snapshot =
  paths["/api/admin/architecture"]["get"]["responses"][200]["content"]["application/json"];
const id = z.string().regex(/^[A-Za-z][A-Za-z0-9.-]{0,48}$/);
const schema = z.object({
  version: z.literal(1),
  owner: z.literal("api"),
  revision: z
    .string()
    .regex(/^[a-f0-9]{7,40}$/)
    .nullable(),
  generated: z.iso.datetime(),
  nodes: z.array(
    z.object({
      id,
      technology: id,
      version: z
        .string()
        .regex(/^\d+\.\d+\.\d+$/)
        .nullable(),
    }),
  ),
  edges: z.array(z.object({ id, from: id, to: id })),
  decisions: z.array(
    z.object({
      id,
      revision: z.number(),
      nodes: z.array(id),
      status: z.enum(["active", "retired", "superseded"]),
      reviewed: z.iso.date().nullable(),
      successor: id.nullable(),
      evidence: z.array(id),
    }),
  ),
});
const versions: Record<string, string> = {
  "Next.js": lock.packages["node_modules/next"].version,
  React: lock.packages["node_modules/react"].version,
  MapLibre: lock.packages["node_modules/maplibre-gl"].version,
};
const generated = new Date().toISOString();
const path = appRoutes.controlPanel.architecture;
const labelKey = (key: string) =>
  key
    .split(".")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join("");
const link = "inline-block rounded py-3 text-link underline focus-visible:ring-2";
const ArchitecturePage = async ({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) => {
  const denial = await checkAccess(path);
  if (denial) return denial;
  const t = await getTranslations("systemPrivate");
  const response = await apiAuthFetch<Snapshot>("/api/admin/architecture", privateOptions).catch(
    (e: unknown) =>
      e instanceof ApiError &&
      ([401, 403].includes(e.status) || e.message.includes("Identity unavailable"))
        ? false
        : null,
  );
  if (response === false) return <p role="alert">{t("error")}</p>;
  const api = schema.safeParse(response).data;
  const query = await searchParams;
  const view = query.view ?? "overview";
  const views: Record<string, string[]> = { ...ui.views, decisions: [] };
  const steps = Object.hasOwn(views, view) ? views[view] : [];
  const nodes = [
    ...ui.nodes.map((n) => ({ ...n, version: versions[n.technology] ?? null })),
    ...(api?.nodes ?? []),
  ];
  const edges = [...ui.edges, ...(api?.edges ?? [])];
  const known = (key: string) => ui.nodes.some((n) => n.id === key) || peer.nodes.includes(key);
  const name = (key: string) => (known(key) ? t("nodes" + labelKey(key)) : t("pending"));
  const sentence = (edge: (typeof edges)[number]) =>
    name(edge.from) +
    " " +
    (t.has("edge" + labelKey(edge.id)) ? t("edge" + labelKey(edge.id)) : t("pending")) +
    " → " +
    name(edge.to);
  const decisions = [...ui.decisions, ...(api?.decisions ?? [])].map((d) => {
    const local = ui.decisions.some((item) => item.id === d.id);
    const current =
      local ||
      Object.entries(peer.decisions).some(
        ([id, revision]) => id === d.id && revision === d.revision,
      );
    const key = labelKey(d.id);
    return {
      ...d,
      owner: local ? "UI" : "API",
      title: current ? t("title" + key) : t("pending"),
      reason: current ? t("why" + key) : t("noReason"),
      limit: current ? t("limit" + key) : t("pending"),
      status: t(d.status),
      href: "?view=decisions&decision=" + d.id + "#detail",
    };
  });
  const decision = decisions.find((d) => d.id === query.decision);
  const node = nodes.find((n) => n.id === query.node);
  const edge = edges.find((e) => e.id === query.step && steps.includes(e.id));
  const related = edges.filter((e) => e.from === node?.id || e.to === node?.id);
  const nodeLink = (id: string) => (
    <a
      key={id}
      href={`?view=${view === "decisions" ? "overview" : view}&node=${id}#detail`}
      className={link}
    >
      {name(id)}
    </a>
  );
  const invalid =
    !Object.hasOwn(views, view) ||
    (!!query.node && !node) ||
    (!!query.decision && !decision) ||
    (!!query.step && !edge);
  const partial =
    !api ||
    peer.nodes.some((id) => !nodes.some((n) => n.id === id)) ||
    peer.edges.some((id) => !edges.some((e) => e.id === id)) ||
    nodes.some((n) => !known(n.id)) ||
    api.edges.some(
      (e) =>
        !peer.edges.includes(e.id) || ![e.from, e.to].every((id) => nodes.some((n) => n.id === id)),
    );
  return (
    <div className="space-y-4 wrap-anywhere">
      <SessionWatch />
      <AppBreadcrumbs path={path} />
      <h1 className="text-3xl font-bold">{t("architecture")}</h1>
      <div className="grid gap-3 lg:grid-cols-2">
        {[
          ["UI", process.env.VERCEL_GIT_COMMIT_SHA, generated],
          ["API", api?.revision, api?.generated],
        ].map(([owner, revision, at]) => (
          <div key={owner} className={`${PANEL_SURFACE_CLASS_NAME} rounded-panel p-4 text-sm`}>
            <strong>
              {owner} · {t("revision")} {revision?.slice(0, 10) ?? t("unknown")}
            </strong>
            <p>
              {t("generated")}{" "}
              {at ? new Date(at).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki" }) : "—"}
            </p>
            <p>
              {t("reviewed")}{" "}
              {decisions
                .filter((d) => d.owner === owner)
                .map((d) => d.reviewed)
                .sort()
                .at(-1) ?? t("pending")}
            </p>
          </div>
        ))}
      </div>
      {!!partial && (
        <p role="status">
          {t("gap")}{" "}
          <a className={link} href={path}>
            {t("retry")}
          </a>
        </p>
      )}
      <nav aria-label={t("architecture")} className="flex flex-wrap gap-x-4">
        {Object.keys(views).map((id) => (
          <a
            key={id}
            href={"?view=" + id}
            aria-current={view === id ? "page" : undefined}
            className={link}
          >
            {view === id && "✓ "}
            {t(id === "cache" ? "caches" : id)}
          </a>
        ))}
      </nav>
      {invalid ? (
        <p role="alert">
          {t("invalid")}{" "}
          <a className={link} href={path}>
            {t("overview")}
          </a>
        </p>
      ) : (
        <>
          {view === "decisions" ? (
            <Register
              entries={decisions}
              labels={Object.fromEntries(
                ["search", "matches", "domain", "state", "all", "reset"].map((k) => [k, t(k)]),
              )}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                {nodes
                  .filter(
                    (n) =>
                      (view === "overview" && n.id !== "delivery") ||
                      steps.some((id) =>
                        edges.some((e) => e.id === id && [e.from, e.to].includes(n.id)),
                      ),
                  )
                  .map((n) => {
                    const selected = n.id === node?.id || edge?.from === n.id || edge?.to === n.id;
                    return (
                      <div
                        id={n.id}
                        key={n.id}
                        className={`${PANEL_SURFACE_CLASS_NAME} rounded-panel px-3 ${selected ? "ring-2 ring-ring" : ""}`}
                      >
                        {!!selected && <strong>✓ {t("selected")} </strong>}
                        {nodeLink(n.id)}
                        <p className="pb-3 text-xs">
                          {n.technology} {n.version}
                        </p>
                      </div>
                    );
                  })}
              </div>
              <ol className="mt-4 space-y-2">
                {steps.map((id) => {
                  const e = edges.find((e) => e.id === id);
                  const active = e && (edge === e || related.includes(e));
                  return (
                    <li
                      id={id}
                      key={id}
                      className={`rounded-panel border px-3 ${active ? "border-link bg-primary/10" : "border-border"}`}
                    >
                      {e &&
                      nodes.some((n) => n.id === e.to) &&
                      nodes.some((n) => n.id === e.from) ? (
                        <a
                          className="grid items-center gap-1 py-3 text-link focus-visible:ring-2 md:grid-cols-[1fr_2fr_1fr]"
                          href={`?view=${view}&step=${id}#detail`}
                        >
                          <strong>
                            {!!active && "✓ "}
                            {name(e.from)}
                          </strong>
                          <span className="text-sm text-foreground">
                            {t("edge" + labelKey(e.id))} →{" "}
                          </span>
                          <strong>{name(e.to)}</strong>
                        </a>
                      ) : (
                        t("missing")
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          )}
          <div id="detail" tabIndex={-1}>
            {!!(node || edge || decision) && (
              <SelectionDetails label={t("selected")}>
                <h2 className="text-xl font-semibold">
                  {decision?.title ?? (edge ? sentence(edge) : name(node?.id ?? ""))}
                </h2>
                {decision ? (
                  <>
                    <h3>{t("why")}</h3>
                    <p>{decision.reason}</p>
                    <h3>{t("limits")}</h3>
                    <p>{decision.limit}</p>
                    <p>
                      {t("basis")} · {decision.evidence.join(", ")} ·{" "}
                      {decision.reviewed ?? t("pending")}
                    </p>
                    <div className="flex flex-wrap gap-4">{decision.nodes.map(nodeLink)}</div>
                    {!!decision.successor && (
                      <a href={"?view=decisions&decision=" + decision.successor} className={link}>
                        {t("superseded")}
                      </a>
                    )}
                  </>
                ) : (
                  <>
                    {!!node && (
                      <>
                        <h3>{t("task")}</h3>
                        <p>{known(node.id) ? t("task" + labelKey(node.id)) : t("pending")}</p>
                      </>
                    )}
                    <h3>{t("connections")}</h3>
                    {(edge ? [edge] : related).map((e) => (
                      <p key={e.id}>{sentence(e)}</p>
                    ))}
                    <h3>{t("related")}</h3>
                    {decisions
                      .filter((d) =>
                        d.nodes.some((id) => [node?.id, edge?.from, edge?.to].includes(id)),
                      )
                      .map((d) => (
                        <div key={d.id}>
                          <a href={d.href} className={link}>
                            {d.title}
                          </a>
                          <p>{d.reason}</p>
                          <p>
                            {t("limits")} · {d.limit}
                          </p>
                        </div>
                      ))}
                    <a className={link} href={"#" + (node?.id ?? edge?.id)}>
                      {t("back")}
                    </a>
                  </>
                )}
              </SelectionDetails>
            )}
          </div>
          {view === "cache" && (
            <a className={link} href={appRoutes.controlPanel.cache}>
              {t("manage")}
            </a>
          )}
        </>
      )}
    </div>
  );
};
export default ArchitecturePage;
