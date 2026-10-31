/**
 * Verificador de proyecto contra los pliegos RIC (Decreto N°8/2019, Res. Ex.
 * SEC N°33.877/2020). Función pura: recibe los datos declarados del proyecto
 * y devuelve cada exigencia con su pliego y numeral, y si cumple.
 *
 * Cubre las exigencias de diseño verificables con datos de proyecto: RIC N°02
 * (tableros), N°03 (alimentadores), N°05/N°06 (protección y tierra), N°10
 * (viviendas, comercio y oficinas), N°14 (eficiencia energética) y N°18
 * (contenido del proyecto y la memoria). No reemplaza la revisión del
 * instalador responsable.
 */

import {
  evaluarTierraServicio,
  type CondicionesTierraServicio,
} from "./tierra";
import {
  detalleCaidaTotal,
  detalleCaidaTramos,
  FUENTE_CAIDA_TRAMO,
  LIMITE_CAIDA_TRAMO_PCT,
  LIMITE_CAIDA_TOTAL_PCT,
  verificarCaidaAcumulada,
  type CaidaCircuitoEntrada,
} from "./caidaTension";
import {
  verificarSubestacionRIC13,
  type DatosSubestacion,
} from "./subestaciones";
import { verificarEmergenciaRIC08, type DatosEmergencia } from "./emergencia";
import {
  verificarAutogeneracionRIC09,
  type DatosAutogeneracion,
} from "./autogeneracion";
import {
  verificarAmbienteExplosivoRIC12,
  type DatosAmbienteExplosivo,
} from "./ambientesExplosivos";
import {
  verificarInstalacionesEspecialesRIC11,
  type DatosInstalacionesEspeciales,
} from "./instalacionesEspeciales";
import { verificarIRVERIC15, type DatosIRVE } from "./recargaVE";
import {
  verificarPuestaEnServicioRIC19,
  type DatosPuestaEnServicio,
} from "./puestaEnServicio";
import {
  verificarSubsistemaDistribucionRIC16,
  type DatosSubsistemaDistribucion,
} from "./distribucion";
import {
  verificarMantenimientoRIC17,
  exigeProgramaSeguridadElectrica,
  type DatosMantenimiento,
} from "./mantenimiento";

export type TipoInstalacion =
  | "VIVIENDA"
  | "EDIFICIO_VIVIENDAS"
  | "OFICINA"
  | "LOCAL_COMERCIAL"
  | "INDUSTRIAL"
  | "LOCAL_REUNION"
  | "AMBIENTE_EXPLOSIVO"
  | "OTRO";

export type EsquemaTierra = "TN-S" | "TN-C-S" | "TN-C" | "TT" | "IT";
export type TipoCircuito =
  | "ILUMINACION"
  | "ENCHUFES"
  | "MIXTO"
  | "COCINA_LAVADERO"
  | "HORNO_COCINA"
  | "FUERZA"
  | "CLIMA"
  | "OTRO";
export type TipoRecinto =
  | "DORMITORIO"
  | "LIVING"
  | "COMEDOR"
  | "SALA_ESTAR"
  | "COCINA"
  | "BANO"
  | "LAVADERO"
  | "OTRO";
export type UbicacionTablero =
  "INTERIOR" | "EXTERIOR_BAJO_TECHO" | "INTEMPERIE" | "HUMEDO_MOJADO";

export interface CircuitoProyecto {
  id: string;
  tipo: TipoCircuito;
  /** Corriente nominal de la protección (A). */
  inA: number;
  seccionMm2: number;
  diferencial30mA: boolean;
  /** Caída de tensión del circuito final (%), calculada por el motor del cuadro de cargas. */
  caidaTensionPct?: number;
}

export interface RecintoProyecto {
  nombre: string;
  tipo: TipoRecinto;
  superficieM2: number;
  perimetroM: number;
  centrosIluminacion: number;
  enchufesDobleTriple: number;
}

export interface TableroProyecto {
  omnipolarGeneral: boolean;
  lucesPilotoPorFase: boolean;
  instrumentosVyI: boolean;
  /** Espacio libre de ampliación (%) por tipo de servicio. */
  reservaPct: number;
  gradoIP: number; // 2 dígitos, p. ej. 44, 54; para IPX4 usar 4 y marcar `ipPrimerDigito: 0`
  ubicacion: UbicacionTablero;
  alturaDispositivosMinM?: number;
  alturaDispositivosMaxM?: number;
  /** Distancia al equipo de medida (m) para exigir tablero general (6.5.2). */
  distanciaMedidorM?: number;
  cantidadTablerosDistribucion?: number;
  tieneTableroGeneral?: boolean;
}

export interface ProyectoRIC {
  tipo: TipoInstalacion;
  nuevo: boolean;
  superficieM2: number;
  /** Superficie total construida del edificio (m²), para RIC N°14. */
  superficieConstruidaTotalM2?: number;
  potenciaInstaladaKw: number;
  empalmeMT: boolean;
  esquemaTierra: EsquemaTierra;
  empalmeAmp?: number;
  alimentadorSeccionMm2?: number;
  caidaAlimentadorPct?: number;
  caidaDerivacionPct?: number;
  resistenciaTierraServicioOhm?: number;
  /**
   * Declaraciones para las excepciones de la tierra de servicio (RIC N°06
   * 6.2). Sin declarar → «verificar»; la excepción nunca se da por acreditada.
   */
  tierraServicio?: Pick<
    CondicionesTierraServicio,
    | "esquemaNeutralizacion"
    | "generalCorteOmnipolar"
    | "diferencialAlimentadores300mA"
    | "proteccionSobretension"
  >;
  /** Proyecto de un conjunto habitacional (RIC N°18 6.2.1.2), aunque el tipo sea vivienda. */
  conjuntoHabitacional?: boolean;
  /** Hay horno o cocina eléctrica. */
  hornoCocinaElectrica?: boolean;
  circuitos: CircuitoProyecto[];
  tablero: TableroProyecto;
  recintos?: RecintoProyecto[];
  /** Datos de memoria (RIC N°18 6.2.3.2.8) */
  memoria?: {
    analisisCargas?: boolean;
    cortocircuito?: boolean;
    coordinacionSelectividad?: boolean;
    calculoIluminacion?: boolean;
    disenoTierraConMedicion?: boolean;
  };
  /**
   * Bloques opcionales por pliego (RIC N°08, 09, 11, 12, 13, 15, 16, 17 y 19).
   * Un bloque ausente no se verifica; en ese caso, cuando el tipo de
   * instalación o la potencia lo sugieren, el verificador agrega un aviso
   * «verificar» que indica qué pliego falta revisar. Jamás se da por cumplido
   * un pliego cuyos datos no se declararon.
   */
  pliegos?: {
    /** Bloques editables: un formulario incompleto se conserva y se informa como verificar. */
    subestacion?: Partial<DatosSubestacion>;
    emergencia?: Partial<DatosEmergencia>;
    autogeneracion?: Partial<DatosAutogeneracion>;
    ambienteExplosivo?: Partial<DatosAmbienteExplosivo>;
    especiales?: Partial<DatosInstalacionesEspeciales>;
    irve?: Partial<DatosIRVE>;
    puestaEnServicio?: Partial<DatosPuestaEnServicio>;
    subsistemaDistribucion?: Partial<DatosSubsistemaDistribucion>;
    mantenimiento?: Partial<
      Omit<DatosMantenimiento, "potenciaKw" | "empalmeMT" | "uso">
    > & { uso?: DatosMantenimiento["uso"] };
  };
}

export type EstadoRegla = "cumple" | "incumple" | "verificar" | "no_aplica";
export type Severidad = "bloqueante" | "advertencia" | "informativa";

export interface HallazgoRIC {
  id: string;
  pliego: string;
  numeral: string;
  severidad: Severidad;
  estado: EstadoRegla;
  exigencia: string;
  detalle: string;
}

function h(
  id: string,
  pliego: string,
  numeral: string,
  severidad: Severidad,
  exigencia: string,
  ok: boolean | null,
  detalle: string,
): HallazgoRIC {
  return {
    id,
    pliego,
    numeral,
    severidad,
    exigencia,
    estado: ok === null ? "no_aplica" : ok ? "cumple" : "incumple",
    detalle,
  };
}

/** ¿Aplica RIC N°14 (eficiencia energética de edificios)? — N°14 2.3. */
export function aplicaRicN14(p: ProyectoRIC): boolean {
  const total = p.superficieConstruidaTotalM2 ?? p.superficieM2;
  if (p.tipo === "VIVIENDA" && p.superficieM2 < 300) return false; // 2.3.2
  if ((p.tipo === "EDIFICIO_VIVIENDAS" || p.tipo === "OFICINA") && total < 2500)
    return false; // 2.3.1
  if (p.tipo === "INDUSTRIAL" || p.tipo === "AMBIENTE_EXPLOSIVO") return false;
  return p.nuevo;
}

/** Lo mínimo del proyecto que usa RIC N°18 6.2.1 (permite evaluarlo antes de tener todo el proyecto). */
export type EntradaMemoriaExplicativa = Pick<
  ProyectoRIC,
  "tipo" | "potenciaInstaladaKw" | "empalmeMT" | "conjuntoHabitacional"
>;

export interface CriterioMemoria {
  numeral: "6.2.1.1" | "6.2.1.2" | "6.2.1.3" | "6.2.1.4";
  criterio: string;
  aplica: boolean;
  detalle: string;
}

/**
 * RIC N°18 6.2.1 — los cuatro criterios que hacen obligatoria la memoria
 * explicativa, evaluados uno por uno (no solo la potencia):
 *  6.2.1.1 potencia declarada > 10 kW; 6.2.1.2 edificios y conjuntos
 *  habitacionales, sin importar la potencia; 6.2.1.3 locales de reunión de
 *  personas y ambientes explosivos; 6.2.1.4 empalme en media tensión.
 */
export function criteriosMemoriaExplicativa(
  p: EntradaMemoriaExplicativa,
): CriterioMemoria[] {
  const edificio = p.tipo === "EDIFICIO_VIVIENDAS" || !!p.conjuntoHabitacional;
  const reunion = p.tipo === "LOCAL_REUNION";
  const explosivo = p.tipo === "AMBIENTE_EXPLOSIVO";
  return [
    {
      numeral: "6.2.1.1",
      criterio: "Potencia declarada superior a 10 kW",
      aplica: p.potenciaInstaladaKw > 10,
      detalle: `${p.potenciaInstaladaKw} kW declarados.`,
    },
    {
      numeral: "6.2.1.2",
      criterio: "Edificios y conjuntos habitacionales, sin importar la potencia",
      aplica: edificio,
      detalle: edificio
        ? p.tipo === "EDIFICIO_VIVIENDAS"
          ? "Edificio de viviendas."
          : "Conjunto habitacional declarado."
        : "No es edificio ni conjunto habitacional.",
    },
    {
      numeral: "6.2.1.3",
      criterio: "Locales de reunión de personas y ambientes explosivos",
      aplica: reunion || explosivo,
      detalle: reunion
        ? "Local de reunión de personas."
        : explosivo
          ? "Ambiente explosivo."
          : "No clasificado como tal.",
    },
    {
      numeral: "6.2.1.4",
      criterio: "Empalme en media tensión",
      aplica: p.empalmeMT,
      detalle: p.empalmeMT ? "Empalme MT declarado." : "Empalme en baja tensión.",
    },
  ];
}

/** ¿Se exige memoria explicativa? — RIC N°18 6.2.1 (delegado en los cuatro criterios). */
export function exigeMemoriaExplicativa(p: EntradaMemoriaExplicativa): {
  exige: boolean;
  motivos: string[];
} {
  const m = criteriosMemoriaExplicativa(p)
    .filter((c) => c.aplica)
    .map((c) => `${c.numeral}: ${c.criterio.toLowerCase()}`);
  return { exige: m.length > 0, motivos: m };
}

export function verificarProyectoRIC(p: ProyectoRIC): HallazgoRIC[] {
  const out: HallazgoRIC[] = [];
  const t = p.tablero;
  const n = p.circuitos.length;
  const esVivienda = p.tipo === "VIVIENDA";
  const esLocal = p.tipo === "OFICINA" || p.tipo === "LOCAL_COMERCIAL";

  // ── RIC N°10 5.2 — viviendas ────────────────────────────────────────────
  if (esVivienda) {
    out.push(
      h(
        "N10-5.2-empalme",
        "RIC N°10",
        "5.2",
        "bloqueante",
        "Empalme con protección ≥ 25 A y alimentador ≥ 4 mm²",
        p.empalmeAmp === undefined || p.alimentadorSeccionMm2 === undefined
          ? null
          : p.empalmeAmp >= 25 && p.alimentadorSeccionMm2 >= 4,
        `Empalme ${p.empalmeAmp ?? "—"} A, alimentador ${p.alimentadorSeccionMm2 ?? "—"} mm².`,
      ),
    );
    out.push(
      h(
        "N10-5.2-omnipolar",
        "RIC N°10",
        "5.2 a) · 5.1.3.3",
        "bloqueante",
        "Protección general de corte omnipolar (no cuenta la del medidor)",
        t.omnipolarGeneral,
        t.omnipolarGeneral
          ? "Declarada."
          : "Falta el interruptor general omnipolar en el tablero.",
      ),
    );
    const minCirc = p.superficieM2 < 30 ? 2 : 3;
    out.push(
      h(
        "N10-5.2-circuitos",
        "RIC N°10",
        "5.2 b)",
        "bloqueante",
        `Mínimo ${minCirc} circuitos (vivienda ${p.superficieM2 < 30 ? "< 30 m²" : "≥ 30 m²"})`,
        n >= minCirc,
        `${n} circuito(s) proyectado(s).`,
      ),
    );
    const sinDif = p.circuitos.filter((c) => !c.diferencial30mA);
    out.push(
      h(
        "N10-5.2-diferencial",
        "RIC N°10",
        "5.2 c) · 5.1.3.5",
        "bloqueante",
        "Todos los circuitos con protector diferencial ≤ 30 mA y protección de sobrecarga/cortocircuito",
        sinDif.length === 0,
        sinDif.length
          ? `Sin diferencial: ${sinDif.map((c) => c.id).join(", ")}.`
          : "Todos protegidos.",
      ),
    );
    const coc = p.circuitos.find((c) => c.tipo === "COCINA_LAVADERO");
    out.push(
      h(
        "N10-5.2-cocina",
        "RIC N°10",
        "5.2 d)",
        "bloqueante",
        "Circuito exclusivo de enchufes de cocina y/o lavadero, capacidad ≥ 16 A",
        !!coc && coc.inA >= 16,
        coc
          ? `Circuito ${coc.id}: ${coc.inA} A.`
          : "No hay circuito exclusivo de cocina/lavadero.",
      ),
    );
    if (p.hornoCocinaElectrica) {
      const horno = p.circuitos.find((c) => c.tipo === "HORNO_COCINA");
      out.push(
        h(
          "N10-5.2-horno",
          "RIC N°10",
          "5.2 e)",
          "bloqueante",
          "Circuito independiente para horno/cocina eléctrica, capacidad ≥ 16 A",
          !!horno && horno.inA >= 16,
          horno
            ? `Circuito ${horno.id}: ${horno.inA} A.`
            : "Falta el circuito adicional para el horno/cocina eléctrica.",
        ),
      );
    }
    out.push(
      h(
        "N10-5.2-tns",
        "RIC N°10",
        "5.2 f)",
        "bloqueante",
        "Esquema de conexión a tierra TN-S",
        p.esquemaTierra === "TN-S",
        `Esquema declarado: ${p.esquemaTierra}.`,
      ),
    );
  }

  // ── Centros por recinto (viviendas, N10 5.2) ────────────────────────────
  if (esVivienda && p.recintos?.length) {
    for (const r of p.recintos) {
      if (
        [
          "DORMITORIO",
          "COCINA",
          "BANO",
          "LIVING",
          "COMEDOR",
          "SALA_ESTAR",
        ].includes(r.tipo)
      ) {
        const minLuz = r.superficieM2 > 10 ? 2 : 1;
        out.push(
          h(
            `N10-5.2-luz-${r.nombre}`,
            "RIC N°10",
            "5.2 (centros) a)",
            "bloqueante",
            `${r.nombre}: ≥ ${minLuz} centro(s) de iluminación (${r.superficieM2 > 10 ? "> 10 m²" : "≤ 10 m²"})`,
            r.centrosIluminacion >= minLuz,
            `${r.centrosIluminacion} proyectado(s).`,
          ),
        );
      }
      if (["DORMITORIO", "LIVING", "COMEDOR", "SALA_ESTAR"].includes(r.tipo)) {
        const minEnch = Math.max(1, Math.ceil(r.perimetroM / 8));
        out.push(
          h(
            `N10-5.2-ench-${r.nombre}`,
            "RIC N°10",
            "5.2 (centros) b)",
            "bloqueante",
            `${r.nombre}: ≥ ${minEnch} enchufe(s) doble/triple (1 por cada 8 m de perímetro o fracción)`,
            r.enchufesDobleTriple >= minEnch,
            `${r.enchufesDobleTriple} proyectado(s).`,
          ),
        );
      }
      if (r.tipo === "COCINA") {
        out.push(
          h(
            `N10-5.2-ench-${r.nombre}`,
            "RIC N°10",
            "5.2 (centros) c)",
            "bloqueante",
            `${r.nombre}: ≥ 3 enchufes doble/triple 10/16 A`,
            r.enchufesDobleTriple >= 3,
            `${r.enchufesDobleTriple} proyectado(s).`,
          ),
        );
      }
      if (r.tipo === "LAVADERO") {
        out.push(
          h(
            `N10-5.2-ench-${r.nombre}`,
            "RIC N°10",
            "5.2 (centros) d)",
            "bloqueante",
            `${r.nombre}: ≥ 1 enchufe doble/triple 10/16 A`,
            r.enchufesDobleTriple >= 1,
            `${r.enchufesDobleTriple} proyectado(s).`,
          ),
        );
      }
    }
  }

  // ── RIC N°10 5.3 — locales comerciales y oficinas ───────────────────────
  if (esLocal) {
    const sinDif = p.circuitos.filter((c) => !c.diferencial30mA);
    out.push(
      h(
        "N10-5.3-diferencial",
        "RIC N°10",
        "5.3",
        "bloqueante",
        "Todos los circuitos (iluminación y enchufes) con diferencial ≤ 30 mA",
        sinDif.length === 0,
        sinDif.length
          ? `Sin diferencial: ${sinDif.map((c) => c.id).join(", ")}.`
          : "Todos protegidos.",
      ),
    );
    const mixtos = p.circuitos.filter((c) => c.tipo === "MIXTO");
    out.push(
      h(
        "N10-5.3-exclusivos",
        "RIC N°10",
        "5.3",
        "bloqueante",
        "Circuitos exclusivos de enchufes y exclusivos de iluminación",
        mixtos.length === 0,
        mixtos.length
          ? `Circuitos mixtos: ${mixtos.map((c) => c.id).join(", ")}.`
          : "Separados.",
      ),
    );
    const totalEnch = (p.recintos ?? []).reduce(
      (s, r) => s + r.enchufesDobleTriple,
      0,
    );
    if (p.recintos?.length) {
      if (p.tipo === "LOCAL_COMERCIAL") {
        const min = Math.max(3, Math.ceil(p.superficieM2 / 15));
        out.push(
          h(
            "N10-5.3-enchufes-local",
            "RIC N°10",
            "5.3",
            "bloqueante",
            `Local comercial: ≥ ${min} enchufes triples (1 por 15 m² o fracción, mínimo 3)`,
            totalEnch >= min,
            `${totalEnch} proyectado(s).`,
          ),
        );
      } else {
        const per = (p.recintos ?? []).reduce((s, r) => s + r.perimetroM, 0);
        const min =
          p.superficieM2 < 40
            ? Math.ceil(per / 6)
            : 5 + 3 * Math.ceil((p.superficieM2 - 40) / 40);
        out.push(
          h(
            "N10-5.3-enchufes-oficina",
            "RIC N°10",
            "5.3",
            "bloqueante",
            `Oficina: ≥ ${min} enchufes triples (${p.superficieM2 < 40 ? "1 por 6 m de perímetro" : "5 por los primeros 40 m² + 3 por cada 40 m² adicionales"})`,
            totalEnch >= min,
            `${totalEnch} proyectado(s).`,
          ),
        );
      }
    }
  }

  // ── RIC N°10 5.1.3.7 — diferenciales ────────────────────────────────────
  // (el detalle por diferencial lo hace el motor de tableros)

  // ── RIC N°02 — tableros ─────────────────────────────────────────────────
  const exigeOmni = n > 3;
  out.push(
    h(
      "N02-6.6.2",
      "RIC N°02",
      "6.6.2",
      "bloqueante",
      "Tablero de distribución con interruptor general omnipolar (excepto domiciliarios de hasta 3 circuitos)",
      exigeOmni ? t.omnipolarGeneral : null,
      exigeOmni
        ? t.omnipolarGeneral
          ? "Declarado."
          : `Con ${n} circuitos es obligatorio.`
        : "≤ 3 circuitos: exceptuado.",
    ),
  );
  out.push(
    h(
      "N02-6.2.14",
      "RIC N°02",
      "6.2.14",
      "bloqueante",
      "Indicador visual / luz piloto de presencia de energía en cada fase (excepto domiciliarios ≤ 3 circuitos)",
      exigeOmni ? t.lucesPilotoPorFase : null,
      exigeOmni
        ? t.lucesPilotoPorFase
          ? "Declarada."
          : "Falta luz piloto por fase."
        : "≤ 3 circuitos: exceptuado.",
    ),
  );
  out.push(
    h(
      "N02-6.6.1",
      "RIC N°02",
      "6.6.1",
      "bloqueante",
      "Máximo 25 circuitos por protección general",
      n <= 25,
      `${n} circuito(s).`,
    ),
  );
  const itm = p.empalmeAmp ?? 0;
  if (itm >= 100) {
    out.push(
      h(
        "N02-6.2.13",
        "RIC N°02",
        "6.2.13",
        "bloqueante",
        "Tableros ≥ 100 A con instrumentos de tensión y corriente por fase",
        t.instrumentosVyI,
        t.instrumentosVyI ? "Declarados." : "Faltan instrumentos.",
      ),
    );
  }
  if (p.nuevo) {
    out.push(
      h(
        "N02-6.1.16.3",
        "RIC N°02",
        "6.1.16.3",
        "bloqueante",
        "Instalación nueva: reserva ≥ 25 % por tipo de servicio (barras y riel DIN)",
        t.reservaPct >= 25,
        `Reserva declarada: ${t.reservaPct} %.`,
      ),
    );
  }
  const ipMin =
    t.ubicacion === "INTERIOR"
      ? 41
      : t.ubicacion === "EXTERIOR_BAJO_TECHO"
        ? 44
        : t.ubicacion === "INTEMPERIE"
          ? 54
          : 44;
  const ipTxt =
    t.ubicacion === "HUMEDO_MOJADO"
      ? "IPX4 como mínimo"
      : `IP ${ipMin} como mínimo`;
  out.push(
    h(
      "N02-6.1.21",
      "RIC N°02",
      "6.1.21.2–6.1.21.5",
      "bloqueante",
      `Grado de protección del tablero (${t.ubicacion.toLowerCase().replace(/_/g, " ")}): ${ipTxt}`,
      t.gradoIP >= ipMin ||
        (t.ubicacion === "HUMEDO_MOJADO" && t.gradoIP % 10 >= 4),
      `Declarado IP ${t.gradoIP}.`,
    ),
  );
  if (
    t.alturaDispositivosMinM !== undefined &&
    t.alturaDispositivosMaxM !== undefined
  ) {
    out.push(
      h(
        "N02-6.1.22",
        "RIC N°02",
        "6.1.22",
        "bloqueante",
        "Dispositivos de comando entre 0,45 m y 2,0 m sobre el piso terminado",
        t.alturaDispositivosMinM >= 0.45 && t.alturaDispositivosMaxM <= 2.0,
        `Mín ${t.alturaDispositivosMinM} m · Máx ${t.alturaDispositivosMaxM} m.`,
      ),
    );
  }
  if ((t.cantidadTablerosDistribucion ?? 1) > 1) {
    out.push(
      h(
        "N02-6.5.1",
        "RIC N°02",
        "6.5.1",
        "bloqueante",
        "Más de un tablero de distribución: se exige tablero general",
        !!t.tieneTableroGeneral,
        t.tieneTableroGeneral ? "Declarado." : "Falta el tablero general.",
      ),
    );
  } else if ((t.distanciaMedidorM ?? 0) > 30) {
    out.push(
      h(
        "N02-6.5.2",
        "RIC N°02",
        "6.5.2",
        "bloqueante",
        "Tablero de distribución a más de 30 m del medidor: se exige tablero general",
        !!t.tieneTableroGeneral,
        t.tieneTableroGeneral ? "Declarado." : "Falta el tablero general.",
      ),
    );
  }

  // ── RIC N°03 — alimentadores ────────────────────────────────────────────
  if (p.alimentadorSeccionMm2 !== undefined) {
    out.push(
      h(
        "N03-5.1.2",
        "RIC N°03",
        "5.1.2 · RIC N°04 5.4",
        "bloqueante",
        "Sección mínima del alimentador: 4 mm²",
        p.alimentadorSeccionMm2 >= 4,
        `${p.alimentadorSeccionMm2} mm².`,
      ),
    );
  }
  const n14 = aplicaRicN14(p);
  const limAlim = n14 ? 2 : 3;
  const limDeriv = 3;
  if (p.caidaAlimentadorPct !== undefined) {
    out.push(
      h(
        "N03-5.1.3",
        n14 ? "RIC N°14" : "RIC N°03",
        n14 ? "5.1.1" : "5.1.3",
        "bloqueante",
        `Caída de tensión del alimentador ≤ ${limAlim} %${n14 ? " (edificio sujeto a RIC N°14)" : ""}`,
        p.caidaAlimentadorPct <= limAlim,
        `${p.caidaAlimentadorPct.toFixed(2)} %.`,
      ),
    );
  }
  out.push(...hallazgosCaidaAcumulada(p, limAlim));
  if (n14 && p.caidaDerivacionPct !== undefined) {
    out.push(
      h(
        "N14-5.1.2",
        "RIC N°14",
        "5.1.2",
        "bloqueante",
        "Caída de tensión de derivaciones ≤ 3 % a carga nominal",
        p.caidaDerivacionPct <= limDeriv,
        `${p.caidaDerivacionPct.toFixed(2)} %.`,
      ),
    );
  }
  if (n14) {
    out.push(
      h(
        "N14-5.2",
        "RIC N°14",
        "5.2.1",
        "advertencia",
        "Medición separada: total, HVAC/ACS, iluminación interior y exterior, enchufes, sanitario y ascensores",
        null,
        "Aplica a este edificio: prever sub-medición y registro cada 15 min.",
      ),
    );
  }

  // ── RIC N°06 — tierra ───────────────────────────────────────────────────
  out.push(hallazgoTierraServicio(p));
  if (p.esquemaTierra === "TN-C") {
    out.push(
      h(
        "N05-8.7.6.4",
        "RIC N°05",
        "8.7.6.4",
        "bloqueante",
        "TN-C no admite protectores diferenciales; no usar donde se exigen",
        false,
        "El esquema TN-C es incompatible con los diferenciales que este reglamento exige.",
      ),
    );
  }

  // ── RIC N°18 — memoria ──────────────────────────────────────────────────
  const mem = exigeMemoriaExplicativa(p);
  out.push(
    h(
      "N18-6.2.1",
      "RIC N°18",
      "6.2.1",
      "informativa",
      "Memoria explicativa obligatoria",
      mem.exige ? true : null,
      mem.exige
        ? `Obligatoria (${mem.motivos.join("; ")}).`
        : "No obligatoria por potencia/tipo; se recomienda igualmente.",
    ),
  );
  if (mem.exige) {
    const m = p.memoria ?? {};
    out.push(
      h(
        "N18-6.2.3.2.1-7",
        "RIC N°18",
        "6.2.3.2.1–6.2.3.2.7",
        "advertencia",
        "Cálculos justificativos: cargas, corrientes, alimentadores/conductores, canalizaciones, caídas de tensión, distancias de seguridad y cortocircuito",
        !!(m.analisisCargas && m.cortocircuito),
        `Análisis de cargas: ${m.analisisCargas ? "sí" : "falta"} · Cortocircuito: ${m.cortocircuito ? "sí" : "falta (o nivel informado por la distribuidora)"}.`,
      ),
    );
    if (p.potenciaInstaladaKw > 20 || p.empalmeMT) {
      out.push(
        h(
          "N18-6.2.3.2.8-1",
          "RIC N°18",
          "6.2.3.2.8 (1)",
          "bloqueante",
          "> 20 kW o MT: estudio de coordinación y selectividad de protecciones",
          !!m.coordinacionSelectividad,
          m.coordinacionSelectividad ? "Incluido." : "Falta el estudio.",
        ),
      );
      out.push(
        h(
          "N18-6.2.3.2.8-2",
          "RIC N°18",
          "6.2.3.2.8 (2)",
          "bloqueante",
          "> 20 kW o MT: cálculos de iluminación",
          !!m.calculoIluminacion,
          m.calculoIluminacion ? "Incluidos." : "Faltan.",
        ),
      );
      out.push(
        h(
          "N18-6.2.3.2.8-3",
          "RIC N°18",
          "6.2.3.2.8 (3)",
          "bloqueante",
          "> 20 kW o MT: diseño de puesta a tierra con registro de mediciones de resistividad (Schlumberger o Wenner)",
          !!m.disenoTierraConMedicion,
          m.disenoTierraConMedicion
            ? "Incluido."
            : "Falta el diseño con mediciones.",
        ),
      );
    }
  }
  out.push(...verificarPliegosEspeciales(p));
  return out;
}

function conEstado(
  id: string,
  pliego: string,
  numeral: string,
  severidad: Severidad,
  exigencia: string,
  estado: EstadoRegla,
  detalle: string,
): HallazgoRIC {
  return { id, pliego, numeral, severidad, estado, exigencia, detalle };
}

/**
 * RIC N°03 5.1.3 — caída de cada circuito final (≤ 3 %, RIC N°10 5.1.5.2
 * remite a él) y caída total alimentador + circuito en el punto más
 * desfavorable (≤ 5 %). Usa las caídas que el motor calculó por circuito; si
 * no hay ninguna, la «ΔV derivación» declarada a mano.
 */
export function hallazgosCaidaAcumulada(
  p: ProyectoRIC,
  limiteAlimentadorPct = LIMITE_CAIDA_TRAMO_PCT,
): HallazgoRIC[] {
  const calculadas: CaidaCircuitoEntrada[] = p.circuitos
    .filter((c) => typeof c.caidaTensionPct === "number")
    .map((c) => ({ id: c.id, caidaPct: c.caidaTensionPct }));
  const entradas: CaidaCircuitoEntrada[] =
    calculadas.length > 0
      ? calculadas
      : p.caidaDerivacionPct !== undefined
        ? [{ id: "Derivación declarada", caidaPct: p.caidaDerivacionPct }]
        : [];
  const r = verificarCaidaAcumulada({
    caidaAlimentadorPct: p.caidaAlimentadorPct,
    circuitos: entradas,
    limiteAlimentadorPct,
  });
  const out: HallazgoRIC[] = [];
  if (calculadas.length > 0) {
    out.push(
      conEstado(
        "N10-5.1.5.2",
        "RIC N°10",
        "5.1.5.2 · RIC N°03 5.1.3",
        "bloqueante",
        `Caída de tensión de cada circuito final ≤ ${LIMITE_CAIDA_TRAMO_PCT} % (${FUENTE_CAIDA_TRAMO})`,
        r.estadoTramos,
        detalleCaidaTramos(r),
      ),
    );
  }
  out.push(
    conEstado(
      "N03-5.1.3-total",
      "RIC N°03",
      "5.1.3",
      "bloqueante",
      `Caída de tensión total (alimentador + circuito) en el punto más desfavorable ≤ ${LIMITE_CAIDA_TOTAL_PCT} %`,
      r.estadoTotal,
      detalleCaidaTotal(r),
    ),
  );
  return out;
}

/**
 * RIC N°06 6.1 / 6.2 — tierra de servicio con las excepciones completas. Las
 * condiciones que el proyectista no declaró quedan «verificar».
 */
export function hallazgoTierraServicio(p: ProyectoRIC): HallazgoRIC {
  const ts = p.tierraServicio ?? {};
  const esquemaTN = p.esquemaTierra.startsWith("TN");
  const r = evaluarTierraServicio({
    resistenciaOhm: p.resistenciaTierraServicioOhm,
    potenciaInstaladaKw: p.potenciaInstaladaKw,
    condiciones: {
      // RIC N°05 6.4: «Esquema TN – Neutralización». Un esquema TT o IT
      // declarado descarta la excepción aunque se haya marcado lo contrario.
      esquemaNeutralizacion: esquemaTN ? ts.esquemaNeutralizacion : false,
      // El general omnipolar marcado en el tablero cuenta como declaración;
      // sin marcar queda sin declarar (la casilla no distingue «no»).
      generalCorteOmnipolar:
        ts.generalCorteOmnipolar ?? (p.tablero.omnipolarGeneral ? true : undefined),
      diferencialAlimentadores300mA: ts.diferencialAlimentadores300mA,
      diferencialCircuitos30mA:
        p.circuitos.length === 0
          ? undefined
          : p.circuitos.every((c) => c.diferencial30mA),
      proteccionSobretension: ts.proteccionSobretension,
    },
  });
  return conEstado(
    "N06-6.1",
    "RIC N°06",
    r.numeral,
    "bloqueante",
    `Resistencia de la puesta a tierra de servicio ≤ ${r.limiteOhm} Ω`,
    r.estado,
    r.detalle,
  );
}

function aviso(
  id: string,
  pliego: string,
  numeral: string,
  exigencia: string,
  detalle: string,
): HallazgoRIC {
  return {
    id,
    pliego,
    numeral,
    severidad: "advertencia",
    estado: "verificar",
    exigencia,
    detalle,
  };
}

/** Pliegos que se activan por bloque declarado o por avisos automáticos según el tipo de instalación. */
function verificarPliegosEspeciales(p: ProyectoRIC): HallazgoRIC[] {
  const out: HallazgoRIC[] = [];
  const b = p.pliegos ?? {};

  if (b.subestacion) {
    const s = b.subestacion;
    if (
      s.tipo &&
      Number.isFinite(s.tensionNominalKv) &&
      Number.isFinite(s.potenciaTotalKva) &&
      s.aislante
    ) {
      out.push(...verificarSubestacionRIC13(s as DatosSubestacion));
    } else {
      out.push(
        aviso(
          "N13-datos",
          "RIC N°13",
          "6 · 13.6",
          "Completar los datos base de la subestación",
          "Faltan tipo, tensión nominal, potencia total o aislante del transformador; no se evalúa el bloque incompleto.",
        ),
      );
    }
  } else if (p.empalmeMT)
    out.push(
      aviso(
        "N13-aviso",
        "RIC N°13",
        "6 · 13.6",
        "Empalme en media tensión: subestación según RIC N°13",
        "Empalme MT declarado sin datos de subestación; completar el bloque de RIC N°13 (13.6: protección con interruptor automático o reconectador desde 500 kW).",
      ),
    );

  if (b.emergencia) {
    if (b.emergencia.destino)
      out.push(...verificarEmergenciaRIC08(b.emergencia as DatosEmergencia));
    else
      out.push(
        aviso(
          "N08-datos",
          "RIC N°08",
          "6.1",
          "Completar destino del sistema de emergencia",
          "Seleccione el destino del proyecto; el bloque incompleto queda por verificar.",
        ),
      );
  } else if (p.tipo === "LOCAL_REUNION")
    out.push(
      aviso(
        "N08-aviso",
        "RIC N°08",
        "6.1",
        "Locales de reunión: sistemas de emergencia",
        "Local de reunión de personas sin datos de emergencia; completar el bloque de RIC N°08.",
      ),
    );

  if (b.autogeneracion) {
    const a = b.autogeneracion;
    if (
      Number.isFinite(a.potenciaGeneracionKw) &&
      Number.isFinite(a.capacidadEmpalmeKw)
    ) {
      out.push(...verificarAutogeneracionRIC09(a as DatosAutogeneracion));
    } else {
      out.push(
        aviso(
          "N09-datos",
          "RIC N°09",
          "5.6 · 5.7 · 5.9",
          "Completar generación y capacidad de empalme",
          "Faltan potencia de generación o capacidad de empalme; no se evalúa el bloque incompleto.",
        ),
      );
    }
  }

  if (b.ambienteExplosivo)
    out.push(...verificarAmbienteExplosivoRIC12(b.ambienteExplosivo));
  else if (p.tipo === "AMBIENTE_EXPLOSIVO")
    out.push(
      aviso(
        "N12-aviso",
        "RIC N°12",
        "6.1 · 7.5",
        "Ambiente explosivo: clasificación de áreas, modos de protección y documentación",
        "Instalación en ambiente explosivo sin datos; completar el bloque de RIC N°12 (clasificación de zonas, equipos Ex, documentación).",
      ),
    );

  if (b.especiales)
    out.push(...verificarInstalacionesEspecialesRIC11(b.especiales));
  if (b.irve) {
    if (
      b.irve.servicio &&
      Array.isArray(b.irve.saves) &&
      b.irve.saves.length > 0
    ) {
      out.push(...verificarIRVERIC15(b.irve as DatosIRVE));
    } else {
      out.push(
        aviso(
          "N15-datos",
          "RIC N°15",
          "5 · 9 · 12",
          "Completar servicio y al menos un SAVE",
          "Seleccione el tipo de servicio y declare al menos un sistema de alimentación de vehículo eléctrico; no se evalúa el bloque incompleto.",
        ),
      );
    }
  }
  if (b.subsistemaDistribucion)
    out.push(...verificarSubsistemaDistribucionRIC16(b.subsistemaDistribucion));

  const usoMant =
    b.mantenimiento?.uso ??
    (p.tipo === "INDUSTRIAL"
      ? "INDUSTRIAL"
      : p.tipo === "LOCAL_REUNION"
        ? "LOCAL_REUNION"
        : p.tipo === "LOCAL_COMERCIAL" || p.tipo === "OFICINA"
          ? "COMERCIAL"
          : p.tipo === "VIVIENDA" || p.tipo === "EDIFICIO_VIVIENDAS"
            ? "VIVIENDA"
            : "OTRO");
  if (b.mantenimiento) {
    out.push(
      ...verificarMantenimientoRIC17({
        ...b.mantenimiento,
        uso: usoMant,
        potenciaKw: p.potenciaInstaladaKw,
        empalmeMT: p.empalmeMT,
        atmosferaExplosiva:
          b.mantenimiento.atmosferaExplosiva ?? p.tipo === "AMBIENTE_EXPLOSIVO",
      }),
    );
  } else if (
    exigeProgramaSeguridadElectrica({
      potenciaKw: p.potenciaInstaladaKw,
      empalmeMT: p.empalmeMT,
      uso: usoMant,
    })
  ) {
    out.push(
      aviso(
        "N17-aviso",
        "RIC N°17",
        "5.3",
        "Más de 300 kW o empalme MT (industrial, comercial, educacional, asistencial, reunión): programa de seguridad eléctrica",
        "Se exige programa de seguridad eléctrica con profesionales competentes; completar el bloque de RIC N°17.",
      ),
    );
  }

  if (b.puestaEnServicio)
    out.push(...verificarPuestaEnServicioRIC19(b.puestaEnServicio));
  return out;
}

export function resumenHallazgos(hs: HallazgoRIC[]) {
  const cuenta = (e: EstadoRegla) => hs.filter((x) => x.estado === e).length;
  const bloqueantes = hs.filter(
    (x) => x.estado === "incumple" && x.severidad === "bloqueante",
  ).length;
  return {
    total: hs.length,
    cumplen: cuenta("cumple"),
    incumplen: cuenta("incumple"),
    noAplican: cuenta("no_aplica"),
    /** Exigencias cuyos datos no fueron declarados: no cuentan como cumplidas. */
    porVerificar: cuenta("verificar"),
    bloqueantes,
    aprobado: bloqueantes === 0,
  };
}
