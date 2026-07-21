/**
 * MOTOR DE ANÁLISIS MATRICIAL 2D — Método de Rigidez Directa
 * (Direct Stiffness Method)
 *
 * Resuelve reticulados (cerchas — barras biarticuladas, solo carga axial) y
 * pórticos planos (elementos viga-columna con axial + corte + flexión) por
 * ensamblaje de matriz de rigidez global y solución del sistema lineal.
 *
 * Referencia teórica: Przemieniecki, "Theory of Matrix Structural Analysis";
 * McGuire, Gallagher & Ziemian, "Matrix Structural Analysis" (2ª ed.).
 *
 * VALIDACIÓN: el algoritmo fue verificado numéricamente contra 4 soluciones
 * de forma cerrada antes de integrarse (ver __tests__/analisisMatricial.test.ts):
 *   1. Voladizo con carga puntual en la punta (δ = PL³/3EI, M_empotr. = PL)
 *   2. Voladizo con carga distribuida uniforme (δ = wL⁴/8EI, M_empotr. = wL²/2)
 *   3. Viga simplemente apoyada con carga puntual al centro (δ = PL³/48EI, M = PL/4)
 *   4. Cercha de 2 barras con carga en el ápice (método de los nudos)
 * Los 4 casos calzan con la solución analítica dentro de tolerancia de punto flotante.
 *
 * DECISIÓN DE ALCANCE: un modelo es 100% reticulado (2 GDL/nodo, sin giro) o
 * 100% pórtico (3 GDL/nodo). No se mezclan tipos de elemento en un mismo
 * modelo — evita la complejidad y el riesgo de mapeos de GDL dinámicos por
 * nodo. Si se necesita un pórtico arriostrado con diagonales rotuladas,
 * modelarlas como elementos "portico" de inercia muy baja es una alternativa
 * de predimensionamiento razonable.
 *
 * Unidades internas: kN, m, kPa (kN/m²), kN·m.
 * Unidades de entrada de sección: E en MPa, A en cm², I en cm⁴ — consistente
 * con StructuralEngine (src/lib/engines/structural.ts) de este mismo módulo.
 *
 * ⚠️ AVISO LEGAL: herramienta de apoyo al cálculo y predimensionamiento.
 * El proyecto ejecutivo requiere revisión y firma de Ingeniero Civil
 * Estructural habilitado (DS N°10/2018, Ley General de Urbanismo y
 * Construcciones Art. 17).
 */

import {
  crearMatriz,
  crearVector,
  multiplicarMatrices,
  transponer,
  resolverSistema,
} from "./linalg";

// ── Tipos de entrada ──────────────────────────────────────────────────────

export type TipoElementoMatricial = "reticulado" | "portico";

export interface NodoMatricial {
  id: number;
  x: number; // m
  y: number; // m
  restrFx: boolean;
  restrFy: boolean;
  /** Ignorado en modelos tipo reticulado (sin GDL rotacional). */
  restrMz: boolean;
}

export interface ElementoMatricial {
  id: number;
  nodoI: number;
  nodoJ: number;
  tipo: TipoElementoMatricial;
  /** Módulo de elasticidad, MPa. Acero A36/A992 ≈ 200000, Hormigón G25 ≈ 23500. */
  E_MPa: number;
  /** Área de la sección, cm². */
  A_cm2: number;
  /** Momento de inercia de la sección, cm⁴. Ignorado si tipo === "reticulado". */
  I_cm4: number;
}

export interface CargaNodalMatricial {
  nodoId: number;
  Fx?: number; // kN
  Fy?: number; // kN
  /** Ignorado en modelos tipo reticulado. */
  Mz?: number; // kN·m
}

export interface CargaDistribuidaMatricial {
  elementoId: number;
  /** kN/m en dirección global +X. Solo válido en elementos tipo pórtico. */
  wx?: number;
  /** kN/m en dirección global +Y (peso propio/sobrecarga: usar valor negativo). */
  wy?: number;
}

export interface InputAnalisisMatricial {
  nodos: NodoMatricial[];
  elementos: ElementoMatricial[];
  cargasNodales: CargaNodalMatricial[];
  cargasDistribuidas: CargaDistribuidaMatricial[];
}

// ── Tipos de salida ───────────────────────────────────────────────────────

export interface PuntoDiagrama {
  /** Posición a lo largo del elemento medida desde nodoI, m. */
  x: number;
  valor: number;
}

export interface ResultadoElementoMatricial {
  elementoId: number;
  tipo: TipoElementoMatricial;
  longitudM: number;
  /** Fuerza axial (constante en reticulado; extremos I/J en pórtico). + tracción. */
  N_i: number;
  V_i: number;
  M_i: number;
  N_j: number;
  V_j: number;
  M_j: number;
  NmaxAbs: number;
  VmaxAbs: number;
  MmaxAbs: number;
  diagramaN: PuntoDiagrama[];
  diagramaV: PuntoDiagrama[];
  diagramaM: PuntoDiagrama[];
}

export interface ResultadoNodoMatricial {
  nodoId: number;
  dx_mm: number;
  dy_mm: number;
  /** null en modelos tipo reticulado (sin GDL rotacional). */
  rz_mrad: number | null;
  /** Reacción, null si el GDL no está restringido en ese nodo. */
  Rx_kN: number | null;
  Ry_kN: number | null;
  Mz_kNm: number | null;
}

export interface ResultadoAnalisisMatricial {
  tipoModelo: TipoElementoMatricial;
  nodos: ResultadoNodoMatricial[];
  elementos: ResultadoElementoMatricial[];
  desplazamientoMaxMm: number;
  momentoMaxKNm: number;
  cortanteMaxKN: number;
  axialMaxKN: number;
  advertencias: string[];
}

// ── Helpers internos ──────────────────────────────────────────────────────

const N_PUNTOS_DIAGRAMA = 11;
const TOL_EQUILIBRIO_KN = 1e-3;

interface Geometria {
  L: number;
  c: number;
  s: number;
}

function matrizLocalPortico(EA: number, EI: number, L: number): number[][] {
  const L2 = L * L;
  const L3 = L2 * L;
  const k = crearMatriz(6, 6);
  k[0][0] = EA / L;
  k[0][3] = -EA / L;
  k[3][0] = -EA / L;
  k[3][3] = EA / L;

  k[1][1] = (12 * EI) / L3;
  k[1][2] = (6 * EI) / L2;
  k[1][4] = (-12 * EI) / L3;
  k[1][5] = (6 * EI) / L2;

  k[2][1] = (6 * EI) / L2;
  k[2][2] = (4 * EI) / L;
  k[2][4] = (-6 * EI) / L2;
  k[2][5] = (2 * EI) / L;

  k[4][1] = (-12 * EI) / L3;
  k[4][2] = (-6 * EI) / L2;
  k[4][4] = (12 * EI) / L3;
  k[4][5] = (-6 * EI) / L2;

  k[5][1] = (6 * EI) / L2;
  k[5][2] = (2 * EI) / L;
  k[5][4] = (-6 * EI) / L2;
  k[5][5] = (4 * EI) / L;
  return k;
}

function matrizTransformacion6x6(c: number, s: number): number[][] {
  const T = crearMatriz(6, 6);
  T[0][0] = c;
  T[0][1] = s;
  T[1][0] = -s;
  T[1][1] = c;
  T[2][2] = 1;
  T[3][3] = c;
  T[3][4] = s;
  T[4][3] = -s;
  T[4][4] = c;
  T[5][5] = 1;
  return T;
}

export class MotorAnalisisMatricial2D {
  static resolver(input: InputAnalisisMatricial): ResultadoAnalisisMatricial {
    const { nodos, elementos, cargasNodales, cargasDistribuidas } = input;
    const advertencias: string[] = [];

    if (nodos.length < 2)
      throw new Error("Se requieren al menos 2 nodos para analizar la estructura.");
    if (elementos.length < 1)
      throw new Error("Se requiere al menos 1 elemento para analizar la estructura.");

    const nodosPorId = new Map(nodos.map((n) => [n.id, n]));
    for (const el of elementos) {
      if (!nodosPorId.has(el.nodoI) || !nodosPorId.has(el.nodoJ))
        throw new Error(`Elemento ${el.id} referencia un nodo inexistente.`);
      if (el.nodoI === el.nodoJ)
        throw new Error(`Elemento ${el.id} conecta un nodo consigo mismo (longitud nula).`);
    }

    const tipos = new Set(elementos.map((e) => e.tipo));
    if (tipos.size > 1) {
      throw new Error(
        "No se pueden mezclar elementos tipo reticulado y pórtico en el mismo modelo. Crea dos análisis separados.",
      );
    }
    const tipoModelo: TipoElementoMatricial = elementos[0].tipo;
    const dofPorNodo = tipoModelo === "reticulado" ? 2 : 3;

    const geometria = (el: ElementoMatricial): Geometria => {
      const ni = nodosPorId.get(el.nodoI)!;
      const nj = nodosPorId.get(el.nodoJ)!;
      const dx = nj.x - ni.x;
      const dy = nj.y - ni.y;
      const L = Math.sqrt(dx * dx + dy * dy);
      if (L < 1e-6) throw new Error(`Elemento ${el.id}: longitud nula.`);
      return { L, c: dx / L, s: dy / L };
    };

    // ── 1. Mapa de GDL: orden fijo de nodos, dofPorNodo por nodo ───────────
    const idxNodo = new Map(nodos.map((n, i) => [n.id, i * dofPorNodo]));
    const totalDOF = nodos.length * dofPorNodo;

    const K = crearMatriz(totalDOF, totalDOF);
    const F = crearVector(totalDOF);
    const fefPorElemento = new Map<number, number[]>();

    // ── 2. Ensamblaje ────────────────────────────────────────────────────
    for (const el of elementos) {
      const { L, c, s } = geometria(el);
      const EA = el.E_MPa * 1000 * (el.A_cm2 / 1e4); // kPa·m² = kN
      const i0 = idxNodo.get(el.nodoI)!;
      const j0 = idxNodo.get(el.nodoJ)!;

      if (tipoModelo === "reticulado") {
        const k = EA / L;
        const kg = [
          [k * c * c, k * c * s, -k * c * c, -k * c * s],
          [k * c * s, k * s * s, -k * c * s, -k * s * s],
          [-k * c * c, -k * c * s, k * c * c, k * c * s],
          [-k * c * s, -k * s * s, k * c * s, k * s * s],
        ];
        const idx = [i0, i0 + 1, j0, j0 + 1];
        for (let a = 0; a < 4; a++)
          for (let b = 0; b < 4; b++) K[idx[a]][idx[b]] += kg[a][b];
      } else {
        const EI = el.E_MPa * 1000 * (el.I_cm4 / 1e8); // kPa·m⁴ = kN·m²
        const kl = matrizLocalPortico(EA, EI, L);
        const T = matrizTransformacion6x6(c, s);
        const kg = multiplicarMatrices(multiplicarMatrices(transponer(T), kl), T);
        const idx = [i0, i0 + 1, i0 + 2, j0, j0 + 1, j0 + 2];
        for (let a = 0; a < 6; a++)
          for (let b = 0; b < 6; b++) K[idx[a]][idx[b]] += kg[a][b];
      }
    }

    // ── 3. Cargas nodales ────────────────────────────────────────────────
    for (const c of cargasNodales) {
      const i0 = idxNodo.get(c.nodoId);
      if (i0 === undefined) {
        advertencias.push(`Carga nodal ignorada: nodo ${c.nodoId} no existe.`);
        continue;
      }
      F[i0] += c.Fx ?? 0;
      F[i0 + 1] += c.Fy ?? 0;
      if (c.Mz) {
        if (tipoModelo === "reticulado") {
          advertencias.push(
            `Momento nodal en nodo ${c.nodoId} ignorado — un reticulado no tiene GDL rotacional.`,
          );
        } else {
          F[i0 + 2] += c.Mz;
        }
      }
    }

    // ── 4. Cargas distribuidas (solo modelos tipo pórtico) ──────────────
    const elementosPorId = new Map(elementos.map((e) => [e.id, e]));
    for (const cd of cargasDistribuidas) {
      const el = elementosPorId.get(cd.elementoId);
      if (!el) {
        advertencias.push(`Carga distribuida ignorada: elemento ${cd.elementoId} no existe.`);
        continue;
      }
      if (tipoModelo === "reticulado") {
        advertencias.push(
          `Carga distribuida en elemento ${cd.elementoId} ignorada — no soportada en modelos tipo reticulado (solo cargas nodales axiales).`,
        );
        continue;
      }
      const { L, c, s } = geometria(el);
      const wxG = cd.wx ?? 0;
      const wyG = cd.wy ?? 0;
      const wxL = wxG * c + wyG * s; // componente axial local
      const wyL = -wxG * s + wyG * c; // componente transversal local

      // Fuerzas de empotramiento perfecto (FEF) — convención estándar
      // Przemieniecki/McGuire, validada numéricamente (ver tests).
      const fef = [
        (-wxL * L) / 2,
        (wyL * L) / 2,
        (wyL * L * L) / 12,
        (-wxL * L) / 2,
        (wyL * L) / 2,
        (-wyL * L * L) / 12,
      ];
      fefPorElemento.set(el.id, fef);

      const T = matrizTransformacion6x6(c, s);
      const fEquivGlobal = multiplicarMatrices(
        transponer(T),
        fef.map((v) => [v]),
      );
      const i0 = idxNodo.get(el.nodoI)!;
      const j0 = idxNodo.get(el.nodoJ)!;
      const idx = [i0, i0 + 1, i0 + 2, j0, j0 + 1, j0 + 2];
      for (let a = 0; a < 6; a++) F[idx[a]] += fEquivGlobal[a][0];
    }

    // ── 5. Condiciones de borde ──────────────────────────────────────────
    const restringidos = new Set<number>();
    for (const n of nodos) {
      const i0 = idxNodo.get(n.id)!;
      if (n.restrFx) restringidos.add(i0);
      if (n.restrFy) restringidos.add(i0 + 1);
      if (n.restrMz) {
        if (dofPorNodo === 3) restringidos.add(i0 + 2);
        else
          advertencias.push(
            `Nodo ${n.id}: restricción de giro (Mz) ignorada — el modelo es tipo reticulado, sin GDL rotacional.`,
          );
      }
    }

    const libres: number[] = [];
    for (let i = 0; i < totalDOF; i++) if (!restringidos.has(i)) libres.push(i);
    if (libres.length === 0)
      throw new Error("Todos los grados de libertad están restringidos — no hay nada que analizar.");
    if (restringidos.size < 3)
      advertencias.push(
        "Menos de 3 restricciones globales — la estructura probablemente es un mecanismo inestable.",
      );

    const Kff = crearMatriz(libres.length, libres.length);
    const Ff = crearVector(libres.length);
    for (let a = 0; a < libres.length; a++) {
      Ff[a] = F[libres[a]];
      for (let b = 0; b < libres.length; b++) Kff[a][b] = K[libres[a]][libres[b]];
    }

    let df: number[];
    try {
      df = resolverSistema(Kff, Ff);
    } catch (e) {
      throw new Error(
        (e instanceof Error ? e.message : "Error al resolver el sistema.") +
          " Revisa que la estructura tenga apoyos suficientes y no sea un mecanismo (grados de libertad insuficientes o mal dispuestos).",
      );
    }

    const d = crearVector(totalDOF);
    for (let a = 0; a < libres.length; a++) d[libres[a]] = df[a];

    // ── 6. Reacciones: R = K·d − F, solo en GDL restringidos ──────────────
    const Kd = crearVector(totalDOF);
    for (let i = 0; i < totalDOF; i++) {
      let s = 0;
      for (let j = 0; j < totalDOF; j++) s += K[i][j] * d[j];
      Kd[i] = s;
    }

    const resultadosNodos: ResultadoNodoMatricial[] = nodos.map((n) => {
      const i0 = idxNodo.get(n.id)!;
      return {
        nodoId: n.id,
        dx_mm: Number((d[i0] * 1000).toFixed(4)),
        dy_mm: Number((d[i0 + 1] * 1000).toFixed(4)),
        rz_mrad: dofPorNodo === 3 ? Number((d[i0 + 2] * 1000).toFixed(4)) : null,
        Rx_kN: n.restrFx ? Number((Kd[i0] - F[i0]).toFixed(4)) : null,
        Ry_kN: n.restrFy ? Number((Kd[i0 + 1] - F[i0 + 1]).toFixed(4)) : null,
        Mz_kNm:
          n.restrMz && dofPorNodo === 3
            ? Number((Kd[i0 + 2] - F[i0 + 2]).toFixed(4))
            : null,
      };
    });

    // ── 7. Autoverificación de equilibrio global (ΣFx=0, ΣFy=0) ───────────
    // Salvaguarda: si el álgebra estuviera mal, esto lo detecta en producción
    // en vez de entregar un resultado silenciosamente incorrecto.
    let sumaFx = 0;
    let sumaFy = 0;
    for (const c of cargasNodales) {
      sumaFx += c.Fx ?? 0;
      sumaFy += c.Fy ?? 0;
    }
    for (const cd of cargasDistribuidas) {
      const el = elementosPorId.get(cd.elementoId);
      if (!el || tipoModelo !== "portico") continue;
      const { L } = geometria(el);
      sumaFx += (cd.wx ?? 0) * L;
      sumaFy += (cd.wy ?? 0) * L;
    }
    for (const r of resultadosNodos) {
      sumaFx += r.Rx_kN ?? 0;
      sumaFy += r.Ry_kN ?? 0;
    }
    if (Math.abs(sumaFx) > TOL_EQUILIBRIO_KN || Math.abs(sumaFy) > TOL_EQUILIBRIO_KN) {
      advertencias.push(
        `Verificación de equilibrio global fuera de tolerancia (ΣFx=${sumaFx.toFixed(4)} kN, ΣFy=${sumaFy.toFixed(4)} kN). Revisa el modelo — el resultado puede no ser confiable.`,
      );
    }

    // ── 8. Fuerzas internas por elemento + diagramas ───────────────────────
    const resultadosElementos: ResultadoElementoMatricial[] = elementos.map((el) => {
      const { L, c, s } = geometria(el);
      const i0 = idxNodo.get(el.nodoI)!;
      const j0 = idxNodo.get(el.nodoJ)!;
      const EA = el.E_MPa * 1000 * (el.A_cm2 / 1e4);

      if (tipoModelo === "reticulado") {
        const elong = (d[j0] - d[i0]) * c + (d[j0 + 1] - d[i0 + 1]) * s;
        const N = (EA / L) * elong; // + tracción, constante en el elemento
        return {
          elementoId: el.id,
          tipo: el.tipo,
          longitudM: Number(L.toFixed(4)),
          N_i: Number(N.toFixed(3)),
          V_i: 0,
          M_i: 0,
          N_j: Number(N.toFixed(3)),
          V_j: 0,
          M_j: 0,
          NmaxAbs: Number(Math.abs(N).toFixed(3)),
          VmaxAbs: 0,
          MmaxAbs: 0,
          diagramaN: [
            { x: 0, valor: N },
            { x: L, valor: N },
          ],
          diagramaV: [
            { x: 0, valor: 0 },
            { x: L, valor: 0 },
          ],
          diagramaM: [
            { x: 0, valor: 0 },
            { x: L, valor: 0 },
          ],
        };
      }

      // ── Pórtico ──
      const EI = el.E_MPa * 1000 * (el.I_cm4 / 1e8);
      const T = matrizTransformacion6x6(c, s);
      const dGlobalElem = [
        [d[i0]],
        [d[i0 + 1]],
        [d[i0 + 2]],
        [d[j0]],
        [d[j0 + 1]],
        [d[j0 + 2]],
      ];
      const dLocal = multiplicarMatrices(T, dGlobalElem).map((r) => r[0]);
      const kl = matrizLocalPortico(EA, EI, L);
      const fLocal = crearVector(6);
      for (let i = 0; i < 6; i++) {
        let s2 = 0;
        for (let j = 0; j < 6; j++) s2 += kl[i][j] * dLocal[j];
        fLocal[i] = s2;
      }
      const fef = fefPorElemento.get(el.id);
      if (fef) for (let i = 0; i < 6; i++) fLocal[i] -= fef[i];

      // fLocal = [N_i, V_i, M_i, N_j, V_j, M_j] — fuerzas nodales del elemento
      // en coordenadas locales (validadas numéricamente, ver tests).
      const N_i = -fLocal[0];
      const V_i = fLocal[1];
      const M_i = fLocal[2];
      const N_j = fLocal[3];
      const V_j = -fLocal[4];
      const M_j = -fLocal[5];

      // Carga transversal local uniforme (para muestrear el diagrama V/M)
      const fefEl = fef ?? [0, 0, 0, 0, 0, 0];
      const wyLocal = L > 0 ? (2 * fefEl[1]) / L : 0;

      const diagramaN: PuntoDiagrama[] = [];
      const diagramaV: PuntoDiagrama[] = [];
      const diagramaM: PuntoDiagrama[] = [];
      for (let p = 0; p < N_PUNTOS_DIAGRAMA; p++) {
        const x = (L * p) / (N_PUNTOS_DIAGRAMA - 1);
        const Vx = V_i - wyLocal * x;
        const Mx = -M_i + V_i * x - (wyLocal * x * x) / 2;
        diagramaN.push({ x, valor: N_i });
        diagramaV.push({ x, valor: Number(Vx.toFixed(4)) });
        diagramaM.push({ x, valor: Number((-Mx).toFixed(4)) });
      }

      const MmaxAbs = Math.max(...diagramaM.map((p) => Math.abs(p.valor)));
      const VmaxAbs = Math.max(...diagramaV.map((p) => Math.abs(p.valor)));
      const NmaxAbs = Math.max(Math.abs(N_i), Math.abs(N_j));

      return {
        elementoId: el.id,
        tipo: el.tipo,
        longitudM: Number(L.toFixed(4)),
        N_i: Number(N_i.toFixed(3)),
        V_i: Number(V_i.toFixed(3)),
        M_i: Number(M_i.toFixed(3)),
        N_j: Number(N_j.toFixed(3)),
        V_j: Number(V_j.toFixed(3)),
        M_j: Number(M_j.toFixed(3)),
        NmaxAbs: Number(NmaxAbs.toFixed(3)),
        VmaxAbs: Number(VmaxAbs.toFixed(3)),
        MmaxAbs: Number(MmaxAbs.toFixed(3)),
        diagramaN,
        diagramaV,
        diagramaM,
      };
    });

    const desplazamientoMaxMm = Math.max(
      0,
      ...resultadosNodos.map((n) => Math.hypot(n.dx_mm, n.dy_mm)),
    );
    const momentoMaxKNm = Math.max(0, ...resultadosElementos.map((e) => e.MmaxAbs));
    const cortanteMaxKN = Math.max(0, ...resultadosElementos.map((e) => e.VmaxAbs));
    const axialMaxKN = Math.max(0, ...resultadosElementos.map((e) => e.NmaxAbs));

    return {
      tipoModelo,
      nodos: resultadosNodos,
      elementos: resultadosElementos,
      desplazamientoMaxMm: Number(desplazamientoMaxMm.toFixed(3)),
      momentoMaxKNm: Number(momentoMaxKNm.toFixed(3)),
      cortanteMaxKN: Number(cortanteMaxKN.toFixed(3)),
      axialMaxKN: Number(axialMaxKN.toFixed(3)),
      advertencias,
    };
  }
}
