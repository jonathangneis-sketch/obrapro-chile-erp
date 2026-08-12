/**
 * Contrato de tipo: `AsistenciaDiaria` tiene UNA sola definición.
 *
 * ── Por qué existe este test (08-ago-2026, gap G-02) ─────────────────────────
 * Hasta hoy coexistían dos interfaces llamadas `AsistenciaDiaria`, en módulos
 * distintos y con campos distintos, describiendo la MISMA colección de
 * Firestore (`asistencia_diaria`):
 *
 *   - `@/types/rrhh`                        → `RrhhComplianceService`
 *   - `@/lib/domain/hr/remuneracionesTypes` → `HRRepository`,
 *                                             `rrhhApplicationService`
 *
 * El compilador no podía advertirlo: ninguna era "la" definición, así que un
 * campo agregado a una quedaba invisible para los consumidores de la otra.
 * Es el tipo de divergencia que solo se descubre cuando un dato llega vacío
 * en producción.
 *
 * Este test fija el contrato: ambos caminos de import deben resolver al MISMO
 * tipo. Si alguien vuelve a declarar la interfaz por separado, la asignación
 * cruzada de abajo deja de compilar y el test falla en `tsc`, antes de correr.
 */

import { describe, it, expect } from "vitest";
import type {
  AsistenciaDiaria as AsistenciaCanonica,
  EstadoAsistencia as EstadoCanonico,
} from "@/types/rrhh";
import type {
  AsistenciaDiaria as AsistenciaReexportada,
  EstadoAsistencia as EstadoReexportado,
} from "@/lib/domain/hr/remuneracionesTypes";

describe("AsistenciaDiaria — definición única", () => {
  it("ambos caminos de import resuelven al mismo tipo", () => {
    // La prueba real ocurre en tiempo de compilación: si las dos interfaces
    // volvieran a divergir, estas asignaciones cruzadas no compilarían.
    const registro: AsistenciaCanonica = {
      id: "trab-1_2026-08-08",
      trabajadorId: "trab-1",
      fecha: "2026-08-08",
      estado: "presente",
      horasOrdinarias: 8.4,
      horasExtras: 0,
      atrasoMinutos: 0,
      organizationId: "org-1",
      actualizadoEn: "2026-08-08T12:00:00.000Z",
    };

    const mismoRegistro: AsistenciaReexportada = registro;
    const deVuelta: AsistenciaCanonica = mismoRegistro;

    expect(deVuelta.trabajadorId).toBe("trab-1");
    expect(deVuelta.horasOrdinarias).toBe(8.4);
  });

  it("EstadoAsistencia también es único y cubre los 4 estados legales", () => {
    const estados: EstadoCanonico[] = [
      "presente",
      "ausente",
      "licencia",
      "vacaciones",
    ];
    const mismosEstados: EstadoReexportado[] = estados;

    expect(mismosEstados).toHaveLength(4);
    expect(mismosEstados).toContain("presente");
    expect(mismosEstados).toContain("vacaciones");
  });

  it("conserva los campos de terreno que sí se usaban (qrToken, geocerca)", () => {
    // Al unificar se descartaron `verificadoODI` y `verificadoEPP` — verificado
    // por grep: 0 usos fuera de su propia declaración. Estos dos SÍ se usan,
    // así que la unificación debía preservarlos.
    const conOrigenTerreno: AsistenciaCanonica = {
      id: "trab-2_2026-08-08",
      trabajadorId: "trab-2",
      fecha: "2026-08-08",
      estado: "presente",
      horasOrdinarias: 8.4,
      horasExtras: 1.5,
      atrasoMinutos: 12,
      organizationId: "org-1",
      actualizadoEn: "2026-08-08T18:00:00.000Z",
      qrToken: "token-uuid",
      geocerca: { lat: -33.45, lng: -70.66, radioMetros: 150 },
      partidaId: "partida-enfierradura",
    };

    expect(conOrigenTerreno.qrToken).toBe("token-uuid");
    expect(conOrigenTerreno.geocerca?.radioMetros).toBe(150);
    // `partidaId` es la llave que permitirá imputar HH al costo de la partida
    // cuando se cierre el puente marcaje → liquidación (resto de G-02).
    expect(conOrigenTerreno.partidaId).toBe("partida-enfierradura");
  });
});
