# Deployment Guide

## Overview

This frontend is designed to run on Vercel with a separate backend API.
`package.json` sets Node.js 26.x for Vercel builds and Functions.

Production env vars required by the frontend:

```env
NEXT_PUBLIC_API_URL=https://reissuvihko-api.vercel.app
API_KEY=your-backend-api-key
AUTH_JWT_SECRET=the-same-secret-as-backend
NEXT_PUBLIC_SITE_URL=https://www.reissuvihko.net

# Optional
AUTH_COOKIE_NAME=__session
NEXT_PUBLIC_MAP_STYLE_URL=https://demotiles.maplibre.org/style.json
```

## Search discovery and Google Search Console

Set `NEXT_PUBLIC_SITE_URL` to the preferred public origin (use your custom domain if applicable) and redeploy. Metadata, canonical links, and the sitemap share this origin. Without it, the app uses `VERCEL_PROJECT_PRODUCTION_URL`, then `VERCEL_URL`, then localhost. Redirect secondary domains to the preferred domain in Vercel; canonical links do not perform redirects.

- `/robots.txt` advertises `/sitemap.xml` and allows public pages and rendering assets. API/auth paths are excluded from crawling.
- `/llms.txt` serves a Finnish Markdown summary with an H1 and links to public pages and the sitemap, using the same canonical origin. Its copy comes from `messages/fi.json`; the response is generated statically without API reads and refreshed on deployment.
- Reissuvihko publishes no agent resources, so `/.well-known/ai-catalog.json` (Lighthouse's legacy path) and `/.well-known/ard.json` (the current ARD path) explicitly return empty HTTP 404 responses. This prevents the streamed HTML not-found page from being mistaken for a manifest with HTTP 200. Keep catalog discovery pointers absent until real resources are published; Lighthouse then marks the catalog audit as not applicable. See the [Lighthouse catalog audit](https://github.com/GoogleChrome/lighthouse/blob/v13.5.0/core/audits/agentic/ard-schema.js) and [ARD specification](https://agenticresourcediscovery.org/spec/).
- `/sitemap.xml` reads the anonymous-user catalogue and published trip archive pages through the server-side API client, without session cookies. It lists the timeline, visits map, and Magneettijahti at their canonical Finnish URLs. Its XML output is generated on the first request and cached, while its public reads use the shared force-cached, tag-revalidated fetchers; it excludes admin/preview/login/tokenized share URLs and fails on upstream errors instead of returning a misleading partial sitemap. Publication invalidation refreshes the sitemap path. It does not emit guessed modification dates or signed media URLs. A dedicated lightweight API sitemap feed should replace archive pagination if the catalogue grows enough to approach function time limits or 50,000 URLs.
- Public pages have Finnish descriptions and canonical URLs without UI filter query parameters. Missing/hidden park fallback metadata is noindex. Login, admin, and tokenized share responses carry `X-Robots-Tag: noindex, nofollow`; these pages remain crawlable so crawlers can read the directive. Vercel previews receive the same header globally. These rules do not replace authentication.
- Saved trip and visit preview routes also declare `robots: noindex, nofollow`; their authenticated API data, route calculations, galleries, and signed images use no-store/private handling. API publication-dependent summaries use `private, no-store`, while catalog-only responses retain their existing cache policy.
- Keep `public/googleff9155aacaf6c1d0.html` deployed after ownership verification.

After deploying:

1. Open `/googleff9155aacaf6c1d0.html`, `/robots.txt`, `/sitemap.xml`, and `/llms.txt` on the preferred production domain. Check successful responses and canonical-domain links. Confirm both catalog URLs above return HTTP 404, then rerun PageSpeed Insights to check the agent discovery audits.
2. Complete ownership verification in Google Search Console and submit `sitemap.xml`.
3. Use URL Inspection's live test on the homepage, a park, and a trip; confirm crawling is allowed, content is rendered, and canonical URLs are correct. Request indexing for these representative pages.
4. Monitor sitemap processing and Page indexing reports for exclusions and server errors. Deployment does not guarantee indexing or ranking.

For AI search discovery, follow the same crawlability, descriptive content, and internal-link foundations. Google does not require special AI files or schema for its AI search features. See [Google's AI search guidance](https://developers.google.com/search/docs/appearance/ai-features) and [canonical URL guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls). Future structured data must describe visible facts; do not invent reviews, authorship, or travel claims.

The homepage emits `WebSite` JSON-LD with the existing site name, visible introductory summary, Finnish language, and canonical origin. It uses a native script with JSON text, escaping `<` so translated strings cannot terminate the script; no raw HTML injection is used. Page-specific Open Graph metadata explicitly retains the site name and Finnish locale because Next.js replaces nested metadata objects. See [Google's site-name guidance](https://developers.google.com/search/docs/appearance/site-names).

The wildcard robots rule already allows `OAI-SearchBot` on public pages. OpenAI distinguishes this search crawler from user-triggered `ChatGPT-User` fetches and the training crawler `GPTBot`; direct-URL retrieval is not proof of search discovery. After deployment, inspect Vercel firewall/bot-protection logs for rejected crawler requests and use OpenAI's published IP ranges when evaluating actual crawler access. A spoofed user-agent test alone does not prove access from those IPs. Search visibility and training preferences are separate decisions. See [OpenAI crawler documentation](https://developers.openai.com/api/docs/bots).

## How frontend auth works in production

- Public page data is fetched server-side from the backend.
- Browser auth requests such as `/auth/me` and `/auth/logout` are proxied through Next.js route handlers.
- Browser admin write requests are also proxied through Next.js route handlers.
- Browser park search requests are also proxied through Next.js route handlers.
- The OAuth start and callback routes are proxied through the frontend host so the session cookie can be stored on the frontend domain.
- Admin invitation links use the same proxied OAuth start and callback; no additional Google redirect URI is required.

## Public rendering cache

Home, map, trip archive, public park/trip details and sitemap output generate on first visit and reuse successful rendered output. Builds do not contact the backend. Fixed PNG icons generate during the build. Existing Finnish URLs and metadata are retained.

Keep `AUTH_COOKIE_NAME` consistent with the API: the build's cookie-aware park rewrite sends session-bearing requests to an uncached/noindex internal route before public cache lookup. Hidden-park authorization remains in the API. Public park details use a six-hour, demand-driven fallback; an idle page is not scheduled for regeneration, and its first request after expiry can still receive stale output while Next.js regenerates it. Public park media URLs point to the API's stable application media route rather than expiring object-store signatures.

Admin edits, visibility changes and withdrawals must use the existing same-origin authenticated revalidation flow to immediately expire data and rendered output (including requests without `expireImmediately: true`). After an import that changes publication or needs prompt correction, clear the union of **old and new trail slugs and old and new parent slugs** with the authenticated batch endpoint. The parent-page **Hallintatoimet → Tyhjennä välimuisti** button reads currently effective trails only, so it can miss renamed or detached trails. Use the super-admin full park clear when the complete slug list is unavailable. A failed clear must be retried; then verify the next anonymous read shows the updated parent and no longer publishes withdrawn content. The UI shows a retry notice when a browser-initiated refresh fails.

Routine geometry changes from unattended imports can rely on demand-driven revalidation. The weekly LIPAS workflow reports affected slugs but does not call the authenticated clear endpoint. Until an operator completes a clear, a withdrawn park or trail can therefore remain visible for up to six hours (and regeneration still depends on a later request). Treat a reported withdrawal or other urgent correction as an operator action: clear the old/new slug and parent union immediately, or use the control panel's full park clear when the report is incomplete. After the clear, check the next anonymous read. Use the control panel's full cache clear for catalog-wide changes. After deploying changes to standalone park visibility, refresh all public caches in **Välimuistin hallinta** so home, map, park pages, and the sitemap use the same catalog.

Use `npm run test:cache` for a synthetic production check of cache hits, publication refresh, private isolation and linked visits. See [production cache verification](TESTING.md#production-cache-verification).

Apply API migrations and deploy compatible API changes before the UI.
Coordinate promotion for breaking contract changes so incompatible versions
do not serve traffic together. After deployment or direct imports, expire
affected UI caches through the authenticated cache controls. For example,
home-summary changes require expiring `home-summary` and revalidating `/`.
API ETags alone cannot evict cached Next.js responses.

## PWA installation and worker retirement

Reissuvihko installs over HTTPS and launches in standalone mode using its manifest and app icons. Pages require a network connection. Static assets use normal browser HTTP caching.

Keep serving the static retirement script at `/serwist/sw.js` with `Service-Worker-Allowed: /` and `Cache-Control: no-store` so users returning after a long absence can still update. During the browser's normal worker update, the script replaces the old worker, removes the scoped precache, `public-static-v2`, and the earlier named runtime caches, then unregisters itself. Cookies, preferences, and unrelated caches are preserved.

On an HTTPS preview, check a fresh install and standalone launch in Android Chrome, iOS Safari, and desktop Chrome or Edge. On the same preview origin, launch an app installed from the previous build and check that it still opens, preserves the session, navigates online, and drops the old registration and caches after the browser updates the worker. Check that offline navigation shows the browser's offline screen.

## Important domain rule

If you use only the default `*.vercel.app` URLs for both frontend and backend, you cannot share cookies at the `vercel.app` level.

That means the safe production setup is:

- Frontend on your real site domain, for example `reissuvihko.fi` or `app.reissuvihko.fi`
- Backend on a sibling custom domain, for example `api.reissuvihko.fi`
- Backend cookie should stay host-only unless you intentionally configure a shared parent domain

The frontend proxy routes in this repo avoid sending the backend cookie directly to the browser origin, but OAuth callback and session behavior are still simplest and most predictable when you use your own domain instead of relying on two separate `vercel.app` subdomains.

## Vercel project checklist

1. Import this repository as a new Vercel project.
2. Keep the framework preset as Next.js.
3. Add the production environment variables listed above.
4. Add the same variables for Preview if you want preview deployments to talk to a real backend.
5. Deploy once to get the frontend URL.
6. Add your custom frontend domain in Vercel.
7. If you want the backend under your own domain too, add that custom domain to the backend project.
8. Update backend Google OAuth settings so the authorized redirect URI points at the frontend callback URL, usually `https://your-frontend-domain/auth/google/callback`.
9. Update backend allowed origins or CORS settings if your backend restricts them.
10. Redeploy the frontend after env or domain changes.

## Backend auth setup

The backend must know the frontend's real public URL for OAuth redirects and post-login redirects. Apply the current database migrations before enabling the control panel; existing email-only admins are enrolled through `/hallinta/kayttajat` after an enrolled admin signs in.

Keep publication rules intact during deployment and rollback. Pause admin
editing if a temporary version mismatch could change the requested draft or
published status. Any rollback must continue to protect existing drafts.

Typical values you will need on the backend side:

- frontend/base app URL
- allowed frontend origin
- Google authorized redirect URI such as `https://your-frontend-domain/auth/google/callback`
- matching `AUTH_JWT_SECRET`

## Local parity

Use `.env.local` for local development. The values should mirror Vercel as closely as practical, especially:

- `AUTH_JWT_SECRET`
- `AUTH_COOKIE_NAME`
- backend base URL

### Super-admin system tools

Release the API migration and reads first, then the UI. Check all four tools with a current super admin and verify ordinary-admin denial. Verify that public HTML and static chunks omit private decision text. Keep the system paths out of the sitemap and offline storage. Roll back the pages and their links before removing API reads. Leave the existing maintenance routes in place.

The API repository owns trusted collection. Confirm the UI and API origins in both scripts against the actual deployment before setting the reviewed UI SHA. The browser pilot runs anonymous Chromium on desktop and mobile with three repetitions per scenario and a repeat navigation. Synthetic observers end at readiness before the action. The scripted 2025 timeline filter is fixed. The controlled fixture instead opens a fixed visit, and adds details, archive and a stubbed planner. Never use real searches or enable visitor instrumentation. Weather is blocked. Review third-party request counts, transfer sizes, test duration and missing metrics before expanding. Disable the API schedule and dispatch credential to suspend collection.
