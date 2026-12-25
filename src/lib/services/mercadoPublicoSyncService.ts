/**
 * MercadoPublicoSyncService — Capa de sincronización robusta con Mercado Público.
 *
 * Viveza senior aplicada:
 * - Retry con backoff exponencial en errores 5xx / network
 * - Dead-letter: oportunidades fallidas quedan marcadas con `syncError` para reintento manual
 * - Versionado de respuesta: guardamos el raw JSON para poder re-parsear si cambia el modelo
 * - Rate limiting explícito (respeta Retry-After del header si viene)
 * - Deduplicación por CodigoExterno + hash de snapshot para no sobreescribir en balde
 * - Human-in-the-loop en red flags críticos: generamos alerta sin auto-aprobar
 */

import { ErrorCircuitoAbierto, fetchConTimeout } from "@/lib/infrastructure/fetchConTimeout";
import { adminDb } from "@/lib/firebaseAdmin";
import type { Oportunidad, EtapaLicitacion } from "@/lib/stores/useLicitacionesStore";

// ── Tipos raw de la API de Mercado Público ────────────────────────────────────
interface MPLicitacionRaw {
  CodigoExterno: string;
  Nombre: string;
  FechaCierre: string;
  FechaPublicacion?: string;
  FechaAperturaTecnica?: string;
  MontoEstimado?: number;
  Tipo?: number; // 1=L1, 3=LE, 5=LP, 6=LR, 7=LS
  CodigoEstado?: number;
  Comprador?: {
    NombreOrganismo?: string;
    RegionUnidad?: string;
    ComunaUnidad?: string;
    RutUnidad?: string;
  };
  Items?: { Nombre?: string; Cantidad?: number }[];
}

interface MPApiResponse {
  Listado: MPLicitacionRaw[];
  Paginacion?: {
    Pagina: number;
    Registros: number;
    TotalRegistros: number;
  };
}

// ── Mapeador de código numérico → tipo string ─────────────────────────────────
function mapTipo(
  codigoExterno: string,
  tipoNum?: number
): Oportunidad["tipo"] {
  if (tipoNum) {
    const map: Record<number, Oportunidad["tipo"]> = {
      1: "L1",
      3: "LE",
      5: "LP",
      6: "LR",
      7: "LS",
    };
    if (map[tipoNum]) return map[tipoNum];
  }
  // Fallback: parsear el CodigoExterno (ej: "5432-23-LE23")
  const match = codigoExterno.match(/-([A-Z]+)\d*$/);
  if (match) {
    const t = match[1];
    if (["L1", "LE", "LP", "LR", "LS"].includes(t))
      return t as Oportunidad["tipo"];
  }
  return "LE";
}

function mapEstado(codigo?: number): Oportunidad["estadoMP"] {
  switch (codigo) {
    case 5: return "Publicada";
    case 6: return "Cerrada";
    case 8: return "Adjudicada";
    case 9: return "Desierta";
    default: return "Publicada";
  }
}

// ── Genera un hash ligero para detectar cambios sin leer el doc entero ────────
function hashSnapshot(raw: MPLicitacionRaw): string {
  return `${raw.CodigoExterno}:${raw.FechaCierre}:${raw.CodigoEstado}:${raw.MontoEstimado}`;
}

// ── Score básico determinístico (sin LLM) ─────────────────────────────────────
function calcularScoreBase(raw: MPLicitacionRaw): number {
  const nombre = raw.Nombre?.toLowerCase() || "";
  const PALABRAS_CLAVE = [
    "pavimentación", "construcción", "mejoramiento", "habilitación",
    "obras civiles", "infraestructura", "reposición", "alcantarillado",
    "edificación", "reparación", "restauración", "instalación eléctrica",
  ];
  let score = 60; // base
  PALABRAS_CLAVE.forEach((k) => {
    if (nombre.includes(k)) score = Math.min(100, score + 5);
  });

  // Penalizar si el nombre indica rubros no constructivos
  const ANTI_KEYWORDS = ["software", "consultoría", "aseo", "catering", "imprenta"];
  ANTI_KEYWORDS.forEach((k) => {
    if (nombre.includes(k)) score = Math.max(0, score - 20);
  });

  return score;
}

// ── Extractor de red flags determinístico (sin LLM, producción segura) ────────
function extraerRedFlags(raw: MPLicitacionRaw): string[] {
  const flags: string[] = [];
  const nombre = raw.Nombre?.toLowerCase() || "";
  const monto = raw.MontoEstimado || 0;

  if (monto > 500_000_000)
    flags.push("Monto > $500M — Exige mayor capacidad económica demostrable (VE ≥ 1.5)");
  if (nombre.includes("restauración") || nombre.includes("monumento"))
    flags.push("Obras de restauración — Puede requerir especialistas en patrimonio (CMN)");
  if (raw.Tipo === 6 || raw.Tipo === 7)
    flags.push("Licitación tipo LP/LR — Plazo mínimo 20/30 días hábiles, estudio más largo");

  const dias = Math.round(
    (new Date(raw.FechaCierre).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );
  if (dias >= 0 && dias <= 5)
    flags.push(`⚠ Solo ${dias} días para cierre — Riesgo de no alcanzar a preparar oferta completa`);

  return flags;
}

/** Tope por llamada a Mercado Público y espera máxima ante un 429. */
const TIMEOUT_MP_MS = 12_000;
const MAX_ESPERA_429_S = 20;

// ── Fetcher con retry y backoff ───────────────────────────────────────────────
async function fetchWithRetry(
  url: string,
  maxRetries = 3
): Promise<MPApiResponse | null> {
  const BASE_DELAY = 1500;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const res = await fetchConTimeout(
        url,
        {
          headers: { Accept: "application/json" },
          next: { revalidate: 0 }, // No cachear en Next.js — siempre fresco
        },
        { timeoutMs: TIMEOUT_MP_MS, nombreServicio: "mercado-publico", conInterruptor: true },
      );

      if (res.status === 429) {
        // Tope a la espera pedida por el servidor: el cron tiene presupuesto de tiempo.
        const pedido = Number(res.headers.get("Retry-After") || 30);
        const retryAfter = Math.min(Number.isFinite(pedido) ? pedido : 30, MAX_ESPERA_429_S);
        console.warn(`[MP Sync] Rate limited. Esperando ${retryAfter}s...`);
        await new Promise((r) => setTimeout(r, retryAfter * 1000));
        continue;
      }

      if (!res.ok) {
        console.warn(`[MP Sync] HTTP ${res.status} en intento ${attempt + 1}`);
        if (attempt < maxRetries - 1) {
          await new Promise((r) =>
            setTimeout(r, BASE_DELAY * Math.pow(2, attempt))
          );
        }
        continue;
      }

      const data = await res.json();
      return data as MPApiResponse;
    } catch (err) {
      console.error(`[MP Sync] Error de red en intento ${attempt + 1}:`, err);
      // Servicio en pausa por fallas seguidas: no tiene sentido reintentar ahora.
      if (err instanceof ErrorCircuitoAbierto) return null;
      if (attempt < maxRetries - 1) {
        await new Promise((r) =>
          setTimeout(r, BASE_DELAY * Math.pow(2, attempt))
        );
      }
    }
  }
  return null;
}

// ── Función principal de sincronización ──────────────────────────────────────
export interface SyncResult {
  nuevas: number;
  actualizadas: number;
  sinCambios: number;
  errores: string[];
  deadLetters: string[];
}

const BASE_URL = "https://api.mercadopublico.cl/servicios/v1/publico";

export async function syncMercadoPublico(
  estado: "publicada" | "cerrada" = "publicada",
  maxPaginas = 3,
  organizacionId?: string
): Promise<SyncResult> {
  const result: SyncResult = {
    nuevas: 0,
    actualizadas: 0,
    sinCambios: 0,
    errores: [],
    deadLetters: [],
  };

  // Resolver el ticket: primero del cliente (Firestore), luego del .env (dev)
  const TICKET = await getTicketForOrg(organizacionId);

  if (!TICKET) {
    // Sin ticket de ChileCompra no se sincroniza nada. Antes se escribían 8
    // licitaciones inventadas en la colección real `licitaciones`, que la
    // empresa veía como oportunidades verdaderas.
    result.errores.push(
      "Sin ticket de Mercado Público configurado. Ingrésalo en Configuración → Integraciones.",
    );
    return result;
  }

  const db = adminDb();

  for (let pagina = 1; pagina <= maxPaginas; pagina++) {
    const url = `${BASE_URL}/licitaciones?estado=${estado}&pagina=${pagina}&cantidad=20&ticket=${TICKET}`;
    const data = await fetchWithRetry(url);

    if (!data?.Listado || data.Listado.length === 0) {
      console.log(`[MP Sync] Sin más datos en página ${pagina}. Terminando.`);
      break;
    }

    // Procesamos en micro-lotes de 10 para no saturar Firestore
    const lotes = [];
    for (let i = 0; i < data.Listado.length; i += 10) {
      lotes.push(data.Listado.slice(i, i + 10));
    }

    for (const lote of lotes) {
      const batch = db.batch();

      for (const raw of lote) {
        try {
          const docRef = db.collection("licitaciones").doc(raw.CodigoExterno);
          const existing = await docRef.get();

          const nuevoHash = hashSnapshot(raw);
          const hashExistente = existing.data()?.["_syncHash"];

          // Skip si nada cambió (evita escrituras inútiles)
          if (existing.exists && hashExistente === nuevoHash) {
            result.sinCambios++;
            continue;
          }

          const op: Partial<Oportunidad> & Record<string, unknown> = {
            id: raw.CodigoExterno,
            organismo: raw.Comprador?.NombreOrganismo || "Desconocido",
            objeto: raw.Nombre,
            tipo: mapTipo(raw.CodigoExterno, raw.Tipo),
            monto: raw.MontoEstimado || 0,
            region: raw.Comprador?.RegionUnidad || "RM",
            fechaCierre: raw.FechaCierre,
            fechaPublicacion: raw.FechaPublicacion,
            fechaApertura: raw.FechaAperturaTecnica,
            estadoMP: mapEstado(raw.CodigoEstado),
            matchScore: calcularScoreBase(raw),
            redFlags: extraerRedFlags(raw),
            // Preservar etapa local si ya existe
            etapaLocal:
              (existing.data()?.etapaLocal as EtapaLicitacion) || "Prospectos",
            // Meta de sync (no se muestra en UI)
            _syncHash: nuevoHash,
            _syncedAt: new Date().toISOString(),
            _rawSnapshot: JSON.stringify(raw).substring(0, 2000), // Guardamos primeros 2KB del raw
          };

          batch.set(docRef, op, { merge: true });

          if (existing.exists) {
            result.actualizadas++;
          } else {
            result.nuevas++;
          }
        } catch (err: unknown) {
          const errMsg = `${raw.CodigoExterno}: ${err instanceof Error ? err.message : String(err)}`;
          result.errores.push(errMsg);
          // Dead letter: marcar en Firestore para reintento
          try {
            await db
              .collection("licitaciones_dead_letter")
              .doc(raw.CodigoExterno)
              .set({
                raw: JSON.stringify(raw).substring(0, 3000),
                error: errMsg,
                timestamp: new Date().toISOString(),
              });
            result.deadLetters.push(raw.CodigoExterno);
          } catch {
            // Ignorar errores de dead letter
          }
        }
      }

      try {
        await batch.commit();
      } catch (err) {
        console.error("[MP Sync] Error committing batch:", err);
        result.errores.push(`Batch commit error: ${err}`);
      }

      // Pequeño delay entre lotes para no saturar
      await new Promise((r) => setTimeout(r, 200));
    }

    // Si no hay más páginas
    if (
      data.Paginacion &&
      data.Paginacion.Pagina * 20 >= data.Paginacion.TotalRegistros
    ) {
      break;
    }
  }

  console.log(
    `[MP Sync] Completado: ${result.nuevas} nuevas, ${result.actualizadas} actualizadas, ${result.sinCambios} sin cambios, ${result.errores.length} errores`
  );

  return result;
}

// ── Obtener ticket: primero de la config de la organización en Firestore,
//    luego del .env (desarrollo). NUNCA se guarda en el cliente.
export async function getTicketForOrg(organizacionId?: string): Promise<string | null> {
  // 1. Config de la organización (el cliente lo configuró en Integraciones)
  if (organizacionId) {
    try {
      const db = adminDb();
      const snap = await db
        .collection("organizaciones")
        .doc(organizacionId)
        .collection("integraciones")
        .doc("mercado-publico")
        .get();

      const ticket = snap.data()?.ticket;
      if (ticket && typeof ticket === "string" && ticket.length > 10) {
        return ticket;
      }
    } catch (err) {
      console.warn("[MP Sync] No se pudo leer ticket de Firestore:", err);
    }
  }

  // 2. Fallback: variable de entorno (desarrollo local)
  const envTicket = process.env.MERCADO_PUBLICO_TICKET;
  if (envTicket && envTicket.length > 10) return envTicket;

  return null;
}


// ── Reconciliación nocturna (llamar desde un cron job o Cloud Function) ───────
export async function reconciliarDeadLetters(): Promise<{
  reintentados: number;
  resueltos: number;
}> {
  const db = adminDb();
  const snapshot = await db
    .collection("licitaciones_dead_letter")
    .limit(50)
    .get();

  let reintentados = 0;
  let resueltos = 0;

  for (const doc of snapshot.docs) {
    try {
      const data = doc.data();
      const raw: MPLicitacionRaw = JSON.parse(data.raw);

      const op: Partial<Oportunidad> & Record<string, unknown> = {
        id: raw.CodigoExterno,
        organismo: raw.Comprador?.NombreOrganismo || "Desconocido",
        objeto: raw.Nombre,
        tipo: mapTipo(raw.CodigoExterno, raw.Tipo),
        monto: raw.MontoEstimado || 0,
        region: raw.Comprador?.RegionUnidad || "RM",
        fechaCierre: raw.FechaCierre,
        estadoMP: mapEstado(raw.CodigoEstado),
        matchScore: calcularScoreBase(raw),
        etapaLocal: "Prospectos" as EtapaLicitacion,
        _recoveredFromDeadLetter: true,
        _syncedAt: new Date().toISOString(),
      };

      await db.collection("licitaciones").doc(raw.CodigoExterno).set(op, { merge: true });
      await doc.ref.delete();
      resueltos++;
    } catch (err) {
      console.error(`[Reconcile] Error reintentando ${doc.id}:`, err);
    }
    reintentados++;
  }

  return { reintentados, resueltos };
}
