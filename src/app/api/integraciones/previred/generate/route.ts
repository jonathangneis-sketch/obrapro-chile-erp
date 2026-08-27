import { NextRequest, NextResponse } from "next/server";
import { PreviredService } from "@/lib/services/PreviredService";
import { nominaAdminRepository } from "@/lib/repositories/NominaAdminRepository";
import { adminAuth } from "@/lib/firebaseAdmin";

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

    // La fuente de datos se inyecta con Admin SDK: acá no hay sesión de
    // navegador, y los repositorios del SDK cliente salían sin autenticar
    // (PERMISSION_DENIED disfrazado de 500 genérico). Ver NominaAdminRepository.
    const csvData = await PreviredService.generarArchivoCSV(
      orgId,
      periodo,
      nominaAdminRepository,
    );

    return new NextResponse(csvData, {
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
