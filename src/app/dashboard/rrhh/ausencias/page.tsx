"use client";

import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Ban, CalendarRange, Loader2, Plus, Search, Stethoscope, X } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BKpi } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { ausenciasApplicationService } from "@/lib/services/ausenciasApplicationService";
import {
  REGLAS_AUSENCIA,
  TIPOS_AUSENCIA,
  TIPOS_LICENCIA,
  diasDeAusencia,
  fechaFinLegal,
  resumenAusenciasPeriodo,
  validarAusencia,
  type AusenciaRRHH,
  type TipoAusencia,
} from "@/lib/domain/hr/ausencias";
import { FERIADOS_NACIONALES } from "@/lib/utils/vacaciones";
import { fechaISOLocal } from "@/lib/utils/fechaChile";
import { nombreCompleto } from "@/lib/shared/trabajador";
import type { Trabajador } from "@/types/rrhh";
import { B2BPanel } from "@/components/b2b/B2BPanel";

const EFECTO_ETIQUETA = {
  subsidio: { texto: "Subsidio", color: "var(--status-info)", ayuda: "La paga la COMPIN, la Isapre, la CCAF o la mutual" },
  pagado: { texto: "Pagado", color: "var(--status-success)", ayuda: "Lo paga la empresa: no se descuenta" },
  descuento: { texto: "Se descuenta", color: "var(--status-warning)", ayuda: "No se remunera" },
} as const;

const fmtFecha = (iso: string) => (iso ? iso.split("-").reverse().join("-") : "—");

interface FormAusencia {
  trabajadorId: string;
  tipo: TipoAusencia;
  fechaInicio: string;
  fechaFin: string;
  folioLicencia: string;
  tipoLicencia: string;
  observaciones: string;
}

const FORM_VACIO = (): FormAusencia => {
  const hoy = fechaISOLocal();
  return { trabajadorId: "", tipo: "licencia_medica", fechaInicio: hoy, fechaFin: hoy, folioLicencia: "", tipoLicencia: "1", observaciones: "" };
};

export default function AusenciasPage() {
  const { sesion, user } = useAuth();
  const orgId = sesion?.organizationId;
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [ausencias, setAusencias] = useState<AusenciaRRHH[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [periodo, setPeriodo] = useState(() => fechaISOLocal().slice(0, 7));
  const [busqueda, setBusqueda] = useState("");
  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState<FormAusencia>(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [anulando, setAnulando] = useState<{ id: string; motivo: string } | null>(null);

  const recargar = async (org: string) => {
    const [lista, aus] = await Promise.all([
      rrhhDocumentosApplicationService.listTrabajadores(org),
      ausenciasApplicationService.listar(org),
    ]);
    setTrabajadores(lista.filter((t) => t.estado !== "finiquitado"));
    setAusencias(aus);
  };

  useEffect(() => {
    if (!orgId) return;
    let cancelado = false;
    setCargando(true);
    setErrorCarga(null);
    Promise.all([rrhhDocumentosApplicationService.listTrabajadores(orgId), ausenciasApplicationService.listar(orgId)])
      .then(([lista, aus]) => {
        if (cancelado) return;
        setTrabajadores(lista.filter((t) => t.estado !== "finiquitado"));
        setAusencias(aus);
      })
      .catch((err) => {
        console.error("[Ausencias]", err);
        if (!cancelado) setErrorCarga("No se pudieron cargar las licencias y permisos. Revisa que tu rol tenga acceso a RRHH.");
      })
      .finally(() => !cancelado && setCargando(false));
    return () => {
      cancelado = true;
    };
  }, [orgId]);

  const porId = useMemo(() => new Map(trabajadores.map((t) => [t.id, t])), [trabajadores]);

  // Ausencias que tocan el mes elegido, más recientes primero.
  const delPeriodo = useMemo(() => {
    const [a, m] = periodo.split("-").map(Number);
    const ini = `${periodo}-01`;
    const fin = fechaISOLocal(new Date(a, m, 0));
    const q = busqueda.trim().toLowerCase();
    return ausencias
      .filter((x) => x.fechaInicio <= fin && x.fechaFin >= ini)
      .filter((x) => !q || (x.trabajadorNombre ?? "").toLowerCase().includes(q) || (x.trabajadorRut ?? "").toLowerCase().includes(q))
      .sort((x, y) => y.fechaInicio.localeCompare(x.fechaInicio));
  }, [ausencias, periodo, busqueda]);

  const kpis = useMemo(() => {
    const hoy = fechaISOLocal();
    const enLicenciaHoy = new Set(
      ausencias.filter((x) => x.estado !== "anulada" && x.tipo === "licencia_medica" && x.fechaInicio <= hoy && x.fechaFin >= hoy).map((x) => x.trabajadorId),
    ).size;
    let diasLicencia = 0;
    let diasSinGoce = 0;
    for (const id of new Set(ausencias.map((x) => x.trabajadorId))) {
      const r = resumenAusenciasPeriodo(ausencias, id, periodo);
      diasLicencia += r.diasLicencia;
      diasSinGoce += r.diasSinGoce;
    }
    return { enLicenciaHoy, diasLicencia, diasSinGoce };
  }, [ausencias, periodo]);

  // Validación y días en vivo del formulario.
  const validacion = useMemo(() => validarAusencia(form, FERIADOS_NACIONALES), [form]);
  const diasCalculados = useMemo(
    () => diasDeAusencia(form.tipo, form.fechaInicio, form.fechaFin, FERIADOS_NACIONALES),
    [form.tipo, form.fechaInicio, form.fechaFin],
  );
  const regla = REGLAS_AUSENCIA[form.tipo];

  const cambiarTipoOInicio = (cambio: Partial<FormAusencia>) => {
    setForm((p) => {
      const next = { ...p, ...cambio };
      // Los permisos legales proponen la fecha de término que da la ley.
      const sugerida = fechaFinLegal(next.tipo, next.fechaInicio, FERIADOS_NACIONALES);
      if (sugerida) next.fechaFin = sugerida;
      else if (next.fechaFin < next.fechaInicio) next.fechaFin = next.fechaInicio;
      return next;
    });
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !user) return;
    const t = porId.get(form.trabajadorId);
    if (!t) {
      toast.error("Elige el trabajador.");
      return;
    }
    if (validacion.errores.length) {
      toast.error(validacion.errores[0]);
      return;
    }
    setGuardando(true);
    try {
      const { advertencias } = await ausenciasApplicationService.registrar(
        orgId,
        {
          trabajadorId: t.id,
          trabajadorNombre: nombreCompleto(t),
          trabajadorRut: t.rut,
          tipo: form.tipo,
          fechaInicio: form.fechaInicio,
          fechaFin: form.fechaFin,
          folioLicencia: form.folioLicencia,
          tipoLicencia: form.tipoLicencia,
          observaciones: form.observaciones,
        },
        user.email ?? user.uid,
      );
      toast.success(`${regla.etiqueta} registrada: ${diasCalculados} días.`);
      advertencias.forEach((a) => toast.warning(a));
      setForm(FORM_VACIO());
      setMostrarForm(false);
      setPeriodo(form.fechaInicio.slice(0, 7));
      await recargar(orgId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo registrar.");
    } finally {
      setGuardando(false);
    }
  };

  const confirmarAnulacion = async () => {
    if (!anulando || !orgId || !user) return;
    try {
      await ausenciasApplicationService.anular(anulando.id, anulando.motivo, user.email ?? user.uid);
      toast.success("Registro anulado. Las liquidaciones ya emitidas no cambian: revisa si hay que corregir alguna.");
      setAnulando(null);
      await recargar(orgId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo anular.");
    }
  };

  const campo =
    "w-full border border-[var(--border-default)] bg-[var(--bg-base)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]";
  const etiqueta = "mb-1 block font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]";

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Recursos humanos"
        icono={Stethoscope}
        titulo="Licencias y permisos"
        descripcion="Licencias médicas, permisos legales (Art. 66, 195 y 207 bis) y permisos con o sin goce. La liquidación del mes los descuenta sola."
        className="!mb-0"
        acciones={
          <button
            type="button"
            onClick={() => setMostrarForm((v) => !v)}
            className="inline-flex items-center justify-center gap-2 bg-[var(--primary)] px-4 py-2.5 font-mono text-[12px] font-bold uppercase tracking-wider text-[var(--text-inverse)]"
          >
            {mostrarForm ? <X size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
            {mostrarForm ? "Cerrar" : "Registrar"}
          </button>
        }
      />

      {mostrarForm && (
        <form onSubmit={guardar} className="space-y-4 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @md:p-5">
          <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-4">
            <div className="@2xl:col-span-2">
              <label className={etiqueta} htmlFor="aus-trabajador">Trabajador</label>
              <select id="aus-trabajador" className={campo} value={form.trabajadorId} onChange={(e) => setForm((p) => ({ ...p, trabajadorId: e.target.value }))} required>
                <option value="">Elige un trabajador…</option>
                {trabajadores.map((t) => (
                  <option key={t.id} value={t.id}>{nombreCompleto(t)} · {t.rut}</option>
                ))}
              </select>
            </div>
            <div className="@2xl:col-span-2">
              <label className={etiqueta} htmlFor="aus-tipo">Tipo</label>
              <select id="aus-tipo" className={campo} value={form.tipo} onChange={(e) => cambiarTipoOInicio({ tipo: e.target.value as TipoAusencia })}>
                {TIPOS_AUSENCIA.map((t) => (
                  <option key={t} value={t}>{REGLAS_AUSENCIA[t].etiqueta} — {REGLAS_AUSENCIA[t].baseLegal}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={etiqueta} htmlFor="aus-inicio">Desde</label>
              <input id="aus-inicio" type="date" className={campo} value={form.fechaInicio} onChange={(e) => cambiarTipoOInicio({ fechaInicio: e.target.value })} required />
            </div>
            <div>
              <label className={etiqueta} htmlFor="aus-fin">Hasta (inclusive)</label>
              <input id="aus-fin" type="date" className={campo} value={form.fechaFin} min={form.fechaInicio} onChange={(e) => setForm((p) => ({ ...p, fechaFin: e.target.value }))} required />
            </div>
            {form.tipo === "licencia_medica" && (
              <>
                <div>
                  <label className={etiqueta} htmlFor="aus-folio">Folio de la licencia</label>
                  <input id="aus-folio" className={`${campo} font-mono`} value={form.folioLicencia} onChange={(e) => setForm((p) => ({ ...p, folioLicencia: e.target.value }))} placeholder="Ej: 3-12345678" />
                </div>
                <div>
                  <label className={etiqueta} htmlFor="aus-tipo-lic">Tipo de licencia</label>
                  <select id="aus-tipo-lic" className={campo} value={form.tipoLicencia} onChange={(e) => setForm((p) => ({ ...p, tipoLicencia: e.target.value }))}>
                    {Object.entries(TIPOS_LICENCIA).map(([k, v]) => (
                      <option key={k} value={k}>{k} · {v}</option>
                    ))}
                  </select>
                </div>
              </>
            )}
            <div className="@2xl:col-span-2 @5xl:col-span-4">
              <label className={etiqueta} htmlFor="aus-obs">Observaciones</label>
              <input id="aus-obs" className={campo} value={form.observaciones} onChange={(e) => setForm((p) => ({ ...p, observaciones: e.target.value }))} placeholder="Opcional" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--border-subtle)] pt-3 text-sm">
            <span className="font-mono font-bold">
              {diasCalculados} día{diasCalculados === 1 ? "" : "s"} {regla.computo === "habiles" ? "hábiles" : "corridos"}
            </span>
            <span style={{ color: EFECTO_ETIQUETA[regla.efecto].color }} className="text-[12px] font-semibold">
              {EFECTO_ETIQUETA[regla.efecto].texto}: {EFECTO_ETIQUETA[regla.efecto].ayuda}
            </span>
            {regla.diasLegales && (
              <span className="text-[12px] text-[var(--text-secondary)]">
                La ley da {regla.diasLegales} días {regla.computo === "habiles" ? "hábiles" : "corridos"}.
              </span>
            )}
          </div>
          {[...validacion.errores, ...validacion.advertencias].length > 0 && (
            <ul className="space-y-1 text-[12px]">
              {validacion.errores.map((e) => <li key={e} className="text-[var(--status-error)]">{e}</li>)}
              {validacion.advertencias.map((a) => <li key={a} className="text-[var(--status-warning)]">{a}</li>)}
            </ul>
          )}
          {form.tipo === "licencia_medica" && (
            <p className="text-[12px] text-[var(--text-secondary)]">
              El empleador no paga los días de licencia: el subsidio lo paga la COMPIN o la CCAF (Fonasa), la Isapre, o la mutual si es
              accidente del trabajo o enfermedad profesional. En licencias de 10 días o menos el subsidio parte el cuarto día.
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="submit" disabled={guardando || validacion.errores.length > 0} className="inline-flex items-center gap-2 bg-[var(--text-primary)] px-5 py-2.5 font-mono text-[12px] font-bold uppercase tracking-wider text-[var(--bg-surface)] disabled:opacity-50">
              {guardando && <Loader2 size={14} className="animate-spin" aria-hidden />} Guardar
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
        <B2BKpi etiqueta="En licencia hoy" valor={cargando ? "—" : kpis.enLicenciaHoy} unidad="trabajadores" icono={Stethoscope} />
        <B2BKpi etiqueta="Días de licencia del mes" valor={cargando ? "—" : kpis.diasLicencia} nota="No los remunera la empresa" icono={CalendarRange} />
        <B2BKpi etiqueta="Días sin goce del mes" valor={cargando ? "—" : kpis.diasSinGoce} nota="Se descuentan en la liquidación" icono={Ban} alerta={kpis.diasSinGoce > 0} />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full @md:w-auto">
          <label className={etiqueta} htmlFor="aus-periodo">Mes</label>
          <input id="aus-periodo" type="month" className={`${campo} font-mono`} value={periodo} onChange={(e) => e.target.value && setPeriodo(e.target.value)} />
        </div>
        <div className="relative w-full @md:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
          <input className={`${campo} pl-9`} placeholder="Buscar trabajador o RUT…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar trabajador" />
        </div>
      </div>

      {errorCarga && <div role="alert" className="border border-[var(--status-error)] p-3 text-sm text-[var(--status-error)]">{errorCarga}</div>}

      <B2BPanel className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-[var(--border-default)] text-left text-[10px] text-[var(--text-muted)]">
              <th className="px-3 py-2.5">Trabajador</th>
              <th className="px-3 py-2.5">Tipo</th>
              <th className="px-3 py-2.5">Desde</th>
              <th className="px-3 py-2.5">Hasta</th>
              <th className="px-3 py-2.5 text-right">Días</th>
              <th className="px-3 py-2.5">Efecto</th>
              <th className="px-3 py-2.5" aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-[var(--text-muted)]"><Loader2 className="mx-auto animate-spin" size={18} aria-label="Cargando" /></td></tr>
            ) : delPeriodo.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-[var(--text-muted)]">Sin licencias ni permisos en este mes.</td></tr>
            ) : (
              delPeriodo.map((a) => {
                const r = REGLAS_AUSENCIA[a.tipo];
                const anulada = a.estado === "anulada";
                return (
                  <tr key={a.id} className={`border-b border-[var(--border-subtle)] ${anulada ? "opacity-50" : ""}`}>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold">{a.trabajadorNombre ?? porId.get(a.trabajadorId)?.nombres ?? "—"}</div>
                      <div className="font-mono text-[11px] text-[var(--text-muted)]">{a.trabajadorRut}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div>{r?.etiqueta ?? a.tipo}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {a.tipo === "licencia_medica"
                          ? [a.folioLicencia ? `Folio ${a.folioLicencia}` : "Sin folio", a.tipoLicencia ? TIPOS_LICENCIA[a.tipoLicencia] : ""].filter(Boolean).join(" · ")
                          : r?.baseLegal}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono">{fmtFecha(a.fechaInicio)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono">{fmtFecha(a.fechaFin)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold">{a.dias}</td>
                    <td className="px-3 py-2.5">
                      {anulada ? (
                        <span className="font-mono text-[10px] font-bold uppercase text-[var(--text-muted)]">Anulada</span>
                      ) : (
                        <span className="whitespace-nowrap font-mono text-[10px] font-bold uppercase" style={{ color: r ? EFECTO_ETIQUETA[r.efecto].color : undefined }}>
                          {r ? EFECTO_ETIQUETA[r.efecto].texto : "—"}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {!anulada && a.id && (
                        anulando?.id === a.id ? (
                          <div className="flex items-center justify-end gap-2">
                            <input
                              autoFocus
                              className="w-40 border border-[var(--border-default)] bg-[var(--bg-base)] px-2 py-1 text-[12px]"
                              placeholder="Motivo"
                              value={anulando.motivo}
                              onChange={(e) => setAnulando({ id: a.id!, motivo: e.target.value })}
                              aria-label="Motivo de la anulación"
                            />
                            <button type="button" onClick={confirmarAnulacion} className="text-[12px] font-bold text-[var(--status-error)]">Anular</button>
                            <button type="button" onClick={() => setAnulando(null)} aria-label="Cancelar" className="text-[var(--text-muted)]"><X size={14} /></button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setAnulando({ id: a.id!, motivo: "" })} className="text-[12px] font-semibold text-[var(--text-secondary)] hover:text-[var(--status-error)]">
                            Anular
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </B2BPanel>
    </div>
  );
}
