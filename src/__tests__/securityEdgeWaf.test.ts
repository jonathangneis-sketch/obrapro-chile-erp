import { describe, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware as proxy } from "@/middleware";

// Mock de verifySession
vi.mock("@/lib/auth/verifySession", () => ({
  verificarTokenEdge: vi.fn().mockResolvedValue(null),
  esTokenDePortal: vi.fn().mockReturnValue(false),
}));

// Mock de rateLimitRedis
vi.mock("@/lib/security/rateLimitRedis", () => ({
  isRateLimitConfigured: vi.fn().mockReturnValue(false),
  checkRateLimitRedis: vi
    .fn()
    .mockResolvedValue({ allowed: true, retryAfterSeconds: 0 }),
}));

function createMockRequest(url: string, headers: Record<string, string> = {}) {
  return new NextRequest(new URL(url, "https://obrapro.cl"), {
    headers: new Headers(headers),
  });
}

describe("Security Edge WAF (middleware.ts)", () => {
  it("bloquea escáneres maliciosos conocidos por User-Agent", async () => {
    const scanners = [
      "sqlmap/1.5#stable",
      "Mozilla/5.0 (compatible; Nmap Scripting Engine)",
      "Nikto/2.1.6",
      "Nuclei - Open-source vulnerability scanner",
      "dirbuster/1.0",
      "gobuster/3.1.0",
      "WPScan v3.8.22",
      "shodan.io probe",
      "Acunetix Web Vulnerability Scanner",
    ];

    for (const ua of scanners) {
      const req = createMockRequest("https://obrapro.cl/", {
        "user-agent": ua,
      });
      const res = await proxy(req);
      expect(res.status, `Debe bloquear ${ua}`).toBe(403);
    }
  });

  it("permite navegadores legítimos", async () => {
    const legitimateUa =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
    const req = createMockRequest("https://obrapro.cl/", {
      "user-agent": legitimateUa,
    });
    const res = await proxy(req);
    expect(res.status).toBe(200);
  });

  it("bloquea intentos de Directory Traversal en path y querystring", async () => {
    const maliciousUrls = [
      "https://obrapro.cl/..%2f..%2fetc/passwd",
      "https://obrapro.cl/..%2f..%2fwindows/win.ini",
      "https://obrapro.cl/api/recurso?file=..%2fsecrets",
      "https://obrapro.cl/?path=..\\windows",
    ];

    for (const url of maliciousUrls) {
      const req = createMockRequest(url);
      const res = await proxy(req);
      expect(res.status, `Debe bloquear ${url}`).toBe(400);
    }
  });

  it("bloquea sondas de inyección SQL y XSS en query string", async () => {
    const injectionQueries = [
      "https://obrapro.cl/buscar?q=1%20UNION%20SELECT%20username,password%20FROM%20users",
      "https://obrapro.cl/?id=1%27%20OR%201=1;%20WAITFOR%20DELAY%20%270:0:5%27--",
      "https://obrapro.cl/api/reportes?filtro=sleep(10)",
      "https://obrapro.cl/?search=%3Cscript%3Ealert(1)%3C/script%3E",
      "https://obrapro.cl/?redir=javascript:alert(document.cookie)",
    ];

    for (const url of injectionQueries) {
      const req = createMockRequest(url);
      const res = await proxy(req);
      expect(res.status, `Debe bloquear ${url}`).toBe(400);
    }
  });

  it("bloquea acceso a rutas de archivos sensibles y ataques a CMS", async () => {
    const sensitivePaths = [
      "/.env",
      "/.git/config",
      "/.aws/credentials",
      "/.idea/workspace.xml",
      "/.vscode/settings.json",
      "/serviceAccountKey.json",
      "/wp-login.php",
      "/wp-admin/index.php",
      "/xmlrpc.php",
      "/phpmyadmin/index.php",
      "/phpinfo.php",
      "/web.config",
      "/actuator/health",
      "/dump.sql",
    ];

    for (const path of sensitivePaths) {
      const req = createMockRequest(`https://obrapro.cl${path}`);
      const res = await proxy(req);
      expect(res.status, `Debe ocultar ${path} con 404`).toBe(404);
    }
  });

  it("incluye cabeceras de seguridad estrictas en las respuestas", async () => {
    const req = createMockRequest("https://obrapro.cl/");
    const res = await proxy(req);

    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(res.headers.get("X-Permitted-Cross-Domain-Policies")).toBe("none");
    expect(res.headers.get("X-Request-ID")).toBeTruthy();
  });
});
