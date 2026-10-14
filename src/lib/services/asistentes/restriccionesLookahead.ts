/**
 * Puente Lookahead → agenda de reuniones.
 *
 * Toma las restricciones abiertas que el lookahead ya calculó (no vuelve a
 * calcular nada) y las entrega a la agenda como puntos a destrabar. Se omiten
 * las de tipo «predecesora» (es el propio cronograma, no algo que alguien libere)
 * y las que no son bloqueantes ni están en riesgo. Si el lookahead falla, la
 * agenda se arma igual sin ellas.
 */
import type { ResultadoLookahead } from "@/lib/domain/asistentes/lookahead/tipos";
import type { RestriccionExterna } from "@/lib/domain/asistentes/reuniones/agenda";

export function restriccionesParaAgenda(resultado: Pick<ResultadoLookahead, "actividades">): RestriccionExterna[] {
  const salida: RestriccionExterna[] = [];
  const vistos = new Set<string>();
  for (const a of resultado.actividades) {
    for (const r of a.restricciones) {
      if (r.tipo === "predecesora") continue;
      if (!r.bloqueante && !r.enRiesgo) continue;
      if (vistos.has(r.id)) continue;
      vistos.add(r.id);
      salida.push({
        id: r.id,
        descripcion: `${a.nombre}: ${r.descripcion}`,
        responsable: r.responsable,
        fechaLiberacion: r.fechaLiberacion,
        origen: "lookahead",
      });
    }
  }
  // Primero las que están en riesgo y luego por fecha de liberación más próxima.
  const enRiesgo = new Set(resultado.actividades.flatMap((a) => a.restricciones.filter((r) => r.enRiesgo).map((r) => r.id)));
  return salida.sort((x, y) => {
    const rx = enRiesgo.has(x.id) ? 0 : 1;
    const ry = enRiesgo.has(y.id) ? 0 : 1;
    if (rx !== ry) return rx - ry;
    return (x.fechaLiberacion ?? "9999-12-31").localeCompare(y.fechaLiberacion ?? "9999-12-31");
  });
}
