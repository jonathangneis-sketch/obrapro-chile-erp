"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { formatFechaCL, fechaISOLocal } from "@/lib/utils/fechaChile";
import { motion } from "framer-motion";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { ClienteRepository } from "@/lib/repositories/ClienteRepository";
import type { Cliente } from "@/types/crm";
import { FileSpreadsheet, Search, Plus, X, Loader2, CheckCircle2, Clock3, Link2 } from "lucide-react";

interface ErrorBoundaryProps { children: React.ReactNode; }
interface ErrorBoundaryState { hasError: boolean; error: Error | null; }

class LocalErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] rounded-md border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)]">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

type EstadoPropuesta = "Borrador" | "Enviada" | "Aceptada" | "Rechazada" | "Vencida";

// El estado se guarda en el vocabulario canónico del dominio (MAYÚSCULAS) para
// que el cotizador y el Hub Comercial lean lo mismo. "Vencida" no se guarda:
// se deriva de la fecha de validez de una propuesta enviada.
const ESTADO_A_CANON = { Borrador: "EN_PREPARACION", Enviada: "ENVIADA", Aceptada: "APROBADA", Rechazada: "RECHAZADA" } as const;
const CANON_A_ESTADO: Record<string, EstadoPropuesta> = { EN_PREPARACION: "Borrador", ENVIADA: "Enviada", APROBADA: "Aceptada", RECHAZADA: "Rechazada" };
function estadoVisible(canon: string, fechaValidez?: string): EstadoPropuesta {
  const base = CANON_A_ESTADO[canon] ?? "Borrador";
  if (base === "Enviada" && fechaValidez && fechaValidez < fechaISOLocal()) return "Vencida";
  return base;
}

interface Propuesta {
  id: string;
  organizationId: string;
  oportunidadId?: string;
  clienteId: string;
  clienteNombre: string;
  proyecto: string;
  montoTotal: number;
  fechaEnvio: string;
  fechaValidez: string;
  estado: EstadoPropuesta;
  descripcion: string;
}

const fmt = (n: number) => formatCLP(n);
// Fecha local (no UTC): después de las ~20:00 en Chile toISOString() ya da el día siguiente.
const hoy = () => fechaISOLocal();

function PropuestasModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  const searchParams = useSearchParams();
  const oportunidadId = searchParams.get("oportunidadId");

  const [items, setItems] = useState<Propuesta[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Partial<Propuesta>>({
    oportunidadId: undefined,
    clienteId: "",
    proyecto: "",
    montoTotal: undefined,
    fechaEnvio: hoy(),
    fechaValidez: "",
    estado: "Enviada",
    descripcion: "",
  });

  const cargar = async () => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [props, cli] = await Promise.all([
        CRMRepository.getAllPropuestas() as unknown as Promise<Propuesta[]>,
        ClienteRepository.getClientes(organizationId),
      ]);
      setItems(props.map((p) => ({ ...p, estado: estadoVisible(p.estado as string, p.fechaValidez) })));
      setClientes(cli);

      if (oportunidadId) {
        const clienteNombre = searchParams.get("cliente") ?? "";
        const proyecto = searchParams.get("proyecto") ?? "";
        const monto = Number(searchParams.get("monto") ?? 0);
        const clienteMatch = cli.find(
          (c) => c.razonSocial.trim().toLowerCase() === clienteNombre.trim().toLowerCase(),
        );
        if (!clienteMatch) {
          toast.info(`"${clienteNombre}" no está en tu cartera de clientes — selecciónalo o créalo antes de guardar.`);
        }
        setForm({
          oportunidadId,
          clienteId: clienteMatch?.id ?? "",
          proyecto,
          montoTotal: monto || undefined,
          fechaEnvio: hoy(),
          fechaValidez: "",
          estado: "Enviada",
          descripcion: "",
        });
        setShowForm(true);
      }
    } catch (error) {
      console.error("Error cargando propuestas:", error);
      toast.error("No se pudieron cargar las cotizaciones.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading || !organizationId || isAnonymous) return;
    if (!form.clienteId || !form.montoTotal || form.montoTotal <= 0) {
      toast.error("Selecciona un cliente e ingresa el monto de la propuesta.");
      return;
    }
    setSaving(true);
    try {
      const cliente = clientes.find((c: Cliente) => c.id === form.clienteId);
       
      await CRMRepository.createPropuesta({
        ...form,
        clienteNombre: cliente?.razonSocial ?? "",
        cliente: { nombre: cliente?.razonSocial ?? "", rut: cliente?.rut, contacto: "" },
        precioVenta: form.montoTotal,
        estado: ESTADO_A_CANON[form.estado as keyof typeof ESTADO_A_CANON] ?? "ENVIADA",
      } as any);
      toast.success("Propuesta registrada.");
      setShowForm(false);
      setForm({
        oportunidadId: undefined,
        clienteId: "",
        proyecto: "",
        montoTotal: undefined,
        fechaEnvio: hoy(),
        fechaValidez: "",
        estado: "Enviada",
        descripcion: "",
      });
      cargar();
    } catch (error) {
      console.error("Error guardando propuesta:", error);
      toast.error("No se pudo guardar la propuesta.");
    } finally {
      setSaving(false);
    }
  };

  const cambiarEstado = async (p: Propuesta, estado: EstadoPropuesta) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await CRMRepository.updatePropuesta(p.id, { estado: ESTADO_A_CANON[estado as keyof typeof ESTADO_A_CANON] ?? "ENVIADA", actualizadoEn: new Date().toISOString() });
      setItems((prev) => prev.map((x) => (x.id === p.id ? { ...x, estado } : x)));
      // Mantener el pipeline coherente: aceptar/rechazar la propuesta mueve su oportunidad.
      let aviso = "";
      if (p.oportunidadId && (estado === "Aceptada" || estado === "Rechazada")) {
        try {
          await CRMRepository.updateOportunidadEtapa(p.oportunidadId, estado === "Aceptada" ? "contrato_firmado" : "perdido");
        } catch (e) {
          console.error("No se pudo actualizar la oportunidad vinculada:", e);
          aviso = " (no se pudo actualizar la oportunidad vinculada en el pipeline)";
        }
      }
      toast.success(`Propuesta de ${p.clienteNombre} → ${estado}.${aviso}`);
    } catch (error) {
      console.error("Error actualizando propuesta:", error);
      toast.error("No se pudo actualizar el estado.");
    }
  };

  const filtered = items.filter((p) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return p.clienteNombre?.toLowerCase().includes(q) || p.proyecto?.toLowerCase().includes(q);
  });

  const kpis = useMemo(() => {
    const enviadas = items.filter((p) => p.estado === "Enviada");
    const aceptadas = items.filter((p) => p.estado === "Aceptada");
    const montoEnviado = enviadas.reduce((sum, p) => sum + p.montoTotal, 0);
    return { total: items.length, pendientes: enviadas.length, aceptadas: aceptadas.length, montoEnviado };
  }, [items]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 @2xl:grid-cols-2 @5xl:grid-cols-3 gap-4 @xl:gap-6">
        <div className="min-w-0 bg-[var(--bg-surface)] p-5 @md:p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] flex items-center justify-center">
              <FileSpreadsheet size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Total Propuestas</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : kpis.total}</p>
            </div>
          </div>
        </div>
        <div className="min-w-0 bg-[var(--bg-surface)] p-5 @md:p-6 rounded-2xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
              <Clock3 size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--status-warning)_80%,transparent)]">En Espera de Respuesta</p>
              <p className="text-3xl font-black text-[var(--status-warning)] tracking-tight mt-1">{loading ? "—" : kpis.pendientes}</p>
            </div>
          </div>
        </div>
        <div className="min-w-0 bg-[var(--bg-surface)] p-5 @md:p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
              <CheckCircle2 size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Monto en Espera</p>
              <p className="break-words text-2xl font-black tracking-tight tabular-nums mt-1">{loading ? "—" : fmt(kpis.montoEnviado)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col @2xl:flex-row gap-4 items-start @2xl:items-center justify-between">
        <div className="relative w-full @2xl:w-96 @2xl:max-w-[60%]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por cliente o proyecto…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all shadow-inner text-[var(--text-primary)]"
          />
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-2 px-4 py-2.5 bg-[var(--primary)] text-[var(--bg-surface)] rounded-xl font-bold text-[13px] flex-shrink-0"
        >
          {showForm ? <X size={16} /> : <Plus size={16} />}
          {showForm ? "Cancelar" : "Nueva Propuesta"}
        </button>
      </div>

      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleGuardar}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @md:p-6 grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-5"
        >
          {form.oportunidadId && (
            <div className="@xl:col-span-2 @4xl:col-span-3 flex items-center gap-2 text-[12px] font-bold text-[var(--primary)] bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-xl px-4 py-2.5">
              <Link2 size={14} className="shrink-0" /> Generada desde una oportunidad del Pipeline Comercial — se guardará el enlace.
            </div>
          )}
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Cliente</label>
            <select
              value={form.clienteId}
              onChange={(e) => setForm((f) => ({ ...f, clienteId: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            >
              <option value="">Selecciona un cliente…</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>{c.razonSocial}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Proyecto / Referencia</label>
            <input
              type="text"
              value={form.proyecto}
              onChange={(e) => setForm((f) => ({ ...f, proyecto: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Monto (CLP)</label>
            <input
              type="number"
              value={form.montoTotal ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, montoTotal: Number(e.target.value) }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha de Envío</label>
            <input
              type="date"
              value={form.fechaEnvio}
              onChange={(e) => setForm((f) => ({ ...f, fechaEnvio: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Válida Hasta</label>
            <input
              type="date"
              value={form.fechaValidez}
              onChange={(e) => setForm((f) => ({ ...f, fechaValidez: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="@xl:col-span-2 @4xl:col-span-3">
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Descripción</label>
            <textarea
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              rows={2}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="@xl:col-span-2 @4xl:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--primary)] text-[var(--bg-surface)] rounded-xl font-bold text-[13px] disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Guardar Propuesta
            </button>
          </div>
        </motion.form>
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.02)]"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Cliente", "Proyecto", "Envío", "Válida Hasta", "Monto", "Estado"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[var(--text-muted)]">
                    <Loader2 size={18} className="animate-spin inline-block mr-2" />
                    Cargando propuestas...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((p) => (
                <tr key={p.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)]">{p.clienteNombre}</td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)]">{p.proyecto || "—"}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                    {formatFechaCL(p.fechaEnvio)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                    {formatFechaCL(p.fechaValidez)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-[13px] font-bold text-[var(--text-primary)] font-mono tabular-nums">{fmt(p.montoTotal)}</td>
                  <td className="px-6 py-4">
                    <select
                      value={p.estado}
                      onChange={(e) => cambiarEstado(p, e.target.value as EstadoPropuesta)}
                      className={`px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border bg-transparent ${
                        p.estado === "Aceptada"
                          ? "text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                          : p.estado === "Rechazada" || p.estado === "Vencida"
                          ? "text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]"
                          : "text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                      }`}
                    >
                      <option value="Borrador">Borrador</option>
                      <option value="Enviada">Enviada</option>
                      <option value="Aceptada">Aceptada</option>
                      <option value="Rechazada">Rechazada</option>
                      {p.estado === "Vencida" && <option value="Vencida" disabled>Vencida</option>}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              {items.length === 0
                ? "Todavía no hay propuestas comerciales registradas."
                : "No se encontraron resultados con esos filtros."}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <div className="p-4 @xl:p-6 @3xl:p-8 max-w-7xl mx-auto">
        <div className="mb-6 @xl:mb-8">
          <h1 className="break-words text-2xl @md:text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Cotizaciones y Propuestas</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Generador de propuestas comerciales y seguimiento de aceptación.</p>
        </div>
        <Suspense fallback={null}>
          <PropuestasModule />
        </Suspense>
      </div>
    </LocalErrorBoundary>
  );
}
