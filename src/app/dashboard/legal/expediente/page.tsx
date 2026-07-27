"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { Search, Plus, X } from "lucide-react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class LocalErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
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
        <div
          style={{
            backgroundColor: "var(--status-error)",
            color: "#fff",
            padding: "1.5rem",
            borderRadius: "0.375rem",
          }}
        >
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

interface DocExpediente {
  id: string;
  proyectoId?: string;
  proyectoNombre?: string;
  nombre: string;
  tipo: string;
  numero: string;
  entidadEmisora: string;
  fechaEmision: string;
  fechaVencimiento: string | null;
  observaciones: string;
}

function ExpedienteModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const [loading, setLoading] = useState(true);
  const [docs, setDocs] = useState<DocExpediente[]>([]);
  const [proyectos, setProyectos] = useState<{ id: string; nombre: string }[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [formData, setFormData] = useState({
    proyectoId: "",
    proyectoNombre: "",
    nombre: "",
    tipo: "Patente",
    numero: "",
    entidadEmisora: "",
    fechaEmision: "",
    fechaVencimiento: "",
    observaciones: "",
  });

  const loadData = async () => {
    // Esperar a que el ID token tenga los custom claims sincronizados.
    if (authLoading || !sesion?.organizationId || isAnonymous) return;
    try {
      setLoading(true);
      const [data, proys] = await Promise.all([
        legalRepository.listExpedienteDocs(sesion.organizationId),
        new ProjectRepository().listByOrganization(sesion.organizationId),
      ]);
      setDocs(data as DocExpediente[]);
      setProyectos((proys as any[]).map((p) => ({ id: p.id, nombre: p.nombre })));
    } catch (error) {
      toast.error("Error al cargar los documentos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, sesion?.organizationId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || isAnonymous) return;
    try {
      setSubmitting(true);
      await legalRepository.saveExpedienteDoc(sesion.organizationId, {
        proyectoId: formData.proyectoId || null,
        proyectoNombre: formData.proyectoNombre || null,
        nombre: formData.nombre,
        tipo: formData.tipo,
        numero: formData.numero,
        entidadEmisora: formData.entidadEmisora,
        fechaEmision: formData.fechaEmision,
        fechaVencimiento: formData.fechaVencimiento || null,
        observaciones: formData.observaciones,
      });
      toast.success("Documento agregado exitosamente");
      setIsModalOpen(false);
      setFormData({
        proyectoId: "",
        proyectoNombre: "",
        nombre: "",
        tipo: "Patente",
        numero: "",
        entidadEmisora: "",
        fechaEmision: "",
        fechaVencimiento: "",
        observaciones: "",
      });
      loadData();
    } catch (error) {
      toast.error("Error al guardar el documento");
    } finally {
      setSubmitting(false);
    }
  };

  const getStatus = (vencimiento: string | null) => {
    if (!vencimiento)
      return { label: "Permanente", color: "var(--primary)", days: null };
    const days = Math.ceil(
      (new Date(vencimiento).getTime() - new Date().getTime()) / 86400000,
    );
    if (days < 0)
      return { label: "Vencido", color: "var(--status-error)", days };
    if (days <= 30)
      return { label: "Por Vencer", color: "var(--status-warning)", days };
    return { label: "Vigente", color: "var(--status-success)", days };
  };

  const filteredDocs = docs.filter(
    (d) =>
      d.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.tipo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (d.proyectoNombre ?? "").toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const kpis = {
    total: docs.length,
    vigentes: docs.filter((d) => {
      if (!d.fechaVencimiento) return true;
      const days = Math.ceil(
        (new Date(d.fechaVencimiento).getTime() - new Date().getTime()) /
          86400000,
      );
      return days > 30;
    }).length,
    porVencer: docs.filter((d) => {
      if (!d.fechaVencimiento) return false;
      const days = Math.ceil(
        (new Date(d.fechaVencimiento).getTime() - new Date().getTime()) /
          86400000,
      );
      return days >= 0 && days <= 30;
    }).length,
    vencidos: docs.filter((d) => {
      if (!d.fechaVencimiento) return false;
      const days = Math.ceil(
        (new Date(d.fechaVencimiento).getTime() - new Date().getTime()) /
          86400000,
      );
      return days < 0;
    }).length,
  };

  return (
    <div style={{ color: "var(--text-primary)" }} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <h1 className="text-2xl font-bold tracking-tight">
          Expediente Técnico
        </h1>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center gap-2 px-4 py-2 rounded-md font-medium transition-opacity hover:opacity-90"
          style={{ backgroundColor: "var(--primary)", color: "#fff" }}
        >
          <Plus size={18} /> Nuevo Documento
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          {
            label: "Total Documentos",
            value: kpis.total,
            color: "var(--text-primary)",
          },
          {
            label: "Vigentes / Permanentes",
            value: kpis.vigentes,
            color: "var(--status-success)",
          },
          {
            label: "Por Vencer (≤30 días)",
            value: kpis.porVencer,
            color: "var(--status-warning)",
          },
          {
            label: "Vencidos",
            value: kpis.vencidos,
            color: "var(--status-error)",
          },
        ].map((kpi, i) => (
          <div
            key={i}
            className="p-4 rounded-xl border"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-default)",
            }}
          >
            <p
              className="text-sm font-medium"
              style={{ color: "var(--text-secondary)" }}
            >
              {kpi.label}
            </p>
            <p className="text-3xl font-bold mt-2" style={{ color: kpi.color }}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div
        className="p-6 rounded-xl border space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-default)",
        }}
      >
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-md border w-full max-w-sm"
          style={{
            borderColor: "var(--border-default)",
            backgroundColor: "var(--bg-base)",
          }}
        >
          <Search size={18} style={{ color: "var(--text-muted)" }} />
          <input
            type="text"
            placeholder="Buscar por nombre o tipo..."
            className="bg-transparent border-none outline-none flex-1 text-sm"
            style={{ color: "var(--text-primary)" }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr
                className="border-b"
                style={{
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <th className="pb-3 font-medium px-4">Proyecto</th>
                <th className="pb-3 font-medium px-4">Documento</th>
                <th className="pb-3 font-medium px-4">Tipo</th>
                <th className="pb-3 font-medium px-4">N°</th>
                <th className="pb-3 font-medium px-4">Emisión</th>
                <th className="pb-3 font-medium px-4">Vencimiento</th>
                <th className="pb-3 font-medium px-4">Estado</th>
                <th className="pb-3 font-medium px-4">Días restantes</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Cargando documentos...
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center"
                    style={{ color: "var(--text-muted)" }}
                  >
                    No se encontraron documentos en el expediente.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => {
                  const status = getStatus(doc.fechaVencimiento);
                  return (
                    <tr
                      key={doc.id}
                      className="border-b last:border-0 hover:bg-[var(--bg-base)]/5"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <td
                        className="py-3 px-4"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {doc.proyectoNombre || "General de la Empresa"}
                      </td>
                      <td
                        className="py-3 px-4 font-medium"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {doc.nombre}
                      </td>
                      <td
                        className="py-3 px-4"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {doc.tipo}
                      </td>
                      <td
                        className="py-3 px-4"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {doc.numero || "-"}
                      </td>
                      <td
                        className="py-3 px-4"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {doc.fechaEmision}
                      </td>
                      <td
                        className="py-3 px-4"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {doc.fechaVencimiento || "N/A"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className="px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{
                            backgroundColor: status.color,
                            color: "#fff",
                          }}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td
                        className="py-3 px-4"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {status.days !== null ? status.days : "-"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen &&
        mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
            style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
          >
            <div
              className="w-full max-w-lg rounded-xl shadow-lg flex flex-col"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-default)",
                borderWidth: 1,
              }}
            >
              <div
                className="flex justify-between items-center p-5 border-b"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <h2
                  className="text-lg font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Nuevo Documento
                </h2>
                <button
                  onClick={() => setIsModalOpen(false)}
                  style={{ color: "var(--text-muted)" }}
                  className="hover:opacity-70 transition-opacity"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="col-span-1 sm:col-span-2">
                    <label
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Proyecto{" "}
                      <span className="font-normal opacity-70">
                        (opcional — deja vacío si es un documento general de la empresa)
                      </span>
                    </label>
                    <select
                      className="w-full px-3 py-2.5 rounded-md border outline-none"
                      style={{
                        backgroundColor: "var(--bg-base)",
                        borderColor: "var(--border-default)",
                        color: "var(--text-primary)",
                      }}
                      value={formData.proyectoId}
                      onChange={(e) => {
                        const p = proyectos.find((x) => x.id === e.target.value);
                        setFormData({
                          ...formData,
                          proyectoId: e.target.value,
                          proyectoNombre: p?.nombre ?? "",
                        });
                      }}
                    >
                      <option value="">General de la Empresa (sin proyecto)</option>
                      {proyectos.map((p) => (
                        <option key={p.id} value={p.id}>{p.nombre}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Nombre
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="Ej: Patente Municipal 2026"
                      className="w-full px-3 py-2.5 rounded-md border outline-none"
                      style={{
                        backgroundColor: "var(--bg-base)",
                        borderColor: "var(--border-default)",
                        color: "var(--text-primary)",
                      }}
                      value={formData.nombre}
                      onChange={(e) =>
                        setFormData({ ...formData, nombre: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Tipo
                    </label>
                    <select
                      required
                      className="w-full px-3 py-2.5 rounded-md border outline-none"
                      style={{
                        backgroundColor: "var(--bg-base)",
                        borderColor: "var(--border-default)",
                        color: "var(--text-primary)",
                      }}
                      value={formData.tipo}
                      onChange={(e) =>
                        setFormData({ ...formData, tipo: e.target.value })
                      }
                    >
                      {[
                        "Patente",
                        "Permiso",
                        "Certificado",
                        "Contrato",
                        "Garantía",
                        "Seguro",
                        "Otro",
                      ].map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Número
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2.5 rounded-md border outline-none"
                      style={{
                        backgroundColor: "var(--bg-base)",
                        borderColor: "var(--border-default)",
                        color: "var(--text-primary)",
                      }}
                      value={formData.numero}
                      onChange={(e) =>
                        setFormData({ ...formData, numero: e.target.value })
                      }
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Entidad Emisora
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Municipalidad de Santiago"
                      className="w-full px-3 py-2.5 rounded-md border outline-none"
                      style={{
                        backgroundColor: "var(--bg-base)",
                        borderColor: "var(--border-default)",
                        color: "var(--text-primary)",
                      }}
                      value={formData.entidadEmisora}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          entidadEmisora: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Fecha Emisión
                    </label>
                    <input
                      required
                      type="date"
                      className="w-full px-3 py-2.5 rounded-md border outline-none"
                      style={{
                        backgroundColor: "var(--bg-base)",
                        borderColor: "var(--border-default)",
                        color: "var(--text-primary)",
                      }}
                      value={formData.fechaEmision}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          fechaEmision: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div>
                    <label
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Fecha Vencimiento (opcional)
                    </label>
                    <input
                      type="date"
                      className="w-full px-3 py-2.5 rounded-md border outline-none"
                      style={{
                        backgroundColor: "var(--bg-base)",
                        borderColor: "var(--border-default)",
                        color: "var(--text-primary)",
                      }}
                      value={formData.fechaVencimiento}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          fechaVencimiento: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Observaciones
                    </label>
                    <textarea
                      rows={3}
                      className="w-full px-3 py-2.5 rounded-md border outline-none resize-none"
                      style={{
                        backgroundColor: "var(--bg-base)",
                        borderColor: "var(--border-default)",
                        color: "var(--text-primary)",
                      }}
                      value={formData.observaciones}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          observaciones: e.target.value,
                        })
                      }
                    ></textarea>
                  </div>
                </div>

                <div
                  className="flex justify-end gap-3 pt-5 mt-5 border-t"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-md font-medium border transition-colors hover:bg-[var(--bg-base)]/5"
                    style={{
                      borderColor: "var(--border-default)",
                      color: "var(--text-primary)",
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-md font-medium transition-opacity hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: "var(--primary)", color: "#fff" }}
                  >
                    {submitting ? "Guardando..." : "Guardar"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <ExpedienteModule />
      </div>
    </LocalErrorBoundary>
  );
}
