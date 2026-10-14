import { describe, expect, it } from "vitest";
import { actaVacia } from "../acta";
import { esCorreoValido, redactarCorreoSeguimiento } from "../correo";
import type { Acta, Reunion } from "../tipos";

const reunion: Pick<Reunion, "titulo" | "fecha" | "tipo" | "asistentes" | "ppc"> = {
  titulo: "Coordinación semanal",
  fecha: "2026-10-14",
  tipo: "coordinacion_semanal",
  asistentes: [
    { nombre: "Pedro", email: "Pedro@Obra.cl", presente: true },
    { nombre: "Lucía", email: "lucia@obra.cl", presente: false },
    { nombre: "Pedro bis", email: "pedro@obra.cl", presente: true },
    { nombre: "Sin correo", presente: true },
    { nombre: "Roto", email: "no-es-correo", presente: true },
  ],
  ppc: null,
};

const acta: Acta = {
  ...actaVacia(),
  acuerdos: [{ id: "ac1", descripcion: "Adelantar el hormigonado al martes", cita: null }],
  compromisos: [
    { id: "c1", descripcion: "Entregar planos", responsable: "Lucía Vera", plazoTexto: "el viernes", fechaCompromiso: "2026-10-16", cita: null },
    { id: "c2", descripcion: "Confirmar ITO", responsable: "Sin asignar", plazoTexto: "la próxima semana", fechaCompromiso: null, cita: null },
    { id: "c3", descripcion: "Limpiar bodega", responsable: "Beto", plazoTexto: null, fechaCompromiso: null, cita: null },
  ],
  riesgos: [{ id: "r1", descripcion: "Lluvia el martes", severidad: "alta", cita: null }],
};

describe("redactarCorreoSeguimiento", () => {
  const b = redactarCorreoSeguimiento({ reunion, acta, obraNombre: "Edificio Alameda", autorNombre: "Jonathan" });

  it("arma asunto y cuerpo desde el acta, con fechas en formato chileno", () => {
    expect(b.asunto).toBe("Seguimiento: Coordinación semanal del 14-10-2026 — Edificio Alameda");
    expect(b.cuerpo).toContain("ACUERDOS\n1. Adelantar el hormigonado al martes");
    expect(b.cuerpo).toContain("- Entregar planos — Responsable: Lucía Vera — plazo 16-10-2026.");
    expect(b.cuerpo).toContain("plazo indicado: «la próxima semana»");
    expect(b.cuerpo).toContain("sin plazo definido");
    expect(b.cuerpo).toContain("(alta) Lluvia el martes");
    expect(b.cuerpo.trim().endsWith("Jonathan")).toBe(true);
  });

  it("sugiere solo asistentes presentes con correo válido, sin duplicados", () => {
    expect(b.destinatariosSugeridos).toEqual(["pedro@obra.cl"]);
  });

  it("incluye el PPC confirmado y sus principales causas", () => {
    const con = redactarCorreoSeguimiento({
      reunion: {
        ...reunion,
        ppc: {
          semana: { inicio: "2026-10-05", fin: "2026-10-11" },
          planificadas: 8,
          cumplidas: 5,
          ppc: 62.5,
          tarjetas: [],
          causas: [],
          pareto: [{ causa: "materiales", cantidad: 2, porcentaje: 100, acumulado: 100 }],
          confirmadoPor: "u",
          confirmadoEn: "2026-10-14T10:00:00.000Z",
        },
      },
      acta,
    });
    expect(con.cuerpo).toContain("PPC de la semana del 05-10-2026 al 11-10-2026: 62,5 % (5 de 8 actividades). Principales causas de incumplimiento: Materiales (2).");
  });

  it("un acta vacía lo dice en vez de enviar un correo en blanco", () => {
    const v = redactarCorreoSeguimiento({ reunion, acta: actaVacia() });
    expect(v.cuerpo).toContain("El acta no registra acuerdos, compromisos ni riesgos.");
  });
});

describe("esCorreoValido", () => {
  it.each([
    ["a@b.cl", true],
    ["nombre.apellido@empresa.com", true],
    ["sin-arroba", false],
    ["a@b", false],
    ["a b@c.cl", false],
    ['a"@c.cl', false],
    ["a@c.cl,otro@c.cl", false],
    ["<a@c.cl>", false],
  ])("%s → %s", (v, esperado) => {
    expect(esCorreoValido(v)).toBe(esperado);
  });
});
