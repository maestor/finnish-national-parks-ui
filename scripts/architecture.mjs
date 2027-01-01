import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import model from "../architecture.json" with { type: "json" };

import peer from "../architecture-api.json" with { type: "json" };
import * as cache from "../src/lib/public-cache.ts";
import { appRoutes, publicVisitsRoutes } from "../src/lib/routes.ts";

const owner = "ui";
const destination = "src/app/control-panel/system/inventory.json";
const routes = [
  ...new Set(
    [
      ...Object.values(appRoutes),
      ...Object.values(appRoutes.controlPanel),
      ...Object.values(publicVisitsRoutes),
    ].flatMap((v) =>
      typeof v === "function"
        ? [
            v("placeholder").replace(
              "placeholder",
              v("placeholder").startsWith("/paikka/") || v("placeholder").startsWith("/retki/")
                ? "{slug}"
                : "{id}",
            ),
          ]
        : typeof v === "string"
          ? [v]
          : [],
    ),
  ),
].sort();
const tags = Object.values(cache)
  .filter((v) => typeof v === "string")
  .sort();
const facts = { routes, tags };
const evidence = {
  publication: "src/app/api/revalidate-public-cache/route.ts",
  development: "src/lib/api.ts",
  guide: "docs/DEVELOPMENT.md",
  deployment: "docs/DEPLOYMENT.md",
  retirement: "public/serwist/sw.js",
  proxy: "src/proxy.ts",
  cache: "src/lib/public-cache.ts",
  routing: "next.config.ts",
};
const hash = (s) => createHash("sha256").update(s).digest("hex");
const workflows = readdirSync(".github/workflows")
  .filter((name) => /\.ya?ml$/.test(name))
  .sort();
for (const name of workflows) evidence[name] = ".github/workflows/" + name;
const inputs = Object.fromEntries(
  Object.entries(evidence).map(([id, path]) => [id, hash(readFileSync(path))]),
);
const ids = new Set([...peer.nodes, ...peer.edges, ...Object.keys(peer.decisions)]);
for (const item of [...model.nodes, ...model.decisions, ...model.edges]) {
  assert(!ids.has(item.id), "Duplicate " + item.id);
  ids.add(item.id);
}
const copy = JSON.parse(readFileSync("messages/fi.json", "utf8")).systemPrivate;
const explain = (prefix, id) => {
  const label = id
    .split(".")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join("");
  assert(Object.hasOwn(copy, prefix + label), "Missing explanation " + id);
};
for (const id of [...peer.edges, ...model.edges.map((e) => e.id)]) explain("edge", id);
for (const id of [...Object.keys(peer.decisions), ...model.decisions.map((d) => d.id)])
  for (const prefix of ["title", "why", "limit"]) explain(prefix, id);
const nodes = [...peer.nodes, ...model.nodes.map((n) => n.id)];
for (const id of nodes) {
  explain("nodes", id);
  explain("task", id);
}
for (const edge of model.edges)
  assert(nodes.includes(edge.from) && nodes.includes(edge.to), "Broken edge " + edge.id);
for (const d of model.decisions) {
  assert(
    ["active", "retired", "superseded"].includes(d.status) &&
      d.nodes.every((id) => nodes.includes(id)) &&
      d.evidence.every((id) => id in evidence),
    "Invalid decision " + d.id,
  );
  assert.equal(d.status === "superseded", !!d.successor);
  let current = d;
  const seen = new Set();
  while (current.successor) {
    assert(!seen.has(current.id), "Cycle " + d.id);
    seen.add(current.id);
    current = model.decisions.find((other) => other.id === current.successor);
    assert(current, "Missing successor " + d.id);
  }
}
const inventory = {
  ...model,
  owner,
  version: 1,
  workflows: workflows.map((n) => n.split(".")[0]),
  ...facts,
  fingerprint: hash(JSON.stringify({ facts, inputs, model })),
};
const edges = [...peer.edges, ...model.edges.map((e) => e.id)];
for (const steps of Object.values(model.views))
  for (const id of steps) assert(edges.includes(id), "Unknown step " + id);
const key = z.string().regex(/^[A-Za-z][A-Za-z0-9.-]{0,48}$/);
z.strictObject({
  nodes: z.array(z.strictObject({ id: key, technology: key, kind: key, version: z.null() })),
  edges: z.array(z.strictObject({ id: key, from: key, to: key, mode: key })),
  decisions: z.array(
    z.strictObject({
      id: key,
      revision: z.number().int().positive(),
      status: key,
      reviewed: z.iso.date().nullable(),
      date: z.iso.date().nullable(),
      successor: key.nullable(),
      nodes: z.array(key),
      evidence: z.array(key),
    }),
  ),
  views: z.record(key, z.array(key)),
}).parse(model);
const projection = inventory;
const baseline = { inputs, ...facts, fingerprint: inventory.fingerprint };
if (process.argv.includes("--refresh")) {
  writeFileSync("architecture-baseline.json", JSON.stringify(baseline, null, 2));
  writeFileSync(destination, JSON.stringify(projection, null, 2));
  execFileSync("node_modules/.bin/biome", [
    "format",
    "--write",
    destination,
    "architecture-baseline.json",
  ]);
} else {
  assert.deepEqual(
    baseline,
    JSON.parse(readFileSync("architecture-baseline.json", "utf8")),
    "Review changed evidence and run npm run architecture:refresh",
  );
  assert.deepEqual(
    projection,
    JSON.parse(readFileSync(destination, "utf8")),
    "Stale inventory. Run npm run architecture:refresh",
  );
}
