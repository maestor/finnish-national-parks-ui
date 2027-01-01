# Development Guide

Trip editing includes a separate featured-image slot backed by admin proxy routes. It pages through attached visit and stop thumbnails, stores only a composite source reference, and preserves unsaved trip form text. Public trip detail receives nullable `featuredImage` and renders a contrast-safe hero with the existing fallback when absent or unavailable. The public trip archive at `/retket` uses a tag-cached cursor-paginated card read for its first batch and appends later batches through the same-origin proxy.

## Project Overview

**Finnish National Parks UI** is a Next.js 16 App Router application that consumes a separate Hono backend API. It serves two audiences:

- **Public visitors** — a visit-focused landing page plus an interactive map of Finnish national parks
- **Admin users** — a control panel for managing park visit history and notes

Authentication is Google OAuth with an allowlist managed by the backend. The backend returns `isSuperAdmin` from `/auth/me`; only super admins see `/hallinta/kayttajat`, where they can create one-time Google enrollment links and manage other admin roles or accounts.

---

## Tech Stack

| Layer       | Technology                                      |
| ----------- | ----------------------------------------------- |
| Framework   | Next.js 16 (App Router, Turbopack dev, Webpack build) |
| Language    | TypeScript 7 (strict mode)                      |
| Styling     | Tailwind CSS v4 + CSS variables                 |
| UI Icons    | Lucide React                                    |
| i18n        | next-intl (Finnish `fi` hardcoded)              |
| Theme       | next-themes (dark/light/system)                 |
| PWA         | Next.js manifest and install icons              |
| Testing     | Vitest + jsdom, Testing Library, Playwright     |
| Lint/Format | Biome                                           |
| HTTP Client | Hand-rolled `fetch` wrapper in `src/lib/api.ts` |

---

## Prerequisites

- Node.js (version matching `package.json` engines if specified)
- Backend API running at `http://localhost:3004`
- `.env.local` file with required variables (see `.env.local.example`)

---

## Setup

```bash
npm install
```

Create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3004
API_KEY=your-hono-api-key
AUTH_JWT_SECRET=at-least-32-characters-shared-secret

# Optional
NEXT_PUBLIC_MAP_STYLE_URL=https://demotiles.maplibre.org/style.json
AUTH_COOKIE_NAME=__session
AUTH_JWT_ISSUER=reissuvihko-api
AUTH_JWT_AUDIENCE=reissuvihko-ui
TRIP_PLANNER_CLIENT_SECRET=at-least-32-characters-planner-boundary-secret
NEXT_PUBLIC_SITE_URL=https://www.reissuvihko.net
```

The `AUTH_JWT_SECRET` must match the backend's `AUTH_JWT_SECRET` exactly. `AUTH_JWT_ISSUER` and `AUTH_JWT_AUDIENCE` must match the claims the backend signs into session tokens; both default to the values above and only need to be set when the backend uses a different contract.

---

## Available Scripts

| Command                               | Purpose                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `npm run dev`                         | Start dev server on `http://localhost:4300`                                                            |
| `npm run build`                       | Production build                                                                                       |
| `npm run start`                       | Start production server                                                                                |
| `npm run typecheck`                   | Clear and regenerate Next-generated route/page types, then run `tsc --noEmit`                          |
| `npm run lint`                        | Run Biome checks, including Tailwind's `!` suffix                                                       |
| `npm run lint:fix`                    | Apply safe Biome fixes                                                                                 |
| `npm run test`                        | Run Vitest unit/component tests once                                                                   |
| `npm run test:coverage`               | Run Vitest with V8 coverage summary + HTML report                                                      |
| `npm run test:watch`                  | Run Vitest in watch mode                                                                               |
| `npm run test:cache`                  | Production cache/privacy regression with synthetic API and headless Chromium                           |
| `npm run test:e2e`                    | Run Playwright E2E (Chromium only)                                                                     |
| `npm run test:e2e:all`                | Run Playwright E2E (all browsers)                                                                      |
| `npm run verify`                      | Full gate: typecheck → lint → test:coverage → build                                                    |
| `npm run generate:api-types`          | Regenerate `src/lib/api-types.ts` from backend OpenAPI                                                 |
| `npm run copy:maplibre-worker`        | Sync the MapLibre v6 worker files into `public/maplibre/` (runs automatically via `predev`/`prebuild`) |

Use focused checks while implementing, then pause for user review. After acceptance, run `npm run verify` before committing and pushing. Pull requests targeting `main` also run the same `npm run verify` gate in GitHub Actions.
The lint stage checks the submitted files without writing fixes. Run `npm run lint:fix` explicitly to apply supported fixes during development.

Plans and prototypes confined to the shared, untracked Reissuvihko Plans vault do not enter the Git workflow: leave the current branch unchanged, even on `main`, and review the artifacts directly. Create or switch to a working branch only when the task starts changing repository files, including tracked documentation or agent instructions.

The pull-request workflow grants `contents: read`, stops after 30 minutes, and cancels an older verification run for the same pull request when a newer commit arrives. Its checkout and Node setup actions are pinned to immutable official release SHAs; Dependabot updates those pins weekly. The separate weekly `Dependency Audit` workflow can be started manually, installs the locked dependency tree, and runs `npm audit --audit-level=high` with development dependencies included. It does not build the application or receive production secrets.

Dependency security exceptions

- `@tailwindcss/typography@0.5.20` pins `postcss-selector-parser@6.0.10`. The scoped override in `package.json` selects the patched `6.1.6` without downgrading typography. Remove the override when typography adopts a patched parser. See [GHSA-rj75-hqrm-r3gf](https://github.com/advisories/GHSA-rj75-hqrm-r3gf).
- [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) affects all published `picomatch` versions through `4.0.7`; no patched release is available. It remains in the Vitest/Vite tooling tree and through `next-intl` → `@parcel/watcher`, so even `npm audit --omit=dev` reports it. The latter is used by next-intl's optional message-extraction watcher, which this project's plugin configuration does not enable. No request-supplied glob patterns were identified in application code. Keep both the full audit and production-only audit visible, avoid untrusted glob configuration, and update when a compatible patch is published; the audit workflow continues to fail at high severity.

`npm run typecheck` clears `.next/types` and `.next/dev/types`, then regenerates route and App Router typings through `next typegen` before running the project-local TypeScript 7 `tsc`. The Webpack production build also checks types via Next.js's default `tsc` CLI integration.

### Tailwind class names

Prefer canonical utilities such as `rounded-3xl`, `pt-6.5`, and `h-104` when they express the same value. In VS Code, install the recommended Tailwind CSS IntelliSense extension to get canonical-class suggestions based on `src/app/globals.css`. The workspace settings also enable suggestions in `cn(...)` and `twMerge(...)`. [Tailwind CSS IntelliSense](https://github.com/tailwindlabs/tailwindcss-intellisense/blob/main/packages/vscode-tailwindcss/README.md#tailwindcsslintsuggestcanonicalclasses)

Biome enforces the important suffix (`max-w-none!`) in `npm run lint` and `npm run verify`. Run `npm run lint:fix` to apply the safe rewrite.

### Workflow shorthand

- After the verify-phase results have been reported, a user reply such as `done` means the batch is accepted and the remaining workflow should continue automatically on the current branch: commit, push, and PR handoff without another stop for confirmation.

### Resource baseline

- The API owns the deterministic O4 payload/query baseline. Run its
  `tests/integration/resource-baseline.integration.test.ts` against the sibling API repository for
  reproducible public-response budgets.
- The UI's `src/components/trips/public-trip-page.test.tsx` keeps the browser-side gallery behavior
  bounded: opening a visit loads one page, and requesting more images loads exactly one next page.
  Production-mode browser transfer measurements remain a separately authorized runtime check.

---

## Architecture

### App Router Structure

```
src/app/
  (user)/           # Public routes (grouped, no layout effect)
    [[...path]]/page.tsx # Public landing page, generated on first visit
    paikat/[[...path]]/page.tsx # Canonical public map route
    kaynnit/page.tsx # Canonical public timeline route
    retket/[[...path]]/page.tsx # Canonical public trip archive route
    paikka/[slug]/  # Canonical public park detail pages
    park-access/[slug]/ # Uncached cookie-bearing park renders (internal rewrite)
    reissusuunnittelu/page.tsx # Canonical public trip-planner route
    ajanjaksokatsaus/jako/[shareId]/ # Canonical public date-range review share route
    vuosikatsaus/jako/[shareId]/ # Canonical public year-review share route
  hallinta/         # Canonical admin routes (protected by proxy)
    layout.tsx      # Sidebar layout
    page.tsx        # Admin landing page
    paikat/         # Park visibility management + park detail editing
    kaynnit/        # Visit management
    ajanjaksokatsaus/ # Named date-range review preview/publish page
    vuosikatsaus/   # Year review preview/publish page
  kirjaudu/         # OAuth login page
  proxy.ts          # Route protection (Next.js 16 proxy convention)
```

Canonical end-user URLs are Finnish-only:

- `/paikat`
- `/kaynnit` (timeline)
- `/kaynnit/kartta` (visits map)
- `/kaynnit/magneettijahti` (Magneettijahti)
- `/retket`
- `/retki/[slug]`
- `/paikka/[slug]`
- `/reissusuunnittelu`
- `/ajanjaksokatsaus/jako/[shareId]` (tokenized named date-range review share pages; intentionally not linked from public navigation)
- `/vuosikatsaus/jako/[shareId]` (tokenized year-in-review share pages; intentionally not linked from public navigation)
- `/hallinta`
- `/hallinta/kayttajat` (super-admin-only admin management)
- `/hallinta/ajanjaksokatsaus`
- `/hallinta/vuosikatsaus`
- `/kirjaudu`

The new-visit form defaults its date picker to the current calendar date in `Europe/Helsinki`.
Existing visit edit values always take precedence.

Legacy English URLs such as `/parks`, `/visits`, `/park/[slug]`, `/trip-planner`, `/control-panel`, `/control-panel/date-range-review`, `/control-panel/year-review`, `/date-range-review/share/[shareId]`, `/year-review/share/[shareId]`, and `/login` still redirect to the Finnish canonical route.

**Shim convention:** page implementations live in English-named directories (`(user)/parks/`, `(user)/park/[slug]/`, `(user)/visits/`, `(user)/trip-planner/`, `control-panel/**`, `login/`). The canonical Finnish route directories hold one-line re-export shims (for example `src/app/hallinta/page.tsx` → `export { default } from "../control-panel/page"`). Keep this pattern when adding routes: implement in the English-named directory, expose the Finnish canonical route as a shim, and add a legacy redirect to `legacyAppRedirects` in `src/lib/routes.ts` when an English URL already exists.

Saved visits URLs with `view=map` or `view=parks` redirect to the corresponding Finnish route. Timeline filters use `year` and `month`, and the map uses `year`. Visit cache invalidation refreshes all three pages.

### Keyboard access to content

The root layout renders **Siirry sisältöön** (`layout.skipToContent`) before the header as the first keyboard focus stop. The native `#main-content` link is visually hidden until focused, then appears above the header with theme-aware colors and a visible focus outline. The shared `<main id="main-content" tabIndex={-1}>` receives focus on activation without adding an ordinary Tab stop; subsequent Tab presses continue inside the page content. Its scroll margin keeps the target below the sticky header. Keep this link outside the shell's Suspense boundary so it is available while the shell loads.

### In-page section links

`StickySectionNavigation` serves trip details, park details, and the visited-parks view. On each route entry, it restores a matching URL fragment once after document load and hydration, waiting for streamed targets to become visible. Direct entry and section-link clicks align the section immediately below the sticky navigation using its height and the main-header offset rather than static section scroll margins. The active link follows the section beginning at or above the navigation's lower edge, so a short section stays active even when the next section occupies more of the viewport; at the end of the page, the final visible section becomes active even if it cannot reach that edge. Initial restoration is immediate and preserves the URL/history; later rerenders do not pull the visitor back to the section. On fragment entry, the main header stays visible during automatic positioning; its usual hide/reveal behavior resumes after pointer, wheel, touch, or scroll-key input. Typing and ordinary focus navigation do not release that protection. Ordinary section-link clicks retain smooth scrolling, with reduced-motion support.

For park links such as `?visit=21#visit-history`, the history navigation item supplies `initialTargetId` for a known visit card (`park-visit-21`). Initial entry scrolls to that card while keeping the history link active and preserving the shared URL. Ordinary history links and navigation clicks target the history heading; unknown visit IDs fall back to that heading.

### Page breadcrumbs

`AppBreadcrumbs` resolves explicit page paths through `appRoutes` and `normalizeAppPath`; it does not infer ancestors by splitting URL segments. Place it as the first content item inside the owning public rounded hero, or inside the control-panel content column above the title. The front page and full-width park map omit breadcrumbs and reserve no space for them. Pass park/trip names from data the page already loaded; keep editor labels based on saved data rather than unsaved form state. No breadcrumb data requests or registration effects are needed.

Breadcrumb pages retain the ordinary `py-6` outer padding and use `PUBLIC_BREADCRUMB_PAGE_SHELL_CLASS_NAME` for a compact `gap-4` between sections. Their rounded heroes use `PUBLIC_HERO_PANEL_CLASS_NAME` with `py-4` at both breakpoints; the front page and authenticated trip previews retain ordinary panel spacing. Breadcrumb text is `text-xs leading-4`, while ancestor links retain a 44px touch target. Public hero breadcrumbs use `PUBLIC_HERO_BREADCRUMB_CLASS_NAME` with `mb-2` (8px) before the page label; the planner overrides its parent `space-y-4` for that gap. Photo heroes opt into `group/public-hero` with `data-featured-image="true"`, so the trail uses the photo layer's foreground and focus colors; the ordinary theme returns when the image fails.

The park hero top-aligns its title/facts block. On desktop, its fixed-size logo is positioned at the vertical center of the full details container: the transparent content layer with a featured photo, or the whole panel without one. Reserve horizontal space beside the title/facts so the logo does not overlap them or increase their row height. On mobile, the logo sits above the horizontally centered title and metadata.

`Breadcrumbs` renders a labeled navigation landmark, ordered path, decorative baseline-aligned separators, real ancestor links, and one non-link current item. Mobile shows the immediate linked parent, subsequent context, and current page; earlier ancestors use `sr-only`, remain in the accessibility tree, and become visible on keyboard focus. Breadcrumb links disable prefetch to avoid background authenticated editor requests from previews.

Public trails begin with **Reissuvihko** (`layout.siteTitle`, `/`), and nested control-panel trails begin with **Hallinta**. The visits trail links **Käynnit** to the timeline and ends with **Aikajana**, **Kartta**, or **Magneettijahti**. Park editors keep the park name as non-link context. Trip/visit previews link back to their editor. Preserve contextual public-page, preview, and editing actions; remove only exact duplicate list navigation. The front page reserves no breadcrumb space. Login, auth callbacks/dev-login, error/offline screens, and tokenized shared reviews omit breadcrumbs. The renderer lists no sections beyond the supplied page, so it does not expose super-admin navigation on other routes.

### Error Handling

- Each route segment has an `error.tsx` boundary (`src/app/error.tsx`, `(user)/`, `control-panel/`, `hallinta/`) that re-exports the shared client fallback in `src/components/layout/route-error.tsx`. It catches unexpected render and fetch failures (for example the home page summary read) and offers a retry via `reset()`.
- Pages that can degrade gracefully (map, visits timeline, park detail) additionally catch their own fetch errors and render an inline error state alongside the still-functional page chrome. Prefer the boundary for unrecoverable failures and inline states for partial degradation.

### Server vs Client Components

- **Server Components** (default): Use `getTranslations` from `next-intl/server`
- **Client Components**: Mark with `"use client"`, use `useTranslations` from `next-intl`
- **Pages**: Default exports only
- **Everything else**: Named exports

### App Metadata Assets

- `public/favicon.svg` is the browser favicon.
- `src/app/icons/**` uses `dynamic = "force-static"` to generate the fixed PNG site icons, PWA icons and Apple touch icon during the build; their existing URLs and artwork are unchanged.
- `src/app/opengraph-image.tsx` provides the square Open Graph share image used by chat apps such as Slack and WhatsApp.
- `src/app/twitter-image.tsx` provides the landscape social preview for Twitter/X.
- `src/lib/page-metadata.ts` explicitly sets both image URLs and the large-image Twitter card on each page because child social metadata replaces the root metadata objects. The home, parks map, visits timeline, trip planner, and trips archive use these branded defaults. Public trip and park details use a 1200px, quality-75 Next.js optimized version of their selected `featuredImage.fullUrl` for both networks when available; absent covers and authenticated hidden-park fallbacks use the branded defaults. The optimizer uses stable API media URLs, not expiring bucket signatures, and its existing minimum 31-day cache applies to these public derivatives; public detail metadata keeps its existing cache/invalidation. No additional gallery fetch or offline caching is added.
- The square and landscape share canvases in `src/lib/social-preview-image.tsx` mirror the dark site `--background-image` in `src/app/globals.css`; update both when the dark canvas changes. The logo artwork keeps its own colors.
- Branded image captions use `metadata.socialDescription`, independently of SEO copy. Main-page SEO descriptions live in `messages/fi.json` under `metadata`; the planner has its own compact description instead of reusing on-page instructions. `buildPageMetadata` collapses whitespace and limits HTML, Open Graph, and Twitter descriptions to 160 characters, truncating long story excerpts at a word boundary with an ellipsis. Short descriptions remain intact. The root layout uses the compact `metadata.description`.
- Set `NEXT_PUBLIC_SITE_URL` to the deployed canonical origin so generated social image URLs resolve correctly for crawlers and link preview bots.
- Small icon consumers such as Slack badges and launcher surfaces should prefer the favicon-style artwork rather than the larger share-card icon treatment.
- Do not reuse favicon or PWA icon assets as social preview images. Share previews need their own composition to avoid crawler-side cropping.

### Data Flow

```
Browser → Next.js App
          ├─ server-side reads → Hono Backend (:3004)
          └─ browser auth/admin writes → Next.js proxy routes → Hono Backend (:3004)
                               ↓
                        Proxy verifies JWT cookie
                               ↓
                        Control-panel routes protected
```

Backend request timeout policy:

- `src/lib/api.ts` and `src/lib/backend-proxy.ts` default backend-facing requests to a `10s` timeout so hung reads do not pin pages or route handlers.
- Public trip detail reads via `src/lib/public-trip.ts` opt into a `30s` timeout because large trip payloads with trip and visit media can legitimately exceed the generic default.
- Deferred public trip route and image requests use a `30s` timeout. They never reload the trip detail page; opening a gallery loads only the requested visit or stop image page, while route planning runs separately in the background.
- Trip planner nearby searches opt into a `30s` timeout because Geoapify-backed point lookups can legitimately take longer than the generic default.
- Trip planner route searches opt into a `60s` timeout because cold Geoapify-backed long-route planning can exceed the nearby budget while still returning valid results.

The backend handles:

- Google OAuth flow (`/auth/google`, `/auth/google/callback`)
- Local AI-agent login (`/auth/dev-login`) when explicitly enabled by the local API
- Session cookie (`__session` JWT)
- Park catalog API (`/api/parks`, `/api/parks/{slug}`)
- Park detail admin updates (`PATCH /api/parks/{slug}`)
- Park visit history API (`/api/parks/{slug}/visits`)
- Visit management API (`/api/visits`, `/api/visits/{id}`, image routes under `/api/visits/{id}`)
- Tag-cached frontend reads of landing and map API (`/api/home-summary`, `/api/map-summary`) plus the lightweight visits timeline API (`/api/visits-timeline`)

Visit and trip-stop image uploads:

- Both editors use `ManagedImageSection`. On `localhost`, files use the proxied multipart route `POST /api/visits/{id}/images` (or `/api/trip-stops/{id}/images`), one file per request.
- On non-localhost deployments, the control-panel first requests `POST /api/visits/{id}/images/upload-url`, uploads the prepared file directly to the returned presigned `PUT` URL, and then finalizes the image with `POST /api/visits/{id}/images/complete`. Trip stops use the equivalent paths under `/api/trip-stops/{id}/images`.
- Uploads run sequentially in the selected order. The first failure pauses the queue; retry resumes with that file, so later files cannot overtake it. Successfully saved files are removed from the queue and are not uploaded again. Removing a failed file deliberately skips its slot.
- Preparation shows a file counter; uploads show per-file stages and a completed-file progress bar (not byte progress). Upload, selection, removal, and reorder controls are locked while the queue runs. Pending files and their order live only in the mounted editor; reloading or leaving it loses the pending selection.
- The same cache revalidation and refresh run after each batch with successful uploads. No API contract or persistent queue is introduced.

Public API terminology and access caveat:

- Catalog and visit `GET` data used by the public UI are public from an end-user perspective: visitors can access them through the Reissuvihko frontend without logging in.
- The backend is a separate API boundary. Outside localhost, its `/api/*` routes generally require the server-side `API_KEY`; `GET /health`, `GET /openapi.json`, and `GET /assets/logos/*` are anonymous backend reads, while `/auth/*` is anonymous login control flow. Do not describe the backend API itself as anonymously public unless its middleware and tests prove that.
- Admin mutations require authenticated admin access. The frontend proxy keeps the API key server-side and enforces the corresponding session and CSRF checks; the documented public trip-planner POSTs are the deliberate unauthenticated exception.
- Public trip-planner POSTs go through a dedicated proxy guard: request bodies are streamed and capped at 16 KiB before forwarding, and the proxy supplies an opaque planner client ID for the API's shared abuse budget. The client maps `413` and `429` responses to the Finnish retry/validation messages in `messages/fi.json`; do not weaken the guard by forwarding client-supplied budget headers.

### Paired UI/API workflow

- Local development uses the frontend at `http://localhost:4300` and the backend at `http://localhost:3004`.
- The backend repository is [finnish-national-parks-api](https://github.com/maestor/finnish-national-parks-api). Its Zod/OpenAPI definitions are the source of truth for API request and response shapes; this repository consumes generated types.
- Nullable trail `lengthKm` is shown as **Pituus** in park details and the featured park card, and can be edited in park management. Map popups show the trail name, known length, and available address.
- Linked trails may include OpenStreetMap source identity, attribution and licence metadata. Keep attribution visible on the boundary map and expire affected park caches after an import.
- Manually merged OSM trails retain the destination ID and combine all component map lines. Their optional `source.relations` metadata lists every contributing OSM relation; singular source fields remain the primary destination relation. A supplied new name also regenerates the slug using ordinary editing rules. Visit badges resolve the current destination name/slug through its unchanged ID. Immediately expire every reported parent/source/old-and-new destination slug through the existing cache flow after a merge; API version changes alone do not invalidate Next.js caches. See the API's `docs/development.md#merge-linked-trails` for preview/apply and recovery limits.
- For cross-repository work, read both repositories' `AGENTS.md` and relevant development/testing docs, make the backend contract change first, regenerate `src/lib/api-types.ts`, update frontend consumers and fixtures, and verify both runtime and type-level agreement.
- Trip editing keeps admin-only `Reittivalinta` items in the merged itinerary and sends their labeled coordinates through the authenticated `/api/trips/{id}/route-waypoints` and `/api/trip-route-waypoints/{id}` proxy routes. Public trip detail omits those items; the backend uses their coordinates only while building the public route.
- Keep matching branch suffixes but separate Git histories, commits, and pull requests. Use focused checks while implementing, pause for review, then run `npm run verify` after acceptance in each affected repository. Cross-link dependent pull requests and document merge order.

### Image Hosting

- Park logos and visit images ultimately live in the backend's Cloudflare R2 bucket.
- Public park logos may now load through the backend origin first (`NEXT_PUBLIC_API_URL`) before the API redirects to R2, so `next.config.ts` allowlists both the configured backend origin and the R2 host for image loading.
- During local `next dev`, stable backend media URLs resolve through `localhost`; `next.config.ts` enables `images.dangerouslyAllowLocalIP` only in development so the optimizer can reach the local API. Production keeps the private-IP SSRF guard enabled.
- `next.config.ts` keeps optimized-image cache entries alive for at least 31 days (`images.minimumCacheTTL = 2678400`) and constrains generated widths/qualities to the app's actual usage (`deviceSizes`, `imageSizes`, `qualities`, `formats`) so Vercel does not generate unnecessary variants.
- Small local social icons, park logos, backend-provided visit thumbnail URLs, and compact review-story grid media opt out of Vercel optimization with `unoptimized` because they are already tiny or pre-sized. Full review-story media uses responsive Next image variants with explicit `sizes` values. Date-range revisit galleries use these variants for one to six places. Dense galleries (seven or more places) and magnet grids keep direct thumbnails.
- On `/kaynnit`, screens at least 430 CSS pixels wide or at least 1.25 dppx use one cached 828px, quality-75 Next.js variant from the first photo’s `fullUrl`. Smaller standard-density screens, older timeline payloads and optimizer failures use the original thumbnail. The first two photos load eagerly and the rest load lazily. Deploy the API first and refresh `public-visits` to expose the new URLs.
- Keep large lightbox images optimized; stable application media URLs make the public read-model payloads safe to cache without making the bucket public.
- If the backend moves image hosting or its public origin, update `next.config.ts` and this note in the same change. Do not widen the allowlist with wildcards.

### Public Page Data Strategy

Home, map, trip archive, park and trip detail, and sitemap generate their
successful output on demand. Their empty `generateStaticParams` keep builds
independent of the API. Operational failures reach the route error or retry UI
instead of producing a cached partial result. Optional catch-all public routes
reject extra path segments.

| Surface | Main read | Cache and loading boundary |
| --- | --- | --- |
| Home | `GET /api/home-summary` | Cache under `home-summary`. This one read supplies catalog progress, magnet progress, and latest and curated memory previews. |
| Map | `GET /api/map-summary` | Cache under `map-summary`. The latest-visit link uses `lastVisitId` from the same result as the summary date. |
| Visits | `GET /api/visits-timeline` | Cache under `public-visits`. The map and visited national parks views also read map summary. Timeline cards use the first ordered photo and show linked trails alongside the linked-area summary or free-text target. Expanded content loads on demand. |
| Trip archive | `GET /api/trips/archive` | Cache the first page under `public-trips`. Further pages load through the cursor-based archive proxy. Back navigation restores the loaded list and position without persisting media URLs. |
| Park detail | `GET /api/parks/{slug}` and `GET /api/parks/{slug}/visits` | Cache public reads under `public-park:{slug}`. Weather loads separately after hydration through the same-origin proxy with `no-store`. |
| Trip detail | `GET /api/trips/slug/{slug}` | Cache public details under `public-trip:{slug}`. Route geometry and private, no-store gallery pages load separately. |
| Sitemap | Public park and trip reads | Cache the generated XML and invalidate it when publication changes. Use canonical Finnish URLs. |

Cookie-bearing park requests use the dynamic `/park-access/:slug` rewrite before
public cache lookup. Keep `AUTH_COOKIE_NAME` aligned with the API. That route uses
authenticated `no-store` reads for hidden and linked place details and serves a noindex view.
The linked area editor places **Siirry paikan sivulle** above the parent area panel,
where the parent name opens its editor.
Linked areas appear through their parent in the public catalog.
Admin-only quick links resolve after hydration so shared public HTML contains
only published data. Weather stays out of HTML and offline caches and refreshes
while the page is visible and online. When a park URL requests a specific visit, the server
fallback still provides the published history and section links.

Use authenticated, same-origin `POST /api/revalidate-public-cache` after
public data changes. It expires the affected detail, summary and rendered
cache entries immediately, including the trip archive where applicable. Shared
CDN TTLs do not provide publication invalidation. Super admins can
also clear groups through `/hallinta/valimuisti`. This refreshes Next.js data
and output. Media and offline storage have their own policies. For deployment
and imports, see [public rendering cache](DEPLOYMENT.md#public-rendering-cache).

The control panel reads and updates curated home memory selections separately
through the private featured-visit and featured-park endpoints. Save each
selection independently and refresh `home-summary`. Park and trip covers also
use independent settings so they can be saved without submitting other edits.
Park descriptions are public detail data. Park and trip descriptions and visit
and stop notes use the same CommonMark renderer. For clickable links, write
`[Reittikartta](https://example.com)` or `<https://example.com>`. Bare URLs
render as text.

### Visit-linked trails

The API owns trail membership. Area editors manage links in **Reitit** and
trail editors show effective linked areas through private reads. Inclusion
can remove a trail's standalone page and is blocked while standalone visits
remain. Exclusion does not republish a standalone trail. After link changes,
expire affected area and trail slugs through authenticated revalidation.
Park edits also expire any old slug and effective linked areas.

`ParkLocation` shares selection across the trail list, details panel and
deferred MapLibre map. When the selected trail has a `parkUrl`, the details panel
shows a **Lisätietoja** badge in the top-right corner that opens the trail website
in a new tab. Trail links and visit assignments remain available without map
geometry. Visit badges navigate to the selected trail and linked
visit dates navigate back to the history card. Repeated navigation and reduced
motion are handled by the shared location and visit navigation.

Visit forms load eligible trails through private
`GET /api/admin/parks/:slug/visit-trails` reads and clear pending choices when
the park changes. An unlink conflict links to the blocking visit editors,
including drafts. Assignment changes immediately expire the park cache.
Signed-in admins can refresh park history privately with draft visits, while
public history starts from the server's published visits.

Year and date-range review shares are snapshots. They gain trail assignments
and newer metrics when refreshed or republished. Older snapshots may omit these
fields. The API owns the distinct published-trip count.

### MapLibre rendering and worker

Every map uses `getMapOptions(container)` from `src/components/map/map-options.ts`. It requests a low-power WebGL context and caps the canvas pixel ratio at 1.5. This reduces the pixels drawn during pan and zoom on high-density screens. HTML controls and popups use the browser's native resolution. MapLibre observes container size changes itself.

MapLibre GL v6 ships ESM-only and cannot auto-detect its worker URL inside the Next.js/Turbopack module graph. The app therefore self-hosts the worker:

- `scripts/copy-maplibre-worker.mjs` copies `maplibre-gl-worker.mjs` and its sibling `maplibre-gl-shared.mjs` from `node_modules` into `public/maplibre/` (gitignored) and runs automatically via the `predev` and `prebuild` npm hooks, so local dev, `npm run verify`, and Vercel builds all stay in sync with the installed `maplibre-gl` version.
- The shared map options import `src/components/map/map-worker.ts`, which calls `setWorkerUrl("/maplibre/maplibre-gl-worker.mjs")`.
- The CSP `worker-src 'self' blob:` in `next.config.ts` covers the same-origin worker file.

### Public result-map point rendering

The public catalogue map (`/paikat`), visits map (`/kaynnit/kartta`), and trip-planner result map share the point-layer adapter in `src/components/map/map-point-layer.ts`. Each map uses one GeoJSON source. Only the public catalogue enables MapLibre clustering. Numbered circles count filtered places (green for visited, slate for unvisited, blue for a mix). Selecting a group zooms to its next split. Single places use a checkmark or outlined diamond. The other maps and the admin catalogue keep individual pins. Each map keeps at most one active popup and updates the source data when filters or results change.

Canvas points are not individually keyboard-focusable. The header park search, visits-map result list, and trip-planner result list remain the accessible searchable or link-based alternatives for selecting a place. Trip-planner origin and destination pins remain small DOM markers because they are fixed endpoints, not catalogue-sized result sets.

The adapter queries the pin layer once per mouse move or click. The same result identifies the pin or the map background. Leaving the canvas clears hover without another query.

### Matkaopas search restoration

The canonical planner is `/reissusuunnittelu`. A successful nearby or route search starts in **Käymättä** and keeps the selected map or list view. The visit-status select sits with place type and distance in one filter group. The result heading has an icon button that expands this group on mobile. **Poista rajaukset** appears when place type or distance differs from the defaults. It restores all place types and the search response’s initial distance while keeping the selected visit status. A new search fits the currently visible places automatically. The top-left **Sovita kartta** icon repeats that fit after panning or filtering. The fit reserves 20 CSS px on each side and extra room above and below for map controls. On narrow or short screens, the map popup sits inside the lower map area. Its details scroll if needed while the place-page action stays visible.

The planner keeps one versioned snapshot per tab in `sessionStorage`, capped at 512 Ki UTF-16 code units. The snapshot holds resolved labels and coordinates, route or nearby geometry, the fields needed to redraw places, filters, map camera and selection, or a list anchor and viewport offset. The draft stays in component state. Only an opaque search ID appears in the planner and contextual place fragments. Keep location text, coordinates and geometry out of URLs and analytics. A successful search replaces the snapshot, **Tyhjennä haku** clears it, and restoration expires after 30 minutes without planner activity. Camera saves use MapLibre's settled `moveend` event and scroll saves wait for movement to settle. Blocked storage, quota limits and oversized results use an in-memory fallback for client navigation. Reload recovery requires a valid stored snapshot.

The same-tab list and popup links record the originating place before navigation. The public place page shows **Palaa matkaoppaaseen** only for a matching departure and a restorable snapshot. It traverses back to the planner entry when that entry led directly to the place. Its fixed planner destination also supports direct traversal when history context is unavailable. The planner restores the camera and visible selection or focuses the originating list link, with the results heading as a fallback. Restoration uses the saved result and never automatically locates the traveller or sends a search request.

### Optional map loading

Park boundary maps and public trip maps are wrapped in `src/components/map/deferred-map.tsx`. The boundary reserves the map's layout space and starts loading shortly before it enters the viewport. For linked trails, the choices and initial area details render independently of the deferred map. Generic optional maps keep an explicit accessible load button, while public trip maps mount automatically after hydration without a manual action and can show itinerary points before the separately loaded route line arrives. The primary `/paikat` map remains eager because the map is its main content.

### Growing public surfaces

Long public visit timelines progressively skip offscreen month sections with `content-visibility: auto` and an intrinsic placeholder size. Long public trip itineraries use the same treatment per itinerary item after the 12-item budget, while expanded visit details and galleries remain on demand. Review-story place cards also use browser-managed content visibility. Story-card navigation keeps the existing sticky navigation and reveal-anchor geometry; scroll synchronization is sampled once per animation frame and uses nearby cards while `IntersectionObserver` remains the primary active-card signal. Review-card glow motion is finite and activation-triggered, so it settles instead of running while the page is idle.

### Public navigation background work

The header disables automatic Next.js prefetching for the heavyweight public map, visits, and trip-planner routes. The home intro's **Siirry kartalle** link and home progress links also disable prefetch so catalogue and visits data do not compete with the initial page load. Navigation remains normal; intentional prefetching can be reconsidered if target-device measurements show a clear benefit. `useAuth` shares concurrent `/auth/session` requests and reuses the settled user or anonymous result for 30 seconds during client-side navigation; logout clears that cache. PWA caching remains unchanged.

Navigation uses App Router loading states rendered in the main content area. On a cold navigation, the current page can remain visible until the route response delivers its loading state or content.

The app uses the system font stacks in `globals.css`; the root layout does not load unused webfonts. Both opening home memory covers remain eager, with `fetchPriority="high"` reserved for the first (latest-trip) cover. Other memory cards retain their existing loading and default fetch-priority behavior.

---

## Authentication Flow

1. Header **"Kirjaudu"** links start `/auth/login?returnTo=<current public path>`, including the query and fragment; the login-page action starts `/auth/login` without a return destination
2. Frontend `/auth/login` validates the optional public return path and redirects to `/auth/google`
3. Frontend `/auth/google` forwards the validated `returnTo` to the API. The API stores it in a ten-minute `__oauth_return` cookie (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production), or clears an old destination when none is provided
4. Backend redirects to Google OAuth consent screen
5. Google returns to the API `/auth/google/callback` directly, or to its frontend proxy when the API's `GOOGLE_REDIRECT_URI` points there. Local ports 3004 and 4300 share the `localhost` cookie host
6. Backend verifies the Google token and database allowlist, sets `__session`, clears `__oauth_return`, and redirects directly to the public return path or canonical `/hallinta` when there is none. The frontend callback, when used, preserves the API's response
7. `useAuth` reads the frontend-only `/auth/session` endpoint, which returns `{ user }` including the current `isSuperAdmin` status for a valid session
8. `src/proxy.ts` verifies the cookie on every `/hallinta/*` request
9. Header shows **"Hallinta"** link when authenticated
10. Control panel has **"Kirjaudu ulos"** logout button

`GET /auth/session` returns `200 { user: null }` without a backend request when the session cookie is absent, empty, or malformed. With a cookie, it proxies the unchanged backend `/auth/me` endpoint to validate the session; a backend 401 also becomes `200 { user: null }`. Other backend errors retain their status, and network failures remain failures. All session responses use `Cache-Control: private, no-store` and remain network-only in the PWA. Public admin quick links still resolve after hydration; public page HTML and protected admin authorization are unchanged.

Login return destinations must be public paths of at most 2,048 characters on the configured frontend origin; external URLs, protocol-relative paths (including after dot-segment normalization), backslashes/control characters, and login, auth or control-panel destinations are rejected. The UI normalizes legacy public paths to Finnish URLs; the API independently validates the query and cookie. Login errors retain the backend's error redirect instead of returning to the public page. Auth-start and callback responses are private/no-store and remain network-only in the PWA. The control-panel home no longer performs a client-side return redirect or uses session storage for login destinations; this avoids rendering the dashboard and loading its admin data before returning to the public page. OAuth state, PKCE, allowlist checks, return destinations and session issuance remain owned by the API. Deploy the API's additive `/auth/google?returnTo=...` contract before this UI change. Deployments with separate API/UI cookie hosts must use the frontend callback configuration described by the API deployment guide.

### Local AI-agent login

Future AI agents can use the local-only shortcut without Google OAuth:

1. The API must have `LOCAL_AGENT_AUTH_ENABLED=true` and point at a development database safe for agent edits.
2. The API and UI must share the same `AUTH_JWT_SECRET` and run on ports `3004` and `4300`.
3. Open `http://localhost:4300/auth/dev-login` in the browser agent.

The frontend proxy forwards the backend's normal session cookie and redirects to `/hallinta`. The route is not shown in the UI, is loopback-only, is unavailable on Vercel, creates no admin database row, and does not grant super-admin access.

---

## API Client

Year review preview and share pages derive the penultimate map step from the `story.visitMap` snapshot. The SVG uses a schematic Finland outline and public destination markers. The chronological list, compact picker and map markers share a visit selection. A marker selects the first visit to that destination. The slide needs no tile or visits requests. Both controls display day and month in Finnish short date format.

Use `apiFetch<T>(path, options?)` from `src/lib/api.ts`:

```typescript
import { apiFetch } from "@/lib/api";

// GET
const parks = await apiFetch<{ parks: Park[] }>("/api/parks");

// POST
const visit = await apiFetch<Visit>("/api/parks/pallas/visits", {
  method: "POST",
  body: JSON.stringify({ visitedOn: "2024-06-15" }),
});
```

- For server-side requests, sends `Authorization: Bearer <API_KEY>` directly to the backend
- For browser-side calls, uses same-origin frontend routes such as `/auth/session` and `/api/visits/:id`
- Sends cookies (`credentials: "include"`) in browser for auth and admin write endpoints
- Throws `ApiError` on non-2xx responses
- Handles empty-body 204 responses

The shared header search requests the combined `/api/search` index only when opened. It keeps the index in component memory while that opening is active, filters locally as the visitor types, and fetches again after the search is closed and reopened. Places match their name, type, address, or the name of one of their linked trails or areas. For example, Klassarinkierros finds Nuuksion kansallispuisto. Trips match their title, public stop display names, or names of visible places with a published visit on the trip. Results list visited places first, trips second, and unvisited places last. Within each group, more occurrences of the case-insensitive query rank higher. Equal scores and empty queries use Finnish alphabetical order. The same-origin proxy preserves the API's `no-store` response; the index is not part of initial page data or persistent offline storage. A failed read can be retried by reopening the search. API rollout must precede the UI rollout because the UI consumes the additive generated contract.

The browser does **not** need direct access to `API_KEY`. Next.js route handlers relay browser auth and admin write requests to the backend and attach the server-side key there.

Keep the `env.ts` import in the server branch of the shared API helper so the browser build omits Zod. The server still validates environment variables and session claims.

Use `apiPublicFetch<T>(path, options?)` for cacheable public server-side reads:

- Does **not** forward request cookies
- Can be tagged with Next.js cache tags for explicit revalidation after writes

Use `apiAuthFetch<T>(path, { cache: "no-store" })` for server-rendered admin reads. The trip and visit admin lists and edit pages use `/api/admin/*` projections that include drafts and stored publication status; public `/api/trips`, `/api/visits`, and park visit responses remain filtered to effectively public content. An authenticated admin's park page separately loads `/api/admin/parks/:slug/visits` through a no-store proxy, so draft visit rows and their **Luonnos** labels never enter the shared public response. The trip editor only offers published visits for new assignments; the API enforces the same rule. Browser preview route and gallery requests go through same-origin `proxyBackendRequest(..., { requireAdmin: true })` routes.

Park detail controls use the private `GET /api/admin/parks/[slug]/visibility` response for the current park. Deploy the API endpoint before deploying this UI.

The parks admin list uses the tagged `/api/admin/parks/visibility` response. **Linkitykset** shows **Reitit** with their linked areas and **Alueet** with their main parks. Linked areas appear only in **Alueet** while linked. On unlink, the saved standalone preference returns the area to **Näkyvissä** or **Piilotetut**. Membership changes expire both park details and the admin visibility tag through the authenticated revalidation route. Renaming a linked area also expires the public trip details tag because trips can show the new area name. Deploy the API before the UI and expire the `admin-park-visibility` tag on rollout.

Visit editors load linked area choices with the existing private visit-trail
request. Both assignment controls reset when changing parks. The park boundary
response includes linked polygons, addresses, sizes and official URLs for the
**Sijainti** chooser. Linked areas may be marked **Taukopaikka** per park
membership; this does not change catalog type or standalone visibility. Admin
classification writes expire the public park, home, map, visit and trip caches
through the existing authenticated revalidation route. New curated linked areas
default to regular areas unless their first-import config explicitly opts in.
Linked areas share the trail details layout, including
visited marks and links to the assigned visits. Regular areas use blue fills;
rest stops use violet fills and outlines, including selected, hovered and
visited states. Hovering over a linked area
or trail or focusing its chooser button strengthens its outline and fades the
other areas and trails. When the preview ends, the map restores the selection.
The mobile **Karttavalinta** dialog keeps page scrolling locked while its
list scrolls independently. Area hover labels show the name and
the stored size in square kilometres when available.

**Lisäalueet** and **Lisäreitit** accept one name per line on the visit form.
Public visit cards show the first area and trail with a count of the remaining
names in each group. Park visit headers show a single area badge with the first
area and a count of the remaining linked and manually entered areas. Trip visit
locations appear in the expanded details. Expanded park and trip visits show
every name in **Alueet ja reitit**, with linked names first within each type.
Linked locations retain their map or park navigation where available.
Manually entered names appear as plain badges.

Apply the API migration and deploy the API before rolling out the UI. Expire
the home, visits timeline, park detail and trip detail cache tags during
rollout. Edits to either list request immediate expiry through the existing
authenticated revalidation flow. Review shares continue to display their saved
snapshots. Refresh or republish a share to pick up later edits.

Saved-content previews live at the canonical Finnish URLs `/hallinta/kaynnit/[id]/esikatselu` and `/hallinta/retket/[id]/esikatselu`. Their English implementation routes are under `/control-panel/.../preview`. Both are dynamic, noindex, and fetch private no-store API data. Trip preview route and gallery requests use authenticated preview endpoints; preview images bypass Next image optimization so private signed URLs do not create shared derivatives. Public trip rendering keeps its existing anonymous endpoints and cache tags.

---

## Regenerating API Types

When the backend OpenAPI spec changes, run the sibling API on port `3004` with R2 configured or `MEMORY_STORAGE=true` so the schema includes image routes. To generate against a disposable local API, run `PORT=3004 DATABASE_URL=:memory: MEMORY_STORAGE=true npm start` from the API repository.

```bash
npm run generate:api-types
```

The command uses the pinned `openapi-typesafe` CLI to fetch `http://localhost:3004/openapi.json` and overwrite `src/lib/api-types.ts`. It runs with the TypeScript 7 dependency tree installed by `npm ci`.

**Do not hand-edit generated files.**

---

## Adding Environment Variables

1. Add to `.env.local.example` with description
2. Add to `src/lib/env.ts` schema with Zod validation
3. Add to `src/test/setup.ts` mock if used in tests
4. Document in this file if significant

---

## Security And Sustainability Guardrails

These are contributor defaults, not optional polish:

- **Protect every mutation boundary** — New non-`GET` routes, cache revalidation endpoints, upload flows, and admin helpers must require explicit auth or a signed/shared-secret check. Public reads are fine; anonymous writes are not.
- **Keep secrets and trust boundaries server-side** — `API_KEY`, JWT secrets, cookies, and presigned upload credentials must stay out of client bundles, logs, URLs, and browser storage. If a route depends on trusted headers or cookies, document that boundary in the same change.
- **Avoid HTML string injection** — Prefer React nodes, `textContent`, and DOM APIs over `innerHTML` or `dangerouslySetInnerHTML`, especially for API, translation, or user-derived content. If raw HTML is unavoidable, sanitize it and document why the source is trusted.
- **Allowlist external origins narrowly** — Remote image hosts, map tiles, upload targets, embeds, and other third-party origins should be added one by one with a concrete reason. Avoid wildcard host patterns unless the team has explicitly accepted the risk.
- **Prefer efficient reads over duplicated work** — Bias toward cacheable server reads, explicit cache tags, and small client islands instead of repeated client fetches or unnecessary hydration. When changing caching, revalidation, or offline behavior, document how freshness and invalidation are supposed to work.
- **Optimize media before network transfer** — Keep image and asset payloads constrained before upload or render. Large media features should justify their size, optimization path, and fallback behavior.
- **Treat dependencies as ongoing maintenance cost** — Before adding a package, check whether existing repo tools already solve the problem. Prefer well-maintained packages with a clear purpose, and run `npm audit` after dependency changes so accepted residual risk is explicit.

### Security Headers and Request Timeouts

- `next.config.ts` sets baseline security headers on all routes: a Content-Security-Policy, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, a `Permissions-Policy` that keeps geolocation self-only, and HSTS in production.
- The CSP allows exactly the external origins the app needs: the R2 image bucket (also the presigned upload target), the OSM tile origin, and the configured map style origin. When adding a new external origin (tiles, embeds, storage), extend the CSP and `images.remotePatterns` in the same change.
- `script-src 'unsafe-inline'` is required today (Next.js inline bootstrap + next-themes); move to a nonce-based policy before tightening it.
- Production CSP excludes `unsafe-eval`. The shared `src/lib/env.ts` module sets Zod's `jitless` mode in the browser before creating schemas, preventing its caught `Function("")` capability probe from generating a CSP violation. Server-side Zod compilation keeps its default setting.
- Backend fetches in `src/lib/api.ts` and `src/lib/backend-proxy.ts` use a 10-second `AbortSignal.timeout` so a hung backend cannot pin server components or route handlers; proxy timeouts surface as 504.
- `AUTH_JWT_SECRET` must be at least 32 characters; the env schema rejects shorter secrets at boot.

### Session Token Contract and Proxy AuthZ

- Session verification is centralized in `src/lib/session-auth.ts`. Tokens must be HS256-signed with `AUTH_JWT_SECRET`, carry `iss: "reissuvihko-api"` and `aud: "reissuvihko-ui"` (overridable via `AUTH_JWT_ISSUER` / `AUTH_JWT_AUDIENCE`), and contain the complete API identity shape: finite `exp`, non-empty `sub`, valid `email`, string `name` and `picture`, and `role: "admin"`. All claims are validated before admin shell access, backend mutations, or public-cache revalidation.
- `src/proxy.ts` redirects requests without a valid admin session to `/kirjaudu`. Admin API proxies check the mutation origin first (403), then validate the admin session (401 for missing or invalid sessions, including expired tokens and wrong roles). Cache revalidation routes validate the session before checking the origin. The Ylläpitäjät page reads `isSuperAdmin` from `/auth/me`, and the backend enforces that permission on admin-management requests.
- Admin-gated proxy routes: park mutations (`/api/parks/[slug]`, `/removed`, `/visits`), visit mutations (`/api/visits/[id]` and all image sub-routes), visit/trip admin list and detail reads, `GET/PATCH /api/admin/home-featured-visit`, `GET/PATCH /api/admin/home-featured-park`, park featured-image reads/writes, image-candidate reads, and trail candidate/link operations under `/api/admin/parks/[slug]`, trip preview data/route/gallery reads, `GET /api/admin/parks/visibility`, `GET/PATCH/DELETE /api/admin/admins`, `POST /api/admin/invitations`, and `POST /api/revalidate-public-cache`. Public reads and the public trip-planner POSTs stay unauthenticated.
- Non-`GET` proxy and cache-revalidation requests must carry an `Origin` header whose complete origin (scheme, host, and port) matches the request origin; missing, malformed, or mismatched origins get 403 (CSRF defense-in-depth on top of the `SameSite=Lax` session cookie). Browser same-origin fetches supply this header automatically; no server-originated non-`GET` proxy caller is supported.
- Proxy routes forward only an allowlist of client headers (`accept`, `content-type`, `cookie`) to the backend. Client-sent `authorization` headers are never forwarded; the proxy always sets the server-side `API_KEY` itself.

---

## Coding Conventions

Use [Clean Code for TypeScript](../.agents/skills/clean-code-typescript/SKILL.md) when writing, refactoring, or reviewing TypeScript and TSX. Start at a real call site, make domain intent clear in names and types, and keep side effects visible. Keep cleanup scoped to the change and preserve component behavior and API boundaries.

See `AGENTS.md` for the full convention list. Key rules:

- **Arrow functions only** — no `function` declarations
- **Strict TypeScript** — no `any` without justification
- **Prefer boolean-safe JSX short-circuit rendering** — when rendering something or nothing, prefer `isVisible && <Panel />` over `isVisible ? <Panel /> : null`; if the condition is not already a real boolean, hoist or compute an explicit boolean first so `lint/nursery/noLeakedRender` stays satisfied
- **Finnish UI copy** — all user-facing text in `messages/fi.json`
- **Accessible by default** — semantic HTML, `aria-label` on icon buttons, visible focus
- **Fix clearly off-pattern code in touched areas** — when a task brings you into code that obviously conflicts with current repo conventions, fold the nearby refactor into the same change instead of preserving the mismatch
- **Centralize repeated UI patterns early** — when a page shell, hero block, panel surface, filter row, card layout, or class recipe is already reused or clearly becoming a shared pattern, extend an existing shared component/style module or create one in a neutral location instead of copying and re-tuning nearly identical markup page by page
- **Use the shared dropdown component** — use `src/components/ui/select.tsx` (`Select`) for dropdowns instead of styling raw `<select>` elements independently. It provides the shared surface, chevron, focus treatment, and light/dark theme styling; keep the native control semantics and add a Finnish label from `messages/fi.json`.
- **Use the shared snackbar for transient notifications** — `src/components/providers/snackbar-provider.tsx` exposes `SnackbarProvider` and `useSnackbar` for reusable success/error notifications. It renders fixed bottom-left feedback with accessible status/alert semantics, automatic dismissal, and a manual close control. Keep field validation, blocking page errors, and persistent result content inline when users need them to continue the task.
- **Tailwind v4** — semantic tokens (`bg-background`, `text-primary`)
- **Metsä ja vesi theme** — keep app-wide light/dark paint tokens and gradients in `src/app/globals.css`, and reuse `src/components/ui/theme-styles.ts` for panel, memory, control, action, image-label and progress recipes. `IMAGE_OVERLAY_LABEL_CLASS_NAME` uses opaque `bg-control` / `text-foreground` surfaces with a border and soft shadow: ivory/forest in light mode, deep water/pale text in dark mode. Home/archive dates and timeline date/photo-count overlays share it; opacity preserves small-text contrast independently of the photo (measured 10.7:1 light, 9.1:1 dark). Public pages, maps, editors and review/share screens use the same forest/water system; replace local decorative color recipes rather than remapping Tailwind's stock palettes. Preserve original brand artwork, meaningful map/status/season colors, component geometry and interaction behavior. Use the shared native controls. Progress indicators share `PROGRESS_TRACK_CLASS_NAME` and `PROGRESS_FILL_CLASS_NAME` for rounded tracks, a visible input-colored outline in both themes and a full gradient on each fill; consumers keep their own heights, width calculations and semantics. Native upload progress uses `NATIVE_PROGRESS_CLASS_NAME` and the browser pseudo-element adapter in `globals.css` for the same paint.
- **Dark mode** — use `dark:` variants, test both themes

## PWA Assets

- The web app manifest lives in `src/app/manifest.ts`. Install icons are served from `src/app/icons/` and share the artwork in `src/lib/pwa-icon.tsx`.
- The installed app uses normal browser HTTP caching and requires a connection. Fresh visits register no worker.
- `public/serwist/sw.js` serves existing registrations at their original URL. It replaces the old worker, deletes its named caches, and unregisters itself. See [PWA installation and worker retirement](DEPLOYMENT.md#pwa-installation-and-worker-retirement).

---

## Backend Assumptions

- Port: **3004**
- Auth endpoints: `/auth/google`, `/auth/google/callback`, `/auth/dev-login` (local AI-agent use only), `/auth/me`, `/auth/logout`; `/auth/me` includes the current `isSuperAdmin` flag. Invitation links use `/auth/google?invite=<token>` and the same OAuth callback.
- API endpoints: `/api/parks`, `/api/parks/{slug}`, `/api/parks/{slug}/visits`, `/api/parks/{slug}/removed`, `/api/visits`, `/api/visits/{id}`, `/api/admin/visits`, `/api/admin/trips`, and `/api/admin/trips/{id}/preview/*`
- Frontend tag-cached reads (API publication summaries remain `private, no-store`): `/api/home-summary`, `/api/map-summary`, `/api/visits-timeline`
- Catalog and visit `GET` data is public to end users through the frontend, but direct backend `/api/*` access generally requires the server-side API key outside localhost. Backend-anonymous reads are limited to `GET /health`, `GET /openapi.json`, and `GET /assets/logos/*`; admin mutations require an authenticated admin session, with the documented public trip-planner POSTs as the deliberate exception.
- OpenAPI doc: `http://localhost:3004/openapi.json`
- Trips and visits use independent `draft` / `published` status. New UI forms offer immediate publication and private draft saving; withdrawal hides each record without deleting it. A published visit remains public when assigned to a draft trip, while its trip relationship stays private until the trip is published.

## Production Deployment Notes

- The frontend expects `NEXT_PUBLIC_API_URL`, `API_KEY`, `AUTH_JWT_SECRET`, and `TRIP_PLANNER_CLIENT_SECRET` to be set in Vercel.
- `AUTH_JWT_SECRET` must match the backend exactly so `src/proxy.ts` and `src/lib/session-auth.ts` can verify the session JWT. The token's `iss`/`aud` claims must also match `AUTH_JWT_ISSUER` / `AUTH_JWT_AUDIENCE` (defaults `reissuvihko-api` / `reissuvihko-ui`).
- `TRIP_PLANNER_CLIENT_SECRET` is server-only and must be at least 32 characters. In production the proxy derives the opaque planner client ID from Vercel's platform-overwritten `x-vercel-forwarded-for` header using HMAC-SHA256; it rejects planner requests when that header or secret is missing. Do not expose the UI origin outside Vercel or substitute an arbitrary `x-forwarded-for` value. The identity is intentionally not logged or stored as a raw network identifier.
- For production auth, prefer custom domains such as `app.example.com` and `api.example.com` over two separate default `*.vercel.app` domains.
- See [docs/DEPLOYMENT.md](./DEPLOYMENT.md) for the full deployment checklist.

## Järjestelmä

The desktop and mobile section is `/hallinta/jarjestelma`. Keep `/hallinta/kayttajat` and `/hallinta/valimuisti` as independent pages with the same parent. The proxy checks the JWT. Every system page checks `/auth/me` again through `apiAuthFetch` before rendering. The landing page loads neither report. Report reads run on the server, bypass shared caching and do not follow redirects. The optional fixed-suite POST uses the existing same-origin admin proxy. A private page rechecks the session on focus and every minute. Never pass `systemPrivate` into the root client provider or import the inventory into client code.

### Maintaining the architecture view

Update `architecture.json` for relationships and decisions, `architecture-api.json` for accepted API IDs and explanation revisions, and `systemPrivate` in Finnish messages in the same change. The decision owner must review changed evidence before setting a review date. Keep unknown dates null. Retain replaced decisions with a successor. Check the home-summary hit, miss and publication path against the tag definitions and revalidation handler. The UI serves cached public material to reduce API work. Private reads bypass that cache. The retired worker removes its own caches and unregisters.

Run `npm run architecture:check` offline. It compares canonical routes, tags, flow references, reviewed source fingerprints and workflow files. Inspect the diff, update the scoped mapping and run `npm run architecture:refresh` deliberately. Review the resulting baseline and server inventory. Verification never refreshes them. Only selected versions from the local lockfile are rendered automatically. A revision identifies the deployment when Vercel supplies it. The snapshot time records server module initialization, independent of decision review. Unknown API decision revisions suppress historical wording.
