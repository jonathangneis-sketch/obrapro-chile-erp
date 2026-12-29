/**
 * OBRAPRO CHILE — Motor de Coherencia Constructiva
 * ============================================================================
 * Valida AUTOMÁTICAMENTE la coherencia de un proyecto a través de toda la
 * cadena económica: Cubicaciones → Itemizado → APU → Presupuesto Maestro.
 *
 * Función PURA: recibe los estados de las herramientas, devuelve hallazgos.
 * Sin I/O — la carga de estados vive en coherenciaService.
 *
 * Reglas (cada una cita su base normativa):
 *   CUB-01  Merma bajo mínimo NCh353 (5%) en partidas que la requieren
 *   CUB-02  Dimensiones nulas o negativas (cubicación sin efecto)
 *   APU-01  Leyes sociales fuera de rango (RANGO_LEYES_SOCIALES)
 *   APU-02  Partida APU sin insumos (precio unitario = 0)
 *   PRE-01  Partida con cantidad o precio ≤ 0
 *   PRE-02  Unidad no normalizada (fuera del catálogo UNIDADES_MEDIDA)
 *   PRE-03  Código de partida no coincide con su capítulo NCh 1156
 *   PRE-04  Total neto desviado de cantidad × precio (deriva de datos)
 *   XRE-01  Partida originada en cubicación cuya cantidad ya no coincide
 *           con la cubicación vigente (desincronización de cadena)
 */

import {
  CubicacionEngine,
  type ParametrosCubicacion,
  type TipoElement,
} from "./cubicacion";
import { APUEngine, type APUDetallado, type PartidaAPU } from "./apuEngine";
import { MERMA_MINIMA_NCH353 } from "@/lib/kernel/normativa/cubicacionNCh";
import {
  RANGO_LEYES_SOCIALES,
  type ConfiguracionEconomica,
} from "@/lib/domain/economia";
import { CAPITULOS_NCH1156, UNIDADES_MEDIDA } from "@/lib/data/apuData";

// ── Contratos de entrada (formas de los estados de herramienta) ──────────────

export interface FilaCubicacionCoherencia {
  id: string;
  params: ParametrosCubicacion & { tipo: TipoElement };
  capitulo: string;
  descripcionCustom?: string;
}

export interface EstadoCubicacionesCoherencia {
  filas?: FilaCubicacionCoherencia[];
}

export interface EstadoAPUCoherencia {
  partidas?: APUDetallado[];
  leyesPct?: number;
}

export interface CapituloPresupuestoCoherencia {
  id: string;
  nombre: string;
  partidas: PartidaAPU[];
}

export interface CierreCoherencia {
  gastosGeneralesPct: number;
  utilidadPct: number;
  imprevistosPct: number;
}

export interface EstadoPresupuestoCoherencia {
  capitulos?: CapituloPresupuestoCoherencia[];
  cierre?: CierreCoherencia;
}

export interface EntradaCoherencia {
  cubicaciones?: EstadoCubicacionesCoherencia | null;
  apu?: EstadoAPUCoherencia | null;
  presupuesto?: EstadoPresupuestoCoherencia | null;
  /** Config económica vigente del proyecto — habilita las reglas ECO. */
  configEconomica?: ConfiguracionEconomica | null;
}

// ── Contratos de salida ───────────────────────────────────────────────────────

export type SeveridadCoherencia = "error" | "advertencia" | "info";

export interface HallazgoCoherencia {
  regla: string; // ej. "PRE-03"
  severidad: SeveridadCoherencia;
  herramienta: "cubicaciones" | "apu" | "presupuesto" | "cadena";
  refId?: string; // id de fila/partida afectada
  mensaje: string;
  normativa?: string; // base normativa de la regla
}

export interface ReporteCoherencia {
  hallazgos: HallazgoCoherencia[];
  errores: number;
  advertencias: number;
  /** true si no hay errores (las advertencias no bloquean). */
  coherente: boolean;
  evaluadoEn: string; // ISO
}

// ── Normalización de unidades ────────────────────────────────────────────────
// Las herramientas históricas mezclan notaciones ("m²" vs "m2"). El validador
// las trata como equivalentes; la divergencia se reporta solo si la unidad no
// existe en ninguna notación del catálogo.

const EQUIVALENCIAS_UNIDAD: Record<string, string> = {
  "m²": "m2",
  "m³": "m3",
  ml: "m",
  lt: "litro",
  gl: "Gl",
  hr: "hora",
};

export function normalizarUnidad(u: string): string {
  const limpia = (u ?? "").trim();
  return (
    EQUIVALENCIAS_UNIDAD[limpia.toLowerCase()] ??
    EQUIVALENCIAS_UNIDAD[limpia] ??
    limpia
  );
}

const UNIDADES_NORMALIZADAS = new Set(
  UNIDADES_MEDIDA.map((u) => normalizarUnidad(u).toLowerCase()),
);

function unidadValida(u: string): boolean {
  return UNIDADES_NORMALIZADAS.has(normalizarUnidad(u).toLowerCase());
}

// ── Reglas por herramienta ────────────────────────────────────────────────────

/** Tipos cuya merma debe respetar el mínimo NCh353 (5%). */
const TIPOS_CON_MERMA_NCH353: TipoElement[] = [
  "losa_hormigon",
  "viga_hormigon",
  "pilar_hormigon",
  "fundacion_corrida",
  "zapata",
  "albanileria_ladrillo",
  "albanileria_bloque",
  "revestimiento_ceramico",
  "revestimiento_pintura",
  "techumbre_inclinada",
];

function validarCubicaciones(
  estado: EstadoCubicacionesCoherencia,
): HallazgoCoherencia[] {
  const hallazgos: HallazgoCoherencia[] = [];
  for (const fila of estado.filas ?? []) {
    const res = CubicacionEngine.calcular(fila.params);

    if (res.cantidadNeta <= 0) {
      hallazgos.push({
        regla: "CUB-02",
        severidad: "advertencia",
        herramienta: "cubicaciones",
        refId: fila.id,
        mensaje: `"${fila.descripcionCustom || res.descripcion}": cantidad neta 0 — revisa dimensiones.`,
      });
      continue;
    }

    if (
      TIPOS_CON_MERMA_NCH353.includes(fila.params.tipo) &&
      res.factorMerma < MERMA_MINIMA_NCH353
    ) {
      hallazgos.push({
        regla: "CUB-01",
        severidad: "advertencia",
        herramienta: "cubicaciones",
        refId: fila.id,
        mensaje: `"${res.descripcion}": merma ${(res.factorMerma * 100).toFixed(1)}% bajo el mínimo 5%.`,
        normativa: "NCh353:2000",
      });
    }
  }
  return hallazgos;
}

function validarAPU(estado: EstadoAPUCoherencia): HallazgoCoherencia[] {
  const hallazgos: HallazgoCoherencia[] = [];
  const leyesPct = estado.leyesPct ?? 0;

  if (
    leyesPct < RANGO_LEYES_SOCIALES.minAcademico ||
    leyesPct > RANGO_LEYES_SOCIALES.max
  ) {
    hallazgos.push({
      regla: "APU-01",
      severidad: "error",
      herramienta: "apu",
      mensaje: `Leyes sociales ${(leyesPct * 100).toFixed(0)}% fuera de rango (${RANGO_LEYES_SOCIALES.minAcademico * 100}%–${RANGO_LEYES_SOCIALES.max * 100}%).`,
      normativa: "Rango de ObraPro, sin porcentaje oficial",
    });
  } else if (leyesPct < RANGO_LEYES_SOCIALES.minProfesional) {
    hallazgos.push({
      regla: "APU-01",
      severidad: "advertencia",
      herramienta: "apu",
      mensaje: `Leyes sociales ${(leyesPct * 100).toFixed(0)}% es un valor bajo. Revisa que cubra gratificación, cotizaciones del empleador y feriado.`,
      normativa: "CT arts. 50 y 67 · Leyes 16.744, 19.728 y 21.735",
    });
  }

  for (const p of estado.partidas ?? []) {
    const calc = APUEngine.calcularAPUDetallado(
      p,
      leyesPct > 0 ? leyesPct : undefined,
    );
    const sinInsumos =
      (p.materiales?.length ?? 0) === 0 &&
      (p.manoObra?.length ?? 0) === 0 &&
      (p.herramientas?.length ?? 0) === 0 &&
      (p.subcontratos?.length ?? 0) === 0;
    if (sinInsumos || (calc.precioUnitario ?? 0) <= 0) {
      hallazgos.push({
        regla: "APU-02",
        severidad: "advertencia",
        herramienta: "apu",
        refId: p.id,
        mensaje: `Partida APU "${p.descripcion || p.codigo}": sin insumos o precio unitario 0 — no respalda ningún precio.`,
        normativa: "NCh 1156 (estructura APU)",
      });
    }
  }
  return hallazgos;
}

function validarPresupuesto(
  estado: EstadoPresupuestoCoherencia,
): HallazgoCoherencia[] {
  const hallazgos: HallazgoCoherencia[] = [];
  const capitulosValidos = new Set(CAPITULOS_NCH1156.map((c) => c.id));

  for (const cap of estado.capitulos ?? []) {
    for (const p of cap.partidas ?? []) {
      const ref = `${p.codigo} ${p.descripcion}`.trim();

      if ((p.cantidad ?? 0) <= 0 || (p.precioUnitario ?? 0) <= 0) {
        hallazgos.push({
          regla: "PRE-01",
          severidad: "error",
          herramienta: "presupuesto",
          refId: p.id,
          mensaje: `Partida "${ref}": cantidad o precio unitario ≤ 0.`,
        });
      }

      if (p.unidad && !unidadValida(p.unidad)) {
        hallazgos.push({
          regla: "PRE-02",
          severidad: "advertencia",
          herramienta: "presupuesto",
          refId: p.id,
          mensaje: `Partida "${ref}": unidad "${p.unidad}" fuera del catálogo normalizado.`,
        });
      }

      const prefijo = p.codigo?.split(".")[0];
      if (prefijo && capitulosValidos.has(prefijo) && prefijo !== cap.id) {
        hallazgos.push({
          regla: "PRE-03",
          severidad: "advertencia",
          herramienta: "presupuesto",
          refId: p.id,
          mensaje: `Partida "${ref}" tiene código de capítulo ${prefijo} pero vive en el capítulo ${cap.id} (${cap.nombre}).`,
          normativa: "NCh 1156 (estructura de capítulos)",
        });
      }

      if (typeof p.totalNeto === "number") {
        const esperado = (p.cantidad ?? 0) * (p.precioUnitario ?? 0);
        // Tolerancia: 1 CLP por redondeo de línea.
        if (Math.abs(p.totalNeto - esperado) > 1) {
          hallazgos.push({
            regla: "PRE-04",
            severidad: "error",
            herramienta: "presupuesto",
            refId: p.id,
            mensaje: `Partida "${ref}": total neto ${Math.round(p.totalNeto)} ≠ cantidad × PU (${Math.round(esperado)}). Datos derivados desincronizados.`,
          });
        }
      }
    }
  }
  return hallazgos;
}

/**
 * XRE-01 — Partidas del presupuesto nacidas del itemizado (id "it_<filaId>")
 * deben coincidir con la cubicación VIGENTE de su fila de origen. Si el usuario
 * editó la cubicación después de enviar el itemizado, hay desincronización.
 */
function validarCadena(
  cubicaciones: EstadoCubicacionesCoherencia,
  presupuesto: EstadoPresupuestoCoherencia,
): HallazgoCoherencia[] {
  const hallazgos: HallazgoCoherencia[] = [];
  const filasPorId = new Map(
    (cubicaciones.filas ?? []).map((f) => [f.id, f] as const),
  );

  for (const cap of presupuesto.capitulos ?? []) {
    for (const p of cap.partidas ?? []) {
      if (!p.id?.startsWith("it_")) continue; // solo partidas originadas en itemizado
      const fila = filasPorId.get(p.id.slice(3));
      if (!fila) {
        hallazgos.push({
          regla: "XRE-01",
          severidad: "advertencia",
          herramienta: "cadena",
          refId: p.id,
          mensaje: `Partida "${p.codigo} ${p.descripcion}" nació de una cubicación que ya no existe — revisa o vuelve a enviar el itemizado.`,
        });
        continue;
      }
      const vigente = CubicacionEngine.calcular(fila.params);
      const desvio = Math.abs(vigente.cantidadTotal - (p.cantidad ?? 0));
      const tolerancia = Math.max(0.01, vigente.cantidadTotal * 0.01); // 1%
      if (desvio > tolerancia) {
        hallazgos.push({
          regla: "XRE-01",
          severidad: "error",
          herramienta: "cadena",
          refId: p.id,
          mensaje: `Partida "${p.codigo} ${p.descripcion}": cantidad ${p.cantidad} ≠ cubicación vigente ${vigente.cantidadTotal} ${vigente.unidad}. Reenvía el itemizado al presupuesto.`,
          normativa: "Coherencia constructiva cubicación → presupuesto",
        });
      }
    }
  }
  return hallazgos;
}

/**
 * ECO-01 — % de cierre del presupuesto divergentes de la Configuración
 * Económica vigente del proyecto (fuente única NCh 1156).
 * ECO-02 — Leyes sociales de la herramienta APU distintas de la config vigente.
 */
function validarEconomia(
  config: ConfiguracionEconomica,
  presupuesto?: EstadoPresupuestoCoherencia | null,
  apu?: EstadoAPUCoherencia | null,
): HallazgoCoherencia[] {
  const hallazgos: HallazgoCoherencia[] = [];
  const TOL = 0.01;

  if (presupuesto?.cierre) {
    const c = presupuesto.cierre;
    const difs: string[] = [];
    // Con el desglose itemizado el % de GG es un resultado (depende del plazo
    // y de las líneas), no un parámetro: no se compara.
    if (
      !config.desgloseIndirectosYGG?.length &&
      Math.abs(c.gastosGeneralesPct - config.gastosGenerales.pct) > TOL
    )
      difs.push(`GG ${c.gastosGeneralesPct}% ≠ ${config.gastosGenerales.pct}%`);
    if (Math.abs(c.imprevistosPct - config.imprevistos.pct) > TOL)
      difs.push(
        `Imprevistos ${c.imprevistosPct}% ≠ ${config.imprevistos.pct}%`,
      );
    if (Math.abs(c.utilidadPct - config.utilidad.pct) > TOL)
      difs.push(`Utilidad ${c.utilidadPct}% ≠ ${config.utilidad.pct}%`);
    if (difs.length > 0) {
      hallazgos.push({
        regla: "ECO-01",
        severidad: "advertencia",
        herramienta: "presupuesto",
        mensaje: `Cierre del presupuesto difiere de la Configuración Económica v${config.version}: ${difs.join(" · ")}. Alinea o versiona la config con la razón del ajuste.`,
        normativa: "NCh 1156 (cierre único del proyecto)",
      });
    }
  }

  if (typeof apu?.leyesPct === "number" && apu.leyesPct > 0) {
    if (Math.abs(apu.leyesPct - config.leyesSocialesPct) > TOL / 10) {
      hallazgos.push({
        regla: "ECO-02",
        severidad: "advertencia",
        herramienta: "apu",
        mensaje: `Leyes sociales de la herramienta APU (${(apu.leyesPct * 100).toFixed(0)}%) difieren de la config vigente (${(config.leyesSocialesPct * 100).toFixed(0)}%).`,
        normativa: "Configuración económica de la empresa",
      });
    }
  }

  return hallazgos;
}

// ── API pública ───────────────────────────────────────────────────────────────

export function evaluarCoherencia(
  entrada: EntradaCoherencia,
): ReporteCoherencia {
  const hallazgos: HallazgoCoherencia[] = [
    ...(entrada.cubicaciones ? validarCubicaciones(entrada.cubicaciones) : []),
    ...(entrada.apu ? validarAPU(entrada.apu) : []),
    ...(entrada.presupuesto ? validarPresupuesto(entrada.presupuesto) : []),
    ...(entrada.cubicaciones && entrada.presupuesto
      ? validarCadena(entrada.cubicaciones, entrada.presupuesto)
      : []),
    ...(entrada.configEconomica
      ? validarEconomia(
          entrada.configEconomica,
          entrada.presupuesto,
          entrada.apu,
        )
      : []),
  ];

  const errores = hallazgos.filter((h) => h.severidad === "error").length;
  const advertencias = hallazgos.filter(
    (h) => h.severidad === "advertencia",
  ).length;

  return {
    hallazgos,
    errores,
    advertencias,
    coherente: errores === 0,
    evaluadoEn: new Date().toISOString(),
  };
}
