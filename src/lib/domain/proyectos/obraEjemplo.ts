/**
 * Obra de ejemplo — datos ficticios para que una empresa nueva vea ObraPro
 * funcionando (presupuesto, partidas, avance y un estado de pago) sin cargar
 * nada propio. Salió del análisis competitivo del 30-dic-2026: lo que más
 * ayuda el primer día es ver el valor con un clic.
 *
 * Reglas que no se negocian:
 *  - Una sola obra de ejemplo por organización, con id DETERMINÍSTICO
 *    (`obra_ejemplo_{organizationId}`). Las Firestore Rules no dejan crear
 *    proyectos desde el navegador, así que nadie puede fabricar otro documento
 *    con ese id: marcar `esEjemplo: true` en una obra real no la saca del cupo
 *    del plan ni de los reportes (ver `esProyectoEjemplo`).
 *  - Nace y se borra solo por el servidor (`/api/projects/ejemplo`).
 *  - No consume cupo del plan, no entra en los indicadores del Centro de
 *    operaciones, del portafolio ni de los reportes, y sus estados de pago no
 *    se envían, aprueban, facturan ni cobran (no generan cuentas por cobrar ni
 *    documentos tributarios).
 *  - Los precios son ilustrativos, no precios de referencia del mercado.
 *
 * Puro: sin Firebase. La fecha de hoy llega como parámetro.
 */
import { CONFIGURACION_ECONOMICA_DEFAULT, calcularCierreFinanciero } from "@/lib/domain/economia";
import { armarEdpDesdeAvance, type EdpNuevo } from "@/lib/domain/finanzas/crearEdp";
import { sumarDiasISO } from "@/lib/utils/fechaChile";
import type { Partida } from "@/types/core";
import { AVISO_OBRA_EJEMPLO, NOMBRE_OBRA_EJEMPLO, idObraEjemplo } from "./obraEjemploId";

export {
  AVISO_OBRA_EJEMPLO,
  MENSAJE_EDP_BLOQUEADO_EJEMPLO,
  NOMBRE_OBRA_EJEMPLO,
  PREFIJO_ID_OBRA_EJEMPLO,
  esIdObraEjemplo,
  esProyectoEjemplo,
  idObraEjemplo,
} from "./obraEjemploId";

// ── Contenido ──────────────────────────────────────────────────────────────

interface PartidaEjemplo {
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  /** Costo directo unitario ilustrativo (CLP). */
  precioUnitario: number;
  especialidad: string;
  /** Avance cobrado en el EDP N° 1 (aprobado). */
  cobradoEdp1: number;
  /** Avance acumulado a hoy (≥ cobradoEdp1): lo que queda por cobrar en el EDP N° 2. */
  ejecutadoHoy: number;
}

const PARTIDAS: readonly PartidaEjemplo[] = [
  { codigo: "1.1", descripcion: "Instalación de faenas", unidad: "gl", cantidad: 1, precioUnitario: 2_400_000, especialidad: "General", cobradoEdp1: 1, ejecutadoHoy: 1 },
  { codigo: "1.2", descripcion: "Trazado y niveles", unidad: "m2", cantidad: 140, precioUnitario: 1_800, especialidad: "General", cobradoEdp1: 140, ejecutadoHoy: 140 },
  { codigo: "2.1", descripcion: "Excavación de fundaciones", unidad: "m3", cantidad: 38, precioUnitario: 14_500, especialidad: "Estructural", cobradoEdp1: 38, ejecutadoHoy: 38 },
  { codigo: "2.2", descripcion: "Hormigón G20 en fundaciones", unidad: "m3", cantidad: 22, precioUnitario: 128_000, especialidad: "Estructural", cobradoEdp1: 22, ejecutadoHoy: 22 },
  { codigo: "2.3", descripcion: "Enfierradura de fundaciones", unidad: "kg", cantidad: 1_850, precioUnitario: 1_650, especialidad: "Estructural", cobradoEdp1: 1_850, ejecutadoHoy: 1_850 },
  { codigo: "3.1", descripcion: "Albañilería de ladrillo", unidad: "m2", cantidad: 210, precioUnitario: 24_800, especialidad: "Estructural", cobradoEdp1: 60, ejecutadoHoy: 145 },
  { codigo: "3.2", descripcion: "Losa de hormigón armado e=12 cm", unidad: "m2", cantidad: 70, precioUnitario: 58_000, especialidad: "Estructural", cobradoEdp1: 0, ejecutadoHoy: 35 },
  { codigo: "4.1", descripcion: "Estructura de techumbre", unidad: "m2", cantidad: 95, precioUnitario: 32_000, especialidad: "General", cobradoEdp1: 0, ejecutadoHoy: 0 },
  { codigo: "4.2", descripcion: "Cubierta de zinc", unidad: "m2", cantidad: 105, precioUnitario: 14_200, especialidad: "General", cobradoEdp1: 0, ejecutadoHoy: 0 },
  { codigo: "5.1", descripcion: "Instalación eléctrica", unidad: "gl", cantidad: 1, precioUnitario: 3_900_000, especialidad: "Eléctrica", cobradoEdp1: 0, ejecutadoHoy: 0.2 },
  { codigo: "5.2", descripcion: "Instalación sanitaria", unidad: "gl", cantidad: 1, precioUnitario: 3_200_000, especialidad: "Sanitaria", cobradoEdp1: 0, ejecutadoHoy: 0.25 },
  { codigo: "6.1", descripcion: "Terminaciones interiores", unidad: "m2", cantidad: 140, precioUnitario: 21_500, especialidad: "General", cobradoEdp1: 0, ejecutadoHoy: 0 },
];

/** Días desde el inicio de la obra hasta hoy, plazo y corte del EDP N° 1. */
const DIAS_DESDE_INICIO = 60;
const PLAZO_DIAS = 180;
const DIAS_DESDE_CORTE_EDP1 = 20;
const RETENCION_PCT = 5;

export interface DatosObraEjemplo {
  organizationId: string;
  uid: string;
  /** Fecha de hoy en Chile, YYYY-MM-DD. */
  hoy: string;
  /** Instante de creación (ISO con hora). */
  ahora: string;
}

export interface ObraEjemplo {
  id: string;
  proyecto: Record<string, unknown>;
  partidas: (Partida & Record<string, unknown>)[];
  edp: EdpNuevo & Record<string, unknown>;
  /** Contador de EDP (`proyectos/{id}/contadores/edp`) para que el próximo sea el N° 2. */
  contadorEdp: { ultimo: number };
}

function redondear(n: number, decimales = 2): number {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
}

/** Arma todos los documentos de la obra de ejemplo. Determinístico para los mismos datos. */
export function armarObraEjemplo(d: DatosObraEjemplo): ObraEjemplo {
  const id = idObraEjemplo(d.organizationId);
  const fechaInicio = sumarDiasISO(d.hoy, -DIAS_DESDE_INICIO);
  const fechaTermino = sumarDiasISO(fechaInicio, PLAZO_DIAS);
  const fechaCorteEdp1 = sumarDiasISO(d.hoy, -DIAS_DESDE_CORTE_EDP1);
  const marca = { esEjemplo: true, organizationId: d.organizationId };

  const base = PARTIDAS.map((p, i) => {
    const subtotal = Math.round(p.cantidad * p.precioUnitario);
    return {
      id: `ejemplo-${String(i + 1).padStart(2, "0")}`,
      proyectoId: id,
      codigo: p.codigo,
      descripcion: p.descripcion,
      unidad: p.unidad,
      cantidad: p.cantidad,
      precioUnitario: p.precioUnitario,
      subtotal,
      itemId: "",
      especialidad: p.especialidad,
      ...marca,
    };
  });

  // EDP N° 1: se arma con la misma función que usa `crearEdpAction`, con el
  // avance que había al corte, y queda aprobado por el mandante.
  const alCorte = base.map((b, i) => ({
    ...b,
    cantidadEjecutada: PARTIDAS[i].cobradoEdp1,
    cantidadFacturada: 0,
    avanceReal: 0,
  })) as unknown as Partida[];
  const edpBorrador = armarEdpDesdeAvance({
    organizationId: d.organizationId,
    projectId: id,
    numeroEdp: 1,
    fechaCorte: fechaCorteEdp1,
    fechaEmision: `${sumarDiasISO(fechaCorteEdp1, 2)}T12:00:00.000Z`,
    porcentajeRetencion: RETENCION_PCT,
    creadoPor: d.uid,
    partidas: alCorte,
    partesDiarios: [],
    config: CONFIGURACION_ECONOMICA_DEFAULT,
  });
  const edp = {
    ...edpBorrador,
    ...marca,
    flujoEstado: "aprobado_mandante" as const,
    aprobadoPor: d.uid,
    aprobadoEn: `${sumarDiasISO(fechaCorteEdp1, 5)}T12:00:00.000Z`,
    observaciones: "Estado de pago de ejemplo: datos ficticios.",
  };

  // Partidas a hoy: lo cobrado en el EDP N° 1 queda sellado como facturado
  // (igual que al aprobar uno real) y el avance posterior queda por cobrar.
  const partidas = base.map((b, i) => {
    const p = PARTIDAS[i];
    const avancePct = p.cantidad > 0 ? redondear(Math.min(100, (p.ejecutadoHoy / p.cantidad) * 100), 1) : 0;
    return {
      ...b,
      cantidadEjecutada: p.ejecutadoHoy,
      cantidadFacturada: p.cobradoEdp1,
      avancePct,
      avanceReal: avancePct,
    };
  }) as unknown as (Partida & Record<string, unknown>)[];

  const costoDirecto = base.reduce((s, b) => s + b.subtotal, 0);
  const ejecutadoCD = PARTIDAS.reduce((s, p) => s + Math.min(p.ejecutadoHoy, p.cantidad) * p.precioUnitario, 0);
  const avanceFisico = costoDirecto > 0 ? redondear((ejecutadoCD / costoDirecto) * 100, 1) : 0;
  const cierre = calcularCierreFinanciero(costoDirecto, CONFIGURACION_ECONOMICA_DEFAULT);

  const proyecto: Record<string, unknown> = {
    ...marca,
    nombre: NOMBRE_OBRA_EJEMPLO,
    codigo: "EJEMPLO-001",
    descripcion: AVISO_OBRA_EJEMPLO,
    estado: "ACTIVO",
    tipoProyecto: "EDIFICACION",
    tipo: "Vivienda",
    tipoContrato: "SUMA_ALZADA",
    mandante: "Mandante de ejemplo",
    cliente: "Mandante de ejemplo",
    direccion: "Dirección de ejemplo",
    comuna: "Santiago",
    region: "Región Metropolitana",
    ubicacion: { direccion: "Dirección de ejemplo", comuna: "Santiago", region: "Región Metropolitana" },
    moneda: "CLP",
    costoDirectoEstimado: costoDirecto,
    presupuestoVenta: cierre.subtotalNeto,
    presupuestoTotal: cierre.subtotalNeto,
    fechaInicio,
    fechaTermino,
    plazoDias: PLAZO_DIAS,
    avance: avanceFisico,
    createdBy: d.uid,
    creadoEn: d.ahora,
    actualizadoEn: d.ahora,
  };

  return { id, proyecto, partidas, edp, contadorEdp: { ultimo: 1 } };
}
