import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { REGLAS_AUSENCIA, TIPOS_LICENCIA, type TipoAusencia } from "@/lib/domain/hr/ausencias";
import { claveDia } from "@/lib/portal/fechas";

export const runtime = "nodejs";

/**
 * GET /api/portal/ausencias
 *
 * Licencias médicas y permisos del trabajador de la sesión, leídos de
 * `rrhh_ausencias` (la misma colección que administra RRHH en el panel). Las
 * etiquetas salen de `REGLAS_AUSENCIA` y `TIPOS_LICENCIA`, para que el
 * trabajador lea exactamente lo mismo que ve su empresa.
 *
 * ── Seguridad ────────────────────────────────────────────────────────────────
 * Es dato de salud. `organizationId` y `trabajadorId` salen de la sesión del
 * portal, nunca de la URL: un trabajador solo puede ver lo suyo. Las
 * `observaciones` de RRHH no se envían (pueden traer detalle clínico o notas
 * internas) y las ausencias anuladas tampoco: no cuentan para él.
 */

/** Respuesta JSON que nunca se guarda en caché. */
function responder(cuerpo: unknown, status = 200) {
  return NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

/** Día calendario `yyyy-mm-dd`: un texto que ya empieza así se respeta; el resto se lleva a hora de Chile. */
function diaCalendario(valor: unknown): string | null {
  if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}/.test(valor.trim())) return valor.trim().slice(0, 10);
  return claveDia(valor);
}

/** «permiso_con_goce» → «Permiso con goce», para tipos que no estén en el catálogo. */
function legible(clave: string): string {
  const t = clave.replace(/_/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Ausencia";
}

interface AusenciaDTO {
  id: string;
  tipo: string;
  /** «Licencia médica», «Fallecimiento de padre o madre»… */
  etiqueta: string;
  categoria: "licencia" | "permiso";
  baseLegal: string | null;
  /** Quién paga: `subsidio` (entidad de salud), `pagado` (empleador) o `descuento` (sin goce). */
  efecto: "subsidio" | "pagado" | "descuento" | null;
  fechaInicio: string | null;
  fechaFin: string | null;
  dias: number | null;
  computo: "corridos" | "habiles" | null;
  folioLicencia: string | null;
  tipoLicencia: string | null;
  tipoLicenciaEtiqueta: string | null;
}

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return responder({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const snap = await adminDb()
      .collection("rrhh_ausencias")
      .where("organizationId", "==", sesion.organizationId)
      .where("trabajadorId", "==", sesion.trabajadorId)
      .get();

    const ausencias: AusenciaDTO[] = snap.docs
      .filter((d) => d.data().estado !== "anulada")
      .map((d) => {
        const data = d.data();
        const tipo = typeof data.tipo === "string" ? data.tipo : "";
        const regla = (REGLAS_AUSENCIA as Record<string, (typeof REGLAS_AUSENCIA)[TipoAusencia] | undefined>)[tipo];
        const dias = Number(data.dias);
        const tipoLicencia = data.tipoLicencia != null && data.tipoLicencia !== "" ? String(data.tipoLicencia) : null;
        const folio = typeof data.folioLicencia === "string" ? data.folioLicencia.trim() : data.folioLicencia != null ? String(data.folioLicencia) : "";
        return {
          id: d.id,
          tipo,
          etiqueta: regla?.etiqueta ?? legible(tipo),
          categoria: tipo === "licencia_medica" ? "licencia" : "permiso",
          baseLegal: regla?.baseLegal ?? null,
          efecto: regla?.efecto ?? null,
          fechaInicio: diaCalendario(data.fechaInicio),
          fechaFin: diaCalendario(data.fechaFin),
          dias: Number.isFinite(dias) ? dias : null,
          computo: regla?.computo ?? (tipo === "licencia_medica" ? "corridos" : null),
          folioLicencia: folio || null,
          tipoLicencia,
          tipoLicenciaEtiqueta: tipoLicencia ? (TIPOS_LICENCIA[tipoLicencia] ?? null) : null,
        } satisfies AusenciaDTO;
      })
      // Más recientes primero; las que no tienen fecha de inicio, al final.
      .sort((a, b) => (b.fechaInicio ?? "").localeCompare(a.fechaInicio ?? ""));

    return responder({ ok: true, ausencias, hoy: claveDia(new Date()) });
  } catch (error) {
    console.error("[api/portal/ausencias GET] Error:", error);
    return responder({ error: "No pudimos cargar tus licencias y permisos." }, 500);
  }
}
