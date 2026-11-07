/**
 * Verificador integral RIDAA: toma datos resumidos del proyecto sanitario y
 * devuelve una lista de chequeos con su fundamento (artículo o anexo).
 */
import {
  ANEXO_4_CONSUMOS,
  uehArtefacto,
  gastoInstalado,
  type ClaseRIDAA,
} from "./tablas";
import {
  qmpRIDAA,
  seleccionMedidor,
  perdidaMedidorMca,
  presionMinArtefactoMca,
  P_MAX_ELEVACION_MECANICA_MCA,
  P_MIN_LLAVE_PASO_MCA,
  diametroMinimoCobreMm,
} from "./agua";
import {
  capacidadHorizontalUEH,
  PEND_MIN_NORMAL,
  PEND_MAX,
  PEND_MIN_ESPECIAL,
  PEND_UD_MAX,
  DIAM_MIN_UD_MM,
  distanciaMaxCamarasM,
  requiereDescompresion,
  verificarDescarga,
} from "./alcantarillado";
import { capacidadMinimaEstanques, compartimentosMinimos } from "./instalaciones";
import type { TipoTuberiaHorizontal } from "./tablas";

export type Estado = "CUMPLE" | "NO_CUMPLE" | "ADVERTENCIA" | "INFO";
export interface ChequeoRIDAA {
  id: string;
  titulo: string;
  estado: Estado;
  detalle: string;
  referencia: string;
}

export interface ArtefactoProyecto {
  id: string;
  cantidad: number;
}

export interface TramoAlcProyecto {
  nombre: string;
  diametroMm: number;
  pendientePct: number;
  uehAcumuladas: number;
  tipo?: TipoTuberiaHorizontal;
  esUnionDomiciliaria?: boolean;
  enLosa?: boolean;
}

export interface CamaraProyecto {
  nombre: string;
  longitudTramoM: number;
  diametroMm: number;
}

export interface DescargaProyecto {
  nombre: string;
  diametroMm: number;
  uehTotal: number;
  uehPorPisoMax?: number;
}

export interface ProyectoSanitarioRIDAA {
  clase: ClaseRIDAA;
  pisos: number;
  hospitalario?: boolean;
  abastecimiento: "MATRIZ" | "MECANICO";
  artefactos: ArtefactoProyecto[];
  /** consumo máximo diario (m³/día): dotación × población */
  consumoMaxDiarioM3: number;
  /** consumo medio diario para estanques (m³/día); por defecto = el máximo */
  consumoMedioDiarioM3?: number;
  presionRedMca?: number;
  presionLlavePasoMca?: number;
  medidorProyectadoMm?: number;
  estanqueTotalM3?: number;
  estanqueSuperiorM3?: number;
  estanqueUnitarioM3?: number;
  tramosAlcantarillado?: TramoAlcProyecto[];
  camaras?: CamaraProyecto[];
  descargas?: DescargaProyecto[];
  /** Ø mínimo de cobre en el tramo que sirve a ≥ 2 artefactos */
  diametroCobreMinimoProyectadoMm?: number;
}

function chk(
  id: string,
  titulo: string,
  ok: boolean,
  detalleOk: string,
  detalleFalla: string,
  referencia: string,
  estadoFalla: Estado = "NO_CUMPLE",
): ChequeoRIDAA {
  return { id, titulo, estado: ok ? "CUMPLE" : estadoFalla, detalle: ok ? detalleOk : detalleFalla, referencia };
}

export function verificarProyectoRIDAA(p: ProyectoSanitarioRIDAA): ChequeoRIDAA[] {
  const out: ChequeoRIDAA[] = [];

  // ── Gasto instalado y QMP ──
  const qis: number[] = [];
  let uehTotal = 0;
  const sinDato: string[] = [];
  const asumidas: string[] = [];
  for (const a of p.artefactos) {
    const qi = gastoInstalado(a.id, "fria");
    if (qi === null) sinDato.push(a.id);
    else for (let i = 0; i < a.cantidad; i++) qis.push(qi);
    const u = uehArtefacto(a.id, p.clase);
    if (u) {
      uehTotal += u.ueh * a.cantidad;
      if (u.asumidaClase1) asumidas.push(a.id);
    } else sinDato.push(a.id);
  }
  const q = qmpRIDAA(qis);
  out.push({
    id: "qmp",
    titulo: "Gasto instalado, máximo probable y de diseño",
    estado: sinDato.length ? "ADVERTENCIA" : "INFO",
    detalle: `QI = ${q.qi.toFixed(1)} L/min · QMP (fórmula) = ${q.qmpFormula.toFixed(1)} L/min · gasto de diseño = ${q.gastoDiseno.toFixed(1)} L/min (${q.nArtefactos} artefactos, ${uehTotal} UEH clase ${p.clase})${sinDato.length ? ` · sin dato en Anexo 3/5: ${[...new Set(sinDato)].join(", ")}` : ""}${asumidas.length ? ` · clase ${p.clase} no tabulada, se usó clase 1 en: ${[...new Set(asumidas)].join(", ")}` : ""}`,
    referencia: "Art. 52 b.b y b.d · Anexos 3 y 5",
  });
  if (q.difiereDelQMP) {
    out.push({
      id: "gasto_diseno_aceptacion",
      titulo: "Gasto de diseño distinto del QMP",
      estado: "ADVERTENCIA",
      detalle: q.pendientes.join(" "),
      referencia: "Art. 52 b.d",
    });
  }

  // ── Medidor ──
  const sel = seleccionMedidor({ consumoDiarioM3: p.consumoMaxDiarioM3, qmpLmin: q.qmp });
  if (sel.segunFabricante) {
    out.push({ id: "medidor", titulo: "Medidor", estado: "ADVERTENCIA", detalle: sel.nota, referencia: "Art. 52 c.b" });
  } else {
    const m = sel.medidor!;
    const jm = perdidaMedidorMca(q.qmp, m.cM3Dia);
    out.push({ id: "medidor", titulo: "Medidor requerido", estado: "INFO", detalle: `Ø${sel.diametroMm} mm (por consumo ${sel.porConsumoMm ?? "—"} mm, por QMP ${sel.porQMPMm ?? "—"} mm) · pérdida K = ${jm.toFixed(2)} m.c.a.`, referencia: "Art. 52 c.a-c.b" });
    if (p.medidorProyectadoMm !== undefined) {
      out.push(chk("medidor_proy", "Medidor proyectado", p.medidorProyectadoMm >= (sel.diametroMm ?? 0), `Ø${p.medidorProyectadoMm} mm ≥ Ø${sel.diametroMm} mm requerido.`, `Ø${p.medidorProyectadoMm} mm < Ø${sel.diametroMm} mm requerido.`, "Art. 52 c.b"));
    }
  }

  // ── Presiones ──
  if (p.presionLlavePasoMca !== undefined) {
    out.push(chk("p_llave", "Presión tras llave de paso del medidor", p.presionLlavePasoMca >= P_MIN_LLAVE_PASO_MCA, `${p.presionLlavePasoMca.toFixed(1)} m.c.a. ≥ 14 m.c.a.`, `${p.presionLlavePasoMca.toFixed(1)} m.c.a. < 14 m.c.a.: el prestador debe justificar la excepción (NCh 2485).`, "Art. 52 f", "ADVERTENCIA"));
  }
  out.push(
    p.abastecimiento === "MECANICO"
      ? { id: "p_art", titulo: "Presión en artefacto más desfavorable", estado: "INFO", detalle: `Mínimo ${presionMinArtefactoMca("MECANICO")} m.c.a. y máximo ${P_MAX_ELEVACION_MECANICA_MCA} m.c.a. con medios mecánicos.`, referencia: "Art. 52 d.a · NCh 2485 §5.6.2" }
      : { id: "p_art", titulo: "Presión mínima en artefacto más desfavorable", estado: "INFO", detalle: `Mínimo ${presionMinArtefactoMca("MATRIZ")} m.c.a. desde la red pública (el RIDAA deja la cifra en blanco y remite a la NCh 2485). Sin presión máxima normativa desde la matriz.`, referencia: "Art. 52 d.a · NCh 2485 §5.6.1" },
  );

  // ── Estanques ──
  const consMedio = p.consumoMedioDiarioM3 ?? p.consumoMaxDiarioM3;
  const est = capacidadMinimaEstanques({ pisos: p.pisos, consumoMedioDiarioM3: consMedio, hospitalario: p.hospitalario });
  if (est.aplica) {
    if (p.estanqueTotalM3 !== undefined) {
      out.push(chk("estanque_total", "Capacidad total de estanques", p.estanqueTotalM3 > est.totalMinM3 - 1e-9, `${p.estanqueTotalM3} m³ ≥ ${est.totalMinM3.toFixed(1)} m³.`, `${p.estanqueTotalM3} m³ < ${est.totalMinM3.toFixed(1)} m³ mínimo.`, p.hospitalario ? "Art. 56" : "Art. 55"));
    } else {
      out.push({ id: "estanque_total", titulo: "Capacidad total de estanques", estado: "ADVERTENCIA", detalle: `Se exige ≥ ${est.totalMinM3.toFixed(1)} m³ (${est.fundamento}) — no se informó el volumen proyectado.`, referencia: p.hospitalario ? "Art. 56" : "Art. 55" });
    }
    if (p.estanqueSuperiorM3 !== undefined) {
      out.push(chk("estanque_sup", "Estanque superior", p.estanqueSuperiorM3 > est.superiorMinM3 - 1e-9, `${p.estanqueSuperiorM3} m³ ≥ ${est.superiorMinM3.toFixed(1)} m³ (5 %).`, `${p.estanqueSuperiorM3} m³ < ${est.superiorMinM3.toFixed(1)} m³ (5 % del consumo medio).`, "Art. 55"));
    }
  }
  if (p.estanqueUnitarioM3 !== undefined) {
    const nmin = compartimentosMinimos(p.estanqueUnitarioM3);
    out.push({ id: "estanque_comp", titulo: "Compartimentos del estanque", estado: nmin > 1 ? "ADVERTENCIA" : "INFO", detalle: nmin > 1 ? "Estanque ≥ 20 m³: dividir en dos o más compartimentos." : "Un compartimento es suficiente (< 20 m³).", referencia: "Art. 60" });
  }

  // ── Cobre mínimo ──
  if (p.diametroCobreMinimoProyectadoMm !== undefined) {
    const n = p.artefactos.reduce((s, a) => s + a.cantidad, 0);
    const dmin = diametroMinimoCobreMm(n);
    out.push(chk("cobre_min", "Diámetro mínimo de cobre", p.diametroCobreMinimoProyectadoMm >= dmin, `Ø${p.diametroCobreMinimoProyectadoMm} mm ≥ Ø${dmin} mm.`, `Ø${p.diametroCobreMinimoProyectadoMm} mm < Ø${dmin} mm (13 mm para un artefacto, 19 mm para dos o más).`, "Art. 52 a"));
  }

  // ── Alcantarillado ──
  for (const t of p.tramosAlcantarillado ?? []) {
    if (t.esUnionDomiciliaria) {
      out.push(chk(`ud_d_${t.nombre}`, `${t.nombre}: unión domiciliaria Ø`, t.diametroMm >= DIAM_MIN_UD_MM, `Ø${t.diametroMm} mm ≥ 100 mm.`, `Ø${t.diametroMm} mm < 100 mm.`, "Art. 87"));
      out.push(chk(`ud_p_${t.nombre}`, `${t.nombre}: pendiente de unión domiciliaria`, t.pendientePct >= 3 && t.pendientePct <= PEND_UD_MAX, `${t.pendientePct} % dentro de 3–33 %.`, `${t.pendientePct} % fuera de 3–33 % (mínimo 1 % sólo con justificación).`, "Art. 88", t.pendientePct >= 1 && t.pendientePct <= PEND_UD_MAX ? "ADVERTENCIA" : "NO_CUMPLE"));
      continue;
    }
    const cap = capacidadHorizontalUEH(t.diametroMm, t.pendientePct, t.tipo ?? "PRINCIPAL");
    out.push(chk(`cap_${t.nombre}`, `${t.nombre}: capacidad`, cap.capacidadUEH >= t.uehAcumuladas && cap.capacidadUEH > 0, `${t.uehAcumuladas} UEH ≤ ${cap.capacidadUEH} UEH (Ø${cap.nominalMm}, ${cap.pendienteTabla} %${cap.celdaDudosa ? ", celda dudosa: valor conservador" : ""}).`, cap.motivo ?? `${t.uehAcumuladas} UEH > ${cap.capacidadUEH} UEH (Ø${cap.nominalMm}, ${cap.pendienteTabla} %).`, "Anexo 6-B"));
    const minOk = t.pendientePct >= PEND_MIN_NORMAL || (t.enLosa === true && t.pendientePct >= PEND_MIN_ESPECIAL);
    out.push(chk(`pend_${t.nombre}`, `${t.nombre}: pendiente`, minOk && t.pendientePct <= PEND_MAX, `${t.pendientePct} % dentro de 3–15 %.`, t.pendientePct > PEND_MAX ? `${t.pendientePct} % > 15 %.` : t.pendientePct >= PEND_MIN_ESPECIAL ? `${t.pendientePct} % < 3 %: sólo admisible en losas o casos especiales justificados (mín. 1 %).` : `${t.pendientePct} % < 1 %.`, "Art. 88", t.pendientePct >= PEND_MIN_ESPECIAL && t.pendientePct <= PEND_MAX ? "ADVERTENCIA" : "NO_CUMPLE"));
  }
  const tr = p.tramosAlcantarillado ?? [];
  for (let i = 1; i < tr.length; i++) {
    if (tr[i].diametroMm < tr[i - 1].diametroMm && !tr[i].esUnionDomiciliaria) {
      out.push({ id: `red_${i}`, titulo: `${tr[i].nombre}: reducción de diámetro aguas abajo`, estado: "NO_CUMPLE", detalle: `Ø${tr[i - 1].diametroMm} → Ø${tr[i].diametroMm} mm. No se admite disminución aguas abajo.`, referencia: "Art. 87" });
    }
  }
  for (const c of p.camaras ?? []) {
    const dmax = distanciaMaxCamarasM(c.diametroMm);
    out.push(chk(`cam_${c.nombre}`, `${c.nombre}: distancia a la siguiente cámara`, c.longitudTramoM <= dmax, `${c.longitudTramoM} m ≤ ${dmax} m.`, `${c.longitudTramoM} m > ${dmax} m máximo para Ø${c.diametroMm}.`, "Art. 92"));
  }
  for (const d of p.descargas ?? []) {
    const r = verificarDescarga({ diametroMm: d.diametroMm, pisos: p.pisos, uehTotal: d.uehTotal, uehPorPisoMax: d.uehPorPisoMax });
    out.push({ id: `desc_${d.nombre}`, titulo: `${d.nombre}: descarga vertical`, estado: r.ok ? "CUMPLE" : "NO_CUMPLE", detalle: r.ok ? `${d.uehTotal} UEH ≤ ${r.capacidad.totalMax} UEH.` : r.errores.join(" "), referencia: "Anexo 6-A" });
  }
  if (requiereDescompresion(p.pisos)) {
    out.push({ id: "descompresion", titulo: "Tubería de descompresión", estado: "ADVERTENCIA", detalle: "Edificio de 9 a 14 pisos: colocar tubería de descompresión (Anexos 8-A/8-B).", referencia: "Art. 98" });
  } else if (p.pisos > 14) {
    out.push({ id: "descompresion", titulo: "Edificio de más de 14 pisos", estado: "ADVERTENCIA", detalle: "El reglamento sólo regula la descompresión hasta 14 pisos: requiere solución especial certificada.", referencia: "Arts. 98-99" });
  }

  // referencia a consumos
  out.push({ id: "anexo4", titulo: "Consumos del Anexo 4", estado: "INFO", detalle: `Valores referenciales; ${ANEXO_4_CONSUMOS.length} tipos de recinto disponibles (la SISS puede modificarlos; el proyectista puede justificar otros).`, referencia: "Art. 52 c.b · Anexo 4" });

  return out;
}

export function resumenChequeos(c: ChequeoRIDAA[]): { cumple: number; noCumple: number; advertencia: number; info: number } {
  return {
    cumple: c.filter((x) => x.estado === "CUMPLE").length,
    noCumple: c.filter((x) => x.estado === "NO_CUMPLE").length,
    advertencia: c.filter((x) => x.estado === "ADVERTENCIA").length,
    info: c.filter((x) => x.estado === "INFO").length,
  };
}
