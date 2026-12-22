import { expect, type Locator, test } from "@playwright/test";

const expectAlignedMetrics = async (story: Locator, expectedCounts: number[]) => {
  const groups = await story.evaluate((root) => {
    const byParent = new Map<Element, { top: number; labelTop: number; valueBottom: number }[]>();
    for (const metric of root.querySelectorAll("[data-story-metric]")) {
      const label = metric.querySelector("[data-metric-label]");
      const value = metric.querySelector("[data-metric-value]");
      const grid = metric.parentElement;
      if (!grid || !label?.textContent?.trim() || !value || !/^\d+$/.test(value.textContent ?? ""))
        throw new Error("Missing review metric");
      const row = byParent.get(grid) ?? [];
      row.push({
        top: metric.getBoundingClientRect().top,
        labelTop: label.getBoundingClientRect().top,
        valueBottom: value.getBoundingClientRect().bottom,
      });
      byParent.set(grid, row);
    }
    return [...byParent.values()];
  });
  expect(groups.map((group) => group.length)).toEqual(expectedCounts);
  for (const group of groups) {
    for (const metric of group) {
      const row = group.filter((other) => Math.abs(other.top - metric.top) < 2);
      for (const key of ["labelTop", "valueBottom"] as const) {
        const positions = row.map((other) => other[key]);
        expect(Math.max(...positions) - Math.min(...positions), key).toBeLessThan(2);
      }
    }
  }
};
const expectGalleryAlignment = async (cards: Locator) => {
  expect(await cards.count()).toBeGreaterThan(2);
  const rows = await cards.evaluateAll((elements) =>
    elements.map((card) => {
      const media = card.firstElementChild;
      const content = card.lastElementChild;
      if (!(media && content)) throw new Error("Expected a media slot and card content");
      const [title, date, details] = content.children;
      const areaLabel = [...content.querySelectorAll("span")].find((element) =>
        /^Alue(?:et)?:$/.test(element.textContent ?? ""),
      );
      const areas = areaLabel?.parentElement?.parentElement;
      const trails = [...content.querySelectorAll("p")].find((element) =>
        /^\s*Reit(?:ti|it):/.test(element.textContent ?? ""),
      );
      return {
        top: card.getBoundingClientRect().top,
        mediaHeight: media.getBoundingClientRect().height,
        titleTop: title.getBoundingClientRect().top,
        dateTop: date.getBoundingClientRect().top,
        detailsTop: areas || trails ? details?.getBoundingClientRect().top : undefined,
        labelGap:
          areas && trails
            ? trails.getBoundingClientRect().top - areas.getBoundingClientRect().bottom
            : undefined,
      };
    }),
  );
  const labelGaps = rows.flatMap(({ labelGap }) => (labelGap === undefined ? [] : [labelGap]));
  expect(labelGaps.length).toBeGreaterThan(0);
  for (const gap of labelGaps) {
    expect(gap, "space between area and trail labels").toBeGreaterThan(0);
  }
  for (const item of rows) {
    const row = rows.filter((other) => Math.abs(other.top - item.top) < 2);
    for (const key of ["mediaHeight", "titleTop", "dateTop", "detailsTop"] as const) {
      const values = row.flatMap((card) => (card[key] === undefined ? [] : [card[key]]));
      if (values.length > 1) {
        expect(Math.max(...values) - Math.min(...values), key).toBeLessThan(2);
      }
    }
  }
};

// Uses the local 2026 review dataset and the loopback-only development login.
for (const [width, colorScheme] of [
  [1440, "dark"],
  [1024, "light"],
  [354, "dark"],
] as const) {
  test(`year review keeps visit slots and magnet rows aligned at ${width}px`, async ({
    browser,
  }, testInfo) => {
    const context = await browser.newContext({
      viewport: { width, height: width === 354 ? 708 : 1000 },
      colorScheme,
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      await page.goto("/auth/dev-login");
      await page.goto("/hallinta/vuosikatsaus?year=2026");
      const story = page.locator('[data-testid="year-review-story"]:visible');
      await expect(story).toBeVisible();
      // Reduced motion shows the breakdown even before the slide becomes active.
      const seasons = story
        .getByRole("list", { name: "Käynnit vuodenajoittain" })
        .getByRole("listitem");
      await expect(seasons).toHaveCount(4);
      for (const season of await seasons.all()) {
        const percentage = Number((await season.textContent())?.match(/(\d+)%/)?.[1]);
        const fill = await season.locator('div[aria-hidden="true"]').evaluate((track) => {
          const bar = track.firstElementChild;
          if (!bar) throw new Error("Missing seasonal bar");
          return (100 * bar.getBoundingClientRect().width) / track.getBoundingClientRect().width;
        });
        expect(Math.abs(fill - percentage)).toBeLessThan(0.51);
      }
      const intro = story.locator('[data-card-index="0"]');
      const tripLabel = intro.getByText("Retkiä yhteensä", { exact: true });
      const tripTotal =
        (await tripLabel.locator("..").locator("[data-metric-value]").textContent()) ?? "";
      expect(tripTotal).toMatch(/^\d+$/);
      await expect(intro.getByText("Paikat yhteensä", { exact: true })).toHaveCount(0);
      const summary = story.locator("[data-card-index]").last();
      const summaryTrip = summary.getByText("Retkiä yhteensä", { exact: true });
      const summaryTiles = summaryTrip.locator("../..");
      expect(await summaryTiles.locator("[data-metric-label]").allTextContents()).toEqual([
        "Retkiä yhteensä",
        "Käynnit yhteensä",
        "Uudet paikat",
        "Kuvaa",
        "Aktiivista kuukautta",
      ]);
      await expect(summaryTrip.locator("..").locator("[data-metric-value]")).toHaveText(tripTotal);
      await expectAlignedMetrics(story, [3, 5]);

      const milestones = story
        .locator("[data-card-index]")
        .filter({ hasText: /Vuoden ensimmäinen|Vuoden viimeinen/ });
      expect(await milestones.count()).toBe(2);
      for (const milestone of await milestones.all()) {
        const tiles = milestone.getByText("Kuvaa", { exact: true }).locator("../..");
        const bounds = await tiles.evaluate((grid) =>
          [...grid.children].map((tile) => {
            const { width, top, bottom } = tile.getBoundingClientRect();
            return { width, top, bottom };
          }),
        );
        expect(bounds.length).toBeGreaterThan(1);
        expect(
          Math.max(...bounds.map((tile) => tile.width)) -
            Math.min(...bounds.map((tile) => tile.width)),
        ).toBeLessThan(2);
        for (let index = 1; index < bounds.length; index += 1) {
          expect(bounds[index].top).toBeGreaterThan(bounds[index - 1].bottom);
        }
      }
      const photos = story.locator("img:visible");
      expect(await photos.count()).toBeGreaterThan(2);
      for (const photo of await photos.all()) {
        await expect(photo).toHaveCSS("object-fit", "cover");
        expect(
          await photo.evaluate((image) => {
            const frame = image.parentElement;
            if (!frame) throw new Error("Missing photo frame");
            const style = getComputedStyle(image);
            return (
              image.clientWidth === frame.clientWidth &&
              image.clientHeight === frame.clientHeight &&
              style.padding === "0px"
            );
          }),
          "photo fills the frame without padding",
        ).toBe(true);
      }
      const cards = story.getByRole("article");
      expect(await cards.count()).toBeGreaterThan(2);
      const rows = await cards.evaluateAll((elements) =>
        elements.map((card) => {
          const media = card.firstElementChild;
          const content = card.lastElementChild;
          if (!(media && content)) throw new Error("Expected a media slot and card content");
          const [title, date, details] = content.children;
          const areaLabel = [...content.querySelectorAll("span")].find((element) =>
            /^Alue(?:et)?:$/.test(element.textContent ?? ""),
          );
          const areas = areaLabel?.parentElement?.parentElement;
          const trails = [...content.querySelectorAll("p")].find((element) =>
            /^\s*Reit(?:ti|it):/.test(element.textContent ?? ""),
          );
          return {
            top: card.getBoundingClientRect().top,
            mediaHeight: media.getBoundingClientRect().height,
            titleTop: title.getBoundingClientRect().top,
            dateTop: date.getBoundingClientRect().top,
            detailsTop: areas || trails ? details?.getBoundingClientRect().top : undefined,
            labelGap:
              areas && trails
                ? trails.getBoundingClientRect().top - areas.getBoundingClientRect().bottom
                : undefined,
          };
        }),
      );
      const labelGaps = rows.flatMap(({ labelGap }) => (labelGap === undefined ? [] : [labelGap]));
      expect(labelGaps.length).toBeGreaterThan(0);
      for (const gap of labelGaps) {
        expect(gap, "space between area and trail labels").toBeGreaterThan(0);
      }
      for (const item of rows) {
        const row = rows.filter((other) => Math.abs(other.top - item.top) < 2);
        for (const key of ["mediaHeight", "titleTop", "dateTop", "detailsTop"] as const) {
          const values = row.flatMap((card) => (card[key] === undefined ? [] : [card[key]]));
          if (values.length > 1) {
            expect(Math.max(...values) - Math.min(...values), key).toBeLessThan(2);
          }
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      const sectionCount = await story.locator("[data-card-index]").count();
      const map = story.locator("[data-card-index]").nth(sectionCount - 2);
      await expect(map.getByRole("heading", { name: "Vuosi kartalla" })).toBeVisible();
      await expect(map.getByRole("status")).toHaveCSS("opacity", "1");
      await expect(story.locator("[data-card-index]").nth(sectionCount - 3)).toContainText(
        "Käynnit vuodenajoittain",
      );
      const mapButton = story.getByRole("button", {
        name: `Siirry korttiin ${sectionCount - 1}/${sectionCount}`,
        exact: true,
      });
      await story
        .locator("[data-card-index]")
        .nth(sectionCount - 3)
        .scrollIntoViewIfNeeded();
      await mapButton.press("Enter");
      await expect(mapButton).toHaveAttribute("aria-current", "step");
      await expect(map.getByTestId("visit-map")).toBeInViewport();
      await map.screenshot({ path: testInfo.outputPath("visit-map.png") });
      const picker = map.getByRole("combobox");
      if (await picker.isVisible()) {
        const longest = await picker
          .locator("option:not(:disabled)")
          .evaluateAll(
            (options) =>
              options.map((option) => option.textContent).sort((a, b) => b.length - a.length)[0],
          );
        expect(longest).toMatch(/^\d{1,2}\.\d{1,2}\. · /);
        await picker.selectOption({ label: longest });
        await expect(map.getByRole("status")).toContainText(longest.split(" · ")[1]);
        const inset = await picker.evaluate((select) => {
          const arrow = select.nextElementSibling;
          if (!arrow) throw new Error("Missing picker arrow");
          return select.getBoundingClientRect().right - arrow.getBoundingClientRect().right;
        });
        expect(inset).toBeGreaterThanOrEqual(8);
        await picker.locator("..").screenshot({ path: testInfo.outputPath("visit-picker.png") });
      } else {
        const first = map.getByRole("radio").first();
        await expect(first).toHaveAccessibleName(/\d{1,2}\.\d{1,2}\.$/);
        await first.check();
        await first.press("ArrowDown");
        await expect(map.getByRole("radio").nth(1)).toBeChecked();
      }
      const marker = map.getByTestId("visit-map").locator("circle:has(title)").last();
      const place = await marker.locator("title").evaluate((title) => title.textContent);
      await marker.click();
      await expect(map.getByRole("status")).toContainText(place);
      const lastMilestoneIndex = Number(await milestones.last().getAttribute("data-card-index"));
      await story
        .getByRole("button", {
          name: `Siirry korttiin ${lastMilestoneIndex + 1}/${sectionCount}`,
          exact: true,
        })
        .click();
      await expect(milestones.last()).not.toHaveAttribute("data-story-entry-state", "upcoming");
      const milestoneImage = milestones.last().getByRole("img");
      await milestoneImage.scrollIntoViewIfNeeded();
      await expect
        .poll(() => milestoneImage.evaluate((image) => (image as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
      await milestones.last().screenshot({ path: testInfo.outputPath("milestone.png") });
      const magnetSection = cards.first().locator("xpath=ancestor::section[1]");
      const magnetIndex = Number(await magnetSection.getAttribute("data-card-index"));
      await story
        .getByRole("button", {
          name: `Siirry korttiin ${magnetIndex + 1}/${sectionCount}`,
          exact: true,
        })
        .click();
      await expect(magnetSection).not.toHaveAttribute("data-story-entry-state", "upcoming");
      await expect(cards.first().getByRole("img")).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("magnet-grid.png") });
    } finally {
      await context.close();
    }
  });
  test(`date-range review aligns totals, gallery rows and itinerary stops at ${width}px`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height: width === 354 ? 708 : 1000 },
      colorScheme,
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      await page.goto("/auth/dev-login");
      await page.goto(
        "/hallinta/ajanjaksokatsaus?name=Asettelu&startDate=2026-07-01&endDate=2026-10-31",
      );
      const story = page.locator('[data-testid="date-range-review-story"]:visible');
      await expect(story).toBeVisible();
      expect(await story.getByText(/^Alue(?:et)?:$/).count()).toBeGreaterThan(0);
      await expectAlignedMetrics(story, [4]);
      const gallery = story
        .locator('[data-testid^="date-range-review-park-grid-"][data-layout="dense"]')
        .first();
      await expectGalleryAlignment(story.getByRole("article"));
      const columnCount = async (items: Locator) =>
        items.evaluateAll(
          (nodes) =>
            new Set(nodes.map((item) => Math.round(item.getBoundingClientRect().left))).size,
        );
      expect(await columnCount(gallery.getByRole("article"))).toBe(
        width === 1440 ? 4 : width === 1024 ? 3 : 1,
      );
      const itinerary = story
        .getByRole("list", { name: "Retken kaikki käynnit" })
        .filter({ has: page.getByRole("link", { name: "Liminganlahti" }) });
      const stops = itinerary.getByRole("listitem");
      await expect(stops).toHaveCount(10);
      expect(await columnCount(stops)).toBe(width === 1440 ? 2 : 1);
      await expect(stops.last().getByRole("link")).toBeVisible();
      await expect(gallery.getByRole("article").first()).toHaveCSS("opacity", "1");

      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    } finally {
      await context.close();
    }
  });
}

test("year review reveals the northernmost destination only after the map plays", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/auth/dev-login");
  await page.goto("/hallinta/vuosikatsaus?year=2026");
  const story = page.locator('[data-testid="year-review-story"]:visible');
  const map = story.locator("[data-card-index]").filter({ has: page.getByTestId("visit-map") });
  const highlight = map.getByRole("status");
  await expect(map).toHaveAttribute("data-story-entry-state", "upcoming");
  await expect(highlight).toContainText("Pohjoisin kohde");
  expect(await highlight.evaluate((element) => getComputedStyle(element).opacity)).toBe("0");
  const showMap = async () =>
    map.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
  await showMap();
  await expect(map).toHaveAttribute("data-story-entry-state", "entry");
  await expect(highlight).toHaveCSS("opacity", "0");
  await expect(highlight).toHaveCSS("opacity", "1", { timeout: 6000 });
  await story
    .locator("[data-card-index]")
    .first()
    .evaluate((element) => element.scrollIntoView({ behavior: "instant" }));
  await expect(map).toHaveAttribute("data-story-entry-state", "seen");
  await showMap();
  await expect(highlight).toHaveCSS("opacity", "1");
});

test("keyboard next reaches the photo even before the period navigation sticks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 354, height: 708 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/auth/dev-login");
  await page.goto(
    "/hallinta/ajanjaksokatsaus?name=Asettelu&startDate=2026-07-01&endDate=2026-10-31",
  );
  const story = page.locator('[data-testid="date-range-review-story"]:visible');
  const next = story.getByRole("button", { name: "Seuraava" });
  await next.scrollIntoViewIfNeeded();
  await next.press("Enter");
  const photo = story.locator('[data-card-index="1"]');
  await expect(photo).toHaveAttribute("data-story-entry-state", "entry");
  await expect
    .poll(() =>
      photo.evaluate((section) => {
        const controls = section
          .closest('[data-testid="date-range-review-story"]')
          ?.querySelector("nav")?.parentElement;
        if (!controls) throw new Error("Missing story controls");
        return section.getBoundingClientRect().top - controls.getBoundingClientRect().bottom;
      }),
    )
    .toBeCloseTo(20, 0);
  const step = story.getByRole("button", { name: /^Siirry korttiin 2\// });
  await expect(step).toBeFocused();
  await expect(step).toHaveAttribute("aria-current", "step");
});

test("a single revisit uses a responsive photo alongside its details on desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/auth/dev-login");
  await page.goto(
    "/hallinta/ajanjaksokatsaus?name=Asettelu&startDate=2026-10-01&endDate=2026-10-31",
  );
  const slide = page
    .locator("[data-card-index]:visible")
    .filter({ has: page.getByRole("heading", { name: "Paluu tuttuihin paikkoihin" }) });
  const place = slide.getByRole("article");
  await expect(place).toHaveCount(1);
  const photo = place.getByRole("img");
  await photo.scrollIntoViewIfNeeded();
  await expect(photo).toHaveAttribute("srcset", /\d+w/);
  const frame = await photo.boundingBox();
  const title = await place.getByRole("link").boundingBox();
  if (!frame || !title) throw new Error("Missing revisit photo or link");
  expect(frame.x + frame.width).toBeLessThan(title.x);
  expect(title.y).toBeGreaterThan(frame.y);
  expect(title.y).toBeLessThan(frame.y + frame.height);
});
