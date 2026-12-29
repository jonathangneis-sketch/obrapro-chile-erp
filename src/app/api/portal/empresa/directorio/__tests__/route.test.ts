/**
 * GET /api/portal/empresa/directorio: compañeros activos de la MISMA empresa,
 * solo con contacto de empresa (nunca fecha de nacimiento ni datos personales).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { dbFalsa } from "@/lib/portal/perfil/__tests__/dbFalsa";

const { verificarSesionPortal, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = () => GET(new NextRequest("http://localhost/api/portal/empresa/directorio", { headers: { Authorization: "Bearer t" } }));

let fake: ReturnType<typeof dbFalsa>;

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  fake = dbFalsa({
    trabajadores: {
      trab1: { organizationId: "orgA", estado: "licencia" },
      t1: { organizationId: "orgA", estado: "activo", nombres: "Zoe", apellidos: "Vega", cargoId: "CAPATAZ", emailEmpresa: "zoe@alfa.cl", telefonoEmpresa: "", fechaNacimiento: "1990-01-01", emailPersonal: "zoe@gmail.com", telefonoPersonal: "+56911111111", rut: "1-9" },
      t2: { organizationId: "orgA", estado: "activo", nombres: "Ana", apellidos: "Álvarez", cargoId: "CAPATAZ", emailEmpresa: null, telefonoEmpresa: "+56 9 5555 5555" },
      t3: { organizationId: "orgA", estado: "finiquitado", nombres: "Pedro", apellidos: "Baja" },
      t4: { organizationId: "orgB", estado: "activo", nombres: "Otra", apellidos: "Empresa" },
    },
  });
  estado.db = fake.db;
});

describe("GET /api/portal/empresa/directorio", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await get()).status).toBe(401);
    expect(fake.consultas).toHaveLength(0);
  });

  it("solo trae activos de la empresa de la sesión, ordenados por apellido, sin caché", async () => {
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(fake.consultas[0].filtros).toEqual([["organizationId", "orgA"], ["estado", "activo"]]);
    const { directorio } = await r.json();
    expect(directorio.map((d: { apellidos: string }) => d.apellidos)).toEqual(["Álvarez", "Vega"]);
  });

  it("quien terminó su contrato no ve el directorio", async () => {
    estado.db = dbFalsa({
      trabajadores: {
        trab1: { organizationId: "orgA", estado: "inactivo" },
        t1: { organizationId: "orgA", estado: "activo", nombres: "Zoe", apellidos: "Vega" },
      },
    }).db;
    const cuerpo = await (await get()).json();
    expect(cuerpo.directorio).toEqual([]);
    expect(cuerpo.aviso).toContain("terminado");
  });

  it("no expone datos personales y los contactos vacíos salen null", async () => {
    const { directorio } = await (await get()).json();
    const texto = JSON.stringify(directorio);
    for (const privado of ["1990-01-01", "zoe@gmail.com", "+56911111111", "fechaNacimiento", "rut"]) {
      expect(texto).not.toContain(privado);
    }
    const zoe = directorio.find((d: { id: string }) => d.id === "t1");
    expect(zoe.telefonoEmpresa).toBeNull();
    expect(zoe.emailEmpresa).toBe("zoe@alfa.cl");
    expect(Object.keys(zoe).sort()).toEqual(["apellidos", "cargo", "emailEmpresa", "id", "nombres", "telefonoEmpresa"]);
  });
});
