/**
 * BUSCADOR DE VARILLAS — Optimizador de combinaciones de acero de refuerzo
 * Dado un área de acero requerida (As, cm²), encuentra las combinaciones de
 * diámetro/cantidad de barra que la satisfacen con el menor exceso de acero,
 * y verifica si caben en una sola capa dado un ancho disponible.
 *
 * Diámetros comerciales Chile — Acero A630-420H (NCh 204, NCh 211).
 * Fórmula de peso lineal: w [kg/m] = d² [mm] / 162  (ρ_acero ≈ 7850 kg/m³).
 *
 * ⚠️ Herramienta de apoyo. La disposición final de armadura requiere
 * verificación de un Ingeniero Civil Estructural habilitado.
 */

export const DIAMETROS_COMERCIALES_MM = [
  8, 10, 12, 16, 18, 20, 22, 25, 28, 32, 36,
];

export interface OpcionVarilla {
  descripcion: string; // ej: "4Ø16"
  diametroMm: number;
  cantidad: number;
  asProvistoCm2: number;
  excesoPct: number;
  pesoKgM: number; // peso lineal total (kg/m de elemento)
}

export interface OpcionVarillaMixta {
  descripcion: string; // ej: "2Ø20 + 2Ø16"
  asProvistoCm2: number;
  excesoPct: number;
  pesoKgM: number;
}

export interface VerificacionEspaciamiento {
  /** Esta rutina geométrica no es una verificación normativa completa. */
  estado: "verificar";
  cabe: boolean;
  espaciamientoCm: number;
  espaciamientoMinCm: number;
  capasNecesarias: number;
  observacion: string;
}

export class BuscadorVarillas {
  static areaBarraCm2(diametroMm: number): number {
    const dCm = diametroMm / 10;
    return (Math.PI / 4) * dCm * dCm;
  }

  static pesoLinealKgM(diametroMm: number): number {
    return (diametroMm * diametroMm) / 162;
  }

  /**
   * Busca, para cada diámetro comercial, la cantidad mínima de barras que
   * satisface el área requerida, y ordena por menor exceso de acero.
   */
  static buscar(
    asRequeridoCm2: number,
    opciones?: {
      diametrosDisponibles?: number[];
      minBarras?: number;
      maxBarras?: number;
      top?: number;
    },
  ): OpcionVarilla[] {
    if (asRequeridoCm2 <= 0) return [];
    const diametros =
      opciones?.diametrosDisponibles ?? DIAMETROS_COMERCIALES_MM;
    const minBarras = opciones?.minBarras ?? 2;
    const maxBarras = opciones?.maxBarras ?? 10;
    const top = opciones?.top ?? 6;

    const resultados: OpcionVarilla[] = [];
    for (const d of diametros) {
      const areaBarra = this.areaBarraCm2(d);
      const cantidad = Math.max(
        minBarras,
        Math.ceil(asRequeridoCm2 / areaBarra),
      );
      if (cantidad > maxBarras) continue;
      const asProvisto = cantidad * areaBarra;
      const exceso = ((asProvisto - asRequeridoCm2) / asRequeridoCm2) * 100;
      resultados.push({
        descripcion: `${cantidad}Ø${d}`,
        diametroMm: d,
        cantidad,
        asProvistoCm2: Number(asProvisto.toFixed(2)),
        excesoPct: Number(exceso.toFixed(1)),
        pesoKgM: Number((cantidad * this.pesoLinealKgM(d)).toFixed(2)),
      });
    }
    resultados.sort((a, b) => a.excesoPct - b.excesoPct);
    return resultados.slice(0, top);
  }

  /**
   * Verifica si `cantidad` barras de `diametroMm` caben en una sola capa
   * dado el ancho disponible de la sección (b, cm), con recubrimiento y
   * diámetro de estribo dados. Resultado siempre «verificar»: falta ingresar
   * el tamaño máximo del árido y cotejar el numeral vigente de NCh 430/DS 60.
   * El límite geométrico interno aquí usado no acredita cumplimiento normativo.
   */
  static verificarEspaciamiento(
    cantidad: number,
    diametroMm: number,
    anchoDisponibleCm: number,
    opciones?: { diametroEstriboMm?: number; recubrimientoCm?: number },
  ): VerificacionEspaciamiento {
    const diametroEstriboMm = opciones?.diametroEstriboMm ?? 10;
    const recubrimientoCm = opciones?.recubrimientoCm ?? 4;
    const espaciamientoMinCm = Math.max(2.5, diametroMm / 10);

    if (cantidad <= 1) {
      return {
        estado: "verificar",
        cabe: true,
        espaciamientoCm: 0,
        espaciamientoMinCm,
        capasNecesarias: 1,
        observacion: "Una sola barra — no aplica espaciamiento.",
      };
    }

    const anchoLibreCm =
      anchoDisponibleCm -
      2 * recubrimientoCm -
      2 * (diametroEstriboMm / 10) -
      cantidad * (diametroMm / 10);
    const espaciamientoCm = anchoLibreCm / (cantidad - 1);

    if (espaciamientoCm >= espaciamientoMinCm) {
      return {
        estado: "verificar",
        cabe: true,
        espaciamientoCm: Number(espaciamientoCm.toFixed(2)),
        espaciamientoMinCm: Number(espaciamientoMinCm.toFixed(2)),
        capasNecesarias: 1,
        observacion: `Caben en 1 capa — espaciamiento ${espaciamientoCm.toFixed(1)} cm ≥ mínimo ${espaciamientoMinCm.toFixed(1)} cm.`,
      };
    }

    // No caben en 1 capa: estimar barras por capa y número de capas
    const barrasPorCapa = Math.max(
      2,
      Math.floor(
        (anchoDisponibleCm -
          2 * recubrimientoCm -
          2 * (diametroEstriboMm / 10) +
          espaciamientoMinCm) /
          (diametroMm / 10 + espaciamientoMinCm),
      ),
    );
    const capasNecesarias = Math.ceil(cantidad / barrasPorCapa);

    return {
      estado: "verificar",
      cabe: false,
      espaciamientoCm: Number(Math.max(espaciamientoCm, 0).toFixed(2)),
      espaciamientoMinCm: Number(espaciamientoMinCm.toFixed(2)),
      capasNecesarias,
      observacion: `No caben en 1 capa (máx. ~${barrasPorCapa} barras/capa). Requiere ${capasNecesarias} capas — verificar separadores y recubrimiento entre capas.`,
    };
  }

  static getDiametrosComerciales(): number[] {
    return [...DIAMETROS_COMERCIALES_MM];
  }
}
