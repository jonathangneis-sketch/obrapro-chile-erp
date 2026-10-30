/**
 * Arranque del flujo estructural: mismo método que Eléctrico, Gas y Sanitario.
 *
 * Reglas:
 *  - Nunca pisa lo que el usuario ya escribió.
 *  - Lo que viene de la plantilla (sistema, categoría) o de los datos del
 *    proyecto (pisos) no es estimación: son elecciones o datos del usuario.
 *  - El «caso de ejemplo» es el edificio de la prueba del motor (muros de
 *    hormigón, 5 pisos, Z2, Vs30 400 m/s, W 3.500 kN). Es ESTIMATIVO: queda
 *    marcado en `propuestos` hasta que el profesional lo confirme o lo edite.
 *    La zona del ejemplo se propone pero NO se confirma sola.
 *  - Zona, Vs30 y peso sísmico no se infieren de ningún dato del proyecto.
 */

import {
  numeroPositivo,
  plantillaEstructuralPorId,
  type CampoSismico,
  type EstadoFlujoEstructural,
} from "@/lib/estructural/flujo";
import type { DatosProyectoIng } from "@/lib/ingenieria/datosProyecto";

export const CASO_EJEMPLO_ESTRUCTURAL = {
  zona: "Z2",
  vs30: "400",
  pisos: "5",
  pesoW: "3500",
} as const;

export interface ResultadoArranque {
  cambios: Partial<EstadoFlujoEstructural>;
  /** Campos que se rellenaron (para el aviso al usuario). */
  rellenados: string[];
}

/** Rellena solo lo vacío con lo que sí se sabe: plantilla y pisos de la ficha. */
export function completarFaltantesEstructural(
  estado: EstadoFlujoEstructural,
  datos: Pick<DatosProyectoIng, "pisos">,
): ResultadoArranque {
  const cambios: Partial<EstadoFlujoEstructural> = {};
  const rellenados: string[] = [];
  const plantilla = plantillaEstructuralPorId(estado.flujo.plantilla);

  if (!estado.sistema && plantilla) {
    cambios.sistema = plantilla.sistema;
    rellenados.push("sistema estructural");
  }
  if (!estado.categoria && plantilla) {
    cambios.categoria = plantilla.categoria;
    rellenados.push("categoría de ocupación");
  }
  if (
    numeroPositivo(estado.pisos) === null &&
    datos.pisos !== null &&
    datos.pisos > 0
  ) {
    cambios.pisos = String(datos.pisos);
    rellenados.push("pisos (de los datos del proyecto)");
  }
  return { cambios, rellenados };
}

/**
 * Carga el caso de ejemplo solo en los campos vacíos. Los campos cargados
 * quedan en `propuestos`; la zona queda sin confirmar.
 */
export function cargarCasoEjemploEstructural(
  estado: EstadoFlujoEstructural,
): ResultadoArranque {
  const cambios: Partial<EstadoFlujoEstructural> = {};
  const rellenados: string[] = [];
  const propuestos: CampoSismico[] = [...estado.propuestos];
  const marcar = (c: CampoSismico) => {
    if (!propuestos.includes(c)) propuestos.push(c);
  };

  if (!estado.zona) {
    cambios.zona = CASO_EJEMPLO_ESTRUCTURAL.zona;
    cambios.zonaConfirmada = false;
    marcar("zona");
    rellenados.push("zona");
  }
  if (numeroPositivo(estado.vs30) === null) {
    cambios.vs30 = CASO_EJEMPLO_ESTRUCTURAL.vs30;
    marcar("vs30");
    rellenados.push("Vs30");
  }
  if (numeroPositivo(estado.pisos) === null) {
    cambios.pisos = CASO_EJEMPLO_ESTRUCTURAL.pisos;
    marcar("pisos");
    rellenados.push("pisos");
  }
  if (numeroPositivo(estado.pesoW) === null) {
    cambios.pesoW = CASO_EJEMPLO_ESTRUCTURAL.pesoW;
    marcar("pesoW");
    rellenados.push("peso sísmico");
  }
  if (rellenados.length > 0) {
    cambios.propuestos = propuestos;
    // Un ejemplo nuevo invalida un cálculo anterior.
    cambios.calculado = false;
    cambios.revisado = false;
  }
  return { cambios, rellenados };
}

/**
 * Cambia un campo sísmico: quita la marca de propuesto de ese campo y
 * invalida el cálculo y la revisión previos.
 */
export function editarCampoSismico(
  estado: EstadoFlujoEstructural,
  cambios: Partial<
    Pick<
      EstadoFlujoEstructural,
      "zona" | "zonaConfirmada" | "vs30" | "pisos" | "pesoW" | "sistema" | "categoria"
    >
  >,
): Partial<EstadoFlujoEstructural> {
  const tocados = (Object.keys(cambios) as (keyof typeof cambios)[]).filter(
    (k) => cambios[k] !== estado[k],
  );
  if (tocados.length === 0) return {};
  // Confirmar la zona equivale a revisar el valor de zona propuesto.
  const confirmaZona = tocados.includes("zonaConfirmada") && cambios.zonaConfirmada === true;
  const propuestos = estado.propuestos.filter(
    (c) =>
      !tocados.includes(c as keyof typeof cambios) &&
      !(c === "zona" && confirmaZona),
  );
  return {
    ...cambios,
    propuestos,
    calculado: false,
    revisado: false,
  };
}

/** El profesional confirma todo lo propuesto sin cambiarlo. */
export function confirmarPropuestaEstructural(): Partial<EstadoFlujoEstructural> {
  return { propuestos: [] };
}
