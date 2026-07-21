import { CubicacionInput, DiametroEnfierradura } from "@/types/cubicacion";

// ── DICCIONARIO NCh 204 (Pesos Nominales Acero kg/m) ──────────────
const PESOS_ACERO_NCH204: Record<DiametroEnfierradura, number> = {
  6: 0.222,
  8: 0.395,
  10: 0.617,
  12: 0.888,
  16: 1.578,
  18: 2.0,
  22: 2.984,
  25: 3.853,
  28: 4.834,
  32: 6.313,
  36: 7.99,
};

import { CubicacionEngine, ParametrosCubicacion } from "@/lib/engines/cubicacion";

export function calcularCubicacion(input: CubicacionInput): number {
  // Legacy generic shapes
  switch (input.tipo) {
    case "VOLUMEN": {
      const vol = input.largo * input.ancho * input.alto * input.multiplicador;
      return Number(vol.toFixed(3));
    }
    case "AREA_DESCUENTOS": {
      const areaBase = input.largo * input.alto;
      let areaVanos = 0;

      if (input.vanos && input.vanos.length > 0) {
        areaVanos = input.vanos.reduce((acc, vano) => {
          return acc + vano.largo * vano.alto * vano.multiplicador;
        }, 0);
      }

      const areaNeta = (areaBase - areaVanos) * input.multiplicador;
      return Number(areaNeta.toFixed(3));
    }
    case "ENFIERRADURA": {
      const pesoNominal = PESOS_ACERO_NCH204[input.diametro] || 0;
      const kilosBase =
        input.longitudNominal * input.cantidadBarras * pesoNominal;

      const kilosTraslape = kilosBase * (input.traslapePorcentaje / 100);
      const kilosPerdida = kilosBase * (input.perdidaPorcentaje / 100);

      const kilosTotal = kilosBase + kilosTraslape + kilosPerdida;
      return Number(kilosTotal.toFixed(3));
    }
    case "LONGITUD": {
      const long = input.largo * input.multiplicador;
      return Number(long.toFixed(3));
    }
    default:
      // Delegate to the real engine for Lote 1 and Lote 2 elements
      try {
        const result = CubicacionEngine.calcular(input as unknown as ParametrosCubicacion);
        return Number(result.cantidadTotal.toFixed(3));
      } catch (err) {
        console.error("CubicacionEngine fallback error:", err);
        return 0;
      }
  }
}

// ── NOTA (jul-2026) ──────────────────────────────────────────────────
// Este archivo tenía además dos funciones transaccionales duplicadas
// (guardarYActualizarPartida / eliminarCubicacionYActualizarPartida) que
// NUNCA se usaban desde ningún punto de la app (solo calcularCubicacion se
// importa realmente — ver CubicacionRepository.ts y
// partidas/[partidaId]/cubicaciones/page.tsx). Además estaban rotas entre
// sí: la de guardar escribía en "proyectos/{id}/presupuesto_partidas/..."
// y la de eliminar buscaba en "obras/{empresaId}/proyectos/{id}/partidas/
// ..." — una ruta de Firestore completamente distinta, por lo que borrar
// una cubicación creada con esa función guardado siempre habría fallado
// con "La cubicación no existe". Se eliminaron por ser código muerto y
// potencialmente engañoso para quien las reutilizara pensando que
// funcionaban. La implementación REAL y correcta (usada por la página
// viva) vive en CubicacionRepository.guardarYActualizarPartida /
// eliminarCubicacionYActualizarPartida, que sí son internamente
// consistentes (ambas usan "obras/{empresaId}/proyectos/{id}/partidas/...").
