import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";
import { SignJWT } from "jose";
import {
  archive,
  homeSummary,
  mapSummary,
  park,
  trip,
  visits,
} from "../src/test/fixtures/public-cache.mts";
import { collect } from "./performance.mjs";

// This check owns its loopback servers and uses synthetic data/credentials only.
const cwd = fileURLToPath(new URL("..", import.meta.url));
const origin = "http://localhost:4399";
const fixtureOrigin = "http://127.0.0.1:4398";
const workerPath = "/serwist/sw.js";
let retirementScript;
const apiPrefix = `/${randomUUID()}`;
const secret = "fixture-auth-secret-at-least-32-characters";
const environment = {
  ...process.env,
  NEXT_PUBLIC_API_URL: `http://127.0.0.1:4398${apiPrefix}`,
  NEXT_PUBLIC_SITE_URL: origin,
  API_KEY: "fixture-api-key",
  AUTH_JWT_SECRET: secret,
  AUTH_COOKIE_NAME: "__session",
  AUTH_JWT_ISSUER: "reissuvihko-api",
  AUTH_JWT_AUDIENCE: "reissuvihko-ui",
};
const counts = new Map();
let revision = 1;
let failMap = false;
let withdrawn = false;
let additionalTrip = false;
let recoveringPark = false;
let superAdmin = true;
let trailSlug = "former-trail";
let parentTrailName = "Old standalone trail";
let paired;
let cachePasses = 0;
let cacheMs = 0;
let buildMs = 0;
const fixture = createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/worker-upgrade") {
    response.writeHead(200, { "Content-Type": "text/html" });
    response.end("<!doctype html><title>Worker upgrade fixture</title>");
    return;
  }
  if (url.pathname === workerPath) {
    response.writeHead(
      200,
      retirementScript?.headers ?? {
        "Content-Type": "application/javascript",
        "Service-Worker-Allowed": "/",
        "Cache-Control": "no-store",
      },
    );
    response.end(
      retirementScript?.body ??
        `
      self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
      self.addEventListener("fetch", (event) => {
        if (new URL(event.request.url).pathname === "/worker-upgrade-check") {
          event.respondWith(new Response("old worker"));
        }
      });
    `,
    );
    return;
  }
  const path = url.pathname.startsWith(apiPrefix)
    ? url.pathname.slice(apiPrefix.length)
    : url.pathname;
  counts.set(path, (counts.get(path) ?? 0) + 1);
  if (
    paired &&
    (path === "/api/home-summary" ||
      path === "/api/admin/architecture" ||
      path.startsWith("/api/admin/performance"))
  ) {
    try {
      const result = await paired.request(path + url.search, request.headers.cookie);
      response.writeHead(result.status, {
        "Content-Type": "application/json",
        "Cache-Control": "private, no-store",
      });
      response.end(await result.text());
    } catch {
      response.writeHead(503);
      response.end();
    }
    return;
  }
  let status = 200;
  let body;
  if (path === "/auth/me")
    body = {
      id: "fixture",
      email: "fixture@example.com",
      name: "Testaaja",
      picture: "",
      isSuperAdmin: superAdmin,
    };
  else if (path === "/api/visits-timeline")
    body = {
      visits: visits.visits.map((v) => ({ ...v, park, featuredImage: null, imageCount: 0 })),
    };
  else if (path === "/api/trip-planner/suggestions") body = { suggestions: [] };
  else if (path === "/api/trip-planner/nearby")
    body = {
      origin: {
        displayName: "Helsinki",
        label: "Helsinki",
        coordinate: { lat: 60.17, lon: 24.94 },
      },
      defaultDistanceKm: 10,
      maxDistanceKm: 25,
      parks: [{ ...park, visitedSummary: visits.visitedSummary, distanceFromOriginKm: 7 }],
      searchArea: { boundingBox: park.boundingBox, center: park.markerPoint, maxDistanceKm: 25 },
    };
  else if (path === "/api/admin/architecture")
    body = {
      owner: "api",
      version: 1,
      generated: new Date().toISOString(),
      revision: null,
      nodes: [{ id: "api.hono", technology: "Hono", version: null }],
      edges: [],
      decisions: [],
    };
  else if (path === "/api/admin/admins") body = { admins: [] };
  else if (path === "/api/admin/performance")
    body = {
      history: [],
      distribution: [],
      cohortChanged: false,
      observations: [],
      stale: true,
      enabled: false,
      dispatch: null,
      lastSuccess: null,
      lastScheduled: null,
    };
  else if (path === "/api/map-summary") {
    status = failMap ? 503 : 200;
    body = failMap
      ? { error: "Fixture temporarily unavailable" }
      : {
          ...mapSummary(revision),
          parks: [
            ...mapSummary(revision).parks,
            {
              ...mapSummary(revision).parks[0],
              slug: "second",
              category: { name: "Muu", slug: "other" },
              type: { name: "Muu", slug: "other", code: 2, id: 2 },
            },
          ],
        };
  } else if (path === "/api/home-summary") body = homeSummary(revision);
  else if (path === "/api/trips/archive") {
    body = archive(revision);
    if (additionalTrip)
      body = {
        ...body,
        trips: [...body.trips, { ...body.trips[0], id: 2, slug: "new-trip" }],
        total: 2,
      };
  } else if (path === "/api/trips/slug/fixture-trip")
    body = { ...trip, name: `Testiretki ${revision}` };
  else if (path === "/api/parks/recovering-park") {
    status = recoveringPark ? 200 : 503;
    body = recoveringPark
      ? { ...park, slug: "recovering-park" }
      : { error: "Fixture temporarily unavailable" };
  } else if (path === "/api/parks/recovering-park/visits") body = visits;
  else if (path === "/api/parks/fixture-parent")
    body = {
      ...park,
      slug: "fixture-parent",
      name: "Fixture parent",
      description: `Linked trail: ${parentTrailName}`,
      linkedTrails: [
        {
          name: parentTrailName,
          slug: trailSlug,
          address: null,
          lengthKm: 2,
          postalCode: null,
          postalOffice: null,
          locationLabel: "Suomi",
          type: park.type,
        },
      ],
    };
  else if (path === "/api/parks/fixture-parent/visits") body = visits;
  else if (path === "/api/parks/unaffected-park")
    body = { ...park, slug: "unaffected-park", name: "Unaffected park" };
  else if (path === "/api/parks/unaffected-park/visits") body = visits;
  else if (path === "/api/parks/media-fixture-park")
    body = {
      ...park,
      slug: "media-fixture-park",
      name: "Stable media fixture",
      featuredImage: {
        id: 1,
        fullUrl: "http://127.0.0.1:4398/assets/media/parks/fixture.jpg",
        thumbUrl: "http://127.0.0.1:4398/assets/media/parks/fixture-thumb.jpg",
        fullWidth: 1200,
        fullHeight: 800,
        thumbWidth: 320,
        thumbHeight: 213,
        originalName: "fixture.jpg",
        displayOrder: 1,
        createdAt: "2026-10-01T00:00:00Z",
      },
    };
  else if (path === "/api/parks/media-fixture-park/visits") body = visits;
  else if (path === `/api/parks/${trailSlug}`)
    body = { ...park, slug: trailSlug, name: parentTrailName };
  else if (path === `/api/parks/${trailSlug}/visits`) body = visits;
  else if (path === "/api/parks/fixture-park" && !withdrawn)
    body = { ...park, name: `Testipuisto ${revision}` };
  else if (path === "/api/parks/fixture-park/visits" && !withdrawn) body = visits;
  else if (path === "/api/parks/hidden-park" || path === "/api/parks/hidden-park/visits") {
    if (!request.headers.cookie?.includes("__session=")) {
      status = 404;
      body = { error: "Not found" };
    } else
      body = path.endsWith("/visits")
        ? visits
        : { ...park, slug: "hidden-park", name: "SALAINEN PUISTO" };
  } else {
    status = 404;
    body = { error: "Not found" };
  }
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "private, no-store",
  });
  response.end(JSON.stringify(body));
});

const logs = [];
let child;
let browser;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const start = (args) => {
  child = spawn(process.execPath, args, {
    cwd,
    env: environment,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (data) => logs.push(data.toString()));
  child.stderr.on("data", (data) => logs.push(data.toString()));
  return child;
};
const get = async (path, headers) => {
  const response = await fetch(`${origin}${path}`, {
    headers,
    signal: AbortSignal.timeout(15_000),
  });
  return { response, body: await response.text() };
};
const cached = async (path, expected) => {
  const started = performance.now();
  const first = await get(path);
  assert.equal(first.response.status, 200, path);
  if (expected) assert(first.body.includes(expected), `${path}: expected current content`);
  const snapshot = JSON.stringify([...counts]);
  const second = await get(path);
  assert.equal(second.response.headers.get("x-nextjs-cache"), "HIT", `${path}: rendered cache hit`);
  assert.equal(JSON.stringify([...counts]), snapshot, `${path}: no repeated API work`);
  cachePasses++;
  cacheMs += performance.now() - started;
  return second;
};

try {
  {
    // No API server is listening during the build.
    const started = performance.now();
    const build = start(["node_modules/next/dist/bin/next", "build", "--webpack"]);
    const [code] = await once(build, "exit");
    child = undefined;
    buildMs = performance.now() - started;
    assert.equal(code, 0, "Production build must succeed without the API");
  }
  const manifest = JSON.parse(
    await readFile(new URL("../.next/prerender-manifest.json", import.meta.url), "utf8"),
  );
  for (const path of [
    "/[[...path]]",
    "/paikat/[[...path]]",
    "/retket/[[...path]]",
    "/paikka/[slug]",
    "/retki/[slug]",
    "/sitemap.xml/[[...path]]",
  ]) {
    assert(path in manifest.dynamicRoutes, `${path}: on-demand generation`);
  }
  for (const file of [
    "icon-32x32.png",
    "apple-touch-icon.png",
    "icon-192x192.png",
    "icon-512x512.png",
  ]) {
    assert(`/icons/${file}` in manifest.routes, `${file}: generated during build`);
  }
  console.log("PASS build-independent public generation and static icons");

  await new Promise((resolve, reject) =>
    fixture.listen(4398, "127.0.0.1", resolve).once("error", reject),
  );
  start(["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "4399"]);
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      await get("/robots.txt");
      ready = true;
      break;
    } catch {
      await pause(100);
    }
  }
  assert(ready, "Temporary production UI must start");

  const token = await new SignJWT({
    email: "fixture@example.com",
    name: "Testaaja",
    picture: "",
    role: "admin",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("fixture")
    .setIssuer("reissuvihko-api")
    .setAudience("reissuvihko-ui")
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(secret));
  const invalidate = async (expireImmediately = true, parkSlug = park.slug, parkSlugs = []) => {
    const response = await fetch(`${origin}/api/revalidate-public-cache`, {
      method: "POST",
      headers: { cookie: `__session=${token}`, origin, "Content-Type": "application/json" },
      body: JSON.stringify({ parkSlug, parkSlugs, tripSlug: trip.slug, expireImmediately }),
    });
    assert.equal(response.status, 200, "Authenticated same-origin invalidation");
  };
  // Start the cache assertions with explicitly expired public output.
  await invalidate();
  await invalidate(true, "recovering-park");
  const unauthorizedInvalidation = await fetch(`${origin}/api/revalidate-public-cache`, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify({ parkSlugs: ["fixture-parent", "former-trail"] }),
  });
  assert.equal(
    unauthorizedInvalidation.status,
    401,
    "Anonymous invalidation must remain unauthorized",
  );
  failMap = true;
  const failedMap = await get("/paikat");
  assert.notEqual(failedMap.response.headers.get("x-nextjs-cache"), "HIT");
  failMap = false;
  await cached("/paikat", "Testipuisto 1");
  await cached("/");
  await cached("/retket", "Testiretki 1");
  await cached("/paikka/fixture-park", "Testipuisto 1");
  const mediaPark = await cached("/paikka/media-fixture-park", "Stable media fixture");
  assert(
    mediaPark.body.includes(encodeURIComponent("/assets/media/parks/fixture.jpg")),
    "Public park HTML must use the stable application media URL",
  );
  assert(
    !mediaPark.body.includes("X-Amz-Signature"),
    "Public HTML must not cache signed object URLs",
  );
  await cached("/paikka/fixture-parent", "Old standalone trail");
  await cached("/paikka/former-trail", "Old standalone trail");
  await cached("/paikka/unaffected-park", "Unaffected park");
  await cached("/retki/fixture-trip", "Testiretki 1");
  await cached("/sitemap.xml", "/retki/fixture-trip");
  assert(!(await get("/sitemap.xml")).body.includes("new-trip"));
  console.log("PASS public cache hits, no repeated API reads, and map failure recovery");

  const unaffectedReads = counts.get("/api/parks/unaffected-park") ?? 0;
  trailSlug = "renamed-trail";
  parentTrailName = "Renamed trail";
  await invalidate(true, null, ["fixture-parent", "former-trail", "renamed-trail"]);
  const updatedParent = await get("/paikka/fixture-parent");
  assert.equal(updatedParent.response.status, 200);
  assert(updatedParent.body.includes("Renamed trail"), "Parent output reflects current membership");
  assert(!updatedParent.body.includes("Old standalone trail"));
  const formerTrailPage = await get("/paikka/former-trail");
  assert(
    !formerTrailPage.body.includes("Old standalone trail"),
    "The former standalone URL no longer publishes its old content",
  );
  const renamedTrailPage = await get("/paikka/renamed-trail");
  assert(renamedTrailPage.body.includes("Renamed trail"), "The new standalone URL is published");
  const unaffectedPage = await get("/paikka/unaffected-park");
  assert.equal(unaffectedPage.response.headers.get("x-nextjs-cache"), "HIT");
  assert.equal(counts.get("/api/parks/unaffected-park"), unaffectedReads);
  console.log("PASS old/new slug batch invalidation, parent refresh and unaffected detail reuse");

  const failedPark = await get("/paikka/recovering-park");
  assert.notEqual(failedPark.response.headers.get("x-nextjs-cache"), "HIT");
  recoveringPark = true;
  await cached("/paikka/recovering-park", "Testipuisto");
  const admin = await get("/paikka/hidden-park", { cookie: `__session=${token}` });
  assert(admin.body.includes("SALAINEN PUISTO"));
  assert.match(admin.response.headers.get("cache-control"), /private.*no-store/);
  const anonymous = await get("/paikka/hidden-park");
  assert(!anonymous.body.includes("SALAINEN PUISTO"));
  const adminAfterAnonymous = await get("/paikka/hidden-park", { cookie: `__session=${token}` });
  assert(adminAfterAnonymous.body.includes("SALAINEN PUISTO"));
  assert.match(adminAfterAnonymous.response.headers.get("cache-control"), /private.*no-store/);
  console.log("PASS hidden-park isolation in both request orders and park failure recovery");

  revision = 2;
  additionalTrip = true;
  await invalidate();
  await cached("/paikat", "Testipuisto 2");
  await cached("/paikka/fixture-park", "Testipuisto 2");
  await cached("/retket", "Testiretki 2");
  await cached("/retki/fixture-trip", "Testiretki 2");
  await cached("/sitemap.xml", "/retki/new-trip");
  console.log("PASS edit/publication invalidation for pages and sitemap");

  revision = 3;
  superAdmin = false;
  const forbiddenRefresh = await fetch(`${origin}/api/admin/cache`, {
    method: "POST",
    headers: { cookie: `__session=${token}`, origin, "Content-Type": "application/json" },
    body: JSON.stringify({ scope: "all" }),
  });
  assert.equal(forbiddenRefresh.status, 403, "Ordinary admins cannot run bulk refresh");
  superAdmin = true;
  for (const scope of ["parks", "trips", "home"]) {
    const response = await fetch(`${origin}/api/admin/cache`, {
      method: "POST",
      headers: { cookie: `__session=${token}`, origin, "Content-Type": "application/json" },
      body: JSON.stringify({ scope }),
    });
    assert.equal(response.status, 200, `Super-admin ${scope} refresh`);
  }
  await cached("/paikka/fixture-park", "Testipuisto 3");
  await cached("/retki/fixture-trip", "Testiretki 3");
  await cached("/retket", "Testiretki 3");
  console.log("PASS super-admin bulk refresh of cached park and trip details");

  for (const path of ["/extra", "/paikat/extra", "/retket/extra", "/sitemap.xml/extra"]) {
    const missing = await get(path);
    if (path.startsWith("/sitemap.xml")) assert.equal(missing.response.status, 404, path);
    else
      assert(
        missing.response.status === 404 || missing.body.includes("noindex"),
        `${path}: Next.js not-found response (streamed responses may use HTTP 200)`,
      );
  }
  for (const [from, to] of [
    ["/parks", "/paikat"],
    ["/trips", "/retket"],
    ["/park/fixture-park", "/paikka/fixture-park"],
  ]) {
    const response = await fetch(`${origin}${from}`, { redirect: "manual" });
    assert.equal(response.status, 308);
    assert.equal(new URL(response.headers.get("location"), origin).pathname, to);
  }
  browser = await chromium.launch({ headless: true });
  if (process.env.PAIRED_FIXTURE === "1") {
    const { createPaired } = await import("../../finnish-national-parks-api/scripts/paired.mts");
    paired = await createPaired(secret);
    await invalidate();
  }
  const began = Date.now();
  const samples = await collect(browser);
  const files = (await readdir(".next/static", { recursive: true })).filter((f) =>
    f.endsWith(".js"),
  );
  const bytes = (
    await Promise.all(files.map(async (file) => (await stat(".next/static/" + file)).size))
  ).reduce((a, b) => a + b, 0);
  const isolated = { profile: "fixture", phase: "isolated", repetition: 1, failure: null };
  if (paired) {
    assert(
      paired.values.queries > 0 && paired.values.queries <= 7,
      "Fixture home query budget exceeded",
    );
    samples.push({ ...isolated, scenario: "home", values: paired.values });
  }
  samples.push(
    { ...isolated, scenario: "build", values: { ready: buildMs, scripts: bytes } },
    {
      ...isolated,
      scenario: "cache",
      values: { ready: cacheMs, reads: counts.get("/api/home-summary"), passed: cachePasses },
    },
  );
  const report = {
    version: 1,
    id: String(began),
    at: new Date(began).toISOString(),
    durationMs: Date.now() - began,
    budget: 1,
    runner: process.env.GITHUB_ACTIONS ? "ubuntu" : "local",
    browser: browser.version(),
    bucket: "small",
    environment: "isolated",
    uiRevision: null,
    apiRevision: null,
    status: samples.some((s) => s.failure) ? "partial" : "completed",
    source: "fixture",
    samples,
  };
  if (paired) await paired.save(report);
  if (process.env.PERFORMANCE_FILE)
    await writeFile(process.env.PERFORMANCE_FILE, JSON.stringify(report));
  console.log(
    "Synthetic fixture",
    report.durationMs,
    bytes,
    samples.filter((s) => s.failure).map((s) => [s.scenario, s.profile, s.phase, s.failure]),
  );
  assert(
    samples.some((s) => s.scenario === "home" && !s.failure),
    "Home readiness and action",
  );

  const workerContext = await browser.newContext({ serviceWorkers: "allow" });
  try {
    await workerContext.addCookies([
      { name: "fixture_session", value: "kept", url: fixtureOrigin, httpOnly: true },
    ]);
    const page = await workerContext.newPage();
    await page.goto(`${fixtureOrigin}/worker-upgrade`);
    await page.evaluate(async (path) => {
      await navigator.serviceWorker.register(path, { scope: "/", type: "module" });
      const { scope } = await navigator.serviceWorker.ready;
      for (const name of ["pages", "public-static-v2", `serwist-precache-v2-${scope}`]) {
        await caches.open(name);
      }
      await caches.open("unrelated-fixture-cache");
      await caches.open(`serwist-precache-v2-${scope}other/`);
      localStorage.setItem("fixture-preference", "dark");
    }, workerPath);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    assert.equal(
      await page.evaluate(async () => (await fetch("/worker-upgrade-check")).text()),
      "old worker",
    );
    const legacyTab = await workerContext.newPage();
    await legacyTab.goto(`${fixtureOrigin}/worker-upgrade`);

    const update = await get(workerPath);
    assert.equal(update.response.status, 200);
    assert.match(update.response.headers.get("content-type"), /javascript/);
    assert.match(update.response.headers.get("cache-control"), /no-store/);
    assert.equal(update.response.headers.get("service-worker-allowed"), "/");
    retirementScript = {
      body: update.body,
      headers: Object.fromEntries(
        ["content-type", "cache-control", "service-worker-allowed"].map((header) => [
          header,
          update.response.headers.get(header),
        ]),
      ),
    };

    await page.reload();
    await expect
      .poll(
        () => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
        {
          timeout: 15_000,
        },
      )
      .toBe(0);
    assert.equal(
      await legacyTab.evaluate(async () => (await fetch("/worker-upgrade-check")).status),
      404,
      "The old worker stops intercepting requests with another tab still open",
    );
    const storage = await page.evaluate(async () => ({
      caches: (await caches.keys()).sort(),
      preference: localStorage.getItem("fixture-preference"),
    }));
    assert.deepEqual(storage, {
      caches: [`serwist-precache-v2-${fixtureOrigin}/other/`, "unrelated-fixture-cache"],
      preference: "dark",
    });
    const cookies = await workerContext.cookies(fixtureOrigin);
    assert.equal(cookies.find(({ name }) => name === "fixture_session")?.value, "kept");
    await page.reload();
    assert.equal(await page.evaluate(() => navigator.serviceWorker.controller), null);
  } finally {
    await workerContext.close();
  }
  console.log("PASS existing worker upgrades and unregisters, preserving unrelated storage");

  const freshContext = await browser.newContext({ serviceWorkers: "allow" });
  try {
    const page = await freshContext.newPage();
    const response = await page.goto(origin);
    assert(response?.ok(), "Fresh launch loads the app");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      "/manifest.webmanifest",
    );
    const installManifest = await (await page.request.get(`${origin}/manifest.webmanifest`)).json();
    assert.equal(installManifest.display, "standalone");
    assert.equal(installManifest.start_url, "/");
    assert.equal(installManifest.scope, "/");
    for (const size of [192, 512]) {
      const icon = installManifest.icons.find(({ sizes }) => sizes === `${size}x${size}`);
      assert(icon, `Manifest includes the ${size}px icon`);
      const image = await page.request.get(new URL(icon.src, origin).href);
      assert(image.ok() && image.headers()["content-type"].startsWith("image/png"));
    }
    const session = await freshContext.newCDPSession(page);
    const { installabilityErrors } = await session.send("Page.getInstallabilityErrors");
    assert.deepEqual(installabilityErrors, [], "Chromium recognizes the app as installable");
    assert.deepEqual(await page.evaluate(() => navigator.serviceWorker.getRegistrations()), []);
  } finally {
    await freshContext.close();
  }
  console.log("PASS fresh launch with an installable manifest and no service worker");
  for (const [viewport, colorScheme] of [
    [{ width: 1280, height: 900 }, "light"],
    [{ width: 354, height: 708 }, "dark"],
  ]) {
    const context = await browser.newContext({ viewport, colorScheme });
    try {
      await context.addCookies([{ name: "__session", value: token, url: origin }]);
      const page = await context.newPage();
      const section = "/hallinta/jarjestelma";
      const prefetch = await context.request.get(origin + section + "/arkkitehtuuri", {
        headers: { purpose: "prefetch" },
      });
      assert(!(await prefetch.text()).includes("Kohdennettu välimuistin päivitys"));
      const privateText = "Kohdennettu välimuistin päivitys";
      assert(!(await get("/")).body.includes(privateText));
      await page.goto(origin + section);
      if (viewport.width < 768)
        await expect(page.locator("#control-panel-section")).toHaveValue(section);
      else await expect(page.locator('aside a[aria-current="page"]')).toHaveText("Järjestelmä");
      await page.getByRole("link", { name: /Arkkitehtuuri/ }).click();
      await page.getByRole("link", { name: "Välimuistit", exact: true }).click();
      const home = page.getByRole("link", { name: /home-summary/ }).first();
      await home.focus();
      await page.keyboard.press("Enter");
      await page.getByRole("link", { name: privateText }).click();
      await expect(page.getByRole("heading", { name: privateText })).toBeVisible();
      await page.getByRole("searchbox").fill("kohdennettu");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.goto(origin + section + "/suorituskyky");
      if (paired) {
        await expect(page.getByText("Osittainen", { exact: false }).first()).toBeVisible();
        await page.getByRole("link", { name: "Yksittäiset näytteet" }).first().click();
        await expect(page.getByText(/Valmius puuttui/).first()).toBeVisible();
      } else {
        await expect(page.getByText("Valitulla jaksolla ei ole mittauksia.")).toBeVisible();
      }
      await expect(page.getByRole("button", { name: "Käynnistä mittaus" })).toHaveCount(0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.goto(origin + "/hallinta/kayttajat");
      await expect(page.getByRole("heading", { name: "Ylläpitäjät", exact: true })).toBeVisible();
      superAdmin = false;
      try {
        for (const target of [
          section,
          section + "/arkkitehtuuri",
          section + "/suorituskyky",
          "/hallinta/valimuisti",
          "/hallinta/kayttajat",
        ]) {
          const res = await context.request.get(origin + target);
          const html = await res.text();
          assert(html.includes("Tämä sivu on vain pääkäyttäjille.") && !html.includes(privateText));
          assert.match(res.headers()["cache-control"], /no-store/);
        }
      } finally {
        superAdmin = true;
      }
      await page.goto(`${origin}/hallinta/valimuisti`);
      await expect(page.getByRole("heading", { name: "Välimuistin hallinta" })).toBeVisible();
      await page.getByRole("button", { name: "Päivitä etusivu" }).click();
      await expect(page.getByRole("status")).toHaveText("Välimuisti päivitettiin.");
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        "Cache page must fit the viewport",
      );
    } finally {
      await context.close();
    }
  }
  console.log("PASS cache management in desktop light and mobile dark modes");
  const serverRendered = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1280, height: 900 },
  });
  try {
    const page = await serverRendered.newPage();
    for (const path of ["/", "/retket", "/paikka/fixture-park", "/retki/fixture-trip"]) {
      await page.goto(`${origin}${path}`);
      // Next streams loading boundaries into hidden HTML containers and reveals
      // them with its inline script. Inspect actual server DOM before hydration.
      await expect(page.locator("h1")).toBeAttached();
    }
    await page.goto(`${origin}/paikat`);
    await expect(page.locator("#park-map-filters-mobile")).toBeAttached();
  } finally {
    await serverRendered.close();
  }
  console.log("PASS public content and map controls are present in server HTML before hydration");
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      reducedMotion,
      serviceWorkers: "allow",
    });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.route("https://tile.openstreetmap.org/**", (route) => route.abort());
      const sharedUrl = `${origin}/paikka/fixture-park?visit=10#visit-history`;
      const selected = page.locator("#park-visit-10");
      const expectSelectedVisit = async () => {
        await expect(selected).toHaveClass(/ring-primary/);
        await expect(selected.getByRole("button", { expanded: true })).toBeVisible();
        await expect(selected).toBeInViewport();
        // The short fixture can reach the bottom before the visit reaches the sticky nav.
        await expect
          .poll(() =>
            selected.evaluate((card) => {
              const navBottom =
                document.querySelector('nav:has(a[href="#visit-history"])')?.getBoundingClientRect()
                  .bottom ?? 0;
              const top = card.getBoundingClientRect().top;
              const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
              return Math.abs(top - Math.max(navBottom, window.scrollY + top - maxScroll));
            }),
          )
          .toBeLessThanOrEqual(3);
        assert.equal(page.url(), sharedUrl);
      };
      await page.goto(sharedUrl);
      await expectSelectedVisit();
      await page.reload();
      await expectSelectedVisit();
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      assert.equal(new URL(canonical).pathname, "/paikka/fixture-park");
      await page.goto(`${origin}/extra`);
      await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
        "content",
        /noindex/,
      );
      assert.deepEqual(errors, [], "No hydration or browser errors");
    } finally {
      await context.close();
    }
  }
  console.log(
    "PASS query-selected visit positioning, reload, and canonical metadata in headless Chromium",
  );

  withdrawn = true;
  await invalidate(false);
  const withdrawnPage = await get("/paikka/fixture-park");
  assert(
    !withdrawnPage.body.includes("Testipuisto 3"),
    "Withdrawal must remove cached park content on the next request",
  );
  console.log("PASS withdrawal with the normal mutation invalidation profile");
} catch (error) {
  process.stderr.write(logs.join("").split("\n").slice(-45).join("\n"));
  throw error;
} finally {
  await paired?.dispose();
  await browser?.close();
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, "exit");
    child.kill("SIGTERM");
    const timer = setTimeout(() => child.kill("SIGKILL"), 10_000);
    await exited;
    clearTimeout(timer);
  }
  fixture.closeAllConnections();
  await new Promise((resolve) => fixture.close(resolve));
}
