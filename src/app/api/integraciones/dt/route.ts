/**
 * OBRAPRO CHILE — API: Dirección del Trabajo export
 * POST /api/integraciones/dt
 * Genera XML de apoyo para la carga manual en el Portal DT (contratos,
 * finiquitos y libro de asistencia). Formato de apoyo, no esquema oficial.
 *
 * ── Seguridad / integridad ─────────────────────────────────────────────────
 * - La organización sale del token verificado, nunca del body.
 * - El RUT y la razón social de la EMPRESA salen de su ficha en Firestore: el
 *   cliente ya no los envía (antes la pantalla caía a "11111111-1" cuando la
 *   empresa no tenía RUT y generaba un documento legal con un RUT inventado).
 * - Los datos del trabajador/contrato/finiquito se leen del servidor por id
 *   (con verificación de tenant), no se aceptan del body.
 * - Solo roles con acceso a nómina (el XML incluye RUT y remuneraciones).
 */

import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";
import {
  checkRateLimitAsync,
  rateLimitHeaders,
  EXPORT_RATE_LIMIT,
} from "@/lib/security/rateLimit";
import { getClientIP, rateLimitedResponse, badRequestResponse } from "@/lib/security/apiAuth";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { documentosLaboralesAdminRepository } from "@/lib/repositories/DocumentosLaboralesAdminRepository";
import { asistenciaAdminRepository, TOPE_LIBRO_ASISTENCIA } from "@/lib/repositories/AsistenciaAdminRepository";
import {
  xmlContratoOFiniquito,
  xmlLibroAsistencia,
  type EmpresaDT,
  type FilaAsistenciaDT,
} from "@/lib/domain/hr/dtXml";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { rutDeFicha } from "@/lib/rut";
import type { ContratoTrabajo } from "@/types/rrhh";

export const runtime = "nodejs";

type TsLike = { toDate: () => Date } | null | undefined;

/** `YYYY-MM-DD` en hora de Chile de un Timestamp de Firestore. */
function fechaChile(ts: TsLike): string | undefined {
  const d = ts?.toDate?.();
  return d ? fechaISOChile(d) : undefined;
}

/** `HH:MM` en hora de Chile, o vacío si no hay marcaje. */
function horaChile(ts: TsLike): string {
  const d = ts?.toDate?.();
  if (!d) return "";
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: "America/Santiago",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

function jornadaDeContrato(c: ContratoTrabajo): "completa" | "parcial" | "exenta" | undefined {
  if (c.jornadaTipo === "exenta") return "exenta";
  if (c.jornadaTipo === "parcial") return "parcial";
  if (c.jornadaTipo === "ordinaria") return "completa";
  return undefined; // contratos antiguos sin dato: no se inventa
}

function respuestaXml(xml: string, nombre: string, extra: Record<string, string> = {}) {
  return new NextResponse(xml, {
    status: 200,
    headers: {
      ...extra,
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombreArchivoSeguro(nombre, "exportacion_dt.xml")}"`,
      "Cache-Control": "no-store",
    },
  });
}

const soloAlfanumerico = (s: string) => s.replace(/[^0-9a-zA-Z]/g, "");

export async function POST(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const orgId = auth.sesion.organizationId;

  const acceso = await verificarModuloDelPlan(orgId, "rrhh");
  if (!acceso.ok) return NextResponse.json({ error: acceso.error }, { status: acceso.status });

  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`dt:${auth.sesion.uid}:${ip}`, EXPORT_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  let body: { tipo?: string; contratoId?: string; finiquitoId?: string; mes?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return badRequestResponse("Body JSON inválido.");
  }

  if (!body.tipo || !["contrato", "finiquito", "libro_asistencia"].includes(body.tipo)) {
    return badRequestResponse('tipo debe ser "contrato", "finiquito" o "libro_asistencia".');
  }

  try {
    // Empresa: siempre desde su ficha. Sin RUT no se genera (un RUT inventado
    // en un documento legal es peor que no tener documento).
    const org = await liquidacionAdminRepository.getOrganizacionCompleta(orgId);
    const rutEmpresa = (org?.rut ?? "").trim();
    if (!org || !rutEmpresa) {
      return NextResponse.json(
        { error: "Tu empresa no tiene RUT registrado. Complétalo en Mi Empresa → Perfil antes de exportar a la DT." },
        { status: 422 },
      );
    }
    const empresa: EmpresaDT = {
      rut: rutEmpresa,
      razonSocial: (org.razonSocial ?? org.nombre ?? "").trim() || "Empresa",
    };
    const hoy = fechaISOChile();
    const cabecerasRL = rateLimitHeaders(rl);

    // ── Libro de asistencia ────────────────────────────────────────────────
    if (body.tipo === "libro_asistencia") {
      const mes = body.mes ?? "";
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return badRequestResponse('mes debe tener formato "AAAA-MM".');

      const resumenes = await asistenciaAdminRepository.listResumenesPorMes(orgId, mes);
      if (resumenes.length >= TOPE_LIBRO_ASISTENCIA) {
        return NextResponse.json(
          { error: `El mes ${mes} supera ${TOPE_LIBRO_ASISTENCIA} jornadas y el libro quedaría incompleto. Contacta a soporte.` },
          { status: 413 },
        );
      }
      const ids = [...new Set(resumenes.map((r) => r.trabajadorId))];
      const fichas = await Promise.all(ids.map((id) => liquidacionAdminRepository.getTrabajador(id, orgId)));
      const rutPorId = new Map(ids.map((id, i) => [id, rutDeFicha(fichas[i]?.rut, id)]));
      const filas: FilaAsistenciaDT[] = resumenes.map((r) => ({
        trabajadorId: r.trabajadorId,
        trabajadorRut: rutPorId.get(r.trabajadorId) ?? "",
        trabajadorNombre: r.trabajadorNombre,
        fecha: r.fecha,
        entrada: horaChile(r.entrada),
        salida: horaChile(r.salida),
        inicioColacion: horaChile(r.inicioColacion),
        finColacion: horaChile(r.finColacion),
        horasOrdinarias: r.horasOrdinarias,
        horasExtra: r.horasExtra,
        horasExtraAprobadas: r.horasExtraAprobadas,
        estadoJornada: r.estadoJornada,
        anomalias: Array.isArray(r.anomalias) ? r.anomalias : [],
      }));
      const hashContenido = createHash("sha256").update(JSON.stringify(filas)).digest("hex");
      const xml = xmlLibroAsistencia({ fechaGeneracion: hoy, empresa, mes, filas, hashContenido });
      return respuestaXml(xml, `DT_LibroAsistencia_${mes}.xml`, {
        ...cabecerasRL,
        "X-Libro-Jornadas": String(filas.length),
      });
    }

    // ── Contrato / finiquito ───────────────────────────────────────────────
    if (body.tipo === "contrato") {
      if (!body.contratoId) return badRequestResponse("contratoId requerido.");
      const contrato = await documentosLaboralesAdminRepository.getContrato(body.contratoId, orgId);
      if (!contrato) return NextResponse.json({ error: "Contrato no encontrado." }, { status: 404 });

      const xml = xmlContratoOFiniquito({
        tipo: "contrato",
        fechaGeneracion: hoy,
        empresa,
        trabajador: { rut: contrato.trabajadorRut, nombre: contrato.trabajadorNombre, cargo: contrato.cargo },
        contrato: {
          tipoContrato: contrato.tipoContrato,
          fechaInicio: fechaChile(contrato.fechaInicio) ?? "",
          fechaTermino: fechaChile(contrato.fechaTermino),
          sueldoBase: contrato.sueldoBase,
          jornada: jornadaDeContrato(contrato),
          horasSemanales: contrato.jornadaTipo === "exenta" ? undefined : contrato.jornadaHorasSemanales,
        },
      });
      return respuestaXml(xml, `DT_Contrato_${soloAlfanumerico(contrato.trabajadorRut)}.xml`, cabecerasRL);
    }

    if (!body.finiquitoId) return badRequestResponse("finiquitoId requerido.");
    const finiquito = await documentosLaboralesAdminRepository.getFiniquito(body.finiquitoId, orgId);
    if (!finiquito) return NextResponse.json({ error: "Finiquito no encontrado." }, { status: 404 });

    const trabajador = await liquidacionAdminRepository.getTrabajador(finiquito.trabajadorId, orgId);
    // El snapshot del finiquito prima sobre la ficha viva (documento legal inmutable).
    const rutTrab = finiquito.trabajadorRut ?? trabajador?.rut;
    const nombreTrab =
      finiquito.trabajadorNombre ?? (trabajador ? `${trabajador.nombres} ${trabajador.apellidos}`.trim() : undefined);
    if (!rutTrab || !nombreTrab) {
      return NextResponse.json({ error: "No se encontró el trabajador de este finiquito." }, { status: 404 });
    }
    const contratosTrab = await documentosLaboralesAdminRepository.listContratosPorTrabajador(orgId, finiquito.trabajadorId);
    const contratoRef = contratosTrab[0];

    const xml = xmlContratoOFiniquito({
      tipo: "finiquito",
      fechaGeneracion: hoy,
      empresa,
      trabajador: { rut: rutTrab, nombre: nombreTrab, cargo: contratoRef?.cargo ?? trabajador?.cargoId },
      contrato: {
        tipoContrato: contratoRef?.tipoContrato ?? trabajador?.tipoContrato,
        fechaInicio: finiquito.fechaIngresoSnapshot ?? fechaChile(trabajador?.fechaIngreso) ?? "",
        fechaTermino: fechaChile(finiquito.fechaTermino),
        sueldoBase: finiquito.sueldoBaseSnapshot ?? trabajador?.sueldoBase,
        jornada: contratoRef ? jornadaDeContrato(contratoRef) : undefined,
        horasSemanales:
          contratoRef && contratoRef.jornadaTipo !== "exenta" ? contratoRef.jornadaHorasSemanales : undefined,
      },
      finiquito: {
        causal: finiquito.causal,
        total: finiquito.total,
        indemnizacion: finiquito.indemnizacion,
        aviso: finiquito.aviso,
      },
    });
    return respuestaXml(xml, `DT_Finiquito_${soloAlfanumerico(rutTrab)}.xml`, cabecerasRL);
  } catch (error) {
    console.error("[api/integraciones/dt] Error:", error);
    return NextResponse.json({ error: "Error al generar documento DT." }, { status: 500 });
  }
}
