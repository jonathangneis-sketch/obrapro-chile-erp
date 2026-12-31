/**
 * Reporte del domingo — persistencia y lectura de fuentes (Admin SDK).
 *
 * SERVER-ONLY. Las colecciones `proyectos/{id}/asistente_*` son SOLO-SERVIDOR en
 * `firestore.rules`: toda escritura pasa por las rutas `/api/asistentes/*` o por
 * el cron, que ya validaron organización, plan y rol.
 *
 *   proyectos/{id}/asistente_reportes/{yyyy-Www}   reporte de la semana
 *   proyectos/{id}/asistente_reportes/_config      configuración de la obra
 *
 * El aislamiento multi-tenant lo da la ruta (`proyectos/{id}`) más la
 * comprobación `proyecto.organizationId === organizationId` al leer las fuentes.
 */
import { esProyectoEjemplo } from "@/lib/domain/proyectos/obraEjemploId";
import { adminDb, adminStorage } from "@/lib/firebaseAdmin";
import { accidentesVigentes } from "@/lib/domain/prevencion/accidentes";
import { listarAccidentes } from "@/lib/services/prevencion/accidentesService";
import { getActivePlan } from "@/lib/services/planService";
import { planLimits } from "@/types/billing";
import { leerSemanaLaboral } from "@/lib/domain/programacion/calendarioChile";
import { tareasVigentes } from "@/lib/domain/programacion/planificador";
import { calcularBaseProgramada } from "@/lib/domain/programacion/valorPlanificado";
import { faseDeProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import {
  COLECCION_REPORTES,
  ErrorReporte,
  ID_CONFIG,
  RE_CLAVE_SEMANA,
  fechaCalendarioDeGantt,
  type ConfigReporte,
  type FuentesLeidas,
  type IncidenciaFuente,
  type ParteDiarioFuente,
  type PartidaFuente,
  type PuertoFuentes,
  type PuertoReportes,
  type PuntoProgramadoFuente,
  type ReporteSemanalDoc,
  type TareaGanttFuente,
  type TarjetaLeanFuente,
} from "@/lib/domain/asistentes/reporteSemanal";

type Datos = Record<string, unknown>;

const num = (v: unknown, def = 0): number =>
  typeof v === "number" && Number.isFinite(v) ? v : def;
const txt = (v: unknown, def = ""): string => (typeof v === "string" ? v : def);

/** Firestore Admin rechaza `undefined`: se eliminan en profundidad. */
export function sinUndefined<T>(valor: T): T {
  if (Array.isArray(valor)) return valor.map(sinUndefined) as unknown as T;
  if (valor && typeof valor === "object" && !(valor instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(valor as Record<string, unknown>))
      if (v !== undefined) out[k] = sinUndefined(v);
    return out as T;
  }
  return valor;
}

const colReportes = (proyectoId: string) =>
  adminDb()
    .collection("proyectos")
    .doc(proyectoId)
    .collection(COLECCION_REPORTES);

function esAlreadyExists(err: unknown): boolean {
  const e = err as { code?: unknown; message?: unknown };
  return (
    e?.code === 6 ||
    e?.code === "already-exists" ||
    /ALREADY_EXISTS/i.test(String(e?.message ?? ""))
  );
}

// ── Reportes y configuración ────────────────────────────────────────────────

export const reporteSemanalRepository: PuertoReportes = {
  async leer(proyectoId, clave) {
    if (!RE_CLAVE_SEMANA.test(clave)) return null;
    const snap = await colReportes(proyectoId).doc(clave).get();
    return snap.exists ? (snap.data() as ReporteSemanalDoc) : null;
  },

  async listar(proyectoId, limite) {
    // Ids `yyyy-Www` ordenan cronológicamente; el documento `_config` se descarta.
    const snap = await colReportes(proyectoId).get();
    return snap.docs
      .filter((d) => RE_CLAVE_SEMANA.test(d.id))
      .sort((a, b) => b.id.localeCompare(a.id))
      .slice(0, limite)
      .map((d) => d.data() as ReporteSemanalDoc);
  },

  async crear(doc) {
    try {
      await colReportes(doc.proyectoId)
        .doc(doc.clave)
        .create(sinUndefined(doc));
      return true;
    } catch (err) {
      if (esAlreadyExists(err)) return false;
      throw err;
    }
  },

  async reemplazar(proyectoId, clave, construir) {
    const ref = colReportes(proyectoId).doc(clave);
    return adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const nuevo = construir(
        snap.exists ? (snap.data() as ReporteSemanalDoc) : null,
      );
      tx.set(ref, sinUndefined(nuevo));
      return nuevo;
    });
  },

  async modificar(proyectoId, clave, fn) {
    const ref = colReportes(proyectoId).doc(clave);
    return adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists)
        throw new ErrorReporte(
          "no_existe",
          "No existe el reporte de esa semana.",
        );
      const nuevo = fn(snap.data() as ReporteSemanalDoc);
      tx.set(ref, sinUndefined(nuevo));
      return nuevo;
    });
  },

  async leerConfig(proyectoId) {
    const snap = await colReportes(proyectoId).doc(ID_CONFIG).get();
    return snap.exists ? (snap.data() as ConfigReporte) : null;
  },

  async guardarConfig(proyectoId, config) {
    await colReportes(proyectoId).doc(ID_CONFIG).set(sinUndefined(config));
  },
};

// ── Fuentes ─────────────────────────────────────────────────────────────────

function fechaIncidencia(d: Datos): string | null {
  return fechaCalendarioDeGantt(
    d.fechaEmision ?? d.fecha ?? d.creadoEn ?? d.createdAt ?? d.fechaCreacion,
  );
}

async function leerRaiz(
  coleccion: string,
  organizationId: string,
  proyectoId: string,
): Promise<IncidenciaFuente[]> {
  const snap = await adminDb()
    .collection(coleccion)
    .where("organizationId", "==", organizationId)
    .where("proyectoId", "==", proyectoId)
    .limit(1000)
    .get();
  return snap.docs.map((d) => {
    const x = d.data() as Datos;
    return { estado: txt(x.estado), fecha: fechaIncidencia(x) };
  });
}

async function leerSub(
  proyectoId: string,
  sub: string,
): Promise<IncidenciaFuente[]> {
  const snap = await adminDb()
    .collection("proyectos")
    .doc(proyectoId)
    .collection(sub)
    .limit(1000)
    .get();
  return snap.docs.map((d) => {
    const x = d.data() as Datos;
    return { estado: txt(x.estado), fecha: fechaIncidencia(x) };
  });
}

/** Un enlace web se conserva; una foto embebida (`data:`) o local (`blob:`) se reduce a un marcador: cuenta como foto, no como enlace. */
export function acortarFoto(url: string): string {
  return /^https?:\/\/\S+$/i.test(url) && url.length <= 2048
    ? url
    : url.slice(0, 5);
}

/** Ejecuta una lectura y devuelve `null` si falla (la fuente cae como "sin datos", no como 0). */
async function intentar<T>(
  etiqueta: string,
  fn: () => Promise<T>,
): Promise<T | null> {
  try {
    return await fn();
  } catch (err) {
    console.error(`[reporte-semanal] No se pudo leer ${etiqueta}:`, err);
    return null;
  }
}

export const reporteSemanalFuentesRepository: PuertoFuentes = {
  async leer({
    organizationId,
    proyectoId,
    semana,
  }): Promise<FuentesLeidas | null> {
    const db = adminDb();
    const pRef = db.collection("proyectos").doc(proyectoId);
    const pSnap = await pRef.get();
    if (!pSnap.exists || pSnap.data()?.organizationId !== organizationId)
      return null;
    const proyectoNombre = txt(pSnap.data()?.nombre, "Obra sin nombre");

    // El avance se consulta sin fotos; el reporte de la semana lee solo sus rutas.
    const [
      partidasSnap,
      progSnap,
      partesSnap,
      fotosSnap,
      tarjetasSnap,
      rdi,
      ncrRaiz,
      ncrSub,
      sso,
    ] = await Promise.all([
      pRef.collection("presupuesto_partidas").get(),
      intentar("programación", () =>
        pRef.collection("herramientas").doc("programacion").get(),
      ),
      pRef
        .collection("partes_diarios")
        .select("fecha", "avance")
        .orderBy("fecha", "desc")
        .limit(1500)
        .get(),
      semana
        ? intentar("fotos de la semana", () =>
            pRef
              .collection("partes_diarios")
              .where("fecha", ">=", semana.inicio)
              .where("fecha", "<=", semana.fin)
              .select(
                "fecha",
                "estado",
                "paralizacion",
                "clima.fotos",
                "clima.fotosUrls",
              )
              .get(),
          )
        : Promise.resolve(null),
      intentar("plan semanal", () => pRef.collection("plan_semanal").get()),
      intentar("RDI", () => leerRaiz("rdis", organizationId, proyectoId)),
      intentar("NCR", () =>
        leerRaiz("no_conformidades", organizationId, proyectoId),
      ),
      intentar("NCR de obra", () => leerSub(proyectoId, "no_conformidades")),
      // La misma lista que ve Prevención. Antes se leía una subcolección que
      // ninguna pantalla escribía, y el reporte decía siempre cero accidentes.
      intentar("accidentes", async () =>
        accidentesVigentes(await listarAccidentes(proyectoId, organizationId)).map((a) => ({
          fecha: a.fecha, tipo: a.tipo, diasPerdidos: a.diasPerdidos, resuelto: a.resuelto,
        })),
      ),
    ]);

    const partidas: PartidaFuente[] = partidasSnap.docs.map((d) => {
      const x = d.data() as Datos;
      return {
        id: d.id,
        codigo: txt(x.codigo) || undefined,
        descripcion: txt(x.descripcion, d.id),
        unidad: txt(x.unidad) || undefined,
        cantidad: num(x.cantidad),
        precioUnitario: num(x.precioUnitario),
        subtotal: num(x.subtotal),
        avancePct: typeof x.avancePct === "number" ? x.avancePct : undefined,
        cantidadEjecutada:
          typeof x.cantidadEjecutada === "number"
            ? x.cantidadEjecutada
            : undefined,
      };
    });

    // Carta Gantt (herramientas/programacion.data): tareas + curva S del motor CPM.
    let tareas: TareaGanttFuente[] | null = null;
    let curvaProgramada: PuntoProgramadoFuente[] = [];
    let idsProgramadas: string[] | undefined;
    const prog =
      progSnap && progSnap.exists
        ? ((progSnap.data() as Datos).data as Datos | undefined)
        : undefined;
    if (prog) {
      if (Array.isArray(prog.tareas)) {
        // Fechas recalculadas, las mismas que muestra el Gantt.
        tareas = ((tareasVigentes(prog) ?? prog.tareas) as unknown as Datos[]).map((t) => ({
          tareaId: txt(t.tareaId),
          partidaId: txt(t.partidaId),
          inicio: fechaCalendarioDeGantt(t.inicioEstimado),
          termino: fechaCalendarioDeGantt(t.terminoEstimado),
          duracionDias: num(t.duracionDias),
          avanceReal: num(t.avanceReal),
        }));
      }
      // Pesada por el monto de cada partida, igual que el SPI de la ficha de obra.
      const base = calcularBaseProgramada(prog, partidas);
      curvaProgramada = base.curva;
      if (base.curva.length > 0) idsProgramadas = base.idsProgramadas;
    }

    const fotosPorFecha = new Map<string, string[]>();
    for (const d of fotosSnap?.docs ?? []) {
      const x = d.data() as Datos;
      const fecha =
        fechaCalendarioDeGantt(x.fecha) ??
        (/^\d{4}-\d{2}-\d{2}/.test(d.id) ? d.id.slice(0, 10) : null);
      if (!fecha) continue;
      const clima = (x.clima ?? {}) as Datos;
      const fotosNuevas = Array.isArray(clima.fotos)
        ? await Promise.all(
            (clima.fotos as Datos[]).flatMap((foto) =>
              typeof foto.ruta === "string"
                ? [
                    adminStorage()
                      .file(foto.ruta)
                      .getSignedUrl({
                        action: "read",
                        expires: Date.now() + 60 * 60_000,
                      })
                      .then(([url]: [string]) => url),
                  ]
                : [],
            ),
          )
        : [];
      const legado = Array.isArray(clima.fotosUrls)
        ? (clima.fotosUrls as unknown[])
            .filter((u): u is string => typeof u === "string")
            .map(acortarFoto)
        : [];
      fotosPorFecha.set(fecha, fotosNuevas.length ? fotosNuevas : legado);
    }

    const partes: ParteDiarioFuente[] = [];
    for (const d of partesSnap.docs) {
      const x = d.data() as Datos;
      const fecha =
        fechaCalendarioDeGantt(x.fecha) ??
        (/^\d{4}-\d{2}-\d{2}/.test(d.id) ? d.id.slice(0, 10) : null);
      if (!fecha) continue;
      partes.push({
        fecha,
        estado: txt(x.estado, "borrador"),
        horasPerdidas: num(((x.paralizacion ?? {}) as Datos).horasPerdidas),
        avance: (Array.isArray(x.avance) ? (x.avance as Datos[]) : []).map(
          (a) => ({
            partidaId: txt(a.partidaId),
            nombre: txt(a.nombre),
            unidad: txt(a.unidad),
            cantidadHoy: num(a.cantidadHoy),
          }),
        ),
        fotosUrls: fotosPorFecha.get(fecha) ?? [],
      });
    }

    const tarjetas: TarjetaLeanFuente[] | null = tarjetasSnap
      ? tarjetasSnap.docs.map((d) => {
          const x = d.data() as Datos;
          return {
            id: d.id,
            estado: txt(x.estado),
            fin: fechaCalendarioDeGantt(x.fechaFinPropuesta),
          };
        })
      : null;

    const ncr =
      ncrRaiz === null && ncrSub === null
        ? null
        : [...(ncrRaiz ?? []), ...(ncrSub ?? [])];

    return {
      proyectoNombre,
      partidas,
      tareas,
      curvaProgramada,
      idsProgramadas,
      semanaLaboral: leerSemanaLaboral(prog?.semanaLaboral),
      partes,
      tarjetas,
      incidencias: { rdi, ncr, sso },
    };
  },
};

// ── Para el cron ────────────────────────────────────────────────────────────

export interface ObraActiva {
  organizationId: string;
  proyectoId: string;
  nombre: string;
}

/**
 * Obras en ejecución de las organizaciones con plan IA vigente. Solo se miran
 * organizaciones con suscripción activa (sin suscripción el plan es `free`, sin IA).
 */
export async function listarObrasActivasConIA(): Promise<
  { organizationId: string; plan: string; obras: ObraActiva[] }[]
> {
  const db = adminDb();
  const subs = await db
    .collection("subscriptions")
    .where("estado", "==", "active")
    .get();
  const out: { organizationId: string; plan: string; obras: ObraActiva[] }[] =
    [];
  for (const s of subs.docs) {
    const organizationId = s.id;
    const plan = await getActivePlan(organizationId); // aplica vencimiento y degradación a free
    if (!planLimits(plan).ia) continue;
    const proys = await db
      .collection("proyectos")
      .where("organizationId", "==", organizationId)
      .get();
    // La obra de ejemplo (datos ficticios) no recibe reporte semanal: no
    // consume cuota de IA ni manda correos.
    const obras = proys.docs
      .filter(
        (p) =>
          faseDeProyecto(p.data() as { estado?: unknown; fase?: unknown }) ===
            "ejecucion" && !esProyectoEjemplo({ id: p.id, ...p.data() }),
      )
      .map((p) => ({
        organizationId,
        proyectoId: p.id,
        nombre: txt(p.data().nombre, p.id),
      }));
    if (obras.length > 0) out.push({ organizationId, plan, obras });
  }
  return out;
}

/** Nombre/razón social de la organización para correos y PDFs. */
export async function leerNombreOrganizacion(
  organizationId: string,
): Promise<string> {
  const snap = await adminDb()
    .collection("organizaciones")
    .doc(organizationId)
    .get();
  const d = (snap.data() ?? {}) as Datos;
  return txt(d.razonSocial) || txt(d.nombre) || "Tu organización";
}

/** Documento de la organización (membrete y logo del PDF). `null` si no existe. */
export async function leerOrganizacion(
  organizationId: string,
): Promise<Record<string, unknown> | null> {
  const snap = await adminDb()
    .collection("organizaciones")
    .doc(organizationId)
    .get();
  return snap.exists ? ((snap.data() ?? {}) as Record<string, unknown>) : null;
}
