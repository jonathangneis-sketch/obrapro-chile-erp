"use client";

import { toast } from "sonner";
import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { ClienteRepository } from "@/lib/repositories/ClienteRepository";
import { Cliente, ClienteInput, TipoCliente } from "@/types/crm";
import {
  Plus,
  Search,
  Building2,
  User,
  Phone,
  Mail,
  MapPin,
  X,
  Pencil,
  Archive,
  ChevronRight,
  Check,
  Users,
  ChevronLeft
} from "lucide-react";

// ── Estilos del design system (Tailwind) ──────────────────────────────────────

const inputClasses = "w-full px-4 py-3 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all";
const labelClasses = "block mb-2 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider";

const btnPrimary = "flex items-center justify-center gap-2 px-6 py-3 bg-[var(--primary)] text-white rounded-full font-bold text-[13px] shadow-lg shadow-[var(--primary)]/20 hover:-translate-y-0.5 transition-all disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:translate-y-0";
const btnGhost = "flex items-center justify-center gap-2 px-6 py-3 rounded-full font-bold text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-base)] transition-colors border border-[var(--border-default)]";
const btnIcon = "p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors";

// ── Estado vacío del formulario ───────────────────────────────────────────────

const emptyForm = (): ClienteInput => ({
  razonSocial: "",
  rut: "",
  tipo: "Empresa",
  email: "",
  telefono: "",
  contactoPrincipal: "",
  comuna: "",
  region: "",
  direccion: "",
  notas: "",
});

// ── Componente principal ──────────────────────────────────────────────────────

export default function ClientesPage() {
  const { user, sesion } = useAuth();

  const [items, setItems] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Formulario (crear / editar)
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<ClienteInput>(emptyForm());

  // Slide-over de detalle
  const [selectedCliente, setSelectedCliente] = useState<Cliente | null>(null);

  // ── Carga inicial ───────────────────────────────────────────────────────────

  const fetchClientes = useCallback(async () => {
    if (!sesion?.organizationId) return;
    try {
      const data = await ClienteRepository.getClientes(sesion.organizationId);
      setItems(data);
    } catch (err) {
      console.error("Error cargando clientes", err);
      toast.error(
        "No se pudieron cargar los clientes. Revisa tu conexión y recarga.",
      );
    } finally {
      setLoading(false);
    }
  }, [sesion?.organizationId]);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    void fetchClientes();
  }, [user, sesion, fetchClientes]);

  // ── Handlers de formulario ──────────────────────────────────────────────────

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const openCreate = () => {
    setEditingId(null);
    setFormData(emptyForm());
    setShowForm(true);
  };

  const openEdit = (cliente: Cliente) => {
    setEditingId(cliente.id);
    setFormData({
      razonSocial: cliente.razonSocial,
      rut: cliente.rut,
      tipo: cliente.tipo,
      email: cliente.email,
      telefono: cliente.telefono,
      contactoPrincipal: cliente.contactoPrincipal,
      comuna: cliente.comuna,
      region: cliente.region ?? "",
      direccion: cliente.direccion ?? "",
      notas: cliente.notas ?? "",
    });
    setShowForm(true);
    setSelectedCliente(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setSaving(true);
    try {
      if (editingId) {
        // Edición
        await ClienteRepository.actualizarCliente(
          sesion.organizationId,
          editingId,
          formData,
        );
        setItems((prev) =>
          prev.map((it) =>
            it.id === editingId
              ? { ...it, ...formData, actualizadoEn: Date.now() }
              : it,
          ),
        );
      } else {
        // Creación
        const nuevo = await ClienteRepository.crearCliente(
          sesion.organizationId,
          formData,
        );
        setItems((prev) => [nuevo, ...prev]);
      }
      setShowForm(false);
      setEditingId(null);
      setFormData(emptyForm());
    } catch (err) {
      console.error("Error guardando cliente", err);
      toast.error(
        "No se pudo guardar el cliente. No se registró nada — revisa los datos e inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleArchivar = async (cliente: Cliente) => {
    if (!sesion?.organizationId) return;
    if (
      !confirm(
        `¿Archivar a ${cliente.razonSocial}? No aparecerá en la lista activa.`,
      )
    )
      return;
    try {
      await ClienteRepository.archivarCliente(
        sesion.organizationId,
        cliente.id,
      );
      setItems((prev) => prev.filter((it) => it.id !== cliente.id));
      if (selectedCliente?.id === cliente.id) setSelectedCliente(null);
    } catch (err) {
      console.error("Error archivando cliente", err);
      toast.error(
        "No se pudo archivar el cliente. Vuelve a intentarlo.",
      );
    }
  };

  // ── Filtrado ────────────────────────────────────────────────────────────────

  const filtered = items.filter(
    (it) =>
      it.razonSocial.toLowerCase().includes(search.toLowerCase()) ||
      it.rut.includes(search) ||
      it.email.toLowerCase().includes(search.toLowerCase()),
  );

  // ── Render ──────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen p-10 bg-transparent">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
          <p className="text-[14px] text-[var(--text-muted)] font-medium">Cargando clientes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 md:p-10 lg:p-12 min-h-screen flex flex-col gap-8 bg-transparent">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 mb-2">
        <div>
          <Link href="/dashboard/crm" className="inline-flex items-center gap-2 text-[13px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors mb-4">
            <ChevronLeft size={16} />
            Volver a Gestión Comercial
          </Link>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center">
              <Users size={20} className="text-[var(--primary)]" />
            </div>
            <h1 className="font-sora text-3xl font-black text-[var(--text-primary)] tracking-tight m-0">
              Cartera de Clientes
            </h1>
          </div>
          <p className="text-[14px] text-[var(--text-secondary)] font-medium max-w-xl m-0">
            {items.length} cliente{items.length !== 1 ? "s" : ""} activo{items.length !== 1 ? "s" : ""}
          </p>
        </div>

        <div className="flex gap-4 items-center w-full sm:w-auto">
          {/* Buscador */}
          <div className="relative flex-1 sm:w-64">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Nombre, RUT o email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClasses} pl-11`}
            />
          </div>
          <button onClick={openCreate} className={`${btnPrimary} shrink-0`}>
            <Plus size={16} /> <span className="hidden sm:inline">Nuevo Cliente</span>
          </button>
        </div>
      </div>

      {/* ── Formulario crear / editar ── */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-[var(--bg-surface)] border border-[var(--border-default)]/40 rounded-[2rem] p-8 shadow-2xl shadow-black/5 relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[var(--primary)] to-[var(--accent)]" />
            
            <button
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="absolute top-6 right-6 p-2 rounded-full hover:bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X size={20} />
            </button>

            <h2 className="text-xl font-bold text-[var(--text-primary)] mb-8">
              {editingId ? "Editar Cliente" : "Registrar Nuevo Cliente"}
            </h2>

            <form onSubmit={handleSave}>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                <div>
                  <label className={labelClasses}>Tipo</label>
                  <select
                    name="tipo"
                    value={formData.tipo}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  >
                    <option value="Empresa">Empresa (B2B)</option>
                    <option value="Persona">Persona Natural (B2C)</option>
                  </select>
                </div>
                <div>
                  <label className={labelClasses}>RUT</label>
                  <input
                    type="text"
                    name="rut"
                    value={formData.rut}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                    placeholder="76.123.456-7"
                  />
                </div>
                <div className="md:col-span-2 lg:col-span-1">
                  <label className={labelClasses}>Razón Social o Nombre Completo</label>
                  <input
                    type="text"
                    name="razonSocial"
                    value={formData.razonSocial}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label className={labelClasses}>Email Comercial</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label className={labelClasses}>Teléfono</label>
                  <input
                    type="text"
                    name="telefono"
                    value={formData.telefono}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label className={labelClasses}>Contacto Principal</label>
                  <input
                    type="text"
                    name="contactoPrincipal"
                    value={formData.contactoPrincipal}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label className={labelClasses}>Comuna</label>
                  <input
                    type="text"
                    name="comuna"
                    value={formData.comuna}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label className={labelClasses}>Región (opcional)</label>
                  <input
                    type="text"
                    name="region"
                    value={formData.region ?? ""}
                    onChange={handleChange}
                    className={inputClasses}
                  />
                </div>
                <div className="md:col-span-2 lg:col-span-3">
                  <label className={labelClasses}>Dirección (opcional)</label>
                  <input
                    type="text"
                    name="direccion"
                    value={formData.direccion ?? ""}
                    onChange={handleChange}
                    className={inputClasses}
                  />
                </div>
                <div className="md:col-span-2 lg:col-span-3">
                  <label className={labelClasses}>Notas internas (opcional)</label>
                  <textarea
                    name="notas"
                    value={formData.notas ?? ""}
                    onChange={handleChange}
                    className={`${inputClasses} resize-y min-h-[80px]`}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-4 pt-6 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                  }}
                  className={btnGhost}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={btnPrimary}
                >
                  {saving ? (
                    "Guardando..."
                  ) : editingId ? (
                    <>
                      <Check size={16} /> Guardar Cambios
                    </>
                  ) : (
                    "Crear Cliente"
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Layout principal: tabla + slide-over ── */}
      <div className="flex gap-8 flex-1 items-start">
        {/* Tabla */}
        <div className="flex-1 min-w-0">
          {filtered.length === 0 ? (
            <div className="p-16 text-center bg-[var(--bg-surface)] border-2 border-dashed border-[var(--border-subtle)] rounded-[2rem]">
              <Building2 size={40} className="mx-auto mb-4 text-[var(--text-muted)] opacity-50" />
              <p className="text-[14px] font-medium text-[var(--text-muted)] uppercase tracking-wider m-0">
                {items.length === 0
                  ? "No tienes clientes registrados."
                  : "Sin resultados para tu búsqueda."}
              </p>
            </div>
          ) : (
            <div className="bg-[var(--bg-surface)] rounded-[2rem] border border-[var(--border-subtle)] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                      {["Cliente", "RUT", "Contacto", "Ubicación", ""].map(
                        (h) => (
                          <th
                            key={h}
                            className="px-6 py-4 text-left text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.1em]"
                          >
                            {h}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((item) => {
                      const isSelected = selectedCliente?.id === item.id;
                      return (
                        <motion.tr
                          key={item.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className={`
                            border-b border-[var(--border-subtle)] last:border-0 cursor-pointer transition-colors
                            ${isSelected ? "bg-[var(--primary)]/5" : "hover:bg-[var(--bg-elevated)]"}
                          `}
                          onClick={() =>
                            setSelectedCliente(isSelected ? null : item)
                          }
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-4">
                              <div className={`
                                w-10 h-10 rounded-xl flex items-center justify-center shrink-0
                                ${item.tipo === "Empresa" ? "bg-[var(--primary)]/10 text-[var(--primary)]" : "bg-[var(--accent)]/10 text-[var(--accent)]"}
                              `}>
                                {item.tipo === "Empresa" ? (
                                  <Building2 size={18} />
                                ) : (
                                  <User size={18} />
                                )}
                              </div>
                              <div>
                                <div className="text-[13px] font-bold text-[var(--text-primary)] mb-0.5">
                                  {item.razonSocial}
                                </div>
                                <div className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
                                  {item.tipo}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-[12px] font-mono font-medium text-[var(--text-secondary)]">
                            {item.rut}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1.5">
                              <div className="text-[12px] font-bold text-[var(--text-primary)]">
                                {item.contactoPrincipal}
                              </div>
                              <div className="flex gap-3">
                                <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                                  <Mail size={12} /> {item.email}
                                </span>
                                <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                                  <Phone size={12} /> {item.telefono}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--text-secondary)]">
                              <MapPin size={14} className="text-[var(--text-muted)]" />
                              {item.comuna}
                              {item.region ? `, ${item.region}` : ""}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div
                              className="flex items-center justify-end gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                title="Editar"
                                className={btnIcon}
                                onClick={() => openEdit(item)}
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                title="Archivar"
                                className={`${btnIcon} text-red-500 hover:bg-red-500/10 hover:text-red-600`}
                                onClick={() => handleArchivar(item)}
                              >
                                <Archive size={16} />
                              </button>
                              <button
                                title="Ver detalle"
                                className={btnIcon}
                                onClick={() =>
                                  setSelectedCliente(isSelected ? null : item)
                                }
                              >
                                <ChevronRight
                                  size={16}
                                  className={`transition-transform duration-200 ${isSelected ? "rotate-90" : ""}`}
                                />
                              </button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* ── Slide-over de detalle ── */}
        <AnimatePresence>
          {selectedCliente && (
            <motion.div
              key={selectedCliente.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="w-80 shrink-0 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-[2rem] p-8 sticky top-8 shadow-2xl shadow-black/5 flex flex-col gap-6"
            >
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-4">
                  <div className={`
                    w-12 h-12 rounded-[14px] flex items-center justify-center shrink-0
                    ${selectedCliente.tipo === "Empresa" ? "bg-[var(--primary)]/10 text-[var(--primary)]" : "bg-[var(--accent)]/10 text-[var(--accent)]"}
                  `}>
                    {selectedCliente.tipo === "Empresa" ? (
                      <Building2 size={24} />
                    ) : (
                      <User size={24} />
                    )}
                  </div>
                  <div>
                    <div className="text-[15px] font-black text-[var(--text-primary)] leading-tight mb-1">
                      {selectedCliente.razonSocial}
                    </div>
                    <div className="text-[12px] font-mono font-medium text-[var(--text-muted)]">
                      {selectedCliente.rut}
                    </div>
                  </div>
                </div>
                <button
                  className={`${btnIcon} -mt-2 -mr-2`}
                  onClick={() => setSelectedCliente(null)}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Campos de detalle */}
              <div className="flex flex-col gap-4">
                {[
                  {
                    icon: <User size={14} />,
                    label: "Contacto",
                    value: selectedCliente.contactoPrincipal,
                  },
                  {
                    icon: <Mail size={14} />,
                    label: "Email",
                    value: selectedCliente.email,
                  },
                  {
                    icon: <Phone size={14} />,
                    label: "Teléfono",
                    value: selectedCliente.telefono,
                  },
                  {
                    icon: <MapPin size={14} />,
                    label: "Ubicación",
                    value: [
                      selectedCliente.direccion,
                      selectedCliente.comuna,
                      selectedCliente.region,
                    ]
                      .filter(Boolean)
                      .join(", "),
                  },
                ].map(({ icon, label, value }) =>
                  value ? (
                    <div key={label} className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                        {icon} {label}
                      </div>
                      <div className="text-[13px] font-medium text-[var(--text-primary)] pl-5">
                        {value}
                      </div>
                    </div>
                  ) : null,
                )}
              </div>

              {selectedCliente.notas && (
                <div className="mt-2 p-4 bg-[var(--bg-elevated)] rounded-2xl">
                  <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-2">
                    Notas Internas
                  </div>
                  <p className="text-[12px] font-medium text-[var(--text-secondary)] leading-relaxed m-0">
                    {selectedCliente.notas}
                  </p>
                </div>
              )}

              <div className="flex gap-3 pt-6 border-t border-[var(--border-subtle)] mt-auto">
                <button
                  onClick={() => openEdit(selectedCliente)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-[var(--bg-elevated)] hover:bg-[var(--primary)] hover:text-white rounded-xl text-[12px] font-bold text-[var(--text-primary)] transition-colors"
                >
                  <Pencil size={14} /> Editar
                </button>
                <button
                  onClick={() => handleArchivar(selectedCliente)}
                  className="px-4 py-2.5 border border-red-500/20 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-colors flex items-center justify-center"
                >
                  <Archive size={14} />
                </button>
              </div>

              <div className="text-center text-[10px] font-medium text-[var(--text-muted)]">
                Registrado{" "}
                {new Date(selectedCliente.creadoEn).toLocaleDateString("es-CL")}
                {selectedCliente.actualizadoEn !== selectedCliente.creadoEn &&
                  ` · Actualizado ${new Date(selectedCliente.actualizadoEn).toLocaleDateString("es-CL")}`}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
