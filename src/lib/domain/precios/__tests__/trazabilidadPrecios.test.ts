import { describe, expect, it } from "vitest";
import {
  calcularPresupuestoVigente,
  calcularTotalConAdicionales,
  validarAdicional,
  validarCambioPrecio,
  type AdicionalObra,
  type HistorialPrecioItem,
  type PartidaPresupuestoBase,
} from "../trazabilidadPrecios";

describe("Trazabilidad de Precios Unitarios y Adicionales (Dominio Puro)", () => {
  const partidasBase: PartidaPresupuestoBase[] = [
    {
      id: "part-1",
      codigo: "1.1",
      descripcion: "Hormigón H25 fundaciones",
      cantidad: 10,
      precioUnitario: 85000,
      unidad: "m3",
    },
    {
      id: "part-2",
      codigo: "1.2",
      descripcion: "Enfierradura A63-42H",
      cantidad: 100,
      precioUnitario: 1200,
      unidad: "kg",
    },
    {
      id: "part-3",
      codigo: "2.1",
      descripcion: "Moldaje placa fenólica",
      cantidad: 50,
      precioUnitario: 15000,
      unidad: "m2",
    },
  ];

  describe("validarCambioPrecio", () => {
    it("acepta un cambio válido con motivo documentado", () => {
      const res = validarCambioPrecio({
        partidaId: "part-1",
        precioAnterior: 85000,
        precioNuevo: 92000,
        fecha: "2026-10-15T10:00:00.000Z",
        usuarioId: "user-123",
        motivo: "Alza de flete de planta Polpaico según adenda proveedora",
        respaldoUrl: "https://storage.obrapro.cl/respaldos/alza_polpaico.pdf",
      });
      expect(res.valido).toBe(true);
      expect(res.error).toBeUndefined();
    });

    it("rechaza si el motivo es muy corto o vacío", () => {
      const res = validarCambioPrecio({
        partidaId: "part-1",
        precioAnterior: 85000,
        precioNuevo: 92000,
        fecha: "2026-10-15T10:00:00.000Z",
        usuarioId: "user-123",
        motivo: "alza",
      });
      expect(res.valido).toBe(false);
      expect(res.error).toContain("al menos 5 caracteres");
    });

    it("rechaza si el precio nuevo es igual al anterior", () => {
      const res = validarCambioPrecio({
        partidaId: "part-1",
        precioAnterior: 85000,
        precioNuevo: 85000,
        fecha: "2026-10-15T10:00:00.000Z",
        usuarioId: "user-123",
        motivo: "Corrección que no cambia valor",
      });
      expect(res.valido).toBe(false);
      expect(res.error).toContain("distinto");
    });

    it("rechaza si el precio nuevo es negativo", () => {
      const res = validarCambioPrecio({
        partidaId: "part-1",
        precioAnterior: 85000,
        precioNuevo: -500,
        fecha: "2026-10-15T10:00:00.000Z",
        usuarioId: "user-123",
        motivo: "Descuento erróneo en negativo",
      });
      expect(res.valido).toBe(false);
      expect(res.error).toContain("mayor o igual a cero");
    });
  });

  describe("validarAdicional", () => {
    it("acepta un adicional válido solicitado", () => {
      const res = validarAdicional({
        numero: 1,
        descripcion: "Ampliación de losa sala de bombas según RDI 04",
        montoNeto: 4500000,
        fechaPactada: "2026-10-20",
        estado: "solicitado",
      });
      expect(res.valido).toBe(true);
    });

    it("rechaza monto negativo o cero", () => {
      const res = validarAdicional({
        numero: 1,
        descripcion: "Ampliación losa",
        montoNeto: 0,
        fechaPactada: "2026-10-20",
        estado: "solicitado",
      });
      expect(res.valido).toBe(false);
      expect(res.error).toContain("mayor a cero");
    });

    it("rechaza número no positivo", () => {
      const res = validarAdicional({
        numero: 0,
        descripcion: "Ampliación losa",
        montoNeto: 1000000,
        fechaPactada: "2026-10-20",
        estado: "solicitado",
      });
      expect(res.valido).toBe(false);
      expect(res.error).toContain("entero positivo");
    });
  });

  describe("calcularPresupuestoVigente", () => {
    it("si no hay historial, devuelve el presupuesto base idéntico", () => {
      const res = calcularPresupuestoVigente(partidasBase, []);
      // 10*85000 = 850.000 + 100*1200 = 120.000 + 50*15000 = 750.000 = 1.720.000
      expect(res.totalVigente).toBe(1720000);
      expect(res.partidasModificadas).toBe(0);
      expect(res.partidas[0].precioUnitario).toBe(85000);
      expect(res.partidas[0].precioModificado).toBe(false);
    });

    it("aplica cambios en el orden cronológico correcto y prevalece el más reciente", () => {
      const historial: HistorialPrecioItem[] = [
        {
          id: "h2",
          partidaId: "part-1",
          precioAnterior: 90000,
          precioNuevo: 95000,
          fecha: "2026-10-20T12:00:00Z",
          usuarioId: "user-1",
          motivo: "Segundo reajuste por IPC",
        },
        {
          id: "h1",
          partidaId: "part-1",
          precioAnterior: 85000,
          precioNuevo: 90000,
          fecha: "2026-10-10T12:00:00Z",
          usuarioId: "user-1",
          motivo: "Primer reajuste por combustible",
        },
        {
          id: "h3",
          partidaId: "part-2",
          precioAnterior: 1200,
          precioNuevo: 1350,
          fecha: "2026-10-15T12:00:00Z",
          usuarioId: "user-2",
          motivo: "Cotización actualizada CAP Acero",
        },
      ];

      const res = calcularPresupuestoVigente(partidasBase, historial);
      // part-1: 10 * 95000 = 950.000
      // part-2: 100 * 1350 = 135.000
      // part-3: 50 * 15000 = 750.000
      // Total = 950.000 + 135.000 + 750.000 = 1.835.000
      expect(res.totalVigente).toBe(1835000);
      expect(res.partidasModificadas).toBe(2);

      const p1 = res.partidas.find((p) => p.id === "part-1")!;
      expect(p1.precioUnitario).toBe(95000);
      expect(p1.totalPartida).toBe(950000);
      expect(p1.precioModificado).toBe(true);

      const p3 = res.partidas.find((p) => p.id === "part-3")!;
      expect(p3.precioUnitario).toBe(15000);
      expect(p3.totalPartida).toBe(750000);
      expect(p3.precioModificado).toBe(false);
    });
  });

  describe("calcularTotalConAdicionales", () => {
    const adicionales: AdicionalObra[] = [
      {
        id: "ad-1",
        numero: 1,
        descripcion: "Instalación de grupo electrógeno de respaldo",
        montoNeto: 12500000,
        fechaPactada: "2026-09-01",
        estado: "aprobado",
        aprobadoPor: "user-director",
      },
      {
        id: "ad-2",
        numero: 2,
        descripcion: "Cierre perimetral reforzado",
        montoNeto: 3200000,
        fechaPactada: "2026-09-15",
        estado: "solicitado",
      },
      {
        id: "ad-3",
        numero: 3,
        descripcion: "Pintura epóxica en estacionamientos",
        montoNeto: 4800000,
        fechaPactada: "2026-09-20",
        estado: "rechazado",
      },
      {
        id: "ad-4",
        numero: 4,
        descripcion: "Canalizaciones adicionales para corrientes débiles",
        montoNeto: 2500000,
        fechaPactada: "2026-10-01",
        estado: "aprobado",
        aprobadoPor: "user-admin",
      },
    ];

    it("suma únicamente los adicionales en estado aprobado", () => {
      const totalPresupuesto = 100000000;
      const res = calcularTotalConAdicionales(totalPresupuesto, adicionales);

      expect(res.totalBaseVigente).toBe(100000000);
      // ad-1 (12.500.000) + ad-4 (2.500.000) = 15.000.000
      expect(res.totalAdicionalesAprobados).toBe(15000000);
      expect(res.totalFinalConAdicionales).toBe(115000000);
      expect(res.adicionalesAprobadosCount).toBe(2);
      expect(res.adicionalesPendientesCount).toBe(1);
      expect(res.adicionalesRechazadosCount).toBe(1);
    });

    it("si no hay adicionales aprobados, el total final es igual al presupuesto base", () => {
      const soloPendientes = adicionales.filter((a) => a.estado !== "aprobado");
      const res = calcularTotalConAdicionales(50000000, soloPendientes);

      expect(res.totalAdicionalesAprobados).toBe(0);
      expect(res.totalFinalConAdicionales).toBe(50000000);
      expect(res.adicionalesAprobadosCount).toBe(0);
      expect(res.adicionalesPendientesCount).toBe(1);
      expect(res.adicionalesRechazadosCount).toBe(1);
    });
  });
});

