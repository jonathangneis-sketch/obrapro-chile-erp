import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { randomBytes } from "crypto";

export const runtime = "nodejs";

const LIMITE_DENUNCIA = { maxRequests: 5, windowMs: 60_000 };

const TIPOS_VALIDOS = ["acoso_laboral", "acoso_sexual", "violencia_trabajo"] as const;

function generarTokenSeguimiento(): string {
  const anio = new Date().getFullYear();
  // Criptográficamente aleatorio (mismo formato que el canal público): el
  // código es la única llave de consulta del denunciante, no debe ser adivinable.
  const azar = randomBytes(5).toString("hex").toUpperCase();
  return `KARIN-${anio}-${azar}`;
}

/**
 * ⚠ CORREGIDO: esta ruta escribía en `denuncias_ley_karin` con una forma de
 * datos propia (`{ denunciante, incidente: {...} }`, sin token de
 * seguimiento). El resto del sistema — el panel de RRHH
 * (`dashboard/rrhh/ley-karin`) y el seguimiento público por token
 * (`/denuncia-karin`) — lee de `denuncias_karin` con la forma `DenunciaKarin`.
 * Con la colección equivocada, una denuncia enviada desde el portal quedaba
 * invisible para RRHH: parecía funcionar pero nadie la veía. Ahora escribe en
 * la colección canónica, con el mismo contrato, y genera el mismo formato de
 * token (`KARIN-AAAA-XXXXX`) que usa el canal público — así el trabajador
 * puede consultar el estado sin volver a iniciar sesión.
 */
export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const limite = await checkRateLimit(`ley-karin-portal:${sesion.uid}`, LIMITE_DENUNCIA);
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiados envíos seguidos. Espera un minuto." }, { status: 429 });
  }

  try {
    const body = await request.json();
    const { tipo, anonima, denunciadoNombre, denunciadoCargo, descripcion } = body;

    if (!descripcion || !descripcion.trim()) {
      return NextResponse.json({ error: "Falta la descripción de los hechos." }, { status: 400 });
    }
    if (!tipo || !TIPOS_VALIDOS.includes(tipo)) {
      return NextResponse.json({ error: "Falta el tipo de denuncia." }, { status: 400 });
    }

    const esAnonima = anonima !== false;
    const db = adminDb();

    // Aunque sea anónima para RRHH, se guarda igual el trabajadorId internamente
    // NO — a propósito no se guarda: ver criterio de `denuncianteId` más abajo.
    let denuncianteExtra: Record<string, string> = {};
    if (!esAnonima) {
      const trabajadorSnap = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
      const td = trabajadorSnap.data();
      denuncianteExtra = {
        denuncianteNombre: `${td?.nombres ?? ""} ${td?.apellidos ?? ""}`.trim(),
        denuncianteRut: td?.rut ?? "",
        denuncianteEmail: td?.emailEmpresa ?? td?.emailPersonal ?? "",
      };
    }

    const tokenSeguimiento = generarTokenSeguimiento();

    const docRef = await db.collection("denuncias_karin").add({
      organizacionId: sesion.organizationId,
      organizationId: sesion.organizationId,
      tipo,
      anonima: esAnonima,
      tokenSeguimiento,
      estadoPublico: "recibida",
      // Opcional si es anónima — mismo criterio que el canal público.
      denuncianteId: esAnonima ? null : sesion.trabajadorId,
      ...denuncianteExtra,
      denunciadoNombre: (denunciadoNombre ?? "").trim(),
      denunciadoCargo: (denunciadoCargo ?? "").trim(),
      descripcion: descripcion.trim(),
      testigos: [],
      evidenciaUrls: [],
      estado: "ingresada",
      medidasResguardo: "",
      fechaDenuncia: FieldValue.serverTimestamp(),
      registradoPor: esAnonima ? "auto" : sesion.trabajadorId,
      canal: "portal_trabajador",
    });

    return NextResponse.json({ ok: true, id: docRef.id, tokenSeguimiento });
  } catch (error) {
    console.error("[api/portal/ley-karin POST] Error:", error);
    return NextResponse.json({ error: "No se pudo enviar la denuncia." }, { status: 500 });
  }
}
