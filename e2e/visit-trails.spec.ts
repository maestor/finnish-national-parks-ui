import { expect, test } from "@playwright/test";

// Fixture only the new visit assignment. Park geometry and the actual map remain real.
for (const width of [1280, 354]) {
  test(`visit trail badges select the map at ${width}px`, async ({ browser }, testInfo) => {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      colorScheme: width < 768 ? "dark" : "light",
      reducedMotion: width < 768 ? "reduce" : "no-preference",
    });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(7500);
      await page.route("**/auth/session", (route) =>
        route.fulfill({
          json: {
            user: { email: "fixture@example.test", name: "Fixture", role: "admin", sub: "fixture" },
          },
        }),
      );
      await page.route("**/api/admin/parks/sipoonkorven-kansallispuisto/visits", (route) =>
        route.fulfill({
          json: {
            visits: [
              {
                id: 999999,
                visitedOn: "2026-11-12",
                createdAt: "2026-11-12",
                updatedAt: "2026-11-12",
                route: "Rantaniitty",
                areas: [{ id: 4, slug: "byabackenin-laakso", name: "Byabäckenin laakso" }],
                additionalAreas: ["Rantaniitty"],
                additionalTrails: ["Oma polku"],
                note: "Käynnin muistiinpanot",
                author: null,
                status: "draft",
                location: null,
                trip: null,
                tripStopOrder: null,
                images: [],
                excludeFromRoute: false,
                trails: [
                  { id: 1, slug: "byabackenin-polku", name: "Byabäckenin polku" },
                  { id: 2, slug: "bakunkarr-rengasreitti", name: "Bakunkärr rengasreitti" },
                  {
                    id: 3,
                    slug: "missing-geometry",
                    name: "Pitkä reitin nimi ilman karttageometriaa näyttää rivittymisen pienellä näytöllä",
                  },
                ],
              },
            ],
          },
        }),
      );
      await page.route("**/api/admin/parks/sipoonkorven-kansallispuisto/visibility", (route) =>
        route.fulfill({ json: { visibility: "visible" } }),
      );
      await page.goto("/paikka/sipoonkorven-kansallispuisto?visit=999999#visit-history");
      const visit = page.locator("#park-visit-999999");
      const locations = visit.locator("section").filter({
        has: page.getByRole("heading", { name: "Alueet, paikat ja reitit", exact: true }),
      });
      await expect(locations.getByText("Rantaniitty")).toBeVisible();
      await expect(locations.getByText("Oma polku")).toBeVisible();
      await expect(locations.getByRole("button", { name: /Rantaniitty|Oma polku/ })).toHaveCount(0);
      await expect(locations.getByRole("link", { name: /Rantaniitty|Oma polku/ })).toHaveCount(0);
      await expect(visit.getByText("Rantaniitty", { exact: true })).toHaveCount(1);
      await expect(visit.getByText("Oma polku", { exact: true })).toHaveCount(1);
      await expect(visit.getByText("+1", { exact: true })).toBeVisible();
      await expect(visit.getByText("+3", { exact: true })).toHaveCount(0);
      await expect(visit.getByRole("button", { name: "Piilota lisätiedot" })).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      await visit.screenshot({ path: testInfo.outputPath(`visit-trails-${width}.png`) });
      const trail = visit.getByRole("button", { name: "Näytä Byabäckenin polku kartalla" });
      await trail.press("Enter");
      const location = page.locator("#park-location");
      await expect(location).toBeFocused();
      await expect(location.getByTestId("selection-details")).toContainText("Byabäckenin polku");
      await expect(location.locator(".maplibregl-map")).toBeVisible();
      await expect
        .poll(async () => location.evaluate((el) => Math.abs(el.getBoundingClientRect().top - 112)))
        .toBeLessThan(6);
      await trail.click();
      await expect(location).toBeFocused();
      await expect(location.getByTestId("selection-details")).toContainText("Byabäckenin polku");
      await visit.getByRole("button", { name: "Näytä Bakunkärr rengasreitti kartalla" }).click();
      await expect(location.getByTestId("selection-details")).toContainText(
        "Bakunkärr rengasreitti",
      );
      await expect(location.locator(".maplibregl-map")).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      await visit.getByRole("button", { name: "Piilota lisätiedot" }).click();
      await expect(visit.locator("#visit-details-999999")).toHaveAttribute("inert");
    } finally {
      await context.close();
    }
  });
}
