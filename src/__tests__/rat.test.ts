/**
 * RAT — Registro de Actividades de Tratamiento (Ley 21.719).
 *
 * Estos tests fijan dos cosas que no pueden regresionar:
 *
 *  1. **Que el documento no invente.** Si la empresa no declaró su RUT o su
 *     DPO, el campo aparece en `faltantes`; no se rellena con un texto
 *     plausible. Un RAT presentado ante la Agencia es una declaración formal.
 *  2. **Que los datos de salud se declaren como sensibles.** La ficha de
 *     prevención guarda exámenes médicos y alergias; estaba marcada como no
 *     sensible y eso subdeclaraba justo la categoría con más protección.
 */

import { describe, expect, it } from "vitest";
import {
  construirRegistroActividades,
  detectarFaltantes,
  nombreArchivoRat,
  ratACSV,
  ratComoTexto,
  type ResponsableRat,
} from "@/lib/domain/legal/rat";
import { ORDEN_CATEGORIAS } from "@/lib/domain/legal/derechosArcop";

const RESPONSABLE: ResponsableRat = {
  nombre: "Constructora Los Andes SpA",
  rut: "76.543.210-9",
  domicilio: "Av. Providencia 1234, Santiago",
  emailContacto: "datos@losandes.cl",
  dpoNombre: "María Soto",
  dpoEmail: "dpo@losandes.cl",
};

const FECHA = new Date("2026-10-19T12:00:00.000Z");

function construir(responsable: ResponsableRat = RESPONSABLE) {
  return construirRegistroActividades({ responsable, generadoEn: FECHA });
}

describe("construirRegistroActividades", () => {
  it("genera una actividad por cada categoría del catálogo, en orden", () => {
    const rat = construir();
    expect(rat.actividades).toHaveLength(ORDEN_CATEGORIAS.length);
    expect(rat.actividades.map((a) => a.categoria)).toEqual(ORDEN_CATEGORIAS);
    expect(rat.actividades.map((a) => a.numero)).toEqual(
      ORDEN_CATEGORIAS.map((_, i) => i + 1),
    );
  });

  it("ninguna actividad queda con campos vacíos", () => {
    for (const a of construir().actividades) {
      expect(a.actividad.trim().length).toBeGreaterThan(5);
      expect(a.finalidad.trim().length).toBeGreaterThan(10);
      expect(a.baseLicitud.trim().length).toBeGreaterThan(5);
      expect(a.fundamentoLegal.trim().length).toBeGreaterThan(3);
      expect(a.datos.trim().length).toBeGreaterThan(10);
      expect(a.conservacion.trim().length).toBeGreaterThan(5);
      expect(a.medidasSeguridad.length).toBeGreaterThan(0);
      expect(a.transferenciaInternacional.trim().length).toBeGreaterThan(10);
    }
  });

  it("declara los datos de salud de prevención como sensibles", () => {
    // Regresión: estaba en `false` aunque `examenMedico` guarda `resultado` y
    // `urlDocumento`, y la ficha guarda `alergiasEnfermedades`.
    const prevencion = construir().actividades.find(
      (a) => a.categoria === "prevencion",
    );
    expect(prevencion?.datosSensibles).toBe(true);
    expect(prevencion?.datos).toMatch(/exámenes médicos/i);
  });

  it("declara fines específicos, no 'gestión'", () => {
    for (const a of construir().actividades) {
      expect(a.finalidad.toLowerCase()).not.toBe("gestión");
      expect(a.finalidad.length).toBeGreaterThan(30);
    }
  });

  it("es determinista para la misma fecha", () => {
    expect(construir()).toEqual(construir());
  });

  it("incluye la advertencia de que no es asesoría jurídica", () => {
    expect(construir().advertencia).toMatch(
      /no constituyen asesoría jurídica/i,
    );
    expect(construir().advertencia).toMatch(/Agencia de Protección de Datos/i);
  });

  it("declara a ObraPro como encargado y sus subencargados", () => {
    const rat = construir();
    expect(rat.encargado.nombre).toBe("ObraPro Chile");
    expect(rat.encargado.rol).toMatch(/encargado/i);
    expect(rat.encargado.subencargados.join(" ")).toMatch(/Firebase/);
  });
});

describe("detectarFaltantes — el RAT declara lo que no sabe", () => {
  it("no reporta faltantes cuando todo está declarado", () => {
    expect(detectarFaltantes(RESPONSABLE)).toEqual([]);
  });

  it("exige RUT y domicilio de la empresa", () => {
    const faltantes = detectarFaltantes({
      nombre: "X",
      rut: "",
      domicilio: "",
    });
    expect(faltantes.join(" ")).toMatch(/RUT/i);
    expect(faltantes.join(" ")).toMatch(/Domicilio/i);
  });

  it("exige DPO: la ley lo obliga", () => {
    const faltantes = detectarFaltantes({
      ...RESPONSABLE,
      dpoNombre: "",
      dpoEmail: "",
    });
    expect(faltantes.join(" ")).toMatch(/Delegado de Protección de Datos/i);
  });

  it("exige nombre y correo del DPO, no solo uno de los dos", () => {
    const sinCorreo = detectarFaltantes({ ...RESPONSABLE, dpoEmail: "" });
    expect(sinCorreo.join(" ")).toMatch(/DPO|Delegado/i);
  });

  it("nunca inventa un valor: deja el campo vacío y lo lista", () => {
    const rat = construir({ nombre: "", rut: "" });
    expect(rat.responsable.rut).toBe("");
    expect(rat.faltantes.length).toBeGreaterThan(0);
  });
});

describe("ratACSV", () => {
  it("parte con BOM UTF-8 para que Excel no rompa los acentos", () => {
    const csv = ratACSV(construir());
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("Plazo de conservación");
  });

  it("usa punto y coma como separador (Excel en español)", () => {
    const csv = ratACSV(construir());
    const primeraFila = csv.replace(/^\uFEFF/, "").split("\n")[0];
    expect(primeraFila.split(";").length).toBeGreaterThan(10);
  });

  it("escapa comillas dobles dentro de una celda", () => {
    const rat = construir({
      ...RESPONSABLE,
      nombre: 'Constructora "El Roble" SpA',
    });
    const csv = ratACSV(rat);
    expect(csv).toContain('""El Roble""');
  });

  it("incluye una fila por actividad y los pendientes al final", () => {
    const rat = construir({ ...RESPONSABLE, dpoNombre: "" });
    const csv = ratACSV(rat);
    const filas = csv.trim().split("\n");
    // cabecera + 8 actividades + bloque de pie
    expect(filas.length).toBeGreaterThan(ORDEN_CATEGORIAS.length + 1);
    expect(csv).toContain("Campos pendientes");
    expect(csv).toContain("Delegado de Protección de Datos");
    expect(csv).toContain("Advertencia");
  });

  it("marca explícitamente las actividades con datos sensibles", () => {
    const csv = ratACSV(construir());
    expect(csv).toContain("Sí");
    // Previsión y prevención son las dos sensibles.
    const filasSensibles = csv
      .split("\n")
      .filter((l) => l.includes('"Sí"') && l.includes('"'));
    expect(filasSensibles.length).toBeGreaterThanOrEqual(2);
  });

  it("no deja celdas sin entrecomillar cuando contienen separadores", () => {
    // Las listas llevan ` | ` pero el texto también puede llevar `;`.
    const csv = ratACSV(construir());
    for (const fila of csv
      .replace(/^\uFEFF/, "")
      .trim()
      .split("\n")) {
      if (fila === "") continue;
      expect(fila.startsWith('"')).toBe(true);
    }
  });
});

describe("ratComoTexto", () => {
  it("incluye todos los bloques exigibles", () => {
    const texto = ratComoTexto(construir());
    expect(texto).toMatch(/RESPONSABLE DEL TRATAMIENTO/);
    expect(texto).toMatch(/ENCARGADO/);
    expect(texto).toMatch(/ACTIVIDADES/);
    expect(texto).toMatch(/CAMPOS PENDIENTES/);
    expect(texto).toMatch(/ADVERTENCIA/);
  });

  it("cuando no falta nada, lo dice explícitamente", () => {
    expect(ratComoTexto(construir())).toMatch(/Ninguno\./);
  });

  it("cuando falta el DPO, aparece en pendientes", () => {
    const texto = ratComoTexto(construir({ ...RESPONSABLE, dpoNombre: "" }));
    expect(texto).toMatch(/Delegado de Protección de Datos/);
  });
});

describe("nombreArchivoRat", () => {
  it("quita tildes, espacios y caracteres inválidos para Windows", () => {
    const nombre = nombreArchivoRat(
      construir({ ...RESPONSABLE, nombre: "Constructora Ñuble & Cía. SpA" }),
    );
    expect(nombre).toBe("rat-constructora-nuble-cia-spa-2026-10-19.csv");
  });

  it("no queda vacío si la organización no tiene nombre", () => {
    const nombre = nombreArchivoRat(construir({ nombre: "", rut: "" }));
    expect(nombre).toMatch(/^rat-organizacion-\d{4}-\d{2}-\d{2}\.csv$/);
  });
});
