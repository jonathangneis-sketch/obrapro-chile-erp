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
import { esDatoDelDiaExacto, fechaCorteDelPeriodo } from "@/lib/domain/hr/fechaIndicadorPeriodo";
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

    // El período se valida ANTES de mirar la UF y de cualquier aviso: así nadie
    // puede disparar alertas críticas enviando un período inventado («2099-12»).
    // Un período posterior al mes actual todavía no se puede declarar.
    if (periodo > fechaISOChile().slice(0, 7)) {
      return NextResponse.json(
        { error: "El período no puede ser posterior al mes actual." },
        { status: 400 },
      );
    }

    // UF del PERÍODO que se está declarando (no la de hoy) — Admin SDK,
    // mismo motivo que el comentario de abajo: acá no hay sesión de
    // navegador para que el SDK cliente pase `isAuth()`.
    const { uf: valorUF, fechaDato: fechaUf } =
      await indicadoresEconomicosAdminService.getDelPeriodo(periodo);
    // La fecha que el lector buscó: el último día del período (ver getDelPeriodo).
    const fechaCorte = fechaCorteDelPeriodo(periodo);

    // FALLA CERRADO y EXACTO: el archivo de Previred es un trámite legal y los
    // topes en UF → pesos dependen de esta UF. Solo se genera si hay un
    // documento de UF de la fecha EXACTA del cierre del período (oficial o
    // anticipado: el cron guarda la UF por adelantado). Sin tolerancia de días
    // (a diferencia de `esDatoDesactualizado`, que usan las pantallas de nómina):
    // con una UF más vieja no se genera, se pide reintentar y se avisa.
    if (!esDatoDelDiaExacto(fechaCorte, fechaUf) || !(valorUF > 0)) {
      await avisarFalla({
        origen: "previred",
        titulo: "Previred no se generó: la UF del período no está al día",
        detalle: [
          `Organización ${orgId}, período ${periodo}.`,
          `Se necesitaba la UF del ${fechaCorte} y el dato más reciente es del ${fechaUf ?? "una fecha desconocida"}. Revisa el cron de indicadores (/api/cron/indicadores-chile) y la fuente mindicador.cl.`,
        ],
        gravedad: "critica",
        fuente: "https://mindicador.cl",
        claveExtra: `${orgId}:uf:${periodo}`,
      });
      return NextResponse.json(
        {
          error:
            "No se generó el archivo: la UF del cierre no está cargada. Falta actualizar la UF antes de generar Previred; no basta con reintentar.",
          codigo: "UF_NO_ACTUALIZADA",
          fechaDato: fechaUf,
        },
        { status: 409 },
      );
    }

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

    // Un archivo con filas por completar no se presenta como listo: lo dice el
    // nombre y, a la pantalla (que pide JSON), qué le falta a cada trabajador.
    const incompletos = resultado.incompletos ?? [];
    const nombreArchivo = `previred_105_${periodo.replace("-", "")}${incompletos.length > 0 ? "_INCOMPLETO" : ""}.txt`;
    if (req.headers.get("accept")?.includes("application/json")) {
      return NextResponse.json({
        csv: resultado.csv,
        nombreArchivo,
        total: resultado.totalCotizacionesPrevisionales,
        advertencias: resultado.advertencias ?? [],
        incompletos,
      });
    }
    return new NextResponse(resultado.csv, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
      },
    });
  } catch (error) {
    return respuestaErrorInterno("api/integraciones/previred/generate", error, "No se pudo generar el archivo de Previred.");
  }
}
