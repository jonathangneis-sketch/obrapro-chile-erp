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
import { listarDotacion } from "@/lib/services/dotacionClient";
import { asistenciaRepository } from "@/lib/repositories/AsistenciaRepository";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { FirestoreCostLedgerRepository } from "@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository";
import { obtenerFechaUltimoParteDiario } from "@/lib/services/parteDiarioService";
import { leerAsistenciaDelParte } from "@/lib/repositories/ParteDiarioRepository";
import { avancePonderado } from "@/lib/services/proyectoAvanceService";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import { obtenerIndicadoresChile } from "@/lib/precios/indicadoresChile";
import { vistaProyecto, type FaseProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { fechaHoyChile } from "@/lib/domain/hr/asistenciaHoy";
import {
  alertasDeObra,
  diasEntre,
  esDiaHabilChile,
  ncAbierta,
  ocAtrasada,
  resumirCostoObra,
  personalDeHoy,
  presupuestoDeCosto,
  type AlertaObra,
  type ResumenCostoObra,
} from "@/lib/domain/proyectos/fichaObra";
import { useVencimientosRRHH } from "@/hooks/useVencimientosRRHH";
import { usePermissions } from "@/hooks/usePermissions";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import { garantiaPorVencer } from "@/lib/domain/legal/vigenciaGarantias";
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
  /** false: este rol no puede ver al personal (distinto de "no hay personal"). */
  dotacionDisponible: boolean;
  /** Con marcaje o presentes en el parte de hoy. null = no se pudo leer la asistencia. */
  presentesHoy: number | null;
  /** Sin marcaje y sin anotar en el parte de hoy. */
  sinRegistroHoy: number | null;
  ultimoParte: string | null;
  alertas: AlertaObra[];
  /** «sin_leer»: falla, rol o plan sin acceso. No se puede afirmar «al día». */
  vencimientosLaborales: "cargando" | "leidos" | "sin_leer";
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

export function useFichaObra(id: string | undefined): FichaObra {
  const { sesion, isAnonymous } = useAuth();
  const vencimientos = useVencimientosRRHH(usePermissions().canAccess("rrhh"));
  const [base, setBase] = useState<Omit<FichaObra, "alertas" | "vencimientosLaborales"> & {
    trabajadorIds: string[];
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
    dotacionDisponible: true,
    presentesHoy: null,
    sinRegistroHoy: null,
    ultimoParte: null,
    trabajadorIds: [],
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

      const [partidasRaw, ncrs, trabajadores, marcajes, asistenciaParte, entradas, ocs, ultimoParte, garantiasRaw, ingenieriaMeta] =
        await Promise.allSettled([
          presupuestoMaestroService.listPartidas(id),
          DashboardRepository.leerNoConformidadesDeObra<{ proyectoId?: string; estado?: string }>(orgId, id),
          listarDotacion(),
          asistenciaRepository.getMarcajesPorFecha(orgId, fechaHoyChile(), id),
          leerAsistenciaDelParte(id, fechaHoyChile()),
          new FirestoreCostLedgerRepository().list({ obraId: id, orgId, incluirReversas: true }),
          getOrdenesCompra(orgId, { proyectoId: id }),
          obtenerFechaUltimoParteDiario(id),
          legalRepository.listGarantias<{ proyectoId?: string; estado?: string; fechaVencimiento?: string }>(orgId),
          IngenieriaRepository.getMetadataProyecto(orgId, id),
        ]);

      const val = <T,>(x: PromiseSettledResult<T>): T | null => (x.status === "fulfilled" ? x.value : null);
      const partidas = val(partidasRaw) ?? [];

      // Obra pactada en UF: el costo está en pesos, así que la meta se convierte con la UF del día.
      let ufDelDia: { uf: number; desactualizado?: boolean } | null = null;
      if (v.moneda === "UF") {
        try {
          ufDelDia = await obtenerIndicadoresChile();
        } catch {
          ufDelDia = null;
        }
      }
      const { presupuestoCLP, nota: notaPresupuesto, base: baseCosto } = presupuestoDeCosto({
        moneda: v.moneda,
        meta: typeof r.presupuestoMeta === "number" ? r.presupuestoMeta : 0,
        costoDirecto: partidas.reduce((s, x) => s + (x.subtotal || 0), 0),
        uf: ufDelDia,
      });

      const avanceReal = avancePonderado(partidas);
      const avancePct = avanceReal ?? v.avanceDoc ?? null;
      const deLaObra = (val(trabajadores) ?? []).filter((t) => t.proyectoId === id);
      const personal = personalDeHoy(
        deLaObra.map((t) => t.id),
        val(marcajes)?.map((m) => m.trabajadorId) ?? null,
        val(asistenciaParte),
      );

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
      const hoyMs = new Date().getTime();
      const ocAtrasadas = todasOcs.filter((o) => ocAtrasada(o, hoyMs)).length;

      const hoyStr = fechaHoyChile();
      const garantiasList = val(garantiasRaw) ?? [];
      const garantiasPorVencer = garantiasList.filter(
        (g) => (!g.proyectoId || g.proyectoId === id) && garantiaPorVencer(g, hoyStr),
      ).length;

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
        costo: entradas.status === "fulfilled" ? { ...resumirCostoObra(entradas.value, presupuestoCLP), notaPresupuesto, base: baseCosto } : null,
        dotacion: deLaObra.length,
        dotacionDisponible: trabajadores.status === "fulfilled",
        presentesHoy: personal?.presentes ?? null,
        sinRegistroHoy: personal?.sinRegistro ?? null,
        ultimoParte: val(ultimoParte),
        trabajadorIds: deLaObra.map((t) => t.id),
        // Las NC nuevas viven en proyectos/{id}/no_conformidades; antes solo se
        // leía la colección raíz antigua y las nuevas nunca se contaban.
        ncr: (val(ncrs)?.items ?? []).filter((x) => ncAbierta(x.estado)).length,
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
        // No existe pantalla que cree RDI (la colección `rdis` no tiene
        // escritores), así que contarlas daba siempre 0: no se consulta.
        rdiAbiertas: 0,
        ncrAbiertas: base.ncr,
        dotacion: base.dotacion,
        sinRegistroHoy: base.sinRegistroHoy,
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
    dotacionDisponible: base.dotacionDisponible,
    presentesHoy: base.presentesHoy,
    sinRegistroHoy: base.sinRegistroHoy,
    ultimoParte: base.ultimoParte,
    alertas,
    vencimientosLaborales: vencimientos.loading
      ? "cargando"
      : vencimientos.error
        ? "sin_leer"
        : "leidos",
  };
}

