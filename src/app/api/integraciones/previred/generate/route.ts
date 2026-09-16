import { NextRequest, NextResponse } from "next/server";
import { PreviredService } from "@/lib/services/PreviredService";
import { nominaAdminRepository } from "@/lib/repositories/NominaAdminRepository";
import { financeAdminRepository } from "@/lib/repositories/FinanzasAdminRepository";
import { fechaVencimientoPrevired } from "@/lib/domain/hr/obligacionPrevisional";
import { adminAuth } from "@/lib/firebaseAdmin";
import { indicadoresEconomicosAdminService } from "@/lib/services/indicadoresEconomicosAdminService";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const idToken = authHeader.split("Bearer ")[1];
    const decodedToken = await adminAuth().verifyIdToken(idToken);

    const body = await req.json();
    const { periodo } = body;

    if (!periodo) {
      return NextResponse.json(
        { error: "periodo es requerido" },
        { status: 400 },
      );
    }

    // SEGURIDAD: el orgId NUNCA se toma del body (el cliente podía pedir el
    // archivo Previred de CUALQUIER organización pasando su id — fuga de
    // datos de nómina cross-tenant, corregido 2026-07-17). Se usa
    // exclusivamente el organizationId verificado en el JWT del Admin SDK.
    const orgId = decodedToken.organizationId as string | undefined;
    if (!orgId) {
      return NextResponse.json(
        { error: "Tu cuenta no tiene una organización activa. Vuelve a iniciar sesión." },
        { status: 403 },
      );
    }

    // UF del PERÍODO que se está declarando (no la de hoy) — Admin SDK,
    // mismo motivo que el comentario de abajo: acá no hay sesión de
    // navegador para que el SDK cliente pase `isAuth()`.
    const { uf: valorUF } = await indicadoresEconomicosAdminService.getDelPeriodo(periodo);

    // La fuente de datos se inyecta con Admin SDK: acá no hay sesión de
    // navegador, y los repositorios del SDK cliente salían sin autenticar
    // (PERMISSION_DENIED disfrazado de 500 genérico). Ver NominaAdminRepository.
    const resultado = await PreviredService.generarArchivoCSV(
      orgId,
      periodo,
      nominaAdminRepository,
      valorUF,
    );

    // Puente nómina → finanzas (Fase 4): el archivo que se acaba de generar
    // declara una obligación real con Previred. Antes esto no quedaba
    // registrado en ningún lado — se descargaba el archivo y listo. Se
    // registra en segundo plano: si esta escritura falla, el archivo (el
    // trámite legal, que es lo urgente) igual se entrega, y el error queda
    // en el log del servidor en vez de bloquear la descarga.
    try {
      await financeAdminRepository.registrarObligacionPrevisional({
        organizationId: orgId,
        periodo,
        monto: resultado.totalCotizacionesPrevisionales,
        cantidadTrabajadores: resultado.cantidadTrabajadores,
        fechaEmision: new Date().toISOString().slice(0, 10),
        fechaVencimiento: fechaVencimientoPrevired(periodo),
      });
    } catch (errorFinanzas) {
      console.error(
        "[api/integraciones/previred/generate] No se pudo registrar la obligación en Finanzas:",
        errorFinanzas,
      );
    }

    return new NextResponse(resultado.csv, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="previred_105_${periodo.replace("-", "")}.txt"`,
      },
    });
  } catch (error) {
    console.error("Error generating Previred CSV:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error interno del servidor" },
      { status: 500 },
    );
  }
}
