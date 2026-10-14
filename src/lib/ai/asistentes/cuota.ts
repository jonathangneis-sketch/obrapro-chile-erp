/**
 * ObraPro Chile — Plan y cuota mensual de los asistentes (principio 5).
 *
 * Dos preguntas distintas, en este orden:
 *   1. ¿El PLAN incluye la IA?  → `planLimits(plan).ia` (402 si no).
 *   2. ¿Queda CUOTA este mes?   → `planLimits(plan).iaConsultasMes`
 *      (`Infinity` = sin tope; 429 si se agotó).
 *
 * ── Dónde se cuenta ─────────────────────────────────────────────────────────
 * Colección NUEVA (no existía infraestructura de conteo):
 *
 *   organizaciones/{orgId}/uso_ia/{yyyy-mm}
 *     mes:           "2026-10"                 (mes calendario en America/Santiago)
 *     consultas:     number                    (total del mes; lo que se compara con el límite)
 *     porAsistente:  { lookahead: n, reuniones: n, … }
 *     actualizadoEn: ISO 8601
 *     ultimoUid:     uid de quien hizo la última consulta
 *
 * Solo el SERVIDOR escribe (Admin SDK, transacción + `FieldValue.increment`);
 * `firestore.rules` bloquea toda escritura de cliente y limita la lectura a
 * administradores. Una consulta = una solicitud de generación del usuario (no
 * cada reintento interno de validación).
 *
 * Se consume ANTES de llamar al modelo (así dos solicitudes simultáneas no
 * pasan el tope) y se DEVUELVE si el modelo falla (`devolverCuotaIA`).
 */

import { FieldValue } from "firebase-admin/firestore";
import { planLimits, type Plan } from "@/types/billing";
import { ErrorAsistente } from "./tipos";

export const COLECCION_USO_IA = "uso_ia";
export const ZONA_HORARIA = "America/Santiago";

/** Clave `yyyy-mm` del mes calendario en hora de Chile. */
export function claveMes(fecha: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(fecha);
  const y = partes.find((p) => p.type === "year")?.value;
  const m = partes.find((p) => p.type === "month")?.value;
  return `${y}-${m}`;
}

// ── Repositorio inyectable ────────────────────────────────────────────────────

export interface UsoIA {
  mes: string;
  consultas: number;
  porAsistente: Record<string, number>;
}

export interface SolicitudConsumo {
  organizationId: string;
  mes: string;
  asistente: string;
  uid: string;
  cantidad: number;
  /** `Infinity` = sin tope. */
  limite: number;
}

export interface ResultadoConsumo {
  permitido: boolean;
  /** Consultas del mes DESPUÉS de consumir (o las actuales si se denegó). */
  usado: number;
}

/** Capa de persistencia del contador. Los tests inyectan una en memoria. */
export interface RepositorioUso {
  /** Atómico: si `usado + cantidad > limite` no escribe y devuelve `permitido:false`. */
  consumir(s: SolicitudConsumo): Promise<ResultadoConsumo>;
  devolver(s: Omit<SolicitudConsumo, "limite">): Promise<void>;
  leer(organizationId: string, mes: string): Promise<UsoIA>;
}

/** Forma mínima de Firestore que usa el repositorio (permite un doble en tests). */
export interface FirestoreMinimo {
  collection(path: string): {
    doc(id: string): {
      collection(path: string): { doc(id: string): DocRef };
    };
  };
  runTransaction<T>(fn: (tx: TransaccionMinima) => Promise<T>): Promise<T>;
}
interface DocRef {
  readonly id?: string;
}
interface TransaccionMinima {
  get(ref: DocRef): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>;
  set(ref: DocRef, data: Record<string, unknown>, opciones?: { merge: boolean }): unknown;
}

/** Implementación Firestore (Admin SDK): transacción + `FieldValue.increment`. */
export function crearRepositorioUsoFirestore(
  obtenerDb: () => FirestoreMinimo | Promise<FirestoreMinimo>,
): RepositorioUso {
  const ref = async (db: FirestoreMinimo, orgId: string, mes: string) =>
    db.collection("organizaciones").doc(orgId).collection(COLECCION_USO_IA).doc(mes);

  const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

  return {
    async consumir(s) {
      const db = await obtenerDb();
      const r = await ref(db, s.organizationId, s.mes);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(r);
        const usado = numero(snap.exists ? snap.data()?.consultas : 0);
        if (usado + s.cantidad > s.limite) return { permitido: false, usado };
        tx.set(
          r,
          {
            mes: s.mes,
            consultas: FieldValue.increment(s.cantidad),
            porAsistente: { [s.asistente]: FieldValue.increment(s.cantidad) },
            actualizadoEn: new Date().toISOString(),
            ultimoUid: s.uid,
          },
          { merge: true },
        );
        return { permitido: true, usado: usado + s.cantidad };
      });
    },

    async devolver(s) {
      const db = await obtenerDb();
      const r = await ref(db, s.organizationId, s.mes);
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(r);
        if (!snap.exists) return;
        const d = snap.data() ?? {};
        const usado = numero(d.consultas);
        const delAsistente = numero((d.porAsistente as Record<string, unknown> | undefined)?.[s.asistente]);
        // Nunca bajar de 0 (una devolución doble no debe dar saldo a favor).
        const resta = Math.min(s.cantidad, usado);
        const restaAsist = Math.min(s.cantidad, delAsistente);
        if (resta <= 0) return;
        tx.set(
          r,
          {
            consultas: FieldValue.increment(-resta),
            porAsistente: { [s.asistente]: FieldValue.increment(-restaAsist) },
            actualizadoEn: new Date().toISOString(),
          },
          { merge: true },
        );
      });
    },

    async leer(organizationId, mes) {
      const db = await obtenerDb();
      const r = await ref(db, organizationId, mes);
      const out = await db.runTransaction(async (tx) => tx.get(r));
      const d = out.exists ? (out.data() ?? {}) : {};
      const porAsistente: Record<string, number> = {};
      for (const [k, v] of Object.entries((d.porAsistente as Record<string, unknown>) ?? {})) {
        porAsistente[k] = numero(v);
      }
      return { mes, consultas: numero(d.consultas), porAsistente };
    },
  };
}

let repositorio: RepositorioUso | null = null;

function repo(): RepositorioUso {
  repositorio ??= crearRepositorioUsoFirestore(async () => {
    // Import perezoso: firebaseAdmin valida variables de entorno al cargarse.
    const { adminDb } = await import("@/lib/firebaseAdmin");
    return adminDb() as unknown as FirestoreMinimo;
  });
  return repositorio;
}

/** Solo tests: reemplaza la persistencia. `null` restaura la de Firestore. */
export function setRepositorioUsoParaTests(r: RepositorioUso | null): void {
  repositorio = r;
}

// ── API ───────────────────────────────────────────────────────────────────────

export const MENSAJE_PLAN_SIN_IA =
  "Los Asistentes de obra no están incluidos en el plan actual de tu organización. " +
  "Actualiza tu plan en Facturación para usarlos.";

export interface EstadoCuota {
  plan: string;
  mes: string;
  usado: number;
  /** `Infinity` si el plan no tiene tope. */
  limite: number;
  /** `Infinity` si no hay tope. */
  restante: number;
}

/** ¿El plan incluye IA? Lanza `plan_sin_ia` (402) si no. */
export function exigirPlanIA(plan: Plan | string | undefined): void {
  if (!planLimits(plan).ia) {
    throw new ErrorAsistente("plan_sin_ia", MENSAJE_PLAN_SIN_IA);
  }
}

export interface ParametrosConsumo {
  organizationId: string;
  plan: Plan | string | undefined;
  /** Slug del asistente (`lookahead`, `reuniones`, `reporte-semanal`, `revisor-contratos`, `expediente`). */
  asistente: string;
  uid: string;
  /** Consultas a consumir (por defecto 1). */
  cantidad?: number;
  ahora?: Date;
}

/**
 * Verifica el plan y consume `cantidad` consultas del mes de forma atómica.
 * Lanza `plan_sin_ia` (402) o `cuota_agotada` (429). Si el límite del plan es
 * 0 (p. ej. plan sin IA) se trata como `plan_sin_ia`.
 */
export async function consumirCuotaIA(p: ParametrosConsumo): Promise<EstadoCuota> {
  exigirPlanIA(p.plan);
  const limite = planLimits(p.plan).iaConsultasMes;
  const cantidad = p.cantidad ?? 1;
  if (!Number.isInteger(cantidad) || cantidad < 1) {
    throw new RangeError("cantidad debe ser un entero ≥ 1");
  }
  const mes = claveMes(p.ahora);
  const r = await repo().consumir({
    organizationId: p.organizationId,
    mes,
    asistente: p.asistente,
    uid: p.uid,
    cantidad,
    limite,
  });
  if (!r.permitido) {
    throw new ErrorAsistente(
      "cuota_agotada",
      `Tu organización agotó las ${limite.toLocaleString("es-CL")} consultas de IA de este mes. ` +
        "Se renuevan el día 1 del mes próximo; para más volumen, actualiza tu plan en Facturación.",
    );
  }
  return {
    plan: String(p.plan ?? "free"),
    mes,
    usado: r.usado,
    limite,
    restante: limite === Infinity ? Infinity : Math.max(limite - r.usado, 0),
  };
}

/**
 * Devuelve consultas ya consumidas (el modelo falló y el usuario no recibió
 * nada). Best-effort: un fallo aquí se registra, no se propaga.
 */
export async function devolverCuotaIA(
  p: Omit<ParametrosConsumo, "plan"> & { mes?: string },
): Promise<void> {
  try {
    await repo().devolver({
      organizationId: p.organizationId,
      mes: p.mes ?? claveMes(p.ahora),
      asistente: p.asistente,
      uid: p.uid,
      cantidad: p.cantidad ?? 1,
    });
  } catch (err) {
    console.error("[asistentes/cuota] No se pudo devolver la cuota:", err);
  }
}

/** Uso del mes para mostrar en la UI (hub). No consume nada. */
export async function leerEstadoCuota(
  organizationId: string,
  plan: Plan | string | undefined,
  ahora?: Date,
): Promise<EstadoCuota> {
  const mes = claveMes(ahora);
  const limite = planLimits(plan).iaConsultasMes;
  const uso = await repo().leer(organizationId, mes);
  return {
    plan: String(plan ?? "free"),
    mes,
    usado: uso.consultas,
    limite,
    restante: limite === Infinity ? Infinity : Math.max(limite - uso.consultas, 0),
  };
}

/** `Infinity` no viaja en JSON (queda `null`): `null` = "sin tope". */
export function estadoCuotaParaJSON(e: EstadoCuota): {
  plan: string;
  mes: string;
  usado: number;
  limite: number | null;
  restante: number | null;
} {
  return {
    plan: e.plan,
    mes: e.mes,
    usado: e.usado,
    limite: Number.isFinite(e.limite) ? e.limite : null,
    restante: Number.isFinite(e.restante) ? e.restante : null,
  };
}
