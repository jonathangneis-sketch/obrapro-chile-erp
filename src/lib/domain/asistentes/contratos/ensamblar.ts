/**
 * Convierte la salida validada del modelo en el análisis que se guarda:
 * verifica TODAS las citas, contrasta las cifras de cada penalidad contra la
 * cita que las respalda y deja que el CÓDIGO calcule el impacto.
 *
 * Es pura: el verificador de citas y la búsqueda de apariciones se inyectan
 * (el servicio les pasa el texto real de las páginas). Así se prueba sin
 * Firestore ni LLM.
 */
import { resumirVerificacion, type Cita, type ResultadoVerificacion } from "@/lib/ai/asistentes/citas";
import type { SalidaModelo, PenalidadModelo } from "./esquema";
import { numeroApareceEnTexto } from "./numeros";
import {
  calcularImpactoPenalidad,
  type ContextoPenalidad,
  type MontoExtraido,
  type ParametroPenalidad,
  type UnidadMonetaria,
} from "./penalidades";
import { resumirImpacto } from "./impacto";
import type {
  AnalisisContrato,
  CitaGuardada,
  Cobertura,
  ConflictoContrato,
  DatosContratoGuardados,
  NoEncontradoContrato,
  PenalidadContrato,
  RiesgoContrato,
  ValoresUnidad,
} from "./tipos";

/** Largo máximo de una cita guardada (el extracto real va aparte). */
const MAX_CHARS_CITA = 1_500;

export interface OpcionesEnsamble {
  /** Verifica una cita contra el texto real de las páginas. */
  verificar(cita: Cita): ResultadoVerificacion;
  /** Corrige un `documentoId` mal copiado por el modelo usando el nombre; si no puede, devuelve la cita igual. */
  resolverDocumento(cita: Cita): Cita;
  /** Páginas que mencionan los términos de un tema (para contrastar los `noEncontrado`). */
  buscarApariciones(tema: string): NoEncontradoContrato["posiblesApariciones"];
  cobertura: Cobertura;
  advertencias?: string[];
  valoresUnidad?: ValoresUnidad | null;
}

/** Quita `undefined` (Firestore no los acepta) y valores no finitos. */
export function sinUndefined<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

function guardarCita(c: Cita, o: OpcionesEnsamble): CitaGuardada {
  const resuelta = o.resolverDocumento(c);
  const r = o.verificar(resuelta);
  return {
    documentoId: resuelta.documentoId,
    documento: resuelta.documento,
    pagina: resuelta.pagina,
    cita: resuelta.cita.slice(0, MAX_CHARS_CITA),
    ...r,
  };
}

/** Texto contra el que se contrastan las cifras: el extracto REAL si la cita se verificó. */
function textoDeCita(c: CitaGuardada): string {
  return c.verificada && c.extracto ? c.extracto : c.cita;
}

/** Nombres de las cifras (con valor) que NO aparecen en el texto de la cita. */
export function cifrasFueraDeLaCita(
  cifras: ReadonlyArray<{ nombre: string; valor: number | null | undefined }>,
  texto: string,
): string[] {
  const faltan: string[] = [];
  for (const c of cifras) {
    if (c.valor === null || c.valor === undefined) continue;
    if (!numeroApareceEnTexto(c.valor, texto)) faltan.push(`${c.nombre} (${c.valor})`);
  }
  return faltan;
}

function minusculasSinTildes(t: string): string {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** ¿El texto de la cita nombra esa unidad? ("$"/"pesos" = CLP, "UF", "UTM", "USD"/"US$"/"dólares"). */
export function citaNombraUnidad(unidad: UnidadMonetaria, texto: string): boolean {
  const t = minusculasSinTildes(texto);
  switch (unidad) {
    case "CLP":
      return /(?<!us)\$|\bpesos?\b|\bclp\b/.test(t);
    case "UF":
      return /\buf\b|unidades? de fomento/.test(t);
    case "UTM":
      return /\butm\b|unidades? tributarias?/.test(t);
    case "USD":
      return /\busd\b|us\$|\bdolar(es)?\b/.test(t);
  }
}

/** Si la unidad que declaró el modelo no figura en la cita, no se supone: pasa a "no_determinada". */
function respaldarUnidad(m: MontoExtraido | null, texto: string, etiqueta: string, ajustes: string[]): MontoExtraido | null {
  if (!m || m.unidad === "no_determinada") return m;
  if (citaNombraUnidad(m.unidad, texto)) return m;
  ajustes.push(`${etiqueta}: el modelo declaró ${m.unidad} pero la cita no lo dice; se trató como unidad no determinada.`);
  return { ...m, unidad: "no_determinada" };
}

function aParametro(p: PenalidadModelo, id: string): ParametroPenalidad {
  return {
    id,
    descripcion: p.descripcion,
    modalidad: p.modalidad,
    base: p.base,
    montoBase: p.montoBase,
    tasa: p.tasa,
    montoPeriodo: p.montoPeriodo,
    periodicidad: p.periodicidad,
    tipoDias: p.tipoDias,
    fraccion: p.fraccion,
    tope: p.tope,
  };
}

function cifrasDePenalidad(p: ParametroPenalidad) {
  return [
    { nombre: "tasa", valor: p.tasa?.valor },
    { nombre: "monto base", valor: p.montoBase?.valor },
    { nombre: "monto por período", valor: p.montoPeriodo?.valor },
    { nombre: "tope %", valor: p.tope?.porcentaje },
    { nombre: "tope monto", valor: p.tope?.monto?.valor },
  ];
}

export function ensamblarAnalisis(salida: SalidaModelo, o: OpcionesEnsamble): AnalisisContrato {
  const advertencias = [...(o.advertencias ?? [])];

  // ── Datos del contrato ────────────────────────────────────────────────────
  const mc = salida.datosContrato.montoContrato;
  const pc = salida.datosContrato.plazoContractual;
  const montoContrato: DatosContratoGuardados["montoContrato"] = mc
    ? { valor: mc.valor, unidad: mc.unidad, texto: mc.texto, cita: guardarCita(mc.cita, o) }
    : null;
  const plazoContractual: DatosContratoGuardados["plazoContractual"] = pc
    ? { dias: pc.dias, tipoDias: pc.tipoDias, texto: pc.texto, cita: guardarCita(pc.cita, o) }
    : null;

  // Solo se usan para calcular si la cita se verificó y contiene la cifra.
  let montoParaCalculo: MontoExtraido | null = null;
  if (montoContrato) {
    const faltan = cifrasFueraDeLaCita([{ nombre: "monto del contrato", valor: montoContrato.valor }], textoDeCita(montoContrato.cita));
    if (montoContrato.cita.verificada && faltan.length === 0) {
      const ajustesMonto: string[] = [];
      montoParaCalculo = respaldarUnidad(
        { valor: montoContrato.valor, unidad: montoContrato.unidad, texto: montoContrato.texto },
        textoDeCita(montoContrato.cita),
        "Monto del contrato",
        ajustesMonto,
      );
      advertencias.push(...ajustesMonto);
    } else {
      advertencias.push(
        "El monto del contrato extraído no se usó en los cálculos: " +
          (montoContrato.cita.verificada ? "la cita no contiene la cifra." : "su cita no está verificada."),
      );
    }
  }
  let plazoParaCalculo: ContextoPenalidad["plazoContractual"] = null;
  if (plazoContractual && plazoContractual.dias !== null && plazoContractual.dias > 0) {
    const faltan = cifrasFueraDeLaCita([{ nombre: "plazo", valor: plazoContractual.dias }], textoDeCita(plazoContractual.cita));
    if (plazoContractual.cita.verificada && faltan.length === 0) {
      plazoParaCalculo = { dias: plazoContractual.dias, tipoDias: plazoContractual.tipoDias };
    }
  }

  const contexto: ContextoPenalidad = {
    montoContrato: montoParaCalculo,
    plazoContractual: plazoParaCalculo,
    valoresUnidad: o.valoresUnidad
      ? {
          ...(o.valoresUnidad.UF && o.valoresUnidad.UF > 0 ? { UF: o.valoresUnidad.UF } : {}),
          ...(o.valoresUnidad.UTM && o.valoresUnidad.UTM > 0 ? { UTM: o.valoresUnidad.UTM } : {}),
        }
      : null,
  };

  // ── Penalidades ───────────────────────────────────────────────────────────
  const idsUsados = new Set<string>();
  const idMapa = new Map<string, string>(); // id del modelo → id final
  const penalidades: PenalidadContrato[] = salida.parametrosPenalidad.map((p, i) => {
    let id = p.id.trim() || `p${i + 1}`;
    while (idsUsados.has(id)) id = `${id}_${i + 1}`;
    idsUsados.add(id);
    if (!idMapa.has(p.id)) idMapa.set(p.id, id);

    const cita = guardarCita(p.cita, o);
    const texto = textoDeCita(cita);
    const ajustes: string[] = [];
    const crudo = aParametro(p, id);
    const parametro: ParametroPenalidad = {
      ...crudo,
      montoBase: respaldarUnidad(crudo.montoBase, texto, "Monto base", ajustes),
      montoPeriodo: respaldarUnidad(crudo.montoPeriodo, texto, "Monto por período", ajustes),
      tope: crudo.tope
        ? { ...crudo.tope, monto: respaldarUnidad(crudo.tope.monto, texto, "Tope en monto", ajustes) }
        : null,
    };
    const cifrasNoRespaldadas = cifrasFueraDeLaCita(cifrasDePenalidad(parametro), texto);
    const impacto = calcularImpactoPenalidad(parametro, contexto);
    const incluida = cita.verificada && cifrasNoRespaldadas.length === 0;
    const motivo = !cita.verificada
      ? "Cita no verificada"
      : cifrasNoRespaldadas.length > 0
        ? `La cita no contiene: ${cifrasNoRespaldadas.join(", ")}`
        : undefined;
    return {
      parametro,
      descripcion: p.descripcion,
      cita,
      impacto,
      cifrasNoRespaldadas,
      ajustes,
      incluidaEnTotales: incluida,
      ...(motivo ? { motivoExclusion: motivo } : {}),
    };
  });

  // ── Riesgos ───────────────────────────────────────────────────────────────
  const vistos = new Set<string>();
  const riesgos: RiesgoContrato[] = [];
  for (const r of salida.riesgos) {
    const cita = guardarCita(r.cita, o);
    const clave = `${r.categoria}|${cita.documentoId}|${cita.pagina}|${cita.cita.toLowerCase().replace(/\s+/g, " ").slice(0, 80)}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const penalidadId = r.impacto.penalidadId ? (idMapa.get(r.impacto.penalidadId) ?? null) : null;
    riesgos.push({
      id: `r${riesgos.length + 1}`,
      categoria: r.categoria,
      clausula: r.clausula,
      titulo: r.titulo,
      descripcion: r.descripcion,
      severidad: r.severidad,
      accionSugerida: r.accionSugerida,
      impacto: { tipo: r.impacto.tipo, descripcion: r.impacto.descripcion, penalidadId },
      cita,
      estado: "pendiente",
      editado: false,
    });
  }

  // ── Conflictos ────────────────────────────────────────────────────────────
  const conflictos: ConflictoContrato[] = salida.conflictos.map((c, i) => {
    const citaA = guardarCita(c.citaA, o);
    const citaB = guardarCita(c.citaB, o);
    return {
      id: `c${i + 1}`,
      tema: c.tema,
      descripcion: c.descripcion,
      severidad: c.severidad,
      accionSugerida: c.accionSugerida,
      citaA,
      citaB,
      entreDocumentos: citaA.documentoId !== citaB.documentoId,
      estado: "pendiente",
    };
  });

  // ── No encontrado ─────────────────────────────────────────────────────────
  const noEncontrado: NoEncontradoContrato[] = salida.noEncontrado.map((n) => ({
    categoria: n.categoria,
    tema: n.tema,
    detalle: n.detalle,
    posiblesApariciones: o.buscarApariciones(n.tema),
  }));
  const conApariciones = noEncontrado.filter((n) => n.posiblesApariciones.length > 0).length;
  if (conApariciones > 0) {
    advertencias.push(
      `${conApariciones} tema(s) declarados «no está en el documento» tienen páginas que mencionan sus términos: revíselas antes de darlos por ausentes.`,
    );
  }

  // ── Verificación global ───────────────────────────────────────────────────
  const todasLasCitas: CitaGuardada[] = [
    ...riesgos.map((r) => r.cita),
    ...conflictos.flatMap((c) => [c.citaA, c.citaB]),
    ...penalidades.map((p) => p.cita),
    ...(montoContrato ? [montoContrato.cita] : []),
    ...(plazoContractual ? [plazoContractual.cita] : []),
  ];
  const v = resumirVerificacion(todasLasCitas);
  if (v.noVerificadas > 0) {
    advertencias.push(
      `${v.noVerificadas} de ${v.total} citas no se pudieron verificar contra el texto del documento: se muestran como «No verificada».`,
    );
  }

  return {
    riesgos,
    conflictos,
    noEncontrado,
    penalidades,
    datosContrato: { montoContrato, plazoContractual },
    impacto: resumirImpacto(penalidades),
    resumenVerificacion: { total: v.total, verificadas: v.verificadas, noVerificadas: v.noVerificadas },
    advertencias,
    cobertura: o.cobertura,
    valoresUnidad: o.valoresUnidad ?? null,
  };
}
