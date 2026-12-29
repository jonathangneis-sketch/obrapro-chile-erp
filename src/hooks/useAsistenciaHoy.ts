/**
 * useAsistenciaHoy — ObraPro Chile
 * ─────────────────────────────────────────────────────────────────────────────
 * Asistencia del DÍA agregada a nivel de organización, para el Centro de
 * Operaciones: cuánta gente debería estar, cuánta marcó, por qué vía, y entre
 * qué horas se movió la jornada.
 *
 * Alimenta dos piezas que no existían por falta de este dato: el panel de
 * Capital Humano y el contador "sin marca de asistencia hoy" del panel de
 * acciones requeridas.
 *
 * Regla de arquitectura: los componentes no llaman Firestore directamente, y
 * la aritmética no vive en el hook. Acá solo se traen los datos de dos
 * repositorios que YA existían —sin queries nuevas— y se le pasan a
 * `resumirAsistenciaDelDia` (`domain/hr/asistenciaHoy.ts`), que es donde está
 * la lógica y donde están sus tests.
 *
 * ⚠ DECISIÓN DE DISEÑO — `disponible`
 * Los otros hooks del dashboard degradan a ceros cuando la consulta falla.
 * Acá no: "0 sin marca" es una afirmación de cumplimiento laboral. Un cero
 * falso le dice al jefe de obra que su dotación está completa cuando en
 * realidad nadie sabe. Si la lectura falla, `disponible` queda en false y el
 * panel debe ocultarse en vez de mostrar ceros tranquilizadores.
 */

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { asistenciaRepository } from "@/lib/repositories/AsistenciaRepository";
import { listarDotacion } from "@/lib/services/dotacionClient";
import { ROLES_DOTACION } from "@/lib/domain/hr/dotacionPublica";
import {
  fechaHoyChile,
  resumirAsistenciaDelDia,
  type MarcajeParaResumen,
  type ResumenAsistenciaDia,
} from "@/lib/domain/hr/asistenciaHoy";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

export interface AsistenciaHoy extends ResumenAsistenciaDia {
  loading: boolean;
  /** false si la lectura falló — el panel debe ocultarse, no mostrar ceros. */
  disponible: boolean;
}

const RESUMEN_VACIO: ResumenAsistenciaDia = {
  dotacionEsperada: 0,
  presentes: 0,
  sinMarca: 0,
  totalMarcas: 0,
  marcasPorQR: 0,
  marcasPorCapataz: 0,
  marcasPorSupervisor: 0,
  primeraMarca: null,
  ultimaMarca: null,
};

const VACIO: AsistenciaHoy = { ...RESUMEN_VACIO, loading: false, disponible: true };
const NO_DISPONIBLE: AsistenciaHoy = { ...RESUMEN_VACIO, loading: false, disponible: false };

/**
 * Refresco del panel. Cada vuelta lee la dotación y las marcas del día completas:
 * cada minuto, una empresa de 100 personas gastaba la cuota diaria en horas.
 */
const INTERVALO_MS = 5 * 60_000;

export function useAsistenciaHoy(): AsistenciaHoy {
  const { user, sesion, loading: authLoading } = useAuth();
  const [data, setData] = useState<AsistenciaHoy>({ ...VACIO, loading: true });

  const cargar = useCallback(async () => {
    if (authLoading) return;

    const esInvitado = !user || esSesionInvitada(user);
    const organizationId = sesion?.organizationId;

    // Sin organización no hay nada que contar, y eso no es un fallo sino un
    // estado legítimo: `disponible` se mantiene en true.
    if (esInvitado || !organizationId) {
      setData(VACIO);
      return;
    }

    // Bodega, presupuesto y otros roles no ven la dotación: el servidor responde
    // 403, así que no se pregunta cada minuto y el panel queda oculto.
    if (!ROLES_DOTACION.includes(sesion.rolAplicacion)) {
      setData(NO_DISPONIBLE);
      return;
    }

    try {
      const [marcajes, trabajadores] = await Promise.all([
        asistenciaRepository.getMarcajesPorFecha(organizationId, fechaHoyChile()),
        listarDotacion(),
      ]);

      const resumen = resumirAsistenciaDelDia(
        marcajes as unknown as MarcajeParaResumen[],
        trabajadores.length,
      );
      setData({ ...resumen, loading: false, disponible: true });
    } catch {
      // Ver la nota de `disponible` arriba: acá NO se degrada a ceros.
      setData(NO_DISPONIBLE);
    }
  }, [user, sesion, authLoading]);

  useEffect(() => {
    void cargar();
    const intervalo = setInterval(() => {
      // Una pestaña olvidada en segundo plano no lee.
      if (document.visibilityState !== "hidden") void cargar();
    }, INTERVALO_MS);
    return () => clearInterval(intervalo);
  }, [cargar]);

  return data;
}
