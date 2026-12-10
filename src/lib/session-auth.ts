import { jwtVerify } from "jose";
import { z } from "zod";

// Session JWT claim contract with the Hono backend (see docs/DEVELOPMENT.md).
// The defaults match the backend; override only via env when both sides change.
const DEFAULT_JWT_ISSUER = "reissuvihko-api";
const DEFAULT_JWT_AUDIENCE = "reissuvihko-ui";

const sessionPayloadSchema = z.object({
  email: z.string().email(),
  exp: z.number().finite(),
  name: z.string(),
  picture: z.string(),
  role: z.literal("admin"),
  sub: z.string().min(1),
});

export const getSessionCookieName = () => process.env.AUTH_COOKIE_NAME || "__session";

export const readSessionToken = (cookieHeader: string | null): string | null => {
  if (!cookieHeader) {
    return null;
  }

  const cookieName = getSessionCookieName();
  for (const part of cookieHeader.split(";")) {
    const trimmedPart = part.trim();
    if (trimmedPart.startsWith(`${cookieName}=`)) {
      try {
        return decodeURIComponent(trimmedPart.slice(cookieName.length + 1));
      } catch {
        return null;
      }
    }
  }

  return null;
};

// A valid session must meet the API's admin identity contract.
export const hasValidAdminSession = async (token: string | null | undefined): Promise<boolean> => {
  const secret = process.env.AUTH_JWT_SECRET;
  if (!token || !secret) {
    return false;
  }

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: ["HS256"],
      issuer: process.env.AUTH_JWT_ISSUER || DEFAULT_JWT_ISSUER,
      audience: process.env.AUTH_JWT_AUDIENCE || DEFAULT_JWT_AUDIENCE,
    });
    return sessionPayloadSchema.safeParse(payload).success;
  } catch {
    return false;
  }
};
