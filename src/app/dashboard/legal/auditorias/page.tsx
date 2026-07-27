"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import {
  Plus,
  Search,
  CheckSquare,
  Building,
  FileCheck,
  AlertTriangle,
} from "lucide-react";

interface Auditoria {
  id: string;
  proyecto: string;
  subcontratista: string;
  periodo: string; // AAAA-MM
  tipoCertificado: "F30" | "F30-1" | "Certificado DT" | "Certificado Mutual";
  estado: "Aprobado" | "Pendiente" | "Rechazado";
  observaciones: string;
  organizationId: string;
}

export default function AuditoriasPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Auditoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState<Partial<Auditoria>>({
    proyecto: "",
    subcontratista: "",
    periodo: new Date().toISOString().slice(0, 7),
    tipoCertificado: "F30-1",
    estado: "Pendiente",
    observaciones: "",
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const docs = await legalRepository.listAuditorias(orgId);
        docs.sort((a: any, b: any) => b.periodo.localeCompare(a.periodo));
        setItems(docs as Auditoria[]);
      } catch (error) {
        console.error("Error fetching auditorias", error);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const newDoc = await legalRepository.saveAuditoria(
        sesion.organizationId,
        formData,
      );
      setItems([newDoc as Auditoria, ...items]);
      setShowForm(false);
      setFormData({
        proyecto: "",
        subcontratista: "",
        periodo: new Date().toISOString().slice(0, 7),
        tipoCertificado: "F30-1",
        estado: "Pendiente",
        observaciones: "",
      });
    } catch (error) {
      console.error("Error guardando auditoria", error);
      toast.error("Ocurrió un error en la operación.");
    } finally {
      setSaving(false);
    }
  };

  const updateEstado = async (
    id: string,
    nuevoEstado: "Aprobado" | "Rechazado",
  ) => {
    if (!sesion?.organizationId) return;
    try {
      await legalRepository.updateAuditoriaEstado(id, nuevoEstado);
      setItems(
        items.map((it) => (it.id === id ? { ...it, estado: nuevoEstado } : it)),
      );
    } catch (error) {
      console.error("Error actualizando estado", error);
      toast.error("Ocurrió un error en la operación.");
    }
  };

  const filteredItems = items.filter(
    (it) =>
      it.subcontratista.toLowerCase().includes(search.toLowerCase()) ||
      it.proyecto.toLowerCase().includes(search.toLowerCase()),
  );

  const inputStyle = {
    width: "100%",
    padding: "8px 12px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "6px",
    color: "var(--text-primary)",
    fontSize: "13px",
    outline: "none",
  };

  const labelStyle = {
    display: "block",
    marginBottom: "6px",
    fontSize: "11px",
    fontWeight: 600,
    color: "var(--text-secondary)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  };

  if (loading) {
    return (
      <div
        style={{
          padding: "24px",
          background: "transparent",
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Cargando auditorías laborales...
        </p>
      </div>
    );
  }

  return (
    <div
      style={{ padding: "24px", background: "transparent", minHeight: "100vh" }}
    >
      <div
        style={{
          marginBottom: "24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
        }}
      >
        <div>
          <h1
            style={{
              fontFamily: "Sora, sans-serif",
              fontSize: "24px",
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Auditorías y Certificados (F30 / F30-1)
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginTop: "4px",
            }}
          >
            Control de cumplimiento de contratistas y subcontratistas ante la
            Dirección del Trabajo.
          </p>
        </div>

        <button
          onClick={() => setShowForm(!showForm)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background: "var(--primary)",
            color: "#ffffff",
            border: "none",
            borderRadius: "6px",
            padding: "8px 16px",
            fontSize: "13px",
            fontWeight: 600,
            cursor: "pointer",
            height: "36px",
          }}
        >
          <Plus size={16} />
          Registrar Control
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "12px",
            padding: "24px",
            marginBottom: "24px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "20px",
            }}
          >
            <AlertTriangle size={18} color="#f39c12" />
            <h2
              style={{
                fontSize: "16px",
                fontWeight: 600,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              Nuevo Control de Cumplimiento Subcontrato
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Proyecto Mandante</label>
              <input
                type="text"
                name="proyecto"
                value={formData.proyecto}
                onChange={handleChange}
                style={inputStyle}
                required
                placeholder="Ej. Edificio Norte"
              />
            </div>
            <div>
              <label style={labelStyle}>
                Empresa Subcontratista (RUT o Razón Social)
              </label>
              <input
                type="text"
                name="subcontratista"
                value={formData.subcontratista}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Periodo Auditado</label>
              <input
                type="month"
                name="periodo"
                value={formData.periodo}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Tipo de Documento / Certificado</label>
              <select
                name="tipoCertificado"
                value={formData.tipoCertificado}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="F30">
                  Formulario F30 (Antecedentes Laborales)
                </option>
                <option value="F30-1">
                  Formulario F30-1 (Cumplimiento Obligaciones)
                </option>
                <option value="Certificado DT">
                  Certificado Inspección del Trabajo
                </option>
                <option value="Certificado Mutual">
                  Certificado Siniestralidad Mutual
                </option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Estado de Revisión</label>
              <select
                name="estado"
                value={formData.estado}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Pendiente">Pendiente de Subida/Revisión</option>
                <option value="Aprobado">Aprobado (Al Día)</option>
                <option value="Rechazado">Rechazado (Con Deuda)</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom: "20px" }}>
            <label style={labelStyle}>Observaciones u Hallazgos</label>
            <textarea
              name="observaciones"
              value={formData.observaciones}
              onChange={handleChange}
              style={{ ...inputStyle, minHeight: "60px", resize: "vertical" }}
              placeholder="Si hay deudas previsionales, indicarlas aquí para retención de estados de pago..."
            />
          </div>

          <div
            style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}
          >
            <button
              type="button"
              onClick={() => setShowForm(false)}
              style={{
                background: "transparent",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-default)",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                background: "var(--primary)",
                color: "#ffffff",
                border: "none",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Registrando..." : "Registrar Control"}
            </button>
          </div>
        </form>
      )}

      {items.length === 0 && !showForm ? (
        <div
          style={{
            padding: "64px",
            textAlign: "center",
            background: "var(--bg-surface)",
            border: `1px dashed var(--border-default)`,
            borderRadius: "12px",
          }}
        >
          <CheckSquare
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            No hay auditorías registradas.
          </p>
        </div>
      ) : (
        items.length > 0 && (
          <div
            style={{
              background: "var(--bg-surface)",
              borderRadius: "12px",
              border: "1px solid var(--border-subtle)",
              overflow: "hidden",
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {[
                    "Subcontratista & Proyecto",
                    "Periodo",
                    "Documento",
                    "Estado",
                    "Acciones",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontSize: "9.5px",
                        fontWeight: 900,
                        color: "#64748B",
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => (
                  <tr
                    key={item.id}
                    style={{
                      borderTop: "1px solid var(--border-subtle)",
                      background: i % 2 === 0 ? "#FAFBFC" : "#ffffff",
                    }}
                  >
                    <td style={{ padding: "10px 14px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "8px",
                        }}
                      >
                        <Building
                          size={14}
                          color="var(--primary)"
                          style={{ marginTop: "2px" }}
                        />
                        <div>
                          <div
                            style={{
                              fontSize: "13px",
                              fontWeight: 600,
                              color: "var(--text-primary)",
                            }}
                          >
                            {item.subcontratista}
                          </div>
                          <div
                            style={{
                              fontSize: "11px",
                              color: "var(--text-secondary)",
                            }}
                          >
                            {item.proyecto}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td
                      style={{
                        padding: "10px 14px",
                        fontSize: "12px",
                        color: "var(--text-primary)",
                        fontWeight: 600,
                      }}
                    >
                      {item.periodo}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "11px",
                          color: "var(--text-secondary)",
                          background: "var(--bg-elevated)",
                          padding: "2px 6px",
                          borderRadius: "4px",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        <FileCheck size={12} /> {item.tipoCertificado}
                      </span>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      {item.estado === "Pendiente" && (
                        <span
                          style={{
                            padding: "4px 8px",
                            background: "rgba(243, 156, 18, 0.1)",
                            color: "#f39c12",
                            borderRadius: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          Pendiente
                        </span>
                      )}
                      {item.estado === "Aprobado" && (
                        <span
                          style={{
                            padding: "4px 8px",
                            background: "rgba(46, 204, 113, 0.1)",
                            color: "#2ecc71",
                            borderRadius: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          Al Día (Liberado)
                        </span>
                      )}
                      {item.estado === "Rechazado" && (
                        <span
                          style={{
                            padding: "4px 8px",
                            background: "rgba(231, 76, 60, 0.1)",
                            color: "#e74c3c",
                            borderRadius: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                          }}
                        >
                          Retenido (Deuda)
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      {item.estado === "Pendiente" ? (
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            onClick={() => updateEstado(item.id, "Aprobado")}
                            style={{
                              background: "transparent",
                              border: "1px solid #2ecc71",
                              color: "#2ecc71",
                              borderRadius: "4px",
                              padding: "4px 8px",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Aprobar (F30-1 OK)
                          </button>
                          <button
                            onClick={() => updateEstado(item.id, "Rechazado")}
                            style={{
                              background: "transparent",
                              border: "1px solid #e74c3c",
                              color: "#e74c3c",
                              borderRadius: "4px",
                              padding: "4px 8px",
                              fontSize: "11px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Retener
                          </button>
                        </div>
                      ) : (
                        <span
                          style={{
                            fontSize: "11px",
                            color: "var(--text-muted)",
                          }}
                        >
                          Auditado
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
