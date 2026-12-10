import "@testing-library/jest-dom/vitest";

import { format } from "node:util";
import { createElement, type ReactNode } from "react";
import { afterAll, afterEach, vi } from "vitest";

// jsdom does not implement native modal dialogs.
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
  };
}

const reactActWarnings = new Set<string>();
const actWarning =
  /was not wrapped in act\(|not configured to support act\(|overlapping act\(\) calls|called act\(async.*without await|inside an `act` scope.*not awaited/;
// biome-ignore lint/suspicious/noConsole: Preserve the runner's error output while checking React warnings.
const originalConsoleError = console.error;

console.error = (message?: unknown, ...args: unknown[]) => {
  if (typeof message === "string" && actWarning.test(message)) {
    reactActWarnings.add(format(message.split("\n", 1)[0], ...args));
  }
  originalConsoleError.call(console, message, ...args);
};

const failOnActWarnings = () => {
  if (reactActWarnings.size === 0) return;

  const details = [...reactActWarnings].join("\n");
  reactActWarnings.clear();
  throw new Error(`React reported act warnings:\n${details}`);
};

// Check after the test so an application catch block cannot swallow the failure.
afterEach(failOnActWarnings);
afterAll(() => {
  console.error = originalConsoleError;
  failOnActWarnings();
});

vi.mock("@/lib/env", () => ({
  env: {
    NEXT_PUBLIC_API_URL: "http://localhost:3004",
    NEXT_PUBLIC_SITE_URL: "https://reissuvihko.example.com",
    API_KEY: "test-api-key",
    TRIP_PLANNER_CLIENT_SECRET: "test-trip-planner-client-secret-32-chars",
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

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("next-intl", () => {
  const createT = (namespace?: string) => {
    const t = (key: string, values?: Record<string, string>) => {
      if (namespace === "park" && key === "areaSize" && values?.size !== undefined) {
        return `${values.size} km²`;
      }

      return namespace ? `${namespace}.${key}` : key;
    };
    t.rich = (key: string) => (namespace ? `${namespace}.${key}` : key);
    t.raw = (key: string) => (namespace ? `${namespace}.${key}` : key);
    return t;
  };

  return {
    useTranslations: createT,
    NextIntlClientProvider: ({ children }: { children: ReactNode }) => children,
  };
});

vi.mock("next/image", () => ({
  default: ({
    alt,
    fill: _fill,
    loader: _loader,
    priority: _priority,
    unoptimized: _unoptimized,
    ...props
  }: {
    alt: string;
    fill?: boolean;
    loader?: unknown;
    priority?: boolean;
    unoptimized?: boolean;
    [key: string]: unknown;
  }) => createElement("img", { alt, ...props }),
}));
