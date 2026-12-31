import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import {
  planearCargaNómina,
  normalizarRut,
  type MapeoNómina,
} from "@/lib/rrhh/planNomina";
import type { RolObrasPro } from "@/types/core";

export const runtime = "nodejs";

/**
 * POST /api/rrhh/trabajadores/importar
 *
 * Carga masiva de trabajadores desde un archivo ya parseado en el cliente.
 *
 * ── Por qué existe ───────────────────────────────────────────────────────────
 * La nómina se cargaba de a uno. Sin nómina no hay asistencia, ni liquidaciones,
 * ni costos de mano de obra, ni un EDP defendible: es decir, sin nómina el
 * producto no sirve. Esta ruta es la vía de entrada de una constructora nueva.
 *
 * Reglas que este endpoint garantiza:
 *
 *  · **Rol.** Solo quien administra personal escribe en la nómina. `ITO` es
 *    "solo lectura + observaciones" y `CLIENTE`/`SUBCONTRATISTA` no deberían
 *    ver datos de trabajadores de la contratante. Fail-closed.
 *  · **Idempotencia por RUT.** El RUT es la identidad y la clave. Reimportar el
 *    mismo archivo no puede duplicar personas: los RUTs que ya existen se
 *    omiten y se informan, no son un error.
 *  · **Validación antes de escribir.** Se corre `planearCargaNómina` aquí
 *    también, no solo en el cliente: la validación del servidor es la que vale.
 *    Un RUT con dígito verificador malo no entra jamás.
 *  · **Nunca se reporta éxito parcial como éxito.** La respuesta dice
 *    exactamente cuántas entraron, cuántas se omitieron y cuáles fallaron.
 *  · **Auditoría.** Toda carga deja rastro de quién la hizo y con qué resultado.
 */

const ROLES_QUE_CARGAN_NOMINA: readonly RolObrasPro[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "RRHH",
];

/** Firestore admite 500 escrituras por lote; 400 deja margen. */
const CHUNK_SIZE = 400;
/** Techo defensivo: una nómina real grande, no un archivo de abuso. */
const MAX_FILAS = 5000;

interface BodyImportacion {
  filas?: Array<Record<string, unknown>>;
  mapeo?: MapeoNómina;
  /** Modo simulación: devuelve el plan sin escribir. */
  dryRun?: boolean;
  /** Proyecto al que se asignan los trabajadores. Opcional: la nómina es de la empresa. */
  proyectoId?: string;
}

const MAPEO_OBLIGATORIO: Array<keyof MapeoNómina> = [
  "rut",
  "nombres",
  "apellidos",
  "sueldoBase",
];

export async function POST(req: Request) {
  const auth = await verificarSesionStaff(req, ROLES_QUE_CARGAN_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  const limite = await checkRateLimit(`importar-trabajadores:${auth.sesion.uid}`, { maxRequests: 5, windowMs: 60_000 });
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas importaciones seguidas. Espera un momento." }, { status: 429 });
  }
  const { organizationId } = auth.sesion;

  let body: BodyImportacion;
  try {
    body = (await req.json()) as BodyImportacion;
  } catch {
    return NextResponse.json(
      { error: "Cuerpo de la petición inválido." },
      { status: 400 },
    );
  }

  const { filas, mapeo, dryRun } = body;

  if (!Array.isArray(filas) || filas.length === 0) {
    return NextResponse.json(
      { error: "No se recibió ninguna fila." },
      { status: 400 },
    );
  }
  if (filas.length > MAX_FILAS) {
    return NextResponse.json(
      {
        error: `El archivo tiene ${filas.length} filas y el máximo por carga es ${MAX_FILAS}. Divídelo en varios archivos.`,
      },
      { status: 400 },
    );
  }
  if (!mapeo || MAPEO_OBLIGATORIO.some((k) => !mapeo[k])) {
    return NextResponse.json(
      {
        error:
          "Faltan columnas obligatorias en el mapeo (RUT, nombres, apellidos y sueldo base).",
      },
      { status: 400 },
    );
  }

  const db = adminDb();

  // ── RUTs ya existentes en la organización ──────────────────────────────────
  // Es la base de la idempotencia. Se consulta por organizationId, nunca por
  // el RUT que trae el cliente, para no poder sondear ajenos.
  const rutsExistentes = new Set<string>();
  try {
    // Paginación real con cursor. Una nómina grande no cabe en una respuesta
    // única, y truncar acá haría que la idempotencia fallara justo en las
    // empresas que más necesitan no duplicar personal.
    const base = db
      .collection("trabajadores")
      .where("organizationId", "==", organizationId)
      .select("rut")
      .limit(1000);

    let cursorDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;
    for (;;) {
      const snap: FirebaseFirestore.QuerySnapshot = cursorDoc
        ? await base.startAfter(cursorDoc).get()
        : await base.get();
      for (const d of snap.docs) {
        const r = d.data().rut;
        // Se NORMALIZA antes de guardar en el set. Los RUTs que ya están en la
        // base pueden venir con puntos o sin ellos; comparar en crudo contra
        // el RUT normalizado del archivo hacía que la idempotencia fallara en
        // silencio y la importación duplicara personas. Es un bug que solo se
        // manifiesta con datos reales, y duplicar trabajadores es de las
        // pocas cosas que no se puede deshacer con un click.
        if (typeof r === "string" && r) rutsExistentes.add(normalizarRut(r));
      }
      if (snap.docs.length < 1000) break;
      cursorDoc = snap.docs[snap.docs.length - 1];
    }
  } catch (e) {
    console.error(
      "[rrhh/trabajadores/importar] Error leyendo nómina existente:",
      e,
    );
    return NextResponse.json(
      { error: "No se pudo leer la nómina actual. No se importó nada." },
      { status: 500 },
    );
  }

  const plan = planearCargaNómina(filas, mapeo, rutsExistentes);

  // ── Modo simulación: el usuario ve el plan antes de confirmar ──────────────
  if (dryRun) {
    return NextResponse.json({
      dryRun: true,
      aCrear: plan.aCrear.length,
      yaExistentes: plan.yaExistentes.length,
      errores: plan.errores,
      totalFilas: plan.totalFilas,
    });
  }

  if (plan.aCrear.length === 0) {
    return NextResponse.json({
      creados: 0,
      omitidos: plan.yaExistentes.length,
      errores: plan.errores,
      totalFilas: plan.totalFilas,
      mensaje:
        plan.yaExistentes.length > 0
          ? "Todos los trabajadores del archivo ya estaban cargados."
          : "Ninguna fila del archivo era válida.",
    });
  }

  /**
   * El proyecto es **opcional**.
   *
   * `Trabajador.proyectoId` es opcional en el tipo, y exigirlo acá creaba un
   * bloqueo circular en el onboarding: una constructora nueva entra a cargar su
   * nómina antes de haber creado la primera obra, y la pantalla la obligaba a
   * inventar una. La nómina es de la empresa; la asignación a una obra es un
   * dato que se completa cuando la obra existe.
   */
  const proyectoId = body.proyectoId?.trim() || null;

  // Si se eligió una obra, tiene que ser de esta organización. Antes se
  // guardaba cualquier id: RR.HH. podía dejar a sus trabajadores asignados a
  // una obra de otra empresa.
  if (proyectoId) {
    const obra = await db.collection("proyectos").doc(proyectoId).get();
    if (!obra.exists || (obra.data() as { organizationId?: unknown } | undefined)?.organizationId !== organizationId) {
      return NextResponse.json(
        { error: "La obra elegida no existe o no es de tu empresa. Elige otra o deja la obra en blanco." },
        { status: 422 },
      );
    }
  }

  // ── Escritura por lotes ───────────────────────────────────────────────────
  const creados: string[] = [];
  let conflictos = 0;
  try {
    for (let i = 0; i < plan.aCrear.length; i += CHUNK_SIZE) {
      const lote = plan.aCrear.slice(i, i + CHUNK_SIZE);

      /**
       * El RUT es el id global del documento, así que el mismo RUT en otra
       * organización apunta a la MISMA ficha. Con `merge: true` y el
       * `organizationId` de quien importa, la organización B se quedaba con la
       * ficha de A (sueldo, banco, portal). Antes de escribir se lee el lote y
       * se saltan las fichas que pertenecen a otra organización: no se tocan
       * ni se revela de quién son.
       */
      const refsLote = lote.map((t) => db.collection("trabajadores").doc(t.rut));
      const existentes = await db.getAll(...refsLote);
      const ajenos = new Set<string>();
      existentes.forEach((snap, idx) => {
        if (!snap.exists) return;
        const dueno = (snap.data() as { organizationId?: unknown } | undefined)?.organizationId;
        if (dueno !== organizationId) ajenos.add(lote[idx].rut);
      });
      conflictos += ajenos.size;

      const batch = db.batch();
      for (const t of lote) {
        if (ajenos.has(t.rut)) continue;
        /**
         * El id del documento ES el RUT normalizado.
         *
         * ⚠ Fix (oct-2026): antes era `db.collection("trabajadores").doc()` —
         * un id aleatorio — mientras el campo `id` se guardaba como el RUT.
         * Todo el resto del producto busca la ficha con
         * `.doc(trabajadorId)` (`LiquidacionAdminRepository`,
         * `/api/portal/*`, `/api/asistencia/marcar`). Con id aleatorio el
         * trabajador importado existía en la lista pero sus documentos,
         * liquidaciones, marcajes y portal apuntaban a un id que no era el
         * suyo. Y como `Trabajador.id` documenta «RUT sin puntos y con guión»,
         * el id aleatorio contradecía el contrato del tipo.
         *
         * Con `.doc(t.rut)` la identidad es determinista y una reimportación
         * concurrente escribe sobre el mismo documento en vez de duplicar la
         * persona.
         */
        const ref = db.collection("trabajadores").doc(t.rut);
        batch.set(
          ref,
          {
            organizationId,
            // Solo se escribe la obra si de verdad se eligió una. Guardar
            // `proyectoId: null` haría que `where("proyectoId","==",...)`
            // dependiera de un valor nulo en vez de la ausencia del campo.
            ...(proyectoId ? { proyectoId } : {}),
            rut: t.rut,
            nombres: t.nombres,
            apellidos: t.apellidos,
            cargoId: t.cargoId,
            tipoContrato: t.tipoContrato,
            /**
             * La fecha de ingreso del archivo, no la de la importación.
             *
             * ⚠ Fix (oct-2026): antes se escribía
             * `fechaIngreso: FieldValue.serverTimestamp()`, así que **todos**
             * los trabajadores importados quedaban con la fecha de la carga.
             * Eso no es un detalle cosmético: de la fecha de ingreso dependen
             * las vacaciones (Art. 67), la indemnización por años de servicio
             * (Art. 163) y la antigüedad. Un trabajador con 10 años en la
             * empresa aparecía contratado hoy.
             *
             * Se fija a mediodía UTC para que ningún desfase horario mueva el
             * día calendario en Chile (mismo criterio que
             * `trabajadores/nuevo`).
             */
            fechaIngreso: Timestamp.fromDate(
              new Date(`${t.fechaIngreso}T12:00:00Z`),
            ),
            sueldoBase: t.sueldoBase,
            afp: t.afp,
            prevision: t.prevision,
            mutual: t.mutual,
            estado: "activo",
            creadoPorImportacion: true,
            importadoEn: FieldValue.serverTimestamp(),
            creadoPor: auth.sesion.uid,
          },
          // `merge`: si el documento ya existe (por ejemplo, porque se cargó
          // por el formulario con el mismo RUT), no se borran su portal,
          // seguridad, documentos ni historial. La importación completa la
          // ficha, no la reemplaza.
          { merge: true },
        );
        creados.push(ref.id);
      }
      await batch.commit();
    }
  } catch (e) {
    console.error("[rrhh/trabajadores/importar] Error escribiendo:", e);
    return NextResponse.json(
      {
        error:
          `La carga se interrumpió. Alcanzaron a quedar ${creados.length} trabajador${creados.length === 1 ? "" : "es"}; vuelve a cargar el mismo archivo para completar el resto (los ya cargados no se duplican).`,
        creados: creados.length,
        errores: plan.errores,
      },
      { status: 500 },
    );
  }

  // ── Auditoría ──────────────────────────────────────────────────────────────
  try {
    await registrarAuditoria({
      organizationId,
      entidad: "trabajadores",
      entidadId: `importacion:${creados[0] ?? "vacia"}`,
      accion: "importacion_nomina",
      realizadoPor: auth.sesion.uid,
      rolUsuario: auth.sesion.rolAplicacion,
      valorAnterior: null,
      valorNuevo: {
        totalFilas: plan.totalFilas,
        creados: creados.length,
        omitidosPorDuplicado: plan.yaExistentes.length,
        conError: plan.errores.length,
        conflictos,
        proyectoId,
      },
      motivo: `Carga masiva de nómina — ${creados.length} creados, ${plan.yaExistentes.length} ya existían, ${plan.errores.length} con error`,
    });
  } catch (e) {
    // La auditoría no puede tumbar una carga ya comprometida.
    console.error(
      "[rrhh/trabajadores/importar] Error registrando auditoría:",
      e,
    );
  }

  return NextResponse.json({
    creados: creados.length,
    omitidos: plan.yaExistentes.length,
    // Fichas con ese RUT que ya existen fuera de esta organización: no se
    // importaron ni se tocaron. No se dice de quién son.
    ...(conflictos > 0
      ? {
          conflictos,
          aviso: `${conflictos} RUT no se pudieron importar porque ya están registrados en otra cuenta. Contacta a soporte si es un error.`,
        }
      : {}),
    errores: plan.errores,
    totalFilas: plan.totalFilas,
  });
}
