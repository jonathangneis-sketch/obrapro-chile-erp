"use client";

/**
 * Datos de la ficha de obra. Cada fuente se lee por separado: si una falla
 * (por ejemplo, el rol no tiene acceso al Cost Ledger) esa sección dice "sin
 * acceso" y el resto de la ficha se muestra igual. Nunca se reemplaza un dato
 * que no se pudo leer por un cero.
 */

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { DashboardRepository } from "@/lib/repositories/DashboardRepository";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { asistenciaRepository } from "@/lib/repositories/AsistenciaRepository";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { FirestoreCostLedgerRepository } from "@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository";
import { obtenerFechaUltimoParteDiario } from "@/lib/services/parteDiarioService";
import { calcularAvanceFisico } from "@/lib/services/proyectoAvanceService";
import { vistaProyecto, type FaseProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { fechaHoyChile } from "@/lib/domain/hr/asistenciaHoy";
import {
  alertasDeObra,
  diasEntre,
  esDiaHabilChile,
  resumirCostoObra,
  type AlertaObra,
  type ResumenCostoObra,
} from "@/lib/domain/proyectos/fichaObra";
import { useVencimientosRRHH } from "@/hooks/useVencimientosRRHH";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import { IngenieriaRepository, type DisciplinaIngenieria } from "@/lib/repositories/IngenieriaRepository";

export interface ProyectoFicha {
  id: string;
  nombre: string;
  descripcion?: string;
  etiquetaFase: string;
  fase: FaseProyecto;
  tipo?: string;
  comuna?: string;
  region?: string;
  moneda: "CLP" | "UF";
  presupuesto: number;
  avance: number | null;
  fechaInicio?: string;
  fechaTermino?: string;
  encargado?: string;
  mandante?: string;
  ito?: string;
  telefono?: string;
  rutObra?: string;
}

export interface PlazoObra {
  /** "Día 34 de 180" o "Parte en 5 día(s)". */
  texto: string;
  /** % del plazo consumido; null sin fecha de término. */
  pct: number | null;
  /** Días a la fecha de término (negativo = vencido); null sin fecha. */
  diasRestantes: number | null;
}

export interface FichaObra {
  cargando: boolean;
  proyecto: ProyectoFicha | null;
  plazo: PlazoObra | null;
  /** null = sin acceso o no se pudo leer. */
  costo: ResumenCostoObra | null;
  dotacion: number;
  /** null = no se pudo leer la asistencia de hoy. */
  presentesHoy: number | null;
  ultimoParte: string | null;
  alertas: AlertaObra[];
}

function calcularPlazo(fechaInicio?: string, fechaTermino?: string): PlazoObra | null {
  if (!fechaInicio) return null;
  const hoy = fechaHoyChile();
  const transcurridos = diasEntre(fechaInicio, hoy);
  const diasRestantes = fechaTermino ? diasEntre(hoy, fechaTermino) : null;
  if (transcurridos < 0) {
    return { texto: `Parte en ${Math.abs(transcurridos)} día(s)`, pct: 0, diasRestantes };
  }
  if (!fechaTermino) return { texto: `Día ${transcurridos + 1}`, pct: null, diasRestantes };
  const totales = diasEntre(fechaInicio, fechaTermino);
  if (totales <= 0) return { texto: `Día ${transcurridos + 1}`, pct: null, diasRestantes };
  return {
    texto: `Día ${Math.min(transcurridos + 1, totales)} de ${totales}`,
    pct: Math.min(100, Math.round(((transcurridos + 1) / totales) * 100)),
    diasRestantes,
  };
}

const ESTADOS_PENDIENTES = new Set(["Abierta", "abierta", "ABIERTA", "pendiente", "Pendiente"]);

export function useFichaObra(id: string | undefined): FichaObra {
  const { sesion, isAnonymous } = useAuth();
  const vencimientos = useVencimientosRRHH();
  const [base, setBase] = useState<Omit<FichaObra, "alertas"> & {
    trabajadorIds: string[];
    rdi: number;
    ncr: number;
    oc: number;
    ocAtrasadas: number;
    garantias: number;
    pendientesIngenieria: number;
  }>({
    cargando: true,
    proyecto: null,
    plazo: null,
    costo: null,
    dotacion: 0,
    presentesHoy: null,
    ultimoParte: null,
    trabajadorIds: [],
    rdi: 0,
    ncr: 0,
    oc: 0,
    ocAtrasadas: 0,
    garantias: 0,
    pendientesIngenieria: 0,
  });

  useEffect(() => {
    const orgId = sesion?.organizationId;
    if (!id || !orgId || isAnonymous) {
      setBase((b) => ({ ...b, cargando: false }));
      return;
    }
    let cancelado = false;

    (async () => {
      const p = await new ProjectRepository().getById(id).catch(() => null);
      if (!p) {
        if (!cancelado) setBase((b) => ({ ...b, cargando: false, proyecto: null }));
        return;
      }
      const raw = { ...(p as unknown as Record<string, unknown>), id };
      const v = vistaProyecto(raw);
      const r = raw as Record<string, unknown>;
      const str = (k: string) => (typeof r[k] === "string" && r[k] ? (r[k] as string) : undefined);
      const contacto = r.contacto as { telefono?: string } | undefined;

      const [avance, rdis, ncrs, trabajadores, marcajes, entradas, ocs, ultimoParte, garantiasRaw, ingenieriaMeta] =
        await Promise.allSettled([
          calcularAvanceFisico(id),
          DashboardRepository.getRdis<{ proyectoId?: string; estado?: string }>(orgId),
          DashboardRepository.getNoConformidades<{ proyectoId?: string; estado?: string }>(orgId),
          FinanzasRepository.getTrabajadoresActivos(orgId),
          asistenciaRepository.getMarcajesPorFecha(orgId, fechaHoyChile(), id),
          new FirestoreCostLedgerRepository().list({ obraId: id, orgId, incluirReversas: true }),
          getOrdenesCompra(orgId, { proyectoId: id }),
          obtenerFechaUltimoParteDiario(id),
          legalRepository.listGarantias<{ proyectoId?: string; estado?: string; fechaVencimiento?: string }>(orgId),
          IngenieriaRepository.getMetadataProyecto(orgId, id),
        ]);

      const val = <T,>(x: PromiseSettledResult<T>): T | null => (x.status === "fulfilled" ? x.value : null);

      const avanceReal = val(avance);
      const avancePct = avanceReal ?? v.avanceDoc ?? null;
      const deLaObra = (val(trabajadores) ?? []).filter((t) => t.proyectoId === id);
      const listaMarcajes = val(marcajes);

      const proyecto: ProyectoFicha = {
        id,
        nombre: (str("nombre") ?? "Obra sin nombre"),
        descripcion: str("descripcion"),
        etiquetaFase: v.etiquetaFase,
        fase: v.fase,
        tipo: str("tipo"),
        comuna: v.comuna || undefined,
        region: v.region || undefined,
        moneda: v.moneda,
        presupuesto: v.presupuesto,
        avance: avancePct,
        fechaInicio: v.fechaInicio || undefined,
        fechaTermino: v.fechaTermino || undefined,
        encargado: str("encargado"),
        mandante: v.cliente || undefined,
        ito: str("ito"),
        telefono: contacto?.telefono,
        rutObra: str("rutObra"),
      };

      const todasOcs = val(ocs) ?? [];
      const ocPendientes = todasOcs.filter((o) => o.estado === "PENDIENTE_APROBACION").length;
      const ESTADOS_ACTIVAS_OC = new Set(["APROBADA", "EMITIDA", "ENVIADA", "RECEPCION_PARCIAL"]);
      const hoyMs = new Date().getTime();
      const ocAtrasadas = todasOcs.filter(
        (o) => ESTADOS_ACTIVAS_OC.has(o.estado) && o.fechaEntregaEsperada && o.fechaEntregaEsperada.getTime() < hoyMs,
      ).length;

      const hoyStr = fechaHoyChile();
      const garantiasList = val(garantiasRaw) ?? [];
      const garantiasPorVencer = garantiasList.filter((g) => {
        if (g.proyectoId && g.proyectoId !== id) return false;
        if (g.estado === "Devuelta" || !g.fechaVencimiento) return false;
        const dias = diasEntre(hoyStr, g.fechaVencimiento);
        return dias <= 30;
      }).length;

      const metaIng = val(ingenieriaMeta) ?? {};
      const DISCIPLINAS_CLAVE: DisciplinaIngenieria[] = ["electrico", "sanitario", "gas", "termico"];
      const pendientesIngenieria = DISCIPLINAS_CLAVE.filter((disc) => {
        const m = metaIng[disc];
        return !m || m.estado === "sin_datos" || m.estado === "en_progreso";
      }).length;

      if (cancelado) return;
      setBase({
        cargando: false,
        proyecto,
        plazo: calcularPlazo(proyecto.fechaInicio, proyecto.fechaTermino),
        costo: entradas.status === "fulfilled" ? resumirCostoObra(entradas.value, v.presupuesto) : null,
        dotacion: deLaObra.length,
        presentesHoy: listaMarcajes ? new Set(listaMarcajes.map((m) => m.trabajadorId)).size : null,
        ultimoParte: val(ultimoParte),
        trabajadorIds: deLaObra.map((t) => t.id),
        rdi: (val(rdis) ?? []).filter((x) => x.proyectoId === id && ESTADOS_PENDIENTES.has(x.estado ?? "")).length,
        ncr: (val(ncrs) ?? []).filter((x) => x.proyectoId === id && ESTADOS_PENDIENTES.has(x.estado ?? "")).length,
        oc: ocPendientes,
        ocAtrasadas,
        garantias: garantiasPorVencer,
        pendientesIngenieria,
      });
    })();

    return () => {
      cancelado = true;
    };
  }, [id, sesion?.organizationId, isAnonymous]);

  const ids = new Set(base.trabajadorIds);
  const vencimientosCriticos = vencimientos.error
    ? 0
    : vencimientos.alertas.filter(
        (a) => ids.has(a.trabajadorId) && (a.nivel === "vencido" || a.nivel === "critico"),
      ).length;

  const hoy = fechaHoyChile();
  const alertas = base.proyecto
    ? alertasDeObra({
        enEjecucion: base.proyecto.fase === "ejecucion",
        diasRestantes: base.plazo?.diasRestantes ?? null,
        avancePct: base.proyecto.avance,
        plazoPct: base.plazo?.pct ?? null,
        costoPct: base.costo?.usadoPct ?? null,
        rdiAbiertas: base.rdi,
        ncrAbiertas: base.ncr,
        dotacion: base.dotacion,
        presentesHoy: base.presentesHoy,
        esDiaHabil: esDiaHabilChile(hoy),
        ocPorAprobar: base.oc,
        diasSinParte: base.ultimoParte ? diasEntre(base.ultimoParte, hoy) : null,
        vencimientosCriticos,
        ocAtrasadas: base.ocAtrasadas,
        garantiasPorVencer: base.garantias,
        pendientesIngenieria: base.pendientesIngenieria,
      })
    : [];

  return {
    cargando: base.cargando,
    proyecto: base.proyecto,
    plazo: base.plazo,
    costo: base.costo,
    dotacion: base.dotacion,
    presentesHoy: base.presentesHoy,
    ultimoParte: base.ultimoParte,
    alertas,
  };
}

