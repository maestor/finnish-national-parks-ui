import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { POST } from "../../api/admin/performance/route";
import Architecture from "./architecture/page";
import System from "./page";
import Performance from "./performance/page";

const { read, send, head, proxy } = vi.hoisted(() => ({
  read: vi.fn(),
  send: vi.fn(),
  head: vi.fn(),
  proxy: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: head }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Error(url);
  },
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/backend-proxy", () => ({ proxyBackendRequest: proxy }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiAuthFetch: read,
  apiFetch: send,
}));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await vi.importActual<typeof import("next-intl")>("next-intl");
  const messages = (await import("../../../../messages/fi.json")).default;
  return {
    getTranslations: (namespace: "system" | "systemPrivate") =>
      createTranslator({ locale: "fi", messages, namespace }),
  };
});
const params = (query: Record<string, string> = {}) => ({ searchParams: Promise.resolve(query) });
beforeEach(() => {
  read.mockReset().mockResolvedValue({ isSuperAdmin: true });
  head.mockResolvedValue(new Headers());
});
it("keeps maintenance independent of both reports", async () => {
  render(await System());
  expect(screen.getByRole("link", { name: /Ylläpitäjät/ })).toHaveAttribute(
    "href",
    "/hallinta/kayttajat",
  );
  expect(read).toHaveBeenCalledTimes(1);
});
it("refuses prefetch, expired sessions and uncertain identity before reading reports", async () => {
  head.mockResolvedValueOnce(new Headers({ purpose: "prefetch" }));
  expect(render(await Architecture(params())).container).toBeEmptyDOMElement();
  expect(read).not.toHaveBeenCalled();
  read.mockRejectedValueOnce(new ApiError(401, "expired"));
  await expect(System()).rejects.toThrow("/kirjaudu");
  read.mockRejectedValueOnce(Error());
  render(await Performance(params()));
  expect(screen.getByRole("link", { name: "Yritä uudelleen" })).toBeVisible();
});
it.each([System, Architecture, Performance])("denies access on current role loss", async (page) => {
  read.mockResolvedValueOnce({ isSuperAdmin: false });
  render(await page(params()));
  expect(screen.getByRole("alert")).toHaveTextContent("vain pääkäyttäjille");
  expect(read).toHaveBeenCalledTimes(1);
});
it("explains cache hits without a backend inventory", async () => {
  read.mockResolvedValueOnce({ isSuperAdmin: true }).mockRejectedValueOnce(Error());
  render(await Architecture(params({ view: "cache", step: "hit" })));
  expect(screen.getByRole("status")).toHaveTextContent("puuttuu");
  expect(screen.getByRole("heading", { name: /ilman uutta rajapintakutsua/ })).toBeVisible();
  expect(screen.getByRole("link", { name: "Kohdennettu välimuistin päivitys" })).toBeVisible();
});
it("keeps stale decision translations out of the searchable history", async () => {
  const user = userEvent.setup();
  read.mockResolvedValueOnce({ isSuperAdmin: true }).mockResolvedValueOnce({
    owner: "api",
    version: 1,
    revision: null,
    generated: new Date().toISOString(),
    nodes: [],
    edges: [],
    decisions: [
      {
        id: "local",
        nodes: [],
        status: "active",
        revision: 2,
        reviewed: null,
        successor: null,
        evidence: [],
      },
    ],
  });
  render(await Architecture(params({ view: "decisions", decision: "local" })));
  expect(screen.getByRole("heading", { name: "Odottaa tarkistusta" })).toBeVisible();
  expect(screen.queryByText(/Paikkatiedot omassa/)).toBeNull();
  await user.type(screen.getByRole("searchbox"), "palvelutyön");
  expect(screen.getByRole("link", { name: /Poistunut/ })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Tyhjennä" }));
  expect(screen.getByRole("link", { name: /Kohdennettu/ })).toBeVisible();
});
it("supports node deep links and invalid selection recovery", async () => {
  const first = render(await Architecture(params({ node: "ui.cache" })));
  expect(screen.getByRole("heading", { name: "Julkinen välimuisti" })).toBeVisible();
  first.unmount();
  render(await Architecture(params({ view: "constructor" })));
  expect(screen.getByRole("alert")).toHaveTextContent("Valintaa ei löydy");
});
it("shows a partial run, measured evidence and dispatch failure", async () => {
  const user = userEvent.setup();
  const row = {
    scenario: "map",
    profile: "desktop",
    phase: "first",
    metric: "ready",
    unit: "ms",
    median: 3400,
    previous: 2000,
    target: 3000,
    count: 2,
    failures: 1,
    level: "watch",
  };
  const run = {
    id: "123",
    at: new Date().toISOString(),
    source: "scheduled",
    status: "partial",
    environment: "production",
    durationMs: 12000,
    bucket: "small",
    rows: [row],
    score: null,
  };
  read
    .mockResolvedValueOnce({ isSuperAdmin: true })
    .mockResolvedValueOnce({
      distribution: [{ metric: "ready", unit: "ms", median: 3400, p95: 3700, count: 42 }],
      cohortChanged: true,
      history: [run],
      observations: [row],
      enabled: true,
      dispatch: "failed",
      lastSuccess: run,
    })
    .mockResolvedValueOnce({
      ...run,
      samples: [
        { ...row, repetition: 1, values: { ready: 3400 } },
        { ...row, repetition: 2, failure: "timeout" },
      ],
    });
  render(await Performance(params({ days: "30", run: "123", scenario: "map" })));
  expect(screen.getByText(/Aikaraja/)).toBeVisible();
  expect(screen.getAllByText(/Seurattava muutos/)[0]).toBeVisible();
  send.mockRejectedValueOnce(Error());
  await user.click(screen.getByRole("button", { name: "Käynnistä mittaus" }));
  expect(screen.getByRole("alert")).toHaveTextContent(/epäonnistui/);
});
it("rejects dispatch parameters and preserves no-store for upstream failures", async () => {
  const post = (path: string) =>
    POST(new Request("https://example.test/" + path, { method: "POST" }));
  expect((await post("?url=bad")).status).toBe(400);
  expect(proxy).not.toHaveBeenCalled();
  proxy.mockRejectedValueOnce(Error());
  expect((await post("")).headers.get("Cache-Control")).toBe("private, no-store");
});

it("keeps report outages retryable", async () => {
  read.mockResolvedValueOnce({ isSuperAdmin: true }).mockRejectedValueOnce(Error());
  render(await Performance(params()));
  expect(screen.getByRole("link", { name: "Yritä uudelleen" })).toHaveAttribute(
    "href",
    "/hallinta/jarjestelma/suorituskyky",
  );
});
it("refreshes a queued measurement and clears displayed data on role loss", async () => {
  vi.useFakeTimers();
  try {
    read.mockResolvedValueOnce({ isSuperAdmin: true }).mockResolvedValueOnce({
      history: [],
      distribution: [],
      observations: [],
      enabled: true,
      dispatch: "queued",
      stale: true,
    });
    send
      .mockResolvedValueOnce({ user: { isSuperAdmin: true } })
      .mockResolvedValueOnce({ user: null });
    render(await Performance(params()));
    expect(screen.getByRole("button", { name: "Käynnistä mittaus" })).toBeDisabled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
    });
    expect(document.body.hidden).toBe(false);
    window.dispatchEvent(new Event("focus"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(document.body.hidden).toBe(true);
  } finally {
    document.body.hidden = false;
    vi.useRealTimers();
  }
});
