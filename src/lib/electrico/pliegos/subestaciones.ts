/**
 * RIC N°13 — Subestaciones y salas eléctricas (transformadores hasta 23.000 V).
 * Fuente: texto del pliego SEC (Res. Ex. N°33.877/2020). Cada valor lleva su
 * numeral. Lo que el pliego remite a otro documento (DS N°109/2017, RIC N°02
 * 5.4, RIC N°06) se informa como «verificar», nunca se inventa.
 */

import { crearHallazgo as hz, mayorOIgual, mostrar } from "./hallazgoBase";
import type { HallazgoRIC } from "./verificador";

export type UbicacionSubestacion = "INTERIOR" | "INTEMPERIE";

export type TipoSubestacion =
  | "AEREA"
  | "NIVEL_PISO"
  | "INTERIOR_EDIFICIO"
  | "RECINTO_AISLADO"
  | "BOVEDA"
  | "COMPACTA";

export type AislanteTransformador = "SECO" | "ACEITE" | "LIQUIDO_CLASE_K";

/** Tabla N°13.1 — distancias de seguridad (mm). `kv` = tensión nominal. */
export const TABLA_13_1 = [
  {
    kv: 2.4,
    kvMaxima: 2.75,
    interior: { entreFases: 130, faseTierra: 100 },
    intemperie: { entreFases: 150, faseTierra: 100 },
  },
  {
    kv: 3.3,
    kvMaxima: 3.6,
    interior: { entreFases: 150, faseTierra: 120 },
    intemperie: { entreFases: 180, faseTierra: 120 },
  },
  {
    kv: 4.16,
    kvMaxima: 5,
    interior: { entreFases: 170, faseTierra: 130 },
    intemperie: { entreFases: 180, faseTierra: 120 },
  },
  {
    kv: 6.6,
    kvMaxima: 7.2,
    interior: { entreFases: 200, faseTierra: 150 },
    intemperie: { entreFases: 200, faseTierra: 150 },
  },
  {
    kv: 13.2,
    kvMaxima: 15,
    interior: { entreFases: 300, faseTierra: 200 },
    intemperie: { entreFases: 300, faseTierra: 200 },
  },
  {
    kv: 23,
    kvMaxima: 25,
    interior: { entreFases: 400, faseTierra: 300 },
    intemperie: { entreFases: 500, faseTierra: 400 },
  },
] as const;

/** Tabla N°13.2 — distancia entre el elemento de protección y partes energizadas (mm). */
export const TABLA_13_2 = [
  {
    kv: 2.4,
    cajaCelda: 80,
    barreraBajaInterior: 500,
    barreraBajaIntemperie: 600,
    barreraAltaInterior: 160,
    barreraAltaIntemperie: 250,
  },
  {
    kv: 3.3,
    cajaCelda: 80,
    barreraBajaInterior: 500,
    barreraBajaIntemperie: 600,
    barreraAltaInterior: 160,
    barreraAltaIntemperie: 250,
  },
  {
    kv: 4.16,
    cajaCelda: 100,
    barreraBajaInterior: 500,
    barreraBajaIntemperie: 600,
    barreraAltaInterior: 200,
    barreraAltaIntemperie: 280,
  },
  {
    kv: 6.6,
    cajaCelda: 120,
    barreraBajaInterior: 500,
    barreraBajaIntemperie: 600,
    barreraAltaInterior: 250,
    barreraAltaIntemperie: 300,
  },
  {
    kv: 13.2,
    cajaCelda: 150,
    barreraBajaInterior: 500,
    barreraBajaIntemperie: 600,
    barreraAltaInterior: 250,
    barreraAltaIntemperie: 300,
  },
  {
    kv: 23,
    cajaCelda: 200,
    barreraBajaInterior: 500,
    barreraBajaIntemperie: 600,
    barreraAltaInterior: 300,
    barreraAltaIntemperie: 400,
  },
] as const;

/** Fila de las tablas 13.1/13.2 aplicable: la de tensión nominal igual o inmediatamente superior. */
function filaPorTension<T extends { kv: number }>(
  tabla: readonly T[],
  kv: number,
): T | null {
  if (kv > 23) return null;
  return tabla.find((f) => f.kv >= kv) ?? null;
}

/** Distancias mínimas entre partes energizadas (Tabla N°13.1, numeral 6.4.1). */
export function distanciasSeguridadSubestacion(
  kv: number,
  ubicacion: UbicacionSubestacion,
) {
  const fila = filaPorTension(TABLA_13_1, kv);
  if (!fila) return null;
  const d = ubicacion === "INTERIOR" ? fila.interior : fila.intemperie;
  return {
    kvFila: fila.kv,
    entreFasesMm: d.entreFases,
    faseTierraMm: d.faseTierra,
  };
}

export type TipoProteccionFisica =
  "CAJA_CELDA" | "BARRERA_MENOR_1_6M" | "BARRERA_MAYOR_1_6M";

/** Distancia mínima elemento de protección – partes energizadas (Tabla N°13.2, 6.4.6). */
export function distanciaElementoProteccionMm(
  kv: number,
  tipo: TipoProteccionFisica,
  ubicacion: UbicacionSubestacion,
): number | null {
  const f = filaPorTension(TABLA_13_2, kv);
  if (!f) return null;
  if (tipo === "CAJA_CELDA") return f.cajaCelda;
  const interior = ubicacion === "INTERIOR";
  if (tipo === "BARRERA_MENOR_1_6M")
    return interior ? f.barreraBajaInterior : f.barreraBajaIntemperie;
  return interior ? f.barreraAltaInterior : f.barreraAltaIntemperie;
}

/** Zona alcanzable de la mano (6.4.4): 2,5 m arriba, 1,0 m lateral, 1,0 m abajo + 1 cm por kV nominal. */
export function zonaAlcanzableManoM(kvNominal: number) {
  const extra = kvNominal * 0.01;
  return { arribaM: 2.5 + extra, lateralM: 1 + extra, abajoM: 1 + extra };
}

/** Espacios libres alrededor de los equipos (6.4.8). */
export function espacioLibreMinimo(equiposAAmbosLados: boolean) {
  return equiposAAmbosLados
    ? { anchoMm: 1200, alturaMm: 2000 }
    : { anchoMm: 1000, alturaMm: 3000 };
}

/**
 * Superficie libre mínima de ventilación natural (8.10): 20 cm² por kVA de
 * transformadores, con mínimo 0,1 m². La ventilación forzada exige 20
 * renovaciones por hora del volumen del recinto.
 */
export function ventilacionNaturalMinimaM2(potenciaTotalKva: number): number {
  return Math.max(0.1, potenciaTotalKva * 0.002);
}
export const RENOVACIONES_VENTILACION_FORZADA_POR_HORA = 20;

/** Capacidad mínima del foso colector (8.8): aceite del mayor + 30 % del de los demás. */
export function capacidadFosoAceiteL(
  volumenMayorL: number,
  otrosVolumenesL: readonly number[],
): number {
  return volumenMayorL + 0.3 * otrosVolumenesL.reduce((s, v) => s + v, 0);
}

/**
 * Máximo de la protección individual del primario (13.2): fusible ≤ 1,5 × In;
 * automático ≤ 3 × In. Si 1,5 × In no es capacidad comercial se toma la
 * superior más próxima (13.4) — eso lo resuelve el proyectista con el catálogo.
 */
export function proteccionPrimariaMaxA(
  inTransformadorA: number,
  tipo: "FUSIBLE" | "AUTOMATICO",
): number {
  return inTransformadorA * (tipo === "FUSIBLE" ? 1.5 : 3);
}

/** ¿Exige interruptor automático o reconectador por tamaño del empalme MT? (13.6: ≥ 500 kW). */
export function exigeAutomaticoPorEmpalmeMT(
  potenciaEmpalmeMTKw: number,
): boolean {
  return potenciaEmpalmeMTKw >= 500;
}

export interface DatosSubestacion {
  tipo: TipoSubestacion;
  tensionNominalKv: number;
  potenciaTotalKva: number;
  aislante: AislanteTransformador;
  altitudM?: number;
  /** 6.1.2 */
  proyectoPorInstaladorClaseA?: boolean;
  /** 6.1.3 */
  unilinealVisible?: boolean;
  /** 6.4.1 */
  distanciaEntreFasesMm?: number;
  distanciaFaseTierraMm?: number;
  /** 6.4.8 */
  anchoEspacioLibreMm?: number;
  alturaEspacioLibreMm?: number;
  equiposAAmbosLados?: boolean;
  /** 8.10 */
  ventilacionNaturalM2?: number;
  ventilacionForzadaRenovPorHora?: number;
  /** 8.8 / 8.9 */
  volumenAceiteMayorL?: number;
  volumenesAceiteOtrosL?: number[];
  capacidadFosoL?: number;
  umbralPuertaM?: number;
  /** 8.6 */
  puertaServicioAnchoM?: number;
  puertaServicioAltoM?: number;
  puertaServicioAbreHaciaExterior?: boolean;
  /** 7.2.3–7.2.16 (nivel de suelo) */
  cierre?: {
    alturaM: number;
    distanciaAEquipoM: number;
    colindaSitioPublico: boolean;
    aberturaMallaMm?: number;
    diametroAlambreMm?: number;
    conexionesATierra?: number;
    perimetroM?: number;
  };
  baseConcretoEspesorM?: number;
  gravillaEspesorM?: number;
  /** 9.4 (aceite dentro de edificios) */
  muroAlbanileriaEspesorM?: number;
  muroHormigonEspesorM?: number;
  distanciaEscapeAlExteriorM?: number;
  muroSeparacionEntreTransformadoresAlturaM?: number;
  /** 9.7 / 9.8 */
  sondaTemperaturaOReleBuchholz?: boolean;
  /** 13.1–13.5 */
  desconectadorPrimario?: boolean;
  proteccionPrimaria?: { tipo: "FUSIBLE" | "AUTOMATICO"; multiploIn: number };
  impedanciaPu?: number;
  /** 13.6 */
  potenciaEmpalmeMTKw?: number;
  tieneAutomaticoOReconectador?: boolean;
  /** 13.9 */
  estudioCoordinacionConDistribuidora?: boolean;
  /** 14.1.1 */
  puestaATierraProteccionMT?: boolean;
}

const P = "RIC N°13";

export function verificarSubestacionRIC13(d: DatosSubestacion): HallazgoRIC[] {
  const out: HallazgoRIC[] = [];
  const interior =
    d.tipo === "INTERIOR_EDIFICIO" ||
    d.tipo === "RECINTO_AISLADO" ||
    d.tipo === "BOVEDA";
  const ubic: UbicacionSubestacion = interior ? "INTERIOR" : "INTEMPERIE";

  if (d.tensionNominalKv > 23) {
    out.push(
      hz(
        "N13-2",
        P,
        "2",
        "bloqueante",
        "El pliego aplica a transformadores de hasta 23.000 V",
        false,
        `Tensión declarada ${d.tensionNominalKv} kV: fuera del alcance del RIC N°13.`,
      ),
    );
    return out;
  }

  out.push(
    hz(
      "N13-6.1.2",
      P,
      "6.1.2",
      "bloqueante",
      "Proyecto de la subestación ejecutado por instalador eléctrico autorizado clase A",
      d.proyectoPorInstaladorClaseA,
      d.proyectoPorInstaladorClaseA === undefined
        ? "No declarado."
        : d.proyectoPorInstaladorClaseA
          ? "Declarado."
          : "El proyecto debe ser de un instalador clase A.",
    ),
  );
  out.push(
    hz(
      "N13-6.1.3",
      P,
      "6.1.3",
      "advertencia",
      "Esquema unilineal visible, próximo a los tableros, hasta la última protección",
      d.unilinealVisible,
      d.unilinealVisible === undefined
        ? "No declarado."
        : d.unilinealVisible
          ? "Declarado."
          : "Falta el unilineal visible.",
    ),
  );

  if (d.altitudM !== undefined && d.altitudM > 1000) {
    out.push(
      hz(
        "N13-6.3.6",
        P,
        "6.3.6",
        "advertencia",
        "Sobre 1.000 m s. n. m. aplicar las precauciones de las normas o del fabricante",
        null,
        `Altitud ${d.altitudM} m: corregir los equipos según indicación del fabricante.`,
      ),
    );
  }

  const dist = distanciasSeguridadSubestacion(d.tensionNominalKv, ubic);
  if (dist) {
    out.push(
      hz(
        "N13-6.4.1-fases",
        P,
        "6.4.1 · Tabla 13.1",
        "bloqueante",
        `Distancia entre fases ≥ ${dist.entreFasesMm} mm (${ubic.toLowerCase()}, fila ${dist.kvFila} kV)`,
        mayorOIgual(d.distanciaEntreFasesMm, dist.entreFasesMm),
        `Declarada ${mostrar(d.distanciaEntreFasesMm, "mm")}.`,
      ),
    );
    out.push(
      hz(
        "N13-6.4.1-tierra",
        P,
        "6.4.1 · Tabla 13.1",
        "bloqueante",
        `Distancia fase–tierra ≥ ${dist.faseTierraMm} mm (${ubic.toLowerCase()}, fila ${dist.kvFila} kV)`,
        mayorOIgual(d.distanciaFaseTierraMm, dist.faseTierraMm),
        `Declarada ${mostrar(d.distanciaFaseTierraMm, "mm")}.`,
      ),
    );
  }

  const esp = espacioLibreMinimo(!!d.equiposAAmbosLados);
  out.push(
    hz(
      "N13-6.4.8-ancho",
      P,
      "6.4.8",
      "bloqueante",
      `Espacio libre alrededor de equipos: ancho ≥ ${esp.anchoMm} mm`,
      mayorOIgual(d.anchoEspacioLibreMm, esp.anchoMm),
      `Declarado ${mostrar(d.anchoEspacioLibreMm, "mm")}.`,
    ),
  );
  out.push(
    hz(
      "N13-6.4.8-alto",
      P,
      "6.4.8",
      "bloqueante",
      `Espacio libre alrededor de equipos: altura ≥ ${esp.alturaMm} mm`,
      mayorOIgual(d.alturaEspacioLibreMm, esp.alturaMm),
      `Declarada ${mostrar(d.alturaEspacioLibreMm, "mm")}.`,
    ),
  );

  // Nivel de suelo: cierre de protección
  if (d.tipo === "NIVEL_PISO") {
    const c = d.cierre;
    out.push(
      hz(
        "N13-7.2.6-altura",
        P,
        "7.2.6",
        "bloqueante",
        c?.colindaSitioPublico
          ? "Cierre de protección de altura ≥ 2,50 m (colinda con sitio público) con protección contra escalamiento"
          : "Cierre de protección de altura ≥ 2,00 m",
        c ? c.alturaM >= (c.colindaSitioPublico ? 2.5 : 2.0) : undefined,
        `Altura ${mostrar(c?.alturaM, "m")}.`,
      ),
    );
    out.push(
      hz(
        "N13-7.2.6-distancia",
        P,
        "7.2.6",
        "bloqueante",
        "Cierre a ≥ 1,50 m (horizontal) de cualquier punto del equipo",
        c ? c.distanciaAEquipoM >= 1.5 : undefined,
        `Distancia ${mostrar(c?.distanciaAEquipoM, "m")}.`,
      ),
    );
    if (
      c?.aberturaMallaMm !== undefined ||
      c?.diametroAlambreMm !== undefined
    ) {
      out.push(
        hz(
          "N13-7.2.5",
          P,
          "7.2.5",
          "bloqueante",
          "Reja: malla ≤ 50 mm de abertura y alambre de acero galvanizado ≥ 3 mm",
          c.aberturaMallaMm !== undefined && c.diametroAlambreMm !== undefined
            ? c.aberturaMallaMm <= 50 && c.diametroAlambreMm >= 3
            : undefined,
          `Malla ${mostrar(c.aberturaMallaMm, "mm")}, alambre ${mostrar(c.diametroAlambreMm, "mm")}.`,
        ),
      );
    }
    if (c?.perimetroM !== undefined) {
      const minTierra = Math.max(2, Math.ceil(c.perimetroM / 15));
      out.push(
        hz(
          "N13-7.2.10",
          P,
          "7.2.10",
          "bloqueante",
          `Reja metálica a tierra: 1 conexión por cada 15 m de perímetro, mínimo 2 (≥ ${minTierra})`,
          c.conexionesATierra === undefined
            ? undefined
            : c.conexionesATierra >= minTierra,
          `${mostrar(c.conexionesATierra)} conexión(es) declarada(s).`,
        ),
      );
    }
    out.push(
      hz(
        "N13-7.2.3",
        P,
        "7.2.3",
        "bloqueante",
        "Base de concreto ≥ 0,25 m de espesor bajo el equipo",
        mayorOIgual(d.baseConcretoEspesorM, 0.25),
        `Declarado ${mostrar(d.baseConcretoEspesorM, "m")}.`,
      ),
    );
    out.push(
      hz(
        "N13-7.2.15",
        P,
        "7.2.15",
        "advertencia",
        "Capa de gravilla ≥ 0,05 m en el suelo de la zona, 1 m más allá del cierre",
        mayorOIgual(d.gravillaEspesorM, 0.05),
        `Declarada ${mostrar(d.gravillaEspesorM, "m")}.`,
      ),
    );
  }

  // Recintos bajo techo / bóveda
  if (interior) {
    const minVent = ventilacionNaturalMinimaM2(d.potenciaTotalKva);
    const ventOk =
      d.ventilacionNaturalM2 !== undefined
        ? d.ventilacionNaturalM2 >= minVent
        : d.ventilacionForzadaRenovPorHora !== undefined
          ? d.ventilacionForzadaRenovPorHora >=
            RENOVACIONES_VENTILACION_FORZADA_POR_HORA
          : undefined;
    out.push(
      hz(
        "N13-8.10",
        P,
        "8.10",
        "bloqueante",
        `Ventilación: natural ≥ ${minVent.toFixed(2)} m² (20 cm²/kVA, mín. 0,1 m²) o forzada ≥ ${RENOVACIONES_VENTILACION_FORZADA_POR_HORA} renovaciones/hora`,
        ventOk,
        `Natural ${mostrar(d.ventilacionNaturalM2, "m²")} · forzada ${mostrar(d.ventilacionForzadaRenovPorHora, "ren/h")}.`,
      ),
    );

    out.push(
      hz(
        "N13-8.6-medidas",
        P,
        "8.6",
        "bloqueante",
        "Puerta de servicio ≥ 0,80 × 2,10 m",
        d.puertaServicioAnchoM === undefined ||
          d.puertaServicioAltoM === undefined
          ? undefined
          : d.puertaServicioAnchoM >= 0.8 && d.puertaServicioAltoM >= 2.1,
        `Declarada ${mostrar(d.puertaServicioAnchoM, "m")} × ${mostrar(d.puertaServicioAltoM, "m")}.`,
      ),
    );
    out.push(
      hz(
        "N13-8.6-abre",
        P,
        "8.6",
        "bloqueante",
        "Puerta de servicio abre hacia el exterior, con cerradura que abre desde dentro sin llave",
        d.puertaServicioAbreHaciaExterior,
        d.puertaServicioAbreHaciaExterior === undefined
          ? "No declarado."
          : d.puertaServicioAbreHaciaExterior
            ? "Declarado."
            : "Debe abrir hacia el exterior.",
      ),
    );

    if (d.aislante === "ACEITE") {
      const mayor = d.volumenAceiteMayorL;
      if (mayor !== undefined) {
        const minFoso = capacidadFosoAceiteL(
          mayor,
          d.volumenesAceiteOtrosL ?? [],
        );
        const fosoOk =
          d.capacidadFosoL !== undefined
            ? d.capacidadFosoL >= minFoso
            : d.umbralPuertaM !== undefined
              ? d.umbralPuertaM >= 0.1
              : undefined;
        out.push(
          hz(
            "N13-8.8",
            P,
            "8.8–8.9",
            "bloqueante",
            `Foso colector ≥ ${minFoso.toFixed(0)} L (aceite del mayor + 30 % de los demás) o, sin foso, umbral de puerta ≥ 0,10 m`,
            fosoOk,
            `Foso ${mostrar(d.capacidadFosoL, "L")} · umbral ${mostrar(d.umbralPuertaM, "m")}.`,
          ),
        );
      } else {
        out.push(
          hz(
            "N13-8.8",
            P,
            "8.8–8.9",
            "bloqueante",
            "Foso colector de aceite (aceite del mayor + 30 % de los demás)",
            undefined,
            "No se declaró el volumen de aceite.",
          ),
        );
      }
    }
  }

  // Dentro de edificios de uso general
  if (d.tipo === "INTERIOR_EDIFICIO") {
    out.push(
      hz(
        "N13-9.1",
        P,
        "9.1 · RIC N°02 5.4.9",
        "bloqueante",
        "Dentro de edificios solo aislantes tipo seco o líquido clase K (ignición > 300 °C)",
        d.aislante !== "ACEITE",
        d.aislante === "ACEITE"
          ? "Aceite mineral no se acepta en esta ubicación salvo las condiciones del 9.4–9.6."
          : `Aislante ${d.aislante}.`,
      ),
    );
    if (d.aislante === "ACEITE") {
      const albanil = d.muroAlbanileriaEspesorM,
        horm = d.muroHormigonEspesorM;
      out.push(
        hz(
          "N13-9.4",
          P,
          "9.4",
          "bloqueante",
          "Muros resistentes al fuego: albañilería ≥ 0,20 m (con enlucido) u hormigón armado ≥ 0,10 m",
          albanil === undefined && horm === undefined
            ? undefined
            : (albanil ?? 0) >= 0.2 || (horm ?? 0) >= 0.1,
          `Albañilería ${mostrar(albanil, "m")} · hormigón ${mostrar(horm, "m")}.`,
        ),
      );
      out.push(
        hz(
          "N13-9.5",
          P,
          "9.5",
          "bloqueante",
          "Acceso desde el exterior y vía de escape al exterior < 10 m",
          d.distanciaEscapeAlExteriorM === undefined
            ? undefined
            : d.distanciaEscapeAlExteriorM < 10,
          `Declarada ${mostrar(d.distanciaEscapeAlExteriorM, "m")}.`,
        ),
      );
      if (d.potenciaTotalKva > 250) {
        out.push(
          hz(
            "N13-9.8",
            P,
            "9.8",
            "bloqueante",
            "Aceite > 250 kVA en edificio: detector de sobretemperatura o relé Buchholz",
            d.sondaTemperaturaOReleBuchholz,
            d.sondaTemperaturaOReleBuchholz === undefined
              ? "No declarado."
              : d.sondaTemperaturaOReleBuchholz
                ? "Declarado."
                : "Falta el dispositivo.",
          ),
        );
      }
    } else if (d.aislante === "SECO" && d.potenciaTotalKva > 100) {
      out.push(
        hz(
          "N13-9.7",
          P,
          "9.7",
          "bloqueante",
          "Transformador seco > 100 kVA en edificio: sondas de temperatura (PT100) o equivalente",
          d.sondaTemperaturaOReleBuchholz,
          d.sondaTemperaturaOReleBuchholz === undefined
            ? "No declarado."
            : d.sondaTemperaturaOReleBuchholz
              ? "Declarado."
              : "Falta el dispositivo.",
        ),
      );
    }
  }

  // Protecciones
  out.push(
    hz(
      "N13-13.1",
      P,
      "13.1",
      "bloqueante",
      "Interruptor o desconectador que permita desconectar el transformador del alimentador primario",
      d.desconectadorPrimario,
      d.desconectadorPrimario === undefined
        ? "No declarado."
        : d.desconectadorPrimario
          ? "Declarado."
          : "Falta el desconectador.",
    ),
  );
  if (d.proteccionPrimaria) {
    const lim = d.proteccionPrimaria.tipo === "FUSIBLE" ? 1.5 : 3;
    out.push(
      hz(
        "N13-13.2",
        P,
        "13.2",
        "bloqueante",
        `Protección individual del primario ≤ ${lim} × In (${d.proteccionPrimaria.tipo === "FUSIBLE" ? "fusible" : "automático"}); se acepta la capacidad comercial superior más próxima (13.4)`,
        d.proteccionPrimaria.multiploIn <= lim,
        `Declarada ${d.proteccionPrimaria.multiploIn} × In.`,
      ),
    );
  }
  if (d.impedanciaPu !== undefined) {
    out.push(
      hz(
        "N13-13.5",
        P,
        "13.5 · Tabla 13.3",
        "advertencia",
        "Cotejar la protección del transformador con la Tabla 13.3 impresa cuando corresponda",
        d.proteccionPrimaria ? null : undefined,
        d.proteccionPrimaria
          ? "Se declaró protección individual. La Tabla 13.3 no se usa aquí para afirmar cumplimiento."
          : "No hay protección individual declarada; la tabla está degradada y no se calcula el límite. Verificar con el pliego oficial impreso.",
      ),
    );
  }
  if (d.potenciaEmpalmeMTKw !== undefined) {
    const exige = exigeAutomaticoPorEmpalmeMT(d.potenciaEmpalmeMTKw);
    out.push(
      hz(
        "N13-13.6",
        P,
        "13.6",
        "bloqueante",
        "Empalme MT ≥ 500 kW: protección con interruptor automático o reconectador",
        exige ? d.tieneAutomaticoOReconectador : null,
        exige
          ? d.tieneAutomaticoOReconectador === undefined
            ? "No declarado."
            : d.tieneAutomaticoOReconectador
              ? "Declarado."
              : "Falta el automático o reconectador."
          : "Empalme < 500 kW: no exigido por este numeral.",
      ),
    );
  }
  if (interior) {
    out.push(
      hz(
        "N13-13.9",
        P,
        "13.9",
        "bloqueante",
        "Estudio de coordinación de protecciones con los datos de la empresa distribuidora",
        d.estudioCoordinacionConDistribuidora,
        d.estudioCoordinacionConDistribuidora === undefined
          ? "No declarado."
          : d.estudioCoordinacionConDistribuidora
            ? "Declarado."
            : "Falta el estudio.",
      ),
    );
  }
  out.push(
    hz(
      "N13-14.1.1",
      P,
      "14.1.1 · RIC N°06 sec. 7",
      "bloqueante",
      "Partes metálicas no activas y equipos MT conectados a puesta a tierra de protección",
      d.puestaATierraProteccionMT,
      d.puestaATierraProteccionMT === undefined
        ? "No declarado."
        : d.puestaATierraProteccionMT
          ? "Declarado."
          : "Falta la puesta a tierra de protección.",
    ),
  );
  out.push(
    hz(
      "N13-DS109",
      P,
      "6.3.1 · 7.1.1 · 8.1",
      "informativa",
      "Disposiciones constructivas del DS N°109/2017 (Ministerio de Energía)",
      null,
      "El pliego remite al DS N°109/2017 para subestaciones aéreas, a la intemperie y de interior: no está codificado aquí; verificar en el proyecto.",
    ),
  );
  return out;
}
