/**
 * OBRAPRO CHILE — API: Dirección del Trabajo export
 * POST /api/integraciones/dt
 * Genera XML para carga en Portal DT (contratos y finiquitos)
 * Basado en formato DT Chile - Ley 20.123 subcontratación
 */

import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimitAsync,
  rateLimitHeaders,
  EXPORT_RATE_LIMIT,
} from "@/lib/security/rateLimit";
import {
  sanitizeString,
  sanitizeRUT,
  sanitizeNumber,
} from "@/lib/security/sanitize";
import {
  getClientIP,
  rateLimitedResponse,
  badRequestResponse,
} from "@/lib/security/apiAuth";
import { verifyRequestAuth } from "@/lib/auth/apiAuth";
import { Trabajador as CoreTrabajador } from "@/types/rrhh";
import { JORNADA_SEMANAL_HORAS } from "@/lib/domain/hr/costoManoObra";

interface ContratoData {
  tipo: "contrato" | "finiquito";
  rutEmpresa: string;
  razonSocial: string;
  rutTrabajador: string;
  nombreTrabajador: string;
  cargo: string;
  sueldoBase: number;
  fechaInicio: string;
  fechaTermino?: string;
  tipoContrato: CoreTrabajador["tipoContrato"];
  causalTermino?: string; // para finiquito
  montoFiniquito?: number; // para finiquito
  diasPreviso?: number;
  montoIndemnizacion?: number;
  jornada: "completa" | "parcial";
  /**
   * Horas ordinarias semanales pactadas.
   *
   * ⚠ CORREGIDO (ago-2026): el tope estaba hardcodeado en 45, el máximo legal
   * derogado. La jornada ordinaria máxima es de 42 horas semanales desde el
   * 26-abr-2026 (Ley 21.561, tránsito 45 → 44 → 42 → 40). Un contrato exportado
   * al Portal DT con 45 horas declara una jornada superior a la legal.
   *
   * Se usa la constante canónica `JORNADA_SEMANAL_HORAS` en lugar de un número
   * mágico para que la próxima reducción (a 40 h) se aplique en un solo lugar.
   */
  horasSemanales?: number;
}

function generarXMLContrato(d: ContratoData): string {
  const fecha = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<DocumentoDT tipo="${d.tipo}" version="1.0" fechaGeneracion="${fecha}">
  <Empresa>
    <RUT>${sanitizeRUT(d.rutEmpresa)}</RUT>
    <RazonSocial>${sanitizeString(d.razonSocial, 100)}</RazonSocial>
  </Empresa>
  <Trabajador>
    <RUT>${sanitizeRUT(d.rutTrabajador)}</RUT>
    <Nombre>${sanitizeString(d.nombreTrabajador, 100)}</Nombre>
    <Cargo>${sanitizeString(d.cargo, 80)}</Cargo>
  </Trabajador>
  <Contrato>
    <TipoContrato>${d.tipoContrato === "por_faena" ? "obra_faena" : d.tipoContrato}</TipoContrato>
    <FechaInicio>${d.fechaInicio}</FechaInicio>
    ${d.fechaTermino ? `<FechaTermino>${d.fechaTermino}</FechaTermino>` : ""}
    <SueldoBase>${sanitizeNumber(d.sueldoBase, 0)}</SueldoBase>
    <Jornada>${d.jornada}</Jornada>
    ${d.horasSemanales ? `<HorasSemanales>${sanitizeNumber(d.horasSemanales, 1, JORNADA_SEMANAL_HORAS)}</HorasSemanales>` : ""}
  </Contrato>
  ${
    d.tipo === "finiquito"
      ? `
  <Finiquito>
    <CausalTermino>${sanitizeString(d.causalTermino ?? "Artículo 159 N°2 CT", 100)}</CausalTermino>
    <MontoFiniquito>${sanitizeNumber(d.montoFiniquito, 0)}</MontoFiniquito>
    ${d.diasPreviso ? `<DiasPreaviso>${sanitizeNumber(d.diasPreviso, 0, 30)}</DiasPreaviso>` : ""}
    ${d.montoIndemnizacion ? `<MontoIndemnizacion>${sanitizeNumber(d.montoIndemnizacion, 0)}</MontoIndemnizacion>` : ""}
  </Finiquito>`
      : ""
  }
  <!-- Generado por ObraPro Chile - Cumplimiento Ley 20.123 -->
</DocumentoDT>`;
}

export async function POST(req: NextRequest) {
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;
  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`dt:${ip}`, EXPORT_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Body JSON inválido.");
  }

  const b = body as Partial<ContratoData>;
  if (!b.rutEmpresa || !b.rutTrabajador)
    return badRequestResponse("RUT empresa y trabajador requeridos.");
  if (!b.tipo || !["contrato", "finiquito"].includes(b.tipo))
    return badRequestResponse('tipo debe ser "contrato" o "finiquito".');

  try {
    const xml = generarXMLContrato(b as ContratoData);
    const fname = `DT_${b.tipo}_${sanitizeRUT(b.rutTrabajador ?? "").replace(/[^0-9kK]/g, "")}_${new Date().toISOString().slice(0, 10)}.xml`;
    return new NextResponse(xml, {
      status: 200,
      headers: {
        ...rateLimitHeaders(rl),
        "Content-Type": "application/xml",
        "Content-Disposition": `attachment; filename="${fname}"`,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Error al generar documento DT." },
      { status: 500 },
    );
  }
}
