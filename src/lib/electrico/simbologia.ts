/**
 * Tabla de simbología del esquema unilineal — RIC N°18 6.3.9.
 *
 * Lista los símbolos que el diagrama de ObraPro realmente dibuja. Es la
 * simbología PROPIA de este diagrama: el proyectista debe contrastarla con la
 * simbología oficial de RIC N°18 6.3.9 antes de presentar el proyecto (no se
 * afirma que coincida símbolo a símbolo). Función pura: solo devuelve los
 * símbolos presentes en la entrada, para que la tabla no describa lo que el
 * dibujo no muestra.
 */

import type { EntradaUnilineal } from "@/lib/electrico/unilineal";

export const FUENTE_SIMBOLOGIA = "RIC N°18 6.3.9";

export const NOTA_SIMBOLOGIA =
  "Simbología propia de este diagrama. Contrastarla con la simbología oficial de RIC N°18 6.3.9 antes de presentar el proyecto.";

export interface SimboloUnilineal {
  id: string;
  /** Cómo se ve en el diagrama (texto, para la tabla). */
  representacion: string;
  significado: string;
}

const TODOS: Record<string, SimboloUnilineal> = {
  empalme: {
    id: "empalme",
    representacion: "Rectángulo «Empalme»",
    significado: "Punto de conexión con la red de la distribuidora.",
  },
  medidor: {
    id: "medidor",
    representacion: "Círculo «kWh»",
    significado: "Medidor de energía.",
  },
  alimentador: {
    id: "alimentador",
    representacion: "Línea vertical con rótulo",
    significado: "Alimentador: sección en mm² y largo en m.",
  },
  general: {
    id: "general",
    representacion: "Rectángulo «General n×A»",
    significado: "Protección general del tablero (corte omnipolar); a su lado, marca, modelo, curva e Icu declarados.",
  },
  barra: {
    id: "barra",
    representacion: "Línea horizontal gruesa",
    significado: "Barra de distribución del tablero.",
  },
  diferencial: {
    id: "diferencial",
    representacion: "Rectángulo «n×A mA»",
    significado: "Protección diferencial: corriente nominal y sensibilidad.",
  },
  disyuntor: {
    id: "disyuntor",
    representacion: "Rectángulo «n×A»",
    significado: "Disyuntor del circuito: polos y corriente nominal.",
  },
  circuito: {
    id: "circuito",
    representacion: "Círculo numerado",
    significado:
      "Circuito: sección de fase + PE, canalización, largo, potencia, y marca, curva e Icu del disyuntor.",
  },
  tierra: {
    id: "tierra",
    representacion: "Texto «Tierra»",
    significado: "Esquema de conexión a tierra y resistencia del sistema de puesta a tierra.",
  },
};

/** Símbolos que aparecen en el diagrama de esta entrada, en orden de lectura. */
export function simbologiaUsada(e: EntradaUnilineal): SimboloUnilineal[] {
  const ids = ["empalme", "medidor", "alimentador", "general", "barra"];
  if (e.diferenciales.some((d) => d.circuitos.length > 0)) ids.push("diferencial");
  if (e.circuitos.length > 0) ids.push("disyuntor", "circuito");
  ids.push("tierra");
  return ids.map((id) => TODOS[id]);
}
