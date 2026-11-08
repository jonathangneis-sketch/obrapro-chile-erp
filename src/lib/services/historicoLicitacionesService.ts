/**
 * Histórico de licitaciones adjudicadas (Mercado Público) — solo servidor.
 *
 * Descarga por tandas, con el ticket de la propia empresa, las licitaciones de
 * obra adjudicadas de los últimos meses, las normaliza (`normalizarLicitacionMP`)
 * y las guarda en `organizaciones/{org}/historico_licitaciones/{codigo}`.
 * Cada tanda se retoma donde quedó la anterior (cursor en
 * `organizaciones/{org}/integraciones/historico-mp`) y no vuelve a pedir lo que
 * ya está guardado, así que se puede ejecutar las veces que haga falta.
 *
 * Sin ticket no hace nada y lo dice. El ticket nunca se escribe en logs,
 * errores ni respuestas.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { getTicketForOrg } from "@/lib/services/mercadoPublicoSyncService";
import {
  esDeObra,
  fechaParaApi,
  fichaDeRespuesta,
  itemsDeListado,
  normalizarLicitacionMP,
  PALABRAS_OBRA_POR_DEFECTO,
  type MotivoDescarte,
} from "@/lib/domain/licitaciones/estudio/ingestaMP";
import type { LicitacionHistorica } from "@/lib/domain/licitaciones/estudio/mercado";

const BASE_URL = "https://api.mercadopublico.cl/servicios/v1/publico";
/** Se parte unos días atrás: las licitaciones muy recientes aún no están adjudicadas. */
export const DESFASE_INICIAL_DIAS = 30;
export const DIAS_OBJETIVO_POR_DEFECTO = 365;
const DIA_MS = 86_400_000;

export interface EstadoIngesta {
  /** Próximo día a revisar, en días hacia atrás desde hoy. */
  cursorDias: number;
  diasObjetivo: number;
  ultimaCorrida?: string;
  revisadas: number;
  guardadas: number;
  descartes: Partial<Record<MotivoDescarte, number>>;
  fallosDeRed: number;
  ultimoError?: string;
  completo: boolean;
}

const ESTADO_INICIAL: EstadoIngesta = {
  cursorDias: DESFASE_INICIAL_DIAS,
  diasObjetivo: DIAS_OBJETIVO_POR_DEFECTO,
  revisadas: 0,
  guardadas: 0,
  descartes: {},
  fallosDeRed: 0,
  completo: false,
};

const refEstado = (org: string) =>
  adminDb().collection("organizaciones").doc(org).collection("integraciones").doc("historico-mp");
const colHistorico = (org: string) => adminDb().collection("organizaciones").doc(org).collection("historico_licitaciones");

const limpiar = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function leerEstadoIngesta(org: string): Promise<EstadoIngesta> {
  const snap = await refEstado(org).get();
  return snap.exists ? { ...ESTADO_INICIAL, ...(snap.data() as Partial<EstadoIngesta>) } : { ...ESTADO_INICIAL };
}

/** Palabras que definen qué es «de obra»: las de Integraciones → Mercado Público (campo `rubros`) o las de defecto. */
async function palabrasDeObra(org: string): Promise<string[]> {
  try {
    const snap = await adminDb().collection("organizaciones").doc(org).collection("integraciones").doc("mercado-publico").get();
    const r = snap.data()?.rubros;
    if (typeof r === "string") {
      const ps = r.split(",").map((x) => x.trim()).filter(Boolean);
      if (ps.length > 0) return ps;
    }
  } catch {
    /* se usan las de defecto */
  }
  return PALABRAS_OBRA_POR_DEFECTO;
}

class ErrorApi extends Error {
  constructor(msg: string, readonly fatal: boolean) {
    super(msg);
  }
}

/** GET con reintentos. Los mensajes de error no incluyen la URL (lleva el ticket). */
async function pedirJson(ruta: string, params: Record<string, string>, ticket: string): Promise<unknown> {
  const qs = new URLSearchParams({ ...params, ticket });
  const url = `${BASE_URL}/${ruta}?${qs.toString()}`;
  let ultimo = "sin respuesta";
  for (let intento = 0; intento < 3; intento++) {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 12_000);
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: ctl.signal, cache: "no-store" });
      clearTimeout(t);
      if (res.status === 429) {
        ultimo = "límite de consultas de Mercado Público (429)";
        await pausa(Math.min(8000, Number(res.headers.get("Retry-After") || 3) * 1000));
        continue;
      }
      if (res.status === 401 || res.status === 403) throw new ErrorApi("Mercado Público rechazó el ticket. Revísalo en Configuración → Integraciones.", true);
      if (!res.ok) {
        ultimo = `Mercado Público respondió HTTP ${res.status}`;
        await pausa(800 * (intento + 1));
        continue;
      }
      const json: unknown = await res.json();
      // La API responde 200 con {Codigo, Mensaje} cuando el ticket no sirve o se excedió el límite.
      if (typeof json === "object" && json !== null && !("Listado" in json) && "Mensaje" in json) {
        const m = String((json as { Mensaje?: unknown }).Mensaje ?? "");
        throw new ErrorApi(`Mercado Público respondió: ${m || "mensaje sin texto"}`, /ticket|inv[aá]lid|l[ií]mite|peticiones/i.test(m));
      }
      return json;
    } catch (e) {
      if (e instanceof ErrorApi) throw e;
      ultimo = e instanceof Error && e.name === "AbortError" ? "Mercado Público no respondió a tiempo" : "error de red al consultar Mercado Público";
      await pausa(800 * (intento + 1));
    }
  }
  throw new ErrorApi(ultimo, false);
}

export interface ResultadoTanda {
  ok: boolean;
  /** Sin ticket configurado: no se intentó nada. */
  sinTicket?: boolean;
  mensaje?: string;
  estado: EstadoIngesta;
  /** Registros guardados en esta tanda. */
  nuevos: number;
}

export async function ingestarTanda(
  org: string,
  opciones: { presupuestoMs?: number; maxDetalles?: number; diasObjetivo?: number } = {},
): Promise<ResultadoTanda> {
  const inicio = Date.now();
  const presupuestoMs = opciones.presupuestoMs ?? 25_000;
  const maxDetalles = opciones.maxDetalles ?? 100;
  const estado = await leerEstadoIngesta(org);
  if (opciones.diasObjetivo && opciones.diasObjetivo > estado.diasObjetivo) {
    estado.diasObjetivo = Math.min(1825, Math.floor(opciones.diasObjetivo));
    estado.completo = false;
  }

  const ticket = await getTicketForOrg(org);
  if (!ticket) {
    return { ok: false, sinTicket: true, mensaje: "Sin ticket de Mercado Público configurado. Ingrésalo en Configuración → Integraciones.", estado, nuevos: 0 };
  }

  const palabras = await palabrasDeObra(org);
  let nuevos = 0;
  let detalles = 0;
  let mensaje: string | undefined;
  let ok = true;

  try {
    while (!estado.completo && Date.now() - inicio < presupuestoMs && detalles < maxDetalles) {
      if (estado.cursorDias > estado.diasObjetivo) {
        estado.completo = true;
        break;
      }
      const dia = new Date(Date.now() - estado.cursorDias * DIA_MS);
      const listado = await pedirJson("licitaciones.json", { fecha: fechaParaApi(dia), estado: "adjudicada" }, ticket);
      const candidatas = itemsDeListado(listado).filter((i) => esDeObra(i.nombre, palabras));

      // Lo ya guardado (incluidos los descartes) no se vuelve a pedir.
      const refs = candidatas.map((c) => colHistorico(org).doc(c.codigo.replace(/\//g, "_")));
      const existentes = refs.length ? await adminDb().getAll(...refs) : [];
      const pendientes = candidatas.filter((_, i) => !existentes[i].exists);

      let diaTerminado = true;
      for (const c of pendientes) {
        if (Date.now() - inicio >= presupuestoMs || detalles >= maxDetalles) {
          diaTerminado = false;
          break;
        }
        detalles++;
        estado.revisadas++;
        try {
          const ficha = fichaDeRespuesta(await pedirJson("licitaciones.json", { codigo: c.codigo }, ticket));
          const r = normalizarLicitacionMP(ficha);
          const ref = colHistorico(org).doc(c.codigo.replace(/\//g, "_"));
          if (r.registro) {
            await ref.set(limpiar({ codigo: c.codigo, registro: r.registro, guardadoEn: new Date().toISOString() }));
            estado.guardadas++;
            nuevos++;
          } else {
            const m = r.descarte ?? "SIN_ADJUDICACION";
            await ref.set({ codigo: c.codigo, descarte: m, guardadoEn: new Date().toISOString() });
            estado.descartes[m] = (estado.descartes[m] ?? 0) + 1;
          }
        } catch (e) {
          if (e instanceof ErrorApi && e.fatal) throw e;
          estado.fallosDeRed++; // se reintenta en la próxima tanda: no se guardó nada
        }
        await pausa(120);
      }
      if (diaTerminado) estado.cursorDias++;
      else break;
    }
  } catch (e) {
    ok = false;
    mensaje = e instanceof Error ? e.message : "Error al consultar Mercado Público";
    estado.ultimoError = mensaje;
  }

  if (ok) estado.ultimoError = undefined;
  estado.ultimaCorrida = new Date().toISOString();
  await refEstado(org).set(limpiar(estado));
  return { ok, mensaje, estado, nuevos };
}

/** Registros guardados (sin los descartes). */
export async function leerHistorico(org: string, limite = 4000): Promise<LicitacionHistorica[]> {
  const snap = await colHistorico(org).limit(limite).get();
  const out: LicitacionHistorica[] = [];
  for (const d of snap.docs) {
    const r = d.data().registro as LicitacionHistorica | undefined;
    if (r && typeof r.codigo === "string") out.push(r);
  }
  return out;
}
