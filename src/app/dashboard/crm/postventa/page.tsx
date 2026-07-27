"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { motion } from "framer-motion";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { ClienteRepository } from "@/lib/repositories/ClienteRepository";
import type { Cliente } from "@/types/crm";
import { HeadphonesIcon, Search, Plus, X, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";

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
        <div className="p-6 bg-red-50 text-red-700 rounded-md border border-red-200">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

// Plazos de prescripción Art. 18 LGUC (Ley 20.016): 10 años estructural,
// 5 años instalaciones/elementos constructivos, 3 años terminaciones.
type Categoria = "Estructural (10 años)" | "Instalaciones (5 años)" | "Terminaciones (3 años)" | "Otro";
type Prioridad = "Alta" | "Media" | "Baja";
type EstadoTicket = "Abierto" | "En Proceso" | "Resuelto" | "Cerrado";

interface Ticket {
  id: string;
  organizationId: string;
  clienteId: string;
  clienteNombre: string;
  unidad: string;
  categoria: Categoria;
  descripcion: string;
  prioridad: Prioridad;
  estado: EstadoTicket;
  fechaIngreso: string;
}

const hoy = () => new Date().toISOString().slice(0, 10);

function PostventaModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [items, setItems] = useState<Ticket[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Partial<Ticket>>({
    clienteId: "",
    unidad: "",
    categoria: "Terminaciones (3 años)",
    descripcion: "",
    prioridad: "Media",
    estado: "Abierto",
    fechaIngreso: hoy(),
  });

  const cargar = async () => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [tickets, cli] = await Promise.all([
        CRMRepository.getTicketsPostventa(organizationId),
        ClienteRepository.getClientes(organizationId),
      ]);
      setItems(tickets as Ticket[]);
      setClientes(cli);
    } catch (error) {
      console.error("Error cargando tickets de postventa:", error);
      toast.error("No se pudieron cargar los tickets de postventa.");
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
    if (!form.clienteId || !form.descripcion) {
      toast.error("Selecciona un cliente y describe el reclamo.");
      return;
    }
    setSaving(true);
    try {
      const cliente = clientes.find((c) => c.id === form.clienteId);
      await CRMRepository.createTicketPostventa(organizationId, {
        ...form,
        clienteNombre: cliente?.razonSocial ?? "",
      });
      toast.success("Ticket registrado.");
      setShowForm(false);
      setForm({
        clienteId: "",
        unidad: "",
        categoria: "Terminaciones (3 años)",
        descripcion: "",
        prioridad: "Media",
        estado: "Abierto",
        fechaIngreso: hoy(),
      });
      cargar();
    } catch (error) {
      console.error("Error guardando ticket:", error);
      toast.error("No se pudo guardar el ticket.");
    } finally {
      setSaving(false);
    }
  };

  const cambiarEstado = async (t: Ticket, estado: EstadoTicket) => {
    try {
      await CRMRepository.updateTicketEstado(t.id, estado);
      setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, estado } : x)));
      toast.success(`Ticket de ${t.clienteNombre} → ${estado}.`);
    } catch (error) {
      console.error("Error actualizando ticket:", error);
      toast.error("No se pudo actualizar el estado.");
    }
  };

  const filtered = items.filter((t) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return t.clienteNombre?.toLowerCase().includes(q) || t.unidad?.toLowerCase().includes(q);
  });

  const kpis = useMemo(() => {
    const abiertos = items.filter((t) => t.estado === "Abierto" || t.estado === "En Proceso");
    const altaPrioridad = abiertos.filter((t) => t.prioridad === "Alta").length;
    const resueltos = items.filter((t) => t.estado === "Resuelto" || t.estado === "Cerrado").length;
    return { total: items.length, abiertos: abiertos.length, altaPrioridad, resueltos };
  }, [items]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <HeadphonesIcon size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Tickets Abiertos</p>
              <p className="text-2xl font-black tracking-tight mt-1">{loading ? "—" : kpis.abiertos}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-amber-500/20 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <AlertTriangle size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Prioridad Alta</p>
              <p className="text-3xl font-black text-amber-500 tracking-tight mt-1">{loading ? "—" : kpis.altaPrioridad}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Resueltos</p>
              <p className="text-3xl font-black tracking-tight mt-1">{loading ? "—" : kpis.resueltos}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por cliente o unidad…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all shadow-inner text-[var(--text-primary)]"
          />
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-2 px-4 py-2.5 bg-[var(--primary)] text-white rounded-xl font-bold text-[13px] flex-shrink-0"
        >
          {showForm ? <X size={16} /> : <Plus size={16} />}
          {showForm ? "Cancelar" : "Nuevo Ticket"}
        </button>
      </div>

      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleGuardar}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-5"
        >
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
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Unidad / Proyecto</label>
            <input
              type="text"
              value={form.unidad}
              onChange={(e) => setForm((f) => ({ ...f, unidad: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Categoría (Art. 18 LGUC)</label>
            <select
              value={form.categoria}
              onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value as Categoria }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="Estructural (10 años)">Estructural (10 años)</option>
              <option value="Instalaciones (5 años)">Instalaciones (5 años)</option>
              <option value="Terminaciones (3 años)">Terminaciones (3 años)</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Prioridad</label>
            <select
              value={form.prioridad}
              onChange={(e) => setForm((f) => ({ ...f, prioridad: e.target.value as Prioridad }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="Alta">Alta</option>
              <option value="Media">Media</option>
              <option value="Baja">Baja</option>
            </select>
          </div>
          <div>
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha de Ingreso</label>
            <input
              type="date"
              value={form.fechaIngreso}
              onChange={(e) => setForm((f) => ({ ...f, fechaIngreso: e.target.value }))}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block mb-1.5 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Descripción del Reclamo</label>
            <textarea
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              rows={2}
              className="w-full px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--primary)] text-white rounded-xl font-bold text-[13px] disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Guardar Ticket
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
          <table className="w-full text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Cliente", "Unidad", "Categoría", "Prioridad", "Ingreso", "Estado"].map((h) => (
                  <th key={h} className="px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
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
                    Cargando tickets...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((t) => (
                <tr key={t.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)]">{t.clienteNombre}</td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)]">{t.unidad || "—"}</td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)]">{t.categoria}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider rounded-md border ${
                      t.prioridad === "Alta"
                        ? "bg-red-500/10 text-red-500 border-red-500/20"
                        : t.prioridad === "Media"
                        ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                        : "bg-zinc-500/10 text-zinc-500 border-zinc-500/20"
                    }`}>
                      {t.prioridad}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono">
                    {t.fechaIngreso ? new Date(t.fechaIngreso).toLocaleDateString("es-CL") : "—"}
                  </td>
                  <td className="px-6 py-4">
                    <select
                      value={t.estado}
                      onChange={(e) => cambiarEstado(t, e.target.value as EstadoTicket)}
                      className={`px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border bg-transparent ${
                        t.estado === "Resuelto" || t.estado === "Cerrado"
                          ? "text-emerald-600 border-emerald-500/20"
                          : "text-amber-600 border-amber-500/20"
                      }`}
                    >
                      <option value="Abierto">Abierto</option>
                      <option value="En Proceso">En Proceso</option>
                      <option value="Resuelto">Resuelto</option>
                      <option value="Cerrado">Cerrado</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              {items.length === 0
                ? "No hay tickets de postventa registrados."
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
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Postventa</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Gestión de tickets, reclamos y garantías de construcción (Art. 18 LGUC).</p>
        </div>
        <PostventaModule />
      </div>
    </LocalErrorBoundary>
  );
}
