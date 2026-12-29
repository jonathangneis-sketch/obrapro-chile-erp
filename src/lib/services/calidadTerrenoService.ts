/**
 * Hormigones y protocolos de calidad: valida con el dominio, completa los datos
 * de auditoría (empresa y usuario de la sesión) y delega en el repositorio.
 * Las escrituras no se esperan (ver CalidadTerrenoRepository).
 */
import { ErrorCalidad } from "@/lib/domain/calidad/comun";
import {
  datosHormigonado,
  datosProbeta,
  validarHormigonado,
  validarProbeta,
  type FormHormigonado,
  type FormProbeta,
  type Hormigonado,
} from "@/lib/domain/calidad/hormigones";
import {
  datosProtocolo,
  estadoProtocolo,
  motivoNoAprobable,
  validarProtocolo,
  type FormProtocolo,
  type Protocolo,
} from "@/lib/domain/calidad/protocolos";
import {
  calidadTerrenoRepository as repo,
  type ColeccionCalidad,
  type EscrituraCalidad,
} from "@/lib/repositories/CalidadTerrenoRepository";
import { fechaISOLocal } from "@/lib/utils/fechaChile";

/** Todo sale de la sesión y de la obra abierta, nunca del formulario. */
export interface ContextoCalidad {
  proyectoId: string;
  organizationId: string;
  uid: string;
  /** true si la obra tiene partidas cargadas: entonces elegir una es obligatorio. */
  exigePartida: boolean;
}

function exigir(errores: Partial<Record<string, string>>): void {
  const primero = Object.values(errores).find(Boolean);
  if (primero) throw new ErrorCalidad(primero);
}

function auditoria(ctx: ContextoCalidad) {
  if (!ctx.organizationId || !ctx.uid || !ctx.proyectoId)
    throw new ErrorCalidad("Tu sesión aún no está lista. Espera un momento e inténtalo de nuevo.");
  const ahora = new Date().toISOString();
  return {
    proyectoId: ctx.proyectoId,
    organizationId: ctx.organizationId,
    creadoPor: ctx.uid,
    creadoEn: ahora,
    actualizadoEn: ahora,
  };
}

function exigirEditable(p: Protocolo): void {
  if (estadoProtocolo(p) === "Aprobado") throw new ErrorCalidad("El protocolo está aprobado y no se puede modificar.");
}

export const calidadTerrenoService = {
  suscribir: repo.suscribir,

  guardarHormigonado(ctx: ContextoCalidad, form: FormHormigonado, actual?: Hormigonado): EscrituraCalidad {
    exigir(validarHormigonado(form, { hoy: fechaISOLocal(), exigePartida: ctx.exigePartida }));
    const datos = datosHormigonado(form);
    return actual
      ? repo.actualizar(ctx.proyectoId, "hormigonados", actual.id, { ...datos })
      : repo.crear(ctx.proyectoId, "hormigonados", { ...datos, ...auditoria(ctx) });
  },

  guardarProbeta(ctx: ContextoCalidad, h: Hormigonado, form: FormProbeta, probetaId?: string): EscrituraCalidad {
    const codigosUsados = Object.values(h.probetas ?? {}).filter((p) => p.id !== probetaId).map((p) => p.codigo);
    exigir(validarProbeta(form, { hoy: fechaISOLocal(), fechaToma: h.fecha, codigosUsados }));
    const id = probetaId ?? crypto.randomUUID();
    return repo.actualizar(ctx.proyectoId, "hormigonados", h.id, { [`probetas.${id}`]: datosProbeta(id, form) });
  },

  /** Quita una probeta mal creada; con resultado o no conformidad es evidencia y se corrige. */
  quitarProbeta(ctx: ContextoCalidad, h: Hormigonado, probetaId: string): EscrituraCalidad {
    if (h.probetas?.[probetaId]?.resistenciaObtenida != null || h.noConformidades?.[probetaId])
      throw new ErrorCalidad("Esta probeta ya tiene resultado: corrígela en vez de quitarla.");
    return repo.actualizar(ctx.proyectoId, "hormigonados", h.id, { [`probetas.${probetaId}`]: undefined });
  },

  guardarProtocolo(ctx: ContextoCalidad, form: FormProtocolo, actual?: Protocolo): EscrituraCalidad {
    if (actual) exigirEditable(actual);
    exigir(validarProtocolo(form, { hoy: fechaISOLocal(), exigePartida: ctx.exigePartida }));
    const datos = datosProtocolo(form);
    return actual
      ? repo.actualizar(ctx.proyectoId, "protocolos_calidad", actual.id, {
          ...datos,
          // Un cambio que llega tarde (sin señal) no queda bajo una aprobación ajena.
          aprobadoPor: undefined,
          aprobadoPorNombre: undefined,
          aprobadoEn: undefined,
        })
      : repo.crear(ctx.proyectoId, "protocolos_calidad", { ...datos, ...auditoria(ctx) });
  },

  /** Guarda lo escrito y aprueba en la MISMA escritura: queda quién y cuándo. */
  aprobarProtocolo(ctx: ContextoCalidad, form: FormProtocolo, nombre: string, actual?: Protocolo): EscrituraCalidad {
    if (actual) exigirEditable(actual);
    exigir(validarProtocolo(form, { hoy: fechaISOLocal(), exigePartida: ctx.exigePartida }));
    const motivo = motivoNoAprobable(form.puntos);
    if (motivo) throw new ErrorCalidad(motivo);
    const base = auditoria(ctx);
    const datos = {
      ...datosProtocolo(form),
      aprobadoPor: ctx.uid,
      aprobadoPorNombre: nombre.trim() || undefined,
      aprobadoEn: base.creadoEn,
    };
    return actual
      ? repo.actualizar(ctx.proyectoId, "protocolos_calidad", actual.id, datos)
      : repo.crear(ctx.proyectoId, "protocolos_calidad", { ...datos, ...base });
  },

  /** Deja en la probeta o el punto el número de la NC creada, para no repetirla. */
  vincularNC(proyectoId: string, coleccion: ColeccionCalidad, registroId: string, itemId: string, numero: string): EscrituraCalidad {
    return repo.actualizar(proyectoId, coleccion, registroId, { [`noConformidades.${itemId}`]: numero });
  },
};
