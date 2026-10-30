/**
 * Estado editable del cuadro de cálculo por tramos (RIDAA Art. 52 b.e) y su
 * paso a `cuadroTramosAgua`. Todo se captura como texto; un valor vacío o no
 * numérico se informa como faltante: no se completa con valores propios.
 * Solo tres campos tienen valor 0 cuando se dejan vacíos (y se declara en
 * pantalla): longitud equivalente de accesorios, gasto instalado informativo
 * y altura del artefacto sobre el terreno.
 */

import {
  cuadroTramosAgua,
  type CuadroTramosAgua,
  type TramoAguaCuadro,
} from "./cuadroTramos";

export interface FilaEntradaCuadro {
  id: string;
  desde: string;
  hasta: string;
  longitudRealM: string;
  longitudEquivalenteM: string;
  gastoInstaladoLmin: string;
  gastoDisenoLmin: string;
  diametroInteriorMm: string;
  material: string;
  esInterior: boolean;
  cotaTerrenoHastaM: string;
  alturaArtefactoM: string;
}

export interface EstadoCuadroTramos {
  abastecimiento: "MATRIZ" | "MECANICO";
  origen: { nodo: string; cotaTerrenoM: string; presionMca: string };
  tramos: FilaEntradaCuadro[];
}

export function estadoCuadroInicial(): EstadoCuadroTramos {
  return {
    abastecimiento: "MATRIZ",
    origen: { nodo: "1", cotaTerrenoM: "", presionMca: "" },
    tramos: [],
  };
}

export function filaCuadroVacia(id: string, desde = "", hasta = ""): FilaEntradaCuadro {
  return {
    id,
    desde,
    hasta,
    longitudRealM: "",
    longitudEquivalenteM: "",
    gastoInstaladoLmin: "",
    gastoDisenoLmin: "",
    diametroInteriorMm: "",
    material: "Cobre",
    esInterior: true,
    cotaTerrenoHastaM: "",
    alturaArtefactoM: "",
  };
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

export function normalizarEstadoCuadro(raw: unknown): EstadoCuadroTramos {
  const base = estadoCuadroInicial();
  if (typeof raw !== "object" || raw === null) return base;
  const r = raw as Record<string, unknown>;
  const o = (typeof r.origen === "object" && r.origen !== null ? r.origen : {}) as Record<string, unknown>;
  const tramos = Array.isArray(r.tramos) ? r.tramos : [];
  return {
    abastecimiento: r.abastecimiento === "MECANICO" ? "MECANICO" : "MATRIZ",
    origen: {
      nodo: str(o.nodo) || base.origen.nodo,
      cotaTerrenoM: str(o.cotaTerrenoM),
      presionMca: str(o.presionMca),
    },
    tramos: tramos
      .filter((t): t is Record<string, unknown> => typeof t === "object" && t !== null)
      .map((t, i) => ({
        id: str(t.id) || `T${i + 1}`,
        desde: str(t.desde),
        hasta: str(t.hasta),
        longitudRealM: str(t.longitudRealM),
        longitudEquivalenteM: str(t.longitudEquivalenteM),
        gastoInstaladoLmin: str(t.gastoInstaladoLmin),
        gastoDisenoLmin: str(t.gastoDisenoLmin),
        diametroInteriorMm: str(t.diametroInteriorMm),
        material: str(t.material) || "Cobre",
        esInterior: t.esInterior === false ? false : true,
        cotaTerrenoHastaM: str(t.cotaTerrenoHastaM),
        alturaArtefactoM: str(t.alturaArtefactoM),
      })),
  };
}

/** Número desde texto con coma o punto; `null` si está vacío o no es número. */
export function numeroDeTexto(v: string): number | null {
  const t = v.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export interface CuadroDesdeEstado {
  resultado: CuadroTramosAgua | null;
  /** Datos que faltan o no son numéricos; con alguno no se calcula. */
  faltantes: string[];
}

export function calcularCuadroDesdeEstado(e: EstadoCuadroTramos): CuadroDesdeEstado {
  const faltantes: string[] = [];
  const cota = numeroDeTexto(e.origen.cotaTerrenoM);
  const presion = numeroDeTexto(e.origen.presionMca);
  if (cota === null) faltantes.push("cota de terreno del origen");
  if (presion === null) faltantes.push("presión disponible en el origen");
  if (e.origen.nodo.trim() === "") faltantes.push("nodo de origen");
  if (e.tramos.length === 0) faltantes.push("al menos un tramo");

  const tramos: TramoAguaCuadro[] = [];
  e.tramos.forEach((f, i) => {
    const et = f.id || `T${i + 1}`;
    const L = numeroDeTexto(f.longitudRealM);
    const Q = numeroDeTexto(f.gastoDisenoLmin);
    const D = numeroDeTexto(f.diametroInteriorMm);
    const Z = numeroDeTexto(f.cotaTerrenoHastaM);
    if (f.desde.trim() === "" || f.hasta.trim() === "") faltantes.push(`${et}: nodos desde/hasta`);
    if (L === null) faltantes.push(`${et}: longitud real`);
    if (Q === null) faltantes.push(`${et}: gasto de diseño`);
    if (D === null) faltantes.push(`${et}: diámetro interior`);
    if (Z === null) faltantes.push(`${et}: cota de terreno`);
    if (L !== null && Q !== null && D !== null && Z !== null) {
      tramos.push({
        id: et,
        desde: f.desde.trim(),
        hasta: f.hasta.trim(),
        longitudRealM: L,
        longitudEquivalenteM: numeroDeTexto(f.longitudEquivalenteM) ?? 0,
        gastoInstaladoLmin: numeroDeTexto(f.gastoInstaladoLmin) ?? 0,
        gastoDisenoLmin: Q,
        diametroInteriorMm: D,
        material: f.material,
        esInterior: f.esInterior,
        cotaTerrenoHastaM: Z,
        alturaArtefactoM: numeroDeTexto(f.alturaArtefactoM) ?? 0,
      });
    }
  });

  if (faltantes.length > 0 || cota === null || presion === null) {
    return { resultado: null, faltantes };
  }
  return {
    resultado: cuadroTramosAgua({
      origen: { nodo: e.origen.nodo.trim(), cotaTerrenoM: cota, presionMca: presion },
      tramos,
      abastecimiento: e.abastecimiento,
    }),
    faltantes,
  };
}
