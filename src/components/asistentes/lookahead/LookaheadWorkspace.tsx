"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Loader2, RefreshCw, Save } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { useProject } from "@/contexts/ProjectContext";
import { useLookahead } from "@/hooks/asistentes/useLookahead";
import { planLimits } from "@/types/billing";
import type { ActividadEvaluada } from "@/lib/domain/asistentes/lookahead/tipos";
import { AccionesExportar } from "./AccionesExportar";
import { CifrasLookahead } from "./CifrasLookahead";
import { CoberturaFuentes } from "./CoberturaFuentes";
import { ImportadorCronograma } from "./ImportadorCronograma";
import { PanelEjecutarYa } from "./PanelEjecutarYa";
import { PanelResponsables } from "./PanelResponsables";
import { ResumenEditable } from "./ResumenEditable";
import { SelectorVentana } from "./SelectorVentana";
import { SinCronograma } from "./SinCronograma";
import { TableroSemanas } from "./TableroSemanas";
import { avisoClase, botonSecundarioClase, errorClase, etiquetaClase } from "./estilos";
import { horaChile } from "./formato";
import { num } from "./util";

const ORIGEN: Record<"programacion" | "cronograma" | "ninguno", string> = {
  programacion: "Cronograma de la pantalla Programación",
  cronograma: "Cronograma Gantt de la obra",
  ninguno: "Sin cronograma",
};

/**
 * Lookahead de la obra. El cálculo es determinista (sin IA y sin cuota); solo
 * el resumen redactado necesita un plan con IA, y la página lo dice.
 */
export function LookaheadWorkspace({ proyectoId }: { proyectoId: string }) {
  const { plan, loading: planCargando } = usePlanCompartido();
  const { activeProject } = useProject();
  const iaDisponible = !planCargando && planLimits(plan).ia;
  const x = useLookahead(proyectoId, true);
  const obra = activeProject?.nombre && activeProject.nombre !== "Cargando..." ? activeProject.nombre : "Obra";
  const ocupado = x.trabajando !== null;

  const importador = <ImportadorCronograma proyectoId={proyectoId} alImportar={() => void x.recalcular()} />;

  if (x.estado === "cargando" && !x.datos) {
    return (
      <p className="flex items-center gap-2 py-10 text-cuerpo text-[var(--text-secondary)]" role="status">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Calculando el lookahead con los datos de la obra…
      </p>
    );
  }
  if (x.estado === "error" && !x.datos) {
    return (
      <div className="space-y-4">
        <p className={errorClase} role="alert">
          {x.error}
        </p>
        <button type="button" onClick={() => void x.recalcular()} className={botonSecundarioClase}>
          <RefreshCw size={13} aria-hidden /> Reintentar
        </button>
      </div>
    );
  }
  const datos = x.datos;
  if (!datos) return null;
  const r = datos.resultado;

  const sinCronograma = datos.origenCronograma === "ninguno" || r.cobertura.find((c) => c.fuente === "cronograma")?.conDatos === false;
  const porId = new Map(r.actividades.map((a) => [a.id, a]));
  const ejecutarYa = r.puedesEjecutarYa.map((id) => porId.get(id)).filter((a): a is ActividadEvaluada => !!a);
  const advertencias = [...datos.advertenciasLectura, ...r.advertencias];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="space-y-6">
      <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-end @3xl:justify-between">
        <SelectorVentana valor={x.semanas} onCambio={x.setSemanas} deshabilitado={x.estado === "cargando"} />
        <div className="flex flex-col gap-2 @md:flex-row @md:flex-wrap">
          <button type="button" onClick={() => void x.recalcular()} disabled={x.estado === "cargando" || ocupado} className={botonSecundarioClase}>
            {x.estado === "cargando" ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <RefreshCw size={13} aria-hidden />}
            Recalcular
          </button>
          {!sinCronograma ? (
            <button type="button" onClick={() => void x.guardarSnapshot()} disabled={ocupado} className={botonSecundarioClase}>
              {x.trabajando === "snapshot" ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <Save size={13} aria-hidden />}
              Guardar estado de hoy
            </button>
          ) : null}
        </div>
      </div>

      <p className="font-mono text-caption uppercase tracking-wider text-[var(--text-muted)]">
        Ventana {r.semanasSolicitadas} semanas · {r.ventana.desde.split("-").reverse().join("-")} al {r.ventana.hasta.split("-").reverse().join("-")} · {ORIGEN[datos.origenCronograma]} · calculado {horaChile(datos.generadoEn)}
        {datos.snapshot ? ` · guardado hoy ${horaChile(datos.snapshot.guardadoEn)}` : ""}
      </p>

      {x.errorAccion ? (
        <p className={errorClase} role="alert">
          {x.errorAccion}
          {x.codigoErrorAccion === "plan_sin_ia" ? (
            <>
              {" "}
              <Link href="/dashboard/billing" className="font-semibold underline underline-offset-4">
                Ver planes
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
      {x.aviso ? (
        <p className={avisoClase} role="status">
          {x.aviso}
        </p>
      ) : null}
      {x.estado === "error" && x.error ? (
        <p className={errorClase} role="alert">
          No se pudo actualizar: {x.error} Se muestra el último cálculo.
        </p>
      ) : null}
      {advertencias.length > 0 ? (
        <div className={avisoClase}>
          <p className={`${etiquetaClase} !mb-2`}>Avisos del cálculo</p>
          <ul className="list-disc space-y-2 pl-5">
            {advertencias.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {sinCronograma ? (
        <SinCronograma proyectoId={proyectoId} importador={importador} />
      ) : (
        <>
          <CifrasLookahead resumen={r.resumen} ejecutarYa={ejecutarYa.length} />
          {r.resumen.actividadesEnVentana === 0 && r.actividades.length === 0 ? (
            <B2BPanel relleno="amplio" vacio className="text-cuerpo leading-relaxed text-[var(--text-secondary)]">
              El cronograma no tiene actividades que caigan en estas {r.semanasSolicitadas} semanas ({num(r.resumen.completadasOmitidas)} ya completadas, {num(r.resumen.fueraDeVentana)} fuera de la ventana). Prueba con una ventana más larga o revisa las fechas en Programación.
            </B2BPanel>
          ) : null}

          <div className="grid grid-cols-1 gap-6 @5xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0 space-y-6">
              <PanelEjecutarYa actividades={ejecutarYa} />
              <TableroSemanas resultado={r} proyectoId={proyectoId} onCrearTarjetas={x.crearTarjetas} ocupado={ocupado} />
            </div>
            <div className="min-w-0 space-y-6">
              <PanelResponsables libera={r.liberaPorResponsable} pendientes={r.pendientesDeObra} />
              <CoberturaFuentes cobertura={r.cobertura} />
            </div>
          </div>

          <ResumenEditable resumen={x.resumen} iaDisponible={iaDisponible} trabajando={x.trabajando} onGenerar={(reg) => void x.pedirResumen(reg)} onGuardar={x.guardarEdicion} />

          <section aria-labelledby="lh-salidas" className="space-y-4 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <h2 id="lh-salidas" className={etiquetaClase}>
              Exportar y cronograma
            </h2>
            <AccionesExportar resultado={r} obra={obra} resumen={x.resumen} />
            <div className="border-t border-[var(--border-subtle)] pt-4">{importador}</div>
          </section>
        </>
      )}
    </motion.div>
  );
}
