/** El servidor no acepta sesiones del portal de más de 12 horas. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ verificar: vi.fn() }));
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.verificar }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: vi.fn() }));

import { verificarSesionPortal } from "../apiSession";

const req = () => new Request("http://x/api/portal/liquidaciones", { headers: { Authorization: "Bearer t" } });
const hace = (horas: number) => ({
  uid: "w1", portal: true, portalOrgId: "o1", trabajadorId: "t1",
  auth_time: Math.floor(Date.now() / 1000) - horas * 3600,
});

beforeEach(() => vi.clearAllMocks());

describe("verificarSesionPortal — antigüedad máxima", () => {
  it("acepta una sesión de 11 horas", async () => {
    m.verificar.mockResolvedValue(hace(11));
    expect((await verificarSesionPortal(req())).ok).toBe(true);
  });

  it("rechaza con 401 una de 13 horas", async () => {
    m.verificar.mockResolvedValue(hace(13));
    expect(await verificarSesionPortal(req())).toMatchObject({ ok: false, status: 401 });
  });
});
