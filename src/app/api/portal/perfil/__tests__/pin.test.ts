/**
 * POST /api/portal/perfil/pin: crea o cambia el PIN de firma (firma electrónica
 * simple). Verifica sesión, formato, límite de intentos, que se guarde un hash
 * (nunca el PIN) en la ficha de la sesión y que la respuesta no se cachee.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { hashPin } from "@/lib/auth/pinFirma";
import { dbFalsa } from "@/lib/portal/perfil/__tests__/dbFalsa";

const { verificarSesionPortal, checkRateLimit, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  checkRateLimit: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "SERVER_TS" } }));

import { POST } from "../pin/route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/portal/perfil/pin", {
      method: "POST",
      headers: { Authorization: "Bearer t", "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

let fake: ReturnType<typeof dbFalsa>;

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  checkRateLimit.mockResolvedValue({ allowed: true });
  fake = dbFalsa({ trabajadores: { trab1: { organizationId: "orgA" }, trab2: { organizationId: "orgA" } } });
  estado.db = fake.db;
});

describe("POST /api/portal/perfil/pin", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await post({ pin: "1234" })).status).toBe(401);
    expect(fake.escrituras).toHaveLength(0);
  });

  it("rechaza un PIN que no tiene exactamente 4 dígitos", async () => {
    for (const pin of ["123", "12345", "abcd", 1234, null, undefined]) {
      const r = await post({ pin });
      expect(r.status).toBe(400);
    }
    expect(fake.escrituras).toHaveLength(0);
  });

  it("responde 429 si pasa el límite de intentos", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false });
    expect((await post({ pin: "1234" })).status).toBe(429);
    expect(fake.escrituras).toHaveLength(0);
  });

  it("guarda un hash en la ficha de la sesión, no el PIN, y sin caché", async () => {
    const r = await post({ pin: "4821", trabajadorId: "trab2" });
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(fake.escrituras).toHaveLength(1);
    const [e] = fake.escrituras;
    expect(e.col).toBe("trabajadores");
    expect(e.id).toBe("trab1"); // el de la sesión, no el del cuerpo
    expect(JSON.stringify(e.data)).not.toContain("4821");
    expect(typeof e.data.pinFirmaHash).toBe("string");
    expect(typeof e.data.pinFirmaSalt).toBe("string");
  });

  describe("cuando ya existe un PIN", () => {
    beforeEach(() => {
      const { hash, salt } = hashPin("1111");
      fake = dbFalsa({ trabajadores: { trab1: { organizationId: "orgA", pinFirmaHash: hash, pinFirmaSalt: salt } } });
      estado.db = fake.db;
    });

    it("no lo cambia sin el PIN actual", async () => {
      const r = await post({ pin: "2222" });
      expect(r.status).toBe(400);
      expect((await r.json()).requierePinActual).toBe(true);
      expect(fake.escrituras).toHaveLength(0);
    });

    it("no lo cambia con un PIN actual equivocado", async () => {
      const r = await post({ pin: "2222", pinActual: "9999" });
      expect(r.status).toBe(401);
      expect(fake.escrituras).toHaveLength(0);
    });

    it("lo cambia con el PIN actual correcto", async () => {
      const r = await post({ pin: "2222", pinActual: "1111" });
      expect(r.status).toBe(200);
      expect(fake.escrituras).toHaveLength(1);
    });
  });
});
