/**
 * OBRAPRO CHILE — Lecturas de la guía de primeros pasos.
 *
 * Arma el `EstadoPrimerosPasos` con datos reales usando lecturas que las
 * pantallas ya hacen (perfil de la organización, partidas de cada obra, dotación
 * por API). Cualquier fallo se propaga: la guía prefiere no mostrarse a decir
 * algo falso ("crea tu primera obra" a quien ya tiene diez).
 */
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import { listarDotacion } from "@/lib/services/dotacionClient";
import { resolverDestinatarioRrhh } from "@/lib/services/email/destinatarioRrhh";
import { mensajeModuloNoIncluido } from "@/lib/domain/billing/moduloAcceso";
import type { EstadoPrimerosPasos } from "@/lib/domain/onboarding/primerosPasos";

type Perfil = Record<string, unknown>;

export interface FuentesPrimerosPasos {
  getPerfil: (organizationId: string) => Promise<Perfil | null>;
  contarPartidas: (proyectoId: string) => Promise<number>;
  contarTrabajadores: () => Promise<number>;
}

const FUENTES_REALES: FuentesPrimerosPasos = {
  getPerfil: (id) => organizacionRepository.getPerfil(id) as Promise<Perfil | null>,
  contarPartidas: (id) => presupuestoMaestroService.contarPartidas(id),
  contarTrabajadores: async () => (await listarDotacion()).length,
};

function hayTexto(valor: unknown): boolean {
  return typeof valor === "string" && valor.trim().length > 0;
}

/** Razón social y RUT cargados (lo mínimo para facturar y emitir contratos). */
export function perfilEmpresaCompleto(perfil: Perfil): boolean {
  return hayTexto(perfil.razonSocial) && hayTexto(perfil.rut);
}

/** Miembros de la organización (mapa uid → rol en el documento de la empresa). */
export function contarMiembros(perfil: Perfil): number {
  const m = perfil.members;
  return m && typeof m === "object" && !Array.isArray(m) ? Object.keys(m).length : 0;
}

export interface EntradaPrimerosPasos {
  organizationId: string;
  cantidadObras: number;
  /** Obras cuyos presupuestos se revisan (el llamador ya las acotó). */
  idsObras: string[];
  /** false si el rol no puede abrir RR.HH.: no se consulta la dotación. */
  consultarTrabajadores: boolean;
}

/**
 * Cuenta trabajadores. Si el plan de la empresa no incluye Capital Humano (el
 * caso de toda empresa nueva en plan gratuito) la API responde con ese motivo:
 * no es una falla, solo significa que el paso no aplica. Cualquier otro error
 * sí se propaga para no mostrar información falsa.
 */
async function leerTrabajadores(
  fuentes: FuentesPrimerosPasos,
  consultar: boolean,
): Promise<{ cantidad: number; disponible: boolean }> {
  if (!consultar) return { cantidad: 0, disponible: true };
  try {
    return { cantidad: await fuentes.contarTrabajadores(), disponible: true };
  } catch (err) {
    if (err instanceof Error && err.message === mensajeModuloNoIncluido("rrhh")) {
      return { cantidad: 0, disponible: false };
    }
    throw err;
  }
}

export async function reunirEstadoPrimerosPasos(
  entrada: EntradaPrimerosPasos,
  fuentes: FuentesPrimerosPasos = FUENTES_REALES,
): Promise<EstadoPrimerosPasos> {
  const [perfil, conteos, trabajadores] = await Promise.all([
    fuentes.getPerfil(entrada.organizationId),
    Promise.all(entrada.idsObras.map((id) => fuentes.contarPartidas(id))),
    leerTrabajadores(fuentes, entrada.consultarTrabajadores),
  ]);
  if (!perfil) throw new Error("No se encontró la ficha de la empresa.");

  return {
    perfilEmpresaCompleto: perfilEmpresaCompleto(perfil),
    tieneCorreoRrhh:
      resolverDestinatarioRrhh({
        emailRrhh: perfil.emailRrhh,
        emailContacto: perfil.emailContacto,
        emailAdmin: perfil.emailAdmin,
      }) !== null,
    cantidadObras: entrada.cantidadObras,
    obrasConPresupuesto: conteos.filter((n) => n > 0).length,
    cantidadTrabajadores: trabajadores.cantidad,
    rrhhDisponible: trabajadores.disponible,
    cantidadMiembrosEquipo: contarMiembros(perfil),
  };
}
