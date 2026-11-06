import { describe, it, expect } from "vitest";
import { extraerRadarPreciosInsumo } from "../radarPrecios";
import type { OrdenCompra } from "@/types/abastecimiento";

describe("extraerRadarPreciosInsumo", () => {
  const ocsEjemplo: OrdenCompra[] = [
    {
      id: "oc-1",
      organizationId: "org-test",
      proyectoId: "proy-1",
      proveedorId: "prov-1",
      proveedorNombre: "Ferretería Central",
      numero: "OC-2026-001",
      estado: "APROBADA",
      items: [
        {
          id: "item-1",
          recursoId: "rec-cemento",
          recursoCodigo: "MAT-CEM-01",
          descripcion: "Cemento Especial Polpaico 25kg",
          unidad: "saco",
          cantidad: 100,
          precioUnitario: 4500,
          descuento: 0,
          total: 450000,
        },
      ],
      subtotal: 450000,
      iva: 85500,
      total: 535500,
      moneda: "CLP",
      condicionesPago: "30 días",
      fechaEntregaEsperada: new Date("2026-05-10"),
      observaciones: "",
      aprobadoPor: "usr-1",
      creadoPor: "usr-1",
      creadoEn: new Date("2026-05-01"),
      actualizadoEn: new Date("2026-05-01"),
    },
    {
      id: "oc-2",
      organizationId: "org-test",
      proyectoId: "proy-2",
      proveedorId: "prov-2",
      proveedorNombre: "Distribuidora Sur",
      numero: "OC-2026-002",
      estado: "RECEPCIONADA",
      items: [
        {
          id: "item-2",
          recursoId: "rec-cemento",
          recursoCodigo: "MAT-CEM-01",
          descripcion: "Cemento Especial Polpaico 25kg",
          unidad: "saco",
          cantidad: 50,
          precioUnitario: 4700,
          descuento: 0,
          total: 235000,
        },
      ],
      subtotal: 235000,
      iva: 44650,
      total: 279650,
      moneda: "CLP",
      condicionesPago: "30 días",
      fechaEntregaEsperada: new Date("2026-06-10"),
      observaciones: "",
      aprobadoPor: "usr-1",
      creadoPor: "usr-1",
      creadoEn: new Date("2026-06-01"),
      actualizadoEn: new Date("2026-06-01"),
    },
    {
      id: "oc-3",
      organizationId: "org-test",
      proyectoId: "proy-1",
      proveedorId: "prov-3",
      proveedorNombre: "Materiales Santiago",
      numero: "OC-2026-003",
      estado: "BORRADOR", // no debe incluirse porque es borrador
      items: [
        {
          id: "item-3",
          recursoId: "rec-cemento",
          recursoCodigo: "MAT-CEM-01",
          descripcion: "Cemento Especial Polpaico 25kg",
          unidad: "saco",
          cantidad: 200,
          precioUnitario: 3900,
          descuento: 0,
          total: 780000,
        },
      ],
      subtotal: 780000,
      iva: 148200,
      total: 928200,
      moneda: "CLP",
      condicionesPago: "contado",
      fechaEntregaEsperada: null,
      observaciones: "",
      aprobadoPor: null,
      creadoPor: "usr-1",
      creadoEn: new Date("2026-07-01"),
      actualizadoEn: new Date("2026-07-01"),
    },
    {
      id: "oc-4",
      organizationId: "org-test",
      proyectoId: "proy-3",
      proveedorId: "prov-1",
      proveedorNombre: "Ferretería Central",
      numero: "OC-2026-004",
      estado: "ENVIADA",
      items: [
        {
          id: "item-4",
          recursoId: "rec-cemento",
          recursoCodigo: "MAT-CEM-01",
          descripcion: "Cemento Especial Polpaico 25kg",
          unidad: "saco",
          cantidad: 80,
          precioUnitario: 4900,
          descuento: 0,
          total: 392000,
        },
      ],
      subtotal: 392000,
      iva: 74480,
      total: 466480,
      moneda: "CLP",
      condicionesPago: "30 días",
      fechaEntregaEsperada: null,
      observaciones: "",
      aprobadoPor: "usr-1",
      creadoPor: "usr-1",
      creadoEn: new Date("2026-07-15"),
      actualizadoEn: new Date("2026-07-15"),
    },
  ];

  it("encuentra las compras reales ordenadas descendentemente por fecha y excluye borradores", () => {
    const radar = extraerRadarPreciosInsumo(
      { recursoId: "rec-cemento" },
      ocsEjemplo,
    );

    expect(radar).not.toBeNull();
    expect(radar?.ultimasCompras).toHaveLength(3);
    // Más reciente primero: oc-4 (15 jul), luego oc-2 (1 jun), luego oc-1 (1 may)
    expect(radar?.ultimasCompras[0].ocNumero).toBe("OC-2026-004");
    expect(radar?.ultimasCompras[0].precioUnitario).toBe(4900);

    expect(radar?.ultimasCompras[1].ocNumero).toBe("OC-2026-002");
    expect(radar?.ultimasCompras[1].precioUnitario).toBe(4700);

    expect(radar?.ultimasCompras[2].ocNumero).toBe("OC-2026-001");
    expect(radar?.ultimasCompras[2].precioUnitario).toBe(4500);

    expect(radar?.precioMinHistorico).toBe(4500);
    expect(radar?.precioMaxHistorico).toBe(4900);
    expect(radar?.precioPromedioHistorico).toBe(4700);
  });

  it("coincide por código de recurso si recursoId no coincide", () => {
    const radar = extraerRadarPreciosInsumo(
      { recursoCodigo: "MAT-CEM-01" },
      ocsEjemplo,
    );
    expect(radar).not.toBeNull();
    expect(radar?.ultimasCompras.length).toBe(3);
  });

  it("coincide por texto de descripción con normalización de mayúsculas", () => {
    const radar = extraerRadarPreciosInsumo(
      { descripcion: "cemento especial" },
      ocsEjemplo,
    );
    expect(radar).not.toBeNull();
    expect(radar?.ultimasCompras.length).toBe(3);
  });

  it("retorna null si ningún ítem coincide", () => {
    const radar = extraerRadarPreciosInsumo(
      { recursoId: "rec-no-existe" },
      ocsEjemplo,
    );
    expect(radar).toBeNull();
  });
});
