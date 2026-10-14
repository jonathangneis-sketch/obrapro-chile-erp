/**
 * Ciclo de vida de los compromisos de una reunión:
 *
 *            marcar cumplido                reabrir
 *   abierto ─────────────────▶ cumplido ─────────────▶ abierto
 *      │ (pasa la fecha)
 *      ▼
 *   vencido ─────────────────▶ cumplido   (cumplido con atraso)
 *
 * `vencido` NO se guarda: lo calcula el código por fecha cada vez que se lee.
 * Un valor guardado se quedaría viejo (nadie corre un cron para reescribirlo) y
 * un compromiso vencido ayer figuraría como «abierto» en la agenda de hoy.
 * Un compromiso vence DESPUÉS de su fecha (el día del plazo aún está a tiempo)
 * y uno sin fecha nunca vence solo.
 */

import { diasEntre, esFechaISO } from "./fechas";
import type {
  ActaCompromiso,
  Compromiso,
  CompromisoConEstado,
  EstadoCompromiso,
} from "./tipos";

export function estadoEfectivo(
  c: Pick<Compromiso, "estado" | "fechaCompromiso">,
  hoyISO: string,
): EstadoCompromiso {
  if (c.estado === "cumplido") return "cumplido";
  if (c.fechaCompromiso && esFechaISO(c.fechaCompromiso) && c.fechaCompromiso < hoyISO) return "vencido";
  return "abierto";
}

/** Días de atraso (calendario) de un compromiso vencido; `null` si no está vencido. */
export function diasDeAtraso(
  c: Pick<Compromiso, "estado" | "fechaCompromiso">,
  hoyISO: string,
): number | null {
  if (estadoEfectivo(c, hoyISO) !== "vencido" || !c.fechaCompromiso) return null;
  return diasEntre(c.fechaCompromiso, hoyISO);
}

export function conEstado(c: Compromiso, hoyISO: string): CompromisoConEstado {
  return { ...c, estadoEfectivo: estadoEfectivo(c, hoyISO), diasAtraso: diasDeAtraso(c, hoyISO) };
}

/**
 * Orden de trabajo: vencidos primero (el más atrasado arriba), luego abiertos por
 * fecha (los sin fecha al final) y al final los cumplidos (el más reciente primero).
 */
export function ordenarCompromisos(lista: readonly CompromisoConEstado[]): CompromisoConEstado[] {
  const rango: Record<EstadoCompromiso, number> = { vencido: 0, abierto: 1, cumplido: 2 };
  return [...lista].sort((a, b) => {
    if (rango[a.estadoEfectivo] !== rango[b.estadoEfectivo]) return rango[a.estadoEfectivo] - rango[b.estadoEfectivo];
    if (a.estadoEfectivo === "cumplido") return (b.cumplidoEn ?? "").localeCompare(a.cumplidoEn ?? "");
    const fa = a.fechaCompromiso ?? "9999-99-99";
    const fb = b.fechaCompromiso ?? "9999-99-99";
    return fa.localeCompare(fb) || a.descripcion.localeCompare(b.descripcion, "es");
  });
}

export function contarPorEstado(lista: readonly CompromisoConEstado[]): Record<EstadoCompromiso, number> {
  const r: Record<EstadoCompromiso, number> = { abierto: 0, cumplido: 0, vencido: 0 };
  for (const c of lista) r[c.estadoEfectivo]++;
  return r;
}

export function marcarCumplido(c: Compromiso, ahoraISO: string, uid: string): Compromiso {
  return { ...c, estado: "cumplido", cumplidoEn: ahoraISO, cumplidoPor: uid, actualizadoEn: ahoraISO };
}

export function reabrir(c: Compromiso, ahoraISO: string): Compromiso {
  return { ...c, estado: "abierto", cumplidoEn: null, cumplidoPor: null, actualizadoEn: ahoraISO };
}

/** ¿Se cumplió después de su fecha? (para el historial). */
export function cumplidoConAtraso(c: Pick<Compromiso, "estado" | "fechaCompromiso" | "cumplidoEn">): boolean {
  if (c.estado !== "cumplido" || !c.fechaCompromiso || !c.cumplidoEn) return false;
  return c.cumplidoEn.slice(0, 10) > c.fechaCompromiso;
}

/** Id determinista de un compromiso nacido de un ítem del acta (reemitir no duplica). */
export function idCompromisoDeActa(reunionId: string, actaItemId: string): string {
  return `${reunionId}_${actaItemId}`.replace(/[^A-Za-z0-9_-]/g, "");
}

/**
 * Compromisos del acta → entidades con seguimiento. `existentes` (por id)
 * conserva lo que ya pasó con cada uno: si ya estaba cumplido, sigue cumplido
 * aunque la persona haya corregido el texto del acta.
 */
export function compromisosDesdeActa(
  reunionId: string,
  items: readonly ActaCompromiso[],
  existentes: ReadonlyMap<string, Compromiso>,
  ctx: { uid: string; ahoraISO: string },
): Compromiso[] {
  return items
    .filter((it) => it.descripcion.trim() && it.responsable.trim())
    .map((it) => {
      const id = idCompromisoDeActa(reunionId, it.id);
      const previo = existentes.get(id);
      return {
        id,
        reunionId,
        descripcion: it.descripcion.trim(),
        responsable: it.responsable.trim(),
        fechaCompromiso: it.fechaCompromiso && esFechaISO(it.fechaCompromiso) ? it.fechaCompromiso : null,
        estado: previo?.estado ?? "abierto",
        cumplidoEn: previo?.cumplidoEn ?? null,
        cumplidoPor: previo?.cumplidoPor ?? null,
        nota: previo?.nota ?? null,
        origen: "acta" as const,
        actaItemId: it.id,
        cita: it.cita,
        creadoPor: previo?.creadoPor ?? ctx.uid,
        creadoEn: previo?.creadoEn ?? ctx.ahoraISO,
        actualizadoEn: ctx.ahoraISO,
      };
    });
}
