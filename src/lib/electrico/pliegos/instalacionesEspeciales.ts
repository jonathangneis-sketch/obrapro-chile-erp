/**
 * RIC N°11 — Instalaciones especiales (Res. Ex. SEC N°33.877/2020).
 * Se codifican las secciones 3 (centros asistenciales), 4 (recintos
 * educacionales), 5 (ambientes húmedos, mojados y sumergidos), 6 (locales con
 * bañera o ducha) y 16 (instalaciones provisionales). Las demás secciones del
 * pliego (grúas, ascensores, data center, agrícolas, cercos, minería,
 * flotantes, muelles, eventos, teatros, lugares públicos, letreros, deportivos
 * e inteligentes) no están codificadas: el verificador lo declara como
 * hallazgo informativo cuando el tipo de instalación lo sugiere.
 *
 * Los valores que dependen de figuras o de tablas con maquetación degradada en
 * el PDF (Tabla de volúmenes de baño 6.4.3) quedan en estado «verificar» hasta
 * cotejarlos con un ejemplar oficial legible.
 */

import { crearHallazgo as hz, mostrar } from "./hallazgoBase";
import type { HallazgoRIC } from "./verificador";

// ───────────────────────── Sección 3 · Centros asistenciales ─────────────────────────

export type GrupoMedico = 0 | 1 | 2;

/** 3.4.4 — interrupción máxima tolerable (s) del grupo 1; el grupo 2 no tolera interrupción (3.6.4.5). */
export const GRUPO1_INTERRUPCION_MAX_S = 15;
/** 3.6.4.2 — altura (m) de la zona de peligro de explosión sobre el piso terminado con anestésicos combustibles. */
export const ZONA_EXPLOSION_ALTURA_M = 1.2;
/** 3.8.3.2 — requisitos del vigilante de aislamiento del sistema médico IT. */
export const VIGILANTE_AISLAMIENTO = {
  impedanciaMinKOhm: 100,
  tensionTestMaxVcc: 25,
  corrienteInyectadaMaxMaPeak: 1,
  indicacionDesdeKOhm: 50,
} as const;
/** 3.8.4.2 — equipotencial en grupo 2. */
export const EQUIPOTENCIAL_GRUPO2 = {
  resistenciaMaxOhm: 0.2,
  seccionMinMm2: 4,
} as const;
/** 3.9.1 — transformadores de aislamiento médico. */
export const TRANSFORMADOR_MEDICO = {
  tensionSecundariaMaxVca: 250,
  potenciaMinKVA: 0.5,
  potenciaMaxKVA: 10,
  distanciaMaxM: 25,
  fugaMaxMa: 0.5,
} as const;
/** 3.9.2.1 — distancia mínima (cm) entre aparatos eléctricos y conectores de gas médico. */
export const DISTANCIA_MIN_GAS_MEDICO_CM = 20;
/** 3.9.5.1 — enchufes mínimos por puesto de paciente. */
export const ENCHUFES_MIN_PACIENTE = { general: 4, critico: 6 } as const;
/** 3.9.4.2 — resistencia al impacto mínima de canalización en grupo 2. */
export const IK_MIN_CANALIZACION_GRUPO2 = 8;

/** 3.11.3 — periodicidad obligatoria de verificaciones (meses). */
export const PERIODOS_VERIFICACION_MESES = {
  conmutacion: 12,
  vigilanciaAislamiento: 12,
  configuracionProtecciones: 12,
  equipotencialSuplementaria: 36,
  integridadEquipotencial: 36,
  fugaTransformadoresAislamiento: 36,
  diferenciales: 12,
  /** 3.11.3.1 f) pruebas funcionales de emergencia: mensuales. */
  respaldoEmergencia: 1,
} as const;

export interface SalaGrupo2 {
  nombre: string;
  esquemaIT?: boolean;
  vigilante?: {
    impedanciaKOhm?: number;
    tensionTestVcc?: number;
    corrientePeakMa?: number;
    indicaDesdeKOhm?: number;
    alarmaVisualYAcustica?: boolean;
    botoneraPrueba?: boolean;
  };
  transformador?: {
    tensionSecundariaVca?: number;
    potenciaKVA?: number;
    distanciaMaxM?: number;
    fugaMa?: number;
    sinCondensadores?: boolean;
    circuitoExclusivo?: boolean;
    monitoreoCargaYTemperatura?: boolean;
  };
  equipotencial?: { resistenciaOhm?: number; seccionMm2?: number };
  canalizacionExclusivaNoFlexible?: boolean;
  ikCanalizacion?: number;
  iluminacionDosFuentes?: boolean;
  enchufesPorPuesto?: number;
  circuitosSeparadosPorPuesto?: number;
  sinExtensionesElectricas?: boolean;
  aparatosAMasDe20cmGasMedico?: boolean;
  /** Pabellones: se considera el volumen hasta 1,20 m sobre el piso como zona de explosión si hay anestésicos combustibles. */
  anestesicosCombustibles?: boolean;
}

export interface DatosAsistencial {
  /** 3.4.1.2 — diseño, pruebas y mantención por instalador clase A o B. */
  instaladorClaseAB?: boolean;
  /** 3.4.5 — listado de circuitos/cargas por grupo y sistema de emergencia en la memoria explicativa. */
  clasificacionGruposEnMemoria?: boolean;
  /** 3.4.8 — respaldo con grupo electrógeno u otro para grupos 0, 1 y 2. */
  respaldoEmergenciaGrupos012?: boolean;
  /** 3.5.3 — circuitos exclusivos de enchufes e iluminación. */
  circuitosExclusivosEnchufesIluminacion?: boolean;
  /** 3.6.5 — iluminación de emergencia y señalética de evacuación autónomas (RIC N°08). */
  iluminacionEmergenciaAutonoma?: boolean;
  /** 3.8.1.1 — diferenciales tipo A ≤ 30 mA en circuitos finales de grupos 0 y 1. */
  diferencialesTipoA30mAGrupo01?: boolean;
  /** 3.4.2.6 — selectividad asegurada. */
  selectividadAsegurada?: boolean;
  /** 3.9.8.1 — iluminación grupos 1 y 2 desde dos fuentes (una de emergencia). */
  iluminacionGrupo12DosFuentes?: boolean;
  /** 3.9.3 — llamado de enfermera con conductores libres de halógenos y alarma audiovisual. */
  llamadoEnfermera?: boolean;
  salasGrupo2?: SalaGrupo2[];
  /** 3.12.1 — planos, unilineales y listas de carga disponibles en físico. */
  documentacionEnRecinto?: boolean;
  /** 3.10.2 — libro de mantenimiento por quirófano/sala de intervención. */
  libroMantenimiento?: boolean;
  /** 3.10.3 — informe escrito de controles previo a la puesta en marcha para recintos del grupo 2. */
  informeControlesPrevioPuestaEnMarcha?: boolean;
}

/** 3.8.3.2 — evalúa el vigilante de aislamiento del sistema médico IT. */
export function vigilanteAislamientoCumple(
  v: NonNullable<SalaGrupo2["vigilante"]>,
): boolean | undefined {
  const { impedanciaKOhm, tensionTestVcc, corrientePeakMa, indicaDesdeKOhm } =
    v;
  if (
    [impedanciaKOhm, tensionTestVcc, corrientePeakMa, indicaDesdeKOhm].some(
      (x) => x === undefined,
    )
  )
    return undefined;
  return (
    impedanciaKOhm! >= VIGILANTE_AISLAMIENTO.impedanciaMinKOhm &&
    tensionTestVcc! <= VIGILANTE_AISLAMIENTO.tensionTestMaxVcc &&
    corrientePeakMa! <= VIGILANTE_AISLAMIENTO.corrienteInyectadaMaxMaPeak &&
    indicaDesdeKOhm! >= VIGILANTE_AISLAMIENTO.indicacionDesdeKOhm
  );
}

function verificarAsistencial(a: DatosAsistencial): HallazgoRIC[] {
  const P = "RIC N°11";
  const out: HallazgoRIC[] = [];
  const c = (v: boolean | undefined, ok: string, no: string) =>
    v === undefined ? "No declarado." : v ? ok : no;
  const simple = (
    id: string,
    num: string,
    sev: "bloqueante" | "advertencia",
    ex: string,
    v: boolean | undefined,
    ok = "Declarado.",
    no = "No cumple.",
  ) => out.push(hz(`N11-3-${id}`, P, num, sev, ex, v, c(v, ok, no)));

  out.push(
    hz(
      "N11-3.4.3",
      P,
      "3.4.3",
      "informativa",
      "Todo recinto de atención médica se considera local de reunión de personas (aplican RIC N°08 y condiciones de ese tipo)",
      null,
      "Se activan las exigencias de locales de reunión.",
    ),
  );
  simple(
    "3.4.1.2",
    "3.4.1.2",
    "bloqueante",
    "Diseño, pruebas, mantención e inspección por instalador autorizado clase A o B",
    a.instaladorClaseAB,
  );
  simple(
    "3.4.5",
    "3.4.5",
    "bloqueante",
    "Memoria con listado de circuitos, cargas y recintos y su sistema de emergencia según grupos 0/1/2",
    a.clasificacionGruposEnMemoria,
  );
  simple(
    "3.4.8",
    "3.4.8",
    "bloqueante",
    "Respaldo de energía (grupo electrógeno u otro) para grupos 0, 1 y 2, con posibilidad de racionar cargas",
    a.respaldoEmergenciaGrupos012,
  );
  simple(
    "3.5.3",
    "3.5.3",
    "bloqueante",
    "Circuitos exclusivos de enchufes y circuitos exclusivos de iluminación",
    a.circuitosExclusivosEnchufesIluminacion,
  );
  simple(
    "3.6.5",
    "3.6.5",
    "bloqueante",
    "Iluminación de emergencia y señalética de evacuación autónomas (RIC N°08)",
    a.iluminacionEmergenciaAutonoma,
  );
  simple(
    "3.8.1.1",
    "3.8.1.1",
    "bloqueante",
    "Circuitos finales de grupos 0 y 1: diferenciales tipo A de hasta 30 mA",
    a.diferencialesTipoA30mAGrupo01,
  );
  simple(
    "3.4.2.6",
    "3.4.2.6",
    "bloqueante",
    "Selectividad: un cortocircuito en un circuito final no interrumpe los circuitos de entrada del tablero",
    a.selectividadAsegurada,
  );
  simple(
    "3.9.8.1",
    "3.9.8.1 a)",
    "bloqueante",
    "Iluminación de grupos 1 y 2 desde dos fuentes, una de ellas de emergencia",
    a.iluminacionGrupo12DosFuentes,
  );
  simple(
    "3.9.3",
    "3.9.3",
    "advertencia",
    "Llamado de enfermera (UCI, UTI, urgencias, hospitalización, psiquiatría, maternidad, pensionado, boxes) con conductores libres de halógenos y alarma audiovisual",
    a.llamadoEnfermera,
  );
  simple(
    "3.12.1",
    "3.12.1",
    "advertencia",
    "Planos, unilineales, esquemas de control, instructivos y lista de cargas disponibles físicamente en el recinto",
    a.documentacionEnRecinto,
  );
  simple(
    "3.10.2",
    "3.10.2",
    "advertencia",
    "Libro de mantenimiento por quirófano o sala de intervención",
    a.libroMantenimiento,
  );
  simple(
    "3.10.3",
    "3.10.3",
    "advertencia",
    "Informe escrito de controles (continuidad, equipotencial, aislamiento, tierra, pisos antiestáticos, suministros complementarios) previo a la puesta en marcha en recintos del grupo 2",
    a.informeControlesPrevioPuestaEnMarcha,
  );

  for (const s of a.salasGrupo2 ?? []) {
    const n = s.nombre;
    const id = (x: string) => `N11-3-${x}-${n}`;
    out.push(
      hz(
        id("3.6.4.1"),
        P,
        "3.6.4.1 · 3.8.3.1",
        "bloqueante",
        `${n}: sala de grupo 2 con esquema de conexión a tierra IT (sistema médico IT)`,
        s.esquemaIT,
        c(s.esquemaIT, "IT médico.", "Debe usar sistema médico IT."),
      ),
    );
    if (s.vigilante) {
      const v = s.vigilante;
      out.push(
        hz(
          id("3.8.3.2"),
          P,
          "3.8.3.2 a)–e)",
          "bloqueante",
          `${n}: vigilante de aislamiento — Z ≥ ${VIGILANTE_AISLAMIENTO.impedanciaMinKOhm} kΩ, tensión de test ≤ ${VIGILANTE_AISLAMIENTO.tensionTestMaxVcc} V c.c., corriente ≤ ${VIGILANTE_AISLAMIENTO.corrienteInyectadaMaxMaPeak} mA peak, indicación desde ${VIGILANTE_AISLAMIENTO.indicacionDesdeKOhm} kΩ`,
          vigilanteAislamientoCumple(v),
          `Z ${mostrar(v.impedanciaKOhm, "kΩ")}, test ${mostrar(v.tensionTestVcc, "V")}, inyectada ${mostrar(v.corrientePeakMa, "mA")}, indica desde ${mostrar(v.indicaDesdeKOhm, "kΩ")}.`,
        ),
      );
      out.push(
        hz(
          id("3.8.3.2f"),
          P,
          "3.8.3.2 f)",
          "bloqueante",
          `${n}: alarma acústica y visual (verde normal / amarilla no cancelable) con botonera de prueba, monitoreable por personal médico`,
          v.alarmaVisualYAcustica === undefined ||
            v.botoneraPrueba === undefined
            ? undefined
            : v.alarmaVisualYAcustica && v.botoneraPrueba,
          `Alarma ${v.alarmaVisualYAcustica ?? "—"} · prueba ${v.botoneraPrueba ?? "—"}.`,
        ),
      );
    } else {
      out.push(
        hz(
          id("3.8.3.2"),
          P,
          "3.8.3.2",
          "bloqueante",
          `${n}: vigilante de aislamiento del sistema médico IT`,
          undefined,
          "No declarado.",
        ),
      );
    }
    if (s.transformador) {
      const t = s.transformador;
      const okV =
        t.tensionSecundariaVca === undefined
          ? undefined
          : t.tensionSecundariaVca <=
            TRANSFORMADOR_MEDICO.tensionSecundariaMaxVca;
      out.push(
        hz(
          id("3.9.1.1"),
          P,
          "3.9.1.1",
          "bloqueante",
          `${n}: transformador de aislación con secundario ≤ ${TRANSFORMADOR_MEDICO.tensionSecundariaMaxVca} V c.a.`,
          okV,
          `Secundario ${mostrar(t.tensionSecundariaVca, "V")}.`,
        ),
      );
      out.push(
        hz(
          id("3.9.1.6"),
          P,
          "3.9.1.6",
          "bloqueante",
          `${n}: potencia asignada entre ${TRANSFORMADOR_MEDICO.potenciaMinKVA} y ${TRANSFORMADOR_MEDICO.potenciaMaxKVA} kVA (monofásico, sin paralelo)`,
          t.potenciaKVA === undefined
            ? undefined
            : t.potenciaKVA >= TRANSFORMADOR_MEDICO.potenciaMinKVA &&
                t.potenciaKVA <= TRANSFORMADOR_MEDICO.potenciaMaxKVA,
          `Potencia ${mostrar(t.potenciaKVA, "kVA")}.`,
        ),
      );
      out.push(
        hz(
          id("3.9.1.4"),
          P,
          "3.9.1.4",
          "advertencia",
          `${n}: distancia transformador–equipos ≤ ${TRANSFORMADOR_MEDICO.distanciaMaxM} m`,
          t.distanciaMaxM === undefined
            ? undefined
            : t.distanciaMaxM <= TRANSFORMADOR_MEDICO.distanciaMaxM,
          `Distancia ${mostrar(t.distanciaMaxM, "m")}.`,
        ),
      );
      out.push(
        hz(
          id("3.9.1.5"),
          P,
          "3.9.1.5",
          "bloqueante",
          `${n}: corriente de fuga (secundario y envolvente) ≤ ${TRANSFORMADOR_MEDICO.fugaMaxMa} mA en vacío`,
          t.fugaMa === undefined
            ? undefined
            : t.fugaMa <= TRANSFORMADOR_MEDICO.fugaMaxMa,
          `Fuga ${mostrar(t.fugaMa, "mA")}.`,
        ),
      );
      out.push(
        hz(
          id("3.9.1.8"),
          P,
          "3.9.1.8 · 3.9.1.10",
          "advertencia",
          `${n}: circuito del transformador exclusivo y sin condensadores`,
          t.circuitoExclusivo === undefined || t.sinCondensadores === undefined
            ? undefined
            : t.circuitoExclusivo && t.sinCondensadores,
          `Exclusivo ${t.circuitoExclusivo ?? "—"} · sin condensadores ${t.sinCondensadores ?? "—"}.`,
        ),
      );
      out.push(
        hz(
          id("3.8.3.3"),
          P,
          "3.8.3.3",
          "advertencia",
          `${n}: monitoreo de carga y temperatura del transformador con alarmas`,
          t.monitoreoCargaYTemperatura,
          c(t.monitoreoCargaYTemperatura, "Sí.", "Falta monitoreo."),
        ),
      );
    }
    if (s.equipotencial) {
      const e = s.equipotencial;
      out.push(
        hz(
          id("3.8.4.2"),
          P,
          "3.8.4.2",
          "bloqueante",
          `${n}: equipotencial suplementaria ≤ ${EQUIPOTENCIAL_GRUPO2.resistenciaMaxOhm} Ω y conductor ≥ ${EQUIPOTENCIAL_GRUPO2.seccionMinMm2} mm²`,
          e.resistenciaOhm === undefined || e.seccionMm2 === undefined
            ? undefined
            : e.resistenciaOhm <= EQUIPOTENCIAL_GRUPO2.resistenciaMaxOhm &&
                e.seccionMm2 >= EQUIPOTENCIAL_GRUPO2.seccionMinMm2,
          `R ${mostrar(e.resistenciaOhm, "Ω")} · ${mostrar(e.seccionMm2, "mm²")}.`,
        ),
      );
    }
    out.push(
      hz(
        id("3.9.4"),
        P,
        "3.9.4.1 · 3.9.4.2",
        "advertencia",
        `${n}: canalización exclusiva, no flexible, resistencia al impacto ≥ IK0${IK_MIN_CANALIZACION_GRUPO2}`,
        s.canalizacionExclusivaNoFlexible === undefined ||
          s.ikCanalizacion === undefined
          ? undefined
          : s.canalizacionExclusivaNoFlexible &&
              s.ikCanalizacion >= IK_MIN_CANALIZACION_GRUPO2,
        `Exclusiva/no flexible ${s.canalizacionExclusivaNoFlexible ?? "—"} · IK ${mostrar(s.ikCanalizacion)}.`,
      ),
    );
    out.push(
      hz(
        id("3.9.5.1"),
        P,
        "3.9.5.1",
        "advertencia",
        `${n}: al menos ${ENCHUFES_MIN_PACIENTE.critico} enchufes por puesto (área de cuidado crítico), a tierra con conductor de cobre aislado`,
        s.enchufesPorPuesto === undefined
          ? undefined
          : s.enchufesPorPuesto >= ENCHUFES_MIN_PACIENTE.critico,
        `${mostrar(s.enchufesPorPuesto)} enchufe(s).`,
      ),
    );
    out.push(
      hz(
        id("3.9.8.2"),
        P,
        "3.9.8.2 a.1)",
        "advertencia",
        `${n}: al menos 2 circuitos de enchufes con alimentaciones separadas por puesto de tratamiento, cada toma protegida contra sobrecarga`,
        s.circuitosSeparadosPorPuesto === undefined
          ? undefined
          : s.circuitosSeparadosPorPuesto >= 2,
        `${mostrar(s.circuitosSeparadosPorPuesto)} circuito(s).`,
      ),
    );
    out.push(
      hz(
        id("3.9.5.5"),
        P,
        "3.9.5.5",
        "bloqueante",
        `${n}: sin extensiones eléctricas en salas de cirugía o cuidados críticos`,
        s.sinExtensionesElectricas,
        c(s.sinExtensionesElectricas, "Sí.", "Se declararon extensiones."),
      ),
    );
    out.push(
      hz(
        id("3.9.2.1"),
        P,
        "3.9.2.1",
        "advertencia",
        `${n}: aparatos eléctricos a ≥ ${DISTANCIA_MIN_GAS_MEDICO_CM} cm (centro a centro) de conectores de gas médico`,
        s.aparatosAMasDe20cmGasMedico,
        c(s.aparatosAMasDe20cmGasMedico, "Sí.", "Distancia insuficiente."),
      ),
    );
    if (s.anestesicosCombustibles) {
      out.push(
        hz(
          id("3.6.4.2"),
          P,
          "3.6.4.2 · 3.6.4.3",
          "informativa",
          `${n}: con anestésicos combustibles, volumen hasta ${ZONA_EXPLOSION_ALTURA_M} m sobre el piso es zona de peligro de explosión; equipos de esa zona por transformador de aislación y canalización según RIC N°12`,
          null,
          "Aplicar RIC N°12 sec. 11 a canalizaciones que entren o atraviesen la zona.",
        ),
      );
    }
  }
  out.push(
    hz(
      "N11-3.11.3",
      P,
      "3.11.3",
      "informativa",
      "Verificaciones periódicas: conmutación, vigilancia de aislamiento, protecciones y diferenciales cada 12 meses; equipotencial, integridad y fugas de transformadores cada 36 meses; respaldo con carga, mensual",
      null,
      "Plan de mantenimiento: ver PERIODOS_VERIFICACION_MESES.",
    ),
  );
  return out;
}

// ───────────────────────── Sección 4 · Recintos educacionales ─────────────────────────

export type NivelEducacional = "BASICA_MEDIA" | "PARVULOS";

/** 4.3.3 — enchufes hembra triple mínimos por sala de clases. */
export function enchufesMinSalaClases(nivel: NivelEducacional): number {
  return nivel === "PARVULOS" ? 2 : 3;
}
/** 4.3.6 — enchufes triples en otros recintos: 1 cada 5 m² o fracción. */
export function enchufesMinOtrosRecintos(superficieM2: number): number {
  return Math.max(1, Math.ceil(superficieM2 / 5));
}
export const ALTURA_MIN_ENCHUFES_PARVULOS_M = 1.5; // 4.3.4
export const DISTANCIA_MAX_ENCHUFE_FONDO_M = 1; // 4.3.3

export interface SalaEducacional {
  nombre: string;
  tipo: "SALA_CLASES" | "OTRO";
  nivel?: NivelEducacional;
  superficieM2?: number;
  enchufesTriples?: number;
  distanciaEnchufeAlFondoM?: number;
  alturaEnchufesM?: number;
}
export interface DatosEducacional {
  salas?: SalaEducacional[];
  /** 4.3.5 — circuitos de enchufes y de iluminación con diferencial; un diferencial dedicado por circuito de enchufes. */
  diferencialDedicadoPorCircuito?: boolean;
  /** 4.3.5 — enchufes de alvéolos protegidos. */
  enchufesAlveolosProtegidos?: boolean;
  /** 4.3.9 — tableros dentro de sala solo si alimentan exclusivamente esa sala y van en gabinete con llave. */
  tablerosEnSalaCumplen?: boolean;
}

function verificarEducacional(e: DatosEducacional): HallazgoRIC[] {
  const P = "RIC N°11";
  const out: HallazgoRIC[] = [];
  const c = (v: boolean | undefined, ok: string, no: string) =>
    v === undefined ? "No declarado." : v ? ok : no;
  out.push(
    hz(
      "N11-4.3.8",
      P,
      "4.3.8",
      "informativa",
      "Los recintos educacionales cumplen además las disposiciones de locales de reunión de personas",
      null,
      "Aplicar RIC N°08.",
    ),
  );
  out.push(
    hz(
      "N11-4.3.5a",
      P,
      "4.3.5",
      "bloqueante",
      "Circuitos de enchufes e iluminación con protector diferencial; un diferencial dedicado por cada circuito de enchufes",
      e.diferencialDedicadoPorCircuito,
      c(e.diferencialDedicadoPorCircuito, "Sí.", "Falta diferencial dedicado."),
    ),
  );
  out.push(
    hz(
      "N11-4.3.5b",
      P,
      "4.3.5",
      "bloqueante",
      "Enchufes del tipo de alvéolos protegidos",
      e.enchufesAlveolosProtegidos,
      c(
        e.enchufesAlveolosProtegidos,
        "Sí.",
        "Deben ser de alvéolos protegidos.",
      ),
    ),
  );
  out.push(
    hz(
      "N11-4.3.9",
      P,
      "4.3.9",
      "advertencia",
      "Tableros en sala solo si alimentan exclusivamente esa sala, en gabinete cerrado con llave accesible a personal calificado",
      e.tablerosEnSalaCumplen,
      c(e.tablerosEnSalaCumplen, "Sí.", "No cumple."),
    ),
  );
  for (const s of e.salas ?? []) {
    if (s.tipo === "SALA_CLASES") {
      const nivel = s.nivel ?? "BASICA_MEDIA";
      const min = enchufesMinSalaClases(nivel);
      out.push(
        hz(
          `N11-4.3.3-${s.nombre}`,
          P,
          "4.3.3",
          "bloqueante",
          `${s.nombre}: al menos ${min} enchufes hembra triple (${nivel === "PARVULOS" ? "sala de párvulos" : "básica y media"})`,
          s.enchufesTriples === undefined
            ? undefined
            : s.enchufesTriples >= min,
          `${mostrar(s.enchufesTriples)} proyectado(s).`,
        ),
      );
      out.push(
        hz(
          `N11-4.3.3b-${s.nombre}`,
          P,
          "4.3.3",
          "bloqueante",
          `${s.nombre}: un enchufe a ≤ ${DISTANCIA_MAX_ENCHUFE_FONDO_M} m del fondo de la sala`,
          s.distanciaEnchufeAlFondoM === undefined
            ? undefined
            : s.distanciaEnchufeAlFondoM <= DISTANCIA_MAX_ENCHUFE_FONDO_M,
          `Distancia ${mostrar(s.distanciaEnchufeAlFondoM, "m")}.`,
        ),
      );
      if (nivel === "PARVULOS") {
        out.push(
          hz(
            `N11-4.3.4-${s.nombre}`,
            P,
            "4.3.4",
            "bloqueante",
            `${s.nombre}: enchufes a ≥ ${ALTURA_MIN_ENCHUFES_PARVULOS_M} m del piso terminado`,
            s.alturaEnchufesM === undefined
              ? undefined
              : s.alturaEnchufesM >= ALTURA_MIN_ENCHUFES_PARVULOS_M,
            `Altura ${mostrar(s.alturaEnchufesM, "m")}.`,
          ),
        );
      }
    } else if (s.superficieM2 !== undefined) {
      const min = enchufesMinOtrosRecintos(s.superficieM2);
      out.push(
        hz(
          `N11-4.3.6-${s.nombre}`,
          P,
          "4.3.6",
          "bloqueante",
          `${s.nombre}: al menos 1 enchufe triple por cada 5 m² o fracción (${min})`,
          s.enchufesTriples === undefined
            ? undefined
            : s.enchufesTriples >= min,
          `${mostrar(s.enchufesTriples)} proyectado(s).`,
        ),
      );
    }
  }
  return out;
}

// ───────────────────────── Sección 5 · Ambientes húmedos, mojados y sumergidos ─────────────────────────

export type ZonaPiscina = 0 | 1 | 2;
export type UbicacionPiscina = "INTERIOR" | "EXTERIOR";

/** 5.7.3.4 — segundo dígito IPX mínimo por zona de piscina. */
export function ipxMinimoPiscina(
  zona: ZonaPiscina,
  ubicacion: UbicacionPiscina,
  opciones: { chorrosDeLimpieza?: boolean; interiorSinChorros?: boolean } = {},
): number {
  if (zona === 0) return 8;
  if (zona === 1)
    return opciones.interiorSinChorros && ubicacion === "INTERIOR" ? 4 : 5;
  if (opciones.chorrosDeLimpieza) return 5;
  return ubicacion === "EXTERIOR" ? 4 : 2;
}
/** 5.8.4 — fuentes: volumen 0 IPX8; volumen 1 IPX5. */
export const IPX_FUENTES = { 0: 8, 1: 5 } as const;
/** 5.7.7.1 — iluminación subacuática: máximo 24 V c.a. / 60 V c.c. */
export const TENSION_MAX_ILUMINACION_SUBACUATICA = {
  vca: 24,
  vcc: 60,
} as const;
/** 5.8.2.1 — fuentes: MBTS hasta 12 V c.a. / 30 V c.c. */
export const TENSION_MAX_FUENTES = { vca: 12, vcc: 30 } as const;

export interface DatosHumedo {
  clase?: "HUMEDO" | "MOJADO";
  /** 5.5.1 — húmedos: IPX1 y cubiertas/accionamientos no metálicos. */
  ipxMinimo?: number;
  cubiertasNoMetalicas?: boolean;
  /** 5.6.1 — mojados: diferencial ≤ 30 mA (≤ 10 mA en circuitos de aparatos móviles/portátiles, o extra baja tensión). */
  diferencialMa?: number;
  diferencialPortatilesMa?: number;
  portatilesConExtraBajaTension?: boolean;
  hayAparatosPortatiles?: boolean;
  /** 5.4.2 — canalizaciones sobrepuestas separadas de paredes. */
  canalizacionesSeparadasDePared?: boolean;
  piscina?: {
    ubicacion: UbicacionPiscina;
    chorrosDeLimpieza?: boolean;
    ipxZona0?: number;
    ipxZona1?: number;
    ipxZona2?: number;
    iluminacionSubacuatica?: { tension: number; corriente: "CA" | "CC" };
    diferencialMa?: number;
    equipotencialSuplementaria?: boolean;
    sinInterruptoresNiEnchufesEnZonas01?: boolean;
    sinLineasAereasSobreZonas?: boolean;
    cuartoMaquinasConDrenaje?: boolean;
  };
  fuente?: {
    ipxVolumen0?: number;
    ipxVolumen1?: number;
    equipotencial?: boolean;
    sinEnchufes?: boolean;
    tensionExtraBajaVca?: number;
  };
}

function verificarHumedo(h: DatosHumedo): HallazgoRIC[] {
  const P = "RIC N°11";
  const out: HallazgoRIC[] = [];
  const c = (v: boolean | undefined, ok: string, no: string) =>
    v === undefined ? "No declarado." : v ? ok : no;
  if (h.clase === "HUMEDO") {
    out.push(
      hz(
        "N11-5.5.1",
        P,
        "5.5.1",
        "bloqueante",
        "Local húmedo: IPX1 como mínimo, cubiertas y órganos de accionamiento no metálicos",
        h.ipxMinimo === undefined || h.cubiertasNoMetalicas === undefined
          ? undefined
          : h.ipxMinimo >= 1 && h.cubiertasNoMetalicas,
        `IPX${mostrar(h.ipxMinimo)} · no metálicas ${h.cubiertasNoMetalicas ?? "—"}.`,
      ),
    );
  }
  if (h.clase === "MOJADO") {
    out.push(
      hz(
        "N11-5.6.1",
        P,
        "5.6.1",
        "bloqueante",
        "Local mojado: diferencial ≤ 30 mA en todos los circuitos",
        h.diferencialMa === undefined ? undefined : h.diferencialMa <= 30,
        `Diferencial ${mostrar(h.diferencialMa, "mA")}.`,
      ),
    );
    if (h.hayAparatosPortatiles) {
      const ok =
        h.portatilesConExtraBajaTension === true ||
        (h.diferencialPortatilesMa !== undefined &&
          h.diferencialPortatilesMa <= 10);
      const indef =
        h.portatilesConExtraBajaTension === undefined &&
        h.diferencialPortatilesMa === undefined;
      out.push(
        hz(
          "N11-5.6.1b",
          P,
          "5.6.1",
          "bloqueante",
          "Circuitos de aparatos móviles o portátiles: diferencial ≤ 10 mA o tensiones extra bajas",
          indef ? undefined : ok,
          `Diferencial portátiles ${mostrar(h.diferencialPortatilesMa, "mA")} · extra baja tensión ${h.portatilesConExtraBajaTension ?? "—"}.`,
        ),
      );
    }
    out.push(
      hz(
        "N11-5.6.3",
        P,
        "5.6.3 · 5.6.5",
        "bloqueante",
        "Canalizaciones estancas y artefactos con IPX4 como mínimo",
        h.ipxMinimo === undefined ? undefined : h.ipxMinimo >= 4,
        `IPX${mostrar(h.ipxMinimo)}.`,
      ),
    );
  }
  if (h.canalizacionesSeparadasDePared !== undefined) {
    out.push(
      hz(
        "N11-5.4.2",
        P,
        "5.4.2",
        "advertencia",
        "Canalizaciones sobrepuestas separadas de paredes o tabiques",
        h.canalizacionesSeparadasDePared,
        c(h.canalizacionesSeparadasDePared, "Sí.", "No cumple."),
      ),
    );
  }
  if (h.piscina) {
    const p = h.piscina;
    const zonas: Array<[ZonaPiscina, number | undefined]> = [
      [0, p.ipxZona0],
      [1, p.ipxZona1],
      [2, p.ipxZona2],
    ];
    for (const [z, ipx] of zonas) {
      const min = ipxMinimoPiscina(z, p.ubicacion, {
        chorrosDeLimpieza: p.chorrosDeLimpieza,
      });
      out.push(
        hz(
          `N11-5.7.3.4-Z${z}`,
          P,
          "5.7.3.4",
          "bloqueante",
          `Piscina, zona ${z}: IPX${min} como mínimo (${p.ubicacion === "EXTERIOR" ? "exterior" : "interior"}${p.chorrosDeLimpieza ? ", con chorros de limpieza" : ""}). Para zona 1 interior que no se limpia con chorros el pliego admite IPX4`,
          ipx === undefined ? undefined : ipx >= min,
          `Declarado IPX${mostrar(ipx)}.`,
        ),
      );
    }
    if (p.iluminacionSubacuatica) {
      const li = p.iluminacionSubacuatica;
      const max =
        li.corriente === "CA"
          ? TENSION_MAX_ILUMINACION_SUBACUATICA.vca
          : TENSION_MAX_ILUMINACION_SUBACUATICA.vcc;
      out.push(
        hz(
          "N11-5.7.7.1",
          P,
          "5.7.7.1",
          "bloqueante",
          `Iluminación subacuática solo con tensión extra baja: ≤ ${TENSION_MAX_ILUMINACION_SUBACUATICA.vca} V c.a. / ${TENSION_MAX_ILUMINACION_SUBACUATICA.vcc} V c.c.`,
          li.tension <= max,
          `${li.tension} V ${li.corriente}.`,
        ),
      );
    }
    out.push(
      hz(
        "N11-5.7.6.1",
        P,
        "5.7.6.1",
        "bloqueante",
        "Equipos de piscina con protección diferencial ≤ 30 mA",
        p.diferencialMa === undefined ? undefined : p.diferencialMa <= 30,
        `Diferencial ${mostrar(p.diferencialMa, "mA")}.`,
      ),
    );
    out.push(
      hz(
        "N11-5.7.5.2",
        P,
        "5.7.5.2",
        "bloqueante",
        "Conexión equipotencial suplementaria local de todos los elementos conductores de zonas 0, 1 y 2",
        p.equipotencialSuplementaria,
        c(
          p.equipotencialSuplementaria,
          "Sí.",
          "Falta equipotencial suplementaria.",
        ),
      ),
    );
    out.push(
      hz(
        "N11-5.7.4.4",
        P,
        "5.7.4.4",
        "bloqueante",
        "Sin interruptores, programadores ni enchufes en zonas 0 y 1",
        p.sinInterruptoresNiEnchufesEnZonas01,
        c(
          p.sinInterruptoresNiEnchufesEnZonas01,
          "Sí.",
          "Hay elementos prohibidos en zonas 0/1.",
        ),
      ),
    );
    out.push(
      hz(
        "N11-5.7.4.7",
        P,
        "5.7.4.7",
        "bloqueante",
        "Sin líneas aéreas sobre las zonas 0, 1 y 2",
        p.sinLineasAereasSobreZonas,
        c(
          p.sinLineasAereasSobreZonas,
          "Sí.",
          "Hay líneas aéreas sobre las zonas.",
        ),
      ),
    );
    out.push(
      hz(
        "N11-5.7.3.3",
        P,
        "5.7.3.3",
        "advertencia",
        "Cuarto de máquinas con sistema de drenaje",
        p.cuartoMaquinasConDrenaje,
        c(p.cuartoMaquinasConDrenaje, "Sí.", "Falta drenaje."),
      ),
    );
  }
  if (h.fuente) {
    const f = h.fuente;
    out.push(
      hz(
        "N11-5.8.4-V0",
        P,
        "5.8.4.1",
        "bloqueante",
        `Fuente, volumen 0: IPX${IPX_FUENTES[0]}`,
        f.ipxVolumen0 === undefined
          ? undefined
          : f.ipxVolumen0 >= IPX_FUENTES[0],
        `IPX${mostrar(f.ipxVolumen0)}.`,
      ),
    );
    out.push(
      hz(
        "N11-5.8.4-V1",
        P,
        "5.8.4.2",
        "bloqueante",
        `Fuente, volumen 1: IPX${IPX_FUENTES[1]}`,
        f.ipxVolumen1 === undefined
          ? undefined
          : f.ipxVolumen1 >= IPX_FUENTES[1],
        `IPX${mostrar(f.ipxVolumen1)}.`,
      ),
    );
    out.push(
      hz(
        "N11-5.8.2.2d",
        P,
        "5.8.2.2 d)",
        "bloqueante",
        "Sin enchufes en los volúmenes de la fuente",
        f.sinEnchufes,
        c(f.sinEnchufes, "Sí.", "Hay enchufes en volúmenes 0/1."),
      ),
    );
    out.push(
      hz(
        "N11-5.8.3.1",
        P,
        "5.8.3.1",
        "bloqueante",
        "Conexión equipotencial suplementaria local en volúmenes 0 y 1",
        f.equipotencial,
        c(f.equipotencial, "Sí.", "Falta equipotencial."),
      ),
    );
  }
  return out;
}

// ───────────────────────── Sección 6 · Bañera o ducha ─────────────────────────

export type VolumenBano = 0 | 1 | 2 | 3;

/**
 * 6.4.3 — La tabla disponible está degradada y no se cuenta con un ejemplar
 * oficial legible para cotejarla. No se transcriben mínimos: hasta verificar
 * la Tabla impresa se devuelve `undefined` para todos los volúmenes.
 */
export function ipxMinimoBano(
  volumen: VolumenBano,
  opciones: { banoComunConChorros?: boolean } = {},
): number | undefined {
  void volumen;
  void opciones;
  return undefined;
}

/** 6.4.1 — dimensiones de volúmenes (m). */
export const VOLUMENES_BANO = {
  alturaVolumen1y2M: 2.25,
  anchoVolumen2M: 0.6,
  anchoVolumen3M: 2.4,
  alturaMaxTechoVolumen2y3M: 3,
  radioDuchaSinReceptaculoMovilM: 1.2,
  radioDuchaSinReceptaculoFijaM: 0.6,
  alturaVolumen0DuchaSinReceptaculoM: 0.05,
} as const;

export interface DatosBano {
  /** Elementos instalados con el volumen y su IPX. */
  elementos?: Array<{
    descripcion: string;
    volumen: VolumenBano;
    ipx?: number;
    tipo: "MECANISMO" | "APARATO_FIJO" | "ENCHUFE" | "LUMINARIA";
    banoComun?: boolean;
    diferencialMa?: number;
    extraBajaTensionSeparada?: boolean;
  }>;
  /** 6.4.2.2 — conexión equipotencial local suplementaria. */
  equipotencialLocal?: boolean;
  /** 6.5.3 / 6.5.4 — hidromasaje: conexiones con IPX5. */
  hidromasajeConexionesIpx?: number;
}

function verificarBano(b: DatosBano): HallazgoRIC[] {
  const P = "RIC N°11";
  const out: HallazgoRIC[] = [];
  out.push(
    hz(
      "N11-6.4.2.2",
      P,
      "6.4.2.2",
      "bloqueante",
      "Conexión equipotencial local suplementaria entre conductores de protección, masas clase I en volúmenes 1–3 y partes conductoras externas",
      b.equipotencialLocal,
      b.equipotencialLocal === undefined
        ? "No declarado."
        : b.equipotencialLocal
          ? "Sí."
          : "Falta la equipotencial local.",
    ),
  );
  for (const e of b.elementos ?? []) {
    const prohibido =
      (e.volumen === 0 && e.tipo !== "APARATO_FIJO") ||
      (e.volumen === 1 &&
        (e.tipo === "ENCHUFE" ||
          (e.tipo === "MECANISMO" && !e.extraBajaTensionSeparada)));
    if (prohibido) {
      out.push(
        hz(
          `N11-6.4.3-${e.descripcion}`,
          P,
          "6.4.3",
          "bloqueante",
          `${e.descripcion} (volumen ${e.volumen}): no permitido en ese volumen`,
          false,
          e.volumen === 0
            ? "En el volumen 0 solo aparatos fijos alimentados y adecuados al volumen."
            : "En el volumen 1 no se permiten enchufes ni mecanismos, salvo interruptores de circuitos de extra baja tensión con fuente fuera de los volúmenes 0–2.",
        ),
      );
      continue;
    }
    out.push(
      hz(
        `N11-6.4.3-${e.descripcion}`,
        P,
        "6.4.3",
        "advertencia",
        `${e.descripcion} (volumen ${e.volumen}): cotejar el IPX y las condiciones de instalación con la Tabla 6.4.3 impresa`,
        undefined,
        `IPX declarado ${mostrar(e.ipx)}${e.diferencialMa === undefined ? "" : ` · diferencial ${mostrar(e.diferencialMa, "mA")}`}. Tabla 6.4.3 no contrastada; no se determina cumplimiento.`,
      ),
    );
  }
  if (b.hidromasajeConexionesIpx !== undefined) {
    out.push(
      hz(
        "N11-6.5.3",
        P,
        "6.5.3 · 6.5.4",
        "bloqueante",
        "Hidromasaje: conexiones y cajas con IPX5 como mínimo",
        b.hidromasajeConexionesIpx >= 5,
        `IPX${b.hidromasajeConexionesIpx}.`,
      ),
    );
  }
  return out;
}

// ───────────────────────── Sección 16 · Instalaciones provisionales ─────────────────────────

/** 16.2.1 / 16.3.2 — vigencia del empalme provisional (meses) y única renovación. */
export const VIGENCIA_PROVISIONAL_MESES = 18;
/** 16.3.5 — grado de protección mínimo a la intemperie. */
export const IP_MIN_INTEMPERIE_PROVISIONAL = 45;
/** 16.4.4.2 — altura mínima de tendido aéreo (m). */
export const ALTURA_MIN_TENDIDO_AEREO_M = 2.5;
/** 16.4.3.3 — tensión límite convencional en TT. */
export const TENSION_LIMITE_TT_PROVISIONAL = { vca: 24, vcc: 60 } as const;

export interface DatosProvisional {
  duracionMeses?: number;
  /** 16.3.2 — se solicita renovación (una sola vez, por el mismo plazo). */
  renovacionesSolicitadas?: number;
  ipIntemperie?: number;
  /** 16.4.2.4 — tableros móviles con parada de emergencia en la tapa. */
  tablerosMovilesConParadaEmergencia?: boolean;
  /** 16.4.3.4 — todos los circuitos con diferencial. */
  todosCircuitosConDiferencial?: boolean;
  /** 16.4.3.5 / 16.4.3.6 */
  circuitosEnchufes?: Array<{
    id: string;
    inA: number;
    diferencialMa?: number;
  }>;
  esquemaTT?: boolean;
  tensionLimiteTTv?: number;
  seccionamientoBloqueable?: boolean;
  tendidoAereoAlturaM?: number;
  cablesTension450_750?: boolean;
  proteccionPasosPeatonesVehiculos?: boolean;
  proteccionContactosPorObstaculosOAlejamiento?: boolean;
}

function verificarProvisional(p: DatosProvisional): HallazgoRIC[] {
  const P = "RIC N°11";
  const out: HallazgoRIC[] = [];
  const c = (v: boolean | undefined, ok: string, no: string) =>
    v === undefined ? "No declarado." : v ? ok : no;
  if (p.duracionMeses !== undefined) {
    const total =
      VIGENCIA_PROVISIONAL_MESES *
      (1 + Math.min(1, p.renovacionesSolicitadas ?? 0));
    out.push(
      hz(
        "N11-16.3.2",
        P,
        "16.2.1 · 16.3.2",
        "advertencia",
        `Empalme provisional: ${VIGENCIA_PROVISIONAL_MESES} meses, renovable una sola vez por el mismo plazo (máximo ${VIGENCIA_PROVISIONAL_MESES * 2})`,
        p.duracionMeses <= VIGENCIA_PROVISIONAL_MESES * 2 &&
          (p.duracionMeses <= VIGENCIA_PROVISIONAL_MESES ||
            (p.renovacionesSolicitadas ?? 0) === 1),
        `Duración prevista ${p.duracionMeses} meses; renovaciones solicitadas ${p.renovacionesSolicitadas ?? 0} (tope ${total} meses).`,
      ),
    );
  }
  out.push(
    hz(
      "N11-16.3.5",
      P,
      "16.3.5",
      "bloqueante",
      `Equipos a la intemperie con IP${IP_MIN_INTEMPERIE_PROVISIONAL} como mínimo`,
      p.ipIntemperie === undefined
        ? undefined
        : p.ipIntemperie >= IP_MIN_INTEMPERIE_PROVISIONAL,
      `IP${mostrar(p.ipIntemperie)}.`,
    ),
  );
  out.push(
    hz(
      "N11-16.4.2.4",
      P,
      "16.4.2.4",
      "bloqueante",
      "Tableros móviles con parada de emergencia en la tapa exterior que desconecte todo el tablero y sus enchufes",
      p.tablerosMovilesConParadaEmergencia,
      c(
        p.tablerosMovilesConParadaEmergencia,
        "Sí.",
        "Falta la parada de emergencia.",
      ),
    ),
  );
  out.push(
    hz(
      "N11-16.4.3.4",
      P,
      "16.4.3.4",
      "bloqueante",
      "Todos los circuitos y equipos con protectores diferenciales",
      p.todosCircuitosConDiferencial,
      c(
        p.todosCircuitosConDiferencial,
        "Sí.",
        "Hay circuitos sin diferencial.",
      ),
    ),
  );
  for (const ce of p.circuitosEnchufes ?? []) {
    const lim = ce.inA <= 32 ? 30 : 300;
    out.push(
      hz(
        `N11-16.4.3.5-${ce.id}`,
        P,
        ce.inA <= 32 ? "16.4.3.5" : "16.4.3.6",
        "bloqueante",
        `${ce.id}: circuito de enchufes ${ce.inA} A con diferencial ≤ ${lim} mA`,
        ce.diferencialMa === undefined ? undefined : ce.diferencialMa <= lim,
        `Diferencial ${mostrar(ce.diferencialMa, "mA")}.`,
      ),
    );
  }
  if (p.esquemaTT) {
    out.push(
      hz(
        "N11-16.4.3.3",
        P,
        "16.4.3.3",
        "bloqueante",
        `Esquema TT: tensión límite convencional ≤ ${TENSION_LIMITE_TT_PROVISIONAL.vca} V c.a. / ${TENSION_LIMITE_TT_PROVISIONAL.vcc} V c.c.`,
        p.tensionLimiteTTv === undefined
          ? undefined
          : p.tensionLimiteTTv <= TENSION_LIMITE_TT_PROVISIONAL.vca,
        `Declarada ${mostrar(p.tensionLimiteTTv, "V")} (c.a.).`,
      ),
    );
  }
  out.push(
    hz(
      "N11-16.4.3.2",
      P,
      "16.4.3.2",
      "bloqueante",
      "Sin protección contra contactos directos por obstáculos ni por alejamiento (preferir aislación o barreras/envolventes)",
      p.proteccionContactosPorObstaculosOAlejamiento === undefined
        ? undefined
        : !p.proteccionContactosPorObstaculosOAlejamiento,
      c(
        p.proteccionContactosPorObstaculosOAlejamiento === undefined
          ? undefined
          : !p.proteccionContactosPorObstaculosOAlejamiento,
        "Sí.",
        "Se declaró protección por obstáculos/alejamiento, no permitida.",
      ),
    ),
  );
  out.push(
    hz(
      "N11-16.4.3.8",
      P,
      "16.4.3.7 · 16.4.3.8",
      "advertencia",
      "Seccionamiento y corte omnipolar en carga por sector, bloqueable en posición abierta",
      p.seccionamientoBloqueable,
      c(p.seccionamientoBloqueable, "Sí.", "Falta dispositivo bloqueable."),
    ),
  );
  if (p.tendidoAereoAlturaM !== undefined) {
    out.push(
      hz(
        "N11-16.4.4.2",
        P,
        "16.4.4.2",
        "bloqueante",
        `Tendido aéreo a ≥ ${ALTURA_MIN_TENDIDO_AEREO_M} m`,
        p.tendidoAereoAlturaM >= ALTURA_MIN_TENDIDO_AEREO_M,
        `Altura ${p.tendidoAereoAlturaM} m.`,
      ),
    );
  }
  out.push(
    hz(
      "N11-16.4.4.3",
      P,
      "16.4.4.3",
      "advertencia",
      "Cables de acometida e instalaciones exteriores de 450/750 V mínimo, cubierta de policloropreno o similar, aptos servicio móvil",
      p.cablesTension450_750,
      c(p.cablesTension450_750, "Sí.", "No cumple."),
    ),
  );
  out.push(
    hz(
      "N11-16.4.4.5",
      P,
      "16.4.4.5",
      "advertencia",
      "Cables en pasos peatonales/vehiculares con protección especial (compresión e impacto «muy fuerte»)",
      p.proteccionPasosPeatonesVehiculos,
      c(
        p.proteccionPasosPeatonesVehiculos,
        "Sí.",
        "Falta protección en pasos.",
      ),
    ),
  );
  return out;
}

// ───────────────────────── Entrada pública ─────────────────────────

export interface DatosInstalacionesEspeciales {
  asistencial?: DatosAsistencial;
  educacional?: DatosEducacional;
  humedo?: DatosHumedo;
  bano?: DatosBano;
  provisional?: DatosProvisional;
}

export function verificarInstalacionesEspecialesRIC11(
  d: DatosInstalacionesEspeciales,
): HallazgoRIC[] {
  return [
    ...(d.asistencial ? verificarAsistencial(d.asistencial) : []),
    ...(d.educacional ? verificarEducacional(d.educacional) : []),
    ...(d.humedo ? verificarHumedo(d.humedo) : []),
    ...(d.bano ? verificarBano(d.bano) : []),
    ...(d.provisional ? verificarProvisional(d.provisional) : []),
    hz(
      "N11-secciones-no-cotejadas",
      "RIC N°11",
      "7–15 · 17–22",
      "informativa",
      "Secciones del RIC N°11 sin verificación automatizada en esta versión",
      undefined,
      "No se dispone aquí de un ejemplar oficial legible cotejado para estas secciones; revisar el pliego impreso antes de emitir la memoria.",
    ),
  ];
}
