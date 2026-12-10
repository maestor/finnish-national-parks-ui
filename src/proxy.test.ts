// @vitest-environment node

import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "./proxy";

const secret = "fixture-auth-secret-at-least-32-characters";

const sessionCookie = async (role: string, expiresInSeconds: number) => {
  const token = await new SignJWT({
    email: "admin@example.com",
    name: "Admin",
    picture: "",
    role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("reissuvihko-api")
    .setAudience("reissuvihko-ui")
    .setSubject("admin-1")
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresInSeconds)
    .sign(new TextEncoder().encode(secret));

  return `__session=${token}`;
};

const request = (cookie?: string) =>
  new NextRequest("https://frontend.example/hallinta", {
    headers: cookie ? { cookie } : undefined,
  });

describe("admin route proxy", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_COOKIE_NAME", "__session");
    vi.stubEnv("AUTH_JWT_SECRET", secret);
    vi.stubEnv("AUTH_JWT_ISSUER", "reissuvihko-api");
    vi.stubEnv("AUTH_JWT_AUDIENCE", "reissuvihko-ui");
  });

  afterEach(() => vi.unstubAllEnvs());

  it("redirects anonymous requests to login", async () => {
    const response = await proxy(request());

    expect(response.headers.get("location")).toBe("https://frontend.example/kirjaudu");
  });

  it.each([
    ["a signed session without the admin role", "user", 60],
    ["an expired admin session", "admin", -60],
  ])("redirects %s to login", async (_scenario, role, expiresInSeconds) => {
    const response = await proxy(request(await sessionCookie(role, expiresInSeconds)));

    expect(response.headers.get("location")).toBe("https://frontend.example/kirjaudu");
  });

  it("allows a verified admin session to continue", async () => {
    const response = await proxy(request(await sessionCookie("admin", 60)));

    expect(response.status).toBe(200);
  });
});
