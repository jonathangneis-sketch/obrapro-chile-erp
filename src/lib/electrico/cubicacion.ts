/**
 * Cubicación de materiales del tablero — RIC N°18 6.2.5.
 *
 * RIC N°18 6.2.5.1: «se detallará en forma clara cada uno de los equipos,
 * materiales y accesorios que componen la instalación terminada […] indicando
 * las cantidades totales empleadas».
 *
 * Función pura: no recalcula nada. Suma lo que el motor del cuadro de cargas
 * (`ElectricalEngine.auditTablero`) ya dimensionó para cada circuito real:
 *  - disyuntores por polos y amperaje, diferenciales y protección general;
 *  - metros de conductor por sección (fase + neutro, y protección PE según
 *    RIC N°06 Anexo 6.7 a través de `seccionPEProteccion`);
 *  - metros de ducto por diámetro nominal. El diámetro se cita a RIC N°04
 *    Tabla N°4.17 (7.16.1.12) solo cuando la tabla lo entrega; si el motor lo
 *    obtuvo por área (más de 5 conductores) o el tramo supera 20 m (7.16.1.13
 *    exige cajas de paso), la partida queda «verificar».
 *
 * No agrega mermas, reservas ni largos que nadie declaró: el largo de cada
 * partida es el largo declarado del circuito. El alimentador se cubica en su
 * propio cálculo (su largo no está en el cuadro de cargas) y queda pendiente.
 */

import type { TableroAuditResult } from "@/lib/engines/electric";
import {
  ductoNominalMm,
  seccionPEProteccion,
} from "@/lib/electrico/pliegos/conductores";

export const FUENTE_CUBICACION = "RIC N°18 6.2.5";
export const FUENTE_DUCTO = "RIC N°04 Tabla N°4.17 (7.16.1.12)";
/** RIC N°04 7.16.1.13 — largo máximo de tramo para el que valen las Tablas 4.17 a 4.20. */
export const LARGO_MAX_TRAMO_TABLA_DUCTO_M = 20;

export interface PartidaProteccion {
  descripcion: string;
  polos: number;
  amperes: number;
  cantidad: number;
  circuitos: string[];
}

export interface PartidaConductor {
  seccionMm2: number;
  funcion: "fase-neutro" | "proteccion";
  metros: number;
  circuitos: string[];
}

export interface PartidaDucto {
  /** Diámetro nominal (mm) o null si el motor no entregó uno reconocible. */
  diametroMm: number | null;
  metros: number;
  estado: "calculado" | "verificar";
  fuente: string;
  circuitos: string[];
  nota?: string;
}

export interface CubicacionTablero {
  disyuntores: PartidaProteccion[];
  diferenciales: PartidaProteccion[];
  general: PartidaProteccion | null;
  conductores: PartidaConductor[];
  ductos: PartidaDucto[];
  /** Totales de control (suma de partidas). */
  totales: { conductorM: number; ductoM: number; protecciones: number };
  /** Lo que la cubicación no puede cerrar con los datos del cuadro. */
  pendientes: string[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function acumular<T extends { circuitos: string[] }>(
  mapa: Map<string, T>,
  clave: string,
  crear: () => T,
  sumar: (t: T) => void,
  circuito: string,
) {
  const t = mapa.get(clave) ?? crear();
  sumar(t);
  if (!t.circuitos.includes(circuito)) t.circuitos.push(circuito);
  mapa.set(clave, t);
}

function diametroDeCanalizacion(id: string): number | null {
  const m = /^pvc_(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

export function cubicarTablero(
  audit: Pick<TableroAuditResult, "computedTablero">,
): CubicacionTablero {
  const t = audit.computedTablero;
  const disy = new Map<string, PartidaProteccion>();
  const cond = new Map<string, PartidaConductor>();
  const ductos = new Map<string, PartidaDucto>();
  const pendientes: string[] = [];

  for (const c of t.circuits) {
    const nombre = c.name || c.id;
    const polos = c.phases === 3 ? 3 : 1;
    acumular(
      disy,
      `${polos}-${c.disyuntorAmp}`,
      () => ({
        descripcion: `Disyuntor termomagnético ${polos}×${c.disyuntorAmp} A`,
        polos,
        amperes: c.disyuntorAmp,
        cantidad: 0,
        circuitos: [],
      }),
      (p) => (p.cantidad += 1),
      nombre,
    );

    const largo =
      Number.isFinite(c.lengthMeters) && c.lengthMeters > 0
        ? c.lengthMeters
        : 0;
    if (largo === 0)
      pendientes.push(
        `${nombre}: sin largo declarado; no se cubica su conductor ni su ducto.`,
      );

    acumular(
      cond,
      `fn-${c.sectionMm2}`,
      (): PartidaConductor => ({
        seccionMm2: c.sectionMm2,
        funcion: "fase-neutro",
        metros: 0,
        circuitos: [],
      }),
      (p) => (p.metros += largo * c.numConductores),
      nombre,
    );
    const pe = seccionPEProteccion(c.sectionMm2);
    acumular(
      cond,
      `pe-${pe}`,
      (): PartidaConductor => ({
        seccionMm2: pe,
        funcion: "proteccion",
        metros: 0,
        circuitos: [],
      }),
      (p) => (p.metros += largo),
      nombre,
    );

    const diametro = diametroDeCanalizacion(c.canalizacionId);
    const deTabla = ductoNominalMm(c.sectionMm2, c.numConductores + 1, "H07");
    const tabulado = diametro !== null && deTabla === diametro;
    const tramoLargo = largo > LARGO_MAX_TRAMO_TABLA_DUCTO_M;
    const estado: PartidaDucto["estado"] =
      tabulado && !tramoLargo ? "calculado" : "verificar";
    const nota = !tabulado
      ? "Diámetro obtenido por área (fuera de la Tabla 4.17): verificar contra la Tabla 4.21."
      : tramoLargo
        ? `Tramo sobre ${LARGO_MAX_TRAMO_TABLA_DUCTO_M} m: RIC N°04 7.16.1.13 exige cajas de paso intermedias.`
        : undefined;
    acumular(
      ductos,
      `${diametro ?? c.canalizacionId}-${estado}`,
      () => ({
        diametroMm: diametro,
        metros: 0,
        estado,
        fuente: tabulado
          ? FUENTE_DUCTO
          : "Cálculo por área (RIC N°04 Tabla N°4.21)",
        circuitos: [],
        ...(nota ? { nota } : {}),
      }),
      (p) => (p.metros += largo),
      nombre,
    );
  }

  const diferenciales: PartidaProteccion[] = [];
  const difMap = new Map<string, PartidaProteccion>();
  for (const d of t.diferenciales) {
    const polos = t.phases === 3 ? 4 : 2;
    const clave = `${polos}-${d.capacidadAmp}-${d.sensibilidadMa}`;
    const p = difMap.get(clave) ?? {
      descripcion: `Protector diferencial ${polos}×${d.capacidadAmp} A ${d.sensibilidadMa} mA`,
      polos,
      amperes: d.capacidadAmp,
      cantidad: 0,
      circuitos: [],
    };
    p.cantidad += 1;
    const nombres = d.circuitIds.map(
      (id) => t.circuits.find((c) => c.id === id)?.name || id,
    );
    p.circuitos.push(...nombres);
    difMap.set(clave, p);
  }
  diferenciales.push(...difMap.values());

  const general: PartidaProteccion | null =
    t.circuits.length > 0
      ? {
          descripcion: `Interruptor general ${t.phases === 3 ? "4" : "2"}×${t.disyuntorGeneralAmp} A de corte omnipolar`,
          polos: t.phases === 3 ? 4 : 2,
          amperes: t.disyuntorGeneralAmp,
          cantidad: 1,
          circuitos: [],
        }
      : null;

  if (t.circuits.length > 0) {
    pendientes.push(
      "Alimentador general: su largo y sección se cubican en el cálculo del alimentador (RIC N°03).",
    );
  }

  const conductores = Array.from(cond.values())
    .filter((c) => c.metros > 0)
    .map((c) => ({ ...c, metros: r1(c.metros) }))
    .sort(
      (a, b) =>
        a.funcion.localeCompare(b.funcion) || a.seccionMm2 - b.seccionMm2,
    );
  const listaDuctos = Array.from(ductos.values())
    .filter((d) => d.metros > 0)
    .map((d) => ({ ...d, metros: r1(d.metros) }))
    .sort((a, b) => (a.diametroMm ?? 999) - (b.diametroMm ?? 999));
  const disyuntores = Array.from(disy.values()).sort(
    (a, b) => a.polos - b.polos || a.amperes - b.amperes,
  );

  return {
    disyuntores,
    diferenciales,
    general,
    conductores,
    ductos: listaDuctos,
    totales: {
      conductorM: r1(conductores.reduce((s, c) => s + c.metros, 0)),
      ductoM: r1(listaDuctos.reduce((s, d) => s + d.metros, 0)),
      protecciones:
        disyuntores.reduce((s, d) => s + d.cantidad, 0) +
        diferenciales.reduce((s, d) => s + d.cantidad, 0) +
        (general ? 1 : 0),
    },
    pendientes,
  };
}
