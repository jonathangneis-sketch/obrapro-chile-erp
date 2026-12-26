import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));

import robots from "../robots";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("robots.txt", () => {
  it("en producción el sitemap apunta al dominio real aunque la variable diga localhost", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    const r = robots();
    expect(r.sitemap).toBe("https://obrapro-chile.vercel.app/sitemap.xml");
  });

  it("fuera de producción bloquea a todos los buscadores", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const r = robots();
    expect(r.rules).toEqual([{ userAgent: "*", disallow: ["/"] }]);
  });
});
