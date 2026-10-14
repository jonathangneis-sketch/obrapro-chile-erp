/**
 * SERVER-ONLY. Instancia real del servicio de reuniones (Admin SDK).
 * Las rutas la cargan con `await import(...)` para no exigir las variables de
 * entorno de Firebase al importar el módulo (misma razón que `ruta.ts`).
 */
import { reunionesAdminRepository } from "@/lib/repositories/asistentes/ReunionesAdminRepository";
import { crearServicioReuniones, type ServicioReuniones } from "./reunionesService";
import { restriccionesParaAgenda } from "./restriccionesLookahead";

let instancia: ServicioReuniones | null = null;

export function servicioReunionesReal(): ServicioReuniones {
  if (!instancia) {
    instancia = crearServicioReuniones({
      repo: reunionesAdminRepository,
      fuentes: reunionesAdminRepository,
      // El lookahead se calcula al armar la agenda (no se guarda): si falla, la agenda sale sin él.
      restriccionesExternas: async (ctx) => {
        const { calcularLookaheadObra } = await import("./lookaheadService");
        const { resultado } = await calcularLookaheadObra({ organizationId: ctx.organizationId, proyectoId: ctx.proyectoId });
        return restriccionesParaAgenda(resultado);
      },
    });
  }
  return instancia;
}
