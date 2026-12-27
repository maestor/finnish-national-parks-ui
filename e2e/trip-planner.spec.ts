import { expect, type Page, test } from "@playwright/test";
import type { TripPlannerNearbyResponse, TripPlannerSearchResponse } from "../src/lib/trip-planner";

const origin = {
  displayName: "Helsinki",
  label: "Helsinki",
  coordinate: { lat: 60.17, lon: 24.94 },
};

const park = (
  slug: string,
  name: string,
  visited: boolean,
): TripPlannerSearchResponse["parks"][number] => ({
  slug,
  name,
  markerPoint: { lat: 60.31, lon: 24.53 },
  boundingBox: { minLat: 60.29, minLon: 24.49, maxLat: 60.33, maxLon: 24.57 },
  address: "Nuuksiontie 83, 02820 Espoo",
  locationLabel: "Nuuksiontie 83",
  postalCode: "02820",
  postalOffice: "Espoo",
  type: { code: 111, id: 1, name: "Kansallispuisto", slug: "national-park" },
  category: { name: "Kansallispuistot", slug: "national-park" },
  distanceFromRouteKm: 7,
  visitedSummary: {
    visited,
    visitCount: visited ? 1 : 0,
    lastVisitedOn: visited ? "2025-01-01" : null,
  },
});

const routeResult: TripPlannerSearchResponse = {
  defaultDistanceKm: 10,
  maxDistanceKm: 25,
  origin,
  destination: { displayName: "Tampere", label: "Tampere", coordinate: { lat: 61.5, lon: 23.76 } },
  parks: [park("nuuksion-kansallispuisto", "Nuuksion kansallispuisto", false)],
  route: {
    boundingBox: { minLat: 60.17, minLon: 23.76, maxLat: 61.5, maxLon: 24.94 },
    distanceMeters: 178_000,
    durationSeconds: 7800,
    mode: "drive",
    geometry: {
      type: "LineString",
      coordinates: [
        [24.94, 60.17],
        [23.76, 61.5],
      ],
    },
  },
};

const nearbyResult: TripPlannerNearbyResponse = {
  defaultDistanceKm: 10,
  maxDistanceKm: 25,
  origin,
  parks: [
    park("nuuksion-kansallispuisto", "Nuuksion kansallispuisto", false),
    park("sipoonkorven-kansallispuisto", "Sipoonkorven kansallispuisto", true),
    park("repoveden-kansallispuisto", "Repoveden kansallispuisto", false),
  ].map(({ distanceFromRouteKm, ...place }) => ({
    ...place,
    distanceFromOriginKm: distanceFromRouteKm,
  })),
  searchArea: {
    boundingBox: { minLat: 59.95, minLon: 24.54, maxLat: 60.4, maxLon: 25.36 },
    center: origin.coordinate,
    maxDistanceKm: 25,
  },
};

const stubPlannerSearch = async (page: Page, nearby = nearbyResult) => {
  const submitted: string[] = [];
  await page.route("**/api/trip-planner/*", async (route) => {
    const endpoint = new URL(route.request().url()).pathname.split("/").at(-1);
    if (endpoint === "suggestions") {
      await route.fulfill({ json: { suggestions: [] } });
      return;
    }
    submitted.push(endpoint ?? "");
    await route.fulfill({ json: endpoint === "search" ? routeResult : nearby });
  });
  await page.route("https://tile.openstreetmap.org/**", (request) =>
    request.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==",
        "base64",
      ),
    }),
  );
  return submitted;
};

const returnLink = (page: Page) => page.getByRole("link", { name: "Palaa matkaoppaaseen" });

test.describe("Matkaopas return navigation", () => {
  test.use({ viewport: { width: 390, height: 844 }, colorScheme: "dark", hasTouch: true });

  test("restores three list visits through the explicit link, Back, Forward and reload", async ({
    page,
    browser,
  }) => {
    const submitted = await stubPlannerSearch(page);
    await page.goto("/reissusuunnittelu");
    await page.getByRole("combobox", { name: "Lähtöpiste" }).fill("Helsinki");
    await page.getByRole("button", { name: "Hae paikat" }).click();
    await expect(page.getByRole("heading", { name: "Paikat lähellä" })).toBeFocused();
    const filters = page.getByRole("button", { name: "Suodattimet" });
    const status = page.getByRole("combobox", { name: "Näytetään" });
    await expect(status).toBeHidden();
    await expect(filters).toHaveAttribute("aria-expanded", "false");
    const resultHeading = page.getByRole("heading", { name: "Paikat lähellä" });
    const map = page.getByRole("application", { name: "Matkaoppaan lähialueen kartta" });
    const fit = page.getByRole("button", { name: "Sovita kartta" });
    await expect(fit).toBeVisible();
    const [headingBounds, mapBounds, fitBounds] = await Promise.all([
      resultHeading.boundingBox(),
      map.boundingBox(),
      fit.boundingBox(),
    ]);
    if (!headingBounds || !mapBounds || !fitBounds)
      throw new Error("Missing planner layout bounds");
    expect(mapBounds.y - headingBounds.y).toBeLessThan(160);
    expect(fitBounds.y - mapBounds.y).toBeGreaterThan(0);
    expect(fitBounds.x - mapBounds.x).toBeLessThan(20);
    await expect(page.getByText("Helsinki", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Lista" }).click();
    await filters.click();
    await expect(status).toHaveValue("not-visited");
    await expect(status.getByRole("option", { name: "Käymättä (2)" })).toBeAttached();
    await status.selectOption("all");
    await page.getByRole("combobox", { name: "Paikkatyyppi" }).selectOption("national-park");
    await expect(page.locator("html")).toHaveClass(/dark/);
    const plannerUrl = new URL(page.url());
    expect(plannerUrl.search).toBe("");
    expect(plannerUrl.hash).toMatch(/^#matkaopas=[\da-f-]{36}$/);

    for (const [index, place] of nearbyResult.parks.entries()) {
      const row = page.getByRole("link", { name: place.name });
      await row.scrollIntoViewIfNeeded();
      const bounds = await row.boundingBox();
      if (!bounds) throw new Error("Missing row bounds");
      await row.tap();
      await expect(returnLink(page)).toBeVisible();
      const detailUrl = new URL(page.url());
      expect(detailUrl.pathname).toBe(`/paikka/${place.slug}`);
      expect(detailUrl.hash).toBe(plannerUrl.hash);
      expect(detailUrl.search).toBe("");

      if (index === 0) {
        const freshContext = await browser.newContext();
        try {
          const freshPage = await freshContext.newPage();
          await freshPage.goto(detailUrl.href);
          await expect(freshPage.getByRole("heading", { level: 1 })).toBeVisible();
          await expect(returnLink(freshPage)).toHaveCount(0);
        } finally {
          await freshContext.close();
        }
        await page.reload();
        await returnLink(page).click();
      } else {
        await page.goBack();
      }

      await expect(page).toHaveURL(plannerUrl.href);
      await expect(row).toBeFocused();
      await expect(row).toBeInViewport();
      const restored = await row.boundingBox();
      if (!restored) throw new Error("Missing restored row bounds");
      expect(Math.abs(restored.y - bounds.y)).toBeLessThan(32);
      await expect(status).toHaveValue("all");
      if (index === 1) {
        await page.goForward();
        await expect(returnLink(page)).toBeVisible();
        await returnLink(page).click();
        await expect(row).toBeFocused();
      }
    }

    await page.reload();
    await expect(page.getByRole("link", { name: "Repoveden kansallispuisto" })).toBeFocused();
    await expect(page.getByRole("button", { name: "Lista" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(status).toHaveValue("all");
    expect(submitted).toEqual(["nearby"]);

    await page.getByRole("button", { name: "Muokkaa hakua" }).click();
    await expect(page.getByRole("combobox", { name: "Lähtöpiste" })).toBeFocused();
    await page.getByRole("button", { name: "Hae paikat" }).click();
    await expect(page.getByRole("button", { name: "Lista" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await filters.click();
    await expect(status).toHaveValue("not-visited");
    expect(new URL(page.url()).hash).not.toBe(plannerUrl.hash);
    expect(submitted).toEqual(["nearby", "nearby"]);
  });
});

for (const { viewport, colorScheme } of [
  { viewport: { width: 320, height: 568 }, colorScheme: "light" },
  { viewport: { width: 667, height: 375 }, colorScheme: "dark" },
  { viewport: { width: 1280, height: 900 }, colorScheme: "light" },
] as const) {
  test(`route map restores both popup links at ${viewport.width}x${viewport.height} in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    const submitted = await stubPlannerSearch(page);
    await page.goto("/reissusuunnittelu");
    await page.getByRole("combobox", { name: "Lähtöpiste" }).fill("Helsinki");
    await page.getByRole("combobox", { name: /Määränpää/ }).fill("Tampere");
    await page.getByRole("button", { name: "Hae paikat" }).click();
    const fit = page.getByRole("button", { name: "Sovita kartta" });
    await expect(fit).toBeEnabled();

    const map = page.getByRole("application", { name: "Matkaoppaan reittikartta" });
    expect((await map.boundingBox())?.height).toBeLessThan(viewport.height - 70);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
    await expect(page.locator("html")).toHaveClass(new RegExp(colorScheme));
    const canvas = map.locator("canvas");
    const bounds = await canvas.boundingBox();
    if (!bounds) throw new Error("Missing route map canvas");
    // The top controls reserve more room than attribution, so the fitted marker sits below center.
    await canvas.click({ position: { x: bounds.width / 2, y: bounds.height / 2 + 14 } });
    const popup = map.locator(".maplibregl-popup");
    const title = popup.getByRole("link", { name: routeResult.parks[0].name });
    const action = popup.getByRole("link", { name: "Avaa paikan sivu" });
    await expect(title).toBeVisible();
    await map.getByRole("button", { name: "Lähennä karttaa" }).press("Enter");
    const plannerUrl = page.url();

    for (const [index, link] of [title, action].entries()) {
      await expect(link).toBeVisible();
      await link.click();
      await expect(returnLink(page)).toBeVisible();
      if (index === 0) await returnLink(page).click();
      else await page.goBack();
      await expect(page).toHaveURL(plannerUrl);
      await expect(title).toBeVisible();
    }
    await page.reload();
    await expect(title).toBeVisible();

    await page.getByRole("button", { name: "Lista" }).click();
    const row = page.getByRole("link", { name: routeResult.parks[0].name });
    await row.scrollIntoViewIfNeeded();
    const rowPosition = await row.boundingBox();
    if (!rowPosition) throw new Error("Missing route row bounds");
    await row.click();
    await returnLink(page).click();
    await expect(row).toBeFocused();
    const restoredRow = await row.boundingBox();
    if (!restoredRow) throw new Error("Missing restored route row bounds");
    expect(Math.abs(restoredRow.y - rowPosition.y)).toBeLessThan(32);
    await page.getByRole("button", { name: "Kartta" }).click();
    await expect(title).toBeVisible();
    expect(submitted).toEqual(["search"]);
  });
}

test("nearby popup title and action return to the same visited marker", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const submitted = await stubPlannerSearch(page);
  await page.goto("/reissusuunnittelu");
  await page.getByRole("combobox", { name: "Lähtöpiste" }).fill("Helsinki");
  await page.getByRole("button", { name: "Hae paikat" }).click();
  const filters = page.getByRole("button", { name: "Suodattimet" });
  const status = page.getByRole("combobox", { name: "Näytetään" });
  await filters.click();
  await status.selectOption({ label: "Käydyt (1)" });
  await filters.click();
  await page.getByRole("button", { name: "Sovita kartta" }).click();
  const map = page.getByRole("application", { name: "Matkaoppaan lähialueen kartta" });
  await map.locator("canvas").click();
  const popup = map.locator(".maplibregl-popup");
  const title = popup.getByRole("link", { name: "Sipoonkorven kansallispuisto" });

  for (const link of [title, popup.getByRole("link", { name: "Avaa paikan sivu" })]) {
    await link.click();
    const back = returnLink(page);
    await back.focus();
    await expect(back).toBeInViewport();
    const bounds = await back.boundingBox();
    const header = await page.getByRole("banner").boundingBox();
    if (!bounds || !header) throw new Error("Missing return link or header");
    expect(bounds.y).toBeGreaterThanOrEqual(header.y + header.height);
    await back.press("Enter");
    await expect(title).toBeVisible();
    await expect(status).toBeHidden();
    await filters.click();
    await expect(status).toHaveValue("visited");
    await filters.click();
  }

  expect(submitted).toEqual(["nearby"]);
});

test.describe("Matkaopas popup at the mobile map edges", () => {
  test.use({
    viewport: { width: 354, height: 510 },
    hasTouch: true,
    colorScheme: "dark",
    reducedMotion: "reduce",
  });

  test("keeps the title and action inside the map for off-center markers on a short phone", async ({
    page,
  }) => {
    const name = "Mustikkasuonkallioiden luonnonsuojelualue";
    const place = nearbyResult.parks[0];
    await stubPlannerSearch(page, {
      ...nearbyResult,
      parks: [{ ...place, name, address: "Peltovuorentie 32 a, 01690 Vantaa" }],
    });
    await page.goto("/reissusuunnittelu");
    await page.getByRole("combobox", { name: "Lähtöpiste" }).fill("Helsinki");
    await page.getByRole("button", { name: "Hae paikat" }).click();
    const fit = page.getByRole("button", { name: "Sovita kartta" });
    await expect(fit).toBeVisible();

    const map = page.getByRole("application", { name: "Matkaoppaan lähialueen kartta" });
    const mapCanvas = map.locator("canvas");
    const popup = map.locator(".maplibregl-popup");
    const title = popup.getByRole("link", { name });
    const action = popup.getByRole("link", { name: "Avaa paikan sivu" });
    for (const side of [-1, 1]) {
      const bounds = await mapCanvas.boundingBox();
      if (!bounds) throw new Error("Missing map canvas");
      const x = bounds.width * (side < 0 ? 0.34 : 0.66);
      const y = bounds.height * 0.65;
      const zoom = 10;
      const worldSize = 512 * 2 ** zoom;
      const { lat, lon } = place.markerPoint;
      const markerY = (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2;
      const centerY = markerY - (y - bounds.height / 2) / worldSize;
      await page.evaluate(
        (camera) => {
          const saved = sessionStorage.getItem("matkaopas-search");
          if (!saved) throw new Error("Missing saved search");
          const entry = JSON.parse(saved);
          entry.snapshot.camera = camera;
          sessionStorage.setItem("matkaopas-search", JSON.stringify(entry));
        },
        {
          center: {
            lon: lon - ((x - bounds.width / 2) / worldSize) * 360,
            lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * centerY))) * 180) / Math.PI,
          },
          zoom,
        },
      );
      await page.reload();
      await expect(fit).toBeVisible();
      await mapCanvas.tap({ position: { x, y: y - 5 } });
      await expect(title).toBeVisible();
      const [mapBounds, popupBounds, actionBounds] = await Promise.all([
        mapCanvas.boundingBox(),
        popup.boundingBox(),
        action.boundingBox(),
      ]);
      if (!mapBounds || !popupBounds || !actionBounds) throw new Error("Missing popup or map");
      expect(popupBounds.x).toBeGreaterThanOrEqual(mapBounds.x);
      expect(popupBounds.x + popupBounds.width).toBeLessThanOrEqual(mapBounds.x + mapBounds.width);
      expect(popupBounds.y).toBeGreaterThanOrEqual(mapBounds.y);
      expect(popupBounds.y + popupBounds.height).toBeLessThanOrEqual(
        mapBounds.y + mapBounds.height,
      );
      expect(actionBounds.y + actionBounds.height).toBeLessThanOrEqual(
        mapBounds.y + mapBounds.height,
      );
      await action.tap({ trial: true });
      await page.keyboard.press("Escape");
      await expect(title).toHaveCount(0);
    }
  });
});
