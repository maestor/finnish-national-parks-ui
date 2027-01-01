import { writeFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

const pilot = { home: "/", map: "/paikat", visits: "/kaynnit" };
const fixtures = {
  ...pilot,
  park: "/paikka/fixture-park",
  archive: "/retket",
  trip: "/retki/fixture-trip",
  planner: "/reissusuunnittelu",
};
const observe = () => {
  const metrics = {};
  window.synthetic = metrics;
  for (const [type, field] of [
    ["largest-contentful-paint", "lcp"],
    ["layout-shift", "cls"],
    ["longtask", "longTasks"],
  ]) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
    if (field !== "lcp") metrics[field] = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (field === "lcp") metrics.lcp = entry.startTime;
        else if (field === "longTasks") metrics.longTasks++;
        else if (!entry.hadRecentInput) metrics.cls += entry.value;
      }
    }).observe({ type, buffered: true });
  }
};
const signals = {
  home: "#home-visit-stats-title",
  map: '[role="application"][aria-busy="false"] .maplibregl-canvas',
  visits: 'main a[href*="?visit="]',
  archive: 'main a[href^="/retki/"]',
  trip: "main h1",
  park: "#visit-history",
  planner: 'main [role="combobox"]',
};
const measure = async (page, scenario, path, origin, isolated) => {
  const response = await page.goto(origin + path, {
    waitUntil: "domcontentloaded",
    timeout: 12000,
  });
  if (!response?.ok())
    return { failure: response?.status() === 404 ? "withdrawn" : "http", values: {} };
  const signal = page.locator(signals[scenario]).first();
  await signal.waitFor({ state: "visible" });
  const panel = page.locator("#park-map-filters-mobile");
  if (scenario === "map" && !(await panel.isVisible()))
    await page.locator('button[aria-controls="park-map-filters-mobile"]').click();
  if (scenario === "visits") {
    const image = page.locator('main a[href*="?visit="] img').first();
    if (await image.count()) await image.evaluate((img) => img.decode());
  }
  const values = await page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const nav = performance.getEntriesByType("navigation")[0];
    const data = {
      ...window.synthetic,
      ttfb: nav.responseStart,
      ready: performance.now(),
      bytes: 0,
      scripts: 0,
      images: 0,
      documents: 0,
      styles: 0,
      other: 0,
      unknown: 0,
    };
    for (const resource of [nav, ...performance.getEntriesByType("resource")]) {
      const type =
        {
          script: "scripts",
          img: "images",
          navigation: "documents",
          css: "styles",
          link: "styles",
        }[resource.initiatorType] ?? "other";
      if (!resource.transferSize && !resource.decodedBodySize) data.unknown++;
      else {
        data.bytes += resource.transferSize;
        data[type] += resource.transferSize;
      }
    }
    return data;
  });
  const start = performance.now();
  if (scenario === "map") {
    const count = panel.getByText(/^\d+ kohdetta$/);
    const before = await count.innerText();
    await panel.getByRole("button", { name: "Kansallispuistot", exact: true }).click();
    await expect(count).not.toHaveText(before, { timeout: 3500 });
    values.items = Number.parseInt(await count.innerText(), 10);
  } else if (scenario === "visits" && isolated) {
    await page.locator('main a[href^="/paikka/fixture-park?visit="]').first().click();
    await page.locator("#visit-history button[aria-expanded=true]").first().waitFor();
  } else if (scenario === "visits") {
    const mobile = page.locator("#visits-year-filter-mobile");
    if (await mobile.isVisible()) await mobile.selectOption("2025");
    else await page.locator('a[href="/kaynnit?year=2025"]').click();
    await page.locator("#visits-year-2025").waitFor();
    await page.waitForURL("**/kaynnit?year=2025");
  } else if (scenario === "archive") {
    const more = page.getByRole("button", { name: "Näytä lisää", exact: true });
    if (!(await more.isVisible())) return { values, failure: null };
    const cards = page.locator(signals.archive);
    const n = await cards.count();
    await more.click();
    await cards.nth(n).waitFor();
  } else if (scenario === "planner") {
    await signal.fill("Helsinki");
    await page.getByRole("button", { name: "Hae paikat" }).click();
    await page.getByRole("heading", { name: "Paikat lähellä" }).waitFor();
  } else if (scenario === "home") {
    await page.locator('main a[href="/paikat"]').first().click();
    await page.locator(signals.map).waitFor();
  } else if (scenario === "trip") {
    const gallery = page.locator("main img[loading=lazy]").first();
    if (await gallery.count()) {
      await gallery.scrollIntoViewIfNeeded();
      await gallery.evaluate((img) => img.decode());
      values.gallery = performance.now() - start;
    }
    return { values, failure: null };
  } else return { values, failure: null };
  values.action = performance.now() - start;
  return { values, failure: null };
};

export const collect = async (browser, isolated = true) => {
  const origin = isolated ? "http://localhost:4399" : "https://www.reissuvihko.net";
  const samples = [];
  const start = Date.now();
  let throttled = 0;
  for (const [scenario, path] of Object.entries(isolated ? fixtures : pilot)) {
    for (const profile of ["desktop", "mobile"]) {
      for (let repetition = 1; repetition <= (isolated ? 1 : 3); repetition++) {
        const context = await browser.newContext({
          locale: "fi-FI",
          timezoneId: "Europe/Helsinki",
          serviceWorkers: "block",
          viewport:
            profile === "mobile" ? { width: 390, height: 844 } : { width: 1366, height: 900 },
        });
        try {
          await context.addInitScript(observe);
          for (const phase of ["first", "repeat"]) {
            if (throttled >= 2 || Date.now() - start > 720000) {
              samples.push({
                scenario,
                profile,
                phase,
                repetition,
                failure: "aborted",
                values: {},
              });
              return samples;
            }
            const page = await context.newPage();
            page.setDefaultTimeout(4500);
            let requests = 0,
              thirdParty = 0;
            page.on("response", (r) => {
              if (r.status() === 429) throttled++;
            });
            await page.route("**/*", (route) => {
              const url = new URL(route.request().url());
              if (url.origin !== origin) thirdParty++;
              if (
                ++requests > 160 ||
                url.pathname.endsWith("/weather") ||
                (url.origin !== origin && (isolated || route.request().isNavigationRequest())) ||
                (url.pathname.startsWith("/api/trip-planner/") && !isolated)
              )
                return route.abort();
              return route.continue();
            });
            const timer = setTimeout(() => page.close().catch(() => {}), 18000);
            try {
              const result = await measure(page, scenario, path, origin, isolated);
              samples.push({
                scenario,
                profile,
                phase,
                repetition,
                values: { ...result.values, requests, thirdParty },
                failure: requests > 160 ? "limit" : result.failure,
              });
            } catch (error) {
              samples.push({
                scenario,
                profile,
                phase,
                repetition,
                values: { requests, thirdParty },
                failure:
                  requests > 160
                    ? "limit"
                    : page.isClosed() || error.name === "TimeoutError"
                      ? "timeout"
                      : String(error.message).includes("net::")
                        ? "transport"
                        : "signal",
              });
            } finally {
              clearTimeout(timer);
              await page.close();
            }
          }
        } finally {
          await context.close();
        }
      }
    }
  }
  return samples;
};
if (import.meta.main) {
  const browser = await chromium.launch({ headless: true });
  try {
    const at = new Date().toISOString();
    const samples = await collect(browser, false);
    await writeFile(
      "browser.json",
      JSON.stringify({
        at,
        browser: browser.version(),
        samples,
        durationMs: Date.now() - Date.parse(at),
      }),
    );
  } finally {
    await browser.close();
  }
}
