/**
 * OBRAPRO CHILE — Integración con la Dirección del Trabajo (DT) de Chile
 *
 * ── Qué ofrece la DT públicamente ─────────────────────────────────────────
 * La DT no tiene una API REST pública con autenticación para verificación de
 * contratos en tiempo real. Lo que SÍ existe son:
 *
 *  1. Portal de Denuncias Laborales (dl.dt.gob.cl) — solo para ciudadanos.
 *  2. Datos estadísticos en CSV/XLS (transparencia.dt.gob.cl).
 *  3. Feriados Legales via datosabiertos.gob.cl (ya integrado en vacacionesUtils).
 *  4. Portal de Mediación Online (MEO) — solo acceso autenticado con ClaveÚnica.
 *
 * ── Qué sí podemos integrar ────────────────────────────────────────────────
 *  A. Feriados legales oficiales (ya implementado en vacacionesUtils.ts).
 *  B. Indicadores laborales: UF, UTM, IMM (Ingreso Mínimo Mensual) desde
 *     mindicador.cl (API JSON pública, sin clave, datos oficiales CMF/DT).
 *  C. Generación de documentos conformes a la DT:
 *     - Contratos Art. 10 CT ✅ (ya implementado)
 *     - Finiquitos Art. 177 CT ✅ (ya implementado)
 *     - Obligación de informar los riesgos laborales (D.S. 44/2024, que reemplazó al D.S. 40/69) — pendiente
 *     - Registro de Asistencia Art. 33 CT — pendiente
 *  D. Validación de RUT (algoritmo de módulo 11 — sin llamada externa).
 *
 * ── Por qué NO fingimos una integración que no existe ─────────────────────
 * El proyecto ya tenía este patrón de honestidad: cuando algo no existe (la
 * verificación SII, la notificación masiva), se documenta claramente y se
 * implementa lo que SÍ es posible. Un sello de "Verificado DT" sin conexión
 * real sería el mismo error que se corrigió en el PDF de liquidaciones.
 */

import { resolverJornadaSemanalMaxima } from "@/lib/domain/hr/previredIndicadores";

const DT_MINDICADOR_BASE = "https://mindicador.cl/api";

export interface IndicadoresLaborales {
  imm:        number | null;  // Ingreso Mínimo Mensual (pesos)
  uf:         number | null;  // UF del día (pesos)
  utm:        number | null;  // UTM del mes (pesos)
  topeUF:     number | null;  // Tope imponible en UF (90 UF según art. 16 DL 3500)
  topeUFPesos: number | null; // Tope imponible en pesos
  fecha:      string;
  fuente:     string;
}

/**
 * Obtiene los indicadores laborales actuales desde mindicador.cl.
 * Esta API consume datos oficiales de la CMF/DT y no requiere autenticación.
 *
 * El tope imponible (90 UF para AFP, art. 16 DL 3500) se calcula aquí
 * para que el motor de liquidaciones siempre use el valor del día.
 */
export async function obtenerIndicadoresLaborales(): Promise<IndicadoresLaborales> {
  const fecha = new Date().toISOString().slice(0, 10);
  
  try {
    const [resImm, resUF, resUTM] = await Promise.allSettled([
      fetch(`${DT_MINDICADOR_BASE}/imacec`, { next: { revalidate: 3600 } }),
      fetch(`${DT_MINDICADOR_BASE}/uf`,     { next: { revalidate: 3600 } }),
      fetch(`${DT_MINDICADOR_BASE}/utm`,    { next: { revalidate: 3600 } }),
    ]);

    const parseValue = async (res: PromiseSettledResult<Response>): Promise<number | null> => {
      if (res.status !== "fulfilled" || !res.value.ok) return null;
      try {
        const json = await res.value.json();
        return json?.serie?.[0]?.valor ?? null;
      } catch { return null; }
    };

    // El IMM (Ingreso Mínimo Mensual) se obtiene por endpoint separado
    const [imacecData, ufData, utmData] = await Promise.all([
      parseValue(resImm),
      parseValue(resUF),
      parseValue(resUTM),
    ]);

    // Obtener IMM por separado (es el que necesitamos para contratos)
    let imm: number | null = null;
    try {
      const resImmActual = await fetch(`${DT_MINDICADOR_BASE}/imm`, { next: { revalidate: 86400 } });
      if (resImmActual.ok) {
        const json = await resImmActual.json();
        imm = json?.serie?.[0]?.valor ?? null;
      }
    } catch { /* no-op */ }

    const uf = ufData;
    const topeUF = 90;
    const topeUFPesos = uf != null ? Math.round(uf * topeUF) : null;

    return {
      imm,
      uf,
      utm:           utmData,
      topeUF,
      topeUFPesos,
      fecha,
      fuente:        "mindicador.cl (CMF / Banco Central)",
    };
  } catch (error) {
    console.error("[dtChileService] Error obteniendo indicadores:", error);
    return { imm: null, uf: null, utm: null, topeUF: 90, topeUFPesos: null, fecha, fuente: "error" };
  }
}

/**
 * Valida el RUT chileno usando el algoritmo de módulo 11.
 * No requiere llamada externa — es matemático.
 *
 * @param rut RUT con o sin puntos y guión (ej. "12.345.678-K" o "12345678K")
 * @returns true si el RUT es válido
 */
export function validarRutChileno(rut: string): boolean {
  if (!rut || typeof rut !== "string") return false;
  const clean = rut.replace(/[.\-\s]/g, "").toUpperCase();
  if (clean.length < 2) return false;

  const cuerpo = clean.slice(0, -1);
  const dv     = clean.slice(-1);

  if (!/^\d+$/.test(cuerpo)) return false;

  let suma  = 0;
  let mult  = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += parseInt(cuerpo[i], 10) * mult;
    mult = mult === 7 ? 2 : mult + 1;
  }

  const dvCalculado = 11 - (suma % 11);
  const dvEsperado  = dvCalculado === 11 ? "0" : dvCalculado === 10 ? "K" : String(dvCalculado);

  return dv === dvEsperado;
}

/**
 * Formatea un RUT para mostrarlo: "12.345.678-K"
 */
export function formatearRut(rut: string): string {
  const clean = rut.replace(/[.\-\s]/g, "").toUpperCase();
  if (clean.length < 2) return rut;
  const cuerpo = clean.slice(0, -1);
  const dv     = clean.slice(-1);
  const formateado = cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${formateado}-${dv}`;
}

/**
 * Calcula si un sueldo base cumple con el Ingreso Mínimo Mensual (IMM).
 * Útil para validar contratos antes de generarlos.
 *
 * @param sueldoBase Sueldo base del contrato en pesos
 * @param imm IMM actual (de obtenerIndicadoresLaborales)
 * @returns Objeto con cumple (boolean) y diferencia (si no cumple)
 */
export function validarSueldoMinimo(sueldoBase: number, imm: number): {
  cumple:     boolean;
  diferencia: number;
  mensaje:    string;
} {
  if (sueldoBase >= imm) {
    return { cumple: true, diferencia: 0, mensaje: "Sueldo sobre el mínimo legal." };
  }
  const diferencia = imm - sueldoBase;
  return {
    cumple:     false,
    diferencia,
    mensaje:    `El sueldo base (${sueldoBase.toLocaleString("es-CL")} CLP) es menor al IMM (${imm.toLocaleString("es-CL")} CLP). Diferencia: ${diferencia.toLocaleString("es-CL")} CLP.`,
  };
}

/**
 * Lista de causales de término de contrato según el Código del Trabajo.
 * Referencia oficial: Art. 159, 160, 161 CT.
 * Útil para poblar selectores en la UI de finiquitos.
 */
export const CAUSALES_TERMINO_CONTRATO = [
  { codigo: "159_1", articulo: "Art. 159 N°1", descripcion: "Mutuo acuerdo de las partes" },
  { codigo: "159_2", articulo: "Art. 159 N°2", descripcion: "Renuncia voluntaria del trabajador" },
  { codigo: "159_3", articulo: "Art. 159 N°3", descripcion: "Muerte del trabajador" },
  { codigo: "159_4", articulo: "Art. 159 N°4", descripcion: "Vencimiento del plazo convenido" },
  { codigo: "159_5", articulo: "Art. 159 N°5", descripcion: "Conclusión del trabajo o servicio que dio origen al contrato" },
  { codigo: "159_6", articulo: "Art. 159 N°6", descripcion: "Caso fortuito o fuerza mayor" },
  { codigo: "160",   articulo: "Art. 160",     descripcion: "Caducidad — falta grave imputable al trabajador" },
  { codigo: "161",   articulo: "Art. 161",     descripcion: "Necesidades de la empresa, establecimiento o servicio" },
  { codigo: "161_A", articulo: "Art. 161 A",   descripcion: "Desahucio (trabajadores de casa particular o de confianza)" },
] as const;

/**
 * Jornada ordinaria semanal máxima según la Ley 21.561.
 *
 * ⚠ CORREGIDO 2026-10-08 — el calendario estaba corrido dos años (decía 44 h
 * hasta 2028 y 42 h hasta 2030). El real es 44 h desde el 26-04-2024, 42 h
 * desde el 26-04-2026 y 40 h desde el 26-04-2028, y cambia en abril, no en
 * enero. Delega en `resolverJornadaSemanalMaxima`, la única fuente.
 */
export function obtenerMaxHorasSemana(fecha: Date | string = new Date()): number {
  return resolverJornadaSemanalMaxima(fecha);
}
