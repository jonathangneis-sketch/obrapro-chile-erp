/**
 * RIC N°16 — Subsistemas de distribución (Res. Ex. SEC N°33.877/2020).
 * Red de distribución interna de propiedad privada dentro de un edificio,
 * centro comercial, parcelación o condominio (3.1). El pliego fija exigencias
 * de carácter administrativo y de continuidad; no hay valores numéricos.
 */

import { crearHallazgo as hz } from "./hallazgoBase";
import type { HallazgoRIC } from "./verificador";

export interface DatosSubsistemaDistribucion {
  /** 4.2 — factibilidad de suministro otorgada por la distribuidora de la zona. */
  factibilidadDistribuidora?: boolean;
  /** 4.4 — contrato privado entre los integrantes de la comunidad. */
  contratoPrivadoComunidad?: boolean;
  /** 4.5 — proyecto, ejecución y declaración por instaladores autorizados de la clase que corresponda. */
  instaladoresAutorizados?: boolean;
  /** 4.6 — instalaciones del subsistema y de cada unidad terminadas, declaradas e inscritas en la SEC. */
  declaradasInscritasSEC?: boolean;
  /** 4.7 — servidumbres y espacios comunes para que cualquier usuario pueda conectarse directo a la distribuidora. */
  servidumbresConexionDirecta?: boolean;
  /** 4.8 — falla de una unidad no afecta al resto. */
  aislamientoFallaUnidad?: boolean;
  /** 4.8 — la comunidad dispone de medios materiales y humanos para resolver una falla general en plazos aceptados. */
  mediosRespuestaFallaGeneral?: boolean;
  /** 4.10 — responsable de seguridad, operación y mantenimiento designado (art. 11 DS N°8/2019). */
  responsableOperacionMantenimiento?: boolean;
}

/**
 * Verifica el subsistema de distribución contra RIC N°16. Cada punto es
 * declaratorio: el pliego no entrega umbrales, así que un dato no declarado
 * queda «verificar», jamás «cumple».
 */
export function verificarSubsistemaDistribucionRIC16(d: DatosSubsistemaDistribucion | undefined): HallazgoRIC[] {
  const P = "RIC N°16";
  const decl = (v: boolean | undefined, si: string, no: string) => (v === undefined ? "No declarado." : v ? si : no);
  const x = d ?? {};
  const out: HallazgoRIC[] = [
    hz("N16-4.2", P, "4.2", "bloqueante", "Factibilidad de suministro de la empresa distribuidora de la zona", x.factibilidadDistribuidora,
      decl(x.factibilidadDistribuidora, "Factibilidad declarada.", "Sin factibilidad: el subsistema no puede ejecutarse (4.2).")),
    hz("N16-4.4", P, "4.4", "advertencia", "Contrato privado entre los integrantes que regule el subsistema", x.contratoPrivadoComunidad,
      decl(x.contratoPrivadoComunidad, "Contrato declarado.", "Falta el contrato privado de la comunidad.")),
    hz("N16-4.5", P, "4.5", "bloqueante", "Proyecto, ejecución y declaración por instaladores eléctricos autorizados de la clase que corresponda", x.instaladoresAutorizados,
      decl(x.instaladoresAutorizados, "Declarado.", "Debe intervenir instalador autorizado de la clase que corresponda.")),
    hz("N16-4.6", P, "4.6", "bloqueante", "Para la puesta en servicio, subsistema y unidades terminados, declarados e inscritos en la SEC", x.declaradasInscritasSEC,
      decl(x.declaradasInscritasSEC, "Declarado e inscrito.", "No se puede poner en servicio sin declaración e inscripción en la SEC.")),
    hz("N16-4.7", P, "4.7", "bloqueante", "Servidumbres y espacios comunes que permitan a cualquier usuario conectarse directamente a la distribuidora", x.servidumbresConexionDirecta,
      decl(x.servidumbresConexionDirecta, "Previstos.", "Faltan servidumbres/espacios comunes para extensión de redes y empalmes de la distribuidora.")),
    hz("N16-4.8a", P, "4.8", "bloqueante", "La falla de una unidad no debe afectar al resto de los usuarios", x.aislamientoFallaUnidad,
      decl(x.aislamientoFallaUnidad, "Declarado.", "El diseño no garantiza aislamiento de falla entre unidades.")),
    hz("N16-4.8b", P, "4.8", "advertencia", "Medios materiales y humanos para resolver una falla general en plazos aceptados por la comunidad", x.mediosRespuestaFallaGeneral,
      decl(x.mediosRespuestaFallaGeneral, "Declarados.", "Faltan medios o plazos acordados.")),
    hz("N16-4.9", P, "4.9", "informativa", "Cada unidad cumple igualmente los pliegos aplicables a instalaciones de consumo", null,
      "Ser usuario de un subsistema no exime a los propietarios de las unidades del cumplimiento de los demás pliegos."),
    hz("N16-4.10", P, "4.10", "advertencia", "Responsable de seguridad, operación y mantenimiento de las instalaciones comunes (art. 11 DS N°8/2019)", x.responsableOperacionMantenimiento,
      decl(x.responsableOperacionMantenimiento, "Designado.", "No se declaró responsable de seguridad, operación y mantenimiento.")),
  ];
  return out;
}
