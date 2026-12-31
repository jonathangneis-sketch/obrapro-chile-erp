/**
 * Ruta PÚBLICA del QR de firma (sin cuenta).
 *
 * GET  /api/firma/[token]: lo que la persona va a leer. Nunca la lista de la cuadrilla.
 * POST /api/firma/[token]: firma { rut, nombre?, empresa?, correo?, leyo, acepta, trazo }
 *                          o negativa { rut, nombre?, negativa: true, motivo? }
 *                          o «no fui yo» { rut, desconoce: true }.
 */
import { NextResponse } from "next/server";
import { textoConsentimiento } from "@/lib/domain/prevencion/firma/reglas";
import { firmar, leerSesionPorToken } from "@/lib/services/prevencion/firmaSesionService";
import { conTopePublico, leerJson } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return conTopePublico(req, "firma-leer", 100, async () => {
    const s = await leerSesionPorToken((await params).token);
    return NextResponse.json({
      tipo: s.tipo, titulo: s.titulo, contenido: s.contenido, relator: s.relator, lugar: s.lugar, fecha: s.fecha,
      duracionMin: s.duracionMin, obra: s.proyectoNombre, venceEn: s.venceEn,
      documento: s.documento ? { nombre: s.documento.nombre } : null,
      epp: s.epp.map((e) => ({ nombre: e.nombre, unidad: e.unidad, cantidad: e.cantidadPorPersona })),
      consentimiento: textoConsentimiento(s.tipo),
    }, { headers: { "Cache-Control": "no-store" } });
  });
}

export function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return conTopePublico(req, "firma-enviar", 60, async (ip) => {
    const r = await firmar((await params).token, await leerJson(req), { ip, dispositivo: req.headers.get("user-agent") });
    return NextResponse.json({ clase: r.clase, nombre: r.nombre, en: r.en, fueraDeCuadrilla: r.fueraDeCuadrilla }, { status: 201 });
  });
}
