/**
 * OBRAPRO CHILE — Resumen diario de asistencia (server-side, Admin SDK)
 *
 * Única implementación del recálculo de `resumen_jornada` para las rutas que
 * registran marcajes (`api/asistencia/marcar` y `api/portal/asistencia`).
 * Antes cada ruta tenía su propia copia con un umbral fijo de 8,4 h diarias;
 * ahora el umbral sale de la jornada del trabajador (`horasOrdinariasDelDia`)
 * y el cálculo de `resumirJornadaDia` (`@/lib/domain/hr/jornadaDiaria`).
 */
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { documentosLaboralesAdminRepository } from "@/lib/repositories/DocumentosLaboralesAdminRepository";
import { resolverContratoVigentePorPeriodo } from "@/lib/domain/hr/contratoVigente";
import {
  horasOrdinariasDelDia,
  resumirJornadaDia,
  type DatosJornadaTrabajador,
  type MarcajeParaResumen,
} from "@/lib/domain/hr/jornadaDiaria";

/**
 * Jornada del trabajador a una fecha: régimen y días de la ficha, y horas
 * semanales del contrato vigente en ese mes (si lo hay). Si la lectura del
 * contrato falla se sigue con la ficha: el resumen no puede quedar sin
 * calcular por un dato complementario.
 */
export async function datosJornadaTrabajador(
  organizationId: string,
  trabajadorId: string,
  trabajador: Record<string, unknown>,
  fechaISO: string,
): Promise<DatosJornadaTrabajador> {
  const datos: DatosJornadaTrabajador = {
    jornada: typeof trabajador.jornada === "string" ? trabajador.jornada : undefined,
    distribucionDias: typeof trabajador.distribucionDias === "number" ? trabajador.distribucionDias : undefined,
    distribucionJornada: typeof trabajador.distribucionJornada === "string" ? trabajador.distribucionJornada : undefined,
  };
  try {
    const contratos = await documentosLaboralesAdminRepository.listContratosPorTrabajador(organizationId, trabajadorId);
    const vigente = resolverContratoVigentePorPeriodo(
      contratos.map((c) => ({
        c,
        estadoContrato: c.estadoContrato,
        fechaInicioMs: c.fechaInicio?.toMillis?.() ?? 0,
        fechaTerminoMs: c.fechaTermino?.toMillis?.(),
      })),
      fechaISO.slice(0, 7),
    )?.c;
    if (vigente) {
      if (vigente.jornadaTipo) datos.jornada = vigente.jornadaTipo;
      if (vigente.jornadaHorasSemanales) datos.horasSemanalesPactadas = vigente.jornadaHorasSemanales;
      if (vigente.distribucionDias) datos.distribucionDias = vigente.distribucionDias;
      if (!datos.distribucionJornada && vigente.distribucionJornada) datos.distribucionJornada = vigente.distribucionJornada;
    }
  } catch (err) {
    console.error("[resumenJornada] No se pudo leer el contrato vigente:", err);
  }
  return datos;
}

/** Recalcula y guarda el resumen del día de un trabajador. */
export async function actualizarResumenJornada(params: {
  organizationId: string;
  proyectoId: string;
  trabajadorId: string;
  trabajadorNombre: string;
  fechaISO: string;
  jornada: DatosJornadaTrabajador;
}): Promise<void> {
  const { organizationId, proyectoId, trabajadorId, trabajadorNombre, fechaISO } = params;
  const db = adminDb();
  const orgPath = `organizaciones/${organizationId}`;
  const snap = await db
    .collection(`${orgPath}/marcajes_asistencia`)
    .where("trabajadorId", "==", trabajadorId)
    .where("fechaISO", "==", fechaISO)
    .where("estado", "==", "valido")
    .orderBy("timestamp", "asc")
    .get();
  const marcajes: MarcajeParaResumen[] = snap.docs.map((d) => {
    const m = d.data();
    return {
      tipo: String(m.tipo),
      timestamp: Number(m.timestamp),
      dentroGeocerca: m.dentroGeocerca ?? null,
      metodo: m.metodo,
    };
  });

  const horasDia = horasOrdinariasDelDia(params.jornada, fechaISO);
  const r = resumirJornadaDia(marcajes, horasDia);
  const id = `${trabajadorId}_${fechaISO}`;

  // merge: conserva la aprobación de horas extra (estadoHorasExtra /
  // horasExtraAprobadas) que RRHH haya registrado en la conciliación.
  await db.doc(`${orgPath}/resumen_jornada/${id}`).set(
    {
      id,
      organizationId,
      proyectoId,
      trabajadorId,
      trabajadorNombre,
      fecha: fechaISO,
      entrada: r.entrada,
      salida: r.salida,
      inicioColacion: r.inicioColacion,
      finColacion: r.finColacion,
      horasOrdinarias: r.horasOrdinarias,
      horasExtra: r.horasExtra,
      horasOrdinariasPactadasDia: horasDia,
      minutosAtraso: 0,
      minutosColacion: r.minutosColacion,
      estadoJornada: r.estadoJornada,
      anomalias: r.anomalias,
      _syncedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
}
