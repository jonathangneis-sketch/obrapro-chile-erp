/**
 * Registro de accidentes de la obra: reglas puras.
 *
 * Un accidente no se borra: se corrige o se anula, y todo queda en su historial.
 *
 * Fuentes leídas el 2026-12-30 (Compendio SUSESO):
 *  - DIAT: 24 horas desde que el empleador tuvo conocimiento del accidente
 *    (Libro III, Título I, letra A; DS 101 de 1968, art. 71 b).
 *    https://www.suseso.gob.cl/613/w3-propertyvalue-136360.html
 *  - DIEP: 24 horas desde que el trabajador manifestó los síntomas.
 *    https://www.suseso.gob.cl/613/w3-propertyvalue-136982.html
 *  - Fatal o grave: suspender la faena afectada e informar de inmediato a la
 *    Inspección del Trabajo y a la SEREMI de Salud; no aplica al trayecto y no
 *    reemplaza la DIAT (Libro IV, Título I, letra D; Ley 16.744, art. 76).
 *    https://www.suseso.gob.cl/613/w3-propertyvalue-137143.html
 */
import type { AccidenteRegistro, GravedadAccidente } from "@/lib/engines/sso";
import { ErrorFirma, textoImprimible as texto } from "./firma/reglas";

export const HORAS_DENUNCIA = 24;
export const TELEFONO_ACCIDENTE_GRAVE = "600 42 000 22";
export const URL_ACCIDENTE_GRAVE = "https://www.suseso.gob.cl/613/w3-propertyvalue-137143.html";
/** Criterios operacionales de accidente grave, resumidos. */
export const CRITERIOS_GRAVE =
  "Es grave si hubo amputación o pérdida de una parte del cuerpo, reanimación, rescate, caída de más de 1,8 m, condiciones hiperbáricas o varios trabajadores afectados.";

const GRAVEDADES: readonly GravedadAccidente[] = ["leve", "grave", "fatal", "enfermedad_profesional"];
const MIN_EXPLICACION = 10;
const MAX_DIAS = 6_000;
/** Un reloj del teléfono adelantado unos minutos no es un error de la persona. */
const HOLGURA_MS = 5 * 60_000;

export interface MovimientoAccidente {
  en: string;
  por: string;
  accion: "registrar" | "corregir" | "resolver" | "denunciar" | "avisar" | "anular";
  detalle: string;
}

export interface AccidenteObra extends AccidenteRegistro {
  trayecto: boolean;
  /** Cuándo supo la empresa. `null` en registros anteriores, que no lo pedían. */
  conocidoEn: string | null;
  denuncia: { enviadaEn: string; folio: string } | null;
  avisoAutoridad: { en: string; detalle: string } | null;
  anulado: { en: string; motivo: string } | null;
  historial: MovimientoAccidente[];
}

/** Datos que se corrigen después: los días perdidos, por ejemplo, cambian con la licencia. */
type DatosAccidente = Pick<AccidenteObra, "fecha" | "tipo" | "trayecto" | "diasPerdidos" | "descripcion"> & { area: string };

const objeto = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

function leerDatos(b: Record<string, unknown>, hoy: string): DatosAccidente {
  const fecha = typeof b.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) && !Number.isNaN(Date.parse(b.fecha)) ? b.fecha : "";
  if (!fecha) throw new ErrorFirma("Indica la fecha del accidente.");
  if (fecha > hoy) throw new ErrorFirma("La fecha del accidente no puede ser futura.");
  const tipo = GRAVEDADES.find((g) => g === b.tipo);
  if (!tipo) throw new ErrorFirma("Elige la gravedad.");
  const dias = Number(b.diasPerdidos);
  if (!Number.isInteger(dias) || dias < 0 || dias > MAX_DIAS) throw new ErrorFirma("Los días perdidos van en número entero, desde 0.");
  const descripcion = texto(b.descripcion, 1_000);
  if (!descripcion) throw new ErrorFirma("Describe qué pasó.");
  return { fecha, tipo, trayecto: tipo !== "enfermedad_profesional" && b.trayecto === true, diasPerdidos: dias, descripcion, area: texto(b.area, 160) };
}

function leerInstante(v: unknown, ahora: Date, falta: string): string {
  const ms = typeof v === "string" ? Date.parse(v) : NaN;
  if (Number.isNaN(ms)) throw new ErrorFirma(falta);
  if (ms > ahora.getTime() + HOLGURA_MS) throw new ErrorFirma("La fecha y la hora no pueden ser futuras.");
  return new Date(ms).toISOString();
}

function leerExplicacion(v: unknown, falta: string): string {
  const t = texto(v, 1_000);
  if (t.length < MIN_EXPLICACION) throw new ErrorFirma(falta);
  return t;
}

export function nuevoAccidente(cuerpo: unknown, hoy: string, ahora: Date, por: string): Omit<AccidenteObra, "id"> {
  const b = objeto(cuerpo);
  const datos = leerDatos(b, hoy);
  const conocidoEn = leerInstante(b.conocidoEn, ahora, "Indica cuándo se enteró la empresa: desde ahí corre el plazo de la denuncia.");
  return {
    ...datos, resuelto: false, conocidoEn, denuncia: null, avisoAutoridad: null, anulado: null,
    historial: [{ en: ahora.toISOString(), por, accion: "registrar", detalle: "" }],
  };
}

const ETIQUETA_CAMPO: Record<keyof DatosAccidente, string> = {
  fecha: "fecha", tipo: "gravedad", trayecto: "trayecto", diasPerdidos: "días perdidos", descripcion: "descripción", area: "área",
};

export const debeAvisarAutoridad = (a: Pick<AccidenteObra, "tipo" | "trayecto">) =>
  (a.tipo === "fatal" || a.tipo === "grave") && !a.trayecto;

/** Aplica un cambio y devuelve solo los campos nuevos. Nada sale del historial. */
export function cambiarAccidente(a: AccidenteObra, cuerpo: unknown, hoy: string, ahora: Date, por: string): Partial<AccidenteObra> {
  const b = objeto(cuerpo);
  const en = ahora.toISOString();
  const con = (accion: MovimientoAccidente["accion"], detalle: string, cambios: Partial<AccidenteObra>): Partial<AccidenteObra> => ({
    ...cambios, historial: [...a.historial, { en, por, accion, detalle }],
  });
  if (a.anulado) throw new ErrorFirma("Este registro está anulado y ya no admite cambios.", 409);

  switch (b.accion) {
    case "corregir": {
      const datos = leerDatos(b, hoy);
      const previo: DatosAccidente = { ...a, area: a.area ?? "" };
      const campos = (Object.keys(ETIQUETA_CAMPO) as (keyof DatosAccidente)[]).filter((k) => previo[k] !== datos[k]);
      if (campos.length === 0) throw new ErrorFirma("No hay cambios que guardar.");
      const motivo = leerExplicacion(b.motivo, "Explica por qué se corrige (al menos 10 caracteres).");
      const antes = campos.map((k) => `${ETIQUETA_CAMPO[k]}: ${String(previo[k]) || "vacío"} > ${String(datos[k]) || "vacío"}`).join(" | ");
      return con("corregir", `${motivo} (${antes})`, datos);
    }
    case "resolver":
      if (a.resuelto) throw new ErrorFirma("Este accidente ya está resuelto.", 409);
      return con("resolver", leerExplicacion(b.medidas, "Escribe qué se hizo para que no se repita (al menos 10 caracteres)."), { resuelto: true });
    case "denunciar": {
      const enviadaEn = leerInstante(b.enviadaEn, ahora, "Indica cuándo se envió la denuncia.");
      const folio = texto(b.folio, 60);
      return con("denunciar", folio ? `Folio ${folio}` : "Sin folio", { denuncia: { enviadaEn, folio } });
    }
    case "avisar": {
      if (!debeAvisarAutoridad(a)) throw new ErrorFirma("El aviso a la Inspección y la SEREMI es para accidentes graves o fatales que no son de trayecto.");
      const cuando = leerInstante(b.en, ahora, "Indica cuándo se avisó.");
      const detalle = leerExplicacion(b.detalle, "Anota a quién se avisó y cómo (al menos 10 caracteres).");
      return con("avisar", detalle, { avisoAutoridad: { en: cuando, detalle } });
    }
    case "anular": {
      const motivo = leerExplicacion(b.motivo, "Explica por qué se anula (al menos 10 caracteres).");
      return con("anular", motivo, { anulado: { en, motivo } });
    }
    default:
      throw new ErrorFirma("Solicitud no válida.", 400);
  }
}

export const siglaDenuncia = (tipo: GravedadAccidente) => (tipo === "enfermedad_profesional" ? "DIEP" : "DIAT");

export type EstadoPlazo =
  | { estado: "enviada"; aTiempo: boolean | null }
  | { estado: "sin_dato" }
  | { estado: "corriendo" | "vencida"; minutos: number };

/** Plazo de la denuncia. No declara incumplimientos: muestra la hora y lo registrado. */
export function plazoDenuncia(a: Pick<AccidenteObra, "conocidoEn" | "denuncia">, ahora: number): EstadoPlazo {
  const limite = a.conocidoEn ? Date.parse(a.conocidoEn) + HORAS_DENUNCIA * 3_600_000 : null;
  if (a.denuncia) return { estado: "enviada", aTiempo: limite === null ? null : Date.parse(a.denuncia.enviadaEn) <= limite };
  if (limite === null) return { estado: "sin_dato" };
  const minutos = Math.floor(Math.abs(limite - ahora) / 60_000);
  return { estado: ahora <= limite ? "corriendo" : "vencida", minutos };
}

export function textoPlazo(a: Pick<AccidenteObra, "conocidoEn" | "denuncia" | "tipo">, ahora: number): string {
  const p = plazoDenuncia(a, ahora);
  const s = siglaDenuncia(a.tipo);
  if (p.estado === "enviada") return p.aTiempo === false ? `${s} enviada fuera de las ${HORAS_DENUNCIA} horas` : `${s} enviada`;
  if (p.estado === "sin_dato") return `${s} sin registrar`;
  const h = Math.floor(p.minutos / 60);
  const tiempo = h >= 48 ? `${Math.floor(h / 24)} días` : h > 0 ? `${h} h ${p.minutos % 60} min` : `${p.minutos} min`;
  return p.estado === "corriendo" ? `Quedan ${tiempo} para la ${s}` : `${s} atrasada por ${tiempo}`;
}

/** Los anulados se ven, pero no cuentan en los indicadores. */
export const accidentesVigentes = <T extends { anulado: unknown }>(lista: readonly T[]): T[] => lista.filter((a) => !a.anulado);

/** Un accidente guardado con el formato anterior, dentro del estado de la pantalla. */
export function desdeRegistroAnterior(v: unknown): Omit<AccidenteObra, "id"> | null {
  const b = objeto(v);
  const descripcion = texto(b.descripcion, 1_000);
  const fecha = typeof b.fecha === "string" ? b.fecha.slice(0, 10) : "";
  if (!descripcion && !fecha) return null;
  const dias = Number(b.diasPerdidos);
  return {
    fecha, tipo: GRAVEDADES.find((g) => g === b.tipo) ?? "leve", trayecto: false,
    diasPerdidos: Number.isFinite(dias) && dias > 0 ? Math.round(dias) : 0, descripcion: descripcion || "Sin descripción",
    area: texto(b.area, 160), resuelto: b.resuelto === true, conocidoEn: null, denuncia: null, avisoAutoridad: null, anulado: null,
    historial: [],
  };
}
