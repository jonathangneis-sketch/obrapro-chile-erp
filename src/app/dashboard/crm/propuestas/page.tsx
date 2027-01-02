"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { formatFechaCL, fechaISOLocal } from "@/lib/utils/fechaChile";
import { motion } from "framer-motion";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { ClienteRepository } from "@/lib/repositories/ClienteRepository";
import type { Cliente } from "@/types/crm";
import { esRutValido, formatearRut, normalizarRut } from "@/lib/rut";
import { FileSpreadsheet, Search, Plus, X, Loader2, CheckCircle2, Clock3, Link2 } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BKpi } from "@/components/b2b";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BInput } from "@/components/b2b/B2BInput";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { crearProyectoDesdePropuestaAction } from "@/app/actions/proyectoDesdeOrigenActions";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { totalConIvaDesdeNetoOportunidad } from "@/lib/domain/crm/montoPropuesta";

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
  /** Proyecto creado desde esta propuesta aceptada (lo anota el servidor). */
  proyectoId?: string;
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
  const { user, sesion, loading: authLoading , isAnonymous } = useAuth();
  const router = useRouter();
  const organizationId = sesion?.organizationId;
  const searchParams = useSearchParams();
  const oportunidadId = searchParams.get("oportunidadId");

  const [items, setItems] = useState<Propuesta[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nuevoCliente, setNuevoCliente] = useState(false);
  const [clienteForm, setClienteForm] = useState({ razonSocial: "", rut: "", email: "", telefono: "" });
  const [creandoCliente, setCreandoCliente] = useState(false);
  const [propuestaParaProyecto, setPropuestaParaProyecto] = useState<Propuesta | null>(null);
  const [creandoProyecto, setCreandoProyecto] = useState(false);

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
        // El embudo envía el neto; el formulario pide el total con IVA.
        const montoTotalConIva = totalConIvaDesdeNetoOportunidad(searchParams.get("monto"));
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
          montoTotal: montoTotalConIva,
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

  const handleCrearCliente = async () => {
    if (!organizationId) return;
    const razonSocial = clienteForm.razonSocial.trim();
    if (!razonSocial) {
      toast.error("Escribe el nombre o razón social del cliente.");
      return;
    }
    if (!esRutValido(clienteForm.rut)) {
      toast.error("El RUT no es válido. Revisa el número y el dígito verificador.");
      return;
    }
    setCreandoCliente(true);
    try {
      const creado = await ClienteRepository.crearCliente(organizationId, {
        razonSocial,
        rut: normalizarRut(clienteForm.rut) ?? clienteForm.rut,
        tipo: "Empresa",
        email: clienteForm.email.trim(),
        telefono: clienteForm.telefono.trim(),
        contactoPrincipal: "",
        comuna: "",
      });
      setClientes((prev) => [creado, ...prev]);
      setForm((f) => ({ ...f, clienteId: creado.id }));
      setClienteForm({ razonSocial: "", rut: "", email: "", telefono: "" });
      setNuevoCliente(false);
      toast.success(`Cliente "${creado.razonSocial}" creado y seleccionado.`);
    } catch (error) {
      toast.error(mensajeErrorUsuario(error, "No se pudo crear el cliente. Inténtalo de nuevo."));
    } finally {
      setCreandoCliente(false);
    }
  };

  const handleCrearProyecto = async () => {
    const p = propuestaParaProyecto;
    if (!p || !user) return;
    setCreandoProyecto(true);
    try {
      const idToken = await user.getIdToken();
      const res = await crearProyectoDesdePropuestaAction({ idToken, propuestaId: p.id });
      if (!res.success) {
        toast.error(
          res.error,
          res.upgrade ? { action: { label: "Ver planes", onClick: () => router.push("/dashboard/billing") } } : undefined,
        );
        return;
      }
      setItems((prev) => prev.map((x) => (x.id === p.id ? { ...x, proyectoId: res.proyectoId } : x)));
      setPropuestaParaProyecto(null);
      toast.success(res.yaExistia ? "Esta propuesta ya tenía su proyecto." : "Proyecto creado desde la propuesta.", {
        description: res.avisos.length > 0 ? res.avisos.join(" ") : undefined,
        action: { label: "Ver proyecto", onClick: () => router.push(`/dashboard/proyectos/${res.proyectoId}/resumen`) },
      });
    } catch (error) {
      toast.error(mensajeErrorUsuario(error, "No se pudo crear el proyecto. Inténtalo de nuevo."));
    } finally {
      setCreandoProyecto(false);
    }
  };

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
      } as unknown as Parameters<typeof CRMRepository.createPropuesta>[0]);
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
        <B2BKpi className="min-w-0" etiqueta="Total propuestas" icono={FileSpreadsheet} valor={loading ? "—" : kpis.total} />
        <B2BKpi className="min-w-0" etiqueta="En espera de respuesta" icono={Clock3} valor={loading ? "—" : kpis.pendientes} />
        <B2BKpi className="min-w-0" etiqueta="Monto en espera" icono={CheckCircle2} valor={loading ? "—" : fmt(kpis.montoEnviado)} />
      </div>

      <div className="flex flex-col @2xl:flex-row gap-4 items-start @2xl:items-center justify-between">
        <div className="relative w-full @2xl:w-96 @2xl:max-w-[60%]">
          <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por cliente o proyecto…"
            aria-label="Buscar por cliente o proyecto"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2 text-caption font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-colors shadow-inner text-[var(--text-primary)]"
          />
        </div>
        <B2BButton
          onClick={() => setShowForm((v) => !v)}
          className="flex flex-shrink-0"
        >
          {showForm ? <X size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
          {showForm ? "Cancelar" : "Nueva Propuesta"}
        </B2BButton>
      </div>

      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleGuardar}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @md:p-6 grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-6"
        >
          {form.oportunidadId && (
            <div className="@xl:col-span-2 @4xl:col-span-3 flex items-center gap-2 text-caption font-bold text-[var(--primary)] bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-xl px-4 py-2">
              <Link2 size={14} className="shrink-0" aria-hidden /> Generada desde una oportunidad del Pipeline Comercial — se guardará el enlace.
            </div>
          )}
          <div>
            <label htmlFor="propuestas-cliente" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Cliente</label>
            <select id="propuestas-cliente"
              value={form.clienteId}
              onChange={(e) => setForm((f) => ({ ...f, clienteId: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            >
              <option value="">Selecciona un cliente…</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>{c.razonSocial}</option>
              ))}
            </select>
            <B2BButton
              type="button"
              variant="ghost"
              onClick={() => setNuevoCliente((v) => !v)}
              aria-expanded={nuevoCliente}
              className="mt-2"
            >
              {nuevoCliente ? "Cancelar nuevo cliente" : "+ Nuevo cliente"}
            </B2BButton>
            {nuevoCliente && (
              <div
                className="mt-2 space-y-2 p-4"
                style={{ border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)", background: "var(--bg-base)" }}
              >
                <B2BInput
                  type="text"
                  aria-label="Razón social del cliente"
                  placeholder="Nombre o razón social"
                  value={clienteForm.razonSocial}
                  onChange={(e) => setClienteForm((c) => ({ ...c, razonSocial: e.target.value }))}
                />
                <B2BInput
                  type="text"
                  aria-label="RUT del cliente"
                  placeholder="RUT (ej: 76.123.456-7)"
                  value={clienteForm.rut}
                  onChange={(e) => setClienteForm((c) => ({ ...c, rut: e.target.value }))}
                  onBlur={() => setClienteForm((c) => ({ ...c, rut: esRutValido(c.rut) ? formatearRut(c.rut) : c.rut }))}
                />
                <B2BInput
                  type="email"
                  aria-label="Correo del cliente (opcional)"
                  placeholder="Correo (opcional)"
                  value={clienteForm.email}
                  onChange={(e) => setClienteForm((c) => ({ ...c, email: e.target.value }))}
                />
                <B2BInput
                  type="tel"
                  aria-label="Teléfono del cliente (opcional)"
                  placeholder="Teléfono (opcional)"
                  value={clienteForm.telefono}
                  onChange={(e) => setClienteForm((c) => ({ ...c, telefono: e.target.value }))}
                />
                <B2BButton type="button" onClick={handleCrearCliente} disabled={creandoCliente}>
                  {creandoCliente ? "Creando…" : "Crear cliente"}
                </B2BButton>
              </div>
            )}
          </div>
          <div>
            <label htmlFor="propuestas-proyecto-referencia" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Proyecto / Referencia</label>
            <input id="propuestas-proyecto-referencia"
              type="text"
              value={form.proyecto}
              onChange={(e) => setForm((f) => ({ ...f, proyecto: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label htmlFor="propuestas-monto-clp" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Monto total con IVA (CLP)</label>
            <input id="propuestas-monto-clp"
              type="number"
              value={form.montoTotal ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, montoTotal: Number(e.target.value) }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              required
            />
          </div>
          <div>
            <label htmlFor="propuestas-fecha-de-envio" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha de Envío</label>
            <input id="propuestas-fecha-de-envio"
              type="date"
              value={form.fechaEnvio}
              onChange={(e) => setForm((f) => ({ ...f, fechaEnvio: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div>
            <label htmlFor="propuestas-valida-hasta" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Válida Hasta</label>
            <input id="propuestas-valida-hasta"
              type="date"
              value={form.fechaValidez}
              onChange={(e) => setForm((f) => ({ ...f, fechaValidez: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="@xl:col-span-2 @4xl:col-span-3">
            <label htmlFor="propuestas-descripcion" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Descripción</label>
            <textarea id="propuestas-descripcion"
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              rows={2}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="@xl:col-span-2 @4xl:col-span-3">
            <B2BButton
              type="submit"
              disabled={saving}
              tamano="lg" className="flex"
            >
              {saving ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Plus size={16} aria-hidden />}
              Guardar Propuesta
            </B2BButton>
          </div>
        </motion.form>
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Cliente", "Proyecto", "Envío", "Válida Hasta", "Monto", "Estado", "Obra"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-6 py-4 text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-[var(--text-muted)]">
                    <Loader2 size={18} className="animate-spin inline-block mr-2" aria-hidden />
                    Cargando propuestas...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((p) => (
                <tr key={p.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="max-w-[240px] break-words px-6 py-4 text-caption font-bold text-[var(--text-primary)]">{p.clienteNombre}</td>
                  <td className="max-w-[260px] break-words px-6 py-4 text-caption text-[var(--text-secondary)]">{p.proyecto || "—"}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-caption text-[var(--text-secondary)] font-mono">
                    {formatFechaCL(p.fechaEnvio)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-caption text-[var(--text-secondary)] font-mono">
                    {formatFechaCL(p.fechaValidez)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-caption font-bold text-[var(--text-primary)] font-mono tabular-nums">{fmt(p.montoTotal)}</td>
                  <td className="px-6 py-4">
                    <select
                      value={p.estado}
                      onChange={(e) => cambiarEstado(p, e.target.value as EstadoPropuesta)}
                      className={`px-2 py-1 text-caption font-extrabold uppercase tracking-[0.05em] rounded-md border bg-transparent ${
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
                  <td className="whitespace-nowrap px-6 py-4">
                    {p.estado !== "Aceptada" ? (
                      <span className="text-caption text-[var(--text-muted)]">—</span>
                    ) : p.proyectoId ? (
                      <B2BButton
                        type="button"
                        variant="outline"
                        tamano="sm"
                        onClick={() => router.push(`/dashboard/proyectos/${p.proyectoId}/resumen`)}
                      >
                        Ver proyecto
                      </B2BButton>
                    ) : (
                      <B2BButton type="button" tamano="sm" onClick={() => setPropuestaParaProyecto(p)}>
                        Crear proyecto
                      </B2BButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-caption">
              {items.length === 0
                ? "Todavía no hay propuestas comerciales registradas."
                : "No se encontraron resultados con esos filtros."}
            </div>
          )}
        </div>
      </motion.div>
      <B2BConfirmModal
        abierto={propuestaParaProyecto !== null}
        onCerrar={() => setPropuestaParaProyecto(null)}
        onConfirmar={handleCrearProyecto}
        cargando={creandoProyecto}
        variante="primary"
        titulo="Crear proyecto desde la propuesta"
        mensaje={
          propuestaParaProyecto
            ? `Se creará el proyecto "${propuestaParaProyecto.proyecto || propuestaParaProyecto.clienteNombre}" por ${fmt(propuestaParaProyecto.montoTotal)}, enlazado al cliente ${propuestaParaProyecto.clienteNombre || "de la propuesta"} del CRM. Si esta propuesta ya tiene proyecto, se abrirá el mismo y no se creará otro.`
            : ""
        }
        textoConfirmar="Crear proyecto"
      />
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <EncabezadoPagina
          seccion="CRM"
          icono={FileSpreadsheet}
          titulo="Cotizaciones y propuestas"
          descripcion="Generador de propuestas comerciales y seguimiento de aceptación."
        />
        <Suspense fallback={null}>
          <PropuestasModule />
        </Suspense>
      </div>
    </LocalErrorBoundary>
  );
}
