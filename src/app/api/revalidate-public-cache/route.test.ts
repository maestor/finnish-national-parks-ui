import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const { jwtVerifyMock, revalidatePathMock, revalidateTagMock } = vi.hoisted(() => ({
  jwtVerifyMock: vi.fn(),
  revalidatePathMock: vi.fn(),
  revalidateTagMock: vi.fn(),
}));

vi.mock("jose", () => ({
  jwtVerify: jwtVerifyMock,
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
  revalidateTag: revalidateTagMock,
}));

describe("revalidate public cache route", () => {
  const validAdminPayload = {
    email: "admin@example.com",
    exp: 1_900_000_000,
    name: "Admin",
    picture: "https://example.com/admin.jpg",
    role: "admin",
    sub: "admin-1",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AUTH_COOKIE_NAME = "__session";
    process.env.AUTH_JWT_SECRET = "test-jwt-secret";
  });

  it.each(["http://localhost:4300", "https://other.example"])(
    "rejects unauthenticated revalidation requests with origin %s",
    async (origin) => {
      const request = new Request("http://localhost:4300/api/revalidate-public-cache", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: origin,
        },
        body: JSON.stringify({ parkSlug: "pallas" }),
      });

      const response = await POST(request);

      expect(response.status).toBe(401);
      expect(jwtVerifyMock).not.toHaveBeenCalled();
      expect(revalidateTagMock).not.toHaveBeenCalled();
      expect(revalidatePathMock).not.toHaveBeenCalled();
      await expect(response.json()).resolves.toEqual({
        error: "Unauthorized",
        ok: false,
      });
    },
  );

  it("rejects an authenticated session without the admin role", async () => {
    jwtVerifyMock.mockResolvedValueOnce({ payload: { role: "user" } } as never);

    const request = new Request("http://localhost:4300/api/revalidate-public-cache", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:4300",
        cookie: "__session=test-session",
      },
      body: JSON.stringify({ parkSlug: "pallas" }),
    });

    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(revalidateTagMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("revalidates summary tags and the specific park page for an authenticated admin session", async () => {
    jwtVerifyMock.mockResolvedValueOnce({ payload: validAdminPayload } as never);

    const request = new Request("http://localhost:4300/api/revalidate-public-cache", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:4300",
        cookie: "__session=test-session",
      },
      body: JSON.stringify({ parkSlug: "pallas", tripSlug: "kesaretki" }),
    });

    const response = await POST(request);

    expect(jwtVerifyMock).toHaveBeenCalledTimes(1);
    expect(jwtVerifyMock.mock.calls[0]?.[0]).toBe("test-session");
    expect(Array.from(jwtVerifyMock.mock.calls[0]?.[1] ?? [])).toEqual(
      Array.from(new TextEncoder().encode("test-jwt-secret")),
    );
    expect(jwtVerifyMock.mock.calls[0]?.[2]).toEqual({
      algorithms: ["HS256"],
      issuer: "reissuvihko-api",
      audience: "reissuvihko-ui",
    });
    expect(revalidateTagMock).toHaveBeenCalledWith("home-summary", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("map-summary", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("public-visits", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("public-trips", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("admin-park-visibility", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("public-park:pallas", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("public-trip:kesaretki", { expire: 0 });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/paikat", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/retket", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/kaynnit", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/kaynnit/kartta", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/kaynnit/magneettijahti", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/hallinta/paikat", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/paikka/pallas", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/retki/kesaretki", "page");
    await expect(response.json()).resolves.toEqual({
      ok: true,
      parkSlug: "pallas",
      tripSlug: "kesaretki",
    });
  });

  it("expires every affected park page after an area-link backfill", async () => {
    jwtVerifyMock.mockResolvedValueOnce({ payload: validAdminPayload } as never);
    const response = await POST(
      new Request("http://localhost:4300/api/revalidate-public-cache", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:4300",
          cookie: "__session=test-session",
        },
        body: JSON.stringify({ parkSlugs: ["pallas", "nuuksio", "pallas"] }),
      }),
    );
    expect(response.status).toBe(200);
    expect(revalidateTagMock).toHaveBeenCalledWith("public-park:pallas", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("public-park:nuuksio", { expire: 0 });
    expect(revalidatePathMock).toHaveBeenCalledWith("/paikka/nuuksio", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/reissusuunnittelu", "page");
    expect(
      revalidateTagMock.mock.calls.filter(([tag]) => tag === "public-park:pallas"),
    ).toHaveLength(1);
  });

  it("rejects oversized or invalid park lists without expiring only part of the list", async () => {
    for (const parkSlugs of [
      ["pallas", "../invalid"],
      Array.from({ length: 501 }, (_, i) => `park-${i}`),
    ]) {
      jwtVerifyMock.mockResolvedValueOnce({ payload: validAdminPayload } as never);
      const response = await POST(
        new Request("http://localhost:4300/api/revalidate-public-cache", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:4300",
            cookie: "__session=test-session",
          },
          body: JSON.stringify({ parkSlugs }),
        }),
      );
      expect(response.status).toBe(400);
    }
    expect(revalidateTagMock).not.toHaveBeenCalled();
  });

  it("still revalidates shared pages when an authenticated request body is missing or invalid", async () => {
    jwtVerifyMock.mockResolvedValueOnce({ payload: validAdminPayload } as never);

    const request = new Request("http://localhost:4300/api/revalidate-public-cache", {
      method: "POST",
      headers: {
        Origin: "http://localhost:4300",
        cookie: "__session=test-session",
      },
      body: "not-json",
    });

    const response = await POST(request);

    expect(revalidateTagMock).toHaveBeenCalledWith("home-summary", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("map-summary", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("public-visits", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("public-trips", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("admin-park-visibility", { expire: 0 });
    expect(revalidateTagMock).not.toHaveBeenCalledWith(expect.stringMatching(/^public-park:/), {
      expire: 0,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/paikat", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/retket", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/kaynnit", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/hallinta/paikat", "page");
    expect(revalidatePathMock).not.toHaveBeenCalledWith(
      expect.stringMatching(/^\/paikka\//),
      "page",
    );
    expect(revalidatePathMock).not.toHaveBeenCalledWith(
      expect.stringMatching(/^\/retki\//),
      "page",
    );
    await expect(response.json()).resolves.toEqual({
      ok: true,
      parkSlug: null,
      tripSlug: null,
    });
  });

  it.each([
    ["missing Origin", undefined],
    ["null Origin", "null"],
    ["different scheme", "https://localhost:4300"],
  ])("rejects an authenticated revalidation request with %s", async (_label, origin) => {
    jwtVerifyMock.mockResolvedValueOnce({ payload: validAdminPayload } as never);

    const headers = new Headers({
      "Content-Type": "application/json",
      cookie: "__session=test-session",
    });
    if (origin !== undefined) headers.set("Origin", origin);

    const response = await POST(
      new Request("http://localhost:4300/api/revalidate-public-cache", {
        method: "POST",
        headers,
        body: JSON.stringify({}),
      }),
    );

    expect(response.status).toBe(403);
    expect(revalidateTagMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});
