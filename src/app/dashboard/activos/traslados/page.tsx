"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import { motion } from "framer-motion";
import { activosRepository } from "@/lib/repositories/ActivosRepository";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { usePartidasProyecto } from "@/hooks/usePartidasProyecto";
import { SelectorPartida } from "@/components/abastecimiento/SelectorPartida";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { MapPin, Search, Plus, X, Loader2, Truck, PackageCheck } from "lucide-react";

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
          <h2 className="font-bold text-titulo">Error en el módulo</h2>
          <p className="text-cuerpo">{mensajeErrorUsuario(this.state.error, "Esta sección tuvo un problema al mostrarse. Recarga la página para reintentar.")}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

// Tipos consolidados en @/types/activos (07-ago-2026). Esta página declaraba
// su propia `MaquinariaLite` mientras `activos/maquinaria` declaraba una
// `Maquinaria` completa: dos definiciones de la misma entidad que se podían
// desincronizar en silencio. Ahora `MaquinariaLite` se deriva de `Maquinaria`
// con Pick<>, así que renombrar un campo rompe aquí en vez de pasar inadvertido.
import type {
  MaquinariaLite,
  Traslado,
  TrasladoInput,
  EstadoTraslado,
} from "@/types/activos";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

interface ProyectoLite { id: string; nombre: string; }

const hoy = () => fechaISOLocal();

function TrasladosModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [items, setItems] = useState<Traslado[]>([]);
  const [maquinaria, setMaquinaria] = useState<MaquinariaLite[]>([]);
  const [proyectos, setProyectos] = useState<ProyectoLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  // Costeo opcional del uso del equipo (horas x tarifa -> partida -> Cost Ledger).
  const [horasTxt, setHorasTxt] = useState("");
  const [precioHoraTxt, setPrecioHoraTxt] = useState("");

  /**
   * El formulario ya reunía todos los campos de un traslado salvo los dos
   * desnormalizados (`maquinariaLabel`, `proyectoNombre`), que se resuelven al
   * guardar. Se tipa como esa diferencia exacta en vez de `Partial<Traslado>`:
   * con `Partial` el compilador aceptaba guardar un traslado sin máquina ni
   * proyecto.
   */
  const [form, setForm] = useState<
    Omit<TrasladoInput, "maquinariaLabel" | "proyectoNombre">
  >({
    maquinariaId: "",
    proyectoId: "",
    fechaTraslado: hoy(),
    responsable: "",
    estado: "En Tránsito",
    observaciones: "",
  });

  const { partidas, loading: cargandoPartidas } = usePartidasProyecto(
    form.proyectoId || null,
  );

  const cargar = async () => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [traslados, maq, proys] = await Promise.all([
        activosRepository.listTraslados(organizationId),
        activosRepository.listMaquinaria(organizationId),
        projectApplicationService.listByOrganization(organizationId),
      ]);
      setItems(traslados);
      setMaquinaria(maq);
      setProyectos(proys.map((p) => ({ id: p.id, nombre: p.nombre })));
    } catch (error) {
      console.error("Error cargando traslados:", error);
      toast.error("No se pudieron cargar los traslados de maquinaria.");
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
    if (!form.maquinariaId || !form.proyectoId) {
      toast.error("Selecciona la máquina y el proyecto de destino.");
      return;
    }
    const horas = horasTxt.trim() === "" ? undefined : Number(horasTxt.replace(",", "."));
    const precioHora =
      precioHoraTxt.trim() === "" ? undefined : Number(precioHoraTxt.replace(",", "."));
    if (horas !== undefined && (!Number.isFinite(horas) || horas <= 0)) {
      toast.error("Las horas de uso deben ser un número mayor a 0.");
      return;
    }
    if (precioHora !== undefined && (!Number.isFinite(precioHora) || precioHora < 0)) {
      toast.error("La tarifa por hora no es válida.");
      return;
    }
    if (horas !== undefined && !form.partidaId) {
      toast.error("Para imputar costo selecciona la partida del presupuesto.");
      return;
    }
    setSaving(true);
    try {
      const maq = maquinaria.find((m) => m.id === form.maquinariaId);
      const proy = proyectos.find((p) => p.id === form.proyectoId);
      const guardado = await activosRepository.saveTraslado(organizationId, {
        ...form,
        horas,
        precioHora,
        partidaId: horas !== undefined ? form.partidaId : undefined,
        maquinariaLabel: maq ? `${maq.patente} · ${maq.marcaModelo}` : "",
        proyectoNombre: proy?.nombre ?? "",
      });
      if (guardado.errorImputacion) {
        toast.warning(
          `Traslado registrado, pero el costo NO se imputó: ${guardado.errorImputacion}`,
        );
      } else if (horas !== undefined && form.partidaId) {
        toast.success("Traslado registrado y costo de equipo imputado a la partida.");
      } else {
        toast.success("Traslado registrado.");
      }
      setHorasTxt("");
      setPrecioHoraTxt("");
      setShowForm(false);
      setForm({
        maquinariaId: "",
        proyectoId: "",
        fechaTraslado: hoy(),
        responsable: "",
        estado: "En Tránsito",
        observaciones: "",
        partidaId: undefined,
      });
      cargar();
    } catch (error) {
      console.error("Error guardando traslado:", error);
      toast.error("No se pudo guardar el traslado.");
    } finally {
      setSaving(false);
    }
  };

  const cambiarEstado = async (t: Traslado, estado: EstadoTraslado) => {
    try {
      await activosRepository.updateTrasladoEstado(t.id, estado);
      setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, estado } : x)));
      toast.success(`${t.maquinariaLabel} → ${estado}.`);
    } catch (error) {
      console.error("Error actualizando traslado:", error);
      toast.error("No se pudo actualizar el estado.");
    }
  };

  const filtered = items.filter((t) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return t.maquinariaLabel?.toLowerCase().includes(q) || t.proyectoNombre?.toLowerCase().includes(q);
  });

  const kpis = useMemo(() => {
    const enFaena = items.filter((t) => t.estado === "En Faena").length;
    const enTransito = items.filter((t) => t.estado === "En Tránsito").length;
    return { total: items.length, enFaena, enTransito };
  }, [items]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 @2xl:grid-cols-3 gap-4 @xl:gap-6">
        <B2BPanel relleno="amplio">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)] flex items-center justify-center">
              <MapPin size={24} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Total Traslados</p>
              <p className="text-titulo font-black tracking-tight mt-2">{loading ? "—" : kpis.total}</p>
            </div>
          </div>
        </B2BPanel>
        <B2BPanel relleno="amplio">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] flex items-center justify-center">
              <PackageCheck size={24} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">En Faena</p>
              <p className="text-titulo font-black tracking-tight mt-2">{loading ? "—" : kpis.enFaena}</p>
            </div>
          </div>
        </B2BPanel>
        <B2BPanel relleno="amplio" className="border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
              <Truck size={24} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--status-warning)_80%,transparent)]">En Tránsito</p>
              <p className="text-titulo font-black text-[var(--status-warning)] tracking-tight mt-2">{loading ? "—" : kpis.enTransito}</p>
            </div>
          </div>
        </B2BPanel>
      </div>

      <div className="flex flex-col @xl:flex-row gap-4 items-start @xl:items-center justify-between">
        <div className="relative w-full @xl:w-96">
          <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input aria-label="Buscar por máquina o proyecto…"
            type="text"
            placeholder="Buscar por máquina o proyecto…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2 text-caption font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-colors shadow-inner text-[var(--text-primary)]"
          />
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-2 px-4 py-2 bg-[var(--text-primary)] text-[var(--bg-surface)] font-bold text-caption flex-shrink-0"
        >
          {showForm ? <X size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
          {showForm ? "Cancelar" : "Nuevo Traslado"}
        </button>
      </div>

      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleGuardar}
          className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl p-4 @xl:p-6 grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-6"
        >
          <div>
            <label htmlFor="traslados-maquina-equipo" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Máquina / Equipo</label>
            <select id="traslados-maquina-equipo"
              value={form.maquinariaId}
              onChange={(e) => setForm((f) => ({ ...f, maquinariaId: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            >
              <option value="">Selecciona una máquina…</option>
              {maquinaria.map((m) => (
                <option key={m.id} value={m.id}>{m.patente} · {m.marcaModelo}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="traslados-proyecto-destino" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Proyecto Destino</label>
            <select id="traslados-proyecto-destino"
              value={form.proyectoId}
              onChange={(e) =>
                setForm((f) => ({ ...f, proyectoId: e.target.value, partidaId: undefined }))
              }
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            >
              <option value="">Selecciona un proyecto…</option>
              {proyectos.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="traslados-fecha-de-traslado" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha de Traslado</label>
            <input id="traslados-fecha-de-traslado"
              type="date"
              value={form.fechaTraslado}
              onChange={(e) => setForm((f) => ({ ...f, fechaTraslado: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label htmlFor="traslados-responsable" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Responsable</label>
            <input id="traslados-responsable"
              type="text"
              value={form.responsable}
              onChange={(e) => setForm((f) => ({ ...f, responsable: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="@xl:col-span-2">
            <label htmlFor="traslados-observaciones" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Observaciones</label>
            <input id="traslados-observaciones"
              type="text"
              value={form.observaciones}
              onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label htmlFor="traslados-horas-de-uso-opcional" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Horas de uso (opcional)</label>
            <input id="traslados-horas-de-uso-opcional"
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              value={horasTxt}
              onChange={(e) => setHorasTxt(e.target.value)}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label htmlFor="traslados-tarifa-por-hora-neto-clp-vacio-ficha" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Tarifa por hora, neto CLP (vacío = ficha)</label>
            <input id="traslados-tarifa-por-hora-neto-clp-vacio-ficha"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={precioHoraTxt}
              onChange={(e) => setPrecioHoraTxt(e.target.value)}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
            {horasTxt && precioHoraTxt && Number(precioHoraTxt) > 0 && Number(horasTxt) > 0 && (
              <p className="mt-2 text-caption text-[var(--text-muted)]">
                Costo estimado: {formatCLP(Math.round(Number(horasTxt.replace(",", ".")) * Number(precioHoraTxt.replace(",", "."))))}
              </p>
            )}
          </div>
          <div>
            <label className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Partida a imputar</label>
            <SelectorPartida
              partidas={partidas}
              value={form.partidaId}
              onChange={(id) => setForm((f) => ({ ...f, partidaId: id }))}
              loading={cargandoPartidas}
              disabled={!form.proyectoId}
              placeholder="Sin partida (no imputa costo)"
              style={{ padding: "10px 12px", fontSize: "var(--tipo-caption)", borderRadius: 12 }}
            />
          </div>
          <div className="@xl:col-span-2 @4xl:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 px-6 py-4 bg-[var(--text-primary)] text-[var(--bg-surface)] font-bold text-caption disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Guardar Traslado
            </button>
          </div>
        </motion.form>
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden "
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Máquina", "Proyecto", "Fecha", "Responsable", "Estado"].map((h) => (
                  <th key={h} className="px-6 py-4 font-mono text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-[var(--text-muted)]">
                    <Loader2 size={18} aria-hidden className="animate-spin inline-block mr-2" />
                    Cargando traslados...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((t) => (
                <tr key={t.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="px-6 py-4 text-caption font-bold text-[var(--text-primary)] min-w-[160px]">{t.maquinariaLabel}</td>
                  <td className="px-6 py-4 text-caption text-[var(--text-secondary)] break-words">{t.proyectoNombre}</td>
                  <td className="px-6 py-4 text-caption text-[var(--text-secondary)] font-mono whitespace-nowrap">
                    {formatFechaCL(t.fechaTraslado)}
                  </td>
                  <td className="px-6 py-4 text-caption text-[var(--text-secondary)]">{t.responsable || "—"}</td>
                  <td className="px-6 py-4">
                    <select
                      value={t.estado}
                      onChange={(e) => cambiarEstado(t, e.target.value as EstadoTraslado)}
                      className={`px-2 py-1 text-caption font-extrabold uppercase tracking-[0.05em] rounded-md border bg-transparent ${
                        t.estado === "En Faena"
                          ? "text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                          : t.estado === "Devuelto"
                          ? "text-[var(--text-muted)] border-[color-mix(in_srgb,var(--border-strong)_20%,transparent)]"
                          : "text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                      }`}
                    >
                      <option value="En Tránsito">En Tránsito</option>
                      <option value="En Faena">En Faena</option>
                      <option value="Devuelto">Devuelto</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-caption">
              {items.length === 0
                ? "No hay traslados de maquinaria registrados."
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
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <EncabezadoPagina
          seccion="Activos y maquinaria"
          icono={MapPin}
          titulo="Traslados y asignaciones"
          descripcion="Control de qué máquina está operando en qué proyecto o faena."
        />
        <TrasladosModule />
      </div>
    </LocalErrorBoundary>
  );
}
