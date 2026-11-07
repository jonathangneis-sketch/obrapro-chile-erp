/**
 * Trazabilidad normativa por especialidad.
 *
 * Declara, artículo por artículo, qué está contrastado con el texto oficial
 * que el proyecto tiene a la vista y qué sigue pendiente porque falta la
 * fuente. Regla de oro (CLAUDE.md): con pendientes, el resultado global es
 * «VERIFICAR»; nunca «CUMPLE». Nada de esto altera las constantes normativas.
 */

export type EspecialidadTrazable = "electrico" | "sanitario" | "gas";

export interface ArticuloCotejado {
  articulo: string;
  tema: string;
  /** documento donde se cotejó */
  fuente: string;
}

export interface ArticuloPendiente {
  articulo: string;
  tema: string;
  /** qué fuente o dato falta para cerrarlo */
  falta: string;
}

/**
 * Vigencia del texto contra el que se calcula, con la fecha en que se revisó
 * y lo que NO se pudo confirmar. No es una garantía de actualización: es el
 * registro honesto de la última revisión, para volver a cotejar en la fuente.
 */
export interface VigenciaNormativa {
  /** AAAA-MM-DD de la última revisión de vigencia. */
  verificadoEl: string;
  vigente: string;
  /** Lo que no se pudo confirmar o cambios en trámite. */
  sinConfirmar: string[];
  fuente: string;
}

export interface TrazabilidadNormativa {
  norma: string;
  vigencia: VigenciaNormativa;
  cotejados: ArticuloCotejado[];
  pendientes: ArticuloPendiente[];
}

export type EstadoTrazabilidad = "CONTRASTADO" | "VERIFICAR";

/** Con cualquier pendiente el estado es VERIFICAR; sin artículos cotejados tampoco se afirma nada. */
export function estadoTrazabilidad(t: TrazabilidadNormativa): EstadoTrazabilidad {
  return t.pendientes.length === 0 && t.cotejados.length > 0 ? "CONTRASTADO" : "VERIFICAR";
}

export const TRAZABILIDAD: Record<EspecialidadTrazable, TrazabilidadNormativa> = {
  electrico: {
    norma: "RIC — Decreto 8/2019 (pliegos N°01–19)",
    vigencia: {
      verificadoEl: "2026-10-29",
      vigente:
        "DS N°8/2019 y los 19 pliegos RIC, de aplicación obligatoria desde el 12-07-2021.",
      sinConfirmar: [
        "No se encontró una versión refundida nueva de los pliegos. La SEC inició el proceso de afinar los pliegos (Oficio Circular 136548, 08-09-2022) y el RIC N°15 tuvo consulta pública; no se confirmó el decreto o resolución que los modifique.",
      ],
      fuente: "sec.cl · Documentos complementarios de los pliegos RIC",
    },
    cotejados: [
      { articulo: "RIC N°18 §6.2", tema: "Contenido y numeración de la memoria explicativa", fuente: "Pliego RIC N°18" },
      { articulo: "RIC N°18 §6.2.5", tema: "Cubicación de materiales", fuente: "Pliego RIC N°18" },
      { articulo: "RIC N°18 §6.3.15", tema: "Diagrama unilineal del tablero", fuente: "Pliego RIC N°18" },
      { articulo: "RIC N°18 Anexo 18.4", tema: "Cuadro de cargas", fuente: "Pliego RIC N°18" },
      { articulo: "RIC N°10 y N°15", tema: "Caída de tensión acumulada por recorrido", fuente: "Pliegos RIC N°10 y N°15" },
    ],
    pendientes: [
      { articulo: "Resistividad del cobre", tema: "ρ del conductor (0,021 y 0,0225 Ω·mm²/m conviven en el código)", falta: "Valor y fuente única; hoy no está respaldado por un pliego" },
      { articulo: "RIC N°10 §5.2 d", tema: "Circuito de cocina de 10 A y tipo de cocina", falta: "El cuadro de cargas no asigna el tipo de cocina; lo declara el proyectista" },
      { articulo: "RIC N°10 Tabla 3.1", tema: "Aplicación a circuitos de enchufes", falta: "Confirmar con el pliego que la tabla rige para enchufes" },
    ],
  },
  sanitario: {
    norma: "RIDAA — DS MOP N°50",
    vigencia: {
      verificadoEl: "2026-10-29",
      vigente:
        "Reglamento de Instalaciones Domiciliarias de Agua Potable y Alcantarillado, DS MOP N°50 del 25-01-2002 (no confundir con el DS MOP N°50/2019 de servicios sanitarios rurales).",
      sinConfirmar: [
        "No se pudo leer un texto refundido oficial que confirme las modificaciones posteriores; se calcula con el texto cotejado en el repositorio.",
        "La NCh 2485.Of2000 se cotejó con el texto del INN (7-nov-2026); no se confirmó si existe una edición posterior.",
      ],
      fuente: "SISS · Marco regulatorio de instaladores; BCN Ley Chile",
    },
    cotejados: [
      { articulo: "Art. 52 b.b", tema: "QMP = 1,7391·QI^0,6891", fuente: "Texto RIDAA" },
      { articulo: "Art. 52 b.d", tema: "Gasto de diseño: mínimo justificado y máximo igual al instalado", fuente: "Texto RIDAA" },
      { articulo: "Art. 52 b.e", tema: "Cuadro de cálculo por tramos", fuente: "Texto RIDAA" },
      { articulo: "Art. 52 d.a", tema: "Velocidad máxima 2,5 m/s exterior y 2,0 m/s interior; 7 m.c.a. con medios mecánicos", fuente: "Texto RIDAA" },
      { articulo: "NCh 2485 §5.6.1 y §5.6.2", tema: "Presión mínima 4 m.c.a. en artefacto desde la red pública; con elevación mecánica 7 m.c.a. mínimo y 50 m.c.a. máximo", fuente: "NCh 2485.Of2000 (INN)" },
      { articulo: "Art. 52 f · NCh 2485 §4.1.1", tema: "Presión de diseño del prestador ≥ 14 m.c.a. tras la llave de paso del medidor", fuente: "Texto RIDAA y NCh 2485.Of2000" },
      { articulo: "Art. 52", tema: "Medidor 13/19/25/38 mm ↔ QMP 50/80/117/333 L/min", fuente: "Texto RIDAA" },
      { articulo: "Anexo 10-B", tema: "Factores de superficie, zonas I y II", fuente: "Texto RIDAA" },
    ],
    pendientes: [
      { articulo: "Art. 84 l · NCh 2485 §5.6", tema: "Presión máxima en artefactos desde la red pública", falta: "La NCh 2485 no fija cifra y el RIDAA la remite a la máxima aceptable por el artefacto; se avisa «verificar» sobre 50 m.c.a." },
      { articulo: "Art. 65", tema: "Notas (a) y (b) de la tabla de alcantarillado", falta: "Texto de las notas" },
    ],
  },
  gas: {
    norma: "DS N°66/2007 — Gas",
    vigencia: {
      verificadoEl: "2026-10-29",
      vigente:
        "DS N°66/2007 del Ministerio de Economía (Reglamento de instalaciones interiores y medidores de gas), publicado el 19-07-2007.",
      sinConfirmar: [
        "El Ministerio de Energía sometió a consulta pública una propuesta de modificación del DS 66; no se confirmó que esté publicada como decreto.",
        "Las tablas del anexo solo están en el Diario Oficial del 19-07-2007 (imagen) y no se han incorporado.",
      ],
      fuente: "BCN Ley Chile · SEC · Ministerio de Energía (consulta pública)",
    },
    cotejados: [
      { articulo: "DS 66", tema: "Pérdida de presión acumulada por recorrido (no suma de ramales en paralelo)", fuente: "Criterio de cálculo del motor" },
      { articulo: "DS 66", tema: "Métodos de cilindros GLP y esquema de equipos", fuente: "Texto DS 66 disponible en el proyecto" },
    ],
    pendientes: [
      { articulo: "Tablas V, VII, VIII, IX, XI", tema: "Límites y capacidades", falta: "Texto oficial del Diario Oficial del 19-07-2007" },
      { articulo: "Tablas XVI a XIX y fórmulas f.1, f.2, f.6, f.7", tema: "Dimensionamiento GLP", falta: "Texto oficial (Diario Oficial 19-07-2007, pp. 37-38)" },
      { articulo: "Esquema de equipos", tema: "Numerales del diagrama", falta: "Cotejo con el texto oficial" },
    ],
  },
};
