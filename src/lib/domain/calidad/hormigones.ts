/**
 * Recepción de hormigón por camión o entrega, con sus probetas.
 *
 * Nada aquí trae valores técnicos por defecto: el asentamiento, la edad de
 * ensayo y la resistencia los escribe el usuario desde la guía, las
 * especificaciones de la obra o el certificado del laboratorio.
 *
 * Los estados de una probeta se DERIVAN de sus datos y de la fecha de hoy;
 * nunca se guardan ni se digitan. «Bajo lo especificado» es una resta entre dos
 * números escritos por el usuario: NO es la evaluación estadística de una norma
 * ni un juicio de aceptación del hormigón.
 */
import { sumarDiasISO } from "@/lib/utils/fechaChile";
import { normalizarUnidad } from "@/lib/domain/presupuesto/conciliacionCubicacion";
import type { NuevaNC } from "./noConformidades";
import {
  esFechaISO,
  etiquetaPartida,
  leerMedida,
  limpiar,
  lugarDelRegistro,
  opcional,
  textoMedida,
  type PartidaAsociada,
  type RegistroCalidadBase,
} from "./comun";

/** Ventana del aviso «por ensayar»: hoy y los 7 días siguientes. */
export const DIAS_AVISO_ENSAYO = 7;

export interface Probeta {
  id: string;
  codigo: string;
  /** Edad de ensayo en días, escrita por el usuario. */
  edadDias: number;
  laboratorio?: string;
  certificado?: string;
  resistenciaEspecificada?: number; // MPa
  resistenciaObtenida?: number; // MPa
  fechaResultado?: string; // YYYY-MM-DD
}

export interface Hormigonado extends RegistroCalidadBase {
  fecha: string; // YYYY-MM-DD: también es la fecha de toma de sus probetas
  hora: string; // HH:MM
  ubicacion: string;
  proveedor: string;
  guia: string;
  /** Patente o número del mixer. */
  mixer?: string;
  /** Tipo de hormigón tal como viene en la guía. */
  tipoHormigon: string;
  volumenM3: number;
  conoEspecificado?: number; // cm
  conoMedido?: number; // cm
  recepcion: "aceptado" | "rechazado";
  motivoRechazo?: string;
  responsable: string;
  observaciones?: string;
  /** Por id: dos personas pueden editar probetas distintas sin pisarse. */
  probetas?: Record<string, Probeta>;
}

export type DatosHormigonado = Omit<Hormigonado, keyof RegistroCalidadBase | "probetas"> & PartidaAsociada;

/** Lo que se escribe en el formulario (todo texto). */
export type FormHormigonado = PartidaAsociada &
  Record<
    | "fecha" | "hora" | "ubicacion" | "proveedor" | "guia" | "mixer" | "tipoHormigon" | "volumenM3"
    | "conoEspecificado" | "conoMedido" | "motivoRechazo" | "responsable" | "observaciones",
    string
  > & { recepcion: "" | "aceptado" | "rechazado" };

export function formHormigonado(h?: Partial<DatosHormigonado>): FormHormigonado {
  return {
    partidaId: h?.partidaId,
    partidaCodigo: h?.partidaCodigo,
    partidaNombre: h?.partidaNombre,
    fecha: h?.fecha ?? "",
    hora: h?.hora ?? "",
    ubicacion: h?.ubicacion ?? "",
    proveedor: h?.proveedor ?? "",
    guia: h?.guia ?? "",
    mixer: h?.mixer ?? "",
    tipoHormigon: h?.tipoHormigon ?? "",
    volumenM3: textoMedida(h?.volumenM3),
    conoEspecificado: textoMedida(h?.conoEspecificado),
    conoMedido: textoMedida(h?.conoMedido),
    recepcion: h?.recepcion ?? "",
    motivoRechazo: h?.motivoRechazo ?? "",
    responsable: h?.responsable ?? "",
    observaciones: h?.observaciones ?? "",
  };
}

/** Datos que se repiten entre camiones de un mismo hormigonado. Nunca guía, volumen, cono medido ni recepción. */
export function repetirDatosCamion(form: FormHormigonado, anterior: Hormigonado): FormHormigonado {
  const a = formHormigonado(anterior);
  return {
    ...form,
    partidaId: a.partidaId,
    partidaCodigo: a.partidaCodigo,
    partidaNombre: a.partidaNombre,
    ubicacion: a.ubicacion,
    proveedor: a.proveedor,
    tipoHormigon: a.tipoHormigon,
    conoEspecificado: a.conoEspecificado,
    responsable: a.responsable,
  };
}

export type Errores<T> = Partial<Record<keyof T, string>>;

export function validarHormigonado(
  f: FormHormigonado,
  { hoy, exigePartida }: { hoy: string; exigePartida: boolean },
): Errores<FormHormigonado> {
  const e: Errores<FormHormigonado> = {};
  if (!esFechaISO(f.fecha)) e.fecha = "Indica la fecha.";
  else if (f.fecha > hoy) e.fecha = "No puede ser una fecha futura.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.hora)) e.hora = "Indica la hora.";
  if (exigePartida && !f.partidaId) e.partidaId = "Elige la partida.";
  if (!limpiar(f.ubicacion)) e.ubicacion = "Indica el elemento o lugar.";
  if (!limpiar(f.proveedor)) e.proveedor = "Indica el proveedor.";
  if (!limpiar(f.guia)) e.guia = "Indica el número de guía.";
  if (!limpiar(f.tipoHormigon)) e.tipoHormigon = "Cópialo de la guía.";
  if (!((leerMedida(f.volumenM3) ?? 0) > 0)) e.volumenM3 = "Escribe los m³. Ej.: 7,5.";
  for (const c of ["conoEspecificado", "conoMedido"] as const)
    if (limpiar(f[c]) && leerMedida(f[c]) === null) e[c] = "Escribe solo el número en cm.";
  if (f.recepcion !== "aceptado" && f.recepcion !== "rechazado") e.recepcion = "Indica si se aceptó o rechazó.";
  if (f.recepcion === "rechazado" && !limpiar(f.motivoRechazo)) e.motivoRechazo = "Escribe por qué se rechazó.";
  if (!limpiar(f.responsable)) e.responsable = "Indica quién lo recibió.";
  return e;
}

/** Formulario ya validado → datos a guardar. Un opcional vacío queda `undefined`. */
export function datosHormigonado(f: FormHormigonado): DatosHormigonado {
  return {
    partidaId: opcional(f.partidaId),
    partidaCodigo: opcional(f.partidaCodigo),
    partidaNombre: opcional(f.partidaNombre),
    fecha: f.fecha,
    hora: f.hora,
    ubicacion: limpiar(f.ubicacion),
    proveedor: limpiar(f.proveedor),
    guia: limpiar(f.guia),
    mixer: opcional(f.mixer),
    tipoHormigon: limpiar(f.tipoHormigon),
    volumenM3: leerMedida(f.volumenM3) ?? 0,
    conoEspecificado: leerMedida(f.conoEspecificado) ?? undefined,
    conoMedido: leerMedida(f.conoMedido) ?? undefined,
    recepcion: f.recepcion === "rechazado" ? "rechazado" : "aceptado",
    motivoRechazo: f.recepcion === "rechazado" ? opcional(f.motivoRechazo) : undefined,
    responsable: limpiar(f.responsable),
    observaciones: opcional(f.observaciones),
  };
}

// ── Probetas ────────────────────────────────────────────────────────────────

export type FormProbeta = Record<
  "codigo" | "edadDias" | "laboratorio" | "certificado" | "resistenciaEspecificada" | "resistenciaObtenida" | "fechaResultado",
  string
>;

export function formProbeta(p?: Partial<Probeta>): FormProbeta {
  return {
    codigo: p?.codigo ?? "",
    edadDias: p?.edadDias === undefined ? "" : String(p.edadDias),
    laboratorio: p?.laboratorio ?? "",
    certificado: p?.certificado ?? "",
    resistenciaEspecificada: textoMedida(p?.resistenciaEspecificada),
    resistenciaObtenida: textoMedida(p?.resistenciaObtenida),
    fechaResultado: p?.fechaResultado ?? "",
  };
}

export function validarProbeta(
  f: FormProbeta,
  { hoy, fechaToma, codigosUsados }: { hoy: string; fechaToma: string; codigosUsados: readonly string[] },
): Errores<FormProbeta> {
  const e: Errores<FormProbeta> = {};
  const codigo = limpiar(f.codigo);
  if (!codigo) e.codigo = "Indica el código de la probeta.";
  else if (codigosUsados.some((c) => c.toLowerCase() === codigo.toLowerCase())) e.codigo = "Ese código ya está en este camión.";
  if (!/^[1-9]\d{0,2}$/.test(limpiar(f.edadDias))) e.edadDias = "Escribe la edad en días, sin decimales.";
  if (limpiar(f.resistenciaEspecificada) && !((leerMedida(f.resistenciaEspecificada) ?? 0) > 0))
    e.resistenciaEspecificada = "Escribe solo el número en MPa.";
  const hayResultado = limpiar(f.resistenciaObtenida) !== "";
  if (hayResultado && !((leerMedida(f.resistenciaObtenida) ?? 0) > 0)) e.resistenciaObtenida = "Escribe solo el número en MPa.";
  if (hayResultado && !esFechaISO(f.fechaResultado)) e.fechaResultado = "Indica la fecha del resultado.";
  if (!hayResultado && limpiar(f.fechaResultado)) e.resistenciaObtenida = "Falta la resistencia obtenida.";
  if (esFechaISO(f.fechaResultado)) {
    if (f.fechaResultado > hoy) e.fechaResultado = "No puede ser una fecha futura.";
    else if (f.fechaResultado < fechaToma) e.fechaResultado = "No puede ser anterior a la toma.";
  }
  return e;
}

export function datosProbeta(id: string, f: FormProbeta): Probeta {
  return {
    id,
    codigo: limpiar(f.codigo),
    edadDias: Number(limpiar(f.edadDias)),
    laboratorio: opcional(f.laboratorio),
    certificado: opcional(f.certificado),
    resistenciaEspecificada: leerMedida(f.resistenciaEspecificada) ?? undefined,
    resistenciaObtenida: leerMedida(f.resistenciaObtenida) ?? undefined,
    fechaResultado: opcional(f.fechaResultado),
  };
}

/** Fecha de ensayo = fecha de toma + edad. Se calcula siempre, no se guarda. */
export function fechaEnsayo(fechaToma: string, edadDias: number): string {
  return sumarDiasISO(fechaToma, edadDias);
}

export type EstadoProbeta = "Por ensayar" | "Vencida sin resultado" | "Con resultado";

export function estadoProbeta(p: Probeta, fechaToma: string, hoy: string): EstadoProbeta {
  if (typeof p.resistenciaObtenida === "number") return "Con resultado";
  return fechaEnsayo(fechaToma, p.edadDias) < hoy ? "Vencida sin resultado" : "Por ensayar";
}

/** Comparación simple entre dos números. Sin ambos datos no se compara. */
export function bajoLoEspecificado(p: Probeta): boolean {
  return (
    typeof p.resistenciaObtenida === "number" &&
    typeof p.resistenciaEspecificada === "number" &&
    p.resistenciaObtenida < p.resistenciaEspecificada
  );
}

export function probetasDe(h: Pick<Hormigonado, "fecha" | "probetas">): Probeta[] {
  return Object.values(h.probetas ?? {}).sort(
    (a, b) => a.edadDias - b.edadDias || a.codigo.localeCompare(b.codigo, "es", { numeric: true }),
  );
}

export function contarProbetas(lista: readonly Pick<Hormigonado, "fecha" | "probetas">[], hoy: string) {
  const limite = sumarDiasISO(hoy, DIAS_AVISO_ENSAYO);
  let porEnsayar = 0;
  let vencidas = 0;
  let bajo = 0;
  for (const h of lista) {
    for (const p of probetasDe(h)) {
      const estado = estadoProbeta(p, h.fecha, hoy);
      if (estado === "Vencida sin resultado") vencidas++;
      else if (estado === "Por ensayar" && fechaEnsayo(h.fecha, p.edadDias) <= limite) porEnsayar++;
      if (bajoLoEspecificado(p)) bajo++;
    }
  }
  return { porEnsayar, vencidas, bajo };
}

export interface VolumenPartida {
  clave: string;
  etiqueta: string;
  aceptados: number;
  /** m³ de la partida en el presupuesto; null si no existe o no se mide en m³. */
  total: number | null;
}

/** m³ aceptados por partida contra lo cubicado en el presupuesto (solo partidas en m³). */
export function volumenPorPartida(
  lista: readonly Hormigonado[],
  partidas: readonly { id: string; unidad: string; cantidad: number }[],
): VolumenPartida[] {
  const totales = new Map(
    partidas
      .filter((p) => normalizarUnidad(p.unidad) === "m3" && Number.isFinite(p.cantidad) && p.cantidad > 0)
      .map((p) => [p.id, p.cantidad]),
  );
  const filas = new Map<string, VolumenPartida>();
  for (const h of lista) {
    const clave = h.partidaId ?? "";
    const fila = filas.get(clave) ?? { clave, etiqueta: etiquetaPartida(h), aceptados: 0, total: totales.get(clave) ?? null };
    if (h.recepcion === "aceptado") fila.aceptados += h.volumenM3;
    filas.set(clave, fila);
  }
  return [...filas.values()].sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, "es", { numeric: true }));
}

export const m3Aceptados = (lista: readonly Hormigonado[]): number =>
  lista.reduce((s, h) => (h.recepcion === "aceptado" ? s + h.volumenM3 : s), 0);

/** Más reciente primero. */
export function ordenarHormigonados(lista: readonly Hormigonado[]): Hormigonado[] {
  return [...lista].sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`) || b.creadoEn.localeCompare(a.creadoEn));
}

/** No conformidad precargada desde una probeta bajo lo especificado. Gravedad, responsable y plazo los pone el usuario. */
export function ncDesdeProbeta(h: Hormigonado, p: Probeta): Partial<NuevaNC> {
  return {
    fechaDeteccion: p.fechaResultado ?? "",
    origen: "ensayo",
    ubicacion: lugarDelRegistro(h),
    descripcion:
      `Probeta ${p.codigo} (guía ${h.guia}, ${h.proveedor}): resistencia obtenida ${textoMedida(p.resistenciaObtenida)} MPa ` +
      `a ${p.edadDias} días, menor que los ${textoMedida(p.resistenciaEspecificada)} MPa especificados.` +
      (p.certificado ? ` Certificado ${p.certificado}.` : ""),
  };
}
