import { describe, it, expect, vi } from "vitest";

// El servicio importa lecturas reales de Firebase como valor por defecto:
// se aíslan para que la prueba use solo las fuentes inyectadas.
vi.mock("@/lib/repositories/OrganizacionRepository", () => ({ organizacionRepository: {} }));
vi.mock("@/lib/services/presupuestoMaestroService", () => ({ presupuestoMaestroService: {} }));
vi.mock("@/lib/services/dotacionClient", () => ({ listarDotacion: vi.fn() }));

import { mensajeModuloNoIncluido } from "@/lib/domain/billing/moduloAcceso";
import { ErrorConsultaApi } from "@/lib/utils/errorConsultaApi";
import {
  contarMiembros,
  perfilEmpresaCompleto,
  reunirEstadoPrimerosPasos,
  type FuentesPrimerosPasos,
} from "../primerosPasosService";

const entrada = {
  organizationId: "org-1",
  cantidadObras: 2,
  idsObras: ["a", "b"],
  consultarTrabajadores: true,
};

function fuentes(over: Partial<FuentesPrimerosPasos> = {}): FuentesPrimerosPasos {
  return {
    getPerfil: async () => ({
      razonSocial: "Constructora Sur SpA",
      rut: "76.123.456-7",
      emailRrhh: "rrhh@sur.cl",
      members: { u1: "owner", u2: "editor" },
    }),
    contarPartidas: async (id) => (id === "a" ? 0 : 12),
    contarTrabajadores: async () => 4,
    ...over,
  };
}

describe("reunirEstadoPrimerosPasos", () => {
  it("arma el estado con datos reales", async () => {
    const e = await reunirEstadoPrimerosPasos(entrada, fuentes());
    expect(e).toEqual({
      perfilEmpresaCompleto: true,
      tieneCorreoRrhh: true,
      cantidadObras: 2,
      obrasConPresupuesto: 1,
      cantidadTrabajadores: 4,
      cantidadMiembrosEquipo: 2,
      rrhhDisponible: true,
    });
  });

  it("plan gratuito: si Capital Humano no está incluido, no es una falla: el paso no aplica", async () => {
    const e = await reunirEstadoPrimerosPasos(
      entrada,
      fuentes({
        contarTrabajadores: async () => {
          throw new ErrorConsultaApi(mensajeModuloNoIncluido("rrhh"), 402);
        },
      }),
    );
    expect(e.rrhhDisponible).toBe(false);
    expect(e.cantidadTrabajadores).toBe(0);
    expect(e.cantidadObras).toBe(2);
  });

  it("decide por el código HTTP, no por el texto del mensaje", async () => {
    const con = (status: number, mensaje: string) =>
      reunirEstadoPrimerosPasos(
        entrada,
        fuentes({
          contarTrabajadores: async () => {
            throw new ErrorConsultaApi(mensaje, status);
          },
        }),
      );
    expect((await con(402, "otro texto")).rrhhDisponible).toBe(false);
    await expect(con(500, mensajeModuloNoIncluido("rrhh"))).rejects.toThrow();
  });

  it("cualquier otro error al contar trabajadores sí se propaga (la guía se oculta)", async () => {
    await expect(
      reunirEstadoPrimerosPasos(
        entrada,
        fuentes({
          contarTrabajadores: async () => {
            throw new Error("Fallo interno");
          },
        }),
      ),
    ).rejects.toThrow("Fallo interno");
  });

  it("sin correo de RR.HH. ni de respaldo, el correo no cuenta", async () => {
    const e = await reunirEstadoPrimerosPasos(
      entrada,
      fuentes({ getPerfil: async () => ({ razonSocial: "X", rut: "1-9", emailRrhh: "  " }) }),
    );
    expect(e.tieneCorreoRrhh).toBe(false);
    expect(e.cantidadMiembrosEquipo).toBe(0);
  });

  it("el correo de contacto sirve de respaldo (misma regla que los avisos)", async () => {
    const e = await reunirEstadoPrimerosPasos(
      entrada,
      fuentes({ getPerfil: async () => ({ emailContacto: "hola@sur.cl" }) }),
    );
    expect(e.tieneCorreoRrhh).toBe(true);
    expect(e.perfilEmpresaCompleto).toBe(false);
  });

  it("no consulta la dotación si el rol no puede verla", async () => {
    const contarTrabajadores = vi.fn(async () => 9);
    const e = await reunirEstadoPrimerosPasos(
      { ...entrada, consultarTrabajadores: false },
      fuentes({ contarTrabajadores }),
    );
    expect(contarTrabajadores).not.toHaveBeenCalled();
    expect(e.cantidadTrabajadores).toBe(0);
  });

  it("cualquier lectura fallida se propaga (la guía no debe afirmar nada falso)", async () => {
    await expect(
      reunirEstadoPrimerosPasos(entrada, fuentes({ contarPartidas: async () => { throw new Error("permiso"); } })),
    ).rejects.toThrow("permiso");
    await expect(
      reunirEstadoPrimerosPasos(entrada, fuentes({ contarTrabajadores: async () => { throw new Error("red"); } })),
    ).rejects.toThrow("red");
    await expect(
      reunirEstadoPrimerosPasos(entrada, fuentes({ getPerfil: async () => null })),
    ).rejects.toThrow();
  });
});

describe("perfilEmpresaCompleto / contarMiembros", () => {
  it("exige razón social y RUT con texto", () => {
    expect(perfilEmpresaCompleto({ razonSocial: "A", rut: "1-9" })).toBe(true);
    expect(perfilEmpresaCompleto({ razonSocial: " ", rut: "1-9" })).toBe(false);
    expect(perfilEmpresaCompleto({ razonSocial: "A", rut: 5 })).toBe(false);
  });
  it("members ausente o con forma rara cuenta 0", () => {
    expect(contarMiembros({})).toBe(0);
    expect(contarMiembros({ members: ["a", "b"] })).toBe(0);
    expect(contarMiembros({ members: { a: "owner" } })).toBe(1);
  });
});
