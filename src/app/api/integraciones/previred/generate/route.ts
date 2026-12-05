import { avisarFalla } from "@/lib/services/avisoFallos";
import { parametrosParaLiquidacion, type ParametrosLiquidacionVivos } from "@/lib/domain/hr/parametrosPrevired";
import { leerVersionesPrevired } from "@/lib/services/parametrosLegalesAdminService";
import { NextRequest, NextResponse } from "next/server";
import { PreviredService } from "@/lib/services/PreviredService";
import { nominaAdminRepository } from "@/lib/repositories/NominaAdminRepository";
import { financeAdminRepository } from "@/lib/repositories/FinanzasAdminRepository";
import { fechaVencimientoPrevired } from "@/lib/domain/hr/obligacionPrevisional";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { indicadoresEconomicosAdminService } from "@/lib/services/indicadoresEconomicosAdminService";
import { respuestaErrorInterno } from "@/lib/api/respuestaError";

export async function POST(req: NextRequest) {
  try {
    // Mismo control que el resto de las rutas de nómina: token verificado
    // (con revocación), rol con acceso a nómina y módulo contratado. Antes solo
    // se verificaba el token: cualquier rol de la organización (p. ej. un
    // capataz) podía bajar el archivo con RUT y cotizaciones de toda la nómina.
    const auth = await verificarSesionStaff(req, ROLES_NOMINA);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    // SEGURIDAD: el orgId NUNCA se toma del body (fuga cross-tenant corregida
    // 2026-07-17); sale exclusivamente de la sesión verificada.
    const orgId = auth.sesion.organizationId;

    const acceso = await verificarModuloDelPlan(orgId, "rrhh");
    if (!acceso.ok) {
      return NextResponse.json({ error: acceso.error }, { status: acceso.status });
    }

    let periodo: unknown;
    try {
      ({ periodo } = (await req.json()) as { periodo?: unknown });
    } catch {
      return NextResponse.json({ error: "Cuerpo de la solicitud inválido." }, { status: 400 });
    }
    if (typeof periodo !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) {
      return NextResponse.json(
        { error: 'periodo es requerido con formato "AAAA-MM".' },
        { status: 400 },
      );
    }

    // UF del PERÍODO que se está declarando (no la de hoy) — Admin SDK,
    // mismo motivo que el comentario de abajo: acá no hay sesión de
    // navegador para que el SDK cliente pase `isAuth()`.
    const { uf: valorUF } = await indicadoresEconomicosAdminService.getDelPeriodo(periodo);

    // La fuente de datos se inyecta con Admin SDK: acá no hay sesión de
    // navegador, y los repositorios del SDK cliente salían sin autenticar
    // (PERMISSION_DENIED disfrazado de 500 genérico). Ver NominaAdminRepository.
    // Topes vivos del período: los MISMOS que usó la liquidación (D07-02).
    // Sin versión utilizable, el servicio cae a las constantes del código.
    let topesVivos: ParametrosLiquidacionVivos | null = null;
    try {
      topesVivos = parametrosParaLiquidacion(periodo, await leerVersionesPrevired());
    } catch (errorTopes) {
      console.error("[api/integraciones/previred/generate] No se pudieron leer los topes vivos:", errorTopes);
    }
    const resultado = await PreviredService.generarArchivoCSV(
      orgId,
      periodo,
      nominaAdminRepository,
      valorUF,
      topesVivos,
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
        fechaEmision: fechaISOChile(),
        fechaVencimiento: fechaVencimientoPrevired(periodo),
      });
    } catch (errorFinanzas) {
      console.error(
        "[api/integraciones/previred/generate] No se pudo registrar la obligación en Finanzas:",
        errorFinanzas,
      );
      // El archivo se entrega igual, pero la obligación con Previred no quedó en
      // Finanzas: sin aviso, el vencimiento del pago no aparecería en el flujo.
      await avisarFalla({
        origen: "previred",
        titulo: "Previred generado, pero la obligación no quedó registrada en Finanzas",
        detalle: [
          `Organización ${orgId}, período ${periodo}.`,
          errorFinanzas instanceof Error ? errorFinanzas.message : "Error desconocido.",
          "El archivo sí se entregó. Registra la obligación a mano o vuelve a generar el archivo.",
        ],
        gravedad: "aviso",
      });
    }

    return new NextResponse(resultado.csv, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="previred_105_${periodo.replace("-", "")}.txt"`,
      },
    });
  } catch (error) {
    return respuestaErrorInterno("api/integraciones/previred/generate", error, "No se pudo generar el archivo de Previred.");
  }
}
