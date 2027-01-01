# Testing Guide

Featured-image UI tests should cover lazy candidate loading, selection/cancel/save/clear, pagination, and accessible dialog controls. Browser verification covers the admin slot and public hero at desktop and 354px mobile in light and dark themes.
Admin invitation UI tests cover the accessible email form, generated link output, copy action, and already-enrolled error state. Admin management UI tests cover super-admin visibility, role changes, self-action hiding, removal confirmation, and error states. Backend integration tests cover token expiry/use, identity matching, admin-row provisioning, super-admin authorization, role changes, self-protection, and removal.
Trip archive UI tests should cover the server-rendered first batch, cursor append/deduplication, initial and later-page retry states, empty/end states, accessible card links, and the no-store same-origin proxy. Browser verification should inspect `/retket` at desktop and 354px mobile in both themes when an authorized local runtime is available.

Visit timeline behavior tests cover optimized covers and thumbnail fallback for standalone/trip visits, eager loading for the first two thumbnails across trip/standalone boundaries with later and appended thumbnails lazy, imageless cards, chronological batches without splitting trips, automatic scroll-triggered append/status without focus changes, observer cleanup, and reset on year/month/view changes. Inspect `/kaynnit` at desktop and `354x708` in both themes. API ordering, reorder/delete, publication privacy and resource budgets are verified in the sibling API.

This project follows **behavior-first TDD**: write the realistic usage story first, turn it into a failing test, implement the smallest change to pass, then refactor.

Read the `intelligence-testing` skill (`.agents/skills/intelligence-testing/`) for the full philosophy. This document applies it to this codebase.

---

## Testing Stack

| Layer            | Tool                                               | Command                 |
| ---------------- | -------------------------------------------------- | ----------------------- |
| Unit / Component | Vitest + jsdom + Testing Library                   | `npm run test`          |
| Coverage         | Vitest + V8 coverage                               | `npm run test:coverage` |
| E2E              | Playwright                                         | `npm run test:e2e`      |
| Quality Gate     | Typecheck, lint, Vitest with coverage, and build   | `npm run verify`        |

---

## Test Layers

### 1. Component / Behavior Tests (Vitest + jsdom)

**Use for:** UI rendering, interactions, loading states, empty states, error states, accessibility.

**Location:** `src/**/*.test.ts` or `src/**/*.test.tsx`

**Bias:** Start here for most UI changes. Test what the user sees, not internal methods.

Example patterns in this repo:

```tsx
// src/components/layout/header.test.tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Header } from "./header";

describe("Header", () => {
  it("renders site title link", () => {
    render(<Header />);
    expect(screen.getByRole("link", { name: "layout.siteTitle" })).toBeInTheDocument();
  });
});
```

The shared admin image queue is covered through both `VisitImageSection` and `TripStopImageSection`: preparation/upload progress, controls locked during upload, failure pausing before later files, retry order, and local multipart/direct-upload paths. Browser checks should include pending, uploading, and paused cards at mobile and desktop sizes in light and dark themes.

**Key conventions:**

- Query by role, label, or text — not by CSS class or test-id
- Prefer `userEvent` for clicks, typing, selection, and toggle behavior; keep `fireEvent` for lower-level cases such as custom keyboard events, file inputs, or browser APIs that `userEvent` does not model well
- Use translation keys (e.g., `"layout.siteTitle"`) because tests mock `next-intl`
- Mock external libraries at the module level (see `park-map.test.tsx` for `maplibre-gl` mock)
- Mock `env.ts` values in `src/test/setup.ts` if needed

**React `act(...)` warnings fail the Vitest run.** The shared setup enforces this during
`npm test`, focused Vitest runs, and the coverage step in `npm run verify`. Re-run
the reported test file with `npm test -- path/to/component.test.tsx` to investigate.

- Await `userEvent` interactions and use `findBy*` or `waitFor` to assert the UI after asynchronous work.
- Wrap updates a test triggers directly, such as advancing a fake timer, resolving a controlled promise, or firing a mock library callback, in `act`. Await asynchronous `act` calls before asserting.
- Fix the update timing at the test boundary and keep React warnings enabled.

### 1.5. Route / App Router Integration Tests

**Use for:** `page.tsx` and `layout.tsx` modules, route shells, metadata, and page-level fallbacks.

**Bias:** Prefer integration-style route tests over isolated page rendering when working in the App Router.

Project-specific expectations:

- Render page modules through the real segment layout when practical so the test proves the route shell, not only the page body
- Test `generateMetadata` for page modules when titles or other metadata are part of the user-visible route contract
- Mock heavy child components where needed, but keep the page or layout composition real
- Use these tests to cover route-level success, empty, error, and not-found behavior before dropping to helper-only tests
- Trip and visit preview page tests should cover saved admin reads, noindex metadata, 404 versus operational errors, and canonical Finnish route shims. Admin preview API proxies must deny missing/non-admin sessions and preserve no-store responses.
- Park trail visit tests should cover exact current-trail slug membership, public/admin collection changes, missing trail data, map styling precedence, and repeated dated-link navigation including keyboard, history and reduced motion. Verify desktop and mobile light/dark layouts without a map legend.
- Park visit history tests should prove empty history and its navigation link are absent, section navigation is absent when location is the only section, public visitors receive only public visits, and authenticated admins load their park's admin projection. Draft-only history must appear with its navigation after the admin refresh, draft entries show a visible **Luonnos** label, and admin actions provide the park-prefilled add-visit link even without history. Trip assignment tests should exclude draft visits from the available choices.

### 2. E2E Tests (Playwright)

**Use for:** Cross-page flows, routing, auth redirects, responsive behavior, keyboard flows.

**Location:** `e2e/*.spec.ts`

**Bias:** Write E2E when the behavior spans multiple pages or requires a real browser.

Example:

```ts
// e2e/smoke.spec.ts
import { expect, test } from "@playwright/test";

test("home page loads", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Reissuvihko/);
});
```

**Running E2E:**

```bash
# Quick check (Chromium only)
npm run test:e2e

# Full check (all browsers + mobile)
npm run test:e2e:all
```

Playwright normally starts the dev server (`npm run dev`) if not already running. When server startup is not authorized, first confirm the existing UI at port 4300 and run with a temporary config that sets `webServer: undefined`.

For linked-trail park locations, cover the area-to-trail-to-area flow and material eligibility in behavior and page tests. Verify camera requests, direct map picking, modal focus and lazy loading at their owning boundaries; browser checks must exercise real MapLibre hover, overlap and touch at desktop and mobile widths in both themes.

Matkaopas behavior tests cover the visit-status default at small and large result counts, independent type and distance filters, filter reset to the initial distance, zero-result actions, retained results after failures, superseded requests, and unavailable or expired restoration. The map tests cover automatic initial fit of visible places, the top-left fit control after filtering, camera updates on `moveend`, and both contextual popup links. Run these tests with `npm test -- src/components/trip-planner`.

Run `npm run test:e2e -- e2e/trip-planner.spec.ts` against the local UI and a catalogue with Nuuksio, Sipoonkorpi and Repovesi. The tests stub only planner responses and map tiles. They exercise real place routes and map interaction, check that a long popup stays inside a short mobile map, verify focus and scroll restoration after the return link, Back, Forward and reload, and confirm that copying a contextual URL to a fresh session leaves a standalone place page. Check 320 and 390 px widths, desktop, and short landscape in both themes. Verify device Back, touch scrolling and announcements with a screen reader on a physical phone for release acceptance.

The home smoke flow checks feature headings, independent archive links and navigation to Magneettijahti. Reduced-motion checks cover shared cards on `/` and `/retket` with a published-memory dataset. Home behavior tests cover independent empty slots, missing notes/media, failed images, Finnish deep links and zero progress; archive tests protect ordinary/modified navigation and Back-state handling.

The signed-out control-panel smoke checks the canonical `/kirjaudu` redirect and login action. It does not assume an authenticated browser session or expose admin pages without login; authenticated rendering remains covered by owning behavior tests and local admin browser inspection.

`e2e/breadcrumbs.spec.ts` checks legacy archive redirects, direct trip entry, the complete mobile accessibility path, visually reduced ancestors and their keyboard-focus reveal, parent navigation, front-page/map omission, and placement as the first content in public archive/planner heroes. It requires a published trip for the detail flow. Component and route tests cover the Finnish route matrix, loaded entity names, admin list/new/edit/preview trails, and one non-link current item; inspect separator baselines, wrapped titles, and both themes in the browser.

`e2e/year-review-layout.spec.ts` checks icon totals and gallery rows in both reviews,
the responsive photo for a single October revisit, the ten-stop period itinerary
at one and two columns, and keyboard navigation
from the cover before the controls become sticky. It requires the [local admin login](DEVELOPMENT.md#local-ai-agent-login)
and populated 2026 year and date-range previews. See the spec for its exact
fixture requirements.

`e2e/section-anchors.spec.ts` checks direct entry, reload, and section-link clicks for shared trip-description and park-about links in fresh browser contexts with delayed client scripts, under normal and reduced motion. It checks the active link, consistent alignment below the sticky navigation, and a visible main header until the visitor scrolls. It requires a published trip with a description and a linked park with an about section; run it at desktop and `354x708` mobile sizes. Component tests protect short/final-section selection, streamed/hidden targets, header-offset changes, unchanged history, restoration cleanup, and header protection during automatic positioning versus user input.

`e2e/park-visit-anchors.spec.ts` distinguishes a deep link to an older visit
from navigation to the history heading. It uses the local Sipoonkorpi fixture
with published visit 21 and checks entry and reload at desktop and mobile
sizes under normal and reduced motion.

`e2e/park-map-popup.spec.ts` opens Pyhä-Häkki from the `/paikat` search on a touch viewport, checks that the popup fits at narrow and short sizes, and follows **Viimeisin käynti** to the expanded visit with the matching date. It requires Pyhä-Häkki with a published visit containing expandable details in the local dataset.

`e2e/skip-to-content.spec.ts` checks the shared **Siirry sisältöön** link on `/` and `/kirjaudu` at desktop and `354x708` in both themes: it is initially visually hidden, appears on the first Tab press without clipping, focuses the main content on Enter, and lets the next Tab continue inside that content. The root-layout tests also protect the translated link and focusable main target. Inspect the focused link's stacking, contrast, and outline in the browser.

**Responsive verification note:**

- Treat `354x708` CSS pixels as the smallest supported mobile viewport for this app. It matches the team's OnePlus Nord 3 baseline where small-screen layout issues tend to surface first.
- When a change affects mobile layout, sticky navigation, text wrapping, spacing, or overflow, verify the affected route at `354x708` in addition to any larger mobile preset.

## Production cache verification

Before maintainer review, run `npm run test:cache` when changing public rendering, route caching, sitemap generation, fixed icons, the cookie-aware park rewrite, or service worker retirement. It builds against a stopped synthetic API endpoint, then owns temporary loopback fixture/UI servers on ports 4398/4399. Both ports must be free. Synthetic API and JWT settings override the corresponding local settings. The command replaces the local `.next` production build and closes its browser and servers on completion or failure.

The check proves rendered cache hits without repeated API reads, edit and sitemap invalidation, super-admin bulk refresh of park and trip details, withdrawal with the normal mutation profile, hidden-park isolation in both request orders, upstream failure recovery, Finnish redirects, query-selected visit links on reload, and public HTML before hydration. Its import fixture also covers parent refresh after a trail rename, disappearance of the former standalone URL, unaffected detail reuse, unauthorized invalidation rejection, and stable application media URLs in public HTML. It checks the cache management page at desktop and mobile sizes, the production prerender manifest for on-demand pages and build-generated icons. Fixtures in `src/test/fixtures/public-cache.mts` are checked against generated API types.

The PWA check exercises a browser upgrade from an active legacy worker, scoped cache and registration removal with another tab open, and preservation of cookies and preferences. It also checks the install manifest, icons, and Chromium installability on a fresh visit. Browser checks use the project's version-matched Chromium headless shell with `headless: true`, no desktop browser channel and no personal session. Install the prerequisite with `npx playwright install chromium --only-shell` if absent. Report the cache check alongside focused Vitest results in the review handoff. See the [verification checklist](#verification-checklist-before-handoff).

## Coverage Baseline

Use `npm run test:coverage` when you want the current coverage baseline for the Vitest suite.

- Follow the `intelligence-testing` skill when deciding what coverage work matters: protect realistic behavior first, then measure.
- The command writes reports to `coverage/`, including an HTML report and `coverage-summary.json` for before/after comparisons.
- The report intentionally excludes non-app noise such as top-level tool config files, `next-env.d.ts`, `e2e/**` specs, generated API types, `src/test/**` helpers, and framework-only entrypoints like the proxy, manifest, and robots. The static retirement script is exercised by `npm run test:cache`.
- Coverage thresholds are enforced at `90%` for statements, functions, and lines, and `83%` for branches.
- Keep runtime hooks, `lib/**`, i18n request code, and other real app support modules in the report unless the team explicitly decides they are outside the product-code baseline.
- Treat coverage as a feedback tool, not a replacement for behavior-first test selection.

### 3. Unit Tests (Vitest)

**Use for:** Pure logic, deterministic helpers, reducers, parsers, and utilities that are awkward to reach through component tests.

**Bias:** Keep these narrow and focused. One strong behavior test is better than five thin unit tests for the same flow.

Example:

```ts
// src/lib/cn.test.ts
import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("merges tailwind classes without conflicts", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });
});
```

---

## TDD Workflow

For every feature or fix:

1. **Frame the usage story**
   - Who is the actor? (public visitor, authenticated admin, API consumer)
   - What do they do?
   - What should they observe?
   - What can realistically go wrong?

2. **Pick the first failing test**
   - UI change → component test with Testing Library
   - Cross-page flow → E2E test
   - Pure helper → unit test

3. **Go red** — make the test fail for the right reason

4. **Go green** — implement the smallest production change that passes

5. **Add realistic scenarios** — success, loading, empty, invalid input, failure

6. **Refactor** — only after behavior is protected by tests

---

## Project-Specific Test Setup

### Global Mocks (`src/test/setup.ts`)

Already configured:

- `next-intl` — returns translation keys as strings (`"namespace.key"`)
- `next/navigation` — mocked router
- `@/lib/env` — mocked environment variables for test environment

### I18n Test Helper (`src/test/i18n.tsx`)

Use when a component needs real translations:

```tsx
import { I18nProvider } from "@/test/i18n";

render(
  <I18nProvider>
    <MyComponent />
  </I18nProvider>,
);
```

### Mocking External Libraries

For heavy third-party libraries (e.g., `maplibre-gl`), mock the entire module:

```ts
vi.mock("maplibre-gl", () => ({
  default: {
    Map: vi.fn(() => ({ on: vi.fn(), remove: vi.fn() })),
    Marker: vi.fn(() => ({ addTo: vi.fn() })),
    // ...
  },
}));
```

### Mocking Auth State

`src/app/auth/login-flow.test.ts` exercises the real frontend login, Google-start and callback handlers with backend fetch fixtures. It proves forwarding of public return paths (including query/fragment) to the API, login-page omission of `returnTo`, preservation of API redirect destinations and OAuth/session cookies (including deletion attributes), invitations, rejection of unsafe destinations, and unchanged login-error responses. Login-link behavior tests cover keyboard, modified and middle-click activation. API integration tests verify successful Google-token/allowlist authentication and direct public return for both direct API and frontend-proxied callback configurations; frontend fixtures alone must not be treated as proof of a direct API callback flow.

The `useAuth` hook fetches the frontend `/auth/session` endpoint, returning `{ user: AuthUser | null }`. Hook tests cover signed-in and anonymous state, concurrent requests, short-lived result reuse, failures, unmounting, and logout. `src/app/auth/session/route.test.ts` exercises the real proxy with backend fetch fixtures: anonymous requests skip the backend, signed-in requests retain user and super-admin details, backend 401 responses become successful anonymous sessions, service failures remain errors, and responses stay private/no-store. In component tests, mock `apiFetch` with the session envelope or mock the hook itself depending on what you're testing:

```ts
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    isAuthenticated: true,
    isLoading: false,
    user: { email: "admin@example.com", id: "admin-sub", isSuperAdmin: false, name: "Admin", picture: "" },
    logout: vi.fn(),
  }),
}));
```

---

## Security And Sustainability Verification

When a change touches security, resilience, or resource usage, add the cheapest test that can fail for the real reason:

- **Auth, proxy, and admin boundaries** — Cover unauthenticated redirects, trusted-cookie handling, header rewriting, and the expected allow or deny behavior for mutation routes.
- **Cache invalidation and public freshness** — Test that revalidation only happens through the intended trusted path and that the right tags or routes are refreshed.
- **Trip route visibility** — Test authenticated route-waypoint proxy writes, contiguous mixed visit/stop/waypoint ordering, and public trip rendering based on `route.available` rather than visible itinerary count.
- **External origins and uploads** — Verify that remote asset and upload flows only use the documented allowlist or trusted target set, especially when changing image, map, or presigned-upload behavior.
- **Secrets and client safety** — Prefer tests that prove server-only secrets stay server-only and that client code uses redirects, cookies, and public routes instead of raw privileged credentials.
- **Caching and media-heavy features** — When changing caching or image optimization, verify the expected network savings and user-visible behavior under a slow connection.
- **Publication and preview** — Cover explicit publish/draft creation payloads, independent trip and visit status transitions, dirty-save behavior, private preview route/gallery requests, and signed-image optimizer bypass. Do not treat mocked UI tests as proof of API or storage privacy.

---

## Anti-Patterns to Avoid

- **Testing component methods** instead of user-visible behavior
- **Mock-heavy stacks** that prove nothing about real integration
- **Speculative branches** — don't add "just in case" fallbacks without a concrete scenario
- **Duplicating happy paths** in unit, component, and E2E suites
- **Defensive logic that can't be triggered** — delete it rather than test it
- **Starting with internal helper tests** when the behavior belongs at UI or route level

---

## Verification Checklist Before Handoff

### Before maintainer review

Run focused checks that exercise the changed behavior and address their failures before requesting review. Include browser verification when the change affects rendering, responsive layout, themes, or interactions. In the handoff, report what you exercised, the observed result, and any blocked checks. For security-sensitive or resource-sensitive changes, name the specific boundary your check covered.

### After acceptance

Run the full gate before committing and pushing.

```bash
npm run verify
```

The gate runs typecheck, lint, the Vitest suite with coverage, and the production build. Resolve any failures before committing.

The `typecheck` step clears old generated Next type folders first, then regenerates route/page/layout types for the current branch before running `tsc`, so verification stays anchored to the checked-out implementation instead of stale `.next` artifacts.

For changes limited to documentation or repository configuration outside what the gate validates, use focused checks and explain the full gate exception in the PR notes.

### System tools

Run `npm test -- control-panel/system control-panel-nav app-breadcrumbs` for identity, selection, stale wording and report states. The PR workflow runs the offline architecture check through verify and the isolated `npm run test:cache` browser exercise. It requires the project Chromium headless shell and free ports 4398–4399. Set `PERFORMANCE_FILE` to an external temporary JSON path to retain a sanitized fixture report. Repeat navigations share a context. Playwright routing disables the browser HTTP cache, so these results do not prove a server cache hit. The controlled origin counter checks that separately.

For paired work with both checkouts installed, first run `npm run copy:maplibre-worker`, then run this from the UI root.

```sh
LOG_LEVEL=silent PAIRED_FIXTURE=1 node --import ../finnish-national-parks-api/node_modules/tsx/dist/loader.mjs scripts/verify-public-cache.mjs
```

The seeded home summary passes through Hono. The fixture records overlapping database and handler intervals, caps the query count at seven, and exercises success and partial reports plus the actual private API inventory. All other public fixture paths stay isolated. The harness tests desktop light and narrow dark layouts, role denial, keyboard navigation, prefetch and the existing cache action. Keep this independent of local admin login.
