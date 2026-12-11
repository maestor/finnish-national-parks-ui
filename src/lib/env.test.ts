import { afterEach, describe, expect, it, vi } from "vitest";

const originalEnv = { ...process.env };

const importEnvModule = async () => {
  vi.resetModules();
  vi.doUnmock("@/lib/env");
  vi.doUnmock("./env");
  return import("./env");
};

describe("env", () => {
  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.doMock("@/lib/env", () => ({
      env: {
        NEXT_PUBLIC_API_URL: "http://localhost:3004",
        NEXT_PUBLIC_SITE_URL: "https://reissuvihko.example.com",
        API_KEY: "test-api-key",
        NEXT_PUBLIC_MAP_STYLE_URL: undefined,
        VERCEL_PROJECT_PRODUCTION_URL: undefined,
        VERCEL_URL: undefined,
      },
      siteEnv: {
        NEXT_PUBLIC_SITE_URL: "https://reissuvihko.example.com",
        VERCEL_PROJECT_PRODUCTION_URL: undefined,
        VERCEL_URL: undefined,
      },
    }));
    vi.resetModules();
  });

  it("does not require NEXT_PUBLIC_API_URL when only site metadata env is read", async () => {
    process.env.NEXT_PUBLIC_API_URL = undefined;
    process.env.NEXT_PUBLIC_SITE_URL = "https://reissuvihko.example.com";

    const { siteEnv } = await importEnvModule();

    expect(siteEnv.NEXT_PUBLIC_SITE_URL).toBe("https://reissuvihko.example.com");
  });

  it("accepts host-style site URLs and defaults the auth cookie name", async () => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:3004";
    process.env.NEXT_PUBLIC_SITE_URL = "reissuvihko.example.com";
    process.env.AUTH_COOKIE_NAME = undefined;

    const { env } = await importEnvModule();

    expect(env.NEXT_PUBLIC_SITE_URL).toBe("reissuvihko.example.com");
    expect(env.AUTH_COOKIE_NAME).toBe("__session");
  });

  it("rejects a server API request before fetching when the backend URL is invalid", async () => {
    vi.stubGlobal("window", undefined);
    process.env.NEXT_PUBLIC_API_URL = "not-a-url";
    const fetch = vi.spyOn(globalThis, "fetch");

    await importEnvModule();
    const { apiFetch } = await import("./api");

    await expect(apiFetch("/api/home-summary")).rejects.toThrow(
      /Invalid environment variables.*NEXT_PUBLIC_API_URL/,
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects an AUTH_JWT_SECRET shorter than 32 characters", async () => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:3004";
    process.env.AUTH_JWT_SECRET = "too-short";

    const { env } = await importEnvModule();

    expect(() => env.AUTH_JWT_SECRET).toThrow("Invalid environment variables");
    expect(() => env.AUTH_JWT_SECRET).toThrow(/AUTH_JWT_SECRET/);
  });

  it("accepts an AUTH_JWT_SECRET of 32 characters or more", async () => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:3004";
    process.env.AUTH_JWT_SECRET = "a".repeat(32);

    const { env } = await importEnvModule();

    expect(env.AUTH_JWT_SECRET).toBe("a".repeat(32));
  });
});
