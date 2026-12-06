/**
 * POST /api/integraciones/lre/generate
 *
 * Genera el Libro de Remuneraciones Electrónico (LRE) en formato CSV para
 * subir a Mi DT dentro de los 15 días hábiles del mes siguiente al pago (art. 62 CT).
 *
 * Referencia legal: dt.gob.cl/portal/1626/w3-article-119843.html
 *
 * ── Seguridad ─────────────────────────────────────────────────────────────
 * - orgId extraído del JWT (Admin SDK) — nunca del body del cliente.
 * - rate-limited por uid.
 * - El archivo contiene datos sensibles de remuneración; se entrega como
 *   texto/csv con Content-Disposition attachment, sin cache.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { generarLRE } from "@/lib/services/lreService";
import { ExportService } from "@/lib/services/ExportService";
import { codificarLatin1 } from "@/lib/domain/hr/lreArchivo";
import { periodoARangoMs, resolverContratoVigentePorPeriodo } from "@/lib/domain/hr/contratoVigente";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import type { ContratoTrabajo, Finiquito, Trabajador } from "@/types/rrhh";
import { respuestaErrorInterno } from "@/lib/api/respuestaError";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";

export const runtime = "nodejs";

const LIQUIDACIONES = "liquidaciones_sueldo";
const TRABAJADORES = "trabajadores";
const TOPE_NOMINA = 500;

export async function POST(req: NextRequest) {
  // ── Auth ──────────────────────────────────────────────────────────────────
  // Token verificado (con revocación) + rol con acceso a nómina + módulo
  // contratado. Antes solo se validaba el token: cualquier rol de la
  // organización podía descargar el libro de remuneraciones completo.
  const auth = await verificarSesionStaff(req, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const orgId = auth.sesion.organizationId;
  const acceso = await verificarModuloDelPlan(orgId, "rrhh");
  if (!acceso.ok) {
    return NextResponse.json({ error: acceso.error }, { status: acceso.status });
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  let periodo: string;
  try {
    const body = await req.json();
    periodo = body?.periodo;
  } catch {
    return NextResponse.json({ error: "Body JSON inválido" }, { status: 400 });
  }

  if (!periodo || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) {
    return NextResponse.json(
      { error: 'El campo "periodo" es obligatorio y debe tener formato YYYY-MM.' },
      { status: 400 },
    );
  }

  // ── Datos ─────────────────────────────────────────────────────────────────
  try {
    const [liqSnap, trSnap] = await Promise.all([
      adminDb()
        .collection(LIQUIDACIONES)
        .where("organizationId", "==", orgId)
        .where("periodo", "==", periodo)
        .limit(TOPE_NOMINA)
        .get(),
      adminDb()
        .collection(TRABAJADORES)
        .where("organizationId", "==", orgId)
        .get(),
    ]);

    // Un libro de remuneraciones truncado en silencio es peor que un error:
    // se llegó al tope de lectura, así que el archivo podría quedar incompleto.
    if (liqSnap.size >= TOPE_NOMINA) {
      return NextResponse.json(
        {
          error:
            `El período ${periodo} tiene ${TOPE_NOMINA} o más liquidaciones y el archivo podría quedar incompleto. ` +
            "Contacta a soporte para generarlo por tramos.",
        },
        { status: 413 },
      );
    }

    const liquidaciones = liqSnap.docs.map((d) => d.data() as LiquidacionSueldo);
    const trabajadoresMap = new Map<string, Trabajador>(
      trSnap.docs.map((d) => [d.id, { ...(d.data() as Trabajador), id: d.id }]),
    );

    // Perfil de la organización (para metadatos; falla silenciosamente)
    let orgPerfil = { rut: "", razonSocial: "" };
    try {
      const orgSnap = await adminDb().collection("organizaciones").doc(orgId).get();
      if (orgSnap.exists) {
        const d = orgSnap.data() ?? {};
        orgPerfil = {
          rut: (d.rut as string) ?? "",
          razonSocial: (d.razonSocial as string) ?? (d.nombre as string) ?? "",
        };
      }
    } catch {
      // Continúa sin datos de la organización — el archivo es válido igual
    }

    // Valida (sin emitidas no hay libro) y entrega los totales del resumen.
    const resultado = generarLRE(periodo, liquidaciones, trabajadoresMap, orgPerfil);

    // El archivo se arma con los códigos de concepto del instructivo de carga
    // de la DT (`lreArchivo`: 1101 RUT, 2101 sueldo, 2106 gratificación,
    // 3141 AFP…), no con los encabezados propios de `generarLRE`, que la DT
    // no reconoce. Ver en `lreArchivo.ts` qué quedó verificado y qué no.
    const emitidas = liquidaciones.filter((l) => l.estado !== "borrador");
    const rango = periodoARangoMs(periodo);
    const [contratosSnap, finiquitosSnap, proyectosSnap] = await Promise.all([
      adminDb().collection("contratos_trabajo").where("organizationId", "==", orgId).get(),
      adminDb().collection("finiquitos").where("organizationId", "==", orgId).get(),
      adminDb().collection("proyectos").where("organizationId", "==", orgId).get(),
    ]);
    const contratosPorTrabajador = new Map<string, ContratoTrabajo[]>();
    for (const d of contratosSnap.docs) {
      const c = { ...(d.data() as ContratoTrabajo), id: d.id };
      const lista = contratosPorTrabajador.get(c.trabajadorId) ?? [];
      lista.push(c);
      contratosPorTrabajador.set(c.trabajadorId, lista);
    }
    const contratosDelPeriodo: Record<string, Pick<ContratoTrabajo, "fechaInicio" | "fechaTermino">> = {};
    for (const liq of emitidas) {
      const c = resolverContratoVigentePorPeriodo(
        (contratosPorTrabajador.get(liq.trabajadorId) ?? []).map((x) => ({
          ...x,
          fechaInicioMs: x.fechaInicio?.toMillis?.() ?? 0,
          fechaTerminoMs: x.fechaTermino?.toMillis?.(),
        })),
        periodo,
      );
      if (c) contratosDelPeriodo[liq.trabajadorId] = { fechaInicio: c.fechaInicio, fechaTermino: c.fechaTermino };
    }
    // Solo los finiquitos con término dentro del período declaran causal.
    const finiquitosDelPeriodo: Record<string, Pick<Finiquito, "causal" | "fechaTermino">> = {};
    for (const d of finiquitosSnap.docs) {
      const f = d.data() as Finiquito;
      const ms = f.fechaTermino?.toMillis?.();
      if (rango && ms !== undefined && ms >= rango.desde && ms <= rango.hasta) {
        finiquitosDelPeriodo[f.trabajadorId] = { causal: f.causal, fechaTermino: f.fechaTermino };
      }
    }
    const rutObraPorProyecto: Record<string, string> = {};
    for (const d of proyectosSnap.docs) {
      const rutObra = (d.data() as { rutObra?: string }).rutObra;
      if (rutObra) rutObraPorProyecto[d.id] = rutObra;
    }

    const csv = ExportService.generateLREFile(emitidas, orgPerfil.rut, {
      contratosPorTrabajador: contratosDelPeriodo,
      finiquitosPorTrabajador: finiquitosDelPeriodo,
      rutObraPorProyecto,
    });
    const rutEmpresa = orgPerfil.rut.replace(/\./g, "").split("-")[0].replace(/[^0-9]/g, "");
    const filename = `${ExportService.nombreArchivoLRE(rutEmpresa || "empresa", periodo)}.csv`;

    // El instructivo de carga pide ANSI (Latin-1).
    return new NextResponse(Buffer.from(codificarLatin1(csv)), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=iso-8859-1",
        "Content-Disposition": `attachment; filename="${nombreArchivoSeguro(filename, "LRE.csv")}"`,
        "X-LRE-Trabajadores": String(resultado.cantidadTrabajadores),
        "X-LRE-TotalHaberes": String(resultado.totalHaberesBrutos),
        "X-LRE-TotalLiquido": String(resultado.totalLiquido),
        "X-LRE-Omitidos": String(resultado.omitidosPorBorrador),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return respuestaErrorInterno("api/integraciones/lre/generate", error, "No se pudo generar el Libro de Remuneraciones Electrónico.");
  }
}
