/**
 * useDashboardData — ObraPro Chile
 * ─────────────────────────────────────────────────────────────────────────────
 * Hook canónico para el Centro de Operaciones. Todas las lecturas de Firestore
 * del dashboard pasan POR AQUÍ — los componentes no llaman Firestore directamente.
 *
 * Fuentes de datos:
 *   - proyectos                              → fase, presupuesto, moneda
 *   - proyectos/{id}/presupuesto_partidas    → avance físico real (valor ganado)
 *   - tramites_dom (por proyecto)            → plazos DOM próximos
 *
 * Los documentos de `proyectos` vienen en varias formas (estado EN_ESTUDIO/ACTIVO
 * del modelo de dominio, `estado: "activo"` legado, `fase`, `presupuestoVenta` vs
 * `presupuestoTotal`…). La interpretación vive en `vistaProyecto`; acá no se lee
 * ningún campo crudo. Antes este hook leía solo `fase`/`presupuesto`/`avance`, que
 * el formulario "Nuevo proyecto" nunca escribe: todo proyecto creado desde la UI
 * aparecía como $0 y 0 % en el tablero.
 *
 * Regla de tenancy: siempre filtra por organizationId de useAuth().sesion.
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState, useEffect, useCallback } from "react";
import {
  DashboardRepository,
  type DashboardProyectoDoc,
} from "@/lib/repositories/DashboardRepository";
import { useAuth } from "@/contexts/AuthContext";
import {
  vistaProyecto,
  presupuestoEnCLP,
  esCarteraContratada,
  type FaseProyecto,
} from "@/lib/domain/proyectos/vistaProyecto";
import { calcularAvancesFisicos } from "@/lib/services/proyectoAvanceService";
import { tramitesService } from "@/lib/services/tramitesService";
import { obtenerIndicadoresChile } from "@/lib/precios/indicadoresChile";
import { diasHastaFecha } from "@/lib/utils/fechaChile";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

// ── Tipos públicos del hook ───────────────────────────────────────────────────

export interface ProyectoResumen {
  id: string;
  nombre: string;
  /** Presupuesto en pesos (los proyectos en UF se convierten con la UF del día). */
  presupuesto: number;
  /** Avance físico 0–100, o null si el proyecto aún no tiene base para calcularlo. */
  avance: number | null;
  fase: FaseProyecto;
}

export interface AlertaPlazo {
  proyectoId: string;
  nombre: string;
  /** Nombre del trámite (ej. "Permiso de Edificación (F.15-1)"). */
  tramite: string;
  /** Días restantes hasta el vencimiento (negativo = vencido). */
  diasRestantes: number;
  tipo: "tramite_dom";
}

export interface DashboardData {
  /** Proyectos en ejecución (ACTIVO / ADJUDICADO). */
  proyectosActivos: number;
  /** Proyectos en estudio o licitación. */
  proyectosEnEstudio: number;
  /** Cartera contratada en pesos: obras en ejecución, detenidas o en recepción. */
  presupuestoTotal: number;
  /** Avance físico de la cartera en ejecución, ponderado por presupuesto; null sin datos. */
  avancePromedio: number | null;
  /** Hasta 5 proyectos vigentes de mayor presupuesto. */
  topProyectos: ProyectoResumen[];
  /** Trámites DOM vencidos o por vencer en ≤ 15 días. */
  alertasPlazos: AlertaPlazo[];
  /** false si no se pudieron leer los trámites: el panel no debe afirmar "0 plazos". */
  plazosDisponibles: boolean;
  /** Partes operativos aún no cerrados en las obras activas. */
  partesDiariosPendientes: number;
  partesDiariosDisponibles: boolean;
  primerPartePendiente: { proyectoId: string; fecha: string } | null;
  /** Cantidad total de obras de la empresa (cualquier fase). */
  totalProyectos: number;
  /** Ids de hasta 25 obras, las vigentes primero (para contar sus presupuestos). */
  idsProyectos: string[];
  /** Ids de todas las obras de la empresa. */
  idsTodasLasObras: string[];
  /** true solo si la lista de obras se leyó bien: sin eso, "0 obras" no es un hecho. */
  proyectosDisponibles: boolean;
  loading: boolean;
  error: string | null;
}

/** Umbral de "próximo" para un trámite DOM (mismo de alertasVencimientoService: 15 días). */
const DIAS_ALERTA_PLAZO = 15;
/** Tope de proyectos para los que se consultan partidas/trámites (una lectura por proyecto). */
const MAX_PROYECTOS_DETALLE = 25;

const INITIAL_STATE: DashboardData = {
  proyectosActivos: 0,
  proyectosEnEstudio: 0,
  presupuestoTotal: 0,
  avancePromedio: null,
  topProyectos: [],
  alertasPlazos: [],
  plazosDisponibles: false,
  partesDiariosPendientes: 0,
  partesDiariosDisponibles: false,
  primerPartePendiente: null,
  totalProyectos: 0,
  idsProyectos: [],
  idsTodasLasObras: [],
  proyectosDisponibles: false,
  loading: true,
  error: null,
};

const EMPTY_STATE: DashboardData = {
  ...INITIAL_STATE,
  loading: false,
};

/** Las cifras del tablero no cambian por minuto: 5 min evita releer todas las partidas. */
const REFRESCO_MS = 5 * 60_000;

// ── Hook principal ────────────────────────────────────────────────────────────

export function useDashboardData(): DashboardData {
  const { user, sesion, loading: authLoading } = useAuth();
  const [data, setData] = useState<DashboardData>(INITIAL_STATE);

  const fetchData = useCallback(async () => {
    // Esperar auth
    if (authLoading) return;

    if (!user) {
      setData({ ...EMPTY_STATE, error: "No autenticado" });
      return;
    }

    // Invitado/demo: mostrar vacío sin tocar Firestore
    const isGuest = esSesionInvitada(user);
    if (isGuest) {
      setData(EMPTY_STATE);
      return;
    }

    const organizationId = sesion?.organizationId;
    if (!organizationId) {
      setData({ ...EMPTY_STATE, error: "Sin organización asignada" });
      return;
    }

    try {
      const docs =
        await DashboardRepository.getDashboardProyectos<DashboardProyectoDoc>(
          organizationId,
        );
      // La obra de ejemplo (datos ficticios) no entra en cartera, avance ni
      // conteos del Centro de operaciones: tiene su propia tarjeta.
      const vistas = docs
        .map((d) => vistaProyecto(d as unknown as Record<string, unknown>))
        .filter((v) => !v.esEjemplo);

      // UF del día solo si algún proyecto está pactado en UF.
      let valorUF = 0;
      if (vistas.some((v) => v.moneda === "UF")) {
        try {
          valorUF = (await obtenerIndicadoresChile()).uf;
        } catch {
          valorUF = 0;
        }
      }

      const vigentes = vistas.filter(
        (v) => v.fase !== "finalizado" && v.fase !== "historico",
      );
      const enEjecucion = vistas.filter((v) => v.fase === "ejecucion");
      const enVigilancia = vistas.filter(
        (v) => v.fase === "ejecucion" || v.fase === "recepcion",
      );

      // Avance físico real desde las partidas (solo obras en ejecución).
      const avances = await calcularAvancesFisicos(
        enEjecucion.map((v) => v.id),
        MAX_PROYECTOS_DETALLE,
      );
      const avanceDe = (id: string, avanceDoc: number | null): number | null =>
        avances.get(id) ?? avanceDoc;

      let presupuestoTotal = 0;
      for (const v of vistas) {
        if (esCarteraContratada(v.fase)) {
          presupuestoTotal += presupuestoEnCLP(v, valorUF);
        }
      }

      // Avance de cartera ponderado por presupuesto, solo con los que tienen dato.
      let pesoAvance = 0;
      let avancePonderadoSum = 0;
      for (const v of enEjecucion) {
        const a = avanceDe(v.id, v.avanceDoc);
        const peso = presupuestoEnCLP(v, valorUF);
        if (a === null || peso <= 0) continue;
        pesoAvance += peso;
        avancePonderadoSum += a * peso;
      }
      const avancePromedio =
        pesoAvance > 0
          ? Math.round((avancePonderadoSum / pesoAvance) * 10) / 10
          : null;

      const topProyectos: ProyectoResumen[] = vigentes
        .map((v) => ({
          id: v.id,
          nombre: v.nombre,
          presupuesto: presupuestoEnCLP(v, valorUF),
          avance:
            v.fase === "ejecucion" ? avanceDe(v.id, v.avanceDoc) : v.avanceDoc,
          fase: v.fase,
        }))
        .sort((a, b) => b.presupuesto - a.presupuesto)
        .slice(0, 5);

      let partesDiariosPendientes = 0;
      let partesDiariosDisponibles = true;
      let primerPartePendiente: DashboardData["primerPartePendiente"] = null;
      try {
        const partes =
          await DashboardRepository.getUltimosPartesDiarios(organizationId);
        const idsActivos = new Set(enEjecucion.map((v) => v.id));
        const pendientes = partes.filter(
          (parte) =>
            parte.estado !== "cerrado" &&
            idsActivos.has(String(parte.proyectoId ?? "")),
        );
        partesDiariosPendientes = pendientes.length;
        const primero = pendientes[0];
        if (primero) {
          primerPartePendiente = {
            proyectoId: String(primero.proyectoId),
            fecha: String(primero.fecha ?? ""),
          };
        }
      } catch (err) {
        console.warn(
          "[useDashboardData] No se pudieron leer partes diarios:",
          err,
        );
        partesDiariosDisponibles = false;
      }

      // Plazos DOM: los trámites se leen por proyecto (las reglas resuelven el
      // tenant desde el proyecto padre, no hay campo organizationId propio).
      const alertasPlazos: AlertaPlazo[] = [];
      let plazosDisponibles = true;
      try {
        const lotes = await Promise.all(
          enVigilancia.slice(0, MAX_PROYECTOS_DETALLE).map(async (v) => ({
            v,
            tramites: await tramitesService.listByProyecto(v.id),
          })),
        );
        for (const { v, tramites } of lotes) {
          for (const t of tramites) {
            if (t.estado === "aprobado" || t.estado === "rechazado") continue;
            const dias = diasHastaFecha(t.fechaVencimiento);
            if (dias === null || dias > DIAS_ALERTA_PLAZO) continue;
            alertasPlazos.push({
              proyectoId: v.id,
              nombre: v.nombre,
              tramite: t.nombre,
              diasRestantes: dias,
              tipo: "tramite_dom",
            });
          }
        }
        alertasPlazos.sort((a, b) => a.diasRestantes - b.diasRestantes);
      } catch (err) {
        console.warn(
          "[useDashboardData] No se pudieron leer los trámites DOM:",
          err,
        );
        plazosDisponibles = false;
      }

      setData({
        proyectosActivos: enEjecucion.length,
        proyectosEnEstudio: vistas.filter((v) => v.fase === "estudio").length,
        presupuestoTotal,
        avancePromedio,
        topProyectos,
        alertasPlazos,
        plazosDisponibles,
        partesDiariosPendientes,
        partesDiariosDisponibles,
        primerPartePendiente,
        totalProyectos: vistas.length,
        idsProyectos: [...vigentes, ...vistas.filter((v) => !vigentes.includes(v))]
          .slice(0, MAX_PROYECTOS_DETALLE)
          .map((v) => v.id),
        idsTodasLasObras: vistas.map((v) => v.id),
        proyectosDisponibles: true,
        loading: false,
        error: null,
      });
    } catch (err) {
      const msg = mensajeErrorUsuario(err, "Error desconocido");
      const isPermission =
        msg.toLowerCase().includes("permission") ||
        msg.toLowerCase().includes("insufficient");

      if (isPermission) {
        console.warn(
          "[useDashboardData] Permisos insuficientes en Firestore. Mostrando vacío.",
        );
        setData(EMPTY_STATE);
      } else {
        console.error("[useDashboardData] Error al cargar dashboard:", err);
        setData((prev) => ({ ...prev, loading: false, error: msg }));
      }
    }
  }, [user, sesion, authLoading]);

  useEffect(() => {
    void fetchData();
    const intervalId = setInterval(() => {
      // Una pestaña olvidada en segundo plano no lee.
      if (document.visibilityState !== "hidden") void fetchData();
    }, REFRESCO_MS);
    return () => clearInterval(intervalId);
  }, [fetchData]);

  return data;
}
