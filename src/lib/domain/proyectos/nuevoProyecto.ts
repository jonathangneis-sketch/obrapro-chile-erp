/**
 * Alta de una obra: qué es obligatorio y cómo se arma el documento.
 *
 * Para crear una obra solo se exigen el NOMBRE y el MANDANTE (cliente). El
 * resto (presupuesto, plazo, dirección, comuna, región, fechas) se completa
 * después. Lo que falta se guarda vacío o en 0 y las pantallas muestran
 * «Sin definir» (ver `vistaProyecto`): nunca se inventa un valor.
 *
 * El servidor (`POST /api/projects`) sigue validando por su cuenta: nombre
 * obligatorio, números finitos ≥ 0 y el límite de proyectos del plan.
 */

import type { Proyecto } from "@/lib/domain/proyectos/models";
import { aFechaLocal } from "@/lib/utils/fechaChile";
import { parseNumeroChile } from "@/lib/utils/numeroChile";

export interface FormularioNuevaObra {
  nombre: string;
  codigo: string;
  cliente: string;
  tipoProyecto: string;
  direccion: string;
  comuna: string;
  region: string;
  modalidadContrato: string;
  moneda: "UF" | "CLP";
  presupuestoTotal: string;
  presupuestoMeta: string;
  fechaEntregaTerreno: string;
  plazoDias: string;
  rutObra: string;
  codigoActividadSII: string;
}

export type ErroresNuevaObra = Partial<Record<keyof FormularioNuevaObra, string>>;

/**
 * Número de un campo de texto opcional: vacío → undefined; inválido → NaN.
 * Acepta la escritura chilena ("1.500.000", "2.345,75 UF"). Antes los campos
 * eran `type="number"`: el navegador entregaba "" para "1.500.000" y la obra
 * se creaba con presupuesto 0 sin ningún aviso.
 */
function numeroOpcional(v: string): number | undefined {
  const t = v.trim();
  if (t === "") return undefined;
  if (/[a-zA-Z]/.test(t)) return Number.NaN;
  return parseNumeroChile(t) ?? Number.NaN;
}

/** Errores de validación. Objeto vacío = se puede crear. */
export function validarNuevaObra(f: FormularioNuevaObra): ErroresNuevaObra {
  const e: ErroresNuevaObra = {};
  if (!f.nombre.trim()) e.nombre = "Ponle un nombre a la obra.";
  if (!f.cliente.trim()) e.cliente = "Indica el mandante (cliente) de la obra.";

  const presupuesto = numeroOpcional(f.presupuestoTotal);
  if (presupuesto !== undefined && (!Number.isFinite(presupuesto) || presupuesto < 0)) {
    e.presupuestoTotal = "El presupuesto debe ser un número mayor o igual a cero.";
  }
  const meta = numeroOpcional(f.presupuestoMeta);
  if (meta !== undefined && (!Number.isFinite(meta) || meta < 0)) {
    e.presupuestoMeta = "El presupuesto meta debe ser un número mayor o igual a cero.";
  }
  const plazo = numeroOpcional(f.plazoDias);
  if (plazo !== undefined && (!Number.isFinite(plazo) || plazo < 0)) {
    e.plazoDias = "El plazo debe ser un número de días mayor o igual a cero.";
  }
  return e;
}

/** ¿Hay algún dato de ubicación como para pedirle coordenadas al mapa? */
export function hayUbicacion(f: Pick<FormularioNuevaObra, "direccion" | "comuna" | "region">): boolean {
  return !!(f.direccion.trim() || f.comuna.trim() || f.region.trim());
}

/** YYYY-MM-DD de `inicio` + `dias`, en calendario local. */
export function sumarDiasISO(inicio: string, dias: number): string | undefined {
  const d = aFechaLocal(inicio);
  if (!d || dias <= 0) return undefined;
  d.setDate(d.getDate() + dias);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export interface OpcionesArmado {
  esLicitacion: boolean;
  coordenadas?: { lat: number; lng: number } | null;
  /** Código de respaldo si el formulario no trae uno. */
  codigoPorDefecto: string;
  /** Normaliza el RUT (formatearRut); se inyecta para no acoplar el dominio a utils. */
  formatearRut: (rut: string) => string;
}

/** Documento que se envía a `POST /api/projects`. Asume el formulario ya validado. */
export function armarDatosNuevaObra(
  f: FormularioNuevaObra,
  op: OpcionesArmado,
): Partial<Omit<Proyecto, "id" | "organizationId" | "creadoEn" | "actualizadoEn">> {
  const presupuesto = numeroOpcional(f.presupuestoTotal) ?? 0;
  const presupuestoMeta = numeroOpcional(f.presupuestoMeta);
  const plazoDias = Math.max(0, Math.round(numeroOpcional(f.plazoDias) ?? 0));
  const fechaInicio = !op.esLicitacion ? f.fechaEntregaTerreno || undefined : undefined;
  const rutObra = f.rutObra.trim();

  return {
    nombre: f.nombre.trim(),
    codigo: f.codigo.trim() || op.codigoPorDefecto,
    estado: op.esLicitacion ? "EN_ESTUDIO" : "ACTIVO",
    tipoContrato: f.modalidadContrato as Proyecto["tipoContrato"],
    tipoProyecto: f.tipoProyecto as Proyecto["tipoProyecto"],
    mandante: f.cliente.trim(),
    ubicacion: {
      region: f.region.trim(),
      comuna: f.comuna.trim(),
      direccion: f.direccion.trim(),
      ...(op.coordenadas ? { coordenadas: op.coordenadas } : {}),
    },
    plazoDias,
    fechaEntregaTerreno: fechaInicio,
    fechaInicio,
    fechaEntregaEstimada: fechaInicio ? sumarDiasISO(fechaInicio, plazoDias) : undefined,
    moneda: f.moneda,
    presupuestoVenta: presupuesto,
    presupuestoMeta,
    // Sin estimación propia no se inventa un "70 %": queda en 0 hasta que el
    // estudio (cubicación + APU) entregue el costo directo real.
    costoDirectoEstimado: presupuestoMeta ?? 0,
    rutObra: rutObra ? op.formatearRut(rutObra) : undefined,
    codigoActividadSII: f.codigoActividadSII.trim() || undefined,
  };
}
