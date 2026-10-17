import { describe, it, expect } from "vitest";
import {
  parsearPresupuestoBc3,
  parsearBc3,
  normalizarCodigoBc3,
  inferirTipoRecurso,
} from "../bc3Engine";

describe("ObraPro BC3 Engine — FIEBDC-3 Parser", () => {
  it("normaliza códigos FIEBDC con terminadores ##", () => {
    expect(normalizarCodigoBc3("CAP01##")).toBe("CAP01");
    expect(normalizarCodigoBc3("PAR-100####")).toBe("PAR-100");
    expect(normalizarCodigoBc3("  REC_01##  ")).toBe("REC_01");
  });

  it("infiere tipos de recurso FIEBDC-3 correctamente", () => {
    expect(inferirTipoRecurso(1, "hh")).toBe("mano_de_obra");
    expect(inferirTipoRecurso(2, "hm")).toBe("maquinaria");
    expect(inferirTipoRecurso(3, "m3")).toBe("material");
    expect(inferirTipoRecurso(4, "gl")).toBe("subcontrato");
    expect(inferirTipoRecurso(undefined, "jornal")).toBe("mano_de_obra");
  });

  it("parsea un presupuesto FIEBDC-3 completo con jerarquía, APUs y mediciones", () => {
    const fixtureBc3 = `
~V|ObraPro Test Export|FIEBDC-3/2020|20261017|
~C|OBRA_PRUEBA##||Edificio Las Condes 2026|0|20261017|0|
~C|CAP01##||OBRAS PRELIMINARES|0|20261017|0|
~C|PART01##|m2|Instalación de faenas y cierros|15000|20261017|0|
~C|MO_JORNAL##|hh|Jornal de Obra|5000|20261017|1|
~C|MAT_MADERA##|m2|Madera pino 1x4|2500|20261017|3|
~D|OBRA_PRUEBA##|CAP01##\\1\\1|
~D|CAP01##|PART01##\\1\\150|
~D|PART01##|MO_JORNAL##\\1\\1.5|MAT_MADERA##\\1\\2.2|
~T|PART01##|Suministro e instalación de cierro provisorio perimetral h=2.0m según EETT.|
~M|PART01##|1\\Frente calle principal\\1\\50\\1\\1\\50\\|1\\Costado norte\\1\\100\\1\\1\\100\\|
`.trim();

    const parsed = parsearPresupuestoBc3(fixtureBc3);

    expect(parsed.versionFiebdc).toBe("FIEBDC-3/2020");
    expect(parsed.tituloProyecto).toBe("Edificio Las Condes 2026");
    expect(parsed.capitulos.length).toBe(1);

    const cap = parsed.capitulos[0];
    expect(cap.codigo).toBe("CAP01");
    expect(cap.esCapitulo).toBe(true);
    expect(cap.hijos?.length).toBe(1);

    const partida = cap.hijos![0];
    expect(partida.codigo).toBe("PART01");
    expect(partida.unidad).toBe("m2");
    expect(partida.cantidad).toBe(150);
    expect(partida.textoDetalle).toContain("Suministro e instalación");

    // Verificar cálculo de APU descompuesto
    // MO: 5000 * 1.5 = 7500
    // MAT: 2500 * 2.2 = 5500
    // Total PU: 13000
    expect(partida.precioUnitario).toBe(13000);
    expect(partida.total).toBe(13000 * 150);
    expect(partida.apu?.length).toBe(2);

    const recMo = partida.apu?.find((r) => r.codigo === "MO_JORNAL");
    expect(recMo?.tipo).toBe("mano_de_obra");
    expect(recMo?.rendimiento).toBe(1.5);
    expect(recMo?.precioUnitario).toBe(5000);

    // Verificar mediciones
    expect(partida.mediciones?.length).toBe(2);
    expect(partida.mediciones![0].comentario).toBe("Frente calle principal");
    expect(partida.mediciones![0].subtotal).toBe(50);
    expect(partida.mediciones![1].subtotal).toBe(100);

    // Totales globales agregados
    expect(parsed.totalNeto).toBe(13000 * 150);
    expect(parsed.estadisticas.desgloseMontos.manoDeObra).toBe(7500 * 150);
    expect(parsed.estadisticas.desgloseMontos.materiales).toBe(5500 * 150);
  });

  it("parsea partidas simples sin descompuesto APU", () => {
    const rawSimple = `
~V|Software ObraPro|FIEBDC-3/2020|20261017|
~C|PROYECTO##||Ampliación Bodega Central|0|20261017|0|
~C|P01##|ud|Flete y acarreo menor|45000|20261017|4|
~D|PROYECTO##|P01##\\1\\2|
`.trim();

    const resultado = parsearBc3(rawSimple);
    expect(resultado.tituloProyecto).toBe("Ampliación Bodega Central");
    expect(resultado.capitulos.length).toBe(1);
    expect(resultado.capitulos[0].codigo).toBe("P01");
    expect(resultado.capitulos[0].precioUnitario).toBe(45000);
    expect(resultado.capitulos[0].cantidad).toBe(2);
    expect(resultado.capitulos[0].total).toBe(90000);
    expect(resultado.totalNeto).toBe(90000);
  });
});
