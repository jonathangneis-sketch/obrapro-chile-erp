"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { esFechaVencida, formatFechaCL } from "@/lib/utils/fechaChile";
import {
  Plus,
  FileText,
  Calendar,
  ExternalLink,
  Download,
  FileArchive,
} from "lucide-react";

interface DocumentoEmpresa {
  id: string;
  nombre: string;
  tipo: string;
  fechaEmision: string;
  fechaVencimiento: string;
  archivoURL: string;
}

export default function DocumentosEmpresaPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<DocumentoEmpresa[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<Omit<DocumentoEmpresa, "id">>({
    nombre: "",
    tipo: "Escritura Constitucion",
    fechaEmision: "",
    fechaVencimiento: "",
    archivoURL: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

     
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const data = await organizacionRepository.listDocumentos(
          sesion.organizationId,
        );
        setItems(data as DocumentoEmpresa[]);
      } catch (error) {
        console.error("Error fetching documentos:", error);
        toast.error("Ocurrió un error en la operación.");
        setItems([]);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    if (!formData.nombre.trim()) {
      toast.error("Ingresa el nombre del documento.");
      return;
    }
    if (!esUrlSegura(formData.archivoURL.trim())) {
      toast.error("El enlace al archivo debe comenzar con http:// o https://.");
      return;
    }
    if (
      formData.fechaEmision &&
      formData.fechaVencimiento &&
      formData.fechaVencimiento < formData.fechaEmision
    ) {
      toast.error("La fecha de vencimiento no puede ser anterior a la de emisión.");
      return;
    }

    setSaving(true);
    try {
      const newDoc = await organizacionRepository.saveDocumento(
        sesion.organizationId,
        formData,
      );
      setItems([newDoc as DocumentoEmpresa, ...items]);
      setShowForm(false);
      toast.success("Documento agregado.");
      setFormData({
        nombre: "",
        tipo: "Escritura Constitucion",
        fechaEmision: "",
        fechaVencimiento: "",
        archivoURL: "",
      });
    } catch (error) {
      console.error("Error añadiendo documento:", error);
      toast.error("Ocurrió un error en la operación.");
    } finally {
      setSaving(false);
    }
  };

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
          minHeight: "50dvh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>
          Cargando documentos...
        </p>
      </div>
    );
  }

  // Un documento que vence HOY todavía no está vencido; y una fecha YYYY-MM-DD no
  // se interpreta como UTC (corría un día).
  const isVencido = (fechaString: string) => esFechaVencida(fechaString);

  // Solo enlaces http(s): el formulario aceptaba `javascript:` y se pintaba como
  // <a href> clicable.
  const esUrlSegura = (valor: string) => {
    try {
      const u = new URL(valor);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  };

  return (
    <div className="p-4 @xl:p-6" style={{ background: "transparent" }}>
      <div
        style={{
          marginBottom: "24px",
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h1
            style={{
              fontFamily: "Sora, sans-serif",
              fontSize: "24px",
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Documentos Corporativos
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "13px",
              marginTop: "4px",
            }}
          >
            Repositorio de escrituras, patentes y permisos de la empresa.
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background: "var(--primary)",
            color: "var(--bg-surface)",
            border: "none",
            borderRadius: "6px",
            padding: "8px 16px",
            fontSize: "13px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Plus size={16} />
          Subir Documento
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "12px",
            padding: "clamp(16px, 4vw, 24px)",
            marginBottom: "24px",
          }}
        >
          <h2
            style={{
              fontSize: "16px",
              fontWeight: 600,
              color: "var(--text-primary)",
              margin: "0 0 20px 0",
            }}
          >
            Añadir Nuevo Documento
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Nombre del Documento</label>
              <input
                type="text"
                name="nombre"
                value={formData.nombre}
                onChange={handleChange}
                style={inputStyle}
                required
                placeholder="ej. Patente Comercial 2024"
              />
            </div>
            <div>
              <label style={labelStyle}>Tipo de Documento</label>
              <select
                name="tipo"
                value={formData.tipo}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="Escritura Constitucion">
                  Escritura de Constitución
                </option>
                <option value="Patente Comercial">Patente Comercial</option>
                <option value="Rut Empresa">Rol Único Tributario (SII)</option>
                <option value="Certificado Vigencia">
                  Certificado de Vigencia
                </option>
                <option value="Poder Representacion">
                  Poder de Representación
                </option>
                <option value="Balance">Balance General / Renta</option>
                <option value="Otro">Otro</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>URL del Archivo (PDF, JPG, etc)</label>
              <input
                type="url"
                name="archivoURL"
                value={formData.archivoURL}
                onChange={handleChange}
                style={inputStyle}
                placeholder="https://..."
                required
              />
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
              gap: "20px",
              marginBottom: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Fecha de Emisión (Opcional)</label>
              <input
                type="date"
                name="fechaEmision"
                value={formData.fechaEmision}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Fecha de Vencimiento (Opcional)</label>
              <input
                type="date"
                name="fechaVencimiento"
                value={formData.fechaVencimiento}
                onChange={handleChange}
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: "12px" }}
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
                color: "var(--bg-surface)",
                border: "none",
                borderRadius: "6px",
                padding: "8px 16px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Guardando..." : "Guardar Documento"}
            </button>
          </div>
        </form>
      )}

      {items.length === 0 && !showForm ? (
        <div
          style={{
            padding: "clamp(24px, 8vw, 64px)",
            textAlign: "center",
            background: "var(--bg-surface)",
            border: `1px dashed var(--border-default)`,
            borderRadius: "12px",
          }}
        >
          <FileArchive
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p
            style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}
          >
            Sin registros todavía
          </p>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "11px",
              marginTop: "4px",
            }}
          >
            Haz clic en “Subir Documento” para cargar escrituras o patentes.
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
            <div className="overflow-x-auto">
              <table style={{ width: "100%", minWidth: 720, borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "var(--bg-elevated)" }}>
                    {[
                      "Documento",
                      "Tipo",
                      "Emisión",
                      "Vencimiento",
                      "Estado",
                      "Acción",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 14px",
                          textAlign: "left",
                          fontSize: "9.5px",
                          fontWeight: 900,
                          color: "var(--text-secondary)",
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
                        background: i % 2 === 0 ? "var(--bg-base)" : "var(--bg-surface)",
                      }}
                    >
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "12px",
                          color: "var(--text-primary)",
                          fontWeight: 500,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <FileText size={14} color="var(--primary)" />
                          {item.nombre}
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "12px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <span
                          style={{
                            background: "var(--bg-base)",
                            padding: "4px 8px",
                            borderRadius: "4px",
                            border: "1px solid var(--border-subtle)",
                            fontSize: "11px",
                          }}
                        >
                          {item.tipo}
                        </span>
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "12px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {formatFechaCL(item.fechaEmision, "-")}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "12px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <Calendar size={12} color="var(--text-muted)" />
                          {formatFechaCL(item.fechaVencimiento, "Indefinido")}
                        </div>
                      </td>
                      <td style={{ padding: "10px 14px", fontSize: "12px" }}>
                        {item.fechaVencimiento ? (
                          isVencido(item.fechaVencimiento) ? (
                            <span
                              style={{
                                color: "var(--status-error)",
                                fontWeight: 600,
                                fontSize: "11px",
                              }}
                            >
                              Vencido
                            </span>
                          ) : (
                            <span
                              style={{
                                color: "var(--status-success)",
                                fontWeight: 600,
                                fontSize: "11px",
                              }}
                            >
                              Vigente
                            </span>
                          )
                        ) : (
                          <span
                            style={{
                              color: "var(--text-muted)",
                              fontSize: "11px",
                            }}
                          >
                            N/A
                          </span>
                        )}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontSize: "12px",
                          color: "var(--text-primary)",
                        }}
                      >
                        {esUrlSegura(item.archivoURL || "") ? (
                        <a
                          href={item.archivoURL}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            color: "var(--primary)",
                            textDecoration: "none",
                            fontWeight: 500,
                          }}
                        >
                          <ExternalLink size={12} />
                          Ver
                        </a>
                        ) : (
                          <span style={{ color: "var(--text-muted)", fontSize: "11px" }}>Sin enlace válido</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}
